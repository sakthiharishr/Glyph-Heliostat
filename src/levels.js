(function (global) {
  'use strict';

  const ns = (global.GlyphHeliostat = global.GlyphHeliostat || {});

  const DEG_TO_RAD = Math.PI / 180;

  /**
   * Level configurations for Glyph Heliostat.
   */
  const LEVEL_LIST = [
    {
      id: 'level-1',
      number: 1,
      name: 'Dawn Sanctuary',
      objective:
        'Rotate mirrors H1 and H2 to keep both moving solar collectors illuminated through the simulated day.',
      wind: {
        enabled: false,
        speed: 0,
        direction: 0,
        label: 'Calm',
      },
      daylight: {
        dayDuration: 60,
        targetCoverage: 0.5,
        passThreshold: 0.75,
        minCollectorRatio: 0.6,
        startupGraceSeconds: 6,
        consecutiveMissTolerance: 22,
      },
      heliostats: {
        heliostats: [
          {
            id: 'heliostat-1',
            label: 'H1',
            position: { x: 0.27, y: 0.75 },
            angle: 20 * DEG_TO_RAD,
          },
          {
            id: 'heliostat-2',
            label: 'H2',
            position: { x: 0.73, y: 0.75 },
            angle: -20 * DEG_TO_RAD,
          },
        ],
      },
      collectors: {
        collectors: [
          {
            id: 'collector-1',
            label: 'C1',
            position: { x: 0.34, y: 0.42 },
            motion: { amplitudeX: 0.095, amplitudeY: 0.014, speed: 0.45, phase: 0 },
          },
          {
            id: 'collector-2',
            label: 'C2',
            position: { x: 0.66, y: 0.4 },
            motion: { amplitudeX: 0.095, amplitudeY: 0.014, speed: 0.38, phase: Math.PI * 0.75 },
          },
        ],
      },
    },
  ];

  const Levels = {
    list: LEVEL_LIST,

    getByIndex(index) {
      return this.list[index] || null;
    },

    getById(id) {
      return this.list.find((lvl) => lvl.id === id) || null;
    },
  };

  ns.Levels = Levels;
})(window);
