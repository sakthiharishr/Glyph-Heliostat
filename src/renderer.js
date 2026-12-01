(function (global) {
  'use strict';

  const ns = (global.GlyphHeliostat = global.GlyphHeliostat || {});

  /**
   * HTML5 Canvas renderer.
   * Handles responsive DPR-aware sizing and renders the stage and active state.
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

      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#070c17');
      sky.addColorStop(0.62, '#0f1b32');
      sky.addColorStop(1, '#182842');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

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

    drawObservatoryGrid(elapsedTime) {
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

      // Concentric astrolabe reference rings with gentle delta-time rotation
      const cx = width / 2;
      const cy = height * 0.46;
      const baseRadius = Math.min(width, height) * 0.22;
      const innerAngle = elapsedTime * 0.15;
      const outerAngle = -elapsedTime * 0.08;

      ctx.strokeStyle = 'rgba(245, 185, 66, 0.16)';
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius, 0, Math.PI * 2);
      ctx.stroke();

      // Cardinal marker ticks rotating smoothly around the inner ring
      for (let i = 0; i < 4; i += 1) {
        const angle = innerAngle + (i * Math.PI) / 2;
        const x1 = cx + Math.cos(angle) * (baseRadius - 5);
        const y1 = cy + Math.sin(angle) * (baseRadius - 5);
        const x2 = cx + Math.cos(angle) * (baseRadius + 5);
        const y2 = cy + Math.sin(angle) * (baseRadius + 5);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(outerAngle);
      ctx.strokeStyle = 'rgba(95, 212, 232, 0.12)';
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, baseRadius * 1.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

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

    drawStateOverlay(state) {
      const { ctx, width, height } = this;
      const centerX = width / 2;
      const centerY = height * 0.46;
      const titleSize = Math.max(22, Math.min(38, Math.round(width * 0.04)));
      const subtitleSize = Math.max(12, Math.min(16, Math.round(width * 0.017)));

      const stateLabels = {
        boot: 'Initializing Observatory...',
        menu: 'Game Loop Active — Ready for Mechanics',
        playing: 'Simulation Running',
        paused: 'Simulation Paused',
        level_complete: 'Alignment Complete',
        game_over: 'Resonance Lost',
      };

      const subtitle = stateLabels[state] || 'Ready';

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.fillStyle = '#f5b942';
      ctx.font = `700 ${titleSize}px system-ui, -apple-system, sans-serif`;
      ctx.fillText('GLYPH HELIOSTAT', centerX, centerY - 14);

      ctx.fillStyle = '#9bb0d3';
      ctx.font = `400 ${subtitleSize}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(subtitle, centerX, centerY + 20);
      ctx.restore();
    }

    render(frameState = {}) {
      if (!this.ctx) return;
      if (this.width === 0 || this.height === 0) {
        this.resize();
      }

      const elapsedTime = frameState.elapsedTime || 0;
      const state = frameState.state || 'menu';

      this.clear();
      this.drawBackdrop();
      this.drawObservatoryGrid(elapsedTime);
      this.drawTerraceHorizon();
      this.drawStateOverlay(state);
    }
  }

  ns.Renderer = Renderer;
})(window);
