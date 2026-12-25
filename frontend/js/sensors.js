/**
 * TurbofanIQ Sensor Analytics Page Controller
 */

document.addEventListener('DOMContentLoaded', async () => {
  window.TurbofanUI.initShell('sensors');

  const analytics = await window.TurbofanAPI.getSensorAnalytics();
  const selectEl = document.getElementById('sensorSelect');

  selectEl.innerHTML = analytics.sensors
    .map((s) => `<option value="${s.id}">${s.label}</option>`)
    .join('');

  function renderSelectedSensor(sensorId) {
    const sensor = analytics.sensors.find((s) => s.id === sensorId) || analytics.sensors[0];

    document.getElementById('statMean').textContent = sensor.mean;
    document.getElementById('statUnit').textContent = `Unit: ${sensor.unit}`;
    document.getElementById('statStd').textContent = sensor.std;
    document.getElementById('statMin').textContent = sensor.min;
    document.getElementById('statMax').textContent = sensor.max;
    document.getElementById('sensorDirectionBadge').textContent = sensor.direction;

    window.TurbofanCharts.renderLine(
      'sensorTrendChart',
      analytics.cycleStages,
      [
        {
          label: `${sensor.id} (${sensor.unit})`,
          data: sensor.trend,
          borderColor: '#38bdf8',
          backgroundColor: 'rgba(56, 189, 248, 0.14)',
          fill: true,
          tension: 0.25
        }
      ],
      sensor.unit
    );
  }

  selectEl.addEventListener('change', (e) => renderSelectedSensor(e.target.value));
  renderSelectedSensor(analytics.sensors[0].id);

  // Normalized multi-sensor degradation pattern chart
  const normalizeSeries = (arr) => {
    const min = Math.min(...arr);
    const max = Math.max(...arr);
    const span = max - min || 1;
    return arr.map((v) => Number(((v - min) / span).toFixed(2)));
  };

  const palette = ['#38bdf8', '#f59e0b', '#22c55e', '#a78bfa'];
  const multiDatasets = analytics.sensors.slice(0, 4).map((s, idx) => ({
    label: s.id,
    data: normalizeSeries(s.trend),
    borderColor: palette[idx],
    tension: 0.25
  }));

  window.TurbofanCharts.renderLine(
    'degradationPatternChart',
    analytics.cycleStages,
    multiDatasets,
    'Normalized Drift (0-1)'
  );

  // Correlation Matrix
  const corrContainer = document.getElementById('correlationMatrixContainer');
  const labels = analytics.correlationLabels;
  const matrix = analytics.correlationMatrix;
  const cols = labels.length + 1;

  let html = `<div class="corr-grid" style="grid-template-columns: 60px repeat(${labels.length}, minmax(56px, 1fr));">`;
  html += `<div class="corr-header"></div>`;
  labels.forEach((lbl) => {
    html += `<div class="corr-header">${lbl}</div>`;
  });

  matrix.forEach((row, rIdx) => {
    html += `<div class="corr-header">${labels[rIdx]}</div>`;
    row.forEach((val) => {
      const alpha = (Math.abs(val) * 0.45 + 0.08).toFixed(2);
      const bg = val >= 0
        ? `rgba(56, 189, 248, ${alpha})`
        : `rgba(239, 68, 68, ${alpha})`;
      html += `<div class="corr-cell" style="background: ${bg};">${val.toFixed(2)}</div>`;
    });
  });
  html += '</div>';
  corrContainer.innerHTML = html;
});
