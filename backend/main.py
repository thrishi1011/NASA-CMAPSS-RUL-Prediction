"""
TurbofanIQ FastAPI Backend (Phase 2: API Setup, Input & CSV Validation Only)
---------------------------------------------------------------------------
ML model loading and RUL inference are intentionally deferred to Phase 3.
"""

from datetime import datetime, timezone
from typing import Optional

from fastapi import FastAPI, File, HTTPException, Query, Request, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from config import settings
from csv_validator import validate_cmapss_upload
from schemas import (
    CSVValidationSummary,
    EndpointDescription,
    EngineObservationInput,
    EngineValidationResponse,
    HealthResponse,
    InfoResponse,
    SubsetLiteral,
)


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.API_VERSION,
    description=(
        "Backend API for TurbofanIQ (Phase 2: schema validation, CSV upload checks, "
        "health, and metadata). ML prediction endpoints will be connected in Phase 3."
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
    # Do not expose internal stack traces or server details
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
    """Check whether the backend service is running."""
    return HealthResponse(
        status="ok",
        app_name=settings.APP_NAME,
        version=settings.API_VERSION,
        environment=settings.ENVIRONMENT,
        ml_prediction_enabled=False,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )


@app.get("/api/info", response_model=InfoResponse, tags=["System"])
async def api_info() -> InfoResponse:
    """Return application metadata, supported C-MAPSS subsets, and endpoint summary."""
    return InfoResponse(
        app_name=settings.APP_NAME,
        version=settings.API_VERSION,
        phase="Phase 2 — Backend Validation & API Layer (ML deferred to Phase 3)",
        description="Validates single-engine NASA C-MAPSS observations and batch CSV/TXT telemetry uploads.",
        supported_subsets=list(settings.SUPPORTED_SUBSETS),
        expected_columns=list(settings.CMAPSS_COLUMNS),
        max_upload_size_mb=settings.MAX_UPLOAD_SIZE_MB,
        endpoints=[
            EndpointDescription(method="GET", path="/api/health", purpose="Service health and runtime status"),
            EndpointDescription(method="GET", path="/api/info", purpose="API metadata and expected C-MAPSS schema"),
            EndpointDescription(method="POST", path="/api/engine/validate", purpose="Validate a single engine observation payload"),
            EndpointDescription(method="POST", path="/api/engines/upload", purpose="Validate an uploaded C-MAPSS CSV/TXT file"),
        ],
    )


@app.post("/api/engine/validate", response_model=EngineValidationResponse, tags=["Validation"])
async def validate_engine_input(payload: EngineObservationInput) -> EngineValidationResponse:
    """Validate a single engine's operational settings and 21 sensor measurements."""
    return EngineValidationResponse(
        valid=True,
        message="Engine observation payload is valid (ML prediction not enabled in Phase 2).",
        unit_number=payload.unit_number,
        time_in_cycles=payload.time_in_cycles,
        subset=payload.subset,
        feature_count=24,  # 3 operational settings + 21 sensors
        ml_prediction_enabled=False,
    )


@app.post("/api/engines/upload", response_model=CSVValidationSummary, tags=["Validation"])
async def upload_and_validate_csv(
    file: UploadFile = File(..., description="NASA C-MAPSS .csv, .txt, or .tsv file"),
    subset: Optional[SubsetLiteral] = Query(default=None, description="Optional C-MAPSS subset (FD001-FD004)"),
) -> JSONResponse:
    """Validate an uploaded CSV/TXT file against the 26-column NASA C-MAPSS format."""
    # Read with a +1 byte cap so oversized files are rejected cleanly without excessive memory use
    raw_bytes = await file.read(settings.MAX_UPLOAD_SIZE_BYTES + 1)
    await file.close()

    status_code, summary = validate_cmapss_upload(
        filename=file.filename or "upload.csv",
        raw_bytes=raw_bytes,
        subset=subset,
    )
    return JSONResponse(status_code=status_code, content=summary.model_dump())
