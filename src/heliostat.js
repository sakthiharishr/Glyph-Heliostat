(function (global) {
  'use strict';

  const ns = (global.GlyphHeliostat = global.GlyphHeliostat || {});

  const DEFAULT_HELIOSTATS = [
    {
      id: 'heliostat-1',
      label: 'H1',
      position: { x: 0.27, y: 0.75 },
      angle: 0.45,
    },
    {
      id: 'heliostat-2',
      label: 'H2',
      position: { x: 0.73, y: 0.75 },
      angle: -0.55,
    },
  ];

  /**
   * Represents an individual obelisk-mounted heliostat mirror.
   */
  class Heliostat {
    constructor({ id, label, position, angle = 0 }) {
      this.id = id;
      this.label = label || id;
      this.position = {
        x: position?.x ?? 0.5,
        y: position?.y ?? 0.75,
      };
      this.angle = angle;
      this.selected = false;
    }
  }

  /**
   * Heliostat structures and mirror mount registry.
   * Manages independent heliostat positions, identifiers, and rotation angles.
   */
  class HeliostatSystem {
    constructor() {
      this.initialized = false;
      this.heliostats = [];
      this.config = {};
    }

    init(config = {}) {
      this.config = config;
      const definitions = Array.isArray(config.heliostats) && config.heliostats.length > 0
        ? config.heliostats
        : DEFAULT_HELIOSTATS;

      this.heliostats = definitions.map((def) => new Heliostat(def));
      this.initialized = true;
    }

    getAll() {
      return this.heliostats;
    }

    getById(id) {
      return this.heliostats.find((item) => item.id === id) || null;
    }

    setAngle(id, angle) {
      const target = this.getById(id);
      if (!target) return false;
      target.angle = angle;
      return true;
    }

    rotateBy(id, deltaAngle) {
      const target = this.getById(id);
      if (!target) return false;
      target.angle += deltaAngle;
      return true;
    }

    update(_dt) {
      // Heliostat beam reflection and control mechanics to be implemented later.
    }
  }

  ns.Heliostat = Heliostat;
  ns.HeliostatSystem = HeliostatSystem;
})(window);
