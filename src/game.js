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

  const VALID_STATE_TRANSITIONS = Object.freeze({
    [GameState.BOOT]: [GameState.MENU],
    [GameState.MENU]: [GameState.MENU, GameState.PLAYING],
    [GameState.PLAYING]: [
      GameState.PLAYING,
      GameState.PAUSED,
      GameState.LEVEL_COMPLETE,
      GameState.GAME_OVER,
      GameState.MENU,
    ],
    [GameState.PAUSED]: [GameState.PLAYING, GameState.MENU],
    [GameState.LEVEL_COMPLETE]: [GameState.PLAYING, GameState.MENU],
    [GameState.GAME_OVER]: [GameState.PLAYING, GameState.MENU],
  });

  const MAX_DELTA_SECONDS = 0.05;

  const DaylightConfig = Object.freeze({
    dayDuration: 60,
    targetCoverage: 0.55,
    passThreshold: 0.8,
    minCollectorRatio: 0.6,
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
      this.minCollectorRatio = DaylightConfig.minCollectorRatio;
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
      this.minCollectorProgress = 0;
      this.outcome = null;
      this.failureReason = null;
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
      this.minCollectorRatio = Math.min(
        1,
        Math.max(0, config.minCollectorRatio ?? DaylightConfig.minCollectorRatio)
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
      this.minCollectorProgress = 0;
      this.outcome = null;
      this.failureReason = null;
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
      this.minCollectorProgress = collectorSystem.getMinProgress();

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

      if (this.overallProgress >= 1 && this.minCollectorProgress >= 1) {
        this.outcome = 'complete';
        this.failureReason = null;
      } else if (this.unlitStreak >= this.consecutiveMissTolerance) {
        this.outcome = 'failed';
        this.failureReason = 'tolerance_exceeded';
      } else if (this.dayProgress >= 1) {
        const overallMet = this.overallProgress >= this.passThreshold;
        const perCollectorMet = this.minCollectorProgress >= this.minCollectorRatio;
        if (overallMet && perCollectorMet) {
          this.outcome = 'complete';
          this.failureReason = null;
        } else {
          this.outcome = 'failed';
          this.failureReason = overallMet
            ? 'collector_under_target'
            : 'insufficient_illumination';
        }
      } else {
        this.outcome = null;
        this.failureReason = null;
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
        minCollectorProgress: this.minCollectorProgress,
        toleranceRemaining: this.toleranceRemaining,
        unlitStreak: this.unlitStreak,
        missedTime: this.missedTime,
        outcome: this.outcome,
        failureReason: this.failureReason,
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
      this.currentLevelIndex = 0;
      this.currentLevel = null;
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
      this._onPrimaryOverlayAction = this.handlePrimaryOverlayAction.bind(this);
      this._onSecondaryOverlayAction = this.handleSecondaryOverlayAction.bind(this);
      this._onMenuOverlayAction = this.returnToStartScreen.bind(this);
      this._onPauseAction = this.togglePause.bind(this);
      this._onRestartAction = this.restartLevel.bind(this);
      this._onSelectLevel1 = this.switchToLevel.bind(this, 0);
      this._onSelectLevel2 = this.switchToLevel.bind(this, 1);
      this._overlayBound = false;
      this._hudCache = new Map();
    }

    init(config = {}) {
      this.bindResize();
      this.bindOverlayControls();

      this.input.init({
        isInteractive: () => this.state === GameState.PLAYING,
        hitTest: (x, y) =>
          this.heliostats.hitTest(x, y, this.renderer.width, this.renderer.height),
        onSelect: (id) => {
          if (this.state !== GameState.PLAYING) return;
          this.heliostats.select(id);
          this.updateMirrorReadout();
        },
        onSelectIndex: (index) => {
          if (this.state !== GameState.PLAYING) return;
          this.heliostats.selectByIndex(index);
          this.updateMirrorReadout();
        },
        onSelectNext: () => {
          if (this.state !== GameState.PLAYING) return;
          this.heliostats.selectNext();
          this.updateMirrorReadout();
        },
        onRotateTo: (id, angle) => {
          if (this.state !== GameState.PLAYING) return;
          this.heliostats.setAngle(id, angle);
          this.updateReflections();
          this.updateMirrorReadout();
        },
        beamHitTest: (x, y) =>
          this.crystals.hitTestBeam(x, y, this.renderer.width, this.renderer.height),
        getBeamTilt: () => this.crystals.beam?.tiltAngle ?? 0,
        onBeamTiltTo: (angle) => {
          if (this.state !== GameState.PLAYING) return;
          this.crystals.setBeamTilt(angle);
          this.updateCrystalReadout();
        },
        onTogglePause: () => {
          this.togglePause();
        },
        onRestart: () => {
          this.restartLevel();
        },
        onStartOrContinue: () => {
          this.handlePrimaryOverlayAction();
        },
      });

      this.loadLevel(0, config);

      this.initialized =
        Boolean(this.levels) &&
        this.wind.initialized &&
        this.heliostats.initialized &&
        this.collectors.initialized &&
        this.crystals.initialized &&
        this.input.initialized &&
        this.renderer.initialized;

      if (this.initialized) {
        this.setState(GameState.MENU);
      }

      return this.initialized;
    }

    loadLevel(index = 0, overrides = {}) {
      const levelDef = this.levels?.getByIndex?.(index) || {};
      this.currentLevelIndex = index;
      this.currentLevel = levelDef;

      const windConfig = overrides.wind || levelDef.wind;
      const heliostatConfig = overrides.heliostats || levelDef.heliostats;
      const daylightConfig = overrides.daylight || levelDef.daylight;
      const collectorConfig = overrides.collectors || levelDef.collectors;
      const crystalConfig = overrides.crystals || levelDef.crystals;

      this.wind.init(windConfig);
      this.heliostats.init(heliostatConfig);
      this.daylight.init(daylightConfig);
      this.collectors.init({
        ...(collectorConfig || {}),
        targetDuration: this.daylight.getTargetDurationPerCollector(),
      });
      this.crystals.init(crystalConfig);

      this.input.clearActiveInputs();
      this.handleResize();
      this.updateAllHud();
    }

    updateAllHud() {
      this.updateLevelReadout();
      this.updateMirrorReadout();
      this.updateCollectorReadout();
      this.updateDaylightReadout();
      this.updateWindReadout();
      this.updateCrystalReadout();
      this.updateStatusReadout();
      this.updatePauseButton();
      this.updateFeedbackReadout();
    }

    switchToLevel(index) {
      if (!this.levels?.getByIndex?.(index)) return;
      this.loadLevel(index);
      this.setState(GameState.MENU);
    }

    returnToStartScreen() {
      if (!this.initialized) return;
      this.loadLevel(0);
      this.setState(GameState.MENU);
    }

    restartLevel() {
      if (!this.initialized) return;
      this.loadLevel(this.currentLevelIndex);
      this.start();
    }

    togglePause() {
      if (this.state === GameState.PLAYING) {
        this.pause();
      } else if (this.state === GameState.PAUSED) {
        this.resume();
      }
    }

    handlePrimaryOverlayAction() {
      if (this.state === GameState.MENU) {
        this.start();
      } else if (this.state === GameState.PAUSED) {
        this.resume();
      } else if (this.state === GameState.LEVEL_COMPLETE) {
        const nextIndex = this.currentLevelIndex + 1;
        if (this.levels?.getByIndex?.(nextIndex)) {
          this.switchToLevel(nextIndex);
        } else {
          this.restartLevel();
        }
      } else if (this.state === GameState.GAME_OVER) {
        this.restartLevel();
      }
    }

    handleSecondaryOverlayAction() {
      if (this.state === GameState.MENU && this.currentLevelIndex > 0) {
        this.switchToLevel(0);
      } else if (
        this.state === GameState.PAUSED ||
        this.state === GameState.LEVEL_COMPLETE
      ) {
        this.restartLevel();
      }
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

      const allowed = VALID_STATE_TRANSITIONS[this.state] || [];
      if (!allowed.includes(nextState)) {
        throw new Error(`Invalid game state transition: ${this.state} -> ${nextState}`);
      }

      this.state = nextState;
      if (nextState !== GameState.PLAYING) {
        this.input.clearActiveInputs();
      }
      this.updateStatusReadout();
      this.updatePauseButton();
      this.updateFeedbackReadout();
      this.updateOverlay();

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
      if (this.state === GameState.PLAYING) {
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
        this.heliostats.update(dt, this.input, this.wind);
        this.collectors.update(dt);
        this.crystals.update(dt, {
          controlAxis: this.input.getBeamTiltAxis(),
          windTorque: this.wind.getBeamDisturbanceTorque(),
        });
        this.updateReflections();

        let outcome = this.daylight.trackIllumination(dt, this.collectors);
        if (this.crystals.isShattered()) {
          this.daylight.outcome = 'failed';
          this.daylight.failureReason = 'crystal_shattered';
          outcome = 'failed';
        }

        this.updateMirrorReadout();
        this.updateDaylightReadout();
        this.updateCrystalReadout();
        this.updateWindReadout();
        this.updateFeedbackReadout();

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

    _setText(el, key, value) {
      if (!el) return;
      if (this._hudCache.get(key) !== value) {
        this._hudCache.set(key, value);
        el.textContent = value;
      }
    }

    _setWidth(el, key, widthPct) {
      if (!el?.style) return;
      const value = `${widthPct}%`;
      if (this._hudCache.get(key) !== value) {
        this._hudCache.set(key, value);
        el.style.width = value;
      }
    }

    _setHidden(el, key, hidden) {
      if (!el) return;
      const flag = Boolean(hidden);
      if (this._hudCache.get(key) !== flag) {
        this._hudCache.set(key, flag);
        el.hidden = flag;
      }
    }

    _setClassFlag(el, key, className, active) {
      if (!el?.classList) return;
      const flag = Boolean(active);
      if (this._hudCache.get(key) !== flag) {
        this._hudCache.set(key, flag);
        el.classList.toggle(className, flag);
      }
    }

    _setToneClasses(el, key, activeClass, allClasses) {
      if (!el?.classList) return;
      if (this._hudCache.get(key) === activeClass) return;
      this._hudCache.set(key, activeClass);
      for (let i = 0; i < allClasses.length; i++) {
        el.classList.toggle(allClasses[i], allClasses[i] === activeClass);
      }
    }

    updateCollectorReadout() {
      const collectorEl = global.document?.getElementById('collector-readout');
      if (!collectorEl) return;

      const total = this.collectors.getAll().length;
      const lit = this.collectors.getIlluminatedCount();
      this._setText(collectorEl, 'collector-readout', `${lit}/${total} Lit`);
    }

    updateDaylightReadout() {
      const doc = global.document;
      if (!doc) return;

      const snap = this.daylight.getSnapshot();
      const dayPct = Math.round(snap.progress * 100);
      const illumPct = Math.round(snap.overallProgress * 100);
      const tolPct = Math.round(snap.toleranceRemaining * 100);

      this._setText(
        doc.getElementById('daylight-readout'),
        'daylight-readout',
        `${snap.timeOfDay} (${snap.clock}) • ${snap.remainingSeconds}s`
      );
      this._setWidth(doc.getElementById('daylight-bar'), 'daylight-bar', dayPct);
      this._setText(doc.getElementById('illumination-readout'), 'illumination-readout', `${illumPct}%`);
      this._setWidth(doc.getElementById('illumination-bar'), 'illumination-bar', illumPct);
      this._setText(doc.getElementById('tolerance-readout'), 'tolerance-readout', `${tolPct}%`);
    }

    updateMirrorReadout() {
      const mirrorEl = global.document?.getElementById('mirror-readout');
      if (!mirrorEl) return;

      const selected = this.heliostats.getSelected();
      const text = selected
        ? `${selected.label} • ${this.heliostats.formatAngleDegrees(selected)}`
        : '--';
      this._setText(mirrorEl, 'mirror-readout', text);
    }

    updateLevelReadout() {
      const doc = global.document;
      if (!doc) return;
      const levelEl = doc.getElementById('level-readout');
      if (levelEl) {
        const num = this.currentLevel?.number || 1;
        const name = this.currentLevel?.name || 'Dawn Sanctuary';
        this._setText(levelEl, 'level-readout', `Level ${num} • ${name}`);
      }
      this.updateLevelButtons();
    }

    updateWindReadout() {
      const doc = global.document;
      if (!doc) return;
      const windPill = doc.getElementById('wind-pill');
      const windEl = doc.getElementById('wind-readout');
      const snap = this.wind.getSnapshot();

      if (windPill) {
        this._setHidden(windPill, 'wind-pill-hidden', !snap.active);
        this._setClassFlag(windPill, 'wind-pill-active', 'hud-pill--wind-active', snap.active);
      }
      if (windEl) {
        this._setText(windEl, 'wind-readout', this.wind.getReadout());
      }
    }

    updateCrystalReadout() {
      const doc = global.document;
      if (!doc) return;
      const crystalPill = doc.getElementById('crystal-pill');
      const crystalEl = doc.getElementById('crystal-readout');

      if (crystalPill) {
        this._setHidden(crystalPill, 'crystal-pill-hidden', !this.crystals.enabled);
        let toneClass = '';
        if (this.crystals.enabled && this.crystals.crystal) {
          const integrity = this.crystals.crystal.integrity ?? 1;
          if (this.crystals.crystal.shattered || integrity < 0.35) {
            toneClass = 'hud-pill--danger';
          } else if (integrity < 0.65) {
            toneClass = 'hud-pill--warn';
          } else {
            toneClass = 'hud-pill--good';
          }
        }
        this._setToneClasses(crystalPill, 'crystal-pill-tone', toneClass, [
          'hud-pill--good',
          'hud-pill--warn',
          'hud-pill--danger',
        ]);
      }
      if (crystalEl) {
        this._setText(crystalEl, 'crystal-readout', this.crystals.getReadout());
      }
    }

    updatePauseButton() {
      const pauseBtn = global.document?.getElementById('pause-btn');
      if (!pauseBtn) return;

      const disabled = !(this.state === GameState.PLAYING || this.state === GameState.PAUSED);
      if (this._hudCache.get('pause-disabled') !== disabled) {
        this._hudCache.set('pause-disabled', disabled);
        pauseBtn.disabled = disabled;
      }
      this._setText(pauseBtn, 'pause-text', this.state === GameState.PAUSED ? 'Resume' : 'Pause');
    }

    updateFeedbackReadout() {
      const feedbackEl = global.document?.getElementById('feedback-readout');
      if (!feedbackEl) return;

      let text = '';
      let toneClass = '';

      if (this.state !== GameState.PLAYING) {
        text = 'Click/Drag or A/D, ←/→ Rotate • 1/2/3 or Tab Switch • Q/E Balance • P Pause • R Restart';
      } else {
        const collectors = this.collectors.getAll();
        const litCount = this.collectors.getIlluminatedCount();
        const total = collectors.length;
        const tol = this.daylight.toleranceRemaining ?? 1;
        const windSnap = this.wind.getSnapshot();

        if (this.crystals.enabled && (this.crystals.crystal?.integrity ?? 1) < 0.35) {
          text = 'Crystal slipping near edge — balance the tilting beam with Q / E or drag!';
          toneClass = 'feedback-readout--danger';
        } else if (windSnap.active) {
          const dirText = windSnap.direction > 0 ? 'Eastward' : 'Westward';
          text = `${dirText} wind (${windSnap.speedKnots} kt) active • ${litCount}/${total} collectors lit — re-align mirrors & balance crystal`;
          toneClass = 'feedback-readout--warn';
        } else if (litCount === total && total > 0) {
          text = `${litCount}/${total} collectors illuminated — solar resonance building`;
          toneClass = 'feedback-readout--good';
        } else if (litCount > 0) {
          const unlit = collectors
            .filter((c) => !c.illuminated)
            .map((c) => c.label)
            .join(', ');
          text = `${litCount}/${total} collectors lit — align beam onto ${unlit}`;
          toneClass = 'feedback-readout--warn';
        } else if (tol < 0.45) {
          text = 'No collectors lit — adjust heliostats immediately!';
          toneClass = 'feedback-readout--danger';
        } else {
          const labels = collectors.map((c) => c.label).join(', ');
          text = `Align heliostats to illuminate moving collectors (${labels})`;
        }
      }

      this._setText(feedbackEl, 'feedback-readout', text);
      this._setToneClasses(feedbackEl, 'feedback-tone', toneClass, [
        'feedback-readout--good',
        'feedback-readout--warn',
        'feedback-readout--danger',
      ]);
    }

    updateLevelButtons() {
      const doc = global.document;
      if (!doc) return;
      const l1Btn = doc.getElementById('level-1-btn');
      const l2Btn = doc.getElementById('level-2-btn');
      l1Btn?.classList?.toggle('hud-action-btn--active', this.currentLevelIndex === 0);
      l2Btn?.classList?.toggle('hud-action-btn--active', this.currentLevelIndex === 1);
    }

    bindOverlayControls() {
      if (this._overlayBound) return;
      const doc = global.document;
      if (!doc) return;

      const primaryBtn = doc.getElementById('overlay-primary-btn');
      const secondaryBtn = doc.getElementById('overlay-secondary-btn');
      const menuBtn = doc.getElementById('overlay-menu-btn');
      const pauseBtn = doc.getElementById('pause-btn');
      const restartBtn = doc.getElementById('restart-btn');
      const l1Btn = doc.getElementById('level-1-btn');
      const l2Btn = doc.getElementById('level-2-btn');
      primaryBtn?.addEventListener?.('click', this._onPrimaryOverlayAction);
      secondaryBtn?.addEventListener?.('click', this._onSecondaryOverlayAction);
      menuBtn?.addEventListener?.('click', this._onMenuOverlayAction);
      pauseBtn?.addEventListener?.('click', this._onPauseAction);
      restartBtn?.addEventListener?.('click', this._onRestartAction);
      l1Btn?.addEventListener?.('click', this._onSelectLevel1);
      l2Btn?.addEventListener?.('click', this._onSelectLevel2);
      this._overlayBound = true;
    }

    unbindOverlayControls() {
      if (!this._overlayBound) return;
      const doc = global.document;
      if (!doc) return;

      const primaryBtn = doc.getElementById('overlay-primary-btn');
      const secondaryBtn = doc.getElementById('overlay-secondary-btn');
      const menuBtn = doc.getElementById('overlay-menu-btn');
      const pauseBtn = doc.getElementById('pause-btn');
      const restartBtn = doc.getElementById('restart-btn');
      const l1Btn = doc.getElementById('level-1-btn');
      const l2Btn = doc.getElementById('level-2-btn');
      primaryBtn?.removeEventListener?.('click', this._onPrimaryOverlayAction);
      secondaryBtn?.removeEventListener?.('click', this._onSecondaryOverlayAction);
      menuBtn?.removeEventListener?.('click', this._onMenuOverlayAction);
      pauseBtn?.removeEventListener?.('click', this._onPauseAction);
      restartBtn?.removeEventListener?.('click', this._onRestartAction);
      l1Btn?.removeEventListener?.('click', this._onSelectLevel1);
      l2Btn?.removeEventListener?.('click', this._onSelectLevel2);
      this._overlayBound = false;
      this._hudCache = new Map();
    }

    updateOverlay() {
      const doc = global.document;
      const overlay = doc?.getElementById('stage-overlay');
      if (!overlay) return;

      const card = overlay.querySelector?.('.overlay-card');
      card?.classList?.remove('overlay-card--win', 'overlay-card--lose');

      if (this.state === GameState.PLAYING || this.state === GameState.BOOT) {
        overlay.hidden = true;
        return;
      }

      overlay.hidden = false;

      const kickerEl = doc.getElementById('overlay-kicker');
      const titleEl = doc.getElementById('overlay-title');
      const bodyEl = doc.getElementById('overlay-body');
      const statsEl = doc.getElementById('overlay-stats');
      const primaryBtn = doc.getElementById('overlay-primary-btn');
      const secondaryBtn = doc.getElementById('overlay-secondary-btn');
      const menuBtn = doc.getElementById('overlay-menu-btn');

      const levelNumber = this.currentLevel?.number || 1;
      const levelLabel = this.currentLevel?.name
        ? `Level ${levelNumber} • ${this.currentLevel.name}`
        : 'Level 1 • Dawn Sanctuary';
      const snap = this.daylight.getSnapshot();
      const illumPct = Math.round(snap.overallProgress * 100);
      const collectorBreakdown = this.collectors
        .getAll()
        .map((c) => `${c.label}: ${Math.round((c.illuminationProgress || 0) * 100)}%`)
        .join(' • ');

      if (this.state === GameState.MENU) {
        if (kickerEl) kickerEl.textContent = 'Glyph Heliostat';
        if (titleEl) titleEl.textContent = levelLabel;
        if (bodyEl) {
          bodyEl.textContent =
            this.currentLevel?.objective ||
            'Rotate mirrors H1 and H2 to keep both moving solar collectors illuminated through the day.';
        }
        if (statsEl) {
          const crystalNote = this.crystals.enabled
            ? ' • Q/E or Drag Beam to Balance Crystal'
            : '';
          const windNote = this.wind.enabled ? 'Dynamic Desert Winds' : 'Calm Desert Air';
          statsEl.textContent = `Wind: ${windNote} • Day Length: ${snap.dayDuration}s${crystalNote}`;
        }
        if (primaryBtn) primaryBtn.textContent = `Start Level ${levelNumber}`;
        if (secondaryBtn) {
          if (this.currentLevelIndex > 0) {
            secondaryBtn.textContent = 'Back to Level 1';
            secondaryBtn.hidden = false;
          } else {
            secondaryBtn.hidden = true;
          }
        }
        if (menuBtn) menuBtn.hidden = true;
        return;
      }

      if (this.state === GameState.PAUSED) {
        if (kickerEl) kickerEl.textContent = `${levelLabel} • Paused`;
        if (titleEl) titleEl.textContent = 'Simulation Paused';
        if (bodyEl) {
          bodyEl.textContent = 'Resume alignment or restart the simulated daylight cycle.';
        }
        if (statsEl) {
          statsEl.textContent = `${snap.timeOfDay} (${snap.clock}) • Illumination: ${illumPct}% • ${collectorBreakdown}`;
        }
        if (primaryBtn) primaryBtn.textContent = 'Resume';
        if (secondaryBtn) {
          secondaryBtn.textContent = `Restart Level ${levelNumber}`;
          secondaryBtn.hidden = false;
        }
        if (menuBtn) menuBtn.hidden = false;
        return;
      }

      if (this.state === GameState.LEVEL_COMPLETE) {
        card?.classList?.add('overlay-card--win');
        if (kickerEl) kickerEl.textContent = `${levelLabel} • Victory`;
        if (titleEl) titleEl.textContent = 'You Won! Sanctuary Illuminated';
        if (bodyEl) {
          bodyEl.textContent =
            'Required illumination was successfully maintained for all moving collectors.';
        }
        if (statsEl) {
          statsEl.textContent = `Illumination: ${illumPct}% • ${collectorBreakdown} • Remaining Daylight: ${snap.remainingSeconds}s`;
        }
        const nextLevel = this.levels?.getByIndex?.(this.currentLevelIndex + 1);
        if (nextLevel) {
          if (primaryBtn) primaryBtn.textContent = `Proceed to Level ${nextLevel.number}`;
          if (secondaryBtn) {
            secondaryBtn.textContent = `Replay Level ${levelNumber}`;
            secondaryBtn.hidden = false;
          }
        } else {
          if (primaryBtn) primaryBtn.textContent = `Replay Level ${levelNumber}`;
          if (secondaryBtn) secondaryBtn.hidden = true;
        }
        if (menuBtn) menuBtn.hidden = false;
        return;
      }

      if (this.state === GameState.GAME_OVER) {
        card?.classList?.add('overlay-card--lose');
        if (kickerEl) kickerEl.textContent = `${levelLabel} • Defeat`;
        if (titleEl) {
          titleEl.textContent =
            snap.failureReason === 'crystal_shattered'
              ? 'Level Failed — Crystal Shattered'
              : 'Level Failed — Daylight Lost';
        }
        if (bodyEl) {
          if (snap.failureReason === 'crystal_shattered') {
            bodyEl.textContent =
              'The fragile crystal slid beyond the safe balancing area and shattered.';
          } else if (snap.failureReason === 'tolerance_exceeded') {
            bodyEl.textContent =
              'Collectors remained unlit longer than the allowed tolerance window.';
          } else if (snap.failureReason === 'collector_under_target') {
            bodyEl.textContent =
              'One of the collectors did not receive enough sunlight before dusk.';
          } else {
            bodyEl.textContent =
              'The sun set before the required overall illumination was achieved.';
          }
        }
        if (statsEl) {
          const crystalStat = this.crystals.enabled
            ? ` • Crystal: ${this.crystals.getReadout()}`
            : '';
          statsEl.textContent = `Illumination: ${illumPct}% • ${collectorBreakdown}${crystalStat}`;
        }
        if (primaryBtn) primaryBtn.textContent = `Restart Level ${levelNumber}`;
        if (secondaryBtn) secondaryBtn.hidden = true;
        if (menuBtn) menuBtn.hidden = false;
      }
    }

    render() {
      this.renderer.render({
        state: this.state,
        elapsedTime: this.elapsedTime,
        deltaTime: this.deltaTime,
        frameCount: this.frameCount,
        level: this.currentLevel,
        sun: this.getSunScreenPosition(),
        daylight: this.daylight.getSnapshot(),
        wind: this.wind.getSnapshot(),
        heliostats: this.heliostats.getAll(),
        collectors: this.collectors.getAll(),
        crystals: this.crystals,
        rays: this.heliostats.getRays(),
        interaction: this.input.getInteractionState(),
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
      this.unbindOverlayControls();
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
      this._hudCache.clear();
    }
  }

  ns.DaylightConfig = DaylightConfig;
  ns.DaylightSystem = DaylightSystem;
  ns.GameState = GameState;
  ns.Game = Game;
})(window);
