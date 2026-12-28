"""
Environment-based configuration for the TurbofanIQ FastAPI backend (Phase 2).
"""

import os
from typing import List, Set, Tuple


def _parse_origins(raw: str) -> List[str]:
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


class Settings:
    APP_NAME: str = os.getenv("TURBOFANIQ_APP_NAME", "TurbofanIQ API")
    API_VERSION: str = os.getenv("TURBOFANIQ_API_VERSION", "0.2.0")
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


settings = Settings()
