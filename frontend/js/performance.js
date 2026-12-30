/**
 * TurbofanIQ Model Performance Page Controller (Phase 4)
 */

document.addEventListener('DOMContentLoaded', async () => {
  await window.TurbofanUI.initShell('performance');

  const perf = window.TurbofanAPI.getModelPerformance();
  const subsetSelect = document.getElementById('subsetSelect');

  function renderSubsetMetrics(subset) {
    const m = perf.verifiedMetrics[subset] || perf.verifiedMetrics.FD001;
    document.getElementById('perfRmse').textContent = m.rmse.toFixed(2);
    document.getElementById('perfMae').textContent = m.mae.toFixed(2);
    document.getElementById('perfR2').textContent = m.r2.toFixed(4);
    document.getElementById('perfCvRmse').textContent = m.truncCvRmse.toFixed(2);
    document.getElementById('perfPipelineBadge').textContent = `${m.pipeline} (${m.features} features)`;
  }

  subsetSelect.addEventListener('change', (e) => renderSubsetMetrics(e.target.value));
  renderSubsetMetrics(perf.selectedSubset);

  document.getElementById('modelComparisonBody').innerHTML = perf.fd001ComparisonTable
    .map((row) => `
      <tr>
        <td><strong>${row.experiment}</strong></td>
        <td>${row.cvRmse}</td>
        <td>${row.testRmse}</td>
        <td>${row.testMae}</td>
        <td>${row.testR2}</td>
      </tr>
    `)
    .join('');

  window.TurbofanCharts.renderActualVsPred('actualVsPredChart', perf.sampleActualVsPred);

  window.TurbofanCharts.renderBar(
    'residualDistChart',
    perf.residualBins.labels,
    perf.residualBins.counts,
    'Engine Count (Placeholder)',
    'rgba(59, 130, 246, 0.7)'
  );
});
