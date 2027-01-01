/**
 * TurbofanIQ Overview Page Controller (Phase 4: Live Backend + Demo Fallback)
 */

document.addEventListener('DOMContentLoaded', async () => {
  await window.TurbofanUI.initShell('overview');

  const banner = document.querySelector('.notice-banner');
  const latestRun = await window.TurbofanStore.getLatestRun();

  let overviewData;
  if (latestRun && latestRun.predictionResponse && Array.isArray(latestRun.predictionResponse.predictions)) {
    const resp = latestRun.predictionResponse;
    const preds = resp.predictions;
    const total = preds.length;
    let healthy = 0;
    let warning = 0;
    let critical = 0;
    const bins = [0, 0, 0, 0];

    preds.forEach((p) => {
      const r = p.predicted_rul;
      if (r <= 30) { critical++; bins[0]++; }
      else if (r <= 60) { warning++; bins[1]++; }
      else { healthy++; if (r <= 90) bins[2]++; else bins[3]++; }
    });

    const avg = total ? preds.reduce((a, b) => a + b.predicted_rul, 0) / total : 0;

    if (banner) {
      const safeName = window.TurbofanUI.escapeHtml(latestRun.filename);
      banner.style.borderLeftColor = 'var(--status-healthy)';
      banner.innerHTML = `<span><strong>Live ML Predictions Active:</strong> Showing real FastAPI results for <strong>${safeName}</strong> (<code>${resp.subset}</code>, ${total} engines, capped RUL &le; ${resp.rul_cap}).</span><a class="btn" href="predictions.html" style="padding: 4px 10px; font-size: 12px;">Upload Another File</a>`;
    }

    overviewData = {
      isLive: true,
      subset: resp.subset,
      totalEngines: total,
      healthyEngines: healthy,
      warningEngines: warning,
      criticalEngines: critical,
      avgPredictedRul: Number(avg.toFixed(1)),
      healthDistribution: { healthy, warning, critical },
      rulHistogram: { labels: ['0-30', '31-60', '61-90', '91-125'], counts: bins },
      recentActivity: preds.slice(0, 6).map((p) => ({
        unitId: `${resp.subset}-${String(p.unit_number).padStart(3, '0')}`,
        cycle: p.time_in_cycles,
        predictedRul: p.predicted_rul,
        status: window.TurbofanUI.classifyRul(p.predicted_rul),
        updated: `FastAPI (${resp.subset})`
      }))
    };
  } else {
    overviewData = { ...window.TURBOFANIQ_DATA.overview, isLive: false };
    if (banner) {
      banner.innerHTML = `<span><strong>Demonstration Mode:</strong> No live prediction uploaded yet. Upload a C-MAPSS file on <a href="predictions.html">RUL Predictions</a> to populate the dashboard with real ML results.</span>`;
    }
  }

  // KPI cards
  document.getElementById('kpiTotalEngines').textContent = overviewData.totalEngines;
  document.getElementById('kpiHealthyEngines').textContent = overviewData.healthyEngines;
  document.getElementById('kpiWarningEngines').textContent = overviewData.warningEngines;
  document.getElementById('kpiCriticalEngines').textContent = overviewData.criticalEngines;
  document.getElementById('kpiAvgRul').textContent = `${overviewData.avgPredictedRul} cyc`;

  // Fleet health distribution bar
  const total = overviewData.totalEngines || 1;
  const hPct = ((overviewData.healthDistribution.healthy / total) * 100).toFixed(1);
  const wPct = ((overviewData.healthDistribution.warning / total) * 100).toFixed(1);
  const cPct = ((overviewData.healthDistribution.critical / total) * 100).toFixed(1);

  document.getElementById('fleetHealthBar').innerHTML = `
    <div class="health-seg-healthy" style="width: ${hPct}%" title="Healthy: ${hPct}%"></div>
    <div class="health-seg-warning" style="width: ${wPct}%" title="Warning: ${wPct}%"></div>
    <div class="health-seg-critical" style="width: ${cPct}%" title="Critical: ${cPct}%"></div>
  `;

  document.getElementById('fleetHealthLegend').innerHTML = `
    <span><span class="legend-dot" style="background: var(--status-healthy);"></span>Healthy: ${overviewData.healthDistribution.healthy} (${hPct}%)</span>
    <span><span class="legend-dot" style="background: var(--status-warning);"></span>Warning: ${overviewData.healthDistribution.warning} (${wPct}%)</span>
    <span><span class="legend-dot" style="background: var(--status-critical);"></span>Critical: ${overviewData.healthDistribution.critical} (${cPct}%)</span>
  `;

  // Charts
  window.TurbofanCharts.renderDoughnut(
    'healthDistChart',
    ['Healthy', 'Warning', 'Critical'],
    [overviewData.healthDistribution.healthy, overviewData.healthDistribution.warning, overviewData.healthDistribution.critical],
    ['#22c55e', '#f59e0b', '#ef4444']
  );

  window.TurbofanCharts.renderBar(
    'rulDistChart',
    overviewData.rulHistogram.labels,
    overviewData.rulHistogram.counts,
    overviewData.isLive ? `Engines (${overviewData.subset})` : 'Engines (Demo)'
  );

  // Recent engine activity table
  const tbody = document.getElementById('recentActivityBody');
  tbody.innerHTML = overviewData.recentActivity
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
