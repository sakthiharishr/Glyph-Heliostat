(function (global) {
  'use strict';

  const ns = (global.GlyphHeliostat = global.GlyphHeliostat || {});

  /**
   * HTML5 Canvas renderer placeholder.
   * Responsible for drawing the scene once gameplay is implemented.
   */
  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext('2d') : null;
      this.initialized = Boolean(this.ctx);
    }

    clear() {
      if (!this.ctx) return;
      const { width, height } = this.canvas;
      this.ctx.fillStyle = '#0e1626';
      this.ctx.fillRect(0, 0, width, height);
    }

    renderStandby(moduleStatus) {
      if (!this.ctx) return;
      const { width, height } = this.canvas;
      this.clear();

      this.ctx.save();
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';

      this.ctx.fillStyle = '#f5b942';
      this.ctx.font = '600 28px system-ui, -apple-system, sans-serif';
      this.ctx.fillText('Glyph Heliostat', width / 2, height / 2 - 18);

      this.ctx.fillStyle = '#8ea0c0';
      this.ctx.font = '15px system-ui, -apple-system, sans-serif';
      this.ctx.fillText(moduleStatus, width / 2, height / 2 + 18);
      this.ctx.restore();
    }
  }

  ns.Renderer = Renderer;
})(window);
