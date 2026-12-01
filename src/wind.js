(function (global) {
  'use strict';

  const ns = (global.GlyphHeliostat = global.GlyphHeliostat || {});

  /**
   * Wind effects subsystem.
   * Disabled in calm stages (e.g., Level 1); ready for future desert wind mechanics.
   */
  class WindSystem {
    constructor() {
      this.initialized = false;
      this.enabled = false;
      this.speed = 0;
      this.direction = 0;
      this.label = 'Calm';
      this.config = {};
    }

    init(config = {}) {
      this.config = config || {};
      this.enabled = Boolean(this.config.enabled);
      this.speed = this.enabled ? (this.config.speed || 0) : 0;
      this.direction = this.enabled ? (this.config.direction || 0) : 0;
      this.label = this.enabled ? (this.config.label || `${this.speed} kt`) : (this.config.label || 'Calm');
      this.initialized = true;
    }

    getReadout() {
      return this.enabled ? this.label : 'Calm';
    }

    update(_dt) {
      if (!this.enabled) return;
      // Active wind perturbations to be implemented in later levels.
    }
  }

  ns.WindSystem = WindSystem;
})(window);
