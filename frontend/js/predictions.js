/**
 * TurbofanIQ RUL Predictions Page Controller (Phase 4: Real FastAPI Inference)
 */

document.addEventListener('DOMContentLoaded', async () => {
  await window.TurbofanUI.initShell('predictions');

  const subsetSelect = document.getElementById('predSubsetSelect');
  const dropzone = document.getElementById('csvDropzone');
  const fileInput = document.getElementById('csvFileInput');
  const btnBrowse = document.getElementById('btnBrowseFile');
  const btnRun = document.getElementById('btnRunPrediction');
  const btnReset = document.getElementById('btnResetUpload');
  const btnDownload = document.getElementById('btnDownloadResults');

  const selectedText = document.getElementById('selectedFileText');
  const previewSub = document.getElementById('previewSubtitle');
  const previewBox = document.getElementById('csvPreviewContainer');
  const statusBadge = document.getElementById('uploadStatusBadge');
  const errorBox = document.getElementById('predErrorBox');
  const warningsBox = document.getElementById('predWarningsBox');

  const searchInput = document.getElementById('predSearchInput');
  const statusFilter = document.getElementById('predStatusFilter');
  const sortSelect = document.getElementById('predSortSelect');

  let selectedFile = null;
  let currentResponse = null;

  function showError(msg) {
    errorBox.textContent = msg;
    errorBox.style.display = 'block';
  }

  function clearMessages() {
    errorBox.style.display = 'none';
    warningsBox.style.display = 'none';
  }

  function previewFile(file) {
    if (!file) return;
    clearMessages();

    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!['csv', 'txt', 'tsv'].includes(ext)) {
      selectedFile = null;
      btnRun.disabled = true;
      statusBadge.innerHTML = '<span class="badge badge-critical">Invalid Extension</span>';
      showError(`Unsupported file extension ".${ext}". Please select a .csv, .txt, or .tsv file.`);
      return;
    }

    selectedFile = file;
    btnRun.disabled = false;
    statusBadge.innerHTML = '<span class="badge badge-info">Ready to Predict</span>';
    selectedText.textContent = `Selected: ${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
    previewSub.textContent = `Showing first 5 lines of ${file.name}`;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target.result || '').trim();
      const lines = text.split(/\r?\n/).slice(0, 6);
      if (!lines.length || !lines[0]) {
        previewBox.innerHTML = '<p style="margin: 0; color: var(--text-muted);">File appears empty.</p>';
        return;
      }

      const esc = window.TurbofanUI.escapeHtml;
      const rows = lines.map((line) => (line.includes(',') ? line.split(',') : line.trim().split(/\s+/)));
      const maxCols = Math.min(rows[0].length, 8);
      const headerHtml = rows[0].slice(0, maxCols).map((col, idx) => `<th>Col ${idx + 1} (${esc(col)})</th>`).join('');
      const bodyHtml = rows.slice(1).map((r) => `
        <tr>${r.slice(0, maxCols).map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>
      `).join('');

      previewBox.innerHTML = `
        <table>
          <thead><tr>${headerHtml}</tr></thead>
          <tbody>${bodyHtml || '<tr><td colspan="8">Single-row file.</td></tr>'}</tbody>
        </table>
      `;
    };
    reader.readAsText(file.slice(0, 16384));
  }

  function renderPredictionResults(resp) {
    currentResponse = resp;
    const preds = resp.predictions || [];
    const ruls = preds.map((p) => p.predicted_rul);
    const avg = ruls.length ? ruls.reduce((a, b) => a + b, 0) / ruls.length : 0;
    const min = ruls.length ? Math.min(...ruls) : 0;
    const critCount = ruls.filter((r) => r <= 30).length;

    document.getElementById('predSubsetVal').textContent = resp.subset;
    document.getElementById('predTargetNote').textContent = `Target: ${resp.target_type} (cap ${resp.rul_cap})`;
    document.getElementById('predCount').textContent = resp.total_engines;
    document.getElementById('predAvg').textContent = `${avg.toFixed(1)} cyc`;
    document.getElementById('predMin').textContent = `${min.toFixed(1)} cyc`;
    document.getElementById('predCritCount').textContent = critCount;
    document.getElementById('predTableSubtitle').textContent = `${resp.total_engines} engines predicted via FastAPI (${resp.subset}, capped ≤ ${resp.rul_cap})`;
    document.getElementById('predChartSubtitle').textContent = `Distribution of ${resp.total_engines} predicted engines (${resp.subset})`;
    btnDownload.disabled = preds.length === 0;

    if (Array.isArray(resp.warnings) && resp.warnings.length > 0) {
      warningsBox.textContent = `Warnings: ${resp.warnings.join(' | ')}`;
      warningsBox.style.display = 'block';
    }

    // RUL Histogram from actual backend response
    const bins = [0, 0, 0, 0];
    ruls.forEach((r) => {
      if (r <= 30) bins[0]++;
      else if (r <= 60) bins[1]++;
      else if (r <= 90) bins[2]++;
      else bins[3]++;
    });
    window.TurbofanCharts.renderBar(
      'predDistributionChart',
      ['0–30 (Critical)', '31–60 (Warning)', '61–90 (Healthy)', '91–125 (Healthy)'],
      bins,
      `${resp.subset} Engines`
    );

    renderFilteredTable();
  }

  function renderFilteredTable() {
    if (!currentResponse) return;
    const q = searchInput.value.trim();
    const stFilter = statusFilter.value;
    const sortMode = sortSelect.value;

    let rows = (currentResponse.predictions || []).map((p) => ({
      ...p,
      status: window.TurbofanUI.classifyRul(p.predicted_rul)
    }));

    if (q) {
      rows = rows.filter((r) => String(r.unit_number).includes(q));
    }
    if (stFilter !== 'ALL') {
      rows = rows.filter((r) => r.status === stFilter);
    }

    if (sortMode === 'rul_asc') rows.sort((a, b) => a.predicted_rul - b.predicted_rul);
    else if (sortMode === 'rul_desc') rows.sort((a, b) => b.predicted_rul - a.predicted_rul);
    else rows.sort((a, b) => a.unit_number - b.unit_number);

    const tbody = document.getElementById('predictionResultsBody');
    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="color: var(--text-muted); text-align: center; padding: 20px;">No engines match the current filter.</td></tr>';
      return;
    }

    tbody.innerHTML = rows
      .map((row) => `
        <tr>
          <td><strong>Engine ${row.unit_number}</strong></td>
          <td>${row.time_in_cycles}</td>
          <td>${row.predicted_rul.toFixed(2)} cycles</td>
          <td>${window.TurbofanUI.createBadge(row.status)}</td>
          <td><a class="btn" style="padding: 4px 10px; font-size: 12px;" href="engine.html?unit=${row.unit_number}">Inspect</a></td>
        </tr>
      `)
      .join('');
  }

  btnRun.addEventListener('click', async () => {
    if (!selectedFile) return;
    clearMessages();
    const subset = subsetSelect.value;
    btnRun.disabled = true;
    btnRun.textContent = 'Running Inference...';
    statusBadge.innerHTML = '<span class="badge badge-info">Processing...</span>';

    try {
      const resp = await window.TurbofanAPI.predictRUL(selectedFile, subset);
      const rawText = await selectedFile.text();
      const enginesMap = window.TurbofanStore.parseCmapssText(rawText);

      await window.TurbofanStore.saveRun({
        subset: resp.subset,
        filename: selectedFile.name,
        timestamp: new Date().toISOString(),
        predictionResponse: resp,
        enginesMap
      });

      statusBadge.innerHTML = '<span class="badge badge-healthy">Prediction Complete</span>';
      renderPredictionResults(resp);
    } catch (err) {
      statusBadge.innerHTML = '<span class="badge badge-critical">Prediction Failed</span>';
      showError(err.message);
    } finally {
      btnRun.disabled = !selectedFile;
      btnRun.textContent = 'Run Prediction';
    }
  });

  btnReset.addEventListener('click', () => {
    selectedFile = null;
    fileInput.value = '';
    btnRun.disabled = true;
    selectedText.textContent = 'No file selected.';
    previewSub.textContent = 'Select a local CSV/TXT file above to inspect its first 5 rows';
    previewBox.innerHTML = '<p style="margin: 0; color: var(--text-muted);">Waiting for file selection...</p>';
    statusBadge.innerHTML = '';
    clearMessages();
  });

  btnDownload.addEventListener('click', () => {
    if (!currentResponse || !currentResponse.predictions) return;
    const header = 'unit_number,time_in_cycles,predicted_rul,status,subset,target_type\n';
    const lines = currentResponse.predictions.map((p) => {
      const st = window.TurbofanUI.classifyRul(p.predicted_rul);
      return `${p.unit_number},${p.time_in_cycles},${p.predicted_rul},${st},${currentResponse.subset},${currentResponse.target_type}`;
    }).join('\n');
    const blob = new Blob([header + lines], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `turbofaniq_${currentResponse.subset.toLowerCase()}_predictions.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  });

  [searchInput, statusFilter, sortSelect].forEach((el) => {
    el.addEventListener('input', renderFilteredTable);
    el.addEventListener('change', renderFilteredTable);
  });

  btnBrowse.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', (e) => previewFile(e.target.files[0]));
  dropzone.addEventListener('dragover', (e) => { e.preventDefault(); dropzone.classList.add('dragover'); });
  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) previewFile(e.dataTransfer.files[0]);
  });

  // Restore last real prediction run if present in IndexedDB
  const saved = await window.TurbofanStore.getLatestRun();
  if (saved && saved.predictionResponse) {
    subsetSelect.value = saved.subset || 'FD001';
    statusBadge.innerHTML = `<span class="badge badge-healthy">Loaded: ${window.TurbofanUI.escapeHtml(saved.filename)}</span>`;
    renderPredictionResults(saved.predictionResponse);
  }
});
