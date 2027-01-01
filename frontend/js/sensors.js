/**
 * TurbofanIQ Sensor Analytics Page Controller (Phase 4: Real Uploaded Data + Demo Fallback)
 */

document.addEventListener('DOMContentLoaded', async () => {
  await window.TurbofanUI.initShell('sensors');

  const banner = document.querySelector('.notice-banner');
  const selectEl = document.getElementById('sensorSelect');
  const latestRun = await window.TurbofanStore.getLatestRun();

  const keySensorIds = ['sensor_2', 'sensor_3', 'sensor_4', 'sensor_7', 'sensor_11', 'sensor_12'];

  function renderCorrelationMatrix(labels, matrix) {
    const corrContainer = document.getElementById('correlationMatrixContainer');
    let html = `<div class="corr-grid" style="grid-template-columns: 60px repeat(${labels.length}, minmax(56px, 1fr));">`;
    html += `<div class="corr-header"></div>`;
    labels.forEach((lbl) => { html += `<div class="corr-header">${lbl}</div>`; });

    matrix.forEach((row, rIdx) => {
      html += `<div class="corr-header">${labels[rIdx]}</div>`;
      row.forEach((val) => {
        const safeVal = Number.isFinite(val) ? val : 0;
        const alpha = (Math.abs(safeVal) * 0.45 + 0.08).toFixed(2);
        const bg = safeVal >= 0 ? `rgba(56, 189, 248, ${alpha})` : `rgba(239, 68, 68, ${alpha})`;
        html += `<div class="corr-cell" style="background: ${bg};">${Number.isFinite(val) ? val.toFixed(2) : '—'}</div>`;
      });
    });
    html += '</div>';
    corrContainer.innerHTML = html;
  }

  if (latestRun && latestRun.enginesMap && Object.keys(latestRun.enginesMap).length > 0) {
    const engines = Object.values(latestRun.enginesMap);
    const firstEng = engines[0];

    if (banner) {
      const safeName = window.TurbofanUI.escapeHtml(latestRun.filename);
      banner.style.borderLeftColor = 'var(--status-healthy)';
      banner.innerHTML = `<span><strong>Live Uploaded Telemetry:</strong> Statistics, trends, and correlations computed directly from <strong>${safeName}</strong> (${engines.length} engines).</span>`;
    }

    selectEl.innerHTML = keySensorIds.map((id) => `<option value="${id}">${id}</option>`).join('');

    const mean = (arr) => arr.reduce((a, b) => a + b, 0) / (arr.length || 1);
    const std = (arr, m) => Math.sqrt(arr.reduce((a, b) => a + (b - m) ** 2, 0) / (arr.length || 1));

    function renderLiveSensor(sensorId) {
      const allVals = [];
      engines.forEach((e) => {
        const arr = e.sensors[sensorId] || [];
        for (let i = 0; i < arr.length; i++) allVals.push(arr[i]);
      });

      const m = mean(allVals);
      const s = std(allVals, m);
      const minV = Math.min(...allVals);
      const maxV = Math.max(...allVals);

      document.getElementById('statMean').textContent = m.toFixed(2);
      document.getElementById('statUnit').textContent = `Uploaded (${latestRun.subset})`;
      document.getElementById('statStd').textContent = s.toFixed(3);
      document.getElementById('statMin').textContent = minV.toFixed(2);
      document.getElementById('statMax').textContent = maxV.toFixed(2);
      document.getElementById('sensorDirectionBadge').textContent = `Engine ${firstEng.unit_number} (${firstEng.cycles.length} cycles)`;

      window.TurbofanCharts.renderLine(
        'sensorTrendChart',
        firstEng.cycles.map((c) => `C${c}`),
        [{
          label: `${sensorId} (Engine ${firstEng.unit_number})`,
          data: firstEng.sensors[sensorId],
          borderColor: '#38bdf8',
          backgroundColor: 'rgba(56, 189, 248, 0.14)',
          fill: true,
          tension: 0.2
        }],
        sensorId
      );
    }

    selectEl.addEventListener('change', (e) => renderLiveSensor(e.target.value));
    renderLiveSensor(keySensorIds[0]);

    // Normalized multi-sensor drift for first uploaded engine
    const normalize = (arr) => {
      const lo = Math.min(...arr);
      const hi = Math.max(...arr);
      const span = hi - lo || 1;
      return arr.map((v) => Number(((v - lo) / span).toFixed(2)));
    };
    const palette = ['#38bdf8', '#f59e0b', '#22c55e', '#a78bfa'];
    window.TurbofanCharts.renderLine(
      'degradationPatternChart',
      firstEng.cycles.map((c) => `C${c}`),
      keySensorIds.slice(0, 4).map((sid, idx) => ({
        label: sid,
        data: normalize(firstEng.sensors[sid]),
        borderColor: palette[idx],
        tension: 0.2
      })),
      'Normalized Drift (0-1)'
    );

    // Real Pearson correlation matrix across all uploaded rows
    const seriesBySensor = {};
    keySensorIds.forEach((sid) => {
      const vals = [];
      engines.forEach((e) => e.sensors[sid].forEach((v) => vals.push(v)));
      seriesBySensor[sid] = vals;
    });

    const matrix = keySensorIds.map((s1) => keySensorIds.map((s2) => {
      const a = seriesBySensor[s1];
      const b = seriesBySensor[s2];
      const ma = mean(a);
      const mb = mean(b);
      let num = 0;
      let da = 0;
      let db = 0;
      for (let i = 0; i < a.length; i++) {
        const xa = a[i] - ma;
        const xb = b[i] - mb;
        num += xa * xb;
        da += xa * xa;
        db += xb * xb;
      }
      const denom = Math.sqrt(da * db);
      return denom > 1e-12 ? num / denom : 0;
    }));

    renderCorrelationMatrix(['S2', 'S3', 'S4', 'S7', 'S11', 'S12'], matrix);
    return;
  }

  // Fallback: Demonstration data
  const analytics = window.TURBOFANIQ_DATA.sensorAnalytics;
  selectEl.innerHTML = analytics.sensors.map((s) => `<option value="${s.id}">${s.label}</option>`).join('');

  function renderDemoSensor(sensorId) {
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
      [{ label: `${sensor.id} (${sensor.unit})`, data: sensor.trend, borderColor: '#38bdf8', backgroundColor: 'rgba(56, 189, 248, 0.14)', fill: true, tension: 0.25 }],
      sensor.unit
    );
  }

  selectEl.addEventListener('change', (e) => renderDemoSensor(e.target.value));
  renderDemoSensor(analytics.sensors[0].id);

  const normalizeSeries = (arr) => {
    const min = Math.min(...arr);
    const max = Math.max(...arr);
    const span = max - min || 1;
    return arr.map((v) => Number(((v - min) / span).toFixed(2)));
  };
  const palette = ['#38bdf8', '#f59e0b', '#22c55e', '#a78bfa'];
  window.TurbofanCharts.renderLine(
    'degradationPatternChart',
    analytics.cycleStages,
    analytics.sensors.slice(0, 4).map((s, idx) => ({ label: s.id, data: normalizeSeries(s.trend), borderColor: palette[idx], tension: 0.25 })),
    'Normalized Drift (0-1)'
  );

  renderCorrelationMatrix(analytics.correlationLabels, analytics.correlationMatrix);
});
