/**
 * TurbofanIQ Reusable Chart.js Builders
 */

window.TurbofanCharts = {
  instances: {},

  baseOptions() {
    return {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          labels: {
            color: '#94a3b8',
            font: { size: 12 }
          }
        },
        tooltip: {
          backgroundColor: '#0f172a',
          titleColor: '#e6edf6',
          bodyColor: '#cbd5e1',
          borderColor: 'rgba(56, 189, 248, 0.35)',
          borderWidth: 1
        }
      },
      scales: {
        x: {
          ticks: { color: '#94a3b8', font: { size: 11 } },
          grid: { color: 'rgba(148, 163, 184, 0.08)' }
        },
        y: {
          ticks: { color: '#94a3b8', font: { size: 11 } },
          grid: { color: 'rgba(148, 163, 184, 0.08)' }
        }
      }
    };
  },

  destroyIfExists(canvasId) {
    if (this.instances[canvasId]) {
      this.instances[canvasId].destroy();
      delete this.instances[canvasId];
    }
  },

  renderDoughnut(canvasId, labels, data, colors) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === 'undefined') return null;
    this.destroyIfExists(canvasId);

    this.instances[canvasId] = new Chart(canvas, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: colors,
          borderColor: '#151f2e',
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '64%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: '#94a3b8', padding: 14 }
          }
        }
      }
    });
    return this.instances[canvasId];
  },

  renderBar(canvasId, labels, data, label, color) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === 'undefined') return null;
    this.destroyIfExists(canvasId);

    const opts = this.baseOptions();
    this.instances[canvasId] = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label,
          data,
          backgroundColor: color || 'rgba(56, 189, 248, 0.7)',
          borderColor: '#38bdf8',
          borderWidth: 1,
          borderRadius: 4
        }]
      },
      options: opts
    });
    return this.instances[canvasId];
  },

  renderLine(canvasId, labels, datasets, yTitle) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === 'undefined') return null;
    this.destroyIfExists(canvasId);

    const opts = this.baseOptions();
    if (yTitle) {
      opts.scales.y.title = { display: true, text: yTitle, color: '#94a3b8' };
    }

    this.instances[canvasId] = new Chart(canvas, {
      type: 'line',
      data: { labels, datasets },
      options: opts
    });
    return this.instances[canvasId];
  },

  renderActualVsPred(canvasId, points) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === 'undefined') return null;
    this.destroyIfExists(canvasId);

    const scatterData = points.map((p) => ({ x: p.actual, y: p.predicted }));
    const opts = this.baseOptions();
    opts.scales.x.type = 'linear';
    opts.scales.x.min = 0;
    opts.scales.x.max = 140;
    opts.scales.x.title = { display: true, text: 'Actual RUL (cycles)', color: '#94a3b8' };
    opts.scales.y.min = 0;
    opts.scales.y.max = 140;
    opts.scales.y.title = { display: true, text: 'Predicted RUL (cycles)', color: '#94a3b8' };

    this.instances[canvasId] = new Chart(canvas, {
      type: 'scatter',
      data: {
        datasets: [
          {
            label: 'Sample Predictions',
            data: scatterData,
            backgroundColor: '#38bdf8',
            pointRadius: 5
          },
          {
            label: 'Ideal (y = x)',
            type: 'line',
            data: [{ x: 0, y: 0 }, { x: 135, y: 135 }],
            borderColor: 'rgba(148, 163, 184, 0.55)',
            borderDash: [5, 5],
            pointRadius: 0,
            fill: false
          }
        ]
      },
      options: opts
    });
    return this.instances[canvasId];
  }
};
