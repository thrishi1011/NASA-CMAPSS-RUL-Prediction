/**
 * TurbofanIQ Engine Monitoring Page Controller (Phase 4: Live Data + Demo Fallback)
 */

document.addEventListener('DOMContentLoaded', async () => {
  await window.TurbofanUI.initShell('engine');

  const banner = document.querySelector('.notice-banner');
  const selectEl = document.getElementById('engineSelect');
  const latestRun = await window.TurbofanStore.getLatestRun();
  const urlUnit = new URLSearchParams(window.location.search).get('unit');

  if (latestRun && latestRun.predictionResponse && latestRun.enginesMap) {
    const resp = latestRun.predictionResponse;
    const enginesMap = latestRun.enginesMap;
    const preds = resp.predictions || [];

    if (banner) {
      const safeName = window.TurbofanUI.escapeHtml(latestRun.filename);
      banner.style.borderLeftColor = 'var(--status-healthy)';
      banner.innerHTML = `<span><strong>Live Uploaded Telemetry:</strong> Inspecting real engines from <strong>${safeName}</strong> (<code>${resp.subset}</code>). Predicted RUL is capped at <code>${resp.rul_cap}</code> cycles at the final observed cycle.</span>`;
    }

    selectEl.innerHTML = preds
      .map((p) => {
        const st = window.TurbofanUI.classifyRul(p.predicted_rul);
        return `<option value="${p.unit_number}">Engine ${p.unit_number} (Cycle ${p.time_in_cycles} — ${st})</option>`;
      })
      .join('');

    function renderLiveEngine(unitIdStr) {
      const unitId = parseInt(unitIdStr, 10);
      const pred = preds.find((p) => p.unit_number === unitId) || preds[0];
      const telemetry = enginesMap[pred.unit_number];
      const status = window.TurbofanUI.classifyRul(pred.predicted_rul);

      document.getElementById('engId').textContent = `Engine ${pred.unit_number}`;
      document.getElementById('engSubset').textContent = `Subset: ${resp.subset} (${latestRun.filename})`;
      document.getElementById('engCycle').textContent = pred.time_in_cycles;
      document.getElementById('engRul').textContent = `${pred.predicted_rul.toFixed(1)} cyc`;
      document.getElementById('engStatusText').textContent = status;
      document.getElementById('engineStatusBadge').innerHTML = window.TurbofanUI.createBadge(status);
      document.getElementById('engSummary').textContent =
        `Model (${resp.subset}) predicted ${pred.predicted_rul.toFixed(2)} capped RUL cycles at final observed cycle ${pred.time_in_cycles} (${status} threshold).`;

      if (telemetry) {
        const keySensors = ['sensor_2', 'sensor_3', 'sensor_4', 'sensor_7', 'sensor_11', 'sensor_12', 'sensor_14', 'sensor_15'];
        document.getElementById('sensorReadingsGrid').innerHTML = keySensors
          .map((key) => {
            const arr = telemetry.sensors[key] || [];
            const val = arr.length ? arr[arr.length - 1] : '—';
            return `
              <div class="sensor-tile">
                <div class="sensor-tile-name">${key}</div>
                <div class="sensor-tile-val">${typeof val === 'number' ? val.toFixed(2) : val}</div>
              </div>
            `;
          })
          .join('');

        window.TurbofanCharts.renderLine(
          'engineSensorTrendChart',
          telemetry.cycles.map((c) => `C${c}`),
          [
            { label: 'sensor_2 (T24)', data: telemetry.sensors.sensor_2, borderColor: '#38bdf8', tension: 0.2 },
            { label: 'sensor_4 (T50)', data: telemetry.sensors.sensor_4, borderColor: '#f59e0b', tension: 0.2 }
          ],
          'Sensor Value'
        );
      }

      // Do not fabricate historical per-cycle RUL: only final-cycle prediction is returned by backend
      window.TurbofanCharts.renderBar(
        'engineDegradationChart',
        [`Final Cycle (${pred.time_in_cycles})`],
        [pred.predicted_rul],
        `Predicted RUL (Capped ≤ ${resp.rul_cap})`,
        'rgba(34, 197, 94, 0.7)'
      );
    }

    selectEl.addEventListener('change', (e) => renderLiveEngine(e.target.value));
    const initialUnit = urlUnit && preds.some((p) => String(p.unit_number) === urlUnit)
      ? urlUnit
      : String(preds[0].unit_number);
    selectEl.value = initialUnit;
    renderLiveEngine(initialUnit);
    return;
  }

  // Fallback: Demonstration data (clearly labeled)
  const engines = window.TURBOFANIQ_DATA.engines;
  selectEl.innerHTML = engines
    .map((eng) => `<option value="${eng.id}">${eng.id} (Cycle ${eng.currentCycle} — ${eng.status})</option>`)
    .join('');

  function renderDemoEngine(engineId) {
    const eng = engines.find((e) => e.id === engineId) || engines[0];
    document.getElementById('engId').textContent = eng.id;
    document.getElementById('engSubset').textContent = `Subset: ${eng.subset} (Demo)`;
    document.getElementById('engCycle').textContent = eng.currentCycle;
    document.getElementById('engRul').textContent = `${eng.predictedRul.toFixed(1)} cyc`;
    document.getElementById('engStatusText').textContent = eng.status;
    document.getElementById('engineStatusBadge').innerHTML = window.TurbofanUI.createBadge(eng.status);
    document.getElementById('engSummary').textContent = eng.summary;

    document.getElementById('sensorReadingsGrid').innerHTML = Object.entries(eng.sensors)
      .map(([key, val]) => `
        <div class="sensor-tile">
          <div class="sensor-tile-name">${key}</div>
          <div class="sensor-tile-val">${val}</div>
        </div>
      `)
      .join('');

    window.TurbofanCharts.renderLine(
      'engineSensorTrendChart',
      eng.cycles.map((c) => `C${c}`),
      [
        { label: 'sensor_2 (T24)', data: eng.sensor2Trend, borderColor: '#38bdf8', tension: 0.25 },
        { label: 'sensor_4 (T50)', data: eng.sensor4Trend, borderColor: '#f59e0b', tension: 0.25 }
      ],
      'Temperature (°R)'
    );

    window.TurbofanCharts.renderLine(
      'engineDegradationChart',
      eng.cycles.map((c) => `C${c}`),
      [
        { label: 'Predicted RUL (Demo)', data: eng.rulHistory, borderColor: '#22c55e', backgroundColor: 'rgba(34, 197, 94, 0.12)', fill: true, tension: 0.2 }
      ],
      'Remaining Cycles'
    );
  }

  selectEl.addEventListener('change', (e) => renderDemoEngine(e.target.value));
  if (engines.length > 0) renderDemoEngine(engines[0].id);
});
