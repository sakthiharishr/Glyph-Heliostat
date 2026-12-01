(function (global) {
  'use strict';

  const ns = (global.GlyphHeliostat = global.GlyphHeliostat || {});

  /**
   * HTML5 Canvas renderer.
   * Renders the ancient desert sandstone monolith court using pure Canvas 2D primitives.
   */
  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas ? canvas.getContext('2d') : null;
      this.initialized = Boolean(this.ctx);
      this.width = 0;
      this.height = 0;
      this.dpr = 1;
      this._staticCache = null;
      this._pillarsCache = null;
      this._sortedHeliostats = [];
    }

    resize() {
      if (!this.canvas || !this.ctx) {
        return { width: 0, height: 0, dpr: 1 };
      }

      const container = this.canvas.parentElement;
      const rect = container
        ? container.getBoundingClientRect()
        : this.canvas.getBoundingClientRect();

      const width = Math.max(1, Math.floor(rect.width));
      const height = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(global.devicePixelRatio || 1, 2);

      const backingWidth = Math.round(width * dpr);
      const backingHeight = Math.round(height * dpr);

      if (
        this.canvas.width !== backingWidth ||
        this.canvas.height !== backingHeight
      ) {
        this.canvas.width = backingWidth;
        this.canvas.height = backingHeight;
      }

      this.width = width;
      this.height = height;
      this.dpr = dpr;

      return { width, height, dpr };
    }

    clear() {
      if (!this.ctx) return;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.ctx.clearRect(0, 0, this.width, this.height);
    }

    getSceneMetrics(sunPos) {
      const { width, height } = this;
      const horizonY = height * 0.44;
      const sunX = sunPos?.x ?? width * 0.74;
      const sunY = sunPos?.y ?? height * 0.17;
      return { width, height, horizonY, sunX, sunY };
    }

    lerpChannel(a, b, t) {
      return Math.round(a + (b - a) * t);
    }

    lerpRgb(c1, c2, t) {
      const clamped = Math.min(1, Math.max(0, t));
      const r = this.lerpChannel(c1[0], c2[0], clamped);
      const g = this.lerpChannel(c1[1], c2[1], clamped);
      const b = this.lerpChannel(c1[2], c2[2], clamped);
      return `rgb(${r}, ${g}, ${b})`;
    }

    drawDesertSky(metrics, dayProgress = 0.5) {
      const { ctx } = this;
      const { width, height, horizonY } = metrics;

      // Blend smoothly: Dawn (0.0) -> Midday (0.5) -> Dusk (1.0)
      const isAfternoon = dayProgress > 0.5;
      const blendT = isAfternoon ? (dayProgress - 0.5) * 2 : dayProgress * 2;

      const dawnZenith = [53, 83, 122];
      const noonZenith = [42, 74, 118];
      const duskZenith = [38, 36, 71];

      const dawnHorizon = [224, 162, 102];
      const noonHorizon = [243, 209, 141];
      const duskHorizon = [212, 118, 66];

      const zenithColor = isAfternoon
        ? this.lerpRgb(noonZenith, duskZenith, blendT)
        : this.lerpRgb(dawnZenith, noonZenith, blendT);
      const horizonColor = isAfternoon
        ? this.lerpRgb(noonHorizon, duskHorizon, blendT)
        : this.lerpRgb(dawnHorizon, noonHorizon, blendT);

      const sky = ctx.createLinearGradient(0, 0, 0, horizonY + height * 0.08);
      sky.addColorStop(0, zenithColor);
      sky.addColorStop(0.42, isAfternoon ? '#6a6578' : '#5e6b7c');
      sky.addColorStop(0.74, '#c2834c');
      sky.addColorStop(0.92, '#e7b16a');
      sky.addColorStop(1, horizonColor);

      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, horizonY + height * 0.12);
    }

    drawSun(metrics, elapsedTime) {
      const { ctx } = this;
      const { width, height, sunX, sunY } = metrics;
      const sunRadius = Math.max(20, Math.min(width, height) * 0.055);
      const pulse = 1 + Math.sin(elapsedTime * 0.9) * 0.03;

      ctx.save();

      // Wide atmospheric solar bloom
      const outerGlow = ctx.createRadialGradient(
        sunX,
        sunY,
        sunRadius * 0.3,
        sunX,
        sunY,
        Math.max(width, height) * 0.48
      );
      outerGlow.addColorStop(0, 'rgba(255, 240, 186, 0.55)');
      outerGlow.addColorStop(0.18, 'rgba(249, 198, 102, 0.28)');
      outerGlow.addColorStop(0.5, 'rgba(232, 146, 68, 0.1)');
      outerGlow.addColorStop(1, 'rgba(232, 146, 68, 0)');
      ctx.fillStyle = outerGlow;
      ctx.fillRect(0, 0, width, height);

      // Subtle radiating solar beams
      ctx.save();
      ctx.translate(sunX, sunY);
      ctx.rotate(elapsedTime * 0.03);
      const rayCount = 12;
      for (let i = 0; i < rayCount; i += 1) {
        const angle = (i * Math.PI * 2) / rayCount;
        const rayLen = sunRadius * (i % 2 === 0 ? 4.2 : 2.9) * pulse;
        const rayGrad = ctx.createLinearGradient(0, 0, Math.cos(angle) * rayLen, Math.sin(angle) * rayLen);
        rayGrad.addColorStop(0, 'rgba(255, 236, 175, 0.22)');
        rayGrad.addColorStop(1, 'rgba(255, 236, 175, 0)');
        ctx.strokeStyle = rayGrad;
        ctx.lineWidth = i % 2 === 0 ? 3 : 1.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * sunRadius * 1.1, Math.sin(angle) * sunRadius * 1.1);
        ctx.lineTo(Math.cos(angle) * rayLen, Math.sin(angle) * rayLen);
        ctx.stroke();
      }
      ctx.restore();

      // Crisp solar disc with soft additive bloom halo (avoids expensive shadowBlur filter)
      const bloomGrad = ctx.createRadialGradient(sunX, sunY, sunRadius * 0.75, sunX, sunY, sunRadius * 1.65);
      bloomGrad.addColorStop(0, 'rgba(255, 214, 110, 0.55)');
      bloomGrad.addColorStop(1, 'rgba(255, 214, 110, 0)');
      ctx.fillStyle = bloomGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunRadius * 1.65, 0, Math.PI * 2);
      ctx.fill();

      const discGrad = ctx.createRadialGradient(
        sunX - sunRadius * 0.2,
        sunY - sunRadius * 0.2,
        sunRadius * 0.1,
        sunX,
        sunY,
        sunRadius
      );
      discGrad.addColorStop(0, '#fffdf0');
      discGrad.addColorStop(0.65, '#ffe596');
      discGrad.addColorStop(1, '#f5b642');

      ctx.fillStyle = discGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, sunRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawDistantLandscape(metrics, isAdvanced = false) {
      const { ctx } = this;
      const { width, height, horizonY } = metrics;

      ctx.save();

      // Far sandstone mesas and eroded buttes
      const mesaGrad = ctx.createLinearGradient(0, horizonY - height * 0.14, 0, horizonY + 12);
      mesaGrad.addColorStop(0, isAdvanced ? '#8d5b42' : '#a67353');
      mesaGrad.addColorStop(1, '#cf9964');
      ctx.fillStyle = mesaGrad;

      ctx.beginPath();
      ctx.moveTo(0, horizonY + 8);
      ctx.lineTo(0, horizonY - height * 0.05);
      ctx.lineTo(width * 0.08, horizonY - height * 0.09);
      ctx.lineTo(width * 0.18, horizonY - height * 0.09);
      ctx.lineTo(width * 0.23, horizonY - height * 0.03);
      ctx.lineTo(width * 0.34, horizonY - height * 0.04);
      ctx.lineTo(width * 0.4, horizonY - height * 0.11);
      ctx.lineTo(width * 0.49, horizonY - height * 0.11);
      ctx.lineTo(width * 0.54, horizonY - height * 0.03);
      ctx.lineTo(width * 0.67, horizonY - height * 0.02);
      ctx.lineTo(width * 0.72, horizonY - height * 0.075);
      ctx.lineTo(width * 0.81, horizonY - height * 0.075);
      ctx.lineTo(width * 0.87, horizonY - height * 0.03);
      ctx.lineTo(width, horizonY - height * 0.06);
      ctx.lineTo(width, horizonY + 8);
      ctx.closePath();
      ctx.fill();

      // Level 2 distant twin desert spires on the horizon
      if (isAdvanced) {
        ctx.fillStyle = 'rgba(138, 86, 54, 0.78)';
        const spires = [
          { x: width * 0.15, w: width * 0.018, h: height * 0.13 },
          { x: width * 0.85, w: width * 0.018, h: height * 0.13 },
        ];
        for (let i = 0; i < spires.length; i += 1) {
          const sp = spires[i];
          ctx.beginPath();
          ctx.moveTo(sp.x - sp.w, horizonY + 4);
          ctx.lineTo(sp.x - sp.w * 0.45, horizonY - sp.h);
          ctx.lineTo(sp.x, horizonY - sp.h * 1.12);
          ctx.lineTo(sp.x + sp.w * 0.45, horizonY - sp.h);
          ctx.lineTo(sp.x + sp.w, horizonY + 4);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Midground rolling sand dunes (warm sunlit crest + subtle shadow flank)
      const backDuneGrad = ctx.createLinearGradient(0, horizonY - 12, 0, horizonY + height * 0.1);
      backDuneGrad.addColorStop(0, '#d89b5b');
      backDuneGrad.addColorStop(1, '#b67841');
      ctx.fillStyle = backDuneGrad;
      ctx.beginPath();
      ctx.moveTo(0, horizonY + 4);
      ctx.quadraticCurveTo(width * 0.18, horizonY - height * 0.035, width * 0.38, horizonY + height * 0.015);
      ctx.quadraticCurveTo(width * 0.58, horizonY + height * 0.05, width * 0.78, horizonY - height * 0.02);
      ctx.quadraticCurveTo(width * 0.9, horizonY - height * 0.04, width, horizonY + 6);
      ctx.lineTo(width, horizonY + height * 0.12);
      ctx.lineTo(0, horizonY + height * 0.12);
      ctx.closePath();
      ctx.fill();

      const frontDuneGrad = ctx.createLinearGradient(0, horizonY, 0, horizonY + height * 0.14);
      frontDuneGrad.addColorStop(0, '#e1a866');
      frontDuneGrad.addColorStop(1, '#bf7f43');
      ctx.fillStyle = frontDuneGrad;
      ctx.beginPath();
      ctx.moveTo(0, horizonY + height * 0.025);
      ctx.quadraticCurveTo(width * 0.25, horizonY + height * 0.07, width * 0.52, horizonY + height * 0.02);
      ctx.quadraticCurveTo(width * 0.78, horizonY - height * 0.02, width, horizonY + height * 0.035);
      ctx.lineTo(width, horizonY + height * 0.16);
      ctx.lineTo(0, horizonY + height * 0.16);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    drawSandyGround(metrics) {
      const { ctx } = this;
      const { width, height, horizonY } = metrics;
      const groundTop = horizonY + height * 0.04;

      ctx.save();
      const sandGrad = ctx.createLinearGradient(0, groundTop, 0, height);
      sandGrad.addColorStop(0, '#d69959');
      sandGrad.addColorStop(0.45, '#c48345');
      sandGrad.addColorStop(1, '#9d5f2f');
      ctx.fillStyle = sandGrad;
      ctx.fillRect(0, groundTop, width, height - groundTop);

      // Subtle wind-swept sand ripple lines
      ctx.strokeStyle = 'rgba(255, 224, 168, 0.14)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 6; i += 1) {
        const y = groundTop + (height - groundTop) * (0.12 + i * 0.15);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.bezierCurveTo(
          width * 0.3,
          y - 6,
          width * 0.7,
          y + 8,
          width,
          y - 3
        );
        ctx.stroke();
      }
      ctx.restore();
    }

    getCourtBounds(metrics) {
      const { width, height, horizonY } = metrics;
      const courtTopY = horizonY + height * 0.075;
      const courtBottomY = height * 0.94;
      const topHalfW = width * 0.31;
      const bottomHalfW = width * 0.45;
      const cx = width * 0.5;

      return {
        courtTopY,
        courtBottomY,
        topHalfW,
        bottomHalfW,
        cx,
        tlX: cx - topHalfW,
        trX: cx + topHalfW,
        blX: cx - bottomHalfW,
        brX: cx + bottomHalfW,
      };
    }

    drawSandstoneCourtBase(metrics, court) {
      const { ctx } = this;
      const { width, height } = metrics;
      const { courtTopY, courtBottomY, tlX, trX, blX, brX, cx } = court;

      ctx.save();

      // Soft ambient court shadow on surrounding sand
      ctx.fillStyle = 'rgba(56, 28, 10, 0.32)';
      ctx.beginPath();
      ctx.moveTo(tlX - 8, courtTopY + 6);
      ctx.lineTo(trX + 8, courtTopY + 6);
      ctx.lineTo(brX + 14, courtBottomY + 12);
      ctx.lineTo(blX - 14, courtBottomY + 12);
      ctx.closePath();
      ctx.fill();

      // Main sandstone court slab surface
      const courtGrad = ctx.createLinearGradient(cx + width * 0.15, courtTopY, cx - width * 0.15, courtBottomY);
      courtGrad.addColorStop(0, '#e3b06f');
      courtGrad.addColorStop(0.5, '#cf9454');
      courtGrad.addColorStop(1, '#ae703a');

      ctx.fillStyle = courtGrad;
      ctx.beginPath();
      ctx.moveTo(tlX, courtTopY);
      ctx.lineTo(trX, courtTopY);
      ctx.lineTo(brX, courtBottomY);
      ctx.lineTo(blX, courtBottomY);
      ctx.closePath();
      ctx.fill();

      // Beveled front & side stone thickness
      const rimDepth = Math.max(10, height * 0.022);
      ctx.fillStyle = '#7e4c26';
      ctx.beginPath();
      ctx.moveTo(blX, courtBottomY);
      ctx.lineTo(brX, courtBottomY);
      ctx.lineTo(brX - 4, courtBottomY + rimDepth);
      ctx.lineTo(blX + 4, courtBottomY + rimDepth);
      ctx.closePath();
      ctx.fill();

      // Clip interior for clean perspective stone paving seams
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(tlX, courtTopY);
      ctx.lineTo(trX, courtTopY);
      ctx.lineTo(brX, courtBottomY);
      ctx.lineTo(blX, courtBottomY);
      ctx.closePath();
      ctx.clip();

      ctx.strokeStyle = 'rgba(92, 50, 20, 0.35)';
      ctx.lineWidth = 1.2;

      const cols = 8;
      for (let i = 1; i < cols; i += 1) {
        const t = i / cols;
        const topX = tlX + (trX - tlX) * t;
        const botX = blX + (brX - blX) * t;
        ctx.beginPath();
        ctx.moveTo(topX, courtTopY);
        ctx.lineTo(botX, courtBottomY);
        ctx.stroke();
      }

      const rows = 5;
      for (let r = 1; r < rows; r += 1) {
        const t = Math.pow(r / rows, 1.15);
        const y = courtTopY + (courtBottomY - courtTopY) * t;
        const rowLeft = tlX + (blX - tlX) * t;
        const rowRight = trX + (brX - trX) * t;

        ctx.beginPath();
        ctx.moveTo(rowLeft, y);
        ctx.lineTo(rowRight, y);
        ctx.stroke();

        // Subtle sunlit top bevel on tile seams
        ctx.strokeStyle = 'rgba(255, 229, 176, 0.16)';
        ctx.beginPath();
        ctx.moveTo(rowLeft, y + 1.5);
        ctx.lineTo(rowRight, y + 1.5);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(92, 50, 20, 0.35)';
      }
      ctx.restore();

      // Crisp sunlit outer rim highlight
      ctx.strokeStyle = 'rgba(255, 224, 160, 0.48)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(tlX, courtTopY);
      ctx.lineTo(trX, courtTopY);
      ctx.lineTo(brX, courtBottomY);
      ctx.lineTo(blX, courtBottomY);
      ctx.closePath();
      ctx.stroke();

      ctx.restore();
    }

    drawSandstoneCourtDetails(metrics, court, elapsedTime) {
      const { ctx } = this;
      const { courtTopY, courtBottomY, bottomHalfW, tlX, trX, blX, brX, cx } = court;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(tlX, courtTopY);
      ctx.lineTo(trX, courtTopY);
      ctx.lineTo(brX, courtBottomY);
      ctx.lineTo(blX, courtBottomY);
      ctx.closePath();
      ctx.clip();

      // Ancient central carved sun-glyph medallion in perspective
      this.drawCourtGlyphMedallion(cx, (courtTopY + courtBottomY) * 0.51, bottomHalfW * 0.34, elapsedTime);

      // Level 2 advanced stepped inner dais & heliostat network conduit channels
      if (metrics.isAdvanced) {
        this.drawAdvancedNetworkCourt(metrics, court, elapsedTime);
      }
      ctx.restore();
    }

    drawStaticSceneLayer(metrics, isAdvanced) {
      const court = this.getCourtBounds(metrics);
      const { width, height } = metrics;
      const dpr = this.dpr || 1;
      const cacheKey = `${width}|${height}|${dpr}|${isAdvanced ? 1 : 0}`;
      const canUseOffscreen = typeof global.document?.createElement === 'function' && width > 0 && height > 0;

      if (!canUseOffscreen) {
        this.drawDistantLandscape(metrics, isAdvanced);
        this.drawSandyGround(metrics);
        this.drawSandstoneCourtBase(metrics, court);
        return court;
      }

      if (!this._staticCache || this._staticCache.key !== cacheKey) {
        const offCanvas = global.document.createElement('canvas');
        offCanvas.width = Math.max(1, Math.round(width * dpr));
        offCanvas.height = Math.max(1, Math.round(height * dpr));
        const offCtx = offCanvas.getContext ? offCanvas.getContext('2d') : null;

        if (!offCtx) {
          this.drawDistantLandscape(metrics, isAdvanced);
          this.drawSandyGround(metrics);
          this.drawSandstoneCourtBase(metrics, court);
          return court;
        }

        offCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const mainCtx = this.ctx;
        this.ctx = offCtx;
        try {
          this.drawDistantLandscape(metrics, isAdvanced);
          this.drawSandyGround(metrics);
          this.drawSandstoneCourtBase(metrics, court);
        } finally {
          this.ctx = mainCtx;
        }

        this._staticCache = {
          key: cacheKey,
          canvas: offCanvas,
        };
      }

      this.ctx.drawImage(this._staticCache.canvas, 0, 0, width, height);
      return court;
    }

    drawSandstoneCourt(metrics, elapsedTime) {
      const court = this.getCourtBounds(metrics);
      this.drawSandstoneCourtBase(metrics, court);
      this.drawSandstoneCourtDetails(metrics, court, elapsedTime);
      return court;
    }

    drawAdvancedNetworkCourt(metrics, court, elapsedTime) {
      const { ctx } = this;
      const { width, height } = metrics;
      const { courtTopY, courtBottomY, cx } = court;
      const midY = (courtTopY + courtBottomY) * 0.52;

      // Raised inner hexagonal/trapezoid sanctuary dais
      const daisTopY = courtTopY + (courtBottomY - courtTopY) * 0.14;
      const daisBotY = courtBottomY - (courtBottomY - courtTopY) * 0.12;
      const daisTopW = width * 0.22;
      const daisBotW = width * 0.34;

      ctx.save();
      ctx.strokeStyle = 'rgba(245, 198, 108, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - daisTopW, daisTopY);
      ctx.lineTo(cx + daisTopW, daisTopY);
      ctx.lineTo(cx + daisBotW, daisBotY);
      ctx.lineTo(cx - daisBotW, daisBotY);
      ctx.closePath();
      ctx.stroke();

      // Engraved bronze/cyan heliostat network conduits linking H1, H2, H3 to the central altar
      const pulse = 0.28 + Math.sin(elapsedTime * 2.1) * 0.08;
      ctx.strokeStyle = `rgba(127, 224, 245, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      // H1 (0.22, 0.74) -> H2 (0.50, 0.61) -> H3 (0.78, 0.74)
      ctx.moveTo(width * 0.22, height * 0.74);
      ctx.lineTo(width * 0.5, height * 0.61);
      ctx.lineTo(width * 0.78, height * 0.74);
      // H1 & H3 -> Crystal Altar (0.50, 0.85)
      ctx.moveTo(width * 0.22, height * 0.74);
      ctx.lineTo(width * 0.5, height * 0.85);
      ctx.lineTo(width * 0.78, height * 0.74);
      // Center vertical conduit H2 -> Crystal Altar
      ctx.moveTo(width * 0.5, height * 0.61);
      ctx.lineTo(width * 0.5, height * 0.85);
      ctx.stroke();

      // Small network node sockets at conduit junctions
      ctx.fillStyle = 'rgba(255, 224, 148, 0.4)';
      ctx.beginPath();
      ctx.arc(cx, midY, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawCourtGlyphMedallion(cx, cy, radiusX, elapsedTime) {
      const { ctx } = this;
      const radiusY = radiusX * 0.42;
      const glowPulse = 0.22 + Math.sin(elapsedTime * 1.4) * 0.06;

      ctx.save();
      ctx.translate(cx, cy);

      // Recessed sandstone ring
      ctx.fillStyle = 'rgba(116, 68, 30, 0.32)';
      ctx.beginPath();
      ctx.ellipse(0, 0, radiusX, radiusY, 0, 0, Math.PI * 2);
      ctx.fill();

      // Concentric carved channels with soft solar-glyph glow
      ctx.strokeStyle = 'rgba(74, 39, 16, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, radiusX, radiusY, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 206, 98, ${glowPulse + 0.18})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, radiusX * 0.78, radiusY * 0.78, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(0, 0, radiusX * 0.42, radiusY * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Radial glyph spokes (8 cardinal/ordinal rays)
      for (let i = 0; i < 8; i += 1) {
        const angle = (i * Math.PI) / 4;
        const innerR = 0.42;
        const outerR = i % 2 === 0 ? 0.96 : 0.78;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * radiusX * innerR, Math.sin(angle) * radiusY * innerR);
        ctx.lineTo(Math.cos(angle) * radiusX * outerR, Math.sin(angle) * radiusY * outerR);
        ctx.stroke();
      }

      ctx.restore();
    }

    drawSandstonePillars(metrics, court, elapsedTime, isAdvanced = false) {
      const { width, height, sunX, sunY } = metrics;
      const { courtTopY, courtBottomY, tlX, trX, blX, brX } = court;
      const cacheKey = `${width}|${height}|${courtTopY}|${isAdvanced ? 1 : 0}`;
      let pillars = this._pillarsCache?.key === cacheKey ? this._pillarsCache.pillars : null;

      if (!pillars) {
        // Four framing monoliths: two rear court obelisks, two foreground sandstone pillars
        pillars = [
          {
            x: tlX + width * 0.025,
            y: courtTopY + (courtBottomY - courtTopY) * 0.06,
            baseW: Math.max(18, width * 0.028),
            height: height * 0.21,
            scale: 0.85,
          },
          {
            x: trX - width * 0.025,
            y: courtTopY + (courtBottomY - courtTopY) * 0.06,
            baseW: Math.max(18, width * 0.028),
            height: height * 0.21,
            scale: 0.85,
          },
          {
            x: blX + width * 0.045,
            y: courtBottomY - (courtBottomY - courtTopY) * 0.16,
            baseW: Math.max(26, width * 0.04),
            height: height * 0.33,
            scale: 1,
          },
          {
            x: brX - width * 0.045,
            y: courtBottomY - (courtBottomY - courtTopY) * 0.16,
            baseW: Math.max(26, width * 0.04),
            height: height * 0.33,
            scale: 1,
          },
        ];

        if (isAdvanced) {
          pillars.push(
            {
              x: tlX - width * 0.04,
              y: courtTopY + (courtBottomY - courtTopY) * 0.38,
              baseW: Math.max(22, width * 0.034),
              height: height * 0.27,
              scale: 0.92,
            },
            {
              x: trX + width * 0.04,
              y: courtTopY + (courtBottomY - courtTopY) * 0.38,
              baseW: Math.max(22, width * 0.034),
              height: height * 0.27,
              scale: 0.92,
            }
          );
          pillars.sort((a, b) => a.y - b.y);
        }

        this._pillarsCache = { key: cacheKey, pillars };
      }

      for (let i = 0; i < pillars.length; i += 1) {
        this.drawSinglePillar(pillars[i], sunX, sunY, elapsedTime, i);
      }
    }

    drawSinglePillar(pillar, sunX, sunY, elapsedTime, index) {
      const { ctx } = this;
      const { x, y, baseW, height: pHeight } = pillar;
      const topW = baseW * 0.72;
      const halfBase = baseW / 2;
      const halfTop = topW / 2;
      const sideOffset = baseW * 0.24;
      const topY = y - pHeight;

      ctx.save();

      // Directional cast shadow away from the sun
      const dx = x - sunX;
      const dy = y - sunY;
      const len = Math.hypot(dx, dy) || 1;
      const shadowLen = pHeight * 0.78;
      const sx = x + (dx / len) * shadowLen;
      const sy = y + Math.max(12, (dy / len) * shadowLen * 0.32);

      const shadowGrad = ctx.createLinearGradient(x, y, sx, sy);
      shadowGrad.addColorStop(0, 'rgba(54, 26, 10, 0.42)');
      shadowGrad.addColorStop(1, 'rgba(54, 26, 10, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.moveTo(x - halfBase, y);
      ctx.lineTo(x + halfBase, y);
      ctx.lineTo(sx + halfTop * 0.6, sy);
      ctx.lineTo(sx - halfTop * 0.6, sy);
      ctx.closePath();
      ctx.fill();

      // Stepped stone plinth base
      const plinthH = Math.max(8, pHeight * 0.08);
      ctx.fillStyle = '#9a6033';
      ctx.fillRect(x - halfBase * 1.25, y - plinthH, baseW * 1.25, plinthH);
      ctx.strokeStyle = 'rgba(255, 220, 155, 0.3)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - halfBase * 1.25, y - plinthH, baseW * 1.25, plinthH);

      // Left shaded face (facing away from sun on upper-right)
      const leftFaceGrad = ctx.createLinearGradient(x - halfBase, topY, x, y);
      leftFaceGrad.addColorStop(0, '#965c32');
      leftFaceGrad.addColorStop(1, '#6f4020');
      ctx.fillStyle = leftFaceGrad;
      ctx.beginPath();
      ctx.moveTo(x - halfBase, y - plinthH);
      ctx.lineTo(x, y - plinthH);
      ctx.lineTo(x, topY);
      ctx.lineTo(x - halfTop, topY + 6);
      ctx.closePath();
      ctx.fill();

      // Right sunlit face (catching warm desert sunlight)
      const rightFaceGrad = ctx.createLinearGradient(x, topY, x + halfBase + sideOffset, y);
      rightFaceGrad.addColorStop(0, '#f0be7a');
      rightFaceGrad.addColorStop(0.6, '#d99a56');
      rightFaceGrad.addColorStop(1, '#b5743c');
      ctx.fillStyle = rightFaceGrad;
      ctx.beginPath();
      ctx.moveTo(x, y - plinthH);
      ctx.lineTo(x + halfBase + sideOffset * 0.4, y - plinthH);
      ctx.lineTo(x + halfTop + sideOffset * 0.25, topY + 6);
      ctx.lineTo(x, topY);
      ctx.closePath();
      ctx.fill();

      // Obelisk capstone peak
      ctx.fillStyle = '#f5cb86';
      ctx.beginPath();
      ctx.moveTo(x - halfTop, topY + 6);
      ctx.lineTo(x, topY - pHeight * 0.09);
      ctx.lineTo(x + halfTop + sideOffset * 0.25, topY + 6);
      ctx.lineTo(x, topY);
      ctx.closePath();
      ctx.fill();

      // Weathered sandstone horizontal strata bands
      ctx.strokeStyle = 'rgba(72, 38, 16, 0.26)';
      ctx.lineWidth = 1;
      for (let b = 1; b <= 3; b += 1) {
        const bandY = topY + pHeight * (b * 0.22);
        const lerpW = halfTop + (halfBase - halfTop) * (b * 0.22);
        ctx.beginPath();
        ctx.moveTo(x - lerpW, bandY + 2);
        ctx.lineTo(x, bandY);
        ctx.lineTo(x + lerpW + sideOffset * 0.3, bandY + 2);
        ctx.stroke();
      }

      // Carved ancient glyph ornament on sunlit pillar shaft
      const glyphY = topY + pHeight * 0.38;
      const glyphSize = baseW * 0.22;
      const shimmer = 0.38 + Math.sin(elapsedTime * 1.6 + index * 1.2) * 0.14;

      ctx.strokeStyle = 'rgba(84, 42, 16, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x + glyphSize * 0.85, glyphY - glyphSize * 1.2);
      ctx.lineTo(x + glyphSize * 1.45, glyphY);
      ctx.lineTo(x + glyphSize * 0.85, glyphY + glyphSize * 1.2);
      ctx.lineTo(x + glyphSize * 0.25, glyphY);
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 218, 118, ${shimmer})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(x + glyphSize * 0.85, glyphY, glyphSize * 0.28, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x + glyphSize * 0.85, glyphY + glyphSize * 1.5);
      ctx.lineTo(x + glyphSize * 0.85, glyphY + glyphSize * 2.9);
      ctx.stroke();

      ctx.restore();
    }

    drawRoundedRect(x, y, w, h, r) {
      const { ctx } = this;
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(x, y, w, h, r);
        return;
      }
      const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + w - radius, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
      ctx.lineTo(x + w, y + h - radius);
      ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
      ctx.lineTo(x + radius, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.closePath();
    }

    drawHeliostats(metrics, heliostats, elapsedTime, interaction = {}) {
      if (!Array.isArray(heliostats) || heliostats.length === 0) return;

      const sorted = this._sortedHeliostats;
      sorted.length = heliostats.length;
      for (let i = 0; i < heliostats.length; i += 1) {
        sorted[i] = heliostats[i];
      }
      if (sorted.length > 1) {
        sorted.sort((a, b) => (a.position?.y ?? 0) - (b.position?.y ?? 0));
      }

      for (let i = 0; i < sorted.length; i += 1) {
        this.drawSingleHeliostat(metrics, sorted[i], elapsedTime, interaction);
      }
    }

    drawSingleHeliostat(metrics, heliostat, elapsedTime, interaction = {}) {
      const { ctx } = this;
      const { width, height, sunX, sunY } = metrics;
      const layout = ns.getHeliostatLayout(heliostat, width, height);
      const {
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
      } = layout;
      const isSelected = Boolean(heliostat.selected);
      const isHovered = interaction.hoveredHeliostatId === heliostat.id;
      const isAdjusting =
        interaction.draggingHeliostatId === heliostat.id ||
        (isSelected && Boolean(interaction.rotatingWithKeys));

      ctx.save();

      // Grounded directional shadow cast away from the sun
      const dx = x - sunX;
      const dy = y - sunY;
      const len = Math.hypot(dx, dy) || 1;
      const shadowLen = (obeliskH + 34 * scale) * 0.85;
      const sx = x + (dx / len) * shadowLen;
      const sy = y + Math.max(10, (dy / len) * shadowLen * 0.34);

      const shadowGrad = ctx.createLinearGradient(x, y, sx, sy);
      shadowGrad.addColorStop(0, 'rgba(54, 26, 10, 0.44)');
      shadowGrad.addColorStop(1, 'rgba(54, 26, 10, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.moveTo(x - plinthW * 0.45, y + 2);
      ctx.lineTo(x + plinthW * 0.45, y + 2);
      ctx.lineTo(sx + obeliskTopW * 0.7, sy);
      ctx.lineTo(sx - obeliskTopW * 0.7, sy);
      ctx.closePath();
      ctx.fill();

      // Hover ring on unselected mount
      if (!isSelected && isHovered) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 224, 150, 0.55)';
        ctx.lineWidth = 1.6 * scale;
        ctx.beginPath();
        ctx.ellipse(x, y + 2 * scale, plinthW * 0.72, plinthH * 1.05, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Selection aura ring on the sandstone court beneath the selected mount
      if (isSelected) {
        const pulse = (isAdjusting ? 0.88 : 0.65) + Math.sin(elapsedTime * (isAdjusting ? 6 : 3.2)) * 0.16;
        ctx.save();
        ctx.strokeStyle = isAdjusting
          ? `rgba(127, 224, 245, ${pulse * 0.28})`
          : `rgba(255, 206, 84, ${pulse * 0.25})`;
        ctx.lineWidth = (isAdjusting ? 6.5 : 5) * scale;
        ctx.beginPath();
        ctx.ellipse(x, y + 2 * scale, plinthW * 0.78, plinthH * 1.15, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = isAdjusting
          ? `rgba(142, 240, 255, ${pulse})`
          : `rgba(255, 218, 108, ${pulse})`;
        ctx.lineWidth = (isAdjusting ? 2.8 : 2.2) * scale;
        ctx.beginPath();
        ctx.ellipse(x, y + 2 * scale, plinthW * 0.78, plinthH * 1.15, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(127, 224, 245, ${pulse * 0.65})`;
        ctx.lineWidth = 1.2 * scale;
        ctx.setLineDash([5 * scale, 4 * scale]);
        ctx.beginPath();
        ctx.ellipse(x, y + 2 * scale, plinthW * 0.94, plinthH * 1.4, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Stepped stone & dark-bronze mount plinth
      ctx.fillStyle = isSelected ? '#6d4327' : '#5c3822';
      ctx.fillRect(x - plinthW / 2, y - plinthH, plinthW, plinthH);
      ctx.strokeStyle = isSelected ? '#ffe08a' : 'rgba(245, 198, 112, 0.42)';
      ctx.lineWidth = isSelected ? 1.8 : 1.2;
      ctx.strokeRect(x - plinthW / 2, y - plinthH, plinthW, plinthH);

      // Obelisk-style support shaft (left shaded + right sunlit facets)
      const halfBase = obeliskBaseW / 2;
      const halfTop = obeliskTopW / 2;

      const leftShaftGrad = ctx.createLinearGradient(x - halfBase, obeliskTopY, x, obeliskBottomY);
      leftShaftGrad.addColorStop(0, '#86532e');
      leftShaftGrad.addColorStop(1, '#5e361c');
      ctx.fillStyle = leftShaftGrad;
      ctx.beginPath();
      ctx.moveTo(x - halfBase, obeliskBottomY);
      ctx.lineTo(x, obeliskBottomY);
      ctx.lineTo(x, obeliskTopY);
      ctx.lineTo(x - halfTop, obeliskTopY);
      ctx.closePath();
      ctx.fill();

      const rightShaftGrad = ctx.createLinearGradient(x, obeliskTopY, x + halfBase, obeliskBottomY);
      rightShaftGrad.addColorStop(0, '#dfaa66');
      rightShaftGrad.addColorStop(1, '#a96b38');
      ctx.fillStyle = rightShaftGrad;
      ctx.beginPath();
      ctx.moveTo(x, obeliskBottomY);
      ctx.lineTo(x + halfBase, obeliskBottomY);
      ctx.lineTo(x + halfTop, obeliskTopY);
      ctx.lineTo(x, obeliskTopY);
      ctx.closePath();
      ctx.fill();

      // Engraved collar & bronze gimbal cradle distinguishing mounts from plain pillars
      const collarW = obeliskTopW * 1.35;
      const collarH = 7 * scale;
      ctx.fillStyle = '#332826';
      ctx.fillRect(x - collarW / 2, obeliskTopY - collarH * 0.5, collarW, collarH);
      ctx.strokeStyle = isSelected ? '#ffe28f' : '#d9a44a';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x - collarW / 2, obeliskTopY - collarH * 0.5, collarW, collarH);

      // U-shaped dark-bronze gimbal yoke supporting the mirror axle
      ctx.strokeStyle = '#3c2e2a';
      ctx.lineWidth = 4 * scale;
      ctx.beginPath();
      ctx.moveTo(x - collarW * 0.42, obeliskTopY - collarH * 0.3);
      ctx.lineTo(x - collarW * 0.42, pivotY);
      ctx.moveTo(x + collarW * 0.42, obeliskTopY - collarH * 0.3);
      ctx.lineTo(x + collarW * 0.42, pivotY);
      ctx.stroke();

      ctx.strokeStyle = isSelected ? '#ffe79e' : '#f0be63';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x - collarW * 0.42, obeliskTopY - collarH * 0.3);
      ctx.lineTo(x - collarW * 0.42, pivotY);
      ctx.moveTo(x + collarW * 0.42, obeliskTopY - collarH * 0.3);
      ctx.lineTo(x + collarW * 0.42, pivotY);
      ctx.stroke();

      // Subtle glowing glyph emblem on the obelisk pedestal
      const glyphPulse = (isSelected ? 0.85 : 0.55) + Math.sin(elapsedTime * 2 + x * 0.01) * 0.15;
      ctx.strokeStyle = `rgba(127, 224, 245, ${glyphPulse})`;
      ctx.lineWidth = isSelected ? 1.8 : 1.3;
      const gY = obeliskTopY + obeliskH * 0.52;
      ctx.beginPath();
      ctx.moveTo(x, gY - 8 * scale);
      ctx.lineTo(x + 6 * scale, gY);
      ctx.lineTo(x, gY + 8 * scale);
      ctx.lineTo(x - 6 * scale, gY);
      ctx.closePath();
      ctx.stroke();

      // Identifier badge on the pedestal base
      ctx.fillStyle = isSelected ? '#ffe89e' : '#e6cfb0';
      ctx.font = `700 ${Math.max(10, Math.round(11 * scale))}px ui-monospace, SFMono-Regular, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(heliostat.label || heliostat.id, x, y - plinthH * 0.5);

      // Rotation range arc around the selected mirror pivot
      if (isSelected) {
        const arcRadius = mirrorLen * 0.68;
        const minA = (heliostat.minAngle ?? -Math.PI * 0.44) - Math.PI / 2;
        const maxA = (heliostat.maxAngle ?? Math.PI * 0.44) - Math.PI / 2;
        const curA = (heliostat.angle || 0) - Math.PI / 2;

        ctx.save();
        ctx.strokeStyle = isAdjusting
          ? 'rgba(142, 240, 255, 0.68)'
          : 'rgba(255, 226, 148, 0.38)';
        ctx.lineWidth = (isAdjusting ? 2.1 : 1.4) * scale;
        ctx.beginPath();
        ctx.arc(x, pivotY, arcRadius, minA, maxA);
        ctx.stroke();

        // End-stop limit ticks
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(minA) * (arcRadius - 4 * scale), pivotY + Math.sin(minA) * (arcRadius - 4 * scale));
        ctx.lineTo(x + Math.cos(minA) * (arcRadius + 4 * scale), pivotY + Math.sin(minA) * (arcRadius + 4 * scale));
        ctx.moveTo(x + Math.cos(maxA) * (arcRadius - 4 * scale), pivotY + Math.sin(maxA) * (arcRadius - 4 * scale));
        ctx.lineTo(x + Math.cos(maxA) * (arcRadius + 4 * scale), pivotY + Math.sin(maxA) * (arcRadius + 4 * scale));
        ctx.stroke();

        // Current angle marker dot on the protractor arc
        ctx.fillStyle = '#8ef0ff';
        ctx.beginPath();
        ctx.arc(
          x + Math.cos(curA) * arcRadius,
          pivotY + Math.sin(curA) * arcRadius,
          3 * scale,
          0,
          Math.PI * 2
        );
        ctx.fill();
        ctx.restore();
      }

      // Rotating mirror assembly centered at (x, pivotY)
      ctx.save();
      ctx.translate(x, pivotY);
      ctx.rotate(heliostat.angle || 0);

      const halfLen = mirrorLen / 2;
      const halfThick = mirrorThick / 2;

      // Dark bronze backing plate (indicates non-reflective rear side)
      ctx.fillStyle = '#332623';
      ctx.beginPath();
      this.drawRoundedRect(-halfLen, 0, mirrorLen, halfThick + 2 * scale, 3 * scale);
      ctx.fill();

      // Ornate gold/brass mirror bezel frame
      const bezelGrad = ctx.createLinearGradient(-halfLen, -halfThick, halfLen, halfThick);
      bezelGrad.addColorStop(0, '#ffe399');
      bezelGrad.addColorStop(0.5, '#d69c3e');
      bezelGrad.addColorStop(1, '#8c5a1e');
      ctx.fillStyle = bezelGrad;
      ctx.beginPath();
      this.drawRoundedRect(-halfLen, -halfThick, mirrorLen, mirrorThick * 0.72, 3 * scale);
      ctx.fill();

      if (isSelected || isHovered) {
        ctx.strokeStyle = isAdjusting ? '#9af2ff' : isSelected ? '#fff3b8' : 'rgba(255, 232, 168, 0.75)';
        ctx.lineWidth = (isAdjusting ? 2.1 : 1.6) * scale;
        ctx.stroke();
      }

      // Luminous reflective cyan-silver mirror face (top edge faces normal direction)
      const faceInset = 3 * scale;
      const faceGrad = ctx.createLinearGradient(-halfLen, -halfThick, halfLen, -halfThick + 4 * scale);
      faceGrad.addColorStop(0, '#85d9ee');
      faceGrad.addColorStop(0.45, '#eefbff');
      faceGrad.addColorStop(0.75, '#a8eaf7');
      faceGrad.addColorStop(1, '#4ba5c4');

      ctx.strokeStyle = isSelected ? 'rgba(155, 242, 255, 0.34)' : 'rgba(135, 230, 250, 0.18)';
      ctx.lineWidth = (isSelected ? 4.5 : 2.8) * scale;
      ctx.beginPath();
      this.drawRoundedRect(
        -halfLen + faceInset,
        -halfThick - 1.5 * scale,
        mirrorLen - faceInset * 2,
        4.8 * scale,
        2 * scale
      );
      ctx.stroke();

      ctx.fillStyle = faceGrad;
      ctx.fill();

      // Subtle mirror normal orientation tick (purely structural, not a reflected beam)
      ctx.strokeStyle = isSelected ? 'rgba(205, 250, 255, 0.9)' : 'rgba(175, 244, 255, 0.6)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -halfThick - 2 * scale);
      ctx.lineTo(0, -halfThick - 9 * scale);
      ctx.stroke();

      // Central brass pivot axle cap
      ctx.fillStyle = isSelected ? '#ffe999' : '#f6cc70';
      ctx.strokeStyle = '#3c2918';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 4.2 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();

      // On-canvas angle badge below plinth
      const deg = Math.round(((heliostat.angle || 0) * 180) / Math.PI);
      const degText = deg > 0 ? `+${deg}°` : `${deg}°`;
      const badgeText = isSelected ? `${heliostat.label} • ${degText}` : degText;
      const badgeY = y + 18 * scale;

      ctx.font = `600 ${Math.max(10, Math.round(11 * scale))}px ui-monospace, SFMono-Regular, monospace`;
      const textWidth = ctx.measureText ? ctx.measureText(badgeText).width : badgeText.length * 7;
      const pillW = textWidth + 14 * scale;
      const pillH = 18 * scale;

      ctx.fillStyle = isSelected ? 'rgba(42, 26, 14, 0.9)' : 'rgba(34, 22, 12, 0.65)';
      ctx.beginPath();
      this.drawRoundedRect(x - pillW / 2, badgeY - pillH / 2, pillW, pillH, 9 * scale);
      ctx.fill();

      ctx.strokeStyle = isSelected ? 'rgba(255, 218, 108, 0.85)' : 'rgba(232, 185, 118, 0.28)';
      ctx.lineWidth = isSelected ? 1.4 : 1;
      ctx.stroke();

      ctx.fillStyle = isSelected ? '#ffe9a3' : '#d6bc98';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeText, x, badgeY);

      ctx.restore();
    }

    drawLightRays(metrics, rays, elapsedTime) {
      if (!Array.isArray(rays) || rays.length === 0) return;

      const { ctx } = this;
      const { width, height } = metrics;
      const scale = Math.max(0.7, Math.min(1.35, Math.min(width / 960, height / 600)));

      for (let i = 0; i < rays.length; i += 1) {
        const ray = rays[i];
        if (!ray || !ray.hit || !ray.endPoint) continue;

        const intensity = Math.max(0.25, Math.min(1, 0.25 + 0.75 * ray.cosIncidence));
        const { sunPos, origin, endPoint } = ray;

        ctx.save();

        // 1. Incoming sunlight ray from sun to the illuminated mirror face
        const inGrad = ctx.createLinearGradient(sunPos.x, sunPos.y, origin.x, origin.y);
        inGrad.addColorStop(0, 'rgba(255, 224, 130, 0.04)');
        inGrad.addColorStop(0.6, `rgba(255, 228, 148, ${0.14 * intensity})`);
        inGrad.addColorStop(1, `rgba(255, 240, 185, ${0.34 * intensity})`);

        ctx.strokeStyle = inGrad;
        ctx.lineWidth = 3.2 * scale;
        ctx.beginPath();
        ctx.moveTo(sunPos.x, sunPos.y);
        ctx.lineTo(origin.x, origin.y);
        ctx.stroke();

        // 2. Reflected ray outer bloom
        const outGrad = ctx.createLinearGradient(origin.x, origin.y, endPoint.x, endPoint.y);
        outGrad.addColorStop(0, `rgba(255, 224, 120, ${0.34 * intensity})`);
        outGrad.addColorStop(0.7, `rgba(255, 206, 84, ${0.18 * intensity})`);
        outGrad.addColorStop(1, `rgba(255, 194, 66, ${0.06 * intensity})`);

        ctx.strokeStyle = outGrad;
        ctx.lineWidth = 11 * scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(endPoint.x, endPoint.y);
        ctx.stroke();

        // 3. Reflected ray mid beam
        ctx.strokeStyle = `rgba(255, 236, 158, ${0.65 * intensity})`;
        ctx.lineWidth = 4.2 * scale;
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(endPoint.x, endPoint.y);
        ctx.stroke();

        // 4. Reflected ray bright core
        ctx.strokeStyle = `rgba(255, 253, 235, ${0.95 * intensity})`;
        ctx.lineWidth = 1.6 * scale;
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(endPoint.x, endPoint.y);
        ctx.stroke();

        // 5. Directional photon stream showing ray travel direction
        ctx.strokeStyle = `rgba(175, 248, 255, ${0.55 * intensity})`;
        ctx.lineWidth = 1.8 * scale;
        ctx.setLineDash([10 * scale, 22 * scale]);
        ctx.lineDashOffset = -elapsedTime * 115 * scale;
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(endPoint.x, endPoint.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // 6. Reflection strike flare on mirror face
        const flareRadius = 11 * scale;
        const flare = ctx.createRadialGradient(
          origin.x,
          origin.y,
          1,
          origin.x,
          origin.y,
          flareRadius
        );
        flare.addColorStop(0, `rgba(255, 255, 240, ${0.95 * intensity})`);
        flare.addColorStop(0.45, `rgba(255, 228, 132, ${0.55 * intensity})`);
        flare.addColorStop(1, 'rgba(255, 228, 132, 0)');
        ctx.fillStyle = flare;
        ctx.beginPath();
        ctx.arc(origin.x, origin.y, flareRadius, 0, Math.PI * 2);
        ctx.fill();

        // 7. Impact flare where ray terminates on a collector
        if (ray.hitCollectorId) {
          const hitRadius = 15 * scale;
          const impact = ctx.createRadialGradient(
            endPoint.x,
            endPoint.y,
            1,
            endPoint.x,
            endPoint.y,
            hitRadius
          );
          impact.addColorStop(0, `rgba(255, 255, 245, ${0.98 * intensity})`);
          impact.addColorStop(0.45, `rgba(255, 214, 98, ${0.65 * intensity})`);
          impact.addColorStop(1, 'rgba(255, 214, 98, 0)');
          ctx.fillStyle = impact;
          ctx.beginPath();
          ctx.arc(endPoint.x, endPoint.y, hitRadius, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }
    }

    drawCollectors(metrics, collectors, elapsedTime) {
      if (!Array.isArray(collectors) || collectors.length === 0) return;

      for (let i = 0; i < collectors.length; i += 1) {
        this.drawSingleCollector(metrics, collectors[i], elapsedTime);
      }
    }

    drawSingleCollector(metrics, collector, elapsedTime) {
      const { ctx } = this;
      const { width, height } = metrics;
      const layout = ns.getCollectorLayout(collector, width, height);
      const { x, y, baseX, baseY, scale, radius, coreRadius, trackHalfW } = layout;
      const isLit = Boolean(collector.illuminated);
      const intensity = collector.illuminationIntensity || 0;

      ctx.save();

      // Subtle motion rail guide showing the collector's floating patrol path
      if (trackHalfW > 4) {
        ctx.save();
        ctx.strokeStyle = isLit
          ? 'rgba(255, 218, 118, 0.28)'
          : 'rgba(180, 198, 224, 0.16)';
        ctx.lineWidth = 1.2 * scale;
        ctx.setLineDash([4 * scale, 6 * scale]);
        ctx.beginPath();
        ctx.moveTo(baseX - trackHalfW, baseY);
        ctx.lineTo(baseX + trackHalfW, baseY);
        ctx.stroke();
        ctx.restore();
      }

      // Active illumination bloom when hit by a reflected sunlight ray
      if (isLit) {
        const pulse = 1 + Math.sin(elapsedTime * 5) * 0.08;
        const glowRadius = radius * 2.35 * pulse;
        const bloom = ctx.createRadialGradient(x, y, coreRadius * 0.4, x, y, glowRadius);
        bloom.addColorStop(0, `rgba(255, 250, 214, ${0.72 * intensity})`);
        bloom.addColorStop(0.35, `rgba(255, 206, 84, ${0.48 * intensity})`);
        bloom.addColorStop(0.7, `rgba(245, 146, 46, ${0.2 * intensity})`);
        bloom.addColorStop(1, 'rgba(245, 146, 46, 0)');
        ctx.fillStyle = bloom;
        ctx.beginPath();
        ctx.arc(x, y, glowRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Outer sandstone & bronze collector ring
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(elapsedTime * (isLit ? 0.65 : 0.15));

      ctx.fillStyle = isLit ? '#6b4423' : '#3d2a1c';
      ctx.strokeStyle = isLit ? '#ffe694' : 'rgba(214, 170, 108, 0.55)';
      ctx.lineWidth = (isLit ? 2.4 : 1.6) * scale;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 4 cardinal glyph prongs on the ring
      for (let p = 0; p < 4; p += 1) {
        const angle = (p * Math.PI) / 2;
        const px = Math.cos(angle) * radius;
        const py = Math.sin(angle) * radius;
        ctx.fillStyle = isLit ? '#fff1b5' : '#9c7853';
        ctx.beginPath();
        ctx.arc(px, py, 3.2 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Inner solar receiver core
      const coreGrad = ctx.createRadialGradient(
        x - coreRadius * 0.25,
        y - coreRadius * 0.25,
        1,
        x,
        y,
        coreRadius
      );
      if (isLit) {
        coreGrad.addColorStop(0, '#ffffff');
        coreGrad.addColorStop(0.45, '#ffe88a');
        coreGrad.addColorStop(1, '#f09c2b');
      } else {
        coreGrad.addColorStop(0, '#365066');
        coreGrad.addColorStop(0.65, '#1d2d3d');
        coreGrad.addColorStop(1, '#101a26');
      }

      if (isLit) {
        const bloomRadius = coreRadius * 1.85;
        const bloomGrad = ctx.createRadialGradient(x, y, coreRadius * 0.5, x, y, bloomRadius);
        bloomGrad.addColorStop(0, 'rgba(255, 224, 118, 0.45)');
        bloomGrad.addColorStop(1, 'rgba(255, 224, 118, 0)');
        ctx.fillStyle = bloomGrad;
        ctx.beginPath();
        ctx.arc(x, y, bloomRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(x, y, coreRadius, 0, Math.PI * 2);
      ctx.fill();

      // Individual collector accumulated illumination progress arc
      const progress = Math.min(1, Math.max(0, collector.illuminationProgress || 0));
      if (progress > 0) {
        const arcRadius = radius + 6 * scale;
        const startAngle = -Math.PI / 2;
        const endAngle = startAngle + Math.PI * 2 * progress;

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 2.6 * scale;
        ctx.beginPath();
        ctx.arc(x, y, arcRadius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = progress >= 1 ? '#7ef7b2' : '#ffd86b';
        ctx.lineWidth = 2.8 * scale;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(x, y, arcRadius, startAngle, endAngle);
        ctx.stroke();
      }

      // Label tag above the collector (includes individual progress %)
      const labelY = y - radius - 14 * scale;
      const pct = Math.round(progress * 100);
      ctx.font = `700 ${Math.max(10, Math.round(11 * scale))}px ui-monospace, SFMono-Regular, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isLit ? '#fff3bf' : '#d8c2a3';
      ctx.fillText(
        isLit ? `${collector.label} • LIT (${pct}%)` : `${collector.label} (${pct}%)`,
        x,
        labelY
      );

      ctx.restore();
    }

    drawCrystalAssembly(metrics, crystalSystem, elapsedTime, interaction = {}) {
      if (!crystalSystem || !crystalSystem.enabled || typeof ns.getCrystalAssemblyLayout !== 'function') {
        return;
      }

      const { ctx } = this;
      const { width, height, sunX, sunY } = metrics;
      const layout = ns.getCrystalAssemblyLayout(crystalSystem, width, height);
      const {
        x,
        y,
        scale,
        baseW,
        fulcrumH,
        pivotY,
        beamLen,
        beamThick,
        safeHalfWidth,
        tiltAngle,
        crystalOffset,
        crystalW,
        crystalH,
      } = layout;
      const integrity = crystalSystem.crystal?.integrity ?? 1;
      const isShattered = Boolean(crystalSystem.crystal?.shattered);
      const isDanger = integrity < 0.35;
      const isDrifting = integrity < 0.65;
      const isBeamHovered = Boolean(interaction.hoveredBeam);
      const isBeamAdjusting =
        interaction.draggingType === 'beam' || Boolean(interaction.tiltingBeamWithKeys);

      ctx.save();

      // Grounded directional shadow away from the sun
      const dx = x - sunX;
      const dy = y - sunY;
      const len = Math.hypot(dx, dy) || 1;
      const shadowLen = (fulcrumH + crystalH) * 0.72;
      const sx = x + (dx / len) * shadowLen;
      const sy = y + Math.max(8, (dy / len) * shadowLen * 0.32);

      const shadowGrad = ctx.createLinearGradient(x, y, sx, sy);
      shadowGrad.addColorStop(0, 'rgba(54, 26, 10, 0.42)');
      shadowGrad.addColorStop(1, 'rgba(54, 26, 10, 0)');
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.moveTo(x - baseW * 0.45, y + 2);
      ctx.lineTo(x + baseW * 0.45, y + 2);
      ctx.lineTo(sx + baseW * 0.3, sy);
      ctx.lineTo(sx - baseW * 0.3, sy);
      ctx.closePath();
      ctx.fill();

      // Stepped sandstone altar plinth
      const plinthH = 10 * scale;
      ctx.fillStyle = '#6c4226';
      ctx.fillRect(x - baseW / 2, y - plinthH, baseW, plinthH);
      ctx.strokeStyle = 'rgba(245, 198, 112, 0.48)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x - baseW / 2, y - plinthH, baseW, plinthH);

      // Triangular sandstone & bronze fulcrum support
      const fulcrumGrad = ctx.createLinearGradient(x - baseW * 0.35, pivotY, x + baseW * 0.35, y - plinthH);
      fulcrumGrad.addColorStop(0, '#c8894c');
      fulcrumGrad.addColorStop(0.55, '#8a5329');
      fulcrumGrad.addColorStop(1, '#5d3419');
      ctx.fillStyle = fulcrumGrad;
      ctx.beginPath();
      ctx.moveTo(x - baseW * 0.34, y - plinthH);
      ctx.lineTo(x - 6 * scale, pivotY);
      ctx.lineTo(x + 6 * scale, pivotY);
      ctx.lineTo(x + baseW * 0.34, y - plinthH);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 218, 144, 0.4)';
      ctx.stroke();

      // Tilting balance beam + fragile crystal rotated around fulcrum (x, pivotY)
      ctx.save();
      ctx.translate(x, pivotY);
      ctx.rotate(tiltAngle);

      const halfBeam = beamLen / 2;
      const halfThick = beamThick / 2;

      // Sandstone & bronze tilting beam bar
      const beamGrad = ctx.createLinearGradient(-halfBeam, -halfThick, halfBeam, halfThick);
      beamGrad.addColorStop(0, '#9a6133');
      beamGrad.addColorStop(0.5, '#e2ad6c');
      beamGrad.addColorStop(1, '#8c552b');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      this.drawRoundedRect(-halfBeam, -halfThick, beamLen, beamThick, 3 * scale);
      ctx.fill();
      ctx.strokeStyle = isBeamAdjusting
        ? '#9af2ff'
        : isBeamHovered
          ? '#fff0b3'
          : '#f4cb77';
      ctx.lineWidth = isBeamAdjusting ? 2.1 : isBeamHovered ? 1.7 : 1.3;
      ctx.stroke();

      // Bronze counterweight end-caps
      const capW = 11 * scale;
      ctx.fillStyle = '#3b2b27';
      ctx.fillRect(-halfBeam, -halfThick - 1 * scale, capW, beamThick + 2 * scale);
      ctx.fillRect(halfBeam - capW, -halfThick - 1 * scale, capW, beamThick + 2 * scale);
      ctx.strokeStyle = '#e5b156';
      ctx.strokeRect(-halfBeam, -halfThick - 1 * scale, capW, beamThick + 2 * scale);
      ctx.strokeRect(halfBeam - capW, -halfThick - 1 * scale, capW, beamThick + 2 * scale);

      // Safe balancing zone inlay & limit brackets along [-safeHalfWidth, +safeHalfWidth]
      const zoneColor = isDanger
        ? 'rgba(255, 118, 92, 0.72)'
        : isDrifting
          ? 'rgba(255, 206, 98, 0.62)'
          : 'rgba(127, 224, 245, 0.55)';
      ctx.strokeStyle = zoneColor;
      ctx.lineWidth = 2 * scale;
      ctx.beginPath();
      ctx.moveTo(-safeHalfWidth, -halfThick - 1.5 * scale);
      ctx.lineTo(safeHalfWidth, -halfThick - 1.5 * scale);
      // Left & right safe-zone end stops + center alignment notch
      ctx.moveTo(-safeHalfWidth, -halfThick - 6 * scale);
      ctx.lineTo(-safeHalfWidth, -halfThick + 2 * scale);
      ctx.moveTo(safeHalfWidth, -halfThick - 6 * scale);
      ctx.lineTo(safeHalfWidth, -halfThick + 2 * scale);
      ctx.moveTo(0, -halfThick - 5 * scale);
      ctx.lineTo(0, -halfThick + 1 * scale);
      ctx.stroke();

      // Sliding cradle + Fragile Crystal perched on the tilting beam
      const cx = crystalOffset;
      const cradleW = crystalW * 1.35;
      ctx.fillStyle = '#332623';
      ctx.fillRect(cx - cradleW / 2, -halfThick - 4 * scale, cradleW, 5 * scale);

      if (!isShattered) {
        const pulse = 0.72 + Math.sin(elapsedTime * (isDanger ? 8 : 2.8)) * 0.18;
        const crystalBaseY = -halfThick - 4 * scale;
        const crystalTopY = crystalBaseY - crystalH;
        const midCrystalY = crystalBaseY - crystalH * 0.42;

        // Soft crystalline resonance glow (shifts amber/red when drifting toward edge)
        const glow = ctx.createRadialGradient(
          cx,
          crystalBaseY - crystalH * 0.5,
          2,
          cx,
          crystalBaseY - crystalH * 0.5,
          crystalH * 1.15
        );
        if (isDanger) {
          glow.addColorStop(0, `rgba(255, 150, 115, ${0.55 * pulse})`);
          glow.addColorStop(0.55, `rgba(255, 92, 68, ${0.26 * pulse})`);
        } else if (isDrifting) {
          glow.addColorStop(0, `rgba(255, 228, 148, ${0.48 * pulse})`);
          glow.addColorStop(0.55, `rgba(245, 185, 66, ${0.2 * pulse})`);
        } else {
          glow.addColorStop(0, `rgba(170, 248, 255, ${0.42 * pulse})`);
          glow.addColorStop(0.55, `rgba(92, 210, 240, ${0.18 * pulse})`);
        }
        glow.addColorStop(1, 'rgba(92, 210, 240, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, crystalBaseY - crystalH * 0.5, crystalH * 1.15, 0, Math.PI * 2);
        ctx.fill();

        // Left crystal facet
        const leftFacet = ctx.createLinearGradient(cx - crystalW / 2, crystalTopY, cx, crystalBaseY);
        leftFacet.addColorStop(0, isDanger ? '#ffe0d8' : '#dffcff');
        leftFacet.addColorStop(0.55, isDanger ? '#ff8b73' : '#7de0f5');
        leftFacet.addColorStop(1, isDanger ? '#a83c2b' : '#2b7b9e');
        ctx.fillStyle = leftFacet;
        ctx.beginPath();
        ctx.moveTo(cx, crystalTopY);
        ctx.lineTo(cx - crystalW * 0.5, midCrystalY);
        ctx.lineTo(cx - crystalW * 0.34, crystalBaseY);
        ctx.lineTo(cx, crystalBaseY);
        ctx.closePath();
        ctx.fill();

        // Right crystal facet
        const rightFacet = ctx.createLinearGradient(cx, crystalTopY, cx + crystalW / 2, crystalBaseY);
        rightFacet.addColorStop(0, '#ffffff');
        rightFacet.addColorStop(0.5, isDanger ? '#ffb8a6' : '#a8f0ff');
        rightFacet.addColorStop(1, isDanger ? '#cc543f' : '#4197ba');
        ctx.fillStyle = rightFacet;
        ctx.beginPath();
        ctx.moveTo(cx, crystalTopY);
        ctx.lineTo(cx + crystalW * 0.5, midCrystalY);
        ctx.lineTo(cx + crystalW * 0.34, crystalBaseY);
        ctx.lineTo(cx, crystalBaseY);
        ctx.closePath();
        ctx.fill();

        // Crisp crystal outline & delicate internal facet line
        ctx.strokeStyle = isDanger ? 'rgba(255, 224, 216, 0.9)' : 'rgba(225, 252, 255, 0.85)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx, crystalTopY);
        ctx.lineTo(cx - crystalW * 0.5, midCrystalY);
        ctx.lineTo(cx - crystalW * 0.34, crystalBaseY);
        ctx.lineTo(cx + crystalW * 0.34, crystalBaseY);
        ctx.lineTo(cx + crystalW * 0.5, midCrystalY);
        ctx.closePath();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.moveTo(cx, crystalTopY);
        ctx.lineTo(cx, crystalBaseY);
        ctx.stroke();
      } else {
        // Shattered crystal fragments at edge of beam
        ctx.fillStyle = 'rgba(255, 138, 118, 0.78)';
        for (let s = -1; s <= 1; s += 1) {
          ctx.beginPath();
          ctx.moveTo(cx + s * 6 * scale, -halfThick - 12 * scale);
          ctx.lineTo(cx + (s * 6 - 4) * scale, -halfThick - 4 * scale);
          ctx.lineTo(cx + (s * 6 + 4) * scale, -halfThick - 4 * scale);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Central brass pivot axle cap over beam & fulcrum junction
      ctx.fillStyle = '#f5cb70';
      ctx.strokeStyle = '#3c2918';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, 4.2 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();

      // Label tag beneath fulcrum showing balance status
      const badgeY = y + 14 * scale;
      ctx.font = `700 ${Math.max(10, Math.round(10.5 * scale))}px ui-monospace, SFMono-Regular, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isShattered || isDanger ? '#ffb2a3' : isDrifting ? '#ffe49e' : '#b9f3ff';
      ctx.fillText(
        isShattered ? 'CRYSTAL SHATTERED' : `CRYSTAL • ${Math.round(integrity * 100)}%`,
        x,
        badgeY
      );

      ctx.restore();
    }

    drawWindEffects(metrics, wind, elapsedTime) {
      if (!wind || !wind.enabled || !wind.active) return;

      const { ctx } = this;
      const { width, height } = metrics;
      const scale = Math.max(0.7, Math.min(1.3, Math.min(width / 960, height / 600)));
      const strength = wind.strength || 0;
      const dir = wind.direction >= 0 ? 1 : -1;

      ctx.save();

      // 1. Sweeping desert wind & sand-dust streak ribbons across the court
      if (Array.isArray(wind.particles) && strength > 0.03) {
        const streakOpacity = Math.min(0.65, 0.08 + strength * 0.52);
        const ribbonWave = Math.sin(elapsedTime * 3.5) * 3 * scale;

        for (let i = 0; i < wind.particles.length; i += 1) {
          const p = wind.particles[i];
          const px = p.x * width;
          const py = p.y * height;
          const len = p.len * width * (0.55 + strength * 1.15);
          const xStart = px;
          const xEnd = px + dir * len;

          const grad = ctx.createLinearGradient(xStart, py, xEnd, py);
          grad.addColorStop(0, 'rgba(255, 224, 170, 0)');
          grad.addColorStop(0.5, `rgba(255, 226, 174, ${streakOpacity * p.alpha})`);
          grad.addColorStop(1, 'rgba(255, 224, 170, 0)');

          ctx.strokeStyle = grad;
          ctx.lineWidth = (1 + strength * 1.6) * scale;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(xStart, py);
          ctx.quadraticCurveTo(
            (xStart + xEnd) * 0.5,
            py + ribbonWave * ((i % 2 === 0 ? 1 : -1) * 0.6),
            xEnd,
            py + 2 * scale * (i % 3 - 1)
          );
          ctx.stroke();
        }
      }

      // 2. Clear directional wind indicator badge in upper-right stage corner
      const badgeW = 154 * scale;
      const badgeH = 28 * scale;
      const badgeX = width - badgeW - 14 * scale;
      const badgeY = 14 * scale;

      ctx.fillStyle = 'rgba(44, 26, 14, 0.86)';
      ctx.beginPath();
      this.drawRoundedRect(badgeX, badgeY, badgeW, badgeH, 14 * scale);
      ctx.fill();

      ctx.strokeStyle = `rgba(255, 206, 98, ${0.55 + strength * 0.4})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const arrow = dir > 0 ? '>>>' : '<<<';
      const dirLabel = dir > 0 ? 'EAST' : 'WEST';
      const label = `WIND ${dir > 0 ? `${dirLabel} ${arrow}` : `${arrow} ${dirLabel}`} ${wind.speedKnots}KT`;

      ctx.fillStyle = '#ffe49e';
      ctx.font = `700 ${Math.max(10, Math.round(10.5 * scale))}px ui-monospace, SFMono-Regular, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, badgeX + badgeW / 2, badgeY + badgeH / 2);

      // 3. Strength meter bar inside the wind indicator
      const barW = badgeW - 24 * scale;
      const barX = badgeX + 12 * scale;
      const barY = badgeY + badgeH - 5 * scale;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.fillRect(barX, barY, barW, 2.5 * scale);
      ctx.fillStyle = strength > 0.72 ? '#ff9f6e' : '#ffd86b';
      ctx.fillRect(barX, barY, barW * strength, 2.5 * scale);

      ctx.restore();
    }

    drawAtmosphericLighting(metrics) {
      const { ctx } = this;
      const { width, height, sunX, sunY } = metrics;

      ctx.save();

      // Diagonal sunbeam wash across the monolith court
      const wash = ctx.createLinearGradient(sunX, sunY, width * 0.15, height);
      wash.addColorStop(0, 'rgba(255, 224, 150, 0.12)');
      wash.addColorStop(0.55, 'rgba(255, 200, 120, 0.04)');
      wash.addColorStop(1, 'rgba(255, 200, 120, 0)');
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, width, height);

      // Gentle edge vignette to ground the viewport
      const vignette = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        Math.min(width, height) * 0.35,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.78
      );
      vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vignette.addColorStop(1, 'rgba(18, 10, 4, 0.38)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, width, height);

      ctx.restore();
    }

    drawStateOverlay(metrics, state, daylight = {}, level = null) {
      // During active gameplay, keep the canvas completely unobstructed; all telemetry lives in the HUD bars.
      if (state === 'playing') {
        return;
      }

      const { ctx } = this;
      const { width, height } = metrics;
      const centerX = width * 0.5;
      const bannerY = Math.max(36, height * 0.08);
      const titleSize = Math.max(16, Math.min(24, Math.round(width * 0.025)));
      const subtitleSize = Math.max(11, Math.min(13, Math.round(width * 0.014)));

      const levelPrefix = level?.number ? `Level ${level.number} (${level.name})` : 'Sanctuary';
      const timeLabel = daylight.timeOfDay
        ? `${daylight.timeOfDay} (${daylight.clock || ''})`
        : 'Daylight Active';
      const illumPct = Math.round((daylight.overallProgress || 0) * 100);

      const stateLabels = {
        boot: 'Initializing Sanctuary...',
        menu: `${levelPrefix} — Ready`,
        paused: `${levelPrefix} • Paused (${timeLabel})`,
        level_complete: `${levelPrefix} Complete — ${illumPct}% Illumination`,
        game_over: `${levelPrefix} Incomplete — ${illumPct}% Illumination`,
      };

      const subtitle = stateLabels[state] || 'Ready';

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.shadowColor = 'rgba(24, 14, 6, 0.75)';
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 2;

      ctx.fillStyle = '#fff3d1';
      ctx.font = `700 ${titleSize}px system-ui, -apple-system, sans-serif`;
      ctx.fillText('GLYPH HELIOSTAT', centerX, bannerY);

      ctx.fillStyle = '#f8d89c';
      ctx.font = `500 ${subtitleSize}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(subtitle, centerX, bannerY + titleSize * 0.85);
      ctx.restore();
    }

    render(frameState = {}) {
      if (!this.ctx) return;
      if (this.width === 0 || this.height === 0) {
        this.resize();
      }

      const elapsedTime = frameState.elapsedTime || 0;
      const state = frameState.state || 'menu';
      const daylight = frameState.daylight || {};
      const wind = frameState.wind || null;
      const level = frameState.level || null;
      const isAdvanced = level?.environment?.variant === 'advanced_court';
      const heliostats = frameState.heliostats || [];
      const collectors = frameState.collectors || [];
      const crystals = frameState.crystals || null;
      const rays = frameState.rays || [];
      const interaction = frameState.interaction || {};
      const metrics = this.getSceneMetrics(frameState.sun);
      metrics.isAdvanced = isAdvanced;

      this.clear();
      this.drawDesertSky(metrics, daylight.progress ?? 0.5);
      this.drawSun(metrics, elapsedTime);

      const court = this.drawStaticSceneLayer(metrics, isAdvanced);
      this.drawSandstoneCourtDetails(metrics, court, elapsedTime);
      this.drawSandstonePillars(metrics, court, elapsedTime, isAdvanced);
      this.drawHeliostats(metrics, heliostats, elapsedTime, interaction);
      this.drawCrystalAssembly(metrics, crystals, elapsedTime, interaction);
      this.drawCollectors(metrics, collectors, elapsedTime);
      this.drawLightRays(metrics, rays, elapsedTime);
      this.drawWindEffects(metrics, wind, elapsedTime);
      this.drawAtmosphericLighting(metrics);
      this.drawStateOverlay(metrics, state, daylight, level);
    }
  }

  ns.Renderer = Renderer;
})(window);
