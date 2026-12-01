(function (global) {
  'use strict';

  const ns = (global.GlyphHeliostat = global.GlyphHeliostat || {});

  const DEG_TO_RAD = Math.PI / 180;
  const RAD_TO_DEG = 180 / Math.PI;
  const DEFAULT_MIN_ANGLE = -80 * DEG_TO_RAD;
  const DEFAULT_MAX_ANGLE = 80 * DEG_TO_RAD;
  const KEYBOARD_ROTATION_SPEED = 1.85; // radians per second

  const DEFAULT_HELIOSTATS = [
    {
      id: 'heliostat-1',
      label: 'H1',
      position: { x: 0.27, y: 0.75 },
      angle: 25 * DEG_TO_RAD,
    },
    {
      id: 'heliostat-2',
      label: 'H2',
      position: { x: 0.73, y: 0.75 },
      angle: -30 * DEG_TO_RAD,
    },
  ];

  /**
   * Represents an individual obelisk-mounted heliostat mirror.
   */
  class Heliostat {
    constructor({
      id,
      label,
      position,
      angle = 0,
      minAngle = DEFAULT_MIN_ANGLE,
      maxAngle = DEFAULT_MAX_ANGLE,
    }) {
      this.id = id;
      this.label = label || id;
      this.position = {
        x: position?.x ?? 0.5,
        y: position?.y ?? 0.75,
      };
      this.minAngle = minAngle;
      this.maxAngle = maxAngle;
      this.angle = Math.min(Math.max(angle, this.minAngle), this.maxAngle);
      this.selected = false;
    }
  }

  /**
   * Computes pixel-space geometry for a heliostat at a given canvas CSS size.
   * Shared by both Renderer and InputHandler hit-testing.
   */
  function getHeliostatLayout(heliostat, width, height) {
    const x = (heliostat.position?.x ?? 0.5) * width;
    const y = (heliostat.position?.y ?? 0.75) * height;
    const scale = Math.max(0.7, Math.min(1.35, Math.min(width / 960, height / 600)));

    const plinthW = 54 * scale;
    const plinthH = 12 * scale;
    const obeliskBaseW = 34 * scale;
    const obeliskTopW = 20 * scale;
    const obeliskH = 68 * scale;
    const cradleH = 16 * scale;

    const obeliskBottomY = y - plinthH;
    const obeliskTopY = obeliskBottomY - obeliskH;
    const pivotY = obeliskTopY - cradleH * 0.75;
    const mirrorLen = 58 * scale;
    const mirrorThick = 11 * scale;

    return {
      x,
      y,
      scale,
      plinthW,
      plinthH,
      obeliskBaseW,
      obeliskTopW,
      obeliskH,
      cradleH,
      obeliskBottomY,
      obeliskTopY,
      pivotY,
      mirrorLen,
      mirrorThick,
      hitRadius: Math.max(36 * scale, mirrorLen * 0.68),
    };
  }

  /**
   * Heliostat structures and mirror mount registry.
   * Manages independent selection, bounded rotation, and keyboard/pointer updates.
   */
  class HeliostatSystem {
    constructor() {
      this.initialized = false;
      this.heliostats = [];
      this.selectedId = null;
      this.config = {};
    }

    init(config = {}) {
      this.config = config;
      const definitions = Array.isArray(config.heliostats) && config.heliostats.length > 0
        ? config.heliostats
        : DEFAULT_HELIOSTATS;

      this.heliostats = definitions.map((def) => new Heliostat(def));
      this.select(this.heliostats[0]?.id || null);
      this.initialized = true;
    }

    getAll() {
      return this.heliostats;
    }

    getById(id) {
      return this.heliostats.find((item) => item.id === id) || null;
    }

    getSelected() {
      return this.getById(this.selectedId);
    }

    select(id) {
      const target = this.getById(id);
      if (!target) {
        this.selectedId = null;
        this.heliostats.forEach((h) => {
          h.selected = false;
        });
        return null;
      }

      this.selectedId = target.id;
      this.heliostats.forEach((h) => {
        h.selected = h.id === target.id;
      });
      return target;
    }

    selectByIndex(index) {
      const target = this.heliostats[index];
      return target ? this.select(target.id) : null;
    }

    selectNext() {
      if (this.heliostats.length === 0) return null;
      const currentIdx = this.heliostats.findIndex((h) => h.id === this.selectedId);
      const nextIdx = (currentIdx + 1) % this.heliostats.length;
      return this.select(this.heliostats[nextIdx].id);
    }

    clampAngle(angle, heliostat) {
      const min = heliostat?.minAngle ?? DEFAULT_MIN_ANGLE;
      const max = heliostat?.maxAngle ?? DEFAULT_MAX_ANGLE;
      return Math.min(Math.max(angle, min), max);
    }

    setAngle(id, angle) {
      const target = this.getById(id);
      if (!target) return false;
      target.angle = this.clampAngle(angle, target);
      return true;
    }

    rotateBy(id, deltaAngle) {
      const target = this.getById(id);
      if (!target) return false;
      target.angle = this.clampAngle(target.angle + deltaAngle, target);
      return true;
    }

    hitTest(px, py, width, height) {
      if (width <= 0 || height <= 0) return null;

      // Check frontmost (higher y) mounts first
      const sorted = [...this.heliostats].sort(
        (a, b) => (b.position?.y ?? 0) - (a.position?.y ?? 0)
      );

      for (let i = 0; i < sorted.length; i += 1) {
        const heliostat = sorted[i];
        const layout = getHeliostatLayout(heliostat, width, height);

        const distToMirror = Math.hypot(px - layout.x, py - layout.pivotY);
        const withinBodyX = Math.abs(px - layout.x) <= layout.plinthW * 0.72;
        const withinBodyY =
          py >= layout.pivotY - layout.mirrorLen * 0.55 &&
          py <= layout.y + 12 * layout.scale;

        if (distToMirror <= layout.hitRadius || (withinBodyX && withinBodyY)) {
          return heliostat;
        }
      }

      return null;
    }

    formatAngleDegrees(heliostat) {
      if (!heliostat) return '--';
      const deg = Math.round(heliostat.angle * RAD_TO_DEG);
      return deg > 0 ? `+${deg}°` : `${deg}°`;
    }

    update(dt, input) {
      if (!input || dt <= 0) return;

      const selected = this.getSelected();
      if (!selected) return;

      const axis = input.getRotationAxis();
      if (axis !== 0) {
        this.rotateBy(selected.id, axis * KEYBOARD_ROTATION_SPEED * dt);
      }
    }
  }

  ns.HeliostatConfig = Object.freeze({
    MIN_ANGLE: DEFAULT_MIN_ANGLE,
    MAX_ANGLE: DEFAULT_MAX_ANGLE,
    KEYBOARD_ROTATION_SPEED,
  });
  ns.getHeliostatLayout = getHeliostatLayout;
  ns.Heliostat = Heliostat;
  ns.HeliostatSystem = HeliostatSystem;
})(window);
