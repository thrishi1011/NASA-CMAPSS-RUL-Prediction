"""
TurbofanIQ FastAPI Backend (Phase 3: ML Model Integration)
"""

from datetime import datetime, timezone
from typing import Optional

from fastapi import FastAPI, File, HTTPException, Query, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from config import settings
from csv_validator import validate_cmapss_upload
from predict import (
    ModelLoadError,
    PredictionValidationError,
    list_available_models,
    predict_from_dataframe,
)
from preprocessing import parse_cmapss_bytes
from schemas import (
    CSVValidationSummary,
    EndpointDescription,
    EngineObservationInput,
    EngineValidationResponse,
    HealthResponse,
    InfoResponse,
    PredictionResponse,
    SubsetLiteral,
)


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.API_VERSION,
    description=(
        "Backend API for TurbofanIQ (Phase 3: input validation, C-MAPSS CSV upload, "
        "and engine-wise RUL prediction using trained FD001-FD004 models)."
    ),
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Request validation failed.",
            "error_type": "validation_error",
            "errors": exc.errors(),
        },
    )


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "detail": exc.detail if isinstance(exc.detail, str) else "Request failed.",
            "error_type": "http_error",
            "errors": exc.detail if isinstance(exc.detail, list) else None,
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    return JSONResponse(
        status_code=500,
        content={
            "detail": "An unexpected internal server error occurred.",
            "error_type": "internal_server_error",
            "errors": None,
        },
    )


@app.get("/api/health", response_model=HealthResponse, tags=["System"])
async def health_check() -> HealthResponse:
    """Check whether the backend service is running and list available ML models."""
    available = list_available_models()
    return HealthResponse(
        status="ok",
        app_name=settings.APP_NAME,
        version=settings.API_VERSION,
        environment=settings.ENVIRONMENT,
        ml_prediction_enabled=len(available) > 0,
        available_models=available,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )


@app.get("/api/info", response_model=InfoResponse, tags=["System"])
async def api_info() -> InfoResponse:
    """Return application metadata, supported C-MAPSS subsets, and endpoint summary."""
    return InfoResponse(
        app_name=settings.APP_NAME,
        version=settings.API_VERSION,
        phase="Phase 3 — ML Model Integration",
        description="Validates NASA C-MAPSS inputs/uploads and generates engine-wise RUL predictions.",
        supported_subsets=list(settings.SUPPORTED_SUBSETS),
        expected_columns=list(settings.CMAPSS_COLUMNS),
        max_upload_size_mb=settings.MAX_UPLOAD_SIZE_MB,
        endpoints=[
            EndpointDescription(method="GET", path="/api/health", purpose="Service health and available model status"),
            EndpointDescription(method="GET", path="/api/info", purpose="API metadata and expected C-MAPSS schema"),
            EndpointDescription(method="POST", path="/api/engine/validate", purpose="Validate a single engine observation payload"),
            EndpointDescription(method="POST", path="/api/engines/upload", purpose="Validate an uploaded C-MAPSS CSV/TXT file"),
            EndpointDescription(method="POST", path="/api/predict", purpose="Validate CSV/TXT upload and predict engine-wise RUL"),
        ],
    )


@app.post("/api/engine/validate", response_model=EngineValidationResponse, tags=["Validation"])
async def validate_engine_input(payload: EngineObservationInput) -> EngineValidationResponse:
    """Validate a single engine's operational settings and 21 sensor measurements."""
    return EngineValidationResponse(
        valid=True,
        message="Engine observation payload is valid.",
        unit_number=payload.unit_number,
        time_in_cycles=payload.time_in_cycles,
        subset=payload.subset,
        feature_count=24,
        ml_prediction_enabled=True,
    )


@app.post("/api/engines/upload", response_model=CSVValidationSummary, tags=["Validation"])
async def upload_and_validate_csv(
    file: UploadFile = File(..., description="NASA C-MAPSS .csv, .txt, or .tsv file"),
    subset: Optional[SubsetLiteral] = Query(default=None, description="Optional C-MAPSS subset (FD001-FD004)"),
) -> JSONResponse:
    """Validate an uploaded CSV/TXT file against the 26-column NASA C-MAPSS format."""
    raw_bytes = await file.read(settings.MAX_UPLOAD_SIZE_BYTES + 1)
    await file.close()

    status_code, summary = validate_cmapss_upload(
        filename=file.filename or "upload.csv",
        raw_bytes=raw_bytes,
        subset=subset,
    )
    return JSONResponse(status_code=status_code, content=summary.model_dump())


@app.post("/api/predict", response_model=PredictionResponse, tags=["Prediction"])
async def predict_rul(
    file: UploadFile = File(..., description="NASA C-MAPSS .csv, .txt, or .tsv file"),
    subset: SubsetLiteral = Query(default="FD001", description="C-MAPSS subset (FD001-FD004)"),
) -> JSONResponse:
    """Validate an uploaded C-MAPSS file and predict engine-wise RUL using the subset's trained model."""
    raw_bytes = await file.read(settings.MAX_UPLOAD_SIZE_BYTES + 1)
    await file.close()

    status_code, summary = validate_cmapss_upload(
        filename=file.filename or "upload.csv",
        raw_bytes=raw_bytes,
        subset=subset,
    )
    if not summary.valid:
        return JSONResponse(
            status_code=status_code,
            content={
                "detail": "Uploaded file failed C-MAPSS validation.",
                "error_type": "csv_validation_error",
                "errors": [{"message": err} for err in summary.errors],
            },
        )

    try:
        df_raw = parse_cmapss_bytes(raw_bytes)
        result = predict_from_dataframe(df_raw, subset=subset)
    except ModelLoadError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except PredictionValidationError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    response_obj = PredictionResponse(
        subset=subset,
        total_engines=result["total_engines"],
        engine_ids=result["engine_ids"],
        predictions=result["predictions"],
        status="success",
        target_type="capped_rul",
        rul_cap=result["rul_cap"],
        warnings=summary.warnings,
    )
    return JSONResponse(status_code=200, content=response_obj.model_dump())
