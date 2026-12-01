(function (global) {
  'use strict';

  const ns = (global.GlyphHeliostat = global.GlyphHeliostat || {});

  /**
   * HTML5 Canvas renderer.
   * Handles responsive DPR-aware sizing and renders the stage backdrop.
   */
  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext('2d') : null;
      this.initialized = Boolean(this.ctx);
      this.width = 0;
      this.height = 0;
      this.dpr = 1;
    }

    resize() {
      if (!this.canvas || !this.ctx) {
        return { width: 0, height: 0, dpr: 1 };
      }

      const container = this.canvas.parentElement;
      const rect = container
        ? container.getBoundingClientRect()
        : this.canvas.getBoundingClientRect();

      const width = Math.max(1, Math.floor(rect.width));
      const height = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(global.devicePixelRatio || 1, 2);

      const backingWidth = Math.round(width * dpr);
      const backingHeight = Math.round(height * dpr);

      if (
        this.canvas.width !== backingWidth ||
        this.canvas.height !== backingHeight
      ) {
        this.canvas.width = backingWidth;
        this.canvas.height = backingHeight;
      }

      this.width = width;
      this.height = height;
      this.dpr = dpr;

      return { width, height, dpr };
    }

    clear() {
      if (!this.ctx) return;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.ctx.clearRect(0, 0, this.width, this.height);
    }

    drawBackdrop() {
      const { ctx, width, height } = this;

      // Sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#070c17');
      sky.addColorStop(0.62, '#0f1b32');
      sky.addColorStop(1, '#182842');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // Subtle solar ambient glow near upper horizon
      const sunX = width * 0.5;
      const sunY = height * 0.28;
      const glowRadius = Math.max(width, height) * 0.45;
      const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, glowRadius);
      glow.addColorStop(0, 'rgba(245, 185, 66, 0.18)');
      glow.addColorStop(0.35, 'rgba(245, 185, 66, 0.06)');
      glow.addColorStop(1, 'rgba(245, 185, 66, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);
    }

    drawObservatoryGrid() {
      const { ctx, width, height } = this;
      const spacing = 48;

      ctx.save();
      ctx.strokeStyle = 'rgba(142, 160, 192, 0.06)';
      ctx.lineWidth = 1;

      ctx.beginPath();
      for (let x = (width % spacing) / 2; x < width; x += spacing) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = (height % spacing) / 2; y < height; y += spacing) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // Concentric astrolabe reference rings
      const cx = width / 2;
      const cy = height * 0.46;
      const baseRadius = Math.min(width, height) * 0.22;

      ctx.strokeStyle = 'rgba(245, 185, 66, 0.14)';
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(95, 212, 232, 0.1)';
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius * 1.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawTerraceHorizon() {
      const { ctx, width, height } = this;
      const deckHeight = Math.max(44, Math.round(height * 0.12));
      const deckY = height - deckHeight;

      ctx.save();
      const terraceGrad = ctx.createLinearGradient(0, deckY, 0, height);
      terraceGrad.addColorStop(0, '#141f35');
      terraceGrad.addColorStop(1, '#090f1b');
      ctx.fillStyle = terraceGrad;
      ctx.fillRect(0, deckY, width, deckHeight);

      ctx.strokeStyle = 'rgba(245, 185, 66, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, deckY);
      ctx.lineTo(width, deckY);
      ctx.stroke();
      ctx.restore();
    }

    renderStandby(statusMessage) {
      if (!this.ctx) return;
      if (this.width === 0 || this.height === 0) {
        this.resize();
      }

      this.clear();
      this.drawBackdrop();
      this.drawObservatoryGrid();
      this.drawTerraceHorizon();

      const { ctx, width, height } = this;
      const centerX = width / 2;
      const centerY = height * 0.46;
      const titleSize = Math.max(22, Math.min(38, Math.round(width * 0.04)));
      const subtitleSize = Math.max(12, Math.min(16, Math.round(width * 0.017)));

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.fillStyle = '#f5b942';
      ctx.font = `700 ${titleSize}px system-ui, -apple-system, sans-serif`;
      ctx.fillText('GLYPH HELIOSTAT', centerX, centerY - 14);

      ctx.fillStyle = '#9bb0d3';
      ctx.font = `400 ${subtitleSize}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(statusMessage, centerX, centerY + 20);
      ctx.restore();
    }
  }

  ns.Renderer = Renderer;
})(window);
