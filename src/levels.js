(function (global) {
  'use strict';

  const ns = (global.GlyphHeliostat = global.GlyphHeliostat || {});

  /**
   * Level configurations placeholder.
   * Level definitions will be populated during gameplay implementation.
   */
  const Levels = {
    list: [],

    getByIndex(index) {
      return this.list[index] || null;
    },
  };

  ns.Levels = Levels;
})(window);
