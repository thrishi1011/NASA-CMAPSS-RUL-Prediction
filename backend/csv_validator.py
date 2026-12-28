"""
Safe in-memory CSV / NASA C-MAPSS text file validation (Phase 2).
Performs structural and data-type validation only — no scaling, imputation,
feature engineering, or ML model execution.
"""

import math
import os
import re
from typing import Dict, List, Optional, Tuple

from config import settings
from schemas import CSVValidationSummary, SubsetLiteral


_SPLIT_RE = re.compile(r"[\s,;]+")


def _split_tokens(line: str) -> List[str]:
    return [tok for tok in _SPLIT_RE.split(line.strip()) if tok != ""]


def _is_number(token: str) -> bool:
    try:
        val = float(token)
        return math.isfinite(val)
    except ValueError:
        return False


def validate_cmapss_upload(
    filename: str,
    raw_bytes: bytes,
    subset: Optional[SubsetLiteral] = None,
) -> Tuple[int, CSVValidationSummary]:
    """
    Validate an uploaded CSV/TXT/TSV file against the 26-column NASA C-MAPSS schema.
    Returns (http_status_code, CSVValidationSummary).
    """
    safe_name = os.path.basename(filename or "upload.csv")
    ext = os.path.splitext(safe_name)[1].lower()
    file_size = len(raw_bytes)

    def fail(status_code: int, errors: List[str], warnings: Optional[List[str]] = None, **kwargs) -> Tuple[int, CSVValidationSummary]:
        return status_code, CSVValidationSummary(
            valid=False,
            filename=safe_name,
            file_size_bytes=file_size,
            subset=subset,
            has_header=kwargs.get("has_header", False),
            total_rows=kwargs.get("total_rows", 0),
            total_columns=kwargs.get("total_columns", 0),
            engine_count=kwargs.get("engine_count", 0),
            min_cycle=kwargs.get("min_cycle"),
            max_cycle=kwargs.get("max_cycle"),
            missing_values_count=kwargs.get("missing_values_count", 0),
            malformed_rows_count=kwargs.get("malformed_rows_count", 0),
            warnings=warnings or [],
            errors=errors,
            ml_prediction_enabled=False,
        )

    if ext not in settings.ALLOWED_EXTENSIONS:
        return fail(
            400,
            [f"Unsupported file extension '{ext or 'none'}'. Allowed: {', '.join(sorted(settings.ALLOWED_EXTENSIONS))}."],
        )

    if file_size == 0:
        return fail(400, ["Uploaded file is empty."])

    if file_size > settings.MAX_UPLOAD_SIZE_BYTES:
        return fail(
            413,
            [f"File size ({file_size} bytes) exceeds maximum allowed ({settings.MAX_UPLOAD_SIZE_MB} MB)."],
        )

    try:
        text = raw_bytes.decode("utf-8")
    except UnicodeDecodeError:
        return fail(400, ["File must be valid UTF-8 encoded text."])

    lines = [line.strip() for line in text.splitlines() if line.strip()]
    if not lines:
        return fail(400, ["Uploaded file contains no non-empty rows."])

    first_tokens = _split_tokens(lines[0])
    has_header = any(not _is_number(tok) for tok in first_tokens)
    expected_cols = list(settings.CMAPSS_COLUMNS)

    if has_header:
        header_lower = [tok.lower() for tok in first_tokens]
        total_columns = len(header_lower)
        missing_cols = [col for col in expected_cols if col not in header_lower]
        if total_columns != len(expected_cols) or missing_cols:
            errors = []
            if total_columns != len(expected_cols):
                errors.append(f"Expected {len(expected_cols)} columns, found {total_columns}.")
            if missing_cols:
                errors.append(f"Missing required columns: {', '.join(missing_cols[:8])}{'...' if len(missing_cols) > 8 else ''}.")
            return fail(422, errors, has_header=True, total_columns=total_columns)
        col_index = {name: header_lower.index(name) for name in expected_cols}
        data_lines = lines[1:]
    else:
        total_columns = len(first_tokens)
        if total_columns != len(expected_cols):
            return fail(
                422,
                [f"Expected {len(expected_cols)} columns for headerless C-MAPSS data, found {total_columns}."],
                has_header=False,
                total_columns=total_columns,
            )
        col_index = {name: idx for idx, name in enumerate(expected_cols)}
        data_lines = lines

    if not data_lines:
        return fail(422, ["File contains a header row but no data rows."], has_header=has_header, total_columns=total_columns)

    malformed_rows = 0
    missing_values = 0
    errors: List[str] = []
    warnings: List[str] = []
    engine_cycles: Dict[int, List[int]] = {}
    setting_1_vals: List[float] = []

    for row_offset, line in enumerate(data_lines, start=2 if has_header else 1):
        tokens = _split_tokens(line)
        if len(tokens) != len(expected_cols):
            malformed_rows += 1
            if len(errors) < 5:
                errors.append(f"Row {row_offset}: expected {len(expected_cols)} values, found {len(tokens)}.")
            continue

        row_missing = sum(1 for tok in tokens if tok.lower() in {"", "na", "nan", "null", "none"})
        if row_missing > 0:
            missing_values += row_missing
            malformed_rows += 1
            if len(errors) < 5:
                errors.append(f"Row {row_offset}: contains missing/NaN values.")
            continue

        if not all(_is_number(tok) for tok in tokens):
            malformed_rows += 1
            if len(errors) < 5:
                errors.append(f"Row {row_offset}: contains non-numeric or non-finite values.")
            continue

        unit_raw = float(tokens[col_index["unit_number"]])
        cycle_raw = float(tokens[col_index["time_in_cycles"]])
        if not unit_raw.is_integer() or unit_raw < 1 or not cycle_raw.is_integer() or cycle_raw < 1:
            malformed_rows += 1
            if len(errors) < 5:
                errors.append(f"Row {row_offset}: unit_number and time_in_cycles must be integers >= 1.")
            continue

        unit_id = int(unit_raw)
        cycle_num = int(cycle_raw)
        engine_cycles.setdefault(unit_id, []).append(cycle_num)
        setting_1_vals.append(float(tokens[col_index["setting_1"]]))

    if malformed_rows > 0:
        return fail(
            422,
            errors,
            has_header=has_header,
            total_rows=len(data_lines),
            total_columns=total_columns,
            engine_count=len(engine_cycles),
            missing_values_count=missing_values,
            malformed_rows_count=malformed_rows,
        )

    # Check strictly increasing cycles per engine
    non_increasing_units = []
    all_cycles: List[int] = []
    for unit_id, cycles in engine_cycles.items():
        all_cycles.extend(cycles)
        for i in range(1, len(cycles)):
            if cycles[i] <= cycles[i - 1]:
                non_increasing_units.append(unit_id)
                break

    if non_increasing_units:
        return fail(
            422,
            [f"Cycles are not strictly increasing for engine(s): {non_increasing_units[:5]}."],
            has_header=has_header,
            total_rows=len(data_lines),
            total_columns=total_columns,
            engine_count=len(engine_cycles),
            min_cycle=min(all_cycles),
            max_cycle=max(all_cycles),
        )

    # Check operating-condition consistency when subset is specified
    if subset and setting_1_vals:
        op_span = max(setting_1_vals) - min(setting_1_vals)
        is_multi_condition = op_span > 5.0
        if subset in {"FD001", "FD003"} and is_multi_condition:
            warnings.append(
                f"Selected subset {subset} expects 1 operating condition, but setting_1 spans {op_span:.2f} (resembles FD002/FD004)."
            )
        elif subset in {"FD002", "FD004"} and not is_multi_condition:
            warnings.append(
                f"Selected subset {subset} expects 6 operating conditions, but setting_1 spans {op_span:.4f} (resembles FD001/FD003)."
            )

    summary = CSVValidationSummary(
        valid=True,
        filename=safe_name,
        file_size_bytes=file_size,
        subset=subset,
        has_header=has_header,
        total_rows=len(data_lines),
        total_columns=total_columns,
        engine_count=len(engine_cycles),
        min_cycle=min(all_cycles),
        max_cycle=max(all_cycles),
        missing_values_count=0,
        malformed_rows_count=0,
        warnings=warnings,
        errors=[],
        ml_prediction_enabled=False,
    )
    return 200, summary
