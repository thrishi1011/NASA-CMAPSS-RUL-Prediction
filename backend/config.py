"""
Environment-based configuration for the TurbofanIQ FastAPI backend (Phase 3).
"""

import os
from pathlib import Path
from typing import Dict, List, Set, Tuple


def _parse_origins(raw: str) -> List[str]:
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


BACKEND_DIR = Path(__file__).resolve().parent


class Settings:
    APP_NAME: str = os.getenv("TURBOFANIQ_APP_NAME", "TurbofanIQ API")
    API_VERSION: str = os.getenv("TURBOFANIQ_API_VERSION", "0.3.0")
    ENVIRONMENT: str = os.getenv("TURBOFANIQ_ENV", "development")

    CORS_ORIGINS: List[str] = _parse_origins(
        os.getenv(
            "TURBOFANIQ_CORS_ORIGINS",
            "http://localhost:8080,http://127.0.0.1:8080,"
            "http://localhost:5500,http://127.0.0.1:5500,"
            "http://localhost:3000,http://127.0.0.1:3000",
        )
    )

    MAX_UPLOAD_SIZE_MB: int = int(os.getenv("TURBOFANIQ_MAX_UPLOAD_MB", "15"))
    MAX_UPLOAD_SIZE_BYTES: int = MAX_UPLOAD_SIZE_MB * 1024 * 1024

    ALLOWED_EXTENSIONS: Set[str] = {".csv", ".txt", ".tsv"}
    SUPPORTED_SUBSETS: Tuple[str, ...] = ("FD001", "FD002", "FD003", "FD004")

    CMAPSS_COLUMNS: Tuple[str, ...] = (
        "unit_number",
        "time_in_cycles",
        "setting_1",
        "setting_2",
        "setting_3",
        *(f"sensor_{i}" for i in range(1, 22)),
    )

    SAVED_MODELS_DIR: Path = Path(
        os.getenv("TURBOFANIQ_MODELS_DIR", str(BACKEND_DIR / "saved_models"))
    )

    MAX_CACHED_MODELS: int = int(os.getenv("TURBOFANIQ_MAX_CACHED_MODELS", "2"))

    MODEL_FILENAMES: Dict[str, str] = {
        "FD001": os.getenv("TURBOFANIQ_FD001_MODEL", "fd001_model.joblib"),
        "FD002": os.getenv("TURBOFANIQ_FD002_MODEL", "fd002_model.joblib"),
        "FD003": os.getenv("TURBOFANIQ_FD003_MODEL", "fd003_model.joblib"),
        "FD004": os.getenv("TURBOFANIQ_FD004_MODEL", "fd004_model.joblib"),
    }


settings = Settings()
