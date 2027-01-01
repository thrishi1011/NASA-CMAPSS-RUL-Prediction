"""
Reliable model loading and engine-wise RUL prediction for TurbofanIQ (Phase 3).
"""

from collections import OrderedDict
from pathlib import Path
from typing import Any, Dict, List, Tuple

import joblib
import numpy as np
import pandas as pd

from config import settings
from preprocessing import prepare_inference_features
from schemas import EnginePredictionItem, SubsetLiteral


class ModelLoadError(Exception):
    """Raised when a subset's model artifact is missing, unreadable, or invalid."""


class PredictionValidationError(Exception):
    """Raised when model predictions contain non-finite or invalid outputs."""


_MODEL_CACHE: "OrderedDict[Tuple[str, str], Dict[str, Any]]" = OrderedDict()


def get_model_path(subset: SubsetLiteral) -> Path:
    if subset not in settings.MODEL_FILENAMES:
        raise ModelLoadError(f"Unsupported subset: {subset}")
    return settings.SAVED_MODELS_DIR / settings.MODEL_FILENAMES[subset]


def list_available_models() -> List[str]:
    available: List[str] = []
    for subset in settings.SUPPORTED_SUBSETS:
        if get_model_path(subset).is_file():
            available.append(subset)
    return available


def load_model_artifact(subset: SubsetLiteral) -> Dict[str, Any]:
    """
    Load and cache the trained artifact for a specific C-MAPSS subset.
    Never substitutes another subset's model.
    """
    model_path = get_model_path(subset)
    cache_key = (subset, str(model_path.resolve()))

    if cache_key in _MODEL_CACHE:
        _MODEL_CACHE.move_to_end(cache_key)
        return _MODEL_CACHE[cache_key]

    if model_path.resolve().parent != settings.SAVED_MODELS_DIR.resolve():
        raise ModelLoadError(f"Invalid model path configuration for subset {subset}.")

    if not model_path.is_file():
        raise ModelLoadError(f"Model artifact for subset {subset} is unavailable.")

    try:
        artifact = joblib.load(model_path)
    except Exception as exc:
        raise ModelLoadError(f"Failed to load model artifact for {subset}: corrupted or incompatible file.") from exc

    required_keys = {"subset", "pipeline", "feature_columns", "sensor_columns", "rul_cap"}
    if not isinstance(artifact, dict) or not required_keys.issubset(artifact.keys()):
        raise ModelLoadError(f"Model artifact for {subset} is missing required metadata.")

    if artifact["subset"] != subset:
        raise ModelLoadError(
            f"Artifact subset mismatch: expected {subset}, found {artifact['subset']}."
        )

    _MODEL_CACHE[cache_key] = artifact
    while len(_MODEL_CACHE) > max(1, settings.MAX_CACHED_MODELS):
        _MODEL_CACHE.popitem(last=False)
    return artifact


def clear_model_cache() -> None:
    _MODEL_CACHE.clear()


def predict_from_dataframe(
    df_raw: pd.DataFrame,
    subset: SubsetLiteral,
) -> Dict[str, Any]:
    """
    Apply subset-specific preprocessing to validated C-MAPSS rows,
    run the corresponding trained pipeline, and return structured predictions.
    """
    artifact = load_model_artifact(subset)
    X_features, meta_df = prepare_inference_features(df_raw, artifact)

    expected_cols: List[str] = artifact["feature_columns"]
    if list(X_features.columns) != expected_cols:
        raise PredictionValidationError("Preprocessed feature order does not match trained model schema.")

    if X_features.isna().any().any():
        raise PredictionValidationError("Preprocessed features contain NaN values.")

    raw_preds = artifact["pipeline"].predict(X_features)
    preds = np.asarray(raw_preds, dtype=float)

    if preds.ndim != 1 or len(preds) != len(meta_df):
        raise PredictionValidationError("Model returned an unexpected prediction shape.")

    if not np.all(np.isfinite(preds)):
        raise PredictionValidationError("Model produced non-finite prediction values.")

    items: List[EnginePredictionItem] = []
    engine_ids: List[int] = []
    for row_idx, pred_val in enumerate(preds):
        unit_id = int(meta_df.iloc[row_idx]["unit_number"])
        cycle_num = int(meta_df.iloc[row_idx]["time_in_cycles"])
        engine_ids.append(unit_id)
        items.append(
            EnginePredictionItem(
                unit_number=unit_id,
                time_in_cycles=cycle_num,
                predicted_rul=round(float(pred_val), 4),
            )
        )

    return {
        "subset": subset,
        "total_engines": len(items),
        "engine_ids": engine_ids,
        "predictions": items,
        "rul_cap": int(artifact.get("rul_cap", 125)),
    }
