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
    'GameState',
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

    if (!ready) {
      if (statusEl) statusEl.textContent = 'Initialization failed';
      console.error('[Glyph Heliostat] Initialization failed');
      return;
    }

    game.startLoop();
    console.info(`[Glyph Heliostat] Level 1 ready in state "${game.state}"`);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window);
