"""
Independent FastAPI Backend Test Suite (Phase 2 + Phase 3)
Run with: python -m pytest backend/test_api.py -v
"""

import sys
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from fastapi.testclient import TestClient
from sklearn.metrics import mean_absolute_error, r2_score, root_mean_squared_error

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from config import settings  # noqa: E402
from main import app  # noqa: E402
from predict import clear_model_cache, load_model_artifact  # noqa: E402
from preprocessing import apply_regime_normalization, build_fd001_features  # noqa: E402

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
    assert body["ml_prediction_enabled"] is True
    assert body["available_models"] == ["FD001", "FD002", "FD003", "FD004"]

    assert client.get("/docs").status_code == 200
    assert client.get("/redoc").status_code == 200


def test_api_info():
    res = client.get("/api/info")
    assert res.status_code == 200
    body = res.json()
    assert body["app_name"] == settings.APP_NAME
    assert len(body["expected_columns"]) == 26
    assert body["supported_subsets"] == ["FD001", "FD002", "FD003", "FD004"]
    assert any(ep["path"] == "/api/predict" for ep in body["endpoints"])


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
    assert ok_body["ml_prediction_enabled"] is True

    bad_missing = _valid_engine_payload()
    del bad_missing["sensor_21"]
    r1 = client.post("/api/engine/validate", json=bad_missing)
    assert r1.status_code == 422
    assert r1.json()["error_type"] == "validation_error"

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

    assert client.post("/api/engines/upload", files={"file": ("bad.json", b"{}", "application/json")}).status_code == 400
    assert client.post("/api/engines/upload", files={"file": ("empty.csv", b"", "text/csv")}).status_code == 400
    assert client.post("/api/engines/upload", files={"file": ("short.csv", b"unit_number,time_in_cycles\n1,1\n", "text/csv")}).status_code == 422

    bad_row = ",".join(["1", "1", "bad_float", "0.0", "100.0"] + [str(100 + i) for i in range(1, 22)])
    res_mal = client.post("/api/engines/upload", files={"file": ("malformed.csv", f"{header}\n{bad_row}\n".encode(), "text/csv")})
    assert res_mal.status_code == 422
    assert res_mal.json()["malformed_rows_count"] == 1

    non_inc = f"{header}\n{row2}\n{row1}\n".encode("utf-8")
    assert client.post("/api/engines/upload", files={"file": ("non_inc.csv", non_inc, "text/csv")}).status_code == 422

    oversized = b"a" * (settings.MAX_UPLOAD_SIZE_BYTES + 10)
    assert client.post("/api/engines/upload", files={"file": ("huge.csv", oversized, "text/csv")}).status_code == 413


def test_predict_all_subsets_and_compare_against_direct_model():
    expected_counts = {"FD001": 100, "FD002": 259, "FD003": 100, "FD004": 248}
    expected_rmse = {"FD001": 17.5127, "FD002": 28.2598, "FD003": 18.9115, "FD004": 29.1516}
    data_dir = PROJECT_ROOT / "nasa-turbofan-engine-degradation-simulation"

    for subset in ("FD001", "FD002", "FD003", "FD004"):
        test_path = data_dir / f"test_{subset}.txt"
        rul_path = data_dir / f"RUL_{subset}.txt"
        y_true = pd.read_csv(rul_path, sep=r"\s+", header=None, names=["RUL"])["RUL"].to_numpy()

        with open(test_path, "rb") as f:
            res = client.post(
                f"/api/predict?subset={subset}",
                files={"file": (f"test_{subset}.txt", f, "text/plain")},
            )
        assert res.status_code == 200
        body = res.json()
        assert body["subset"] == subset
        assert body["status"] == "success"
        assert body["target_type"] == "capped_rul"
        assert body["rul_cap"] == 125
        assert body["total_engines"] == expected_counts[subset]
        assert len(body["predictions"]) == expected_counts[subset]

        api_preds = np.array([item["predicted_rul"] for item in body["predictions"]], dtype=float)
        assert np.all(np.isfinite(api_preds))

        # Direct model comparison
        artifact = load_model_artifact(subset)
        df_te = pd.read_csv(test_path, sep=r"\s+", header=None, names=list(settings.CMAPSS_COLUMNS))
        df_te = df_te.sort_values(["unit_number", "time_in_cycles"]).reset_index(drop=True)

        if subset == "FD001":
            feat_df = build_fd001_features(df_te, artifact["base_columns"], artifact["sensor_columns"])
            feat_df["unit_number"] = df_te["unit_number"].values
            X_direct = feat_df.groupby("unit_number", as_index=False).last()[artifact["feature_columns"]]
        elif subset == "FD003":
            X_direct = df_te.groupby("unit_number", as_index=False).last()[artifact["feature_columns"]]
        else:
            norm_df = apply_regime_normalization(
                df_te,
                artifact["op_scaler"],
                artifact["kmeans"],
                artifact["regime_means"],
                artifact["regime_stds"],
                artifact["sensor_columns"],
            )
            X_direct = norm_df.groupby("unit_number", as_index=False).last()[artifact["feature_columns"]]

        direct_preds = artifact["pipeline"].predict(X_direct)
        assert np.allclose(api_preds, direct_preds, atol=1e-4)

        rmse = root_mean_squared_error(y_true, api_preds)
        assert abs(rmse - expected_rmse[subset]) < 0.01


def test_predict_missing_corrupted_model_and_invalid_inputs(tmp_path, monkeypatch):
    # Invalid subset
    fd001_path = PROJECT_ROOT / "nasa-turbofan-engine-degradation-simulation" / "test_FD001.txt"
    with open(fd001_path, "rb") as f:
        res_sub = client.post("/api/predict?subset=FD999", files={"file": ("test_FD001.txt", f, "text/plain")})
    assert res_sub.status_code == 422

    # Invalid CSV
    res_csv = client.post("/api/predict?subset=FD001", files={"file": ("bad.csv", b"a,b\n1,2\n", "text/csv")})
    assert res_csv.status_code == 422
    assert res_csv.json()["error_type"] == "csv_validation_error"

    # Missing model artifact
    monkeypatch.setattr(settings, "SAVED_MODELS_DIR", tmp_path)
    clear_model_cache()


def test_fast_slope_matches_reference_and_concurrent_requests():
    from concurrent.futures import ThreadPoolExecutor
    from preprocessing import _fast_rolling_slope_10, compute_slope

    arr = np.linspace(642.0, 645.5, 45) + np.sin(np.arange(45)) * 0.2
    fast = _fast_rolling_slope_10(arr)
    ref = pd.Series(arr).rolling(window=10, min_periods=2).apply(compute_slope, raw=True).fillna(0.0).to_numpy()
    assert np.allclose(fast, ref, atol=1e-12)

    fd001_path = PROJECT_ROOT / "nasa-turbofan-engine-degradation-simulation" / "test_FD001.txt"
    payload_bytes = fd001_path.read_bytes()

    def call_predict(_):
        r = client.post("/api/predict?subset=FD001", files={"file": ("test_FD001.txt", payload_bytes, "text/plain")})
        return r.status_code, r.json()["total_engines"], r.json()["predictions"][0]["predicted_rul"]

    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(call_predict, range(4)))

    assert all(code == 200 and cnt == 100 for code, cnt, _ in results)
    first_ruls = [r for _, _, r in results]
    assert len(set(first_ruls)) == 1

    with open(fd001_path, "rb") as f:
        res_missing = client.post("/api/predict?subset=FD001", files={"file": ("test_FD001.txt", f, "text/plain")})
    assert res_missing.status_code == 503

    # Corrupted model artifact
    corrupt_file = tmp_path / settings.MODEL_FILENAMES["FD001"]
    corrupt_file.write_bytes(b"not_a_valid_joblib_file")
    clear_model_cache()


def test_fast_slope_matches_reference_and_concurrent_requests():
    from concurrent.futures import ThreadPoolExecutor
    from preprocessing import _fast_rolling_slope_10, compute_slope

    arr = np.linspace(642.0, 645.5, 45) + np.sin(np.arange(45)) * 0.2
    fast = _fast_rolling_slope_10(arr)
    ref = pd.Series(arr).rolling(window=10, min_periods=2).apply(compute_slope, raw=True).fillna(0.0).to_numpy()
    assert np.allclose(fast, ref, atol=1e-12)

    fd001_path = PROJECT_ROOT / "nasa-turbofan-engine-degradation-simulation" / "test_FD001.txt"
    payload_bytes = fd001_path.read_bytes()

    def call_predict(_):
        r = client.post("/api/predict?subset=FD001", files={"file": ("test_FD001.txt", payload_bytes, "text/plain")})
        return r.status_code, r.json()["total_engines"], r.json()["predictions"][0]["predicted_rul"]

    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(call_predict, range(4)))

    assert all(code == 200 and cnt == 100 for code, cnt, _ in results)
    first_ruls = [r for _, _, r in results]
    assert len(set(first_ruls)) == 1

    with open(fd001_path, "rb") as f:
        res_corrupt = client.post("/api/predict?subset=FD001", files={"file": ("test_FD001.txt", f, "text/plain")})
    assert res_corrupt.status_code == 503

    clear_model_cache()


def test_fast_slope_matches_reference_and_concurrent_requests():
    from concurrent.futures import ThreadPoolExecutor
    from preprocessing import _fast_rolling_slope_10, compute_slope

    arr = np.linspace(642.0, 645.5, 45) + np.sin(np.arange(45)) * 0.2
    fast = _fast_rolling_slope_10(arr)
    ref = pd.Series(arr).rolling(window=10, min_periods=2).apply(compute_slope, raw=True).fillna(0.0).to_numpy()
    assert np.allclose(fast, ref, atol=1e-12)

    fd001_path = PROJECT_ROOT / "nasa-turbofan-engine-degradation-simulation" / "test_FD001.txt"
    payload_bytes = fd001_path.read_bytes()

    def call_predict(_):
        r = client.post("/api/predict?subset=FD001", files={"file": ("test_FD001.txt", payload_bytes, "text/plain")})
        return r.status_code, r.json()["total_engines"], r.json()["predictions"][0]["predicted_rul"]

    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(call_predict, range(4)))

    assert all(code == 200 and cnt == 100 for code, cnt, _ in results)
    first_ruls = [r for _, _, r in results]
    assert len(set(first_ruls)) == 1

