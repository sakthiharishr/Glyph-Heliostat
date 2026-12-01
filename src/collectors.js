(function (global) {
  'use strict';

  const ns = (global.GlyphHeliostat = global.GlyphHeliostat || {});

  const DEFAULT_COLLECTORS = [
    {
      id: 'collector-1',
      label: 'C1',
      position: { x: 0.34, y: 0.42 },
      motion: { amplitudeX: 0.11, amplitudeY: 0.018, speed: 0.65, phase: 0 },
    },
    {
      id: 'collector-2',
      label: 'C2',
      position: { x: 0.66, y: 0.4 },
      motion: { amplitudeX: 0.11, amplitudeY: 0.018, speed: 0.52, phase: Math.PI * 0.75 },
    },
  ];

  /**
   * Represents an individual moving solar collector target.
   */
  class Collector {
    constructor({ id, label, position, motion = {}, targetDuration = 33 }) {
      this.id = id;
      this.label = label || id;
      this.basePosition = {
        x: position?.x ?? 0.5,
        y: position?.y ?? 0.42,
      };
      this.position = {
        x: this.basePosition.x,
        y: this.basePosition.y,
      };
      this.motion = {
        amplitudeX: motion.amplitudeX ?? 0,
        amplitudeY: motion.amplitudeY ?? 0,
        speed: motion.speed ?? 0,
        phase: motion.phase ?? 0,
      };
      this.illuminated = false;
      this.illuminationIntensity = 0;
      this.hitBy = [];
      this.illuminatedTime = 0;
      this.targetDuration = targetDuration;
      this.illuminationProgress = 0;
    }

    updatePosition(dt) {
      if (dt > 0 && this.motion.speed !== 0) {
        this.motion.phase += this.motion.speed * dt;
      }

      const p = this.motion.phase;
      this.position.x = this.basePosition.x + Math.sin(p) * this.motion.amplitudeX;
      this.position.y = this.basePosition.y + Math.sin(p * 2) * this.motion.amplitudeY;
    }

    recordIllumination(dt) {
      if (this.illuminated && dt > 0) {
        this.illuminatedTime += dt;
      }
      const denom = Math.max(0.001, this.targetDuration);
      this.illuminationProgress = Math.min(1, this.illuminatedTime / denom);
    }

    clearIllumination() {
      this.illuminated = false;
      this.illuminationIntensity = 0;
      this.hitBy = [];
    }
  }

  /**
   * Computes pixel-space geometry for a collector at a given canvas CSS size.
   * Shared by both Renderer and ray-circle intersection detection.
   */
  function getCollectorLayout(collector, width, height) {
    const x = (collector.position?.x ?? 0.5) * width;
    const y = (collector.position?.y ?? 0.42) * height;
    const baseX = (collector.basePosition?.x ?? 0.5) * width;
    const baseY = (collector.basePosition?.y ?? 0.42) * height;
    const scale = Math.max(0.7, Math.min(1.35, Math.min(width / 960, height / 600)));

    const radius = 24 * scale;
    const trackHalfW = (collector.motion?.amplitudeX ?? 0) * width;

    return {
      x,
      y,
      baseX,
      baseY,
      scale,
      radius,
      coreRadius: 13 * scale,
      trackHalfW,
    };
  }

  /**
   * Tests intersection between a finite ray segment (origin + t * dir, 0 <= t <= maxDist)
   * and a circle centered at (cx, cy) with radius R.
   * Returns { hit, distance, point } or null if no intersection.
   */
  function intersectRayWithCircle(origin, dir, maxDist, cx, cy, radius) {
    if (!origin || !dir || radius <= 0) return null;

    const mx = cx - origin.x;
    const my = cy - origin.y;
    const proj = mx * dir.x + my * dir.y;
    const mSq = mx * mx + my * my;
    const rSq = radius * radius;

    // Circle center is behind origin and origin itself is outside the circle
    if (proj < 0 && mSq > rSq) {
      return null;
    }

    const perpSq = mSq - proj * proj;
    if (perpSq > rSq) {
      return null;
    }

    const halfChord = Math.sqrt(Math.max(0, rSq - perpSq));
    let t = proj - halfChord;
    if (t < 0) {
      t = proj + halfChord;
    }

    if (t < 0 || t > maxDist) {
      return null;
    }

    return {
      hit: true,
      distance: t,
      point: {
        x: origin.x + dir.x * t,
        y: origin.y + dir.y * t,
      },
    };
  }

  /**
   * Collectors subsystem.
   * Moves solar collectors and evaluates ray intersections against reflected sunlight rays.
   */
  class CollectorSystem {
    constructor() {
      this.initialized = false;
      this.collectors = [];
      this.config = {};
    }

    init(config = {}) {
      this.config = config;
      const definitions = Array.isArray(config.collectors) && config.collectors.length > 0
        ? config.collectors
        : DEFAULT_COLLECTORS;

      const defaultTarget = config.targetDuration;
      this.collectors = definitions.map((def) => {
        const merged =
          defaultTarget !== undefined && def.targetDuration === undefined
            ? { ...def, targetDuration: defaultTarget }
            : def;
        const collector = new Collector(merged);
        collector.updatePosition(0);
        return collector;
      });
      this.initialized = true;
    }

    setTargetDuration(duration) {
      const safeDuration = Math.max(0.001, duration);
      for (let i = 0; i < this.collectors.length; i += 1) {
        this.collectors[i].targetDuration = safeDuration;
        this.collectors[i].recordIllumination(0);
      }
    }

    accumulateIllumination(dt) {
      if (!this.initialized) return;
      for (let i = 0; i < this.collectors.length; i += 1) {
        this.collectors[i].recordIllumination(dt);
      }
    }

    getOverallProgress() {
      if (this.collectors.length === 0) return 0;
      let total = 0;
      for (let i = 0; i < this.collectors.length; i += 1) {
        total += this.collectors[i].illuminationProgress;
      }
      return Math.min(1, Math.max(0, total / this.collectors.length));
    }

    getMinProgress() {
      if (this.collectors.length === 0) return 0;
      let min = 1;
      for (let i = 0; i < this.collectors.length; i += 1) {
        min = Math.min(min, this.collectors[i].illuminationProgress);
      }
      return Math.min(1, Math.max(0, min));
    }

    getAll() {
      return this.collectors;
    }

    getById(id) {
      return this.collectors.find((c) => c.id === id) || null;
    }

    getIlluminatedCount() {
      return this.collectors.reduce((count, c) => count + (c.illuminated ? 1 : 0), 0);
    }

    update(dt) {
      if (!this.initialized) return;
      for (let i = 0; i < this.collectors.length; i += 1) {
        this.collectors[i].updatePosition(dt);
      }
    }

    /**
     * Evaluates all reflected rays against all collectors.
     * Immediately updates each collector's illuminated state and clips hitting rays
     * at the nearest intersected collector.
     */
    evaluateIllumination(rays, width, height) {
      for (let i = 0; i < this.collectors.length; i += 1) {
        this.collectors[i].clearIllumination();
      }

      if (!Array.isArray(rays) || width <= 0 || height <= 0) {
        return;
      }

      const layouts = this.collectors.map((collector) =>
        getCollectorLayout(collector, width, height)
      );

      for (let r = 0; r < rays.length; r += 1) {
        const ray = rays[r];
        ray.hitCollectorId = null;
        if (!ray || !ray.hit || !ray.reflectedDir || !ray.endPoint) continue;

        let nearest = null;
        const maxDist = ray.endPoint.distance;

        for (let c = 0; c < this.collectors.length; c += 1) {
          const layout = layouts[c];
          const hit = intersectRayWithCircle(
            ray.origin,
            ray.reflectedDir,
            maxDist,
            layout.x,
            layout.y,
            layout.radius
          );

          if (hit && (!nearest || hit.distance < nearest.hit.distance)) {
            nearest = { collector: this.collectors[c], hit };
          }
        }

        if (nearest) {
          const intensity = Math.max(0.25, Math.min(1, 0.25 + 0.75 * ray.cosIncidence));
          nearest.collector.illuminated = true;
          nearest.collector.illuminationIntensity = Math.max(
            nearest.collector.illuminationIntensity,
            intensity
          );
          nearest.collector.hitBy.push({
            heliostatId: ray.heliostatId,
            hitPoint: nearest.hit.point,
            distance: nearest.hit.distance,
            intensity,
          });

          // Terminate the reflected ray cleanly at the collector surface
          ray.hitCollectorId = nearest.collector.id;
          ray.endPoint = {
            x: nearest.hit.point.x,
            y: nearest.hit.point.y,
            distance: nearest.hit.distance,
          };
        }
      }
    }
  }

  ns.getCollectorLayout = getCollectorLayout;
  ns.intersectRayWithCircle = intersectRayWithCircle;
  ns.Collector = Collector;
  ns.CollectorSystem = CollectorSystem;
})(window);
