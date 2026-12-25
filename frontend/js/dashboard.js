/**
 * TurbofanIQ Overview Page Controller
 */

document.addEventListener('DOMContentLoaded', async () => {
  window.TurbofanUI.initShell('overview');

  const data = await window.TurbofanAPI.getOverview();

  // KPI cards
  document.getElementById('kpiTotalEngines').textContent = data.totalEngines;
  document.getElementById('kpiHealthyEngines').textContent = data.healthyEngines;
  document.getElementById('kpiWarningEngines').textContent = data.warningEngines;
  document.getElementById('kpiCriticalEngines').textContent = data.criticalEngines;
  document.getElementById('kpiAvgRul').textContent = `${data.avgPredictedRul} cyc`;

  // Fleet health distribution bar
  const total = data.totalEngines || 1;
  const hPct = ((data.healthDistribution.healthy / total) * 100).toFixed(1);
  const wPct = ((data.healthDistribution.warning / total) * 100).toFixed(1);
  const cPct = ((data.healthDistribution.critical / total) * 100).toFixed(1);

  document.getElementById('fleetHealthBar').innerHTML = `
    <div class="health-seg-healthy" style="width: ${hPct}%" title="Healthy: ${hPct}%"></div>
    <div class="health-seg-warning" style="width: ${wPct}%" title="Warning: ${wPct}%"></div>
    <div class="health-seg-critical" style="width: ${cPct}%" title="Critical: ${cPct}%"></div>
  `;

  document.getElementById('fleetHealthLegend').innerHTML = `
    <span><span class="legend-dot" style="background: var(--status-healthy);"></span>Healthy: ${data.healthDistribution.healthy} (${hPct}%)</span>
    <span><span class="legend-dot" style="background: var(--status-warning);"></span>Warning: ${data.healthDistribution.warning} (${wPct}%)</span>
    <span><span class="legend-dot" style="background: var(--status-critical);"></span>Critical: ${data.healthDistribution.critical} (${cPct}%)</span>
  `;

  // Charts
  window.TurbofanCharts.renderDoughnut(
    'healthDistChart',
    ['Healthy', 'Warning', 'Critical'],
    [data.healthDistribution.healthy, data.healthDistribution.warning, data.healthDistribution.critical],
    ['#22c55e', '#f59e0b', '#ef4444']
  );

  window.TurbofanCharts.renderBar(
    'rulDistChart',
    data.rulHistogram.labels,
    data.rulHistogram.counts,
    'Engines (Demo)'
  );

  // Recent engine activity table
  const tbody = document.getElementById('recentActivityBody');
  tbody.innerHTML = data.recentActivity
    .map((row) => `
      <tr>
        <td><strong>${row.unitId}</strong></td>
        <td>${row.cycle}</td>
        <td>${row.predictedRul.toFixed(1)} cycles</td>
        <td>${window.TurbofanUI.createBadge(row.status)}</td>
        <td style="color: var(--text-muted);">${row.updated}</td>
      </tr>
    `)
    .join('');

  // Interactive 3D Turbofan
  const engine3D = window.Turbofan3D.init('turbofanCanvasContainer', 'turbofanLabelsLayer', 'turbofanHoverTip');
  if (engine3D) {
    const btnZoomIn = document.getElementById('btnZoomIn');
    const btnZoomOut = document.getElementById('btnZoomOut');
    const btnReset = document.getElementById('btnResetCamera');
    const btnCutaway = document.getElementById('btnToggleCutaway');
    const btnExploded = document.getElementById('btnToggleExploded');
    const btnAirflow = document.getElementById('btnToggleAirflow');
    const btnLabels = document.getElementById('btnToggleLabels');

    btnCutaway.classList.add('active');
    btnAirflow.classList.add('active');

    btnZoomIn.addEventListener('click', () => engine3D.zoomIn());
    btnZoomOut.addEventListener('click', () => engine3D.zoomOut());
    btnReset.addEventListener('click', () => engine3D.resetCamera());

    btnCutaway.addEventListener('click', () => {
      const on = engine3D.toggleCutaway();
      btnCutaway.textContent = `Cutaway View: ${on ? 'On' : 'Off'}`;
      btnCutaway.setAttribute('aria-pressed', String(on));
      btnCutaway.classList.toggle('active', on);
    });

    btnExploded.addEventListener('click', () => {
      const on = engine3D.toggleExploded();
      btnExploded.textContent = `Exploded View: ${on ? 'On' : 'Off'}`;
      btnExploded.setAttribute('aria-pressed', String(on));
      btnExploded.classList.toggle('active', on);
    });

    btnAirflow.addEventListener('click', () => {
      const on = engine3D.toggleAirflow();
      btnAirflow.textContent = `Airflow Stream: ${on ? 'On' : 'Off'}`;
      btnAirflow.setAttribute('aria-pressed', String(on));
      btnAirflow.classList.toggle('active', on);
    });

    btnLabels.addEventListener('click', () => {
      const on = engine3D.toggleLabels();
      btnLabels.textContent = `Component Labels: ${on ? 'On' : 'Off'}`;
      btnLabels.setAttribute('aria-pressed', String(on));
      btnLabels.classList.toggle('active', on);
    });
  }
});
