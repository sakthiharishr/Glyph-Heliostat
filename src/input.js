(function (global) {
  'use strict';

  const ns = (global.GlyphHeliostat = global.GlyphHeliostat || {});

  /**
   * Input handling subsystem placeholder.
   * Captures pointer and keyboard events on the game canvas.
   */
  class InputHandler {
    constructor(canvas) {
      this.canvas = canvas;
      this.initialized = false;
    }

    init() {
      this.initialized = Boolean(this.canvas);
    }

    destroy() {
      this.initialized = false;
    }
  }

  ns.InputHandler = InputHandler;
})(window);
