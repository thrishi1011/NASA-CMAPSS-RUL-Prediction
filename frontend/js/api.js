/**
 * TurbofanIQ API & Session Store (Phase 4: FastAPI Integration)
 * ----------------------------------------------------------------------
 * Connects directly to the Phase 3 FastAPI backend and persists the
 * latest real prediction run + uploaded telemetry in IndexedDB so all
 * dashboard pages share real backend results without fabricating data.
 */

window.TurbofanAPI = {
  PRODUCTION_BASE_URL: 'https://turbofaniq-api.onrender.com',

  getBaseUrl() {
    const saved = localStorage.getItem('turbofaniq_api_url');
    if (saved) return saved.replace(/\/+$/, '');
    if (window.TURBOFANIQ_API_URL) return String(window.TURBOFANIQ_API_URL).replace(/\/+$/, '');
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1' || host === '') {
      return 'http://127.0.0.1:8000';
    }
    return this.PRODUCTION_BASE_URL.replace(/\/+$/, '');
  },

  setBaseUrl(url) {
    if (url && url.trim()) {
      localStorage.setItem('turbofaniq_api_url', url.trim().replace(/\/+$/, ''));
    }
  },

  async _request(path, options = {}) {
    const url = `${this.getBaseUrl()}${path}`;
    let response;
    try {
      response = await fetch(url, options);
    } catch (networkErr) {
      const err = new Error(`Cannot reach FastAPI backend at ${this.getBaseUrl()}. Ensure uvicorn is running and CORS is enabled.`);
      err.isNetworkError = true;
      throw err;
    }

    let payload = null;
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      payload = await response.json();
    } else {
      payload = await response.text();
    }

    if (!response.ok) {
      let msg = `Request failed with HTTP ${response.status}`;
      if (payload && typeof payload === 'object') {
        if (payload.detail) msg = payload.detail;
        if (Array.isArray(payload.errors) && payload.errors.length > 0) {
          const firstErr = payload.errors[0];
          const errDetail = firstErr.message || firstErr.msg || JSON.stringify(firstErr);
          msg = `${msg} (${errDetail})`;
        }
      }
      const err = new Error(msg);
      err.status = response.status;
      err.payload = payload;
      throw err;
    }

    return payload;
  },

  async checkHealth() {
    return this._request('/api/health');
  },

  async getInfo() {
    return this._request('/api/info');
  },

  async validateEngineObservation(observation) {
    return this._request('/api/engine/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(observation)
    });
  },

  async uploadAndValidateCSV(file, subset) {
    const formData = new FormData();
    formData.append('file', file, file.name);
    const qs = subset ? `?subset=${encodeURIComponent(subset)}` : '';
    return this._request(`/api/engines/upload${qs}`, {
      method: 'POST',
      body: formData
    });
  },

  async predictRUL(file, subset) {
    const formData = new FormData();
    formData.append('file', file, file.name);
    const qs = subset ? `?subset=${encodeURIComponent(subset)}` : '';
    return this._request(`/api/predict${qs}`, {
      method: 'POST',
      body: formData
    });
  },

  // Verified offline model metrics & demo fallbacks (clearly separated from live API)
  getModelPerformance() {
    return window.TURBOFANIQ_DATA.modelPerformance;
  }
};

/**
 * IndexedDB Store for Real Uploaded Telemetry & Prediction Results
 * Allows large C-MAPSS files (up to FD004's 41k rows) to be explored
 * across Overview, Engine Monitoring, and Sensor Analytics pages.
 */
window.TurbofanStore = {
  DB_NAME: 'turbofaniq_db',
  STORE_NAME: 'runs',
  KEY: 'latest_run',

  _openDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = indexedDB.open(this.DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(this.STORE_NAME)) {
          db.createObjectStore(this.STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  },

  async saveRun(runData) {
    try {
      const db = await this._openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(this.STORE_NAME, 'readwrite');
        tx.objectStore(this.STORE_NAME).put(runData, this.KEY);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    } catch (e) {
      return false;
    }
  },

  async getLatestRun() {
    try {
      const db = await this._openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(this.STORE_NAME, 'readonly');
        const req = tx.objectStore(this.STORE_NAME).get(this.KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (e) {
      return null;
    }
  },

  async clearRun() {
    try {
      const db = await this._openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(this.STORE_NAME, 'readwrite');
        tx.objectStore(this.STORE_NAME).delete(this.KEY);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    } catch (e) {
      return false;
    }
  },

  /**
   * Parse uploaded C-MAPSS file text into per-engine chronological arrays
   * for Engine Monitoring & Sensor Analytics (no modifications or fabrication).
   */
  parseCmapssText(text) {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return {};

    const splitLine = (l) => l.split(/[\s,;]+/).filter((x) => x !== '');
    const first = splitLine(lines[0]);
    const hasHeader = first.some((tok) => Number.isNaN(Number(tok)));
    const startIdx = hasHeader ? 1 : 0;

    // Default 26-column C-MAPSS layout
    const colIdx = { unit: 0, cycle: 1 };
    if (hasHeader) {
      const lower = first.map((h) => h.toLowerCase());
      const u = lower.indexOf('unit_number');
      const c = lower.indexOf('time_in_cycles');
      if (u >= 0) colIdx.unit = u;
      if (c >= 0) colIdx.cycle = c;
      for (let s = 1; s <= 21; s++) {
        const idx = lower.indexOf(`sensor_${s}`);
        colIdx[`sensor_${s}`] = idx >= 0 ? idx : 4 + s;
      }
    } else {
      for (let s = 1; s <= 21; s++) {
        colIdx[`sensor_${s}`] = 4 + s;
      }
    }

    const enginesMap = {};
    for (let i = startIdx; i < lines.length; i++) {
      const tok = splitLine(lines[i]);
      if (tok.length < 26) continue;
      const unitId = parseInt(tok[colIdx.unit], 10);
      const cycle = parseInt(tok[colIdx.cycle], 10);
      if (!Number.isFinite(unitId) || !Number.isFinite(cycle)) continue;

      if (!enginesMap[unitId]) {
        enginesMap[unitId] = { unit_number: unitId, cycles: [], sensors: {} };
        for (let s = 1; s <= 21; s++) enginesMap[unitId].sensors[`sensor_${s}`] = [];
      }
      const rec = enginesMap[unitId];
      rec.cycles.push(cycle);
      for (let s = 1; s <= 21; s++) {
        rec.sensors[`sensor_${s}`].push(parseFloat(tok[colIdx[`sensor_${s}`]]));
      }
    }
    return enginesMap;
  }
};
