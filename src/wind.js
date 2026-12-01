(function (global) {
  'use strict';

  const ns = (global.GlyphHeliostat = global.GlyphHeliostat || {});

  const DEFAULT_PARTICLE_COUNT = 28;

  const DEFAULT_WIND_CONFIG = Object.freeze({
    enabled: false,
    maxSpeedKnots: 24,
    mirrorDriftRate: 0.065,
    beamTorqueScale: 0.34,
    calmRange: [4.5, 7.5],
    gustRange: [4.0, 6.5],
    initialDelay: 3.0,
  });

  /**
   * Wind effects subsystem.
   * Disabled in calm stages (e.g., Level 1); produces dynamic changing-interval gusts in Level 2.
   */
  class WindSystem {
    constructor() {
      this.initialized = false;
      this.enabled = false;
      this.config = {};

      this.phase = 'calm';
      this.phaseElapsed = 0;
      this.phaseDuration = 3;
      this.cycleIndex = 0;

      this.targetDirection = 1;
      this.targetStrength = 0;
      this.direction = 1;
      this.strength = 0;
      this.currentVelocity = 0; // signed strength in [-1, 1]

      this.maxSpeedKnots = DEFAULT_WIND_CONFIG.maxSpeedKnots;
      this.mirrorDriftRate = DEFAULT_WIND_CONFIG.mirrorDriftRate;
      this.beamTorqueScale = DEFAULT_WIND_CONFIG.beamTorqueScale;
      this.calmRange = [...DEFAULT_WIND_CONFIG.calmRange];
      this.gustRange = [...DEFAULT_WIND_CONFIG.gustRange];
      this.particles = [];
    }

    init(config = {}) {
      this.config = config || {};
      this.enabled = Boolean(this.config.enabled);
      this.maxSpeedKnots = this.config.maxSpeedKnots ?? DEFAULT_WIND_CONFIG.maxSpeedKnots;
      this.mirrorDriftRate = this.config.mirrorDriftRate ?? DEFAULT_WIND_CONFIG.mirrorDriftRate;
      this.beamTorqueScale = this.config.beamTorqueScale ?? DEFAULT_WIND_CONFIG.beamTorqueScale;
      this.calmRange = this.config.calmRange || [...DEFAULT_WIND_CONFIG.calmRange];
      this.gustRange = this.config.gustRange || [...DEFAULT_WIND_CONFIG.gustRange];

      this.phase = 'calm';
      this.phaseElapsed = 0;
      this.phaseDuration = this.enabled
        ? (this.config.initialDelay ?? DEFAULT_WIND_CONFIG.initialDelay)
        : 0;
      this.cycleIndex = 0;

      this.targetDirection = 1;
      this.targetStrength = 0;
      this.direction = 1;
      this.strength = 0;
      this.currentVelocity = 0;
      this.particles = this.enabled ? this.createParticles(DEFAULT_PARTICLE_COUNT) : [];
      this.initialized = true;
    }

    createParticles(count) {
      const list = [];
      for (let i = 0; i < count; i += 1) {
        // Deterministic spread across viewport so particles render evenly from frame 1
        const frac = (i + 0.5) / count;
        list.push({
          x: (frac * 1.37) % 1,
          y: 0.14 + ((i * 0.6180339) % 1) * 0.78,
          len: 0.04 + (i % 5) * 0.015,
          speedFactor: 0.7 + (i % 4) * 0.25,
          alpha: 0.35 + (i % 3) * 0.2,
        });
      }
      return list;
    }

    /**
     * Deterministic interval & gust selector so changing intervals vary naturally
     * and remain reproducible across test runs.
     */
    nextCycleValue(range, salt) {
      const min = range[0];
      const max = range[1];
      const wave = 0.5 + 0.5 * Math.sin(this.cycleIndex * 2.17 + salt);
      return min + (max - min) * wave;
    }

    beginNextPhase() {
      this.cycleIndex += 1;
      this.phaseElapsed = 0;

      if (this.phase === 'calm') {
        this.phase = 'gust';
        this.phaseDuration = this.nextCycleValue(this.gustRange, 1.3);
        this.targetDirection = Math.sin(this.cycleIndex * 1.9 + 0.4) >= 0 ? 1 : -1;
        this.targetStrength = 0.45 + 0.55 * (0.5 + 0.5 * Math.cos(this.cycleIndex * 1.45));
      } else {
        this.phase = 'calm';
        this.phaseDuration = this.nextCycleValue(this.calmRange, 2.7);
        this.targetStrength = 0;
      }
    }

    /**
     * Programmatically triggers a specific gust (useful for scripted scenarios and testing).
     */
    triggerGust({ direction = 1, strength = 0.8, duration = 5 } = {}) {
      if (!this.enabled) return false;
      this.phase = 'gust';
      this.phaseElapsed = 0;
      this.phaseDuration = Math.max(0.5, duration);
      this.targetDirection = direction >= 0 ? 1 : -1;
      this.targetStrength = Math.min(1, Math.max(0, strength));
      return true;
    }

    getSpeedKnots() {
      if (!this.enabled) return 0;
      return Math.round(this.strength * this.maxSpeedKnots);
    }

    getMirrorPerturbationRate() {
      if (!this.enabled) return 0;
      return this.currentVelocity * this.mirrorDriftRate;
    }

    getBeamDisturbanceTorque() {
      if (!this.enabled) return 0;
      return this.currentVelocity * this.beamTorqueScale;
    }

    getReadout() {
      if (!this.enabled) return 'Calm';
      const knots = this.getSpeedKnots();
      if (knots < 2) return 'Calm (0 kt)';
      const arrow = this.currentVelocity >= 0 ? '→' : '←';
      return `${arrow} ${knots} kt`;
    }

    getSnapshot() {
      return {
        enabled: this.enabled,
        active: this.enabled && this.strength >= 0.06,
        phase: this.phase,
        direction: this.direction,
        strength: this.strength,
        velocity: this.currentVelocity,
        speedKnots: this.getSpeedKnots(),
        particles: this.particles,
      };
    }

    update(dt) {
      if (!this.enabled || dt <= 0) return;

      this.phaseElapsed += dt;
      if (this.phaseElapsed >= this.phaseDuration) {
        this.beginNextPhase();
      }

      let desiredVelocity = 0;
      if (this.phase === 'gust' && this.phaseDuration > 0) {
        const progress = Math.min(1, this.phaseElapsed / this.phaseDuration);
        // Smooth bell-shaped gust envelope: ramps in and eases out
        const envelope = Math.sin(progress * Math.PI);
        desiredVelocity = this.targetDirection * this.targetStrength * envelope;
      }

      const blend = Math.min(1, dt * 3.5);
      this.currentVelocity += (desiredVelocity - this.currentVelocity) * blend;
      this.strength = Math.min(1, Math.abs(this.currentVelocity));
      if (Math.abs(this.currentVelocity) > 0.01) {
        this.direction = this.currentVelocity >= 0 ? 1 : -1;
      }

      // Advance sand/dust streak particles proportionally to live wind velocity
      const driftVelocity = Math.abs(this.currentVelocity) > 0.02
        ? this.currentVelocity * 0.55
        : this.direction * 0.03;

      for (let i = 0; i < this.particles.length; i += 1) {
        const p = this.particles[i];
        p.x += driftVelocity * p.speedFactor * dt;
        if (p.x > 1.08) p.x = -0.08;
        if (p.x < -0.08) p.x = 1.08;
      }
    }
  }

  ns.DEFAULT_WIND_CONFIG = DEFAULT_WIND_CONFIG;
  ns.WindSystem = WindSystem;
})(window);
