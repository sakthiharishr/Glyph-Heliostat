(function (global) {
  'use strict';

  const ns = (global.GlyphHeliostat = global.GlyphHeliostat || {});

  /**
   * Core game coordinator.
   * Connects all subsystems, handles responsive canvas updates, and manages lifecycle state.
   */
  class Game {
    constructor(canvas) {
      this.canvas = canvas;
      this.levels = ns.Levels;
      this.wind = new ns.WindSystem();
      this.heliostats = new ns.HeliostatSystem();
      this.collectors = new ns.CollectorSystem();
      this.crystals = new ns.CrystalSystem();
      this.input = new ns.InputHandler(canvas);
      this.renderer = new ns.Renderer(canvas);
      this.initialized = false;
      this._resizeObserver = null;
      this._resizeRaf = null;
      this._onWindowResize = this.scheduleResize.bind(this);
    }

    init() {
      this.wind.init();
      this.heliostats.init();
      this.collectors.init();
      this.crystals.init();
      this.input.init();

      this.initialized =
        Boolean(this.levels) &&
        this.wind.initialized &&
        this.heliostats.initialized &&
        this.collectors.initialized &&
        this.crystals.initialized &&
        this.input.initialized &&
        this.renderer.initialized;

      this.bindResize();
      this.handleResize();

      return this.initialized;
    }

    bindResize() {
      if (typeof global.ResizeObserver === 'function' && this.canvas?.parentElement) {
        this._resizeObserver = new global.ResizeObserver(() => {
          this.scheduleResize();
        });
        this._resizeObserver.observe(this.canvas.parentElement);
      }

      global.addEventListener('resize', this._onWindowResize);
    }

    scheduleResize() {
      if (this._resizeRaf !== null) {
        global.cancelAnimationFrame(this._resizeRaf);
      }
      this._resizeRaf = global.requestAnimationFrame(() => {
        this._resizeRaf = null;
        this.handleResize();
      });
    }

    handleResize() {
      const size = this.renderer.resize();
      this.renderer.renderStandby(
        this.initialized
          ? 'Responsive Canvas Layout Ready'
          : 'Initialization incomplete'
      );

      const viewportEl = document.getElementById('viewport-readout');
      if (viewportEl && size.width > 0 && size.height > 0) {
        viewportEl.textContent = `Canvas: ${size.width}×${size.height} (${size.dpr}x)`;
      }
    }

    destroy() {
      if (this._resizeObserver) {
        this._resizeObserver.disconnect();
        this._resizeObserver = null;
      }
      if (this._resizeRaf !== null) {
        global.cancelAnimationFrame(this._resizeRaf);
        this._resizeRaf = null;
      }
      global.removeEventListener('resize', this._onWindowResize);
      this.input.destroy();
    }
  }

  ns.Game = Game;
})(window);
