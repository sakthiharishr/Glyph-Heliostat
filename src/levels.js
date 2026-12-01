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
      environment: {
        variant: 'dawn_court',
      },
      wind: {
        enabled: false,
        speed: 0,
        direction: 0,
        label: 'Calm',
      },
      crystals: {
        enabled: false,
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
    {
      id: 'level-2',
      number: 2,
      name: 'Shattered Obelisk Court',
      objective:
        'Direct the three-mirror heliostat network across the upper court while guarding the fragile crystal on its tilting beam.',
      environment: {
        variant: 'advanced_court',
      },
      wind: {
        enabled: true,
        maxSpeedKnots: 24,
        mirrorDriftRate: 0.065,
        beamTorqueScale: 0.34,
        calmRange: [4.5, 7.5],
        gustRange: [4.0, 6.5],
        initialDelay: 2.5,
      },
      crystals: {
        enabled: true,
        beam: {
          position: { x: 0.5, y: 0.85 },
          tiltAngle: -0.06,
          maxTilt: 0.38,
        },
        crystal: {
          id: 'fragile-crystal-1',
          label: 'Fragile Crystal',
          integrity: 1,
          offset: 0,
          fragile: true,
        },
      },
      daylight: {
        dayDuration: 70,
        targetCoverage: 0.52,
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
            position: { x: 0.22, y: 0.74 },
            angle: 28 * DEG_TO_RAD,
          },
          {
            id: 'heliostat-2',
            label: 'H2',
            position: { x: 0.5, y: 0.61 },
            angle: 0,
          },
          {
            id: 'heliostat-3',
            label: 'H3',
            position: { x: 0.78, y: 0.74 },
            angle: -28 * DEG_TO_RAD,
          },
        ],
      },
      collectors: {
        collectors: [
          {
            id: 'collector-1',
            label: 'C1',
            position: { x: 0.26, y: 0.4 },
            motion: { amplitudeX: 0.08, amplitudeY: 0.015, speed: 0.55, phase: 0.2 },
          },
          {
            id: 'collector-2',
            label: 'C2',
            position: { x: 0.5, y: 0.33 },
            motion: { amplitudeX: 0.11, amplitudeY: 0.016, speed: 0.48, phase: Math.PI * 0.5 },
          },
          {
            id: 'collector-3',
            label: 'C3',
            position: { x: 0.74, y: 0.4 },
            motion: { amplitudeX: 0.08, amplitudeY: 0.015, speed: 0.52, phase: Math.PI * 1.1 },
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
