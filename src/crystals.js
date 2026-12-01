(function (global) {
  'use strict';

  const ns = (global.GlyphHeliostat = global.GlyphHeliostat || {});

  const DEFAULT_BEAM = {
    position: { x: 0.5, y: 0.85 },
    tiltAngle: -0.04,
    maxTilt: 0.36,
  };

  const DEFAULT_CRYSTAL = {
    id: 'fragile-crystal-1',
    label: 'Fragile Crystal',
    integrity: 1,
    offset: 0,
    safeLimit: 1,
    fragile: true,
  };

  const CrystalPhysicsConfig = Object.freeze({
    playerTorque: 1.7,
    restoringTorque: 1.75,
    beamDamping: 3.2,
    weightTorque: 0.75,
    disturbanceAmplitude: 0.22,
    slideGravity: 1.15,
    slideFriction: 2.4,
    safeLimit: 1,
  });

  /**
   * Computes pixel-space geometry for the Level 2 fulcrum, tilting beam, and fragile crystal.
   * Shared by Renderer and beam pointer hit-testing.
   */
  function getCrystalAssemblyLayout(crystalSystem, width, height) {
    const beam = crystalSystem?.beam || DEFAULT_BEAM;
    const crystal = crystalSystem?.crystal || DEFAULT_CRYSTAL;
    const x = (beam.position?.x ?? 0.5) * width;
    const y = (beam.position?.y ?? 0.85) * height;
    const scale = Math.max(0.7, Math.min(1.35, Math.min(width / 960, height / 600)));

    const baseW = 62 * scale;
    const fulcrumH = 38 * scale;
    const pivotY = y - fulcrumH;
    const beamLen = 148 * scale;
    const beamThick = 11 * scale;
    const crystalW = 24 * scale;
    const crystalH = 38 * scale;
    const safeHalfWidth = beamLen * 0.36;

    return {
      x,
      y,
      scale,
      baseW,
      fulcrumH,
      pivotY,
      beamLen,
      beamThick,
      safeHalfWidth,
      tiltAngle: beam.tiltAngle || 0,
      crystalOffset: (crystal.offset || 0) * safeHalfWidth,
      crystalW,
      crystalH,
    };
  }

  /**
   * Crystal balancing subsystem.
   * Simulates a tilting balance beam and a fragile crystal sliding under gravity and disturbances.
   */
  class CrystalSystem {
    constructor() {
      this.initialized = false;
      this.enabled = false;
      this.beam = null;
      this.crystal = null;
      this.time = 0;
      this.config = {};
    }

    init(config = {}) {
      this.config = config || {};
      this.enabled = Boolean(this.config.enabled);
      this.time = 0;

      if (!this.enabled) {
        this.beam = null;
        this.crystal = null;
        this.initialized = true;
        return;
      }

      const beamCfg = this.config.beam || {};
      const crystalCfg = this.config.crystal || {};
      const maxTilt = beamCfg.maxTilt ?? DEFAULT_BEAM.maxTilt;
      const initialTilt = beamCfg.tiltAngle ?? DEFAULT_BEAM.tiltAngle;

      this.beam = {
        position: {
          x: beamCfg.position?.x ?? DEFAULT_BEAM.position.x,
          y: beamCfg.position?.y ?? DEFAULT_BEAM.position.y,
        },
        tiltAngle: Math.min(Math.max(initialTilt, -maxTilt), maxTilt),
        angularVelocity: 0,
        maxTilt,
      };

      const safeLimit = crystalCfg.safeLimit ?? CrystalPhysicsConfig.safeLimit;
      const initialOffset = crystalCfg.offset ?? DEFAULT_CRYSTAL.offset;

      this.crystal = {
        id: crystalCfg.id ?? DEFAULT_CRYSTAL.id,
        label: crystalCfg.label ?? DEFAULT_CRYSTAL.label,
        offset: initialOffset,
        velocity: 0,
        safeLimit,
        integrity: this.computeIntegrity(initialOffset, safeLimit),
        shattered: Math.abs(initialOffset) >= safeLimit,
        fragile: crystalCfg.fragile ?? DEFAULT_CRYSTAL.fragile,
      };

      this.initialized = true;
    }

    computeIntegrity(offset, safeLimit = CrystalPhysicsConfig.safeLimit) {
      const ratio = Math.abs(offset) / Math.max(0.01, safeLimit);
      return Math.min(1, Math.max(0, 1 - ratio));
    }

    setBeamTilt(angle) {
      if (!this.enabled || !this.beam) return false;
      this.beam.tiltAngle = Math.min(
        Math.max(angle, -this.beam.maxTilt),
        this.beam.maxTilt
      );
      this.beam.angularVelocity = 0;
      return true;
    }

    hitTestBeam(px, py, width, height) {
      if (!this.enabled || !this.beam || width <= 0 || height <= 0) return false;
      const layout = getCrystalAssemblyLayout(this, width, height);
      const dx = Math.abs(px - layout.x);
      const dy = Math.abs(py - layout.pivotY);
      return dx <= layout.beamLen * 0.56 && dy <= layout.crystalH * 1.15;
    }

    isShattered() {
      return Boolean(this.enabled && this.crystal?.shattered);
    }

    getReadout() {
      if (!this.enabled || !this.crystal) return '--';
      if (this.crystal.shattered) return 'Shattered • 0%';
      const pct = Math.round((this.crystal.integrity ?? 1) * 100);
      if (pct >= 65) return `Balanced • ${pct}%`;
      if (pct >= 30) return `Drifting • ${pct}%`;
      return `Unstable • ${pct}%`;
    }

    /**
     * Advances beam tilt and crystal slide physics.
     * options: { controlAxis: -1|0|1, disturbanceTorque: number }
     */
    update(dt, options = {}) {
      if (!this.enabled || !this.beam || !this.crystal || dt <= 0) return;
      if (this.crystal.shattered) return;

      this.time += dt;

      const controlAxis = Math.max(-1, Math.min(1, options.controlAxis || 0));
      const windTorque = options.windTorque || 0;
      const externalDisturbance =
        options.disturbanceTorque !== undefined
          ? options.disturbanceTorque
          : (Math.sin(this.time * 0.55) * 0.65 + Math.cos(this.time * 0.95) * 0.35) *
            CrystalPhysicsConfig.disturbanceAmplitude;

      // 1. Beam angular acceleration: player counter-tilt + weight of off-center crystal + disturbance + wind - restoring - damping
      const weightTorque = this.crystal.offset * CrystalPhysicsConfig.weightTorque;
      const playerTorque = controlAxis * CrystalPhysicsConfig.playerTorque;
      const restoring = -this.beam.tiltAngle * CrystalPhysicsConfig.restoringTorque;
      const damping = -this.beam.angularVelocity * CrystalPhysicsConfig.beamDamping;

      const angularAccel =
        playerTorque + weightTorque + externalDisturbance + windTorque + restoring + damping;

      this.beam.angularVelocity += angularAccel * dt;
      this.beam.tiltAngle += this.beam.angularVelocity * dt;

      if (this.beam.tiltAngle > this.beam.maxTilt) {
        this.beam.tiltAngle = this.beam.maxTilt;
        this.beam.angularVelocity = Math.min(0, this.beam.angularVelocity);
      } else if (this.beam.tiltAngle < -this.beam.maxTilt) {
        this.beam.tiltAngle = -this.beam.maxTilt;
        this.beam.angularVelocity = Math.max(0, this.beam.angularVelocity);
      }

      // 2. Crystal sliding acceleration along the tilted beam: g * sin(theta) - friction * v
      const slideAccel =
        Math.sin(this.beam.tiltAngle) * CrystalPhysicsConfig.slideGravity -
        this.crystal.velocity * CrystalPhysicsConfig.slideFriction;

      this.crystal.velocity += slideAccel * dt;
      this.crystal.offset += this.crystal.velocity * dt;

      // 3. Evaluate safe balancing area bounds
      const limit = this.crystal.safeLimit;
      if (Math.abs(this.crystal.offset) >= limit) {
        this.crystal.offset = Math.sign(this.crystal.offset) * limit;
        this.crystal.velocity = 0;
        this.crystal.integrity = 0;
        this.crystal.shattered = true;
      } else {
        this.crystal.integrity = this.computeIntegrity(this.crystal.offset, limit);
      }
    }
  }

  ns.CrystalPhysicsConfig = CrystalPhysicsConfig;
  ns.getCrystalAssemblyLayout = getCrystalAssemblyLayout;
  ns.CrystalSystem = CrystalSystem;
})(window);
