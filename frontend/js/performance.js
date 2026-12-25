/**
 * TurbofanIQ Model Performance Page Controller
 */

document.addEventListener('DOMContentLoaded', async () => {
  window.TurbofanUI.initShell('performance');

  const perf = await window.TurbofanAPI.getModelPerformance();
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

  // Model comparison table (FD001 verified experiments)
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

  // Charts
  window.TurbofanCharts.renderActualVsPred('actualVsPredChart', perf.sampleActualVsPred);

  window.TurbofanCharts.renderBar(
    'residualDistChart',
    perf.residualBins.labels,
    perf.residualBins.counts,
    'Engine Count (Placeholder)',
    'rgba(59, 130, 246, 0.7)'
  );
});
