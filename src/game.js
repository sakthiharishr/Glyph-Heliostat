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

  const DaylightConfig = Object.freeze({
    dayDuration: 60,
    targetCoverage: 0.55,
    passThreshold: 0.8,
    startupGraceSeconds: 5,
    consecutiveMissTolerance: 20,
  });

  /**
   * Simulated daylight progression and illumination tolerance tracker.
   * Advances the sun across a dawn-to-dusk solar arc and tracks collector illumination.
   */
  class DaylightSystem {
    constructor() {
      this.dayDuration = DaylightConfig.dayDuration;
      this.targetCoverage = DaylightConfig.targetCoverage;
      this.passThreshold = DaylightConfig.passThreshold;
      this.startupGraceSeconds = DaylightConfig.startupGraceSeconds;
      this.consecutiveMissTolerance = DaylightConfig.consecutiveMissTolerance;

      this.elapsedDayTime = 0;
      this.dayProgress = 0;
      this.sunXNorm = 0.14;
      this.sunYNorm = 0.28;

      this.unlitStreak = 0;
      this.missedTime = 0;
      this.toleranceRemaining = 1;
      this.overallProgress = 0;
      this.outcome = null;
    }

    init(config = {}) {
      this.dayDuration = Math.max(5, config.dayDuration ?? DaylightConfig.dayDuration);
      this.targetCoverage = Math.min(
        1,
        Math.max(0.1, config.targetCoverage ?? DaylightConfig.targetCoverage)
      );
      this.passThreshold = Math.min(
        1,
        Math.max(0.1, config.passThreshold ?? DaylightConfig.passThreshold)
      );
      this.startupGraceSeconds = Math.max(
        0,
        config.startupGraceSeconds ?? DaylightConfig.startupGraceSeconds
      );
      this.consecutiveMissTolerance = Math.max(
        1,
        config.consecutiveMissTolerance ?? DaylightConfig.consecutiveMissTolerance
      );

      this.elapsedDayTime = 0;
      this.dayProgress = 0;
      this.unlitStreak = 0;
      this.missedTime = 0;
      this.toleranceRemaining = 1;
      this.overallProgress = 0;
      this.outcome = null;
      this.updateSun(0);
    }

    getTargetDurationPerCollector() {
      return this.dayDuration * this.targetCoverage;
    }

    updateSun(dt) {
      if (dt > 0) {
        this.elapsedDayTime = Math.min(this.dayDuration, this.elapsedDayTime + dt);
      }

      this.dayProgress = Math.min(1, Math.max(0, this.elapsedDayTime / this.dayDuration));
      const p = this.dayProgress;
      const arcLift = 4 * p * (1 - p);
      this.sunXNorm = 0.14 + 0.72 * p;
      this.sunYNorm = 0.28 - 0.17 * arcLift;
    }

    getTimeOfDayLabel() {
      const p = this.dayProgress;
      if (p < 0.18) return 'Dawn';
      if (p < 0.4) return 'Morning';
      if (p < 0.62) return 'Midday';
      if (p < 0.84) return 'Afternoon';
      return 'Dusk';
    }

    getSimulatedClock() {
      // Maps dayProgress 0..1 to 06:00..18:00 desert daylight hours
      const totalMinutes = Math.round(6 * 60 + this.dayProgress * 12 * 60);
      const hours = Math.floor(totalMinutes / 60);
      const minutes = totalMinutes % 60;
      return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    }

    getRemainingSeconds() {
      return Math.max(0, Math.ceil(this.dayDuration - this.elapsedDayTime));
    }

    trackIllumination(dt, collectorSystem) {
      if (!collectorSystem) return null;

      collectorSystem.accumulateIllumination(dt);
      this.overallProgress = collectorSystem.getOverallProgress();

      const litCount = collectorSystem.getIlluminatedCount();
      if (litCount > 0) {
        this.unlitStreak = 0;
      } else if (dt > 0 && this.elapsedDayTime > this.startupGraceSeconds) {
        this.unlitStreak += dt;
        this.missedTime += dt;
      }

      this.toleranceRemaining = Math.min(
        1,
        Math.max(0, 1 - this.unlitStreak / this.consecutiveMissTolerance)
      );

      if (this.overallProgress >= 1) {
        this.outcome = 'complete';
      } else if (this.unlitStreak >= this.consecutiveMissTolerance) {
        this.outcome = 'failed';
      } else if (this.dayProgress >= 1) {
        this.outcome = this.overallProgress >= this.passThreshold ? 'complete' : 'failed';
      } else {
        this.outcome = null;
      }

      return this.outcome;
    }

    getSnapshot() {
      return {
        dayDuration: this.dayDuration,
        elapsedDayTime: this.elapsedDayTime,
        remainingSeconds: this.getRemainingSeconds(),
        progress: this.dayProgress,
        timeOfDay: this.getTimeOfDayLabel(),
        clock: this.getSimulatedClock(),
        overallProgress: this.overallProgress,
        toleranceRemaining: this.toleranceRemaining,
        unlitStreak: this.unlitStreak,
        missedTime: this.missedTime,
        outcome: this.outcome,
      };
    }
  }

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
      this.daylight = new DaylightSystem();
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

      this._resizeObserver = null;
      this._resizeRaf = null;
      this._onWindowResize = this.scheduleResize.bind(this);
      this._tick = this.loop.bind(this);
    }

    init(config = {}) {
      this.wind.init(config.wind);
      this.heliostats.init(config.heliostats);
      this.daylight.init(config.daylight);
      this.collectors.init({
        ...(config.collectors || {}),
        targetDuration: this.daylight.getTargetDurationPerCollector(),
      });
      this.crystals.init(config.crystals);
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
        this.updateDaylightReadout();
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
        this.daylight.updateSun(dt);
        this.wind.update(dt);
        this.heliostats.update(dt, this.input);
        this.collectors.update(dt);
        this.crystals.update(dt);
        this.updateReflections();

        const outcome = this.daylight.trackIllumination(dt, this.collectors);
        this.updateMirrorReadout();
        this.updateDaylightReadout();

        if (outcome === 'complete') {
          this.setState(GameState.LEVEL_COMPLETE);
        } else if (outcome === 'failed') {
          this.setState(GameState.GAME_OVER);
        }
      }
    }

    getSunScreenPosition() {
      const width = this.renderer.width || 1;
      const height = this.renderer.height || 1;
      return {
        x: this.daylight.sunXNorm * width,
        y: this.daylight.sunYNorm * height,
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

    updateDaylightReadout() {
      const doc = global.document;
      if (!doc) return;

      const snap = this.daylight.getSnapshot();
      const dayPct = Math.round(snap.progress * 100);
      const illumPct = Math.round(snap.overallProgress * 100);
      const tolPct = Math.round(snap.toleranceRemaining * 100);

      const daylightEl = doc.getElementById('daylight-readout');
      if (daylightEl) {
        daylightEl.textContent = `${snap.timeOfDay} (${snap.clock}) • ${snap.remainingSeconds}s`;
      }

      const daylightBar = doc.getElementById('daylight-bar');
      if (daylightBar?.style) {
        daylightBar.style.width = `${dayPct}%`;
      }

      const illumEl = doc.getElementById('illumination-readout');
      if (illumEl) {
        illumEl.textContent = `${illumPct}%`;
      }

      const illumBar = doc.getElementById('illumination-bar');
      if (illumBar?.style) {
        illumBar.style.width = `${illumPct}%`;
      }

      const toleranceEl = doc.getElementById('tolerance-readout');
      if (toleranceEl) {
        toleranceEl.textContent = `${tolPct}%`;
      }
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
        daylight: this.daylight.getSnapshot(),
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
        [GameState.LEVEL_COMPLETE]: 'Daylight Complete',
        [GameState.GAME_OVER]: 'Resonance Lost',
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

  ns.DaylightConfig = DaylightConfig;
  ns.DaylightSystem = DaylightSystem;
  ns.GameState = GameState;
  ns.Game = Game;
})(window);
