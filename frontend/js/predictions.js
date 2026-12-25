/**
 * TurbofanIQ RUL Predictions Page Controller (Phase 1 UI Preview Only)
 */

document.addEventListener('DOMContentLoaded', async () => {
  window.TurbofanUI.initShell('predictions');

  const dropzone = document.getElementById('csvDropzone');
  const fileInput = document.getElementById('csvFileInput');
  const btnBrowse = document.getElementById('btnBrowseFile');
  const selectedText = document.getElementById('selectedFileText');
  const previewSub = document.getElementById('previewSubtitle');
  const previewBox = document.getElementById('csvPreviewContainer');

  // Render placeholder prediction summary & table
  const placeholders = await window.TurbofanAPI.getPlaceholderPredictions();
  const avgRul = placeholders.reduce((acc, r) => acc + r.predicted_rul, 0) / placeholders.length;
  const minRul = Math.min(...placeholders.map((r) => r.predicted_rul));

  document.getElementById('predCount').textContent = placeholders.length;
  document.getElementById('predAvg').textContent = `${avgRul.toFixed(1)} cyc`;
  document.getElementById('predMin').textContent = `${minRul.toFixed(1)} cyc`;

  document.getElementById('predictionResultsBody').innerHTML = placeholders
    .map((row) => `
      <tr>
        <td><strong>Unit ${row.unit_number}</strong></td>
        <td>${row.cycles_observed}</td>
        <td>${row.predicted_rul.toFixed(1)} cycles</td>
        <td>${window.TurbofanUI.createBadge(row.status)}</td>
      </tr>
    `)
    .join('');

  // Client-side CSV preview only (no model inference in Phase 1)
  function previewFile(file) {
    if (!file) return;
    selectedText.textContent = `Selected: ${file.name} (${(file.size / 1024).toFixed(1)} KB) — client-side preview only.`;
    previewSub.textContent = `Showing first 5 lines of ${file.name} (no inference executed)`;

    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = String(ev.target.result || '').trim();
      const lines = text.split(/\r?\n/).slice(0, 6);
      if (lines.length === 0 || !lines[0]) {
        previewBox.innerHTML = '<p style="margin: 0; color: var(--text-muted);">File appears empty.</p>';
        return;
      }

      const rows = lines.map((line) => line.includes(',') ? line.split(',') : line.trim().split(/\s+/));
      const maxCols = Math.min(rows[0].length, 8);
      const headerHtml = rows[0].slice(0, maxCols).map((col, idx) => `<th>Col ${idx + 1} (${col})</th>`).join('');
      const bodyHtml = rows.slice(1).map((r) => `
        <tr>${r.slice(0, maxCols).map((cell) => `<td>${cell}</td>`).join('')}</tr>
      `).join('');

      previewBox.innerHTML = `
        <table>
          <thead><tr>${headerHtml}</tr></thead>
          <tbody>${bodyHtml || '<tr><td colspan="8">No data rows found.</td></tr>'}</tbody>
        </table>
      `;
    };
    reader.readAsText(file.slice(0, 16384));
  }

  btnBrowse.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', (e) => previewFile(e.target.files[0]));

  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });

  dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));

  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      previewFile(e.dataTransfer.files[0]);
    }
  });
});
