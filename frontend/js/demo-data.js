/**
 * Centralized Demonstration Data & Verified Offline ML Evaluation Metrics
 * ----------------------------------------------------------------------
 * In Phase 2, these records will be replaced by FastAPI responses.
 * Note: Model performance metrics for FD001-FD004 reflect the verified
 * offline evaluation results from Predicting_Machine_Failure.ipynb.
 * Fleet monitoring & sensor series are clearly marked as demonstration data.
 */

window.TURBOFANIQ_DATA = {
  isDemoMode: true,

  overview: {
    totalEngines: 100,
    healthyEngines: 58,
    warningEngines: 28,
    criticalEngines: 14,
    avgPredictedRul: 74.6,
    healthDistribution: {
      healthy: 58,
      warning: 28,
      critical: 14
    },
    rulHistogram: {
      labels: ['0-30', '31-60', '61-90', '91-125'],
      counts: [14, 28, 31, 27]
    },
    recentActivity: [
      { unitId: 'FD001-024', cycle: 186, predictedRul: 14.2, status: 'Critical', updated: 'Snapshot #100' },
      { unitId: 'FD001-031', cycle: 174, predictedRul: 21.8, status: 'Critical', updated: 'Snapshot #100' },
      { unitId: 'FD001-017', cycle: 165, predictedRul: 44.5, status: 'Warning', updated: 'Snapshot #100' },
      { unitId: 'FD001-003', cycle: 126, predictedRul: 53.2, status: 'Warning', updated: 'Snapshot #100' },
      { unitId: 'FD001-006', cycle: 105, predictedRul: 94.3, status: 'Healthy', updated: 'Snapshot #100' },
      { unitId: 'FD001-001', cycle: 31, predictedRul: 123.1, status: 'Healthy', updated: 'Snapshot #100' }
    ]
  },

  engines: [
    {
      id: 'FD001-001',
      subset: 'FD001',
      currentCycle: 31,
      predictedRul: 123.1,
      status: 'Healthy',
      summary: 'Operating normally under sea-level conditions. Temperatures and core speeds remain within nominal baseline.',
      sensors: {
        sensor_2: 642.18,
        sensor_3: 1586.42,
        sensor_4: 1401.85,
        sensor_7: 554.12,
        sensor_11: 47.29,
        sensor_12: 522.04,
        sensor_14: 8132.15,
        sensor_15: 8.409
      },
      cycles: [5, 10, 15, 20, 25, 31],
      sensor2Trend: [642.02, 642.11, 642.08, 642.15, 642.14, 642.18],
      sensor4Trend: [1398.9, 1399.4, 1400.1, 1400.8, 1401.3, 1401.85],
      rulHistory: [125.0, 125.0, 124.8, 124.2, 123.6, 123.1]
    },
    {
      id: 'FD001-003',
      subset: 'FD001',
      currentCycle: 126,
      predictedRul: 53.2,
      status: 'Warning',
      summary: 'Moderate HPC thermal drift observed in T30/T50 and static pressure ratio. Schedule inspection within 30-50 cycles.',
      sensors: {
        sensor_2: 642.84,
        sensor_3: 1592.30,
        sensor_4: 1413.40,
        sensor_7: 552.96,
        sensor_11: 47.74,
        sensor_12: 520.98,
        sensor_14: 8141.70,
        sensor_15: 8.458
      },
      cycles: [25, 50, 75, 100, 115, 126],
      sensor2Trend: [642.10, 642.24, 642.42, 642.61, 642.73, 642.84],
      sensor4Trend: [1400.2, 1403.5, 1406.1, 1409.4, 1411.8, 1413.4],
      rulHistory: [124.5, 118.2, 98.4, 76.1, 62.0, 53.2]
    },
    {
      id: 'FD001-017',
      subset: 'FD001',
      currentCycle: 165,
      predictedRul: 44.5,
      status: 'Warning',
      summary: 'Elevated LPT outlet temperature (sensor_4) and fuel-flow ratio drift. Monitor closely across upcoming flight cycles.',
      sensors: {
        sensor_2: 643.02,
        sensor_3: 1594.85,
        sensor_4: 1417.12,
        sensor_7: 552.54,
        sensor_11: 47.88,
        sensor_12: 520.61,
        sensor_14: 8144.90,
        sensor_15: 8.472
      },
      cycles: [30, 60, 90, 120, 145, 165],
      sensor2Trend: [642.15, 642.31, 642.50, 642.74, 642.90, 643.02],
      sensor4Trend: [1401.1, 1404.8, 1408.2, 1412.1, 1415.0, 1417.12],
      rulHistory: [124.9, 119.5, 102.0, 78.3, 58.6, 44.5]
    },
    {
      id: 'FD001-024',
      subset: 'FD001',
      currentCycle: 186,
      predictedRul: 14.2,
      status: 'Critical',
      summary: 'Pronounced HPC degradation signature: rising exhaust gas temperature and falling HPC outlet pressure. Maintenance required.',
      sensors: {
        sensor_2: 643.68,
        sensor_3: 1601.44,
        sensor_4: 1427.95,
        sensor_7: 551.48,
        sensor_11: 48.21,
        sensor_12: 519.72,
        sensor_14: 8154.30,
        sensor_15: 8.518
      },
      cycles: [40, 80, 120, 150, 170, 186],
      sensor2Trend: [642.20, 642.48, 642.81, 643.15, 643.44, 643.68],
      sensor4Trend: [1402.0, 1406.9, 1413.4, 1419.8, 1424.5, 1427.95],
      rulHistory: [124.0, 109.6, 74.2, 43.8, 26.4, 14.2]
    },
    {
      id: 'FD001-031',
      subset: 'FD001',
      currentCycle: 174,
      predictedRul: 21.8,
      status: 'Critical',
      summary: 'Late-stage degradation trend across core pressure and temperature sensors. Prioritize borescope & maintenance scheduling.',
      sensors: {
        sensor_2: 643.45,
        sensor_3: 1599.10,
        sensor_4: 1424.60,
        sensor_7: 551.82,
        sensor_11: 48.09,
        sensor_12: 520.05,
        sensor_14: 8150.10,
        sensor_15: 8.499
      },
      cycles: [35, 70, 105, 135, 155, 174],
      sensor2Trend: [642.18, 642.40, 642.69, 642.98, 643.24, 643.45],
      sensor4Trend: [1401.5, 1405.7, 1410.8, 1416.2, 1420.9, 1424.6],
      rulHistory: [124.2, 112.4, 82.0, 52.7, 35.1, 21.8]
    }
  ],

  sensorAnalytics: {
    sensors: [
      { id: 'sensor_2', label: 'Sensor 2 — LPC Outlet Temp (T24)', unit: '°R', mean: 642.68, std: 0.50, min: 641.21, max: 644.53, trend: [642.10, 642.25, 642.45, 642.72, 643.10, 643.62], direction: 'Increases with degradation' },
      { id: 'sensor_3', label: 'Sensor 3 — HPC Outlet Temp (T30)', unit: '°R', mean: 1590.52, std: 6.13, min: 1571.04, max: 1616.91, trend: [1585.4, 1587.1, 1589.6, 1593.2, 1597.4, 1602.1], direction: 'Increases with degradation' },
      { id: 'sensor_4', label: 'Sensor 4 — LPT Outlet Temp (T50)', unit: '°R', mean: 1408.93, std: 9.00, min: 1382.25, max: 1441.49, trend: [1400.2, 1403.0, 1407.1, 1412.6, 1419.4, 1427.8], direction: 'Increases with degradation' },
      { id: 'sensor_7', label: 'Sensor 7 — HPC Outlet Pressure (P30)', unit: 'psia', mean: 553.37, std: 0.89, min: 549.85, max: 556.06, trend: [554.35, 554.05, 553.65, 553.05, 552.35, 551.55], direction: 'Decreases with degradation' },
      { id: 'sensor_11', label: 'Sensor 11 — HPC Static Pressure (Ps30)', unit: 'psia', mean: 47.54, std: 0.27, min: 46.85, max: 48.53, trend: [47.24, 47.34, 47.48, 47.68, 47.92, 48.18], direction: 'Increases with degradation' },
      { id: 'sensor_12', label: 'Sensor 12 — Fuel Flow / Ps30 Ratio (phi)', unit: 'pps/psi', mean: 521.41, std: 0.74, min: 518.69, max: 523.38, trend: [522.25, 521.98, 521.62, 521.15, 520.52, 519.80], direction: 'Decreases with degradation' }
    ],
    cycleStages: ['Cycle 20', 'Cycle 60', 'Cycle 100', 'Cycle 140', 'Cycle 170', 'Failure'],
    correlationLabels: ['S2', 'S3', 'S4', 'S7', 'S11', 'S12'],
    correlationMatrix: [
      [1.00, 0.62, 0.71, -0.68, 0.74, -0.70],
      [0.62, 1.00, 0.69, -0.65, 0.70, -0.67],
      [0.71, 0.69, 1.00, -0.76, 0.81, -0.78],
      [-0.68, -0.65, -0.76, 1.00, -0.79, 0.77],
      [0.74, 0.70, 0.81, -0.79, 1.00, -0.82],
      [-0.70, -0.67, -0.78, 0.77, -0.82, 1.00]
    ]
  },

  // Actual verified evaluation metrics from Predicting_Machine_Failure.ipynb
  modelPerformance: {
    selectedSubset: 'FD001',
    verifiedMetrics: {
      FD001: { rmse: 17.51, mae: 12.84, r2: 0.8224, truncCvRmse: 19.76, features: 48, pipeline: 'Random Forest + Cap(125) + Std(5) + Slope(10)' },
      FD002: { rmse: 28.26, mae: 19.89, r2: 0.7239, truncCvRmse: 27.48, features: 25, pipeline: 'Random Forest + RegimeNorm(6) + Cap(125)' },
      FD003: { rmse: 18.91, mae: 14.43, r2: 0.7913, truncCvRmse: 18.98, features: 19, pipeline: 'Random Forest + Cap(125)' },
      FD004: { rmse: 29.15, mae: 21.54, r2: 0.7141, truncCvRmse: 29.98, features: 25, pipeline: 'Random Forest + RegimeNorm(6) + Cap(125)' }
    },
    fd001ComparisonTable: [
      { experiment: 'Baseline (Linear Regression)', cvRmse: '40.43 (Full CV)', testRmse: '—', testMae: '—', testR2: '—' },
      { experiment: 'Baseline (Decision Tree)', cvRmse: '52.88 (Full CV)', testRmse: '—', testMae: '—', testR2: '—' },
      { experiment: 'Baseline (Random Forest, Raw)', cvRmse: '29.95 (Trunc CV)', testRmse: '26.78', testMae: '20.16', testR2: '0.5846' },
      { experiment: 'Exp 1: RUL Cap (125)', cvRmse: '19.81 (Trunc CV)', testRmse: '18.11', testMae: '13.50', testR2: '0.8100' },
      { experiment: 'Exp 3: Rolling Std (w=5)', cvRmse: '28.10 (Trunc CV)', testRmse: '26.29', testMae: '19.74', testR2: '0.5997' },
      { experiment: 'Exp 5: Rolling Slope (w=10)', cvRmse: '29.03 (Trunc CV)', testRmse: '26.05', testMae: '19.56', testR2: '0.6070' },
      { experiment: 'Final FD001 (Cap125 + Std5 + Slope10)', cvRmse: '19.76 (Trunc CV)', testRmse: '17.51', testMae: '12.84', testR2: '0.8224' }
    ],
    // Illustrative sample points for Actual vs Predicted & Residual plots (Phase 2 will load exact saved test predictions)
    sampleActualVsPred: [
      { actual: 112, predicted: 123.05 },
      { actual: 98, predicted: 118.72 },
      { actual: 69, predicted: 53.19 },
      { actual: 82, predicted: 78.25 },
      { actual: 91, predicted: 84.55 },
      { actual: 93, predicted: 94.34 },
      { actual: 91, predicted: 98.92 },
      { actual: 95, predicted: 81.38 },
      { actual: 111, predicted: 116.84 },
      { actual: 96, predicted: 85.13 },
      { actual: 28, predicted: 34.10 },
      { actual: 18, predicted: 22.40 }
    ],
    residualBins: {
      labels: ['<-25', '-25 to -10', '-10 to 0', '0 to +10', '+10 to +25', '>+25'],
      counts: [8, 19, 24, 27, 16, 6]
    }
  },

  placeholderPredictions: [
    { unit_number: 1, cycles_observed: 31, predicted_rul: 123.1, status: 'Healthy' },
    { unit_number: 2, cycles_observed: 49, predicted_rul: 118.7, status: 'Healthy' },
    { unit_number: 3, cycles_observed: 126, predicted_rul: 53.2, status: 'Warning' },
    { unit_number: 4, cycles_observed: 106, predicted_rul: 78.3, status: 'Healthy' },
    { unit_number: 5, cycles_observed: 98, predicted_rul: 84.6, status: 'Healthy' },
    { unit_number: 24, cycles_observed: 186, predicted_rul: 14.2, status: 'Critical' }
  ]
};
