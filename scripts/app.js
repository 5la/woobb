/* ==========================================================================
   Woobb.com · 追贝 (Woo Baby) — Core Interactive Romance Application
   ========================================================================== */

(function () {
  'use strict';

  const Audio = () => window.WoobbAudio;
  const FX = () => window.WoobbFX;

  const state = {
    sweetness: 12,
    sweetnessMaxed: false,
    interactCount: 0,
    chimeStep: 0,
    currentMood: 'all',
    currentDateIdea: null,
    currentTheme: 'strawberry',
    scratchInitialized: false,
    topZIndex: 20
  };

  /* ------------------------------------------------------------------------
     Utility Helpers
     ------------------------------------------------------------------------ */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function encodePayload(obj) {
    const json = JSON.stringify(obj);
    const bytes = new TextEncoder().encode(json);
    let binary = '';
    bytes.forEach((b) => { binary += String.fromCharCode(b); });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodePayload(str) {
    try {
      let b64 = str.replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      const binary = atob(b64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const json = new TextDecoder().decode(bytes);
      return JSON.parse(json);
    } catch {
      return null;
    }
  }

  function showBanner(text, duration = 3600) {
    const banner = $('#sweetBanner');
    const bannerText = $('#sweetBannerText');
    if (!banner || !bannerText) return;
    bannerText.textContent = text;
    banner.classList.add('show');
    clearTimeout(banner._hideTimer);
    banner._hideTimer = setTimeout(() => {
      banner.classList.remove('show');
    }, duration);
  }

  function addSweetness(amount, x, y) {
    state.interactCount += 1;
    const countEl = $('#heroInteractCount');
    if (countEl) countEl.textContent = String(state.interactCount);

    const prev = state.sweetness;
    state.sweetness = Math.min(100, state.sweetness + amount);

    const fill = $('#sweetMeterFill');
    const val = $('#sweetMeterVal');
    const pill = $('#sweetMeterBtn');
    if (fill) fill.style.width = `${state.sweetness}%`;
    if (val) val.textContent = `${state.sweetness}%`;

    if (typeof x === 'number' && typeof y === 'number' && FX()) {
      FX().burst(x, y, 14);
    }

    if (prev < 100 && state.sweetness >= 100 && !state.sweetnessMaxed) {
      state.sweetnessMaxed = true;
      if (pill) pill.classList.add('maxed');
      if (Audio()) Audio().playCelebrate(1.1);
      if (FX()) FX().celebrationRain(3200);
      showBanner('🌠 甜度已满 100%！触发「满级偏爱 · 流星告白雨」✨', 4800);
    }
  }

  /* ------------------------------------------------------------------------
     1. Preloader, Navigation, Mobile Drawer, Sound Toggle & Sweetness Pill
     ------------------------------------------------------------------------ */
  function initShell() {
    const preloader = $('#preloader');
    const hasHashLetter = location.hash.startsWith('#woo=');
    setTimeout(() => {
      if (preloader) preloader.classList.add('hidden');
    }, hasHashLetter ? 260 : 1050);

    // Sound Toggle — Auto-enabled by default with seamless browser gesture unlock
    const soundBtn = $('#soundToggle');
    const soundText = $('#soundToggleText');
    const syncSoundUI = (playing) => {
      if (!soundBtn) return;
      soundBtn.classList.toggle('playing', playing);
      soundBtn.setAttribute('aria-pressed', String(playing));
      if (soundText) soundText.textContent = playing ? '八音盒演奏中' : '开启音效';
    };

    if (Audio()) {
      Audio().initAutoPlay((enabled) => {
        syncSoundUI(enabled);
      });
    }

    if (soundBtn) {
      soundBtn.addEventListener('click', (e) => {
        const playing = Audio() ? Audio().toggle() : false;
        syncSoundUI(playing);
        addSweetness(6, e.clientX, e.clientY);
        showBanner(playing ? '🎵 已开启 Woobb 浪漫八音盒与心动触感音效' : '🔇 已静音，点击唱片随时恢复');
      });
    }

    // Web3.0 Mouse-Follow Spotlight Halo (Cached Rect + rAF Throttled — Zero Reflow!)
    if (window.matchMedia('(hover: hover)').matches) {
      $$('.spotlight-card').forEach((card) => {
        let cachedRect = null;
        let rafPending = false;
        let lastX = 0;
        let lastY = 0;

        card.addEventListener('pointerenter', () => {
          cachedRect = card.getBoundingClientRect();
        }, { passive: true });

        card.addEventListener('pointermove', (e) => {
          lastX = e.clientX;
          lastY = e.clientY;
          if (rafPending) return;
          rafPending = true;
          requestAnimationFrame(() => {
            rafPending = false;
            const rect = cachedRect || card.getBoundingClientRect();
            card.style.setProperty('--mx', `${lastX - rect.left}px`);
            card.style.setProperty('--my', `${lastY - rect.top}px`);
          });
        }, { passive: true });

        card.addEventListener('pointerleave', () => {
          cachedRect = null;
        }, { passive: true });
      });
    }

    // Sweetness Meter Pill click
    const meterBtn = $('#sweetMeterBtn');
    if (meterBtn) {
      meterBtn.addEventListener('click', (e) => {
        if (Audio()) Audio().playChime(state.chimeStep++);
        if (state.sweetness >= 100) {
          if (FX()) FX().celebrationRain(2600);
          showBanner('✨ 满级偏爱返场！再下一次草莓流星雨~');
        } else {
          addSweetness(5, e.clientX, e.clientY);
          showBanner(`💗 当前心动甜度 ${state.sweetness}%，继续互动集满 100% 解锁彩蛋！`);
        }
      });
    }

    // Mobile Menu
    const mobileBtn = $('#mobileMenuBtn');
    const mobileDrawer = $('#mobileDrawer');
    if (mobileBtn && mobileDrawer) {
      mobileBtn.addEventListener('click', () => {
        const open = mobileDrawer.classList.toggle('open');
        mobileBtn.setAttribute('aria-expanded', String(open));
        mobileDrawer.setAttribute('aria-hidden', String(!open));
      });
      $$('a', mobileDrawer).forEach((link) => {
        link.addEventListener('click', () => {
          mobileDrawer.classList.remove('open');
          mobileBtn.setAttribute('aria-expanded', 'false');
          mobileDrawer.setAttribute('aria-hidden', 'true');
        });
      });
    }

    // Global gentle click sparkle
    document.addEventListener('pointerdown', (e) => {
      if (e.target.closest('canvas.scratch-canvas')) return;
      if (FX()) FX().burst(e.clientX, e.clientY, 8);
    }, { passive: true });
  }

  /* ------------------------------------------------------------------------
     2. Custom Magnetic Cursor (Desktop Pointer — Event-Driven, Zero Idle Loop!)
     ------------------------------------------------------------------------ */
  function initCustomCursor() {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const dot = $('#cursorDot');
    const ring = $('#cursorRing');
    if (!dot || !ring) return;

    let mouseX = -100, mouseY = -100;
    let ringX = -100, ringY = -100;
    let visible = false;
    let rafId = null;
    let lastEl = null;

    function tickCursor() {
      ringX += (mouseX - ringX) * 0.22;
      ringY += (mouseY - ringY) * 0.22;
      dot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0)`;
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;

      if (Math.abs(mouseX - ringX) > 0.35 || Math.abs(mouseY - ringY) > 0.35) {
        rafId = requestAnimationFrame(tickCursor);
      } else {
        ringX = mouseX;
        ringY = mouseY;
        ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0)`;
        rafId = null;
      }
    }

    document.addEventListener('pointermove', (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!visible) {
        visible = true;
        ringX = mouseX;
        ringY = mouseY;
        dot.style.opacity = '1';
        ring.style.opacity = '1';
      }

      if (rafId === null) {
        rafId = requestAnimationFrame(tickCursor);
      }

      if (e.target !== lastEl) {
        lastEl = e.target;
        const target = e.target.closest('[data-cursor], a, button');
        const label = target ? target.getAttribute('data-cursor') : '';
        if (label) {
          ring.textContent = label;
          ring.classList.add('has-label', 'is-hover');
        } else if (target) {
          ring.textContent = '';
          ring.classList.remove('has-label');
          ring.classList.add('is-hover');
        } else {
          ring.textContent = '';
          ring.classList.remove('has-label', 'is-hover');
        }
      }
    }, { passive: true });

    document.addEventListener('pointerdown', () => ring.classList.add('is-down'));
    document.addEventListener('pointerup', () => ring.classList.remove('is-down'));
    window.addEventListener('scroll', () => {
      lastEl = null;
      ring.textContent = '';
      ring.classList.remove('has-label', 'is-hover');
    }, { passive: true });
    document.addEventListener('mouseleave', () => {
      visible = false;
      lastEl = null;
      dot.style.opacity = '0';
      ring.style.opacity = '0';
    });
  }

  /* ------------------------------------------------------------------------
     3. Scroll Reveal Choreography + Active Nav Highlight
     ------------------------------------------------------------------------ */
  function initScrollReveal() {
    const els = $$('.reveal');
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -30px 0px' });

    els.forEach((el) => observer.observe(el));

    // Active section indicator in floating nav
    const sections = $$('main section[id]');
    const navLinks = $$('.nav-links a');
    const navObs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const id = entry.target.id;
          navLinks.forEach((a) => a.classList.toggle('active', a.getAttribute('href') === `#${id}`));
        }
      });
    }, { threshold: 0.35 });
    sections.forEach((s) => navObs.observe(s));
  }

  /* ------------------------------------------------------------------------
     4. Hero Dynamic Typewriter + 3D Stage Tilt + Dual-Heartbeat Resonance
     ------------------------------------------------------------------------ */
  function initHero() {
    // Rotating sweet sub-phrases
    const phrases = [
      'Woo Baby — 追逐你，宠爱你，偏爱明目张胆',
      '把日常的晚风与草莓，都悄悄打包寄给你',
      '心跳同频到 131.4 BPM，是只属于我们的暗号',
      '今天也在认真喜欢你，明天也会继续追你'
    ];
    const typedEl = $('#heroTypedText');
    if (typedEl) {
      let pIdx = 0;
      let cIdx = phrases[0].length;
      let deleting = false;

      setTimeout(function tick() {
        const current = phrases[pIdx];
        if (!deleting) {
          cIdx += 1;
          typedEl.textContent = current.slice(0, cIdx);
          if (cIdx >= current.length) {
            deleting = true;
            setTimeout(tick, 2400);
            return;
          }
          setTimeout(tick, 70);
        } else {
          cIdx -= 1;
          typedEl.textContent = current.slice(0, cIdx);
          if (cIdx <= 0) {
            deleting = false;
            pIdx = (pIdx + 1) % phrases.length;
            setTimeout(tick, 320);
            return;
          }
          setTimeout(tick, 34);
        }
      }, 2600);
    }

    // Subtle 3D Tilt for Hero Stage Card (Desktop, Cached Rect + rAF Gated)
    const stageCard = $('#heroStageCard');
    if (stageCard && window.matchMedia('(hover: hover)').matches) {
      let stageRect = null;
      let tiltPending = false;
      let tx = 0, ty = 0;

      stageCard.addEventListener('pointerenter', () => {
        stageRect = stageCard.getBoundingClientRect();
      }, { passive: true });

      stageCard.addEventListener('pointermove', (e) => {
        tx = e.clientX;
        ty = e.clientY;
        if (tiltPending) return;
        tiltPending = true;
        requestAnimationFrame(() => {
          tiltPending = false;
          const rect = stageRect || stageCard.getBoundingClientRect();
          const nx = (tx - rect.left) / rect.width - 0.5;
          const ny = (ty - rect.top) / rect.height - 0.5;
          stageCard.style.transform = `rotateY(${(nx * 9).toFixed(2)}deg) rotateX(${(-ny * 9).toFixed(2)}deg)`;
        });
      }, { passive: true });

      stageCard.addEventListener('pointerleave', () => {
        stageRect = null;
        stageCard.style.transform = 'rotateY(0deg) rotateX(0deg)';
      }, { passive: true });
    }

    // Clickable Floating Stickers
    const whisperBox = $('#resonanceWhisper');
    $$('.floating-sticker').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const msg = btn.getAttribute('data-sticker-msg');
        if (whisperBox && msg) {
          whisperBox.textContent = msg;
          whisperBox.style.transform = 'scale(1.04)';
          setTimeout(() => { whisperBox.style.transform = 'scale(1)'; }, 260);
        }
        if (Audio()) Audio().playPop(1.1);
        addSweetness(6, e.clientX, e.clientY);
      });
    });

    // Dual-Heartbeat Press-and-Hold Resonance Crystal
    const crystalBtn = $('#heartCrystalBtn');
    const arena = $('#resonanceArena');
    const progressArc = $('#crystalProgressArc');
    const bpmEl = $('#bpmReadout');
    const crystalLabel = $('#crystalLabel');
    const vignette = $('#heartbeatVignette');
    const silkPath = $('#silkThreadPath');

    if (!crystalBtn || !arena) return;

    const circumference = 427;
    const whispers = [
      '💞 同频成功！131.4 BPM —— 这颗心只为你跳过速！',
      '🍓 追与贝已锁定同一轨道，今日份偏爱自动续期！',
      '✨ 检测到满格心动：快截图发给那个让你心跳加速的人！',
      '💌 心跳暗号已接通：无论多远，我都在朝你奔赴。'
    ];

    let charging = false;
    let progress = 0;
    let rafId = null;
    let lastBeatTime = 0;
    let completedThisHold = false;
    let threadPhase = 0;
    let heroVisible = true;
    let lastThreadTick = 0;

    let threadRafId = null;

    function startThreadLoop() {
      if (threadRafId !== null || !heroVisible) return;
      threadRafId = requestAnimationFrame(animateThread);
    }

    function stopThreadLoop() {
      if (threadRafId !== null) {
        cancelAnimationFrame(threadRafId);
        threadRafId = null;
      }
    }

    if ('IntersectionObserver' in window && stageCard) {
      const visObs = new IntersectionObserver((entries) => {
        heroVisible = entries[0]?.isIntersecting ?? true;
        if (heroVisible) startThreadLoop();
        else stopThreadLoop();
      }, { threshold: 0.05 });
      visObs.observe(stageCard);
    }

    function animateThread(now) {
      threadRafId = null;
      if (!heroVisible) return;
      if (!document.hidden && !document.body.classList.contains('modal-open')) {
        const minInterval = charging ? 16 : 45;
        if (now - lastThreadTick >= minInterval) {
          lastThreadTick = now;
          threadPhase += charging ? 0.16 : 0.08;
          const amp = charging ? 28 : 14;
          const cy = 140 + Math.sin(threadPhase) * amp;
          const startX = charging ? 105 : 48;
          const startY = charging ? 110 : 72;
          const endX = charging ? 275 : 332;
          const endY = charging ? 168 : 208;
          if (silkPath) {
            silkPath.setAttribute('d', `M ${startX} ${startY} Q 190 ${cy.toFixed(1)} ${endX} ${endY}`);
          }
        }
      }
      threadRafId = requestAnimationFrame(animateThread);
    }
    startThreadLoop();

    function updateProgressUI() {
      const bpm = 72 + (131.4 - 72) * progress;
      if (bpmEl) bpmEl.textContent = bpm.toFixed(1);
      if (progressArc) {
        progressArc.style.strokeDashoffset = String(circumference * (1 - progress));
      }
    }

    function stepCharge(now) {
      if (charging) {
        progress = Math.min(1, progress + 0.0115);
        updateProgressUI();

        const beatInterval = 640 - progress * 290;
        if (now - lastBeatTime > beatInterval) {
          lastBeatTime = now;
          if (Audio()) Audio().playHeartbeat(progress);
        }

        if (progress >= 1 && !completedThisHold) {
          completedThisHold = true;
          const rect = crystalBtn.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          if (Audio()) Audio().playCelebrate(1);
          if (FX()) FX().celebrationRain(1800);
          if (whisperBox) {
            whisperBox.textContent = whispers[Math.floor(Math.random() * whispers.length)];
          }
          if (crystalLabel) crystalLabel.textContent = '同频达成!';
          addSweetness(18, cx, cy);
        }
        rafId = requestAnimationFrame(stepCharge);
      } else if (progress > 0) {
        progress = Math.max(0, progress - 0.025);
        updateProgressUI();
        rafId = requestAnimationFrame(stepCharge);
      } else {
        if (crystalLabel) crystalLabel.textContent = '长按同频';
      }
    }

    function startHold(e) {
      e.preventDefault();
      if (charging) return;
      charging = true;
      completedThisHold = false;
      lastBeatTime = 0;
      arena.classList.add('charging');
      crystalBtn.classList.add('charging');
      if (stageCard) stageCard.classList.add('charging');
      if (vignette) vignette.classList.add('active');
      if (crystalLabel) crystalLabel.textContent = '正在同频...';
      if (whisperBox) whisperBox.textContent = '💓 别松手…正在把“追”与“贝”的心跳连成一线…';
      if (Audio()) Audio().playHeartbeat(0.35);
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(stepCharge);
    }

    function endHold() {
      if (!charging) return;
      charging = false;
      arena.classList.remove('charging');
      crystalBtn.classList.remove('charging');
      if (stageCard) stageCard.classList.remove('charging');
      if (vignette) vignette.classList.remove('active');
      if (!completedThisHold && progress > 0.25 && whisperBox) {
        whisperBox.textContent = '差一点就 131.4 BPM 啦！再多按住两秒钟试试 💗';
        addSweetness(5);
      }
    }

    crystalBtn.addEventListener('pointerdown', startHold);
    window.addEventListener('pointerup', endHold);
    window.addEventListener('pointercancel', endHold);
  }

  /* ------------------------------------------------------------------------
     5. Chapter 2: Woo Philosophy Squish Cards
     ------------------------------------------------------------------------ */
  function initPhilosophyCards() {
    $$('.woo-card').forEach((card, idx) => {
      card.addEventListener('click', (e) => {
        card.classList.add('popped');
        card.style.transform = 'scale(0.95)';
        setTimeout(() => { card.style.transform = ''; }, 170);
        clearTimeout(card._popTimer);
        card._popTimer = setTimeout(() => card.classList.remove('popped'), 2100);

        if (Audio()) Audio().playChime(idx * 2);
        addSweetness(8, e.clientX, e.clientY);
      });
    });
  }

  /* ------------------------------------------------------------------------
     6. Chapter 3: Playground Tabs + Gacha + Dodging Confession + Boba & Scratch
     ------------------------------------------------------------------------ */
  function switchPlaygroundTab(tabName) {
    $$('.play-tab-btn').forEach((btn) => {
      const active = btn.getAttribute('data-tab') === tabName;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', String(active));
    });
    $$('.playground-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `panel-${tabName}`);
    });
    if (tabName === 'coupons') {
      requestAnimationFrame(() => initScratchCards(false));
    }
  }

  function initPlaygroundTabs() {
    $$('.play-tab-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const tab = btn.getAttribute('data-tab');
        switchPlaygroundTab(tab);
        if (Audio()) Audio().playPop(1.05);
        addSweetness(4, e.clientX, e.clientY);
      });
    });

    // Scenarios Jump Cards
    $$('.scenario-card').forEach((card) => {
      card.addEventListener('click', () => {
        const tab = card.getAttribute('data-jump-tab');
        const targetSel = card.getAttribute('data-jump-target');
        if (tab) switchPlaygroundTab(tab);
        const target = targetSel ? $(targetSel) : null;
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        if (Audio()) Audio().playChime(state.chimeStep++);
      });
    });
  }

  /* --- Toy A: Date Gacha Capsule Machine --- */
  const DATE_IDEAS = [
    { mood: 'sweet', moodLabel: '🍓 热恋撒糖', code: '0520', title: '傍晚去吹海风 + 分吃同一支草莓甜筒 🍓', desc: '挑一个橘子汽水色的黄昏，沿着河畔或海边慢慢走，猜拳决定谁吃最后一口脆筒，顺便拍一张风吹乱头发的合影。', tags: ['甜度 98%', '温柔预算', '约 2 小时'] },
    { mood: 'crush', moodLabel: '🌸 暧昧升温', code: '0214', title: '去拍四格复古大头贴 + 互选一件小礼物 📸', desc: '在狭窄可爱的自拍亭里肩并肩比心，定格四个搞怪又脸红的瞬间；再去杂货铺互相挑一份 50 元以内的小惊喜。', tags: ['自然拉近距离', '出片率 100%', '约 1.5 小时'] },
    { mood: 'cozy', moodLabel: '🛋️ 宅家黏糊', code: '0777', title: '雨天沙发重看老电影 + 手冲棉花糖热可可 ☕', desc: '拉上窗帘点一盏暖黄小夜灯，共用一条柔软毛毯，烤一颗融化拉丝的棉花糖，边看经典爱情片边偷偷牵手。', tags: ['治愈满分', '零出门压力', '一整晚'] },
    { mood: 'night', moodLabel: '🌙 浪漫微醺', code: '1314', title: '深夜压马路数路灯 + 便利店关东煮约会 🏮', desc: '避开白天喧闹，踩着影子慢慢走过城市街角，买两杯热饮分着喝，约定在红灯亮起时必须认真对视三秒。', tags: ['氛围感封神', '深夜专属', '约 1.5 小时'] },
    { mood: 'crush', moodLabel: '🌸 暧昧升温', code: '0314', title: '书店寻宝游戏：给对方挑一本写满便利贴的书 📚', desc: '各自用 20 分钟挑一本想送给对方的书，在扉页偷偷夹进一张写着“为什么想送你”的手写纸条，交换着看。', tags: ['文艺微甜', '不尴尬', '约 2 小时'] },
    { mood: 'sweet', moodLabel: '🍓 热恋撒糖', code: '0999', title: '一起去 DIY 草莓奶油小蛋糕 🍰', desc: '系上情侣围裙一起打发淡奶油，在蛋糕上画对方的 Q 版小头像，哪怕画歪了也要笑着合影留念再吃光。', tags: ['互动拉满', '双倍甜蜜', '约 2.5 小时'] },
    { mood: 'cozy', moodLabel: '🛋️ 宅家黏糊', code: '0418', title: '厨房盲盒大作战：合作做一顿双人简餐 🍳', desc: '一起逛超市买食材，一个洗菜一个切水果，放着轻快的歌单，把平凡的一顿晚饭变成两个人的私房餐厅。', tags: ['烟火浪漫', '默契升级', '约 2 小时'] },
    { mood: 'night', moodLabel: '🌙 浪漫微醺', code: '1122', title: '天台或山顶看城市夜景 + 共享一副蓝牙耳机 🎧', desc: '一人戴一只耳机，播放互相收藏的宝藏歌单，在晚风里聊小时候的糗事和对未来最天马行空的愿望。', tags: ['心动狙击', '私藏歌单', '约 1.5 小时'] },
    { mood: 'sweet', moodLabel: '🍓 热恋撒糖', code: '0808', title: '去游乐园坐日落时的摩天轮 🎡', desc: '算准夕阳西下的时间坐进观景舱，当轿厢升到最高点、整座城市泛起粉紫色晚霞时，认真说出那句偏爱。', tags: ['经典仪式感', '粉紫晚霞', '半天'] },
    { mood: 'crush', moodLabel: '🌸 暧昧升温', code: '0612', title: '去猫咪咖啡馆撸软乎乎的小猫 🐾', desc: '看对方被毛茸茸小猫包围时卸下防备笑出声的样子，顺理成章抓拍几张超可爱的侧颜发给 TA。', tags: ['破冰神器', '软萌治愈', '约 1.5 小时'] }
  ];

  function initGachaMachine() {
    const machine = $('#gachaMachine');
    const knobBtn = $('#gachaSpinBtn');
    const pullBtn = $('#gachaPullBtn');
    const dropped = $('#droppedCapsule');
    const ticket = $('#dateTicket');
    const stamp = $('#ticketStamp');
    const stampBtn = $('#stampTicketBtn');
    const attachBtn = $('#attachTicketBtn');

    if (!machine) return;
    state.currentDateIdea = DATE_IDEAS[0];

    // Mood filter pills
    $$('.mood-pill', $('#gachaMoodPills')).forEach((pill) => {
      pill.addEventListener('click', () => {
        $$('.mood-pill', $('#gachaMoodPills')).forEach((p) => p.classList.remove('active'));
        pill.classList.add('active');
        state.currentMood = pill.getAttribute('data-mood') || 'all';
        if (Audio()) Audio().playPop(1.1);
      });
    });

    let spinning = false;
    function spinGacha(e) {
      if (spinning) return;
      spinning = true;
      if (stamp) stamp.classList.remove('stamped');
      if (dropped) dropped.classList.remove('show');
      machine.classList.add('shaking');
      if (knobBtn) knobBtn.classList.add('spinning');
      if (Audio()) Audio().playGachaSpin();

      const pool = state.currentMood === 'all'
        ? DATE_IDEAS
        : DATE_IDEAS.filter((d) => d.mood === state.currentMood);

      let next = pool[Math.floor(Math.random() * pool.length)];
      if (pool.length > 1 && next === state.currentDateIdea) {
        next = pool[(pool.indexOf(next) + 1) % pool.length];
      }
      state.currentDateIdea = next;

      setTimeout(() => {
        machine.classList.remove('shaking');
        if (knobBtn) knobBtn.classList.remove('spinning');
        if (dropped) dropped.classList.add('show');

        // Render ticket
        $('#ticketCode').textContent = `WOOBB DATE TICKET #${next.code}`;
        $('#ticketMoodLabel').textContent = next.moodLabel;
        $('#ticketTitle').textContent = next.title;
        $('#ticketDesc').textContent = next.desc;
        $('#ticketTags').innerHTML = next.tags.map((t) => `<span>${t}</span>`).join('');

        if (ticket) {
          ticket.classList.remove('reveal-pop');
          void ticket.offsetWidth;
          ticket.classList.add('reveal-pop');
        }

        if (Audio()) Audio().playChime(state.chimeStep++);
        const rect = ticket ? ticket.getBoundingClientRect() : null;
        addSweetness(10, e ? e.clientX : rect?.left + 120, e ? e.clientY : rect?.top + 80);
        spinning = false;
      }, 720);
    }

    if (knobBtn) knobBtn.addEventListener('click', spinGacha);
    if (pullBtn) pullBtn.addEventListener('click', spinGacha);

    if (stampBtn) {
      stampBtn.addEventListener('click', (e) => {
        if (stamp) stamp.classList.add('stamped');
        if (Audio()) Audio().playCelebrate(0.9);
        addSweetness(12, e.clientX, e.clientY);
        showBanner(`💕 已盖章锁定约会：${state.currentDateIdea.title}`);
      });
    }

    if (attachBtn) {
      attachBtn.addEventListener('click', (e) => {
        const promiseInput = $('#letterPromise');
        if (promiseInput && state.currentDateIdea) {
          promiseInput.value = `🎫 约定：${state.currentDateIdea.title}`;
          promiseInput.dispatchEvent(new Event('input'));
        }
        if (Audio()) Audio().playPop(1.2);
        addSweetness(8, e.clientX, e.clientY);
        showBanner('💌 已把这份约会提案装进你的 3D 火漆情书！');
        const studio = $('#studio');
        if (studio) studio.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }

  /* --- Toy B: Dodging "No" Confession Arena + Eye-Tracking Bear --- */
  function initConfessionArena() {
    const arena = $('#confessionArena');
    const questionInput = $('#confessQuestionInput');
    const heading = $('#confessHeading');
    const reaction = $('#confessReaction');
    const yesBtn = $('#yesLoveBtn');
    const noBtn = $('#noDodgeBtn');
    const mascotWrap = $('#mascotWrap');
    const pupilL = $('#pupilLeft');
    const pupilR = $('#pupilRight');
    const mouth = $('#mascotMouth');

    if (!arena || !yesBtn || !noBtn) return;

    const dodgeTexts = [
      '点不到我啦~ 😜',
      '真的忍心点拒绝嘛 🥺',
      '手滑了吧！选粉色那个~',
      '小云熊都要委屈哭啦 😿',
      '好啦别追我了，快答应吧 💗',
      '这个按钮已经长腿跑路啦 🏃'
    ];
    let dodgeCount = 0;

    if (questionInput && heading) {
      questionInput.addEventListener('input', () => {
        heading.textContent = questionInput.value.trim() || '愿意一直做我的小宝贝吗？';
      });
    }

    // Eye tracking
    arena.addEventListener('pointermove', (e) => {
      if (!pupilL || !pupilR) return;
      const rect = mascotWrap.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = Math.max(-4, Math.min(4, (e.clientX - cx) / 38));
      const dy = Math.max(-3.5, Math.min(3.5, (e.clientY - cy) / 38));
      pupilL.setAttribute('cx', String(69 + dx));
      pupilL.setAttribute('cy', String(82 + dy));
      pupilR.setAttribute('cx', String(115 + dx));
      pupilR.setAttribute('cy', String(82 + dy));
    }, { passive: true });

    function dodgeNoButton(e) {
      if (e) e.preventDefault();
      dodgeCount += 1;

      const arenaRect = arena.getBoundingClientRect();
      const btnW = noBtn.offsetWidth || 130;
      const btnH = noBtn.offsetHeight || 48;
      const pad = 18;
      const maxX = Math.max(pad, arenaRect.width - btnW - pad);
      const maxY = Math.max(pad, arenaRect.height - btnH - pad);

      // Pick a playful spot away from center top mascot
      const nextX = pad + Math.random() * (maxX - pad);
      const nextY = Math.max(150, pad + Math.random() * (maxY - pad));

      noBtn.classList.add('dodging');
      noBtn.style.left = `${nextX}px`;
      noBtn.style.top = `${nextY}px`;
      noBtn.textContent = dodgeTexts[(dodgeCount - 1) % dodgeTexts.length];

      // Grow the "Yes" button juicier each dodge!
      const yesScale = Math.min(1.42, 1 + dodgeCount * 0.08);
      yesBtn.style.transform = `scale(${yesScale})`;

      // Sad puppy mouth on bear
      if (mouth) mouth.setAttribute('d', 'M80 107 Q90 98 100 107');
      if (reaction) {
        reaction.textContent = dodgeCount >= 4
          ? '别挣扎啦～拒绝按钮已经认输，快点旁边闪闪发光的「愿意」吧 💗'
          : `小云熊眨巴眼看着你…（拒绝按钮已逃跑 ${dodgeCount} 次 🙈）`;
      }

      if (Audio()) Audio().playPop(0.82 + Math.min(0.6, dodgeCount * 0.07));
      addSweetness(5);
    }

    noBtn.addEventListener('pointerenter', dodgeNoButton);
    noBtn.addEventListener('click', dodgeNoButton);

    yesBtn.addEventListener('pointerenter', () => {
      if (mouth) mouth.setAttribute('d', 'M78 99 Q90 113 102 99');
    });

    yesBtn.addEventListener('click', (e) => {
      if (mascotWrap) mascotWrap.classList.add('happy');
      if (mouth) mouth.setAttribute('d', 'M76 98 Q90 116 104 98');
      noBtn.style.display = 'none';
      yesBtn.style.transform = 'scale(1.12)';
      yesBtn.innerHTML = '<span>💞 双向奔赴达成！再放一次烟花 ✨</span>';
      if (reaction) {
        reaction.textContent = '🎉 耶！！WOOBB 追贝认证：从此以后的每一个日落和甜品都只属于你们！';
      }
      if (Audio()) Audio().playCelebrate(1.15);
      if (FX()) FX().celebrationRain(2600);
      addSweetness(22, e.clientX, e.clientY);
      showBanner('💞 告白成功！快把这一刻截图发给 TA 吧~');
    });
  }

  /* --- Toy C: 520% Sugar Boba Slider + Real Canvas Scratch-Off Coupons --- */
  const COUPON_POOL = [
    { emoji: '🤗', title: '随时随地紧紧拥抱券', desc: '无需理由 · 立即生效 · 无限续杯' },
    { emoji: '🍓', title: '免单甜品奶茶投喂特权', desc: '今天想喝哪一杯，立刻安排配送' },
    { emoji: '🪄', title: '生气一键哄好绝对免死金牌', desc: '出示本券立刻认错贴贴 · 永不过期' },
    { emoji: '🎬', title: '周末私人点播电影夜特权', desc: '片单你定，零食和肩膀我全包' },
    { emoji: '💆', title: '专属肩颈揉揉放松 20 分钟', desc: '累了就亮出这张券，马上营业' },
    { emoji: '🌙', title: '睡前连麦讲晚安故事券', desc: '温柔哄睡服务，直到你先说晚安' },
    { emoji: '📸', title: '毫无怨言专属摄影师一天', desc: '帮拍 100 张直到你满意为止！' },
    { emoji: '🍰', title: '零点限定愿望实现券', desc: '写下任何合理的小心愿，我来搞定' }
  ];

  function initBobaSlider() {
    const slider = $('#sugarRange');
    const liquid = $('#bobaLiquid');
    const readout = $('#sugarReadout');
    const quote = $('#sugarQuote');
    if (!slider || !liquid || !readout || !quote) return;

    let hit520 = false;

    function updateSugar(val) {
      const pct = Number(val);
      const heightPct = Math.min(92, 26 + ((pct - 30) / 490) * 66);
      liquid.style.height = `${heightPct}%`;

      if (pct < 80) {
        liquid.style.background = 'linear-gradient(180deg, #ffd8e4 0%, #ffb3c6 100%)';
        readout.textContent = `${pct}% · 微醺三分糖`;
        quote.textContent = '“像刚刚加好友那晚，小心翼翼又忍不住多看两眼。”';
      } else if (pct < 200) {
        liquid.style.background = 'linear-gradient(180deg, #ffb3c6 0%, #ff7597 100%)';
        readout.textContent = `${pct}% · 全糖去冰`;
        quote.textContent = '“别人问我喜欢什么口味，我只记得你笑起来最甜。”';
      } else if (pct < 400) {
        liquid.style.background = 'linear-gradient(180deg, #ff8fab 0%, #ff5c8a 100%)';
        readout.textContent = `${pct}% · 双倍草莓厚乳`;
        quote.textContent = '“想把世界上所有的温柔都捏成奶盖，只盖在你头上。”';
      } else {
        liquid.style.background = 'linear-gradient(180deg, #ff5c8a 0%, #ff9a76 100%)';
        readout.textContent = `${pct}% · 甜度超标警告！`;
        quote.textContent = '“警告：对你的喜欢已突破 520% 糖度阈值，建议立刻贴贴！”';
      }

      if (pct >= 520 && !hit520) {
        hit520 = true;
        if (Audio()) Audio().playCelebrate(0.95);
        const rect = slider.getBoundingClientRect();
        addSweetness(14, rect.right - 20, rect.top);
        showBanner('🧋 520% 满糖达成！你是世界第一甜的小宝贝~');
      } else if (pct < 500) {
        hit520 = false;
      }
    }

    slider.addEventListener('input', () => {
      updateSugar(slider.value);
      if (Audio()) Audio().playPop(0.85 + (Number(slider.value) / 520) * 0.55);
    });
    updateSugar(slider.value);
  }

  function initScratchCards(shuffleCoupons = false) {
    const cards = $$('.scratch-card');
    if (!cards.length) return;

    if (shuffleCoupons) {
      const shuffled = [...COUPON_POOL].sort(() => Math.random() - 0.5).slice(0, 3);
      cards.forEach((card, i) => {
        const item = shuffled[i];
        card.classList.remove('revealed');
        $('.scratch-emoji', card).textContent = item.emoji;
        $('.scratch-prize strong', card).textContent = item.title;
        $('.scratch-prize small', card).textContent = item.desc;
      });
    }

    cards.forEach((card) => {
      const canvas = $('canvas.scratch-canvas', card);
      if (!canvas) return;
      const rect = card.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      // Avoid re-coating already active & unshuffled canvases
      if (!shuffleCoupons && canvas.dataset.ready === '1') return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(rect.width * dpr);
      canvas.height = Math.floor(rect.height * dpr);
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Paint rose-gold metallic foil
      const grad = ctx.createLinearGradient(0, 0, rect.width, rect.height);
      grad.addColorStop(0, '#f7b2c4');
      grad.addColorStop(0.35, '#ffd8c2');
      grad.addColorStop(0.68, '#ff9eb8');
      grad.addColorStop(1, '#f4a4be');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, rect.width, rect.height);

      // Subtle diagonal shimmer lines
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 10;
      for (let x = -40; x < rect.width + 60; x += 36) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + 28, rect.height);
        ctx.stroke();
      }

      // Foil instruction text (adapts nicely to vertical tarot vs horizontal strip cards)
      ctx.fillStyle = 'rgba(98, 30, 58, 0.88)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (rect.height > 170) {
        ctx.font = '700 22px "Quicksand", "Noto Sans SC", sans-serif';
        ctx.fillText('✨', rect.width / 2, rect.height / 2 - 34);
        ctx.font = '700 15px "Quicksand", "Noto Sans SC", sans-serif';
        ctx.fillText('按住刮开玫瑰金涂层', rect.width / 2, rect.height / 2 + 2);
        ctx.font = '600 13px "Quicksand", "Noto Sans SC", sans-serif';
        ctx.fillStyle = 'rgba(98, 30, 58, 0.68)';
        ctx.fillText('解锁专属宠爱兑换券', rect.width / 2, rect.height / 2 + 28);
      } else {
        ctx.font = '700 14px "Quicksand", "Noto Sans SC", sans-serif';
        ctx.fillText('✨ 按住刮开玫瑰金涂层 · 领取宠爱券 ✨', rect.width / 2, rect.height / 2);
      }

      canvas.dataset.ready = '1';
      let scratching = false;
      let strokes = 0;

      const scratchAt = (clientX, clientY) => {
        if (card.classList.contains('revealed')) return;
        const r = canvas.getBoundingClientRect();
        const x = clientX - r.left;
        const y = clientY - r.top;

        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.arc(x, y, 22, 0, Math.PI * 2);
        ctx.fill();

        strokes += 1;
        if (strokes % 10 === 0) {
          checkRevealPercent();
        }
      };

      const checkRevealPercent = () => {
        if (card.classList.contains('revealed')) return;
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let cleared = 0;
        const step = 32; // fast sampling
        let sampled = 0;
        for (let i = 3; i < imgData.length; i += 4 * step) {
          sampled += 1;
          if (imgData[i] < 40) cleared += 1;
        }
        if (sampled > 0 && cleared / sampled > 0.36) {
          card.classList.add('revealed');
          const r = card.getBoundingClientRect();
          if (Audio()) Audio().playCelebrate(0.8);
          addSweetness(12, r.left + r.width / 2, r.top + r.height / 2);
          showBanner(`🎁 刮出宠爱券：「${$('.scratch-prize strong', card).textContent}」`);
        }
      };

      if (!canvas.dataset.bound) {
        canvas.dataset.bound = '1';
        canvas.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          scratching = true;
          document.body.classList.add('is-scratching');
          try { canvas.setPointerCapture(e.pointerId); } catch { /* ignore */ }
          scratchAt(e.clientX, e.clientY);
          if (Audio()) Audio().playPop(1.2);
        });
        canvas.addEventListener('pointermove', (e) => {
          if (!scratching) return;
          e.preventDefault();
          scratchAt(e.clientX, e.clientY);
        });
        const stop = () => {
          if (scratching) {
            scratching = false;
            document.body.classList.remove('is-scratching');
            checkRevealPercent();
          }
        };
        canvas.addEventListener('pointerup', stop);
        canvas.addEventListener('pointercancel', stop);
      }
    });
  }

  function bindScratchReset() {
    const resetBtn = $('#resetScratchBtn');
    if (resetBtn) {
      resetBtn.addEventListener('click', (e) => {
        $$('.scratch-canvas').forEach((c) => { c.dataset.ready = '0'; });
        initScratchCards(true);
        if (Audio()) Audio().playGachaSpin();
        addSweetness(6, e.clientX, e.clientY);
      });
    }

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const panel = $('#panel-coupons');
        if (panel && panel.classList.contains('active')) {
          $$('.scratch-card:not(.revealed) .scratch-canvas').forEach((c) => { c.dataset.ready = '0'; });
          initScratchCards(false);
        }
      }, 200);
    });
  }

  /* ------------------------------------------------------------------------
     7. Chapter 4: 3D Wax-Seal Love Letter Studio + Share URL + HD Postcard
     ------------------------------------------------------------------------ */
  const LETTER_INSPIRATIONS = [
    '遇见你之后，连便利店的草莓牛奶和晚风都变得偏甜。我想把今天份的好运、晚霞和全部偏爱都装进这封火漆信里，认真交到你手心。',
    '全世界有八十亿人，可只有你发来“在干嘛”的时候，我的屏幕才会亮起粉红色的光。以后也请继续做我明目张胆的偏爱吧。',
    '我不擅长说太宏大的誓言，但我记得你爱喝三分糖去冰，记得你笑起来左边的梨涡，也想在每个普通的傍晚牵着你慢慢回家。',
    '如果心动有声音，那此刻一定像一整罐冒泡的蜜桃汽水。谢谢你闯进我的日常，让“追贝”变成我最愿意坚持一辈子的浪漫小事。',
    '想和你一起浪费时间：一起等一场橘子色的落日，一起把没看完的电影续上，再把所有细碎的温柔都存进我们的时间胶囊里。'
  ];

  function getLetterData() {
    return {
      to: ($('#letterTo')?.value || '').trim() || '全世界最可爱的小贝',
      from: ($('#letterFrom')?.value || '').trim() || '永远在追你的我',
      body: ($('#letterBody')?.value || '').trim() || LETTER_INSPIRATIONS[0],
      promise: ($('#letterPromise')?.value || '').trim(),
      theme: state.currentTheme
    };
  }

  function syncLetterPreview() {
    const data = getLetterData();
    const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };
    set('#previewTo', data.to);
    set('#previewFrom', data.from);
    set('#previewBody', data.body);
    set('#previewPromise', data.promise || '💌 WOOBB · 永久有效');
    const env = $('#envelopePreview');
    if (env) env.setAttribute('data-theme', data.theme);
  }

  function openUnboxModal(data) {
    const modal = $('#unboxModal');
    if (!modal) return;
    modal.classList.remove('unsealed');
    modal.classList.add('open');
    document.body.classList.add('modal-open');

    $('#unboxFromIntro').textContent = data.from;
    $('#unboxToIntro').textContent = data.to;
    $('#unboxToFinal').textContent = data.to;
    $('#unboxMessageFinal').textContent = data.body;
    $('#unboxFromFinal').textContent = data.from;
    const promiseEl = $('#unboxPromiseFinal');
    if (promiseEl) {
      promiseEl.textContent = data.promise || '';
      promiseEl.style.display = data.promise ? 'block' : 'none';
    }
  }

  function closeUnboxModal() {
    const modal = $('#unboxModal');
    if (!modal) return;
    modal.classList.remove('open');
    document.body.classList.remove('modal-open');
  }

  function exportPostcardPNG(data) {
    const canvas = document.createElement('canvas');
    const W = 1080;
    const H = 1380;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Theme gradients
    const palettes = {
      strawberry: ['#fff5f8', '#ffd8e6', '#ff5c8a'],
      peach: ['#fff7f2', '#ffe0cc', '#ff8559'],
      twilight: ['#f7f2ff', '#ffd9ec', '#b37bff']
    };
    const [bg1, bg2, accent] = palettes[data.theme] || palettes.strawberry;

    // Outer pastel background
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, bg1);
    bgGrad.addColorStop(1, bg2);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Decorative soft bokeh circles
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    [[160, 180, 140], [920, 260, 180], [200, 1200, 160], [900, 1180, 130]].forEach(([x, y, r]) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Main Cream Paper Card
    const pad = 84;
    const cw = W - pad * 2;
    const ch = H - pad * 2;
    ctx.save();
    ctx.shadowColor = 'rgba(232, 62, 112, 0.18)';
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 20;
    ctx.fillStyle = '#fffdf9';
    roundRect(ctx, pad, pad, cw, ch, 48);
    ctx.fill();
    ctx.restore();

    // Dashed inner border
    ctx.strokeStyle = 'rgba(255, 92, 138, 0.34)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 10]);
    roundRect(ctx, pad + 28, pad + 28, cw - 56, ch - 56, 36);
    ctx.stroke();
    ctx.setLineDash([]);

    // Top Wax Seal Emblem
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(W / 2, pad + 112, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 48px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('W', W / 2, pad + 114);

    // Header Subtitle
    ctx.fillStyle = accent;
    ctx.font = '700 24px "Quicksand", "Microsoft YaHei", sans-serif';
    ctx.fillText('WOOBB.COM · 追贝火漆情书明信片', W / 2, pad + 206);

    // Dear line
    ctx.textAlign = 'left';
    ctx.fillStyle = '#3b1929';
    ctx.font = '700 40px "Noto Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`Dear ${data.to}：`, pad + 82, pad + 312);

    // Wrapped Body Text
    ctx.fillStyle = '#582c3f';
    ctx.font = '500 32px "Noto Sans SC", "Microsoft YaHei", sans-serif';
    const maxW = cw - 164;
    let cursorY = pad + 392;
    const lineHeight = 56;
    const paragraphs = data.body.split('\n');
    paragraphs.forEach((para) => {
      let line = '';
      for (const chChar of para) {
        const test = line + chChar;
        if (ctx.measureText(test).width > maxW) {
          ctx.fillText(line, pad + 82, cursorY);
          line = chChar;
          cursorY += lineHeight;
        } else {
          line = test;
        }
      }
      if (line) {
        ctx.fillText(line, pad + 82, cursorY);
        cursorY += lineHeight;
      }
      cursorY += 12;
    });

    // Promise Pill
    if (data.promise) {
      const py = Math.max(cursorY + 36, pad + ch - 310);
      ctx.fillStyle = '#fff0f5';
      roundRect(ctx, pad + 82, py, maxW, 74, 24);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.font = '700 26px "Noto Sans SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(data.promise.slice(0, 32), pad + 110, py + 45);
    }

    // From signature & Footer
    ctx.textAlign = 'right';
    ctx.fillStyle = '#3b1929';
    ctx.font = '700 34px "Noto Sans SC", "Microsoft YaHei", sans-serif';
    ctx.fillText(`爱你的 —— ${data.from}`, pad + cw - 82, pad + ch - 165);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#a67b8e';
    ctx.font = '600 22px "Quicksand", "Microsoft YaHei", sans-serif';
    ctx.fillText('Woo Baby · 把每一秒心动，酿成给你的甜 · woobb.com', W / 2, pad + ch - 82);

    // Trigger download
    const link = document.createElement('a');
    link.download = `woobb-love-card-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function initLetterStudio() {
    ['#letterTo', '#letterFrom', '#letterBody', '#letterPromise'].forEach((sel) => {
      const el = $(sel);
      if (el) el.addEventListener('input', syncLetterPreview);
    });

    // Swatches
    $$('.swatch-btn', $('#themeSwatches')).forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('.swatch-btn', $('#themeSwatches')).forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        state.currentTheme = btn.getAttribute('data-theme') || 'strawberry';
        syncLetterPreview();
        if (Audio()) Audio().playPop(1.1);
      });
    });

    // Random romantic inspiration
    let inspIdx = 0;
    const inspireBtn = $('#inspireLetterBtn');
    if (inspireBtn) {
      inspireBtn.addEventListener('click', (e) => {
        inspIdx = (inspIdx + 1) % LETTER_INSPIRATIONS.length;
        const bodyEl = $('#letterBody');
        if (bodyEl) {
          bodyEl.value = LETTER_INSPIRATIONS[inspIdx];
          syncLetterPreview();
        }
        if (Audio()) Audio().playChime(inspIdx);
        addSweetness(5, e.clientX, e.clientY);
      });
    }

    // 3D Envelope click toggle
    const env = $('#envelopePreview');
    const hint = $('#envelopeHint');
    if (env) {
      const toggleEnvelope = (e) => {
        const opened = env.classList.toggle('opened');
        if (hint) {
          hint.innerHTML = opened
            ? '<span>💌</span><span>信纸已抽出！再次点击信封即可重新封好火漆</span>'
            : '<span>👆</span><span>点一下红粉火漆印章 “W”，体验 3D 丝滑拆信动画</span>';
        }
        if (opened) {
          if (Audio()) Audio().playWaxBreak();
          const r = env.getBoundingClientRect();
          addSweetness(12, e?.clientX || r.left + r.width / 2, e?.clientY || r.top + r.height / 2);
        } else {
          if (Audio()) Audio().playPop(0.9);
        }
      };
      env.addEventListener('click', toggleEnvelope);
      if (hint) {
        hint.addEventListener('click', toggleEnvelope);
      }
    }

    // Generate Shareable URL
    const genBtn = $('#generateLinkBtn');
    const shareToast = $('#shareToast');
    if (genBtn) {
      genBtn.addEventListener('click', async (e) => {
        const data = getLetterData();
        const encoded = encodePayload(data);
        const base = `${location.origin}${location.pathname}`;
        const url = `${base}#woo=${encoded}`;

        // Update URL hash softly so refreshing also previews it if desired
        let copied = false;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(url);
            copied = true;
          }
        } catch {
          copied = false;
        }

        if (shareToast) {
          shareToast.classList.add('show');
          shareToast.innerHTML = copied
            ? `✅ 专属追贝拆信链接已复制到剪贴板！直接发给 TA：<br><span style="opacity:0.8;font-weight:500;">${url.slice(0, 96)}${url.length > 96 ? '...' : ''}</span>`
            : `🔗 已为你生成专属追贝拆信链接（长按复制发给 TA）：<br><span style="user-select:all;font-weight:500;">${url}</span>`;
        }

        if (Audio()) Audio().playCelebrate(0.95);
        addSweetness(15, e.clientX, e.clientY);
        showBanner('🔗 火漆封印完成！把专属告白链接发给你的小宝贝吧 💌');
      });
    }

    // Preview Receiver Unboxing Modal
    const previewBtn = $('#previewUnboxBtn');
    if (previewBtn) {
      previewBtn.addEventListener('click', () => {
        if (Audio()) Audio().playPop(1.1);
        openUnboxModal(getLetterData());
      });
    }

    // Export High-Res Postcard PNG
    const exportBtn = $('#exportCardBtn');
    if (exportBtn) {
      exportBtn.addEventListener('click', (e) => {
        exportPostcardPNG(getLetterData());
        if (Audio()) Audio().playCelebrate(0.85);
        addSweetness(12, e.clientX, e.clientY);
        showBanner('🖼️ 高清追贝情书明信片已生成下载！');
      });
    }

    // Unbox Modal Controls
    const modal = $('#unboxModal');
    const openSealBtn = $('#unboxOpenSealBtn');
    const closeBtn = $('#unboxCloseBtn');
    const acceptBtn = $('#acceptLoveBtn');
    const exploreBtn = $('#unboxExploreBtn');

    if (openSealBtn && modal) {
      openSealBtn.addEventListener('click', (e) => {
        modal.classList.add('unsealed');
        if (Audio()) Audio().playWaxBreak();
        if (FX()) FX().celebrationRain(2600);
        addSweetness(20, e.clientX, e.clientY);
      });
    }

    if (acceptBtn) {
      acceptBtn.addEventListener('click', (e) => {
        if (Audio()) Audio().playCelebrate(1.15);
        if (FX()) FX().celebrationRain(3000);
        acceptBtn.innerHTML = '<span>💖 已甜甜蜜蜜收进心里！</span>';
        addSweetness(15, e.clientX, e.clientY);
      });
    }

    if (closeBtn) closeBtn.addEventListener('click', closeUnboxModal);
    if (exploreBtn) exploreBtn.addEventListener('click', closeUnboxModal);

    // Check if opened directly via a shared #woo=... URL!
    if (location.hash.startsWith('#woo=')) {
      const payload = decodePayload(location.hash.slice(5));
      if (payload && payload.body) {
        openUnboxModal(payload);
      }
    }

    syncLetterPreview();
  }

  /* ------------------------------------------------------------------------
     8. Chapter 5: Draggable Polaroid & Sticky Note Wall (localStorage)
     ------------------------------------------------------------------------ */
  const WALL_KEY = 'woobb_polaroids_v2';
  const ART_THEMES = [
    { bg: 'linear-gradient(135deg,#ffd6e4,#fff0f5)', emoji: '🍓', label: 'STRAWBERRY MOMENT' },
    { bg: 'linear-gradient(135deg,#ffe2cf,#fff4eb)', emoji: '🌅', label: 'SUNSET WALK' },
    { bg: 'linear-gradient(135deg,#e4d9ff,#ffe3f1)', emoji: '🎧', label: 'SHARED EARBUDS' },
    { bg: 'linear-gradient(135deg,#d6f5ea,#fff6d6)', emoji: '🧋', label: 'FULL SUGAR DATE' },
    { bg: 'linear-gradient(135deg,#ffe7b3,#ffd6e4)', emoji: '💌', label: 'WOO BABY NOTE' }
  ];

  const DEFAULT_NOTES = [
    { id: 'n1', text: '第一次牵手的时候，手心紧张得冒汗但死活不肯松开 💗', likes: 13, themeIdx: 0, rot: -3.2, xPct: 3, yPct: 5 },
    { id: 'n2', text: '凌晨两点的语音晚安，听着你呼吸声睡着超安心 🌙', likes: 21, themeIdx: 2, rot: 2.5, xPct: 36, yPct: 7 },
    { id: 'n3', text: '把最后一口草莓蛋糕留给你，是我能想到最浪漫的事 🍰', likes: 19, themeIdx: 1, rot: -2.2, xPct: 69, yPct: 5 },
    { id: 'n4', text: '答应我，今年冬天第一场雪一定要一起去看好不好 ❄️', likes: 27, themeIdx: 3, rot: 3.2, xPct: 18, yPct: 53 },
    { id: 'n5', text: '今天也偷偷比昨天多喜欢了你一点点 · Woo Baby ✨', likes: 52, themeIdx: 4, rot: -2.6, xPct: 53, yPct: 52 }
  ];

  function loadWallNotes() {
    try {
      const saved = JSON.parse(localStorage.getItem(WALL_KEY) || 'null');
      if (Array.isArray(saved) && saved.length) return saved;
    } catch { /* ignore */ }
    return DEFAULT_NOTES.map((n) => ({ ...n }));
  }

  function saveWallNotes(notes) {
    try {
      localStorage.setItem(WALL_KEY, JSON.stringify(notes));
    } catch { /* ignore */ }
  }

  function initPolaroidWall() {
    const stage = $('#wallStage');
    const form = $('#wallNoteForm');
    const input = $('#wallNoteInput');
    const tidyBtn = $('#tidyWallBtn');
    if (!stage) return;

    let notes = loadWallNotes();
    let mobileStraight = false;

    function renderWall() {
      const isMobile = window.innerWidth <= 640;
      stage.classList.toggle('grid-mode', isMobile);
      stage.innerHTML = '';

      const stageW = stage.clientWidth || 960;
      const stageH = stage.clientHeight || 550;
      const cardW = 224;
      const cardH = 236;

      notes.forEach((note, idx) => {
        const art = ART_THEMES[note.themeIdx % ART_THEMES.length];
        const el = document.createElement('article');
        el.className = 'polaroid-note';

        if (isMobile) {
          const mRot = mobileStraight ? 0 : (idx % 2 === 0 ? -1.8 : 1.8);
          el.style.transform = `rotate(${mRot}deg)`;
        } else {
          el.style.zIndex = String(5 + idx);
          const maxLeft = Math.max(14, stageW - cardW - 14);
          const maxTop = Math.max(18, stageH - cardH - 18);
          const left = Math.min(maxLeft, Math.max(14, (note.xPct / 100) * stageW));
          const top = Math.min(maxTop, Math.max(18, (note.yPct / 100) * stageH));
          el.style.left = `${left}px`;
          el.style.top = `${top}px`;
          el.style.transform = `rotate(${note.rot}deg)`;
        }

        el.innerHTML = `
          <div class="polaroid-tape"></div>
          <div class="polaroid-art" style="background:${art.bg};">
            <div>${art.emoji}</div>
            <span>${art.label}</span>
          </div>
          <p class="polaroid-text"></p>
          <div class="polaroid-meta">
            <span>WOOBB WALL</span>
            <button type="button" class="polaroid-like-btn" aria-label="给这张拍立得点赞">
              <span>💗</span><span class="like-count">${note.likes}</span>
            </button>
          </div>
        `;
        $('.polaroid-text', el).textContent = note.text;

        // Like button
        const likeBtn = $('.polaroid-like-btn', el);
        likeBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
        likeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          note.likes += 1;
          $('.like-count', likeBtn).textContent = String(note.likes);
          likeBtn.style.transform = 'scale(1.24)';
          setTimeout(() => { likeBtn.style.transform = ''; }, 200);
          saveWallNotes(notes);
          if (Audio()) Audio().playPop(1.25);
          addSweetness(5, e.clientX, e.clientY);
        });

        // Smooth Pointer Dragging (Desktop Freeform Board)
        if (!isMobile) {
          let dragging = false;
          let offsetX = 0;
          let offsetY = 0;

          el.addEventListener('pointerdown', (e) => {
            dragging = true;
            state.topZIndex += 1;
            el.style.zIndex = String(state.topZIndex);
            el.classList.add('dragging');
            try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ }

            const stageRect = stage.getBoundingClientRect();
            offsetX = e.clientX - stageRect.left - parseFloat(el.style.left);
            offsetY = e.clientY - stageRect.top - parseFloat(el.style.top);
            el.style.transform = 'rotate(0deg) scale(1.05)';
            if (Audio()) Audio().playPop(0.95);
          });

          el.addEventListener('pointermove', (e) => {
            if (!dragging) return;
            const stageRect = stage.getBoundingClientRect();
            const curW = el.offsetWidth;
            const curH = el.offsetHeight;
            const nx = Math.max(8, Math.min(stageRect.width - curW - 8, e.clientX - stageRect.left - offsetX));
            const ny = Math.max(12, Math.min(stageRect.height - curH - 8, e.clientY - stageRect.top - offsetY));
            el.style.left = `${nx}px`;
            el.style.top = `${ny}px`;
          });

          const endDrag = () => {
            if (!dragging) return;
            dragging = false;
            el.classList.remove('dragging');
            el.style.transform = `rotate(${note.rot}deg)`;
            const curStageW = stage.clientWidth || 960;
            const curStageH = stage.clientHeight || 550;
            note.xPct = Number(((parseFloat(el.style.left) / curStageW) * 100).toFixed(1));
            note.yPct = Number(((parseFloat(el.style.top) / curStageH) * 100).toFixed(1));
            saveWallNotes(notes);
            addSweetness(3);
          };

          el.addEventListener('pointerup', endDrag);
          el.addEventListener('pointercancel', endDrag);
        }

        stage.appendChild(el);
      });
    }

    if (form && input) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return;
        const newNote = {
          id: `n_${Date.now()}`,
          text,
          likes: 1,
          themeIdx: Math.floor(Math.random() * ART_THEMES.length),
          rot: Number(((Math.random() - 0.5) * 6).toFixed(1)),
          xPct: 12 + Math.random() * 54,
          yPct: 12 + Math.random() * 44
        };
        notes.push(newNote);
        if (notes.length > 10) notes.shift();
        saveWallNotes(notes);
        input.value = '';
        renderWall();
        if (Audio()) Audio().playCelebrate(0.75);
        const r = stage.getBoundingClientRect();
        addSweetness(10, r.left + r.width / 2, r.top + 120);
        showBanner('📌 你的心动拍立得已经贴上墙啦！');
      });
    }

    if (tidyBtn) {
      tidyBtn.addEventListener('click', (e) => {
        if (window.innerWidth <= 640) {
          mobileStraight = !mobileStraight;
        } else {
          const cols = 3;
          notes.forEach((n, i) => {
            const col = i % cols;
            const row = Math.floor(i / cols);
            n.xPct = 3 + col * 33;
            n.yPct = 5 + row * 48;
            n.rot = (i % 2 === 0 ? -1.5 : 1.5);
          });
          saveWallNotes(notes);
        }
        renderWall();
        if (Audio()) Audio().playChime(state.chimeStep++);
        addSweetness(5, e.clientX, e.clientY);
      });
    }

    renderWall();
    window.addEventListener('resize', () => {
      clearTimeout(stage._resizeTimer);
      stage._resizeTimer = setTimeout(renderWall, 180);
    });
  }

  /* ------------------------------------------------------------------------
     9. Chapter 7: Footer Heart Balloon Launcher
     ------------------------------------------------------------------------ */
  function initBalloonLauncher() {
    const btn = $('#launchBalloonBtn');
    const sky = $('#balloonSky');
    if (!btn || !sky) return;

    const balloons = ['🎈', '💗', '🩷', '🍓', '💌', '🫧', '🌸'];
    const wishes = [
      '🎈 放飞成功：愿你们的每一次双向奔赴都被温柔接住！',
      '🩷 气球带着心愿起飞啦：永远热恋，永远把你当宝贝！',
      '🍓 许愿生效中：下一次见面一定要狠狠拥抱！'
    ];

    btn.addEventListener('click', (e) => {
      for (let i = 0; i < 6; i++) {
        setTimeout(() => {
          const el = document.createElement('span');
          el.className = 'floating-balloon';
          el.textContent = balloons[Math.floor(Math.random() * balloons.length)];
          el.style.left = `${8 + Math.random() * 84}%`;
          el.style.fontSize = `${1.5 + Math.random() * 1.3}rem`;
          sky.appendChild(el);
          setTimeout(() => el.remove(), 5400);
        }, i * 110);
      }
      if (Audio()) Audio().playCelebrate(0.85);
      addSweetness(9, e.clientX, e.clientY);
      showBanner(wishes[Math.floor(Math.random() * wishes.length)]);
    });
  }

  /* ------------------------------------------------------------------------
     Bootstrap All Modules
     ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    initShell();
    initCustomCursor();
    initScrollReveal();
    initHero();
    initPhilosophyCards();
    initPlaygroundTabs();
    initGachaMachine();
    initConfessionArena();
    initBobaSlider();
    bindScratchReset();
    initLetterStudio();
    initPolaroidWall();
    initBalloonLauncher();
  });

  // Expose safe bridge for modular expansion toys
  window.WoobbCore = {
    addSweetness,
    showBanner,
    switchPlaygroundTab,
    syncLetterPreview
  };
})();
