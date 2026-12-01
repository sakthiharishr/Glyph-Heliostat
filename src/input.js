(function (global) {
  'use strict';

  const ns = (global.GlyphHeliostat = global.GlyphHeliostat || {});

  const DRAG_RADIANS_PER_PIXEL = 0.011;
  const BEAM_DRAG_RADIANS_PER_PIXEL = 0.005;

  /**
   * Input handling subsystem.
   * Manages keyboard rotation/selection/balance keys and mouse/pointer click-and-drag controls.
   */
  class InputHandler {
    constructor(canvas) {
      this.canvas = canvas;
      this.initialized = false;
      this.callbacks = {};
      this.keysDown = new Set();

      this.dragState = {
        active: false,
        type: null,
        heliostatId: null,
        pointerId: null,
        startX: 0,
        startAngle: 0,
      };
      this.hoverState = {
        heliostatId: null,
        beam: false,
      };

      this._onKeyDown = this.handleKeyDown.bind(this);
      this._onKeyUp = this.handleKeyUp.bind(this);
      this._onBlur = this.handleBlur.bind(this);
      this._onPointerDown = this.handlePointerDown.bind(this);
      this._onPointerMove = this.handlePointerMove.bind(this);
      this._onPointerUp = this.handlePointerUp.bind(this);
    }

    init(callbacks = {}) {
      if (!this.canvas) {
        this.initialized = false;
        return;
      }

      if (this.initialized) {
        this.destroy();
      }

      this.callbacks = callbacks;
      this.keysDown.clear();
      this.resetDrag();

      global.addEventListener('keydown', this._onKeyDown);
      global.addEventListener('keyup', this._onKeyUp);
      global.addEventListener('blur', this._onBlur);

      this.canvas.addEventListener('pointerdown', this._onPointerDown);
      global.addEventListener('pointermove', this._onPointerMove);
      global.addEventListener('pointerup', this._onPointerUp);
      global.addEventListener('pointercancel', this._onPointerUp);

      this.initialized = true;
    }

    setCallbacks(callbacks = {}) {
      this.callbacks = callbacks;
    }

    getCanvasPoint(event) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      };
    }

    isRotateLeftKey(event) {
      const key = (event.key || '').toLowerCase();
      return key === 'a' || event.key === 'ArrowLeft' || event.code === 'KeyA';
    }

    isRotateRightKey(event) {
      const key = (event.key || '').toLowerCase();
      return key === 'd' || event.key === 'ArrowRight' || event.code === 'KeyD';
    }

    handleKeyDown(event) {
      const tagName = event.target?.tagName;
      if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
        return;
      }

      if (this.isRotateLeftKey(event)) {
        if (event.key === 'ArrowLeft') event.preventDefault?.();
        this.keysDown.add('left');
        return;
      }

      if (this.isRotateRightKey(event)) {
        if (event.key === 'ArrowRight') event.preventDefault?.();
        this.keysDown.add('right');
        return;
      }

      if (event.key === '1' || event.key === '2' || event.key === '3') {
        if (event.repeat) return;
        this.callbacks.onSelectIndex?.(Number(event.key) - 1);
        return;
      }

      if (event.key === 'Tab') {
        event.preventDefault?.();
        if (event.repeat) return;
        this.callbacks.onSelectNext?.();
        return;
      }

      const lowerKey = (event.key || '').toLowerCase();
      if (lowerKey === 'q' || event.code === 'KeyQ') {
        this.keysDown.add('beamLeft');
        return;
      }

      if (lowerKey === 'e' || event.code === 'KeyE') {
        this.keysDown.add('beamRight');
        return;
      }

      if (lowerKey === 'p' || event.key === 'Escape') {
        if (event.repeat) return;
        this.callbacks.onTogglePause?.();
        return;
      }

      if (lowerKey === 'r') {
        if (event.repeat) return;
        this.callbacks.onRestart?.();
        return;
      }

      if ((event.key === ' ' || event.key === 'Enter') && tagName !== 'BUTTON') {
        event.preventDefault?.();
        if (event.repeat) return;
        this.callbacks.onStartOrContinue?.();
      }
    }

    handleKeyUp(event) {
      if (this.isRotateLeftKey(event)) {
        this.keysDown.delete('left');
      }
      if (this.isRotateRightKey(event)) {
        this.keysDown.delete('right');
      }
      const lowerKey = (event.key || '').toLowerCase();
      if (lowerKey === 'q' || event.code === 'KeyQ') {
        this.keysDown.delete('beamLeft');
      }
      if (lowerKey === 'e' || event.code === 'KeyE') {
        this.keysDown.delete('beamRight');
      }
    }

    handleBlur() {
      this.clearActiveInputs();
    }

    getRotationAxis() {
      const left = this.keysDown.has('left') ? 1 : 0;
      const right = this.keysDown.has('right') ? 1 : 0;
      return right - left;
    }

    getBeamTiltAxis() {
      const left = this.keysDown.has('beamLeft') ? 1 : 0;
      const right = this.keysDown.has('beamRight') ? 1 : 0;
      return right - left;
    }

    canInteract() {
      return typeof this.callbacks.isInteractive === 'function'
        ? Boolean(this.callbacks.isInteractive())
        : true;
    }

    updateHover(point) {
      if (!this.canInteract()) {
        this.hoverState.heliostatId = null;
        this.hoverState.beam = false;
        this.setCursor('default');
        return;
      }

      const hoveredMirror = this.callbacks.hitTest?.(point.x, point.y) || null;
      const hoveredBeam = !hoveredMirror && Boolean(this.callbacks.beamHitTest?.(point.x, point.y));
      this.hoverState.heliostatId = hoveredMirror ? hoveredMirror.id : null;
      this.hoverState.beam = hoveredBeam;
      this.setCursor(hoveredMirror || hoveredBeam ? 'grab' : 'default');
    }

    getInteractionState() {
      return {
        hoveredHeliostatId: this.hoverState.heliostatId,
        hoveredBeam: this.hoverState.beam,
        draggingType: this.dragState.active ? this.dragState.type : null,
        draggingHeliostatId:
          this.dragState.active && this.dragState.type === 'heliostat'
            ? this.dragState.heliostatId
            : null,
        rotatingWithKeys: this.getRotationAxis() !== 0,
        tiltingBeamWithKeys: this.getBeamTiltAxis() !== 0,
      };
    }

    handlePointerDown(event) {
      if (event.button !== undefined && event.button !== 0) return;
      if (!this.canInteract()) return;

      const point = this.getCanvasPoint(event);
      const hit = this.callbacks.hitTest?.(point.x, point.y);

      if (hit) {
        this.callbacks.onSelect?.(hit.id);

        this.dragState.active = true;
        this.dragState.type = 'heliostat';
        this.dragState.heliostatId = hit.id;
        this.dragState.pointerId = event.pointerId ?? null;
        this.dragState.startX = point.x;
        this.dragState.startAngle = hit.angle;
      } else if (this.callbacks.beamHitTest?.(point.x, point.y)) {
        this.dragState.active = true;
        this.dragState.type = 'beam';
        this.dragState.heliostatId = null;
        this.dragState.pointerId = event.pointerId ?? null;
        this.dragState.startX = point.x;
        this.dragState.startAngle = this.callbacks.getBeamTilt?.() ?? 0;
      } else {
        return;
      }

      if (typeof this.canvas.setPointerCapture === 'function' && event.pointerId !== undefined) {
        try {
          this.canvas.setPointerCapture(event.pointerId);
        } catch (_err) {
          // Ignore synthetic events without active pointer ids.
        }
      }

      this.setCursor('grabbing');
    }

    handlePointerMove(event) {
      const point = this.getCanvasPoint(event);

      if (this.dragState.active) {
        if (!this.canInteract()) {
          this.resetDrag();
          this.setCursor('default');
          return;
        }
        if (
          this.dragState.pointerId !== null &&
          event.pointerId !== undefined &&
          event.pointerId !== this.dragState.pointerId
        ) {
          return;
        }

        const deltaX = point.x - this.dragState.startX;
        if (this.dragState.type === 'beam') {
          const nextTilt = this.dragState.startAngle + deltaX * BEAM_DRAG_RADIANS_PER_PIXEL;
          this.callbacks.onBeamTiltTo?.(nextTilt);
        } else {
          const nextAngle = this.dragState.startAngle + deltaX * DRAG_RADIANS_PER_PIXEL;
          this.callbacks.onRotateTo?.(this.dragState.heliostatId, nextAngle);
        }
        return;
      }

      this.updateHover(point);
    }

    handlePointerUp(event) {
      if (!this.dragState.active) return;
      if (
        this.dragState.pointerId !== null &&
        event.pointerId !== undefined &&
        event.pointerId !== this.dragState.pointerId
      ) {
        return;
      }

      if (
        typeof this.canvas.releasePointerCapture === 'function' &&
        event.pointerId !== undefined
      ) {
        try {
          this.canvas.releasePointerCapture(event.pointerId);
        } catch (_err) {
          // Ignore if pointer capture is not active.
        }
      }

      this.resetDrag();
      const point = this.getCanvasPoint(event);
      this.updateHover(point);
    }

    setCursor(cursor) {
      if (this.canvas?.style) {
        this.canvas.style.cursor = cursor;
      }
    }

    resetDrag() {
      this.dragState.active = false;
      this.dragState.type = null;
      this.dragState.heliostatId = null;
      this.dragState.pointerId = null;
      this.dragState.startX = 0;
      this.dragState.startAngle = 0;
    }

    clearActiveInputs() {
      this.keysDown.clear();
      this.resetDrag();
      this.hoverState.heliostatId = null;
      this.hoverState.beam = false;
      this.setCursor('default');
    }

    destroy() {
      if (this.initialized) {
        global.removeEventListener('keydown', this._onKeyDown);
        global.removeEventListener('keyup', this._onKeyUp);
        global.removeEventListener('blur', this._onBlur);

        this.canvas?.removeEventListener('pointerdown', this._onPointerDown);
        global.removeEventListener('pointermove', this._onPointerMove);
        global.removeEventListener('pointerup', this._onPointerUp);
        global.removeEventListener('pointercancel', this._onPointerUp);
      }

      this.clearActiveInputs();
      this.callbacks = {};
      this.initialized = false;
    }
  }

  ns.DRAG_RADIANS_PER_PIXEL = DRAG_RADIANS_PER_PIXEL;
  ns.InputHandler = InputHandler;
})(window);
