(function (global) {
  'use strict';

  const REQUIRED_MODULES = [
    'Levels',
    'WindSystem',
    'HeliostatSystem',
    'CollectorSystem',
    'CrystalSystem',
    'InputHandler',
    'Renderer',
    'Game',
  ];

  function bootstrap() {
    const ns = global.GlyphHeliostat || {};
    const statusEl = document.getElementById('status-readout');
    const canvas = document.getElementById('game-canvas');

    const missing = REQUIRED_MODULES.filter((name) => !ns[name]);
    if (missing.length > 0 || !canvas) {
      const message = `Startup error: missing ${missing.join(', ') || 'canvas'}`;
      if (statusEl) statusEl.textContent = message;
      console.error(message);
      return;
    }

    const game = new ns.Game(canvas);
    const ready = game.init();
    ns.instance = game;

    const statusText = ready
      ? `All ${REQUIRED_MODULES.length} modules connected`
      : 'Initialization failed';

    if (statusEl) statusEl.textContent = statusText;
    console.info(`[Glyph Heliostat] ${statusText}`);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window);
