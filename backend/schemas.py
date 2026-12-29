"""
Pydantic v2 request and response schemas for TurbofanIQ (Phase 3).
Matches the exact 26-column NASA C-MAPSS feature structure.
"""

import math
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator


SubsetLiteral = Literal["FD001", "FD002", "FD003", "FD004"]


class EngineObservationInput(BaseModel):
    """Single-cycle NASA C-MAPSS engine observation for schema validation."""

    model_config = ConfigDict(extra="forbid")

    subset: Optional[SubsetLiteral] = Field(
        default=None,
        description="Optional C-MAPSS subset identifier (FD001-FD004).",
    )
    unit_number: int = Field(..., ge=1, description="Engine unit identifier (>= 1).")
    time_in_cycles: int = Field(..., ge=1, description="Operational cycle number (>= 1).")

    setting_1: float = Field(..., description="Operational setting 1.")
    setting_2: float = Field(..., description="Operational setting 2.")
    setting_3: float = Field(..., description="Operational setting 3.")

    sensor_1: float = Field(..., description="Sensor measurement 1.")
    sensor_2: float = Field(..., description="Sensor measurement 2.")
    sensor_3: float = Field(..., description="Sensor measurement 3.")
    sensor_4: float = Field(..., description="Sensor measurement 4.")
    sensor_5: float = Field(..., description="Sensor measurement 5.")
    sensor_6: float = Field(..., description="Sensor measurement 6.")
    sensor_7: float = Field(..., description="Sensor measurement 7.")
    sensor_8: float = Field(..., description="Sensor measurement 8.")
    sensor_9: float = Field(..., description="Sensor measurement 9.")
    sensor_10: float = Field(..., description="Sensor measurement 10.")
    sensor_11: float = Field(..., description="Sensor measurement 11.")
    sensor_12: float = Field(..., description="Sensor measurement 12.")
    sensor_13: float = Field(..., description="Sensor measurement 13.")
    sensor_14: float = Field(..., description="Sensor measurement 14.")
    sensor_15: float = Field(..., description="Sensor measurement 15.")
    sensor_16: float = Field(..., description="Sensor measurement 16.")
    sensor_17: float = Field(..., description="Sensor measurement 17.")
    sensor_18: float = Field(..., description="Sensor measurement 18.")
    sensor_19: float = Field(..., description="Sensor measurement 19.")
    sensor_20: float = Field(..., description="Sensor measurement 20.")
    sensor_21: float = Field(..., description="Sensor measurement 21.")

    @field_validator(
        "setting_1",
        "setting_2",
        "setting_3",
        *(f"sensor_{i}" for i in range(1, 22)),
    )
    @classmethod
    def check_finite(cls, value: float) -> float:
        if not math.isfinite(value):
            raise ValueError("Value must be a finite number (NaN/Inf not allowed).")
        return value


class EngineValidationResponse(BaseModel):
    valid: bool
    message: str
    unit_number: int
    time_in_cycles: int
    subset: Optional[SubsetLiteral] = None
    feature_count: int
    ml_prediction_enabled: bool = True


class CSVValidationSummary(BaseModel):
    valid: bool
    filename: str
    file_size_bytes: int
    subset: Optional[SubsetLiteral] = None
    has_header: bool
    total_rows: int
    total_columns: int
    engine_count: int
    min_cycle: Optional[int] = None
    max_cycle: Optional[int] = None
    missing_values_count: int
    malformed_rows_count: int
    warnings: List[str] = Field(default_factory=list)
    errors: List[str] = Field(default_factory=list)
    ml_prediction_enabled: bool = True


class EnginePredictionItem(BaseModel):
    unit_number: int
    time_in_cycles: int
    predicted_rul: float


class PredictionResponse(BaseModel):
    subset: SubsetLiteral
    total_engines: int
    engine_ids: List[int]
    predictions: List[EnginePredictionItem]
    status: str
    target_type: str = "capped_rul"
    rul_cap: int = 125
    note: str = (
        "Predictions come from models trained on capped RUL targets (max 125 cycles) "
        "and represent capped-target estimates rather than uncapped total remaining cycles."
    )
    warnings: List[str] = Field(default_factory=list)


class HealthResponse(BaseModel):
    status: str
    app_name: str
    version: str
    environment: str
    ml_prediction_enabled: bool = True
    available_models: List[str] = Field(default_factory=list)
    timestamp: str


class EndpointDescription(BaseModel):
    method: str
    path: str
    purpose: str


class InfoResponse(BaseModel):
    app_name: str
    version: str
    phase: str
    description: str
    supported_subsets: List[str]
    expected_columns: List[str]
    max_upload_size_mb: int
    endpoints: List[EndpointDescription]


class ErrorResponse(BaseModel):
    detail: str
    error_type: str
    errors: Optional[List[Dict[str, Any]]] = None
