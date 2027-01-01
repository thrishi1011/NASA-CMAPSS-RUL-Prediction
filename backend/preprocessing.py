"""
Subset-specific preprocessing for TurbofanIQ (Phase 3).
Reproduces the exact feature engineering and regime normalization from
Predicting_Machine_Failure.ipynb without data leakage.
"""

import io
import re
from typing import Any, Dict, List, Tuple

import numpy as np
import pandas as pd

from config import settings


SETTING_COLS = ["setting_1", "setting_2", "setting_3"]
_SPLIT_RE = re.compile(r"[\s,;]+")


def compute_slope(values: np.ndarray) -> float:
    """Ordinary least squares linear slope over a causal window."""
    n = len(values)
    if n < 2:
        return 0.0
    t = np.arange(n, dtype=float)
    t_centered = t - t.mean()
    denom = float(np.dot(t_centered, t_centered))
    if denom == 0.0:
        return 0.0
    return float(np.dot(t_centered, values - values.mean()) / denom)


def parse_cmapss_bytes(raw_bytes: bytes) -> pd.DataFrame:
    """
    Parse validated C-MAPSS CSV/TXT/TSV bytes into a DataFrame with standard
    26 columns, sorted chronologically per engine.
    """
    text = raw_bytes.decode("utf-8")
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    first_tokens = [tok for tok in _SPLIT_RE.split(lines[0]) if tok != ""]

    expected_cols = list(settings.CMAPSS_COLUMNS)
    has_header = any(not _is_finite_float(tok) for tok in first_tokens)

    if has_header:
        header_lower = [tok.lower() for tok in first_tokens]
        data_rows = [[float(tok) for tok in _SPLIT_RE.split(line) if tok != ""] for line in lines[1:]]
        df = pd.DataFrame(data_rows, columns=header_lower)[expected_cols]
    else:
        data_rows = [[float(tok) for tok in _SPLIT_RE.split(line) if tok != ""] for line in lines]
        df = pd.DataFrame(data_rows, columns=expected_cols)

    df["unit_number"] = df["unit_number"].astype(int)
    df["time_in_cycles"] = df["time_in_cycles"].astype(int)
    return df.sort_values(["unit_number", "time_in_cycles"]).reset_index(drop=True)


def _is_finite_float(token: str) -> bool:
    try:
        return np.isfinite(float(token))
    except ValueError:
        return False


def _fast_rolling_slope_10(values: np.ndarray) -> np.ndarray:
    """
    Exact causal 10-cycle OLS slope for a single engine's 1D sensor array.
    Matches rolling(window=10, min_periods=2).apply(compute_slope, raw=True)
    within floating-point precision (~1e-12) at ~15x higher speed.
    """
    n = len(values)
    out = np.zeros(n, dtype=float)
    if n < 2:
        return out

    # Prefix rows 1..min(9, n-1)
    prefix_end = min(9, n)
    for idx in range(1, prefix_end):
        out[idx] = compute_slope(values[: idx + 1])

    if n >= 10:
        windows = np.lib.stride_tricks.sliding_window_view(values, 10)
        t_centered = np.arange(10, dtype=float) - 4.5
        denom = float(np.dot(t_centered, t_centered))  # 82.5
        out[9:] = (windows @ t_centered) / denom

    return out


def build_fd001_features(
    df: pd.DataFrame,
    base_cols: List[str],
    sensor_cols: List[str],
) -> pd.DataFrame:
    """
    Causal per-engine Rolling Std (w=5) and Rolling Slope (w=10) for FD001,
    matching the exact column order in Predicting_Machine_Failure.ipynb.
    """
    df_sorted = df.sort_values(["unit_number", "time_in_cycles"]).reset_index(drop=True)
    feat_df = df_sorted[base_cols].copy()

    grouped = df_sorted.groupby("unit_number", sort=False)
    for col in sensor_cols:
        feat_df[f"{col}_rstd5"] = (
            grouped[col]
            .rolling(window=5, min_periods=1)
            .std()
            .reset_index(level=0, drop=True)
            .fillna(0.0)
        )
        slope_parts = [_fast_rolling_slope_10(grp.to_numpy(dtype=float)) for _, grp in grouped[col]]
        feat_df[f"{col}_slope10"] = np.concatenate(slope_parts) if slope_parts else np.array([], dtype=float)

    return feat_df


def apply_regime_normalization(
    df: pd.DataFrame,
    op_scaler: Any,
    kmeans: Any,
    regime_means: pd.DataFrame,
    regime_stds: pd.DataFrame,
    sensor_cols: List[str],
) -> pd.DataFrame:
    """
    Apply saved 6-regime KMeans + per-regime z-score normalization for FD002/FD004
    using training-fitted statistics only.
    """
    df_out = df.sort_values(["unit_number", "time_in_cycles"]).reset_index(drop=True).copy()
    ops_scaled = op_scaler.transform(df_out[SETTING_COLS])
    regimes = kmeans.predict(ops_scaled)
    df_out["op_regime"] = regimes

    for col in sensor_cols:
        means = df_out["op_regime"].map(regime_means[col])
        stds = df_out["op_regime"].map(regime_stds[col])
        df_out[col] = (df_out[col] - means) / stds

    return df_out


def prepare_inference_features(
    df_raw: pd.DataFrame,
    artifact: Dict[str, Any],
) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """
    Transform validated raw C-MAPSS rows into the exact last-cycle feature matrix
    expected by the subset's trained model artifact.

    Returns (X_features, engine_meta_df[['unit_number', 'time_in_cycles']]).
    """
    subset = artifact["subset"]
    feature_columns: List[str] = artifact["feature_columns"]
    df_sorted = df_raw.sort_values(["unit_number", "time_in_cycles"]).reset_index(drop=True)

    if subset == "FD001":
        feat_full = build_fd001_features(
            df_sorted,
            base_cols=artifact["base_columns"],
            sensor_cols=artifact["sensor_columns"],
        )
        feat_full["unit_number"] = df_sorted["unit_number"].values
        feat_full["time_in_cycles"] = df_sorted["time_in_cycles"].values
        last_rows = feat_full.groupby("unit_number", as_index=False).last()

    elif subset == "FD003":
        last_rows = df_sorted.groupby("unit_number", as_index=False).last()

    elif subset in ("FD002", "FD004"):
        df_norm = apply_regime_normalization(
            df_sorted,
            op_scaler=artifact["op_scaler"],
            kmeans=artifact["kmeans"],
            regime_means=artifact["regime_means"],
            regime_stds=artifact["regime_stds"],
            sensor_cols=artifact["sensor_columns"],
        )
        last_rows = df_norm.groupby("unit_number", as_index=False).last()

    else:
        raise ValueError(f"Unsupported subset in artifact: {subset}")

    last_rows = last_rows.sort_values("unit_number").reset_index(drop=True)
    meta_df = last_rows[["unit_number", "time_in_cycles"]].copy()
    X_features = last_rows[feature_columns].copy()
    return X_features, meta_df
