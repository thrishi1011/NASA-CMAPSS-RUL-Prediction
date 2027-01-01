# TurbofanIQ — Predictive Maintenance & Remaining Useful Life (RUL) Platform

TurbofanIQ is an educational predictive-maintenance web application built on the **NASA C-MAPSS** turbofan engine degradation benchmark. It combines subset-specific Scikit-learn ML pipelines, a FastAPI validation and inference backend, and a responsive aerospace monitoring dashboard featuring Chart.js analytics and an illustrative Three.js 3D turbofan visualization.

> **Status:** Local full-stack application (Phases 1–5 complete). Not yet deployed to a public cloud host.

---

## 1. Problem Statement

Unscheduled aircraft engine maintenance causes costly downtime, while overly conservative fixed-interval maintenance replaces healthy components prematurely. **Remaining Useful Life (RUL)** prediction estimates how many operational cycles remain before an engine reaches failure, enabling condition-based maintenance planning.

---

## 2. NASA C-MAPSS Dataset

The dataset ([nasa-turbofan-engine-degradation-simulation](nasa-turbofan-engine-degradation-simulation)) contains four run-to-failure simulation subsets with `26` space-separated columns (`unit_number`, `time_in_cycles`, `setting_1`–`setting_3`, and `sensor_1`–`sensor_21`):

| Subset | Train Engines | Test Engines | Operating Conditions | Fault Modes | Test RUL Range |
|---|---:|---:|---:|---|---:|
| **`FD001`** | `100` | `100` | `1` (Sea Level) | `1` (HPC Degradation) | `7 – 145` |
| **`FD002`** | `260` | `259` | `6` | `1` (HPC Degradation) | `6 – 194` |
| **`FD003`** | `100` | `100` | `1` (Sea Level) | `2` (HPC + Fan) | `6 – 145` |
| **`FD004`** | `249` | `248` | `6` | `2` (HPC + Fan) | `6 – 195` |

---

## 3. Project Architecture

```text
Frontend (HTML5 / CSS3 / Vanilla JS / Chart.js / Three.js)
   │  fetch() + FormData + CORS
   ▼
FastAPI Backend (backend/main.py)
   ├── csv_validator.py   ──▶ Schema, size (15 MB), type, and cycle-order checks
   ├── preprocessing.py   ──▶ Subset-specific causal features & regime normalization
   ├── predict.py         ──▶ Cached joblib model loading & output validation
   └── saved_models/      ──▶ fd001_model.joblib .. fd004_model.joblib
```

---

## 4. ML Methodology, Feature Engineering & Verified Results

All experiments and training pipelines are documented in [Predicting_Machine_Failure.ipynb](Predicting_Machine_Failure.ipynb):

- **Leakage-Free Validation:** `5-fold GroupKFold` grouped by `unit_number` so no engine appears in both training and validation. Test-matched truncated cutoffs are used alongside full-trajectory CV to eliminate early-life distribution mismatch (`37.79` full CV RMSE vs. `26.78` baseline test RMSE).
- **Target Engineering:** Training RUL is capped at `125` cycles (`min(RUL, 125)`) because early healthy cycles show minimal degradation; all CV and test evaluations are scored against **original uncapped RUL**.
- **Feature Engineering:**
  - **`FD001` (`48` features):** Drops `7` constant columns, adds causal per-engine **5-cycle Rolling Std (`_rstd5`)** and **10-cycle Linear Slope (`_slope10`)** on `15` active sensors, plus `StandardScaler`.
  - **`FD003` (`19` features):** Drops `6` constant columns (retaining `sensor_10` due to Fan degradation), plus `StandardScaler`.
  - **`FD002` & `FD004` (`25` features):** Fits `StandardScaler` + `KMeans(n_clusters=6)` on `(setting_1, setting_2, setting_3)` on training data only, then applies per-regime z-score normalization to all `21` sensors.

### Verified Offline Test & CV Results

| Subset | Selected Pipeline | Features | Truncated CV RMSE | Official Test RMSE | Official Test MAE | Official Test R² |
|---|---|---:|---:|---:|---:|---:|
| **`FD001`** | `RandomForest` + `Cap(125)` + `Std(5)` + `Slope(10)` | `48` | `19.76` | `17.51` | `12.84` | `0.8224` |
| **`FD002`** | `RandomForest` + `RegimeNorm(6)` + `Cap(125)` | `25` | `27.48` | `28.26` | `19.89` | `0.7239` |
| **`FD003`** | `RandomForest` + `Cap(125)` | `19` | `18.98` | `18.91` | `14.43` | `0.7913` |
| **`FD004`** | `RandomForest` + `RegimeNorm(6)` + `Cap(125)` | `25` | `29.98` | `29.15` | `21.54` | `0.7141` |

---

## 5. Technology Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript, Chart.js `4.4.7`, Three.js `r128`, IndexedDB (`TurbofanStore`)
- **Backend:** Python `3.11+`, FastAPI, Uvicorn, Pydantic v2, `python-multipart`
- **ML & Data:** Scikit-learn, pandas, NumPy, joblib, pytest, httpx

---

## 6. API Endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health` | Service status, environment, and loaded model subsets (`FD001`–`FD004`) |
| `GET` | `/api/info` | API metadata, supported subsets, upload size limit, and expected 26 columns |
| `POST` | `/api/engine/validate` | Validate a single 26-field C-MAPSS JSON observation |
| `POST` | `/api/engines/upload` | Validate an uploaded `.csv` / `.txt` / `.tsv` file without running inference |
| `POST` | `/api/predict?subset=FD001` | Validate upload, run subset-specific preprocessing & model, return engine-wise RUL |

Interactive API docs are available at `/docs` (Swagger UI) and `/redoc` (ReDoc).

---

## 7. Project Folder Structure

```text
NASA-CMAPSS-RUL-Prediction/
├── Predicting_Machine_Failure.ipynb   # Complete ML experiments & training notebook
├── README.md
├── backend/
│   ├── main.py                        # FastAPI app, CORS, error handlers, endpoints
│   ├── config.py                      # Environment settings & model path mapping
│   ├── schemas.py                     # Pydantic v2 request/response schemas
│   ├── csv_validator.py               # In-memory C-MAPSS file validation
│   ├── preprocessing.py               # Causal rolling features & regime normalization
│   ├── predict.py                     # Cached model loading & inference
│   ├── test_api.py                    # Pytest integration suite (9 tests)
│   ├── requirements.txt
│   └── saved_models/                  # fd001_model.joblib .. fd004_model.joblib
├── frontend/
│   ├── index.html                     # Overview + 3D Turbofan
│   ├── engine.html                    # Individual Engine Monitoring
│   ├── predictions.html               # CSV Upload & Live RUL Predictions
│   ├── sensors.html                   # Sensor Analytics & Correlation Matrix
│   ├── performance.html               # Verified Model Performance Metrics
│   ├── about.html                     # Platform & C-MAPSS Overview
│   ├── css/                           # style.css, dashboard.css
│   └── js/                            # api.js, main.js, charts.js, turbofan3d.js, page controllers
└── nasa-turbofan-engine-degradation-simulation/
```

---

## 8. Setup & Running Locally (Windows PowerShell)

### Installation
```powershell
python -m pip install -r backend\requirements.txt
```

### Run Backend & Frontend
Open two PowerShell terminals in the project root:

```powershell
# Terminal 1 — Start FastAPI Backend (port 8000)
python -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000
```

```powershell
# Terminal 2 — Start Frontend Static Server (port 8080)
python -m http.server 8080 --directory frontend
```

Open **`http://localhost:8080/predictions.html`** (or `http://localhost:8080/index.html`) in your browser.

### Run Automated Tests
```powershell
python -m pytest backend/test_api.py -v
```

---

## 9. Screenshots

*Local server screenshots are not included in the repository yet; open `http://localhost:8080/index.html` and `http://localhost:8080/predictions.html` locally to view the live Overview (3D Turbofan) and RUL Predictions pages.*

---

## 10. Limitations & Future Improvements

1. **Capped-target predictions:** Models are trained on `min(RUL, 125)`, so predicted values represent capped-target RUL estimates (`≤ 125` cycles).
2. **Ground-truth labels:** Prediction-only CSV uploads do not include `RUL_*.txt`, so live test error metrics are not computed during inference.
3. **Future improvements:** Uncertainty/conformal prediction intervals, hyperparameter tuning / gradient boosting comparisons, and cloud deployment.
