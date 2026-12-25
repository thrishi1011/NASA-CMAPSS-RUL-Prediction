/**
 * TurbofanIQ Engine Monitoring Page Controller
 */

document.addEventListener('DOMContentLoaded', async () => {
  window.TurbofanUI.initShell('engine');

  const engines = await window.TurbofanAPI.getEngines();
  const selectEl = document.getElementById('engineSelect');

  selectEl.innerHTML = engines
    .map((eng) => `<option value="${eng.id}">${eng.id} (Cycle ${eng.currentCycle} — ${eng.status})</option>`)
    .join('');

  async function renderEngine(engineId) {
    const eng = await window.TurbofanAPI.getEngineById(engineId);

    document.getElementById('engId').textContent = eng.id;
    document.getElementById('engSubset').textContent = `Subset: ${eng.subset} (Demo)`;
    document.getElementById('engCycle').textContent = eng.currentCycle;
    document.getElementById('engRul').textContent = `${eng.predictedRul.toFixed(1)} cyc`;
    document.getElementById('engStatusText').textContent = eng.status;
    document.getElementById('engineStatusBadge').innerHTML = window.TurbofanUI.createBadge(eng.status);
    document.getElementById('engSummary').textContent = eng.summary;

    const sensorGrid = document.getElementById('sensorReadingsGrid');
    sensorGrid.innerHTML = Object.entries(eng.sensors)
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
        {
          label: 'sensor_2 (T24)',
          data: eng.sensor2Trend,
          borderColor: '#38bdf8',
          backgroundColor: 'rgba(56, 189, 248, 0.12)',
          tension: 0.25
        },
        {
          label: 'sensor_4 (T50)',
          data: eng.sensor4Trend,
          borderColor: '#f59e0b',
          backgroundColor: 'rgba(245, 158, 11, 0.12)',
          tension: 0.25
        }
      ],
      'Temperature (°R)'
    );

    window.TurbofanCharts.renderLine(
      'engineDegradationChart',
      eng.cycles.map((c) => `C${c}`),
      [
        {
          label: 'Predicted RUL (Demo)',
          data: eng.rulHistory,
          borderColor: '#22c55e',
          backgroundColor: 'rgba(34, 197, 94, 0.12)',
          fill: true,
          tension: 0.2
        }
      ],
      'Remaining Cycles'
    );
  }

  selectEl.addEventListener('change', (e) => {
    renderEngine(e.target.value);
  });

  // Default to first engine in list (user controls selection)
  if (engines.length > 0) {
    renderEngine(engines[0].id);
  }
});
