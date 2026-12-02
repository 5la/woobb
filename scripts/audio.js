/* ==========================================================================
   Woobb.com · 追贝 — Pure Web Audio API Romantic Soundscape Engine
   Zero external audio assets required; generates silky music-box chimes,
   marshmallow pops, soft heartbeats, gacha rattles, and a dreamy lullaby.
   ========================================================================== */

(function (global) {
  'use strict';

  class WoobbAudioEngine {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.userMuted = false;
      this.unlocked = false;
      this.musicTimer = null;
      this.melodyStep = 0;
      this._gestureBound = false;
      // Sweet Fmaj7 / Cmaj9 pentatonic music-box lullaby frequencies (Hz)
      this.lullabyNotes = [
        523.25, 659.25, 783.99, 987.77,
        880.00, 783.99, 659.25, 587.33,
        698.46, 880.00, 1046.50, 987.77,
        783.99, 659.25, 587.33, 523.25
      ];
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    initAutoPlay(onStateChange) {
      const ctx = this.ensureContext();
      this.enabled = true;
      this.userMuted = false;

      const startNow = (withWelcomeChime = false) => {
        if (this.userMuted || !this.enabled) return;
        this.unlocked = true;
        this.startMusicBox();
        if (withWelcomeChime) this.playCelebrate(0.45);
        if (typeof onStateChange === 'function') onStateChange(true, true);
      };

      if (ctx) {
        if (ctx.state === 'running') {
          startNow(false);
        } else {
          ctx.resume().then(() => {
            if (ctx.state === 'running') startNow(false);
          }).catch(() => {});
        }
      }

      if (typeof onStateChange === 'function') {
        onStateChange(this.enabled, this.unlocked);
      }

      if (!this._gestureBound) {
        this._gestureBound = true;
        const unlock = (e) => {
          if (e && e.target && e.target.closest && e.target.closest('#soundToggle')) {
            cleanup();
            return;
          }
          if (this.userMuted || !this.enabled) {
            cleanup();
            return;
          }
          const c = this.ensureContext();
          if (!c) {
            cleanup();
            return;
          }
          c.resume().then(() => {
            if (c.state === 'running' && !this.userMuted && this.enabled) {
              startNow(!this.unlocked);
              cleanup();
            }
          }).catch(() => {});
        };
        const cleanup = () => {
          global.removeEventListener('pointerdown', unlock, true);
          global.removeEventListener('touchstart', unlock, true);
          global.removeEventListener('keydown', unlock, true);
        };
        global.addEventListener('pointerdown', unlock, { capture: true, passive: true });
        global.addEventListener('touchstart', unlock, { capture: true, passive: true });
        global.addEventListener('keydown', unlock, { capture: true, passive: true });
      }
    }

    setEnabled(flag) {
      this.enabled = Boolean(flag);
      this.userMuted = !this.enabled;
      if (this.enabled) {
        this.ensureContext();
        this.unlocked = true;
        this.playCelebrate(0.55);
        this.startMusicBox();
      } else {
        this.stopMusicBox();
      }
      return this.enabled;
    }

    toggle() {
      return this.setEnabled(!this.enabled);
    }

    startMusicBox() {
      this.stopMusicBox();
      this.musicTimer = global.setInterval(() => {
        if (!this.enabled || document.hidden) return;
        const note = this.lullabyNotes[this.melodyStep % this.lullabyNotes.length];
        this.melodyStep += 1;
        this.playTone(note, 0.045, 0.9, 'sine');
        if (this.melodyStep % 4 === 1) {
          this.playTone(note * 0.5, 0.025, 1.35, 'triangle');
        }
      }, 620);
    }

    stopMusicBox() {
      if (this.musicTimer) {
        global.clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }

    playTone(freq, volume = 0.09, duration = 0.45, type = 'sine', delay = 0) {
      if (!this.enabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.03);
    }

    playPop(pitchShift = 1) {
      if (!this.enabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(420 * pitchShift, now);
      osc.frequency.exponentialRampToValueAtTime(760 * pitchShift, now + 0.085);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    }

    playChime(step = 0) {
      const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
      const freq = scale[Math.abs(step) % scale.length];
      this.playTone(freq, 0.095, 0.65, 'sine');
      this.playTone(freq * 2, 0.03, 0.35, 'triangle', 0.02);
    }

    playHeartbeat(intensity = 0.5) {
      if (!this.enabled) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      const pulse = (offset, peakFreq, gainAmt) => {
        const now = ctx.currentTime + offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(peakFreq, now);
        osc.frequency.exponentialRampToValueAtTime(44, now + 0.14);

        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(gainAmt, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.2);
      };

      const vol = 0.14 + intensity * 0.1;
      pulse(0, 118 + intensity * 26, vol);
      pulse(0.16, 98 + intensity * 20, vol * 0.72);
    }

    playGachaSpin() {
      if (!this.enabled) return;
      const notes = [440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];
      notes.forEach((n, idx) => {
        this.playTone(n, 0.075, 0.18, 'triangle', idx * 0.075);
      });
    }

    playWaxBreak() {
      if (!this.enabled) return;
      this.playPop(0.85);
      [587.33, 739.99, 880.0, 1174.66].forEach((n, i) => {
        this.playTone(n, 0.08, 0.62, 'sine', 0.06 + i * 0.07);
      });
    }

    playCelebrate(scale = 1) {
      if (!this.enabled) return;
      const chord = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51];
      chord.forEach((n, i) => {
        this.playTone(n, 0.095 * scale, 0.85, 'sine', i * 0.065);
      });
    }
  }

  global.WoobbAudio = new WoobbAudioEngine();
})(window);
