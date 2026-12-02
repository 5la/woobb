/* ==========================================================================
   Woobb.com · 追贝 — Private Couple Space Engine
   Dual-Mode:
     1) Supabase Cloud Mode (PostgreSQL pgcrypto RPC + Realtime Broadcast)
        when scripts/supabase-config.js has url & anonKey filled.
     2) Local Demo Mode (localStorage + BroadcastChannel cross-tab live sync)
        when Supabase keys are empty so you can test the entire UX right away!
   ========================================================================== */

(function () {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const Audio = () => window.WoobbAudio;
  const FX = () => window.WoobbFX;
  const Core = () => window.WoobbCore;

  const CFG = window.WOOBB_SUPABASE_CONFIG || {};
  const IS_CLOUD = Boolean(CFG.url && CFG.anonKey && /^https?:\/\//i.test(CFG.url.trim()));
  const SUPA_URL = (CFG.url || '').trim().replace(/\/+$/, '');
  const SUPA_KEY = (CFG.anonKey || '').trim();

  const LOCAL_DB_KEY = 'woobb_local_private_spaces_v1';
  const SESSION_KEY = 'woobb_active_space_hint_v1';

  const ERROR_MAP = {
    SPACE_NOT_FOUND: '🥺 没找到这个房间暗号哦，检查一下有没有输错，或切换到「创建专属空间」新建一个吧！',
    WRONG_PASSWORD: '🔐 密码不对呀！再仔细想想你们约定的专属小密码~',
    ROOM_ALREADY_EXISTS: '💡 这个房间暗号已经被占用啦，换一个更专属的暗号吧！',
    INVALID_ROOM_CODE: '房间暗号长度需要在 2–32 个字符之间哦~',
    INVALID_PASSWORD: '为了保护隐私，私有密码至少设置 4 位字符哦~',
    EMPTY_CONTENT: '先写一句想对 TA 说的话再发送吧 💌',
    EMPTY_TODO: '先写下你们的约定内容再添加哟 ✨'
  };

  /* ------------------------------------------------------------------------
     Helper: Hash Room + Password for Private Realtime Channel Name
     ------------------------------------------------------------------------ */
  async function deriveChannelId(roomCode, password) {
    const raw = `woobb::${roomCode.toLowerCase()}::${password}`;
    try {
      if (window.crypto && window.crypto.subtle) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw));
        return Array.from(new Uint8Array(buf)).slice(0, 14).map((b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch { /* fallback below */ }
    let h = 2166136261;
    for (let i = 0; i < raw.length; i++) {
      h ^= raw.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return `r${(h >>> 0).toString(16)}`;
  }

  function formatFriendlyError(err) {
    const msg = String(err?.message || err || '');
    for (const key of Object.keys(ERROR_MAP)) {
      if (msg.includes(key)) return ERROR_MAP[key];
    }
    if (msg.includes('Failed to fetch') || msg.includes('NetworkError')) {
      return '🌐 网络连接 Supabase 失败，请检查 supabase-config.js 中的 URL 与网络状态。';
    }
    return `操作未完成：${msg || '请稍后再试'}`;
  }

  function formatTimeAgo(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '刚刚';
    const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
    if (diffSec < 45) return '刚刚';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)} 分钟前`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} 小时前`;
    return `${d.getMonth() + 1}月${d.getDate()}日 ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  function daysAgoISO(days) {
    const d = new Date(Date.now() - days * 86400000);
    return d.toISOString().slice(0, 10);
  }

  /* ------------------------------------------------------------------------
     Backend Adapter A: Supabase Cloud RPC + Realtime Broadcast
     ------------------------------------------------------------------------ */
  let supaClient = null;
  let realtimeChannel = null;

  async function callSupabaseRPC(fnName, params) {
    const res = await fetch(`${SUPA_URL}/rest/v1/rpc/${fnName}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPA_KEY,
        Authorization: `Bearer ${SUPA_KEY}`
      },
      body: JSON.stringify(params)
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.message || data?.error || `HTTP_${res.status}`);
    }
    return data;
  }

  function getSupaClient() {
    if (!IS_CLOUD) return null;
    if (!supaClient && window.supabase && typeof window.supabase.createClient === 'function') {
      supaClient = window.supabase.createClient(SUPA_URL, SUPA_KEY);
    }
    return supaClient;
  }

  /* ------------------------------------------------------------------------
     Backend Adapter B: Local Demo Storage + BroadcastChannel Cross-Tab Sync
     ------------------------------------------------------------------------ */
  const localBus = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('woobb_private_demo_bus') : null;

  function loadLocalDB() {
    let db = {};
    try {
      db = JSON.parse(localStorage.getItem(LOCAL_DB_KEY) || '{}') || {};
    } catch { db = {}; }

    if (!db['woobb-520']) {
      db['woobb-520'] = {
        id: 'demo-520',
        room_code: 'woobb-520',
        password: '5201314',
        partner_a: '小追',
        partner_b: '小贝',
        start_date: daysAgoISO(520),
        mood_a: '🍓 正在想你',
        mood_b: '🧋 喝奶茶中',
        love_pings: 52,
        messages: [
          {
            id: 'm_demo_1',
            sender: '小贝',
            kind: 'ping',
            emoji: '💗',
            content: '隔空戳了你一下：今天风好温柔，突然超级想抱抱你！',
            created_at: new Date(Date.now() - 1800000).toISOString()
          },
          {
            id: 'm_demo_2',
            sender: '小追',
            kind: 'note',
            emoji: '💌',
            content: '欢迎来到只属于我们的 Woobb 私有空间，密码只有我们两个人知道 🍓',
            created_at: new Date(Date.now() - 7200000).toISOString()
          }
        ],
        todos: [
          { id: 't_demo_1', title: '周末一起去吃草莓奶油蛋糕 + 拍四格合照', done: false, created_by: '小追' },
          { id: 't_demo_2', title: '下雨天窝在沙发重温一部甜甜的老电影', done: false, created_by: '小贝' },
          { id: 't_demo_3', title: '开启我们的追贝专属密码空间 ✨', done: true, created_by: '小追' }
        ]
      };
      saveLocalDB(db);
    }
    return db;
  }

  function saveLocalDB(db) {
    try { localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db)); } catch { /* ignore */ }
  }

  function sanitizeLocalSpace(s) {
    const { password, ...pub } = s;
    return JSON.parse(JSON.stringify(pub));
  }

  async function localRPC(fnName, params) {
    const db = loadLocalDB();
    const room = String(params.p_room_code || '').trim().toLowerCase();
    const pass = String(params.p_password || '').trim();

    if (fnName === 'create_couple_space') {
      if (room.length < 2 || room.length > 32) throw new Error('INVALID_ROOM_CODE');
      if (pass.length < 4 || pass.length > 40) throw new Error('INVALID_PASSWORD');
      if (db[room]) throw new Error('ROOM_ALREADY_EXISTS');
      const a = String(params.p_partner_a || '').trim() || '小追';
      const b = String(params.p_partner_b || '').trim() || '小贝';
      db[room] = {
        id: `local_${Date.now()}`,
        room_code: room,
        password: pass,
        partner_a: a,
        partner_b: b,
        start_date: params.p_start_date || daysAgoISO(0),
        mood_a: '🍓 正在想你',
        mood_b: '✨ 心情超甜',
        love_pings: 1,
        messages: [
          {
            id: `m_${Date.now()}_1`,
            sender: a,
            kind: 'note',
            emoji: '💌',
            content: '欢迎来到只属于我们的 Woobb 私有空间，以后的每一天都要甜甜的 💗',
            created_at: new Date().toISOString()
          }
        ],
        todos: [
          { id: `t_${Date.now()}_1`, title: '周末一起去吃草莓蛋糕 + 牵手散步', done: false, created_by: a },
          { id: `t_${Date.now()}_2`, title: '开启我们的追贝专属私有空间 ✨', done: true, created_by: a }
        ]
      };
      saveLocalDB(db);
      return sanitizeLocalSpace(db[room]);
    }

    const space = db[room];
    if (!space) throw new Error('SPACE_NOT_FOUND');
    if (space.password !== pass) throw new Error('WRONG_PASSWORD');

    if (fnName === 'enter_couple_space') {
      return sanitizeLocalSpace(space);
    }

    if (fnName === 'couple_send_message') {
      const text = String(params.p_content || '').trim();
      if (!text) throw new Error('EMPTY_CONTENT');
      space.messages.unshift({
        id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sender: String(params.p_sender || '宝贝').slice(0, 24),
        kind: params.p_kind || 'note',
        emoji: params.p_emoji || '💌',
        content: text.slice(0, 260),
        created_at: new Date().toISOString()
      });
      if (params.p_kind === 'ping') space.love_pings += 1;
      saveLocalDB(db);
      return sanitizeLocalSpace(space);
    }

    if (fnName === 'couple_update_mood') {
      if (params.p_role === 'b') space.mood_b = params.p_mood;
      else space.mood_a = params.p_mood;
      saveLocalDB(db);
      return sanitizeLocalSpace(space);
    }

    if (fnName === 'couple_add_todo') {
      const title = String(params.p_title || '').trim();
      if (!title) throw new Error('EMPTY_TODO');
      space.todos.unshift({
        id: `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: title.slice(0, 60),
        done: false,
        created_by: params.p_created_by || ''
      });
      saveLocalDB(db);
      return sanitizeLocalSpace(space);
    }

    if (fnName === 'couple_toggle_todo') {
      const item = space.todos.find((t) => t.id === params.p_todo_id);
      if (item) item.done = !item.done;
      saveLocalDB(db);
      return sanitizeLocalSpace(space);
    }

    if (fnName === 'couple_delete_message') {
      space.messages = space.messages.filter((m) => m.id !== params.p_msg_id);
      saveLocalDB(db);
      return sanitizeLocalSpace(space);
    }

    return sanitizeLocalSpace(space);
  }

  async function rpc(fnName, params) {
    if (IS_CLOUD) return callSupabaseRPC(fnName, params);
    return localRPC(fnName, params);
  }

  /* ------------------------------------------------------------------------
     UI Controller & Realtime Room Session
     ------------------------------------------------------------------------ */
  const session = {
    roomCode: '',
    password: '',
    role: 'a', // 'a' | 'b'
    space: null,
    timerId: null,
    msgKind: 'note',
    msgEmoji: '💌'
  };

  function myName() {
    if (!session.space) return session.role === 'b' ? '小贝' : '小追';
    return session.role === 'b' ? session.space.partner_b : session.space.partner_a;
  }

  function showGateAlert(msg) {
    const box = $('#spaceGateAlert');
    if (!box) return;
    if (!msg) {
      box.hidden = true;
      box.textContent = '';
    } else {
      box.hidden = false;
      box.textContent = msg;
    }
  }

  async function subscribeRealtime(roomCode, password) {
    unsubscribeRealtime();
    const channelId = await deriveChannelId(roomCode, password);
    session.channelId = channelId;

    if (IS_CLOUD) {
      const client = getSupaClient();
      if (client) {
        realtimeChannel = client
          .channel(`woobb-private-${channelId}`, { config: { broadcast: { self: false } } })
          .on('broadcast', { event: 'couple_event' }, ({ payload }) => {
            handleRemoteEvent(payload);
          })
          .subscribe();
      }
    }
  }

  function unsubscribeRealtime() {
    if (realtimeChannel && supaClient) {
      try { supaClient.removeChannel(realtimeChannel); } catch { /* ignore */ }
      realtimeChannel = null;
    }
  }

  function broadcastEvent(payload) {
    const full = { ...payload, channelId: session.channelId };
    if (IS_CLOUD && realtimeChannel) {
      realtimeChannel.send({ type: 'broadcast', event: 'couple_event', payload: full }).catch(() => {});
    }
    if (localBus) {
      try { localBus.postMessage(full); } catch { /* ignore */ }
    }
  }

  async function handleRemoteEvent(payload) {
    if (!session.space || !payload || payload.channelId !== session.channelId) return;
    try {
      const fresh = await rpc('enter_couple_space', {
        p_room_code: session.roomCode,
        p_password: session.password
      });
      session.space = fresh;
      renderDashboard();
      if (payload.type === 'ping') {
        if (Audio()) Audio().playCelebrate(1.05);
        if (FX()) FX().celebrationRain(2200);
        if (Core()) Core().showBanner(`💗 ${payload.sender} 刚刚隔空戳了你一下：好想抱抱你！`, 4500);
      } else if (payload.type === 'msg') {
        if (Audio()) Audio().playChime(3);
        if (Core()) Core().showBanner(`💌 ${payload.sender} 贴了一张新的私密纸条~`);
      } else if (payload.type === 'mood') {
        if (Audio()) Audio().playPop(1.2);
        if (Core()) Core().showBanner(`✨ ${payload.sender} 更新了此刻心情：${payload.mood}`);
      }
    } catch { /* ignore silent sync error */ }
  }

  if (localBus) {
    localBus.addEventListener('message', (ev) => {
      handleRemoteEvent(ev.data);
    });
  }

  function startLoveClock() {
    clearInterval(session.timerId);
    const tick = () => {
      if (!session.space) return;
      const start = new Date(`${session.space.start_date}T00:00:00`);
      const now = new Date();
      const diffMs = Math.max(0, now.getTime() - start.getTime());
      const days = Math.floor(diffMs / 86400000);
      const hrs = Math.floor((diffMs % 86400000) / 3600000);
      const mins = Math.floor((diffMs % 3600000) / 60000);
      const secs = Math.floor((diffMs % 60000) / 1000);

      $('#dashLoveDays').textContent = String(days);
      $('#dashLoveHMS').textContent = `${String(hrs).padStart(2, '0')} 时 ${String(mins).padStart(2, '0')} 分 ${String(secs).padStart(2, '0')} 秒`;

      const nextHundred = (Math.floor(days / 100) + 1) * 100;
      const left = nextHundred - days;
      $('#dashNextMilestone').textContent = `相恋自 ${session.space.start_date} · 距第 ${nextHundred} 天纪念还有 ${left} 天 ✨`;
    };
    tick();
    session.timerId = setInterval(tick, 1000);
  }

  function renderDashboard() {
    const s = session.space;
    if (!s) return;

    $('#spaceGateView').hidden = true;
    $('#spaceDashView').hidden = false;

    $('#dashCoupleTitle').textContent = `${s.partner_a} ♥ ${s.partner_b} 的私有空间`;
    $('#dashRoomTag').textContent = `#${s.room_code}`;
    $('#dashWhoAmI').textContent = `当前身份：${session.role === 'a' ? '🍓' : '🍑'} ${myName()}（点击右侧可随时切换）`;

    $('#dashNameA').textContent = s.partner_a;
    $('#dashNameB').textContent = s.partner_b;
    $('#dashMoodA').textContent = s.mood_a;
    $('#dashMoodB').textContent = s.mood_b;
    $('#dashPingCount').textContent = String(s.love_pings || 0);

    // Messages
    const msgs = Array.isArray(s.messages) ? s.messages : [];
    $('#dashMsgCount').textContent = `${msgs.length} 条`;
    const msgList = $('#spaceMsgList');
    msgList.innerHTML = '';
    if (!msgs.length) {
      msgList.innerHTML = '<p style="text-align:center; color:var(--ink-muted); padding:24px 0;">还没有纸条，写下第一句只给 TA 看的悄悄话吧 💌</p>';
    } else {
      msgs.forEach((m) => {
        const card = document.createElement('article');
        card.className = `space-msg-card${m.kind === 'ping' ? ' is-ping' : ''}`;
        card.innerHTML = `
          <div class="space-msg-meta">
            <span><span class="space-msg-sender">${m.emoji || '💌'} </span><span class="sender-txt space-msg-sender"></span> · ${formatTimeAgo(m.created_at)}</span>
            <button type="button" class="space-msg-del" aria-label="删除这条纸条">×</button>
          </div>
          <p class="space-msg-body"></p>
        `;
        $('.sender-txt', card).textContent = m.sender;
        $('.space-msg-body', card).textContent = m.content;
        $('.space-msg-del', card).addEventListener('click', async () => {
          try {
            session.space = await rpc('couple_delete_message', {
              p_room_code: session.roomCode,
              p_password: session.password,
              p_msg_id: m.id
            });
            renderDashboard();
            broadcastEvent({ type: 'refresh', sender: myName() });
            if (Audio()) Audio().playPop(0.85);
          } catch (err) {
            if (Core()) Core().showBanner(formatFriendlyError(err));
          }
        });
        msgList.appendChild(card);
      });
    }

    // Todos
    const todos = Array.isArray(s.todos) ? s.todos : [];
    const doneNum = todos.filter((t) => t.done).length;
    $('#dashTodoCount').textContent = `${doneNum} / ${todos.length}`;
    const todoList = $('#spaceTodoList');
    todoList.innerHTML = '';
    todos.forEach((t) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `space-todo-item${t.done ? ' done' : ''}`;
      btn.innerHTML = `
        <span class="bucket-check" aria-hidden="true">${t.done ? '✓' : ''}</span>
        <div><strong></strong><small></small></div>
      `;
      $('strong', btn).textContent = t.title;
      $('small', btn).textContent = t.created_by ? `由 ${t.created_by} 许下` : '双人约定';
      btn.addEventListener('click', async (e) => {
        try {
          session.space = await rpc('couple_toggle_todo', {
            p_room_code: session.roomCode,
            p_password: session.password,
            p_todo_id: t.id
          });
          renderDashboard();
          broadcastEvent({ type: 'refresh', sender: myName() });
          if (Audio()) Audio().playPop(1.2);
          if (Core()) Core().addSweetness(5, e.clientX, e.clientY);
        } catch (err) {
          if (Core()) Core().showBanner(formatFriendlyError(err));
        }
      });
      todoList.appendChild(btn);
    });

    startLoveClock();
  }

  async function enterUnlockedSpace(spaceData, roomCode, password, role) {
    session.space = spaceData;
    session.roomCode = roomCode.trim().toLowerCase();
    session.password = password.trim();
    session.role = role || 'a';
    showGateAlert('');
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ roomCode: session.roomCode, role: session.role }));
    } catch { /* ignore */ }
    renderDashboard();
    await subscribeRealtime(session.roomCode, session.password);
    if (Audio()) Audio().playCelebrate(0.95);
    if (FX()) FX().celebrationRain(1800);
  }

  function openSpaceOverlay(prefillRoom = '') {
    const overlay = $('#coupleSpaceOverlay');
    if (!overlay) return;
    overlay.hidden = false;
    document.body.classList.add('modal-open');

    // Close mobile drawer if open
    const drawer = $('#mobileDrawer');
    if (drawer) drawer.classList.remove('open');

    if (prefillRoom && !session.space) {
      const codeInput = $('#enterRoomCode');
      const passInput = $('#enterRoomPass');
      if (codeInput) codeInput.value = prefillRoom;
      // Default invited partner to Role B
      $$('[data-role]', $('#enterRoleGroup')).forEach((b) => {
        b.classList.toggle('active', b.getAttribute('data-role') === 'b');
      });
      session.role = 'b';
      if (passInput) setTimeout(() => passInput.focus(), 120);
    }
    if (Audio()) Audio().playPop(1.1);
  }

  function closeSpaceOverlay() {
    const overlay = $('#coupleSpaceOverlay');
    if (!overlay) return;
    overlay.hidden = true;
    document.body.classList.remove('modal-open');
  }

  function lockAndExitSpace() {
    clearInterval(session.timerId);
    unsubscribeRealtime();
    session.space = null;
    session.password = '';
    $('#spaceDashView').hidden = true;
    $('#spaceGateView').hidden = false;
    showGateAlert('');
    if (Audio()) Audio().playPop(0.85);
    if (Core()) Core().showBanner('🔒 已安全锁上私有空间大门');
  }

  function initCoupleSpace() {
    const badge = $('#spaceBackendBadge');
    const badgeTxt = $('#spaceBackendText');
    const demoGuide = $('#spaceDemoGuide');

    if (IS_CLOUD) {
      if (badge) badge.classList.add('cloud-live');
      if (badgeTxt) badgeTxt.textContent = '☁️ Supabase 云端实时同步已连接';
      if (demoGuide) demoGuide.hidden = true;
    }

    // Default date picker to today
    const dateInput = $('#createStartDate');
    if (dateInput && !dateInput.value) {
      dateInput.value = new Date().toISOString().slice(0, 10);
    }

    // Entry buttons
    ['#openSpaceNavBtn', '#openSpaceDrawerBtn', '#openSpaceHeroBtn'].forEach((sel) => {
      const btn = $(sel);
      if (btn) btn.addEventListener('click', () => openSpaceOverlay());
    });

    const closeBtn = $('#closeSpaceBtn');
    if (closeBtn) closeBtn.addEventListener('click', closeSpaceOverlay);

    // Gate Tab switcher (Enter vs Create)
    $$('[data-gate-tab]').forEach((tab) => {
      tab.addEventListener('click', () => {
        const mode = tab.getAttribute('data-gate-tab');
        $$('[data-gate-tab]').forEach((t) => {
          const act = t === tab;
          t.classList.toggle('active', act);
          t.setAttribute('aria-selected', String(act));
        });
        $('#enterSpaceForm').hidden = mode !== 'enter';
        $('#createSpaceForm').hidden = mode !== 'create';
        showGateAlert('');
        if (Audio()) Audio().playPop(1.05);
      });
    });

    // Role picker in Enter form
    let selectedEnterRole = 'a';
    $$('[data-role]', $('#enterRoleGroup')).forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('[data-role]', $('#enterRoleGroup')).forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        selectedEnterRole = btn.getAttribute('data-role') || 'a';
        if (Audio()) Audio().playPop(1.1);
      });
    });

    // 1-Click Demo Space Experience
    const demoBtn = $('#tryDemoSpaceBtn');
    if (demoBtn) {
      demoBtn.addEventListener('click', async () => {
        try {
          if (IS_CLOUD) {
            // In cloud mode, fill demo values or switch to create form if not created yet
            $('#enterRoomCode').value = 'woobb-520';
            $('#enterRoomPass').value = '5201314';
            showGateAlert('💡 已为你填好示例暗号与密码！如果是首次使用，点右侧「创建专属空间」新建你们的房间即可~');
            return;
          }
          const space = await rpc('enter_couple_space', { p_room_code: 'woobb-520', p_password: '5201314' });
          await enterUnlockedSpace(space, 'woobb-520', '5201314', 'a');
          if (Core()) Core().showBanner('✨ 已解锁示例私有空间（暗号：woobb-520 / 密码：5201314）');
        } catch (err) {
          showGateAlert(formatFriendlyError(err));
        }
      });
    }

    // Submit: Enter Existing Space
    const enterForm = $('#enterSpaceForm');
    if (enterForm) {
      enterForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        showGateAlert('');
        const code = $('#enterRoomCode').value.trim();
        const pass = $('#enterRoomPass').value.trim();
        try {
          const space = await rpc('enter_couple_space', { p_room_code: code, p_password: pass });
          await enterUnlockedSpace(space, code, pass, selectedEnterRole);
          if (Core()) Core().showBanner(`🔓 欢迎回家，${myName()}！`);
        } catch (err) {
          showGateAlert(formatFriendlyError(err));
          if (Audio()) Audio().playPop(0.7);
        }
      });
    }

    // Submit: Create New Space
    const createForm = $('#createSpaceForm');
    if (createForm) {
      createForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        showGateAlert('');
        const code = $('#createRoomCode').value.trim();
        const pass = $('#createRoomPass').value.trim();
        const partnerA = $('#createPartnerA').value.trim();
        const partnerB = $('#createPartnerB').value.trim();
        const startDate = $('#createStartDate').value;
        try {
          const space = await rpc('create_couple_space', {
            p_room_code: code,
            p_password: pass,
            p_partner_a: partnerA,
            p_partner_b: partnerB,
            p_start_date: startDate
          });
          await enterUnlockedSpace(space, code, pass, 'a');
          if (Core()) Core().showBanner(`🎉 专属空间 #${space.room_code} 创建成功！快点右上角复制邀请链接给 ${space.partner_b}！`);
        } catch (err) {
          showGateAlert(formatFriendlyError(err));
          if (Audio()) Audio().playPop(0.7);
        }
      });
    }

    // Dashboard Actions
    $('#lockSpaceBtn')?.addEventListener('click', lockAndExitSpace);

    $('#switchRoleBtn')?.addEventListener('click', () => {
      session.role = session.role === 'a' ? 'b' : 'a';
      renderDashboard();
      if (Audio()) Audio().playPop(1.15);
      if (Core()) Core().showBanner(`👤 已切换为「${myName()}」视角，现在发纸条和改心情将以 TA 的身份同步！`);
    });

    $('#refreshSpaceBtn')?.addEventListener('click', async () => {
      if (!session.space) return;
      try {
        session.space = await rpc('enter_couple_space', {
          p_room_code: session.roomCode,
          p_password: session.password
        });
        renderDashboard();
        if (Audio()) Audio().playChime(2);
        if (Core()) Core().showBanner('🔄 已同步最新双人动态！');
      } catch (err) {
        if (Core()) Core().showBanner(formatFriendlyError(err));
      }
    });

    $('#copyInviteBtn')?.addEventListener('click', async () => {
      if (!session.space) return;
      const inviteUrl = `${location.origin}${location.pathname}#room=${encodeURIComponent(session.roomCode)}`;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(inviteUrl);
        }
      } catch { /* ignore */ }
      if (Audio()) Audio().playCelebrate(0.8);
      if (Core()) Core().showBanner(`🔗 邀请链接已复制（含暗号 #${session.roomCode}，不含密码），快发给 TA 一起进门！`, 4600);
    });

    // Mood Picker
    $$('.mood-mini-btn', $('#spaceMoodPicker')).forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        if (!session.space) return;
        const mood = btn.getAttribute('data-mood');
        try {
          session.space = await rpc('couple_update_mood', {
            p_room_code: session.roomCode,
            p_password: session.password,
            p_role: session.role,
            p_mood: mood
          });
          renderDashboard();
          broadcastEvent({ type: 'mood', sender: myName(), mood });
          if (Audio()) Audio().playPop(1.2);
          if (Core()) Core().addSweetness(6, e.clientX, e.clientY);
        } catch (err) {
          if (Core()) Core().showBanner(formatFriendlyError(err));
        }
      });
    });

    // Real-Time "Miss You" Love Ping
    const pingPhrases = [
      '隔空戳了你一下：此刻超级想抱抱你！',
      '发来一道 131.4 BPM 心跳信号：正在认真想你中 💗',
      '贴贴提醒：今日份想念余额已爆表，请立刻查收！',
      '隔空递出一杯全糖草莓牛奶：辛苦啦我的小宝贝 🍓'
    ];
    $('#sendLovePingBtn')?.addEventListener('click', async (e) => {
      if (!session.space) return;
      const line = pingPhrases[Math.floor(Math.random() * pingPhrases.length)];
      try {
        session.space = await rpc('couple_send_message', {
          p_room_code: session.roomCode,
          p_password: session.password,
          p_sender: myName(),
          p_kind: 'ping',
          p_content: line,
          p_emoji: '💗'
        });
        renderDashboard();
        broadcastEvent({ type: 'ping', sender: myName(), text: line });
        if (Audio()) Audio().playCelebrate(1.05);
        if (FX()) FX().celebrationRain(1600);
        if (Core()) {
          Core().addSweetness(10, e.clientX, e.clientY);
          Core().showBanner('💗 已隔空发送“好想你”心跳波！');
        }
      } catch (err) {
        if (Core()) Core().showBanner(formatFriendlyError(err));
      }
    });

    // Message Kind Selector
    $$('[data-kind]', $('#spaceKindRow')).forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('[data-kind]', $('#spaceKindRow')).forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        session.msgKind = btn.getAttribute('data-kind') || 'note';
        session.msgEmoji = btn.getAttribute('data-emoji') || '💌';
      });
    });

    // Send Private Message
    $('#spaceMsgForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!session.space) return;
      const input = $('#spaceMsgInput');
      const content = input.value.trim();
      if (!content) return;
      try {
        session.space = await rpc('couple_send_message', {
          p_room_code: session.roomCode,
          p_password: session.password,
          p_sender: myName(),
          p_kind: session.msgKind,
          p_content: content,
          p_emoji: session.msgEmoji
        });
        input.value = '';
        renderDashboard();
        broadcastEvent({ type: 'msg', sender: myName(), text: content });
        if (Audio()) Audio().playChime(4);
        if (Core()) Core().addSweetness(7);
      } catch (err) {
        if (Core()) Core().showBanner(formatFriendlyError(err));
      }
    });

    // Add Private Todo
    $('#spaceTodoForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!session.space) return;
      const input = $('#spaceTodoInput');
      const title = input.value.trim();
      if (!title) return;
      try {
        session.space = await rpc('couple_add_todo', {
          p_room_code: session.roomCode,
          p_password: session.password,
          p_title: title,
          p_created_by: myName()
        });
        input.value = '';
        renderDashboard();
        broadcastEvent({ type: 'refresh', sender: myName() });
        if (Audio()) Audio().playPop(1.2);
        if (Core()) Core().addSweetness(6);
      } catch (err) {
        if (Core()) Core().showBanner(formatFriendlyError(err));
      }
    });

    // Auto-sync when phone wakes up / tab regains focus
    window.addEventListener('focus', () => {
      if (session.space && !$('#coupleSpaceOverlay').hidden) {
        rpc('enter_couple_space', {
          p_room_code: session.roomCode,
          p_password: session.password
        }).then((fresh) => {
          session.space = fresh;
          renderDashboard();
        }).catch(() => {});
      }
    });

    // Auto-open if visited via invite link (#room=...)
    if (location.hash.startsWith('#room=')) {
      const invitedRoom = decodeURIComponent(location.hash.slice(6)).trim();
      if (invitedRoom) {
        setTimeout(() => openSpaceOverlay(invitedRoom), 350);
      }
    }
  }

  document.addEventListener('DOMContentLoaded', initCoupleSpace);
})();
