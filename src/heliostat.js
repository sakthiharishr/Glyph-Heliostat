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
   * Normalizes a 2D vector, returning null if degenerate.
   */
  function normalizeVector(vx, vy) {
    const len = Math.hypot(vx, vy);
    if (len <= 1e-8) return null;
    return { x: vx / len, y: vy / len };
  }

  /**
   * Returns the unit normal vector pointing out of the reflective mirror face.
   * At angle 0, the mirror lies horizontally and its face points upward (0, -1).
   */
  function getMirrorNormal(angle) {
    return {
      x: Math.sin(angle),
      y: -Math.cos(angle),
    };
  }

  /**
   * Returns the unit tangent vector along the mirror surface from left to right.
   */
  function getMirrorTangent(angle) {
    return {
      x: Math.cos(angle),
      y: Math.sin(angle),
    };
  }

  /**
   * Computes reflection using R = I - 2 * dot(I, N) * N.
   * Returns hit:false if the incoming ray hits the opaque back face of the mirror.
   */
  function computeReflection(incomingDir, normal) {
    const inc = normalizeVector(incomingDir.x, incomingDir.y);
    const nrm = normalizeVector(normal.x, normal.y);
    if (!inc || !nrm) {
      return {
        hit: false,
        incidentDir: null,
        normal: nrm,
        reflectedDir: null,
        cosIncidence: 0,
      };
    }

    const dot = inc.x * nrm.x + inc.y * nrm.y;
    // Ray must approach from the front hemisphere (dot(I, N) < 0)
    if (dot >= -1e-4) {
      return {
        hit: false,
        incidentDir: inc,
        normal: nrm,
        reflectedDir: null,
        cosIncidence: 0,
      };
    }

    const rx = inc.x - 2 * dot * nrm.x;
    const ry = inc.y - 2 * dot * nrm.y;
    const reflectedDir = normalizeVector(rx, ry);

    return {
      hit: Boolean(reflectedDir),
      incidentDir: inc,
      normal: nrm,
      reflectedDir,
      cosIncidence: -dot,
    };
  }

  /**
   * Intersects a ray (origin + t * dir, t > 0) with the viewport rectangle [0, width] x [0, height].
   */
  function intersectRayWithBounds(origin, dir, width, height) {
    let minT = Infinity;

    if (Math.abs(dir.x) > 1e-7) {
      const tx0 = (0 - origin.x) / dir.x;
      const tx1 = (width - origin.x) / dir.x;
      if (tx0 > 1e-4 && tx0 < minT) minT = tx0;
      if (tx1 > 1e-4 && tx1 < minT) minT = tx1;
    }

    if (Math.abs(dir.y) > 1e-7) {
      const ty0 = (0 - origin.y) / dir.y;
      const ty1 = (height - origin.y) / dir.y;
      if (ty0 > 1e-4 && ty0 < minT) minT = ty0;
      if (ty1 > 1e-4 && ty1 < minT) minT = ty1;
    }

    if (!Number.isFinite(minT)) {
      const fallbackDist = Math.hypot(width, height) || 1000;
      return {
        x: origin.x + dir.x * fallbackDist,
        y: origin.y + dir.y * fallbackDist,
        distance: fallbackDist,
      };
    }

    return {
      x: origin.x + dir.x * minT,
      y: origin.y + dir.y * minT,
      distance: minT,
    };
  }

  /**
   * Computes incoming sunlight and reflected ray geometry for a single heliostat.
   */
  function computeHeliostatRay(heliostat, sunPos, width, height) {
    const layout = getHeliostatLayout(heliostat, width, height);
    const normal = getMirrorNormal(heliostat.angle || 0);

    // Strike point sits right on the front reflective face of the mirror
    const surfaceOffset = layout.mirrorThick * 0.45;
    const origin = {
      x: layout.x + normal.x * surfaceOffset,
      y: layout.pivotY + normal.y * surfaceOffset,
    };

    const incomingRaw = {
      x: origin.x - sunPos.x,
      y: origin.y - sunPos.y,
    };

    const reflection = computeReflection(incomingRaw, normal);
    const endPoint = reflection.hit
      ? intersectRayWithBounds(origin, reflection.reflectedDir, width, height)
      : null;

    return {
      heliostatId: heliostat.id,
      label: heliostat.label,
      sunPos: { x: sunPos.x, y: sunPos.y },
      origin,
      normal,
      incidentDir: reflection.incidentDir,
      reflectedDir: reflection.reflectedDir,
      endPoint,
      hit: reflection.hit,
      cosIncidence: reflection.cosIncidence,
    };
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
   * Heliostat structures, reflection physics, and mirror mount registry.
   */
  class HeliostatSystem {
    constructor() {
      this.initialized = false;
      this.heliostats = [];
      this.rays = [];
      this.selectedId = null;
      this.config = {};
    }

    init(config = {}) {
      this.config = config;
      const definitions = Array.isArray(config.heliostats) && config.heliostats.length > 0
        ? config.heliostats
        : DEFAULT_HELIOSTATS;

      this.heliostats = definitions.map((def) => new Heliostat(def));
      this.rays = [];
      this.select(this.heliostats[0]?.id || null);
      this.initialized = true;
    }

    getAll() {
      return this.heliostats;
    }

    getRays() {
      return this.rays;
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

    computeReflections(sunPos, width, height) {
      if (!sunPos || width <= 0 || height <= 0) {
        this.rays = [];
        return this.rays;
      }

      this.rays = this.heliostats.map((heliostat) =>
        computeHeliostatRay(heliostat, sunPos, width, height)
      );
      return this.rays;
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

    update(dt, input, wind = null) {
      if (dt <= 0) return;

      const selected = this.getSelected();
      if (input && selected) {
        const axis = input.getRotationAxis();
        if (axis !== 0) {
          this.rotateBy(selected.id, axis * KEYBOARD_ROTATION_SPEED * dt);
        }
      }

      const driftRate = wind?.enabled ? wind.getMirrorPerturbationRate() : 0;
      if (Math.abs(driftRate) > 1e-6) {
        for (let i = 0; i < this.heliostats.length; i += 1) {
          const factor = 0.85 + (i % 3) * 0.15;
          this.rotateBy(this.heliostats[i].id, driftRate * factor * dt);
        }
      }
    }
  }

  ns.HeliostatConfig = Object.freeze({
    MIN_ANGLE: DEFAULT_MIN_ANGLE,
    MAX_ANGLE: DEFAULT_MAX_ANGLE,
    KEYBOARD_ROTATION_SPEED,
  });
  ns.getMirrorNormal = getMirrorNormal;
  ns.getMirrorTangent = getMirrorTangent;
  ns.computeReflection = computeReflection;
  ns.intersectRayWithBounds = intersectRayWithBounds;
  ns.computeHeliostatRay = computeHeliostatRay;
  ns.getHeliostatLayout = getHeliostatLayout;
  ns.Heliostat = Heliostat;
  ns.HeliostatSystem = HeliostatSystem;
})(window);
