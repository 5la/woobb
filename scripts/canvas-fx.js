/* ==========================================================================
   Woobb.com · 追贝 — High-DPI Ambient Petals, Cursor Hearts & Fireworks FX
   ========================================================================== */

(function (global) {
  'use strict';

  const PALETTE = ['#ff5c8a', '#ff8fab', '#ff9a76', '#ffd166', '#ffb3c6', '#dcd0ff', '#fff0f5'];

  class WoobbCanvasFX {
    constructor(canvasId) {
      this.canvas = document.getElementById(canvasId);
      if (!this.canvas) return;
      this.ctx = this.canvas.getContext('2d');
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.width = 0;
      this.height = 0;
      this.petals = [];
      this.particles = [];
      this.meteors = [];
      this.lastTrailTime = 0;
      this.reducedMotion = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;

      this.resize();
      this.seedAmbientPetals();
      this.bindEvents();
      this.loop();
    }

    resize() {
      this.width = global.innerWidth;
      this.height = global.innerHeight;
      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    seedAmbientPetals() {
      this.petals = [];
      const count = this.reducedMotion ? 8 : Math.min(26, Math.max(12, Math.floor(this.width / 58)));
      for (let i = 0; i < count; i++) {
        this.petals.push(this.createPetal(true));
      }
    }

    createPetal(randomY = false) {
      return {
        x: Math.random() * this.width,
        y: randomY ? Math.random() * this.height : -24,
        size: 6 + Math.random() * 8,
        speedY: 0.42 + Math.random() * 0.72,
        speedX: -0.35 + Math.random() * 0.7,
        swayAmp: 0.35 + Math.random() * 0.85,
        swayPhase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.03,
        alpha: 0.32 + Math.random() * 0.42,
        color: PALETTE[Math.floor(Math.random() * 5)],
        kind: Math.random() > 0.38 ? 'petal' : 'heart'
      };
    }

    bindEvents() {
      global.addEventListener('resize', () => {
        this.resize();
        this.seedAmbientPetals();
      });

      global.addEventListener('pointermove', (e) => {
        if (this.reducedMotion) return;
        const now = performance.now();
        if (now - this.lastTrailTime < 44) return;
        this.lastTrailTime = now;
        this.spawnTrail(e.clientX, e.clientY);
      }, { passive: true });
    }

    spawnTrail(x, y) {
      if (this.particles.length > 180) return;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 8,
        y: y + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 1.1,
        vy: -0.7 - Math.random() * 1.2,
        size: 4 + Math.random() * 5.5,
        alpha: 0.9,
        decay: 0.025 + Math.random() * 0.015,
        gravity: 0.015,
        rot: (Math.random() - 0.5) * 0.8,
        rotSpeed: (Math.random() - 0.5) * 0.06,
        color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
        shape: Math.random() > 0.42 ? 'heart' : 'sparkle'
      });
    }

    burst(x, y, count = 20) {
      const n = this.reducedMotion ? Math.min(count, 8) : count;
      for (let i = 0; i < n; i++) {
        const angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.45;
        const speed = 2.2 + Math.random() * 5.2;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.8,
          size: 6 + Math.random() * 8,
          alpha: 1,
          decay: 0.016 + Math.random() * 0.012,
          gravity: 0.11,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.14,
          color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
          shape: i % 3 === 0 ? 'sparkle' : 'heart'
        });
      }
    }

    celebrationRain(durationMs = 2600) {
      const cx = this.width * 0.5;
      const cy = this.height * 0.35;
      this.burst(cx, cy, 38);
      this.burst(this.width * 0.25, this.height * 0.42, 24);
      this.burst(this.width * 0.75, this.height * 0.42, 24);

      if (this.reducedMotion) return;

      const start = performance.now();
      const emit = () => {
        if (performance.now() - start > durationMs) return;
        for (let i = 0; i < 3; i++) {
          this.particles.push({
            x: Math.random() * this.width,
            y: -14,
            vx: (Math.random() - 0.5) * 2.2,
            vy: 2.2 + Math.random() * 3.2,
            size: 7 + Math.random() * 9,
            alpha: 0.96,
            decay: 0.0065,
            gravity: 0.035,
            rot: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.12,
            color: PALETTE[Math.floor(Math.random() * PALETTE.length)],
            shape: Math.random() > 0.3 ? 'heart' : 'sparkle'
          });
        }
        // Soft pastel shooting star meteor
        if (Math.random() > 0.55) {
          this.meteors.push({
            x: Math.random() * this.width * 0.85,
            y: Math.random() * this.height * 0.25,
            vx: 8 + Math.random() * 5,
            vy: 4 + Math.random() * 3,
            life: 1,
            len: 64 + Math.random() * 44
          });
        }
        global.setTimeout(emit, 120);
      };
      emit();
    }

    drawHeart(ctx, size) {
      const s = size * 0.52;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.35);
      ctx.bezierCurveTo(s * 0.1, -s * 0.55, s * 1.15, -s * 0.45, s * 1.05, s * 0.35);
      ctx.bezierCurveTo(s * 0.95, s * 0.95, s * 0.25, s * 1.25, 0, s * 1.55);
      ctx.bezierCurveTo(-s * 0.25, s * 1.25, -s * 0.95, s * 0.95, -s * 1.05, s * 0.35);
      ctx.bezierCurveTo(-s * 1.15, -s * 0.45, -s * 0.1, -s * 0.55, 0, s * 0.35);
      ctx.closePath();
      ctx.fill();
    }

    drawPetal(ctx, size) {
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.65);
      ctx.bezierCurveTo(size * 0.72, -size * 0.35, size * 0.68, size * 0.58, 0, size * 0.78);
      ctx.bezierCurveTo(-size * 0.68, size * 0.58, -size * 0.72, -size * 0.35, 0, -size * 0.65);
      ctx.closePath();
      ctx.fill();
    }

    drawSparkle(ctx, size) {
      const r = size * 0.75;
      const ir = r * 0.28;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? r : ir;
        const a = (i * Math.PI) / 4;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }

    loop() {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, this.width, this.height);

      // Ambient drifting sakura petals & mini hearts
      for (let i = 0; i < this.petals.length; i++) {
        const p = this.petals[i];
        p.swayPhase += 0.018;
        p.x += p.speedX + Math.sin(p.swayPhase) * p.swayAmp * 0.45;
        p.y += p.speedY;
        p.rot += p.rotSpeed;

        if (p.y > this.height + 28 || p.x < -40 || p.x > this.width + 40) {
          this.petals[i] = this.createPetal(false);
          continue;
        }

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        if (p.kind === 'petal') this.drawPetal(ctx, p.size);
        else this.drawHeart(ctx, p.size * 0.75);
        ctx.restore();
      }

      // Active burst & trail particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const pt = this.particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.vy += pt.gravity;
        pt.rot += pt.rotSpeed;
        pt.alpha -= pt.decay;

        if (pt.alpha <= 0.01) {
          this.particles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.globalAlpha = Math.max(0, pt.alpha);
        ctx.fillStyle = pt.color;
        if (pt.shape === 'heart') this.drawHeart(ctx, pt.size);
        else this.drawSparkle(ctx, pt.size);
        ctx.restore();
      }

      // Romantic shooting-star meteors
      for (let i = this.meteors.length - 1; i >= 0; i--) {
        const m = this.meteors[i];
        m.x += m.vx;
        m.y += m.vy;
        m.life -= 0.024;
        if (m.life <= 0) {
          this.meteors.splice(i, 1);
          continue;
        }
        const grad = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 8, m.y - m.vy * 8);
        grad.addColorStop(0, `rgba(255, 92, 138, ${m.life})`);
        grad.addColorStop(0.5, `rgba(255, 209, 102, ${m.life * 0.7})`);
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

        ctx.save();
        ctx.strokeStyle = grad;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(m.x - m.vx * 7, m.y - m.vy * 7);
        ctx.stroke();
        ctx.restore();
      }

      global.requestAnimationFrame(() => this.loop());
    }
  }

  global.WoobbFX = null;
  document.addEventListener('DOMContentLoaded', () => {
    global.WoobbFX = new WoobbCanvasFX('fx-canvas');
  });
})(window);
