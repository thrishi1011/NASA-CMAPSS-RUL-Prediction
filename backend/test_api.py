"""
Independent FastAPI Backend Test Suite (Phase 2)
Run with: pytest backend/test_api.py -v
"""

import os
import sys
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from main import app  # noqa: E402
from config import settings  # noqa: E402

client = TestClient(app)


def _valid_engine_payload():
    payload = {
        "subset": "FD001",
        "unit_number": 1,
        "time_in_cycles": 25,
        "setting_1": -0.0007,
        "setting_2": -0.0004,
        "setting_3": 100.0,
    }
    for i in range(1, 22):
        payload[f"sensor_{i}"] = 500.0 + i
    return payload


def test_health_and_docs():
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["ml_prediction_enabled"] is False

    assert client.get("/docs").status_code == 200
    assert client.get("/redoc").status_code == 200


def test_api_info():
    res = client.get("/api/info")
    assert res.status_code == 200
    body = res.json()
    assert body["app_name"] == settings.APP_NAME
    assert len(body["expected_columns"]) == 26
    assert body["supported_subsets"] == ["FD001", "FD002", "FD003", "FD004"]


def test_cors_headers():
    res = client.options(
        "/api/health",
        headers={
            "Origin": "http://localhost:8080",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert res.status_code == 200
    assert res.headers.get("access-control-allow-origin") == "http://localhost:8080"


def test_engine_validate_valid_and_invalid():
    ok_res = client.post("/api/engine/validate", json=_valid_engine_payload())
    assert ok_res.status_code == 200
    ok_body = ok_res.json()
    assert ok_body["valid"] is True
    assert ok_body["feature_count"] == 24
    assert ok_body["ml_prediction_enabled"] is False

    # Missing required sensor_21
    bad_missing = _valid_engine_payload()
    del bad_missing["sensor_21"]
    r1 = client.post("/api/engine/validate", json=bad_missing)
    assert r1.status_code == 422
    assert r1.json()["error_type"] == "validation_error"

    # Invalid unit_number (< 1) and extra field
    bad_vals = _valid_engine_payload()
    bad_vals["unit_number"] = 0
    bad_vals["unexpected_field"] = 123
    r2 = client.post("/api/engine/validate", json=bad_vals)
    assert r2.status_code == 422


def test_csv_upload_real_fd001_and_fd002():
    fd001_path = PROJECT_ROOT / "nasa-turbofan-engine-degradation-simulation" / "test_FD001.txt"
    with open(fd001_path, "rb") as f:
        res = client.post("/api/engines/upload?subset=FD001", files={"file": ("test_FD001.txt", f, "text/plain")})
    assert res.status_code == 200
    body = res.json()
    assert body["valid"] is True
    assert body["has_header"] is False
    assert body["total_rows"] == 13096
    assert body["engine_count"] == 100
    assert body["ml_prediction_enabled"] is False

    fd002_path = PROJECT_ROOT / "nasa-turbofan-engine-degradation-simulation" / "test_FD002.txt"
    with open(fd002_path, "rb") as f:
        res2 = client.post("/api/engines/upload?subset=FD002", files={"file": ("test_FD002.txt", f, "text/plain")})
    assert res2.status_code == 200
    assert res2.json()["valid"] is True
    assert res2.json()["engine_count"] == 259


def test_csv_upload_with_header_and_error_cases():
    header = ",".join(settings.CMAPSS_COLUMNS)
    row1 = ",".join(["1", "1", "0.0", "0.0", "100.0"] + [str(100 + i) for i in range(1, 22)])
    row2 = ",".join(["1", "2", "0.0", "0.0", "100.0"] + [str(101 + i) for i in range(1, 22)])
    valid_csv = f"{header}\n{row1}\n{row2}\n".encode("utf-8")

    res_ok = client.post("/api/engines/upload", files={"file": ("sample.csv", valid_csv, "text/csv")})
    assert res_ok.status_code == 200
    assert res_ok.json()["valid"] is True
    assert res_ok.json()["has_header"] is True
    assert res_ok.json()["total_rows"] == 2

    # Wrong extension
    res_ext = client.post("/api/engines/upload", files={"file": ("bad.json", b"{}", "application/json")})
    assert res_ext.status_code == 400

    # Empty file
    res_empty = client.post("/api/engines/upload", files={"file": ("empty.csv", b"", "text/csv")})
    assert res_empty.status_code == 400

    # Missing columns
    res_cols = client.post("/api/engines/upload", files={"file": ("short.csv", b"unit_number,time_in_cycles\n1,1\n", "text/csv")})
    assert res_cols.status_code == 422
    assert res_cols.json()["valid"] is False

    # Malformed non-numeric row
    bad_row = ",".join(["1", "1", "bad_float", "0.0", "100.0"] + [str(100 + i) for i in range(1, 22)])
    res_mal = client.post("/api/engines/upload", files={"file": ("malformed.csv", f"{header}\n{bad_row}\n".encode(), "text/csv")})
    assert res_mal.status_code == 422
    assert res_mal.json()["malformed_rows_count"] == 1

    # Non-increasing cycle
    non_inc = f"{header}\n{row2}\n{row1}\n".encode("utf-8")
    res_cyc = client.post("/api/engines/upload", files={"file": ("non_inc.csv", non_inc, "text/csv")})
    assert res_cyc.status_code == 422
    assert res_cyc.json()["valid"] is False

    # Oversized file (> 15 MB)
    oversized = b"a" * (settings.MAX_UPLOAD_SIZE_BYTES + 10)
    res_big = client.post("/api/engines/upload", files={"file": ("huge.csv", oversized, "text/csv")})
    assert res_big.status_code == 413
