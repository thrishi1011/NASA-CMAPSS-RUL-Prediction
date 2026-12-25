/**
 * TurbofanIQ Data Access Layer (Phase 1: Demonstration Adapter)
 * ----------------------------------------------------------------------
 * Provides a clean async interface so Phase 2 can swap these methods
 * to call FastAPI endpoints (e.g., /api/overview, /api/engines/{id},
 * /api/predict) without changing UI rendering logic.
 */

window.TurbofanAPI = {
  async getOverview() {
    return window.TURBOFANIQ_DATA.overview;
  },

  async getEngines() {
    return window.TURBOFANIQ_DATA.engines;
  },

  async getEngineById(engineId) {
    const engines = window.TURBOFANIQ_DATA.engines;
    return engines.find((eng) => eng.id === engineId) || engines[0];
  },

  async getSensorAnalytics() {
    return window.TURBOFANIQ_DATA.sensorAnalytics;
  },

  async getModelPerformance() {
    return window.TURBOFANIQ_DATA.modelPerformance;
  },

  async getPlaceholderPredictions() {
    return window.TURBOFANIQ_DATA.placeholderPredictions;
  }
};
