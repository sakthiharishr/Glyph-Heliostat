(function (global) {
  'use strict';

  const ns = (global.GlyphHeliostat = global.GlyphHeliostat || {});

  const DEFAULT_BEAM = {
    position: { x: 0.5, y: 0.84 },
    tiltAngle: -0.06,
    maxTilt: 0.38,
  };

  const DEFAULT_CRYSTAL = {
    id: 'fragile-crystal-1',
    label: 'Fragile Crystal',
    integrity: 1,
    offset: 0,
    fragile: true,
  };

  /**
   * Computes pixel-space geometry for the Level 2 fulcrum, tilting beam, and fragile crystal.
   * Shared by Renderer and future balancing physics.
   */
  function getCrystalAssemblyLayout(crystalSystem, width, height) {
    const beam = crystalSystem?.beam || DEFAULT_BEAM;
    const crystal = crystalSystem?.crystal || DEFAULT_CRYSTAL;
    const x = (beam.position?.x ?? 0.5) * width;
    const y = (beam.position?.y ?? 0.84) * height;
    const scale = Math.max(0.7, Math.min(1.35, Math.min(width / 960, height / 600)));

    const baseW = 62 * scale;
    const fulcrumH = 38 * scale;
    const pivotY = y - fulcrumH;
    const beamLen = 148 * scale;
    const beamThick = 11 * scale;
    const crystalW = 24 * scale;
    const crystalH = 38 * scale;

    return {
      x,
      y,
      scale,
      baseW,
      fulcrumH,
      pivotY,
      beamLen,
      beamThick,
      tiltAngle: beam.tiltAngle || 0,
      crystalOffset: (crystal.offset || 0) * (beamLen * 0.36),
      crystalW,
      crystalH,
    };
  }

  /**
   * Crystal balancing subsystem.
   * Holds the tilting beam and fragile crystal state when enabled by a level.
   */
  class CrystalSystem {
    constructor() {
      this.initialized = false;
      this.enabled = false;
      this.beam = null;
      this.crystal = null;
      this.config = {};
    }

    init(config = {}) {
      this.config = config || {};
      this.enabled = Boolean(this.config.enabled);

      if (!this.enabled) {
        this.beam = null;
        this.crystal = null;
        this.initialized = true;
        return;
      }

      const beamCfg = this.config.beam || {};
      const crystalCfg = this.config.crystal || {};

      this.beam = {
        position: {
          x: beamCfg.position?.x ?? DEFAULT_BEAM.position.x,
          y: beamCfg.position?.y ?? DEFAULT_BEAM.position.y,
        },
        tiltAngle: beamCfg.tiltAngle ?? DEFAULT_BEAM.tiltAngle,
        maxTilt: beamCfg.maxTilt ?? DEFAULT_BEAM.maxTilt,
      };

      this.crystal = {
        id: crystalCfg.id ?? DEFAULT_CRYSTAL.id,
        label: crystalCfg.label ?? DEFAULT_CRYSTAL.label,
        integrity: crystalCfg.integrity ?? DEFAULT_CRYSTAL.integrity,
        offset: crystalCfg.offset ?? DEFAULT_CRYSTAL.offset,
        fragile: crystalCfg.fragile ?? DEFAULT_CRYSTAL.fragile,
      };

      this.initialized = true;
    }

    getReadout() {
      if (!this.enabled || !this.crystal) return '--';
      const pct = Math.round((this.crystal.integrity ?? 1) * 100);
      return `Intact • ${pct}%`;
    }

    update(_dt) {
      if (!this.enabled) return;
      // Crystal balancing and beam tilt physics to be implemented in the next stage.
    }
  }

  ns.getCrystalAssemblyLayout = getCrystalAssemblyLayout;
  ns.CrystalSystem = CrystalSystem;
})(window);
