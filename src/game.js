(function (global) {
  'use strict';

  const ns = (global.GlyphHeliostat = global.GlyphHeliostat || {});

  const GameState = Object.freeze({
    BOOT: 'boot',
    MENU: 'menu',
    PLAYING: 'playing',
    PAUSED: 'paused',
    LEVEL_COMPLETE: 'level_complete',
    GAME_OVER: 'game_over',
  });

  const MAX_DELTA_SECONDS = 0.05;

  /**
   * Core game coordinator.
   * Connects all subsystems, manages game state, and drives the delta-time animation loop.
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

      this.state = GameState.BOOT;
      this.initialized = false;
      this.running = false;
      this.rafId = null;
      this.lastTimestamp = 0;
      this.elapsedTime = 0;
      this.deltaTime = 0;
      this.frameCount = 0;

      // Solar arc state: phase advances smoothly with delta time across the desert sky.
      this.sun = {
        phase: 0.52,
        speed: 0.085,
        xNorm: 0.74,
        yNorm: 0.17,
      };
      this.updateSunPosition(0);

      this._resizeObserver = null;
      this._resizeRaf = null;
      this._onWindowResize = this.scheduleResize.bind(this);
      this._tick = this.loop.bind(this);
    }

    init() {
      this.wind.init();
      this.heliostats.init();
      this.collectors.init();
      this.crystals.init();
      this.input.init({
        hitTest: (x, y) =>
          this.heliostats.hitTest(x, y, this.renderer.width, this.renderer.height),
        onSelect: (id) => {
          if (this.state === GameState.PAUSED) return;
          this.heliostats.select(id);
          this.updateMirrorReadout();
        },
        onSelectIndex: (index) => {
          if (this.state === GameState.PAUSED) return;
          this.heliostats.selectByIndex(index);
          this.updateMirrorReadout();
        },
        onSelectNext: () => {
          if (this.state === GameState.PAUSED) return;
          this.heliostats.selectNext();
          this.updateMirrorReadout();
        },
        onRotateTo: (id, angle) => {
          if (this.state === GameState.PAUSED) return;
          this.heliostats.setAngle(id, angle);
          this.updateReflections();
          this.updateMirrorReadout();
        },
      });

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

      if (this.initialized) {
        this.setState(GameState.MENU);
        this.updateMirrorReadout();
        this.updateCollectorReadout();
      }

      return this.initialized;
    }

    start() {
      if (!this.initialized) return;
      this.setState(GameState.PLAYING);
      this.startLoop();
    }

    setState(nextState) {
      const validStates = Object.values(GameState);
      if (!validStates.includes(nextState)) {
        throw new Error(`Invalid game state: ${nextState}`);
      }

      this.state = nextState;
      this.updateStatusReadout();

      if (!this.running) {
        this.render();
      }
    }

    startLoop() {
      if (!this.initialized || this.running) return;
      this.running = true;
      this.lastTimestamp = 0;
      this.rafId = global.requestAnimationFrame(this._tick);
    }

    stopLoop() {
      this.running = false;
      if (this.rafId !== null) {
        global.cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
      this.lastTimestamp = 0;
    }

    pause() {
      if (this.state === GameState.PLAYING || this.state === GameState.MENU) {
        this.setState(GameState.PAUSED);
      }
    }

    resume() {
      if (this.state === GameState.PAUSED) {
        this.setState(GameState.PLAYING);
      }
    }

    loop(timestamp) {
      if (!this.running) return;

      const rawDt =
        this.lastTimestamp === 0 ? 0 : (timestamp - this.lastTimestamp) / 1000;
      this.lastTimestamp = timestamp;

      const dt = Math.min(Math.max(rawDt, 0), MAX_DELTA_SECONDS);
      this.deltaTime = dt;

      this.update(dt);
      this.render();

      this.frameCount += 1;
      this.rafId = global.requestAnimationFrame(this._tick);
    }

    update(dt) {
      if (this.state === GameState.PAUSED) {
        return;
      }

      this.elapsedTime += dt;

      if (this.state === GameState.PLAYING) {
        this.updateSunPosition(dt);
        this.wind.update(dt);
        this.heliostats.update(dt, this.input);
        this.collectors.update(dt);
        this.crystals.update(dt);
        this.updateReflections();
        this.updateMirrorReadout();
      }
    }

    updateSunPosition(dt) {
      if (dt > 0) {
        this.sun.phase += this.sun.speed * dt;
      }
      const sweep = 0.5 + 0.5 * Math.sin(this.sun.phase);
      const arcLift = 4 * sweep * (1 - sweep);
      this.sun.xNorm = 0.14 + 0.72 * sweep;
      this.sun.yNorm = 0.25 - 0.13 * arcLift;
    }

    getSunScreenPosition() {
      const width = this.renderer.width || 1;
      const height = this.renderer.height || 1;
      return {
        x: this.sun.xNorm * width,
        y: this.sun.yNorm * height,
      };
    }

    updateReflections() {
      const rays = this.heliostats.computeReflections(
        this.getSunScreenPosition(),
        this.renderer.width,
        this.renderer.height
      );
      this.collectors.evaluateIllumination(
        rays,
        this.renderer.width,
        this.renderer.height
      );
      this.updateCollectorReadout();
    }

    updateCollectorReadout() {
      const collectorEl = global.document?.getElementById('collector-readout');
      if (!collectorEl) return;

      const total = this.collectors.getAll().length;
      const lit = this.collectors.getIlluminatedCount();
      collectorEl.textContent = `${lit}/${total} Lit`;
    }

    updateMirrorReadout() {
      const mirrorEl = global.document?.getElementById('mirror-readout');
      if (!mirrorEl) return;

      const selected = this.heliostats.getSelected();
      if (!selected) {
        mirrorEl.textContent = '--';
        return;
      }

      mirrorEl.textContent = `${selected.label} • ${this.heliostats.formatAngleDegrees(selected)}`;
    }

    render() {
      this.renderer.render({
        state: this.state,
        elapsedTime: this.elapsedTime,
        deltaTime: this.deltaTime,
        frameCount: this.frameCount,
        sun: this.getSunScreenPosition(),
        heliostats: this.heliostats.getAll(),
        collectors: this.collectors.getAll(),
        rays: this.heliostats.getRays(),
      });
    }

    updateStatusReadout() {
      const statusEl = global.document?.getElementById('status-readout');
      if (!statusEl) return;

      const labels = {
        [GameState.BOOT]: 'Initializing...',
        [GameState.MENU]: 'Ready • Menu',
        [GameState.PLAYING]: 'Active • Playing',
        [GameState.PAUSED]: 'Paused',
        [GameState.LEVEL_COMPLETE]: 'Level Complete',
        [GameState.GAME_OVER]: 'Game Over',
      };

      statusEl.textContent = labels[this.state] || this.state;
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
      this.updateReflections();
      if (!this.running) {
        this.render();
      }

      const viewportEl = global.document?.getElementById('viewport-readout');
      if (viewportEl && size.width > 0 && size.height > 0) {
        viewportEl.textContent = `Canvas: ${size.width}×${size.height} (${size.dpr}x)`;
      }
    }

    destroy() {
      this.stopLoop();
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

  ns.GameState = GameState;
  ns.Game = Game;
})(window);
