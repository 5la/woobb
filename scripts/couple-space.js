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

  const LOCAL_DB_KEY = 'woobb_local_private_spaces_v2';
  const SESSION_KEY = 'woobb_active_space_hint_v1';

  const ERROR_MAP = {
    SPACE_NOT_FOUND: '🥺 没找到这个房间暗号哦，检查一下有没有输错，或切换到「创建专属空间」新建一个吧！',
    WRONG_PASSWORD: '🔐 密码不对呀！再仔细想想你们约定的专属小密码~',
    ROOM_ALREADY_EXISTS: '💡 这个房间暗号已经被占用啦，换一个更专属的暗号吧！',
    INVALID_ROOM_CODE: '房间暗号长度需要在 2–32 个字符之间哦~',
    INVALID_PASSWORD: '为了保护隐私，私有密码至少设置 4 位字符哦~',
    EMPTY_CONTENT: '先写一句想对 TA 说的话再发送吧 💌',
    EMPTY_TODO: '先写下你们的约定内容再添加哟 ✨',
    PHOTO_TOO_LARGE: '照片体积太大啦，换一张小一点的照片试试吧 📷',
    EMPTY_ANNIVERSARY: '请填写纪念日名称和目标日期哦 🗓️'
  };

  function makeSamplePolaroidSVG(bg1, bg2, emoji, label) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="480" viewBox="0 0 600 480">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg1}"/><stop offset="100%" stop-color="${bg2}"/></linearGradient></defs>
      <rect width="600" height="480" fill="url(#g)"/>
      <circle cx="110" cy="110" r="85" fill="rgba(255,255,255,0.28)"/>
      <circle cx="490" cy="360" r="110" fill="rgba(255,255,255,0.24)"/>
      <text x="300" y="235" text-anchor="middle" font-size="112">${emoji}</text>
      <text x="300" y="335" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="28" fill="#5e273e">${label}</text>
    </svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function daysFromNowISO(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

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
    if (msg.includes('Could not find the function') || msg.includes('42883') || msg.includes('PGRST202')) {
      return '💡 检测到云端数据库尚未升级新功能函数：请到 Supabase SQL Editor 重新粘贴运行一次最新的 supabase-setup.sql（不会清空已有数据）！';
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
        ],
        photos: [
          {
            id: 'p_demo_1',
            uploader: '小追',
            caption: '橘子汽水色的傍晚，分吃同一支草莓甜筒 🍓',
            photo_date: daysAgoISO(12),
            filter: 'strawberry',
            image_data: makeSamplePolaroidSVG('#ffd6e5', '#ffe5cc', '🍓', 'SUNSET STRAWBERRY DATE'),
            likes: 9,
            created_at: new Date(Date.now() - 86400000 * 3).toISOString()
          },
          {
            id: 'p_demo_2',
            uploader: '小贝',
            caption: '雨天窝在窗边喝热可可，耳机里是同一首歌 ☕',
            photo_date: daysAgoISO(5),
            filter: 'peach',
            image_data: makeSamplePolaroidSVG('#ffe2cf', '#e6daff', '☕', 'COZY RAINY EVENING'),
            likes: 14,
            created_at: new Date(Date.now() - 86400000).toISOString()
          }
        ],
        anniversaries: [
          { id: 'a_demo_1', title: '小贝的浪漫生日派对', target_date: daysFromNowISO(18), emoji: '🎂', repeat_yearly: true, created_by: '小追' },
          { id: 'a_demo_2', title: '下一次海边奔现约会', target_date: daysFromNowISO(5), emoji: '✈️', repeat_yearly: false, created_by: '小贝' },
          { id: 'a_demo_3', title: '在一起两周年纪念日', target_date: daysAgoISO(520), emoji: '💍', repeat_yearly: true, created_by: '小追' }
        ],
        qa_entries: [
          {
            id: 'q_demo_1',
            question: '说一件我平时做过、让你偷偷心动很久的小细节？',
            answer_a: '每次过马路你都会很自然地把我拉到内侧，还会顺手把奶茶吸管插好递给我 💗',
            answer_b: null,
            updated_at: new Date(Date.now() - 3600000).toISOString()
          },
          {
            id: 'q_demo_2',
            question: '如果明天突然放假一整天，你最想拉我去做什么？',
            answer_a: '睡到自然醒去吃早午餐，下午去逛旧书店，晚上牵手看一场日落电影！',
            answer_b: '买两杯全糖草莓奶盖去海边吹风拍照，晚上回家窝沙发拼乐高 🍓',
            updated_at: new Date(Date.now() - 86400000).toISOString()
          }
        ],
        rituals: {
          checkins: { [todayISO()]: { ma: true, mb: false, na: false, nb: false } },
          streak: 14,
          wishes: [
            { id: 'w_demo_1', text: '一起去海边看一次粉紫色落日 🌅', by: '小追', done: false },
            { id: 'w_demo_2', text: '今年冬天一起堆一个戴围巾的小雪人 ☃️', by: '小贝', done: false },
            { id: 'w_demo_3', text: '拥有只属于我们两个人的秘密基地 ✨', by: '小追', done: true }
          ]
        }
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
        ],
        photos: [],
        anniversaries: [
          { id: `a_${Date.now()}_1`, title: '在一起周年纪念日', target_date: params.p_start_date || daysAgoISO(0), emoji: '💍', repeat_yearly: true, created_by: a }
        ],
        qa_entries: [],
        rituals: { checkins: {}, streak: 0, wishes: [] }
      };
      saveLocalDB(db);
      return sanitizeLocalSpace(db[room]);
    }

    const space = db[room];
    if (!space) throw new Error('SPACE_NOT_FOUND');
    const authPass = fnName === 'couple_change_password'
      ? String(params.p_old_password || '').trim()
      : pass;
    if (space.password !== authPass) throw new Error('WRONG_PASSWORD');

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

    if (fnName === 'couple_update_settings') {
      const nextRoom = String(params.p_new_room_code || room).trim().toLowerCase();
      if (nextRoom.length < 2 || nextRoom.length > 32) throw new Error('INVALID_ROOM_CODE');
      if (nextRoom !== room && db[nextRoom]) throw new Error('ROOM_ALREADY_EXISTS');

      space.room_code = nextRoom;
      if (params.p_partner_a && params.p_partner_a.trim()) space.partner_a = params.p_partner_a.trim().slice(0, 16);
      if (params.p_partner_b && params.p_partner_b.trim()) space.partner_b = params.p_partner_b.trim().slice(0, 16);
      if (params.p_start_date) space.start_date = params.p_start_date;

      if (nextRoom !== room) {
        db[nextRoom] = space;
        delete db[room];
      }
      saveLocalDB(db);
      return sanitizeLocalSpace(space);
    }

    if (fnName === 'couple_change_password') {
      const oldPass = String(params.p_old_password || '').trim();
      const newPass = String(params.p_new_password || '').trim();
      if (space.password !== oldPass) throw new Error('WRONG_PASSWORD');
      if (newPass.length < 4 || newPass.length > 40) throw new Error('INVALID_PASSWORD');
      space.password = newPass;
      saveLocalDB(db);
      return sanitizeLocalSpace(space);
    }

    if (fnName === 'delete_couple_space') {
      delete db[room];
      saveLocalDB(db);
      return { deleted: true, room_code: room };
    }

    // Ensure arrays exist on older local demo records
    if (!Array.isArray(space.photos)) space.photos = [];
    if (!Array.isArray(space.anniversaries)) space.anniversaries = [];
    if (!Array.isArray(space.qa_entries)) space.qa_entries = [];
    if (!space.rituals || typeof space.rituals !== 'object') space.rituals = { checkins: {}, streak: 0, wishes: [] };

    if (fnName === 'couple_add_photo') {
      if (!params.p_image_data) throw new Error('PHOTO_TOO_LARGE');
      space.photos.unshift({
        id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        uploader: String(params.p_uploader || '宝贝').slice(0, 20),
        caption: String(params.p_caption || '定格这一刻的心动 ✨').slice(0, 90),
        photo_date: params.p_photo_date || todayISO(),
        filter: params.p_filter || 'strawberry',
        image_data: params.p_image_data,
        likes: 1,
        created_at: new Date().toISOString()
      });
      saveLocalDB(db);
      return sanitizeLocalSpace(space);
    }

    if (fnName === 'couple_like_photo') {
      const ph = space.photos.find((x) => x.id === params.p_photo_id);
      if (ph) ph.likes = (ph.likes || 0) + 1;
      saveLocalDB(db);
      return sanitizeLocalSpace(space);
    }

    if (fnName === 'couple_delete_photo') {
      space.photos = space.photos.filter((x) => x.id !== params.p_photo_id);
      saveLocalDB(db);
      return sanitizeLocalSpace(space);
    }

    if (fnName === 'couple_add_anniversary') {
      const title = String(params.p_title || '').trim();
      if (!title || !params.p_target_date) throw new Error('EMPTY_ANNIVERSARY');
      space.anniversaries.push({
        id: `a_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        title: title.slice(0, 42),
        target_date: params.p_target_date,
        emoji: params.p_emoji || '🎂',
        repeat_yearly: Boolean(params.p_repeat_yearly),
        created_by: params.p_created_by || ''
      });
      saveLocalDB(db);
      return sanitizeLocalSpace(space);
    }

    if (fnName === 'couple_delete_anniversary') {
      space.anniversaries = space.anniversaries.filter((x) => x.id !== params.p_anniv_id);
      saveLocalDB(db);
      return sanitizeLocalSpace(space);
    }

    if (fnName === 'couple_submit_qa') {
      const q = String(params.p_question || '').trim();
      const ans = String(params.p_answer || '').trim();
      if (!q || !ans) throw new Error('EMPTY_CONTENT');
      let entry = space.qa_entries.find((x) => x.question === q);
      if (!entry) {
        entry = { id: `q_${Date.now()}`, question: q, answer_a: null, answer_b: null, updated_at: new Date().toISOString() };
        space.qa_entries.unshift(entry);
      }
      if (params.p_role === 'b') entry.answer_b = ans;
      else entry.answer_a = ans;
      entry.updated_at = new Date().toISOString();
      saveLocalDB(db);
      return sanitizeLocalSpace(space);
    }

    if (fnName === 'couple_update_rituals') {
      space.rituals = params.p_rituals || { checkins: {}, streak: 0, wishes: [] };
      saveLocalDB(db);
      return sanitizeLocalSpace(space);
    }

    return sanitizeLocalSpace(space);
  }

  async function rpc(fnName, params) {
    if (IS_CLOUD && !session.isLocalSandbox) return callSupabaseRPC(fnName, params);
    return localRPC(fnName, params);
  }

  /* ------------------------------------------------------------------------
     UI Controller & Realtime Room Session
     ------------------------------------------------------------------------ */
  const session = {
    roomCode: '',
    password: '',
    role: 'a', // 'a' | 'b'
    isLocalSandbox: false,
    space: null,
    timerId: null,
    msgKind: 'note',
    msgEmoji: '💌',
    photoFilter: 'strawberry',
    pendingPhotoData: '',
    lightboxPhotoId: null,
    annivEmoji: '🎂',
    qaPromptIdx: 0,
    activeQaQuestion: '说一件我平时做过、让你偷偷心动很久的小细节？'
  };

  const QA_PROMPTS = [
    '说一件我平时做过、让你偷偷心动很久的小细节？',
    '如果明天突然放假一整天，你最想拉我去做什么？',
    '回忆一下我们第一次见面，当时你心里最真实的想法是什么？',
    '你觉得我们俩最互补、最合拍的地方分别是哪里？',
    '如果可以瞬间移动到全世界任何一个角落约会，你会选哪里？',
    '我身上有没有某个很不起眼的小习惯，其实被你觉得特别可爱？',
    '以后一起住进属于我们的家，你最想在客厅放一样什么东西？',
    '吵架或心情低落时，我做哪一件事最能一秒把你哄好？',
    '如果给我们的爱情拍一部电影，你会起什么片名？',
    '今年剩下的日子里，你最期待和我一起解锁哪件事？',
    '哪一次聊天或哪一句话，让你突然觉得“就是这个人了”？',
    '如果老了以后头发都白了，你想象中我们周末会怎么过？'
  ];

  function updateBackendBadge() {
    const badge = $('#spaceBackendBadge');
    const badgeTxt = $('#spaceBackendText');
    const demoGuide = $('#spaceDemoGuide');
    if (IS_CLOUD && !session.isLocalSandbox) {
      if (badge) badge.classList.add('cloud-live');
      if (badgeTxt) badgeTxt.textContent = '☁️ Supabase 云端实时同步已连接';
      if (demoGuide) demoGuide.hidden = true;
    } else if (IS_CLOUD && session.isLocalSandbox) {
      if (badge) badge.classList.remove('cloud-live');
      if (badgeTxt) badgeTxt.textContent = '🧪 本地试玩沙盒（不写入你的 Supabase 云端库）';
      if (demoGuide) demoGuide.hidden = true;
    } else {
      if (badge) badge.classList.remove('cloud-live');
      if (badgeTxt) badgeTxt.textContent = '🧪 本地模拟模式 · 填 2 行配置秒连 Supabase 云端';
      if (demoGuide) demoGuide.hidden = false;
    }
  }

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

  const POKE_PACKS = {
    hug: {
      emoji: '💗',
      btnLabel: '💗 隔空戳一戳 · 发射抱抱泡泡！',
      bubbles: ['💗', '🤗', '🫧', '💞', '✨', '🩷'],
      lines: [
        '隔空给你一个 15 秒紧紧的大抱抱，把疲惫全吸走！',
        '此刻超级想把你揉进怀里，不许逃跑哟 💗'
      ]
    },
    kiss: {
      emoji: '😘',
      btnLabel: '😘 隔空戳一戳 · 发射亲亲泡泡！',
      bubbles: ['😘', '💋', '💗', '🌸', '🫧', '✨'],
      lines: [
        '啵唧！隔着屏幕偷偷往你脸颊盖下一枚草莓亲亲印章 😘',
        '发射一枚超甜飞吻，请我的小宝贝立刻抬头查收 💋'
      ]
    },
    feed: {
      emoji: '🍓',
      btnLabel: '🍓 隔空戳一戳 · 投喂草莓奶茶！',
      bubbles: ['🍓', '🧋', '🍰', '🧁', '🫧', '🍯'],
      lines: [
        '滴！全糖去冰草莓牛奶已隔空送达，记得按时开心呀 🍓',
        '投喂一颗超大号奶油草莓，吃完就会立刻想到我 🍰'
      ]
    },
    cling: {
      emoji: '🥺',
      btnLabel: '🥺 隔空戳一戳 · 撒娇求贴贴！',
      bubbles: ['🥺', '🧸', '💗', '🫧', '🎀', '✨'],
      lines: [
        '警告：你的专属小熊想念值已爆表，立刻申请贴贴充电 🥺',
        '委屈巴巴戳了你三下：快放下手机里的别的事，先哄哄我嘛 🧸'
      ]
    }
  };

  let pokeHideTimer = null;

  function triggerLovePokeStage({ emoji, badge, text, styleKey = 'hug', isIncoming = false }) {
    const stage = $('#lovePokeStage');
    const bubblesLayer = $('#pokeBubblesLayer');
    const popup = $('#lovePokePopup');
    const shell = $('.space-shell');
    if (!stage || !bubblesLayer) return;

    const pack = POKE_PACKS[styleKey] || POKE_PACKS.hug;

    // Micro-jelly screen wobble + mobile haptic vibration
    if (shell) {
      shell.classList.remove('poke-wobble');
      void shell.offsetWidth;
      shell.classList.add('poke-wobble');
    }
    try {
      if (navigator.vibrate) navigator.vibrate([35, 45, 70]);
    } catch { /* ignore */ }

    // Update center love bubble popup content
    $('#pokePopEmoji').textContent = emoji || pack.emoji;
    $('#pokePopBadge').textContent = badge;
    $('#pokePopText').textContent = text;
    const backBtn = $('#pokeBackBtn');
    if (backBtn) {
      backBtn.textContent = isIncoming ? '💞 立刻回戳 TA 一下！' : '💞 再多戳一次！';
    }

    // Spawn 16 glossy rising soap-love bubbles
    bubblesLayer.innerHTML = '';
    for (let i = 0; i < 16; i++) {
      const b = document.createElement('span');
      b.className = 'love-soap-bubble';
      const size = 44 + Math.floor(Math.random() * 40);
      b.style.width = `${size}px`;
      b.style.height = `${size}px`;
      b.style.fontSize = `${Math.round(size * 0.46)}px`;
      b.style.left = `${4 + Math.random() * 88}%`;
      b.style.animationDelay = `${(Math.random() * 0.55).toFixed(2)}s`;
      b.style.setProperty('--dur', `${(2.6 + Math.random() * 1.4).toFixed(2)}s`);
      b.style.setProperty('--drift', `${Math.round((Math.random() - 0.5) * 90)}px`);
      b.textContent = pack.bubbles[i % pack.bubbles.length];
      bubblesLayer.appendChild(b);
    }

    // Restart popup & shockwave animation cleanly
    stage.hidden = false;
    if (popup) {
      popup.style.animation = 'none';
      void popup.offsetWidth;
      popup.style.animation = '';
    }
    $$('.poke-shockwave', stage).forEach((ring) => {
      ring.style.animation = 'none';
      void ring.offsetWidth;
      ring.style.animation = '';
    });

    clearTimeout(pokeHideTimer);
    pokeHideTimer = setTimeout(() => {
      stage.hidden = true;
    }, 4800);
  }

  function hideLovePokeStage() {
    clearTimeout(pokeHideTimer);
    const stage = $('#lovePokeStage');
    if (stage) stage.hidden = true;
  }

  function partnerName() {
    if (!session.space) return '宝贝';
    return session.role === 'b' ? session.space.partner_a : session.space.partner_b;
  }

  async function handleRemoteEvent(payload) {
    if (!session.space || !payload || payload.channelId !== session.channelId) return;

    if (payload.type === 'deleted') {
      lockAndExitSpace();
      showGateAlert('ℹ️ 该私有空间已被另一半永久删除。');
      return;
    }

    if (payload.type === 'password_changed') {
      lockAndExitSpace();
      showGateAlert('🔑 对方刚刚修改了私有密码，请使用新密码重新解锁进入~');
      return;
    }

    if (payload.type === 'room_changed' && payload.newRoom) {
      session.roomCode = payload.newRoom;
      await subscribeRealtime(session.roomCode, session.password);
    }

    try {
      const fresh = await rpc('enter_couple_space', {
        p_room_code: session.roomCode,
        p_password: session.password
      });
      session.space = fresh;
      renderDashboard();
      if (payload.type === 'ping') {
        if (Audio()) {
          Audio().playHeartbeat(0.85);
          Audio().playCelebrate(1.08);
        }
        if (FX()) FX().celebrationRain(2200);
        triggerLovePokeStage({
          emoji: payload.emoji || '💗',
          badge: `${payload.emoji || '💗'} ${payload.sender} 隔空戳了戳你！`,
          text: payload.text || '此刻超级想抱抱你！',
          styleKey: payload.styleKey || 'hug',
          isIncoming: true
        });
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

  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('读取照片失败'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('不支持的图片格式'));
        img.onload = () => {
          const maxDim = 800;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          let dataUrl = canvas.toDataURL('image/jpeg', 0.78);
          if (dataUrl.length > 420000) {
            dataUrl = canvas.toDataURL('image/jpeg', 0.56);
          }
          resolve(dataUrl);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function calcAnnivCountdown(dateStr, repeatYearly) {
    const parts = String(dateStr || '').split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) {
      return { days: 0, label: '今天', isPast: false, sortKey: 99999 };
    }
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let target = new Date(parts[0], parts[1] - 1, parts[2]);

    if (repeatYearly) {
      target = new Date(today.getFullYear(), parts[1] - 1, parts[2]);
      if (target < today) {
        target = new Date(today.getFullYear() + 1, parts[1] - 1, parts[2]);
      }
    }

    const diffDays = Math.round((target.getTime() - today.getTime()) / 86400000);
    if (diffDays === 0) return { days: 0, label: '🎉 就是今天！', isPast: false, sortKey: 0 };
    if (diffDays > 0) return { days: diffDays, label: `还有 ${diffDays} 天`, isPast: false, sortKey: diffDays };
    return { days: Math.abs(diffDays), label: `已过去 ${Math.abs(diffDays)} 天`, isPast: true, sortKey: 50000 + Math.abs(diffDays) };
  }

  function openPhotoLightbox(photo) {
    const box = $('#photoLightbox');
    if (!box || !photo) return;
    session.lightboxPhotoId = photo.id;
    const frame = $('#lightboxImgFrame');
    frame.className = `lightbox-img-frame pfilter-${photo.filter || 'strawberry'}`;
    $('#lightboxImg').src = photo.image_data;
    $('#lightboxCaption').textContent = photo.caption || '定格这一刻的心动 ✨';
    $('#lightboxMeta').textContent = `📸 ${photo.uploader} 上传于 ${photo.photo_date || ''}`;
    $('#lightboxLikes').textContent = String(photo.likes || 1);
    box.hidden = false;
  }

  function renderAlbum(s) {
    const photos = Array.isArray(s.photos) ? s.photos : [];
    const cnt = $('#dashPhotoCount');
    if (cnt) cnt.textContent = `${photos.length} 张`;
    const grid = $('#spaceAlbumGrid');
    if (!grid) return;
    grid.innerHTML = '';

    if (!photos.length) {
      grid.innerHTML = '<p style="grid-column:1/-1; text-align:center; color:var(--ink-muted); padding:32px 0;">相册还是空的，快上传第一张专属于你们两个人的拍立得合照吧 📸</p>';
      return;
    }

    photos.forEach((p) => {
      const card = document.createElement('article');
      card.className = 'album-photo-card';
      card.innerHTML = `
        <div class="album-thumb-wrap pfilter-${p.filter || 'strawberry'}">
          <img alt="情侣拍立得" loading="lazy" />
        </div>
        <p class="album-photo-caption"></p>
        <div class="album-photo-meta">
          <span>${p.photo_date || ''}</span>
          <span style="color:var(--rose-deep); font-weight:800;">💗 ${p.likes || 1}</span>
        </div>
      `;
      $('img', card).src = p.image_data;
      $('.album-photo-caption', card).textContent = p.caption || '定格这一刻的心动 ✨';
      card.addEventListener('click', () => openPhotoLightbox(p));
      grid.appendChild(card);
    });
  }

  function renderAnniversaries(s) {
    const raw = Array.isArray(s.anniversaries) ? s.anniversaries : [];
    const cnt = $('#dashAnnivCount');
    if (cnt) cnt.textContent = `${raw.length} 个`;

    const enriched = raw
      .map((a) => ({ ...a, cd: calcAnnivCountdown(a.target_date, a.repeat_yearly) }))
      .sort((x, y) => x.cd.sortKey - y.cd.sortKey);

    const hero = $('#annivHeroNext');
    const upcoming = enriched.find((x) => !x.cd.isPast);
    if (hero) {
      if (upcoming) {
        hero.hidden = false;
        hero.innerHTML = `
          <div>
            <span style="font-size:0.78rem; font-weight:800; opacity:0.9;">✦ 最近即将到来的重要日子</span>
            <strong>${upcoming.emoji || '🎂'} ${upcoming.title}</strong>
            <small style="opacity:0.92;">日期：${upcoming.target_date}${upcoming.repeat_yearly ? ' · 每年循环' : ''}</small>
          </div>
          <div style="text-align:right;">
            <div class="anniv-hero-days">${upcoming.cd.days === 0 ? 'TODAY!' : `${upcoming.cd.days} 天`}</div>
            <small style="opacity:0.92;">${upcoming.cd.days === 0 ? '祝你们纪念日快乐 🎉' : '倒计时进行中 ✨'}</small>
          </div>
        `;
      } else {
        hero.hidden = true;
      }
    }

    const list = $('#spaceAnnivList');
    if (!list) return;
    list.innerHTML = '';
    if (!enriched.length) {
      list.innerHTML = '<p style="grid-column:1/-1; text-align:center; color:var(--ink-muted); padding:26px 0;">快在左侧添加你们的生日、纪念日或下次见面日期吧 🗓️</p>';
      return;
    }

    enriched.forEach((a) => {
      const card = document.createElement('div');
      card.className = 'anniv-card';
      card.innerHTML = `
        <div class="anniv-card-left">
          <span class="anniv-ico-box">${a.emoji || '🎂'}</span>
          <div>
            <h4></h4>
            <small>${a.target_date}${a.repeat_yearly ? ' · 每年' : ''}</small>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:6px;">
          <span class="anniv-days-pill">${a.cd.label}</span>
          <button type="button" class="space-msg-del" aria-label="删除纪念日">×</button>
        </div>
      `;
      $('h4', card).textContent = a.title;
      $('.space-msg-del', card).addEventListener('click', async () => {
        try {
          session.space = await rpc('couple_delete_anniversary', {
            p_room_code: session.roomCode,
            p_password: session.password,
            p_anniv_id: a.id
          });
          renderDashboard();
          broadcastEvent({ type: 'refresh', sender: myName() });
          if (Audio()) Audio().playPop(0.85);
        } catch (err) {
          if (Core()) Core().showBanner(formatFriendlyError(err));
        }
      });
      list.appendChild(card);
    });
  }

  function renderQA(s) {
    const entries = Array.isArray(s.qa_entries) ? s.qa_entries : [];
    const cnt = $('#dashQaCount');
    if (cnt) cnt.textContent = `${entries.length} 题`;

    const qEl = $('#qaCurrentQuestion');
    if (qEl) qEl.textContent = session.activeQaQuestion;

    const cur = entries.find((e) => e.question === session.activeQaQuestion);
    const hasA = Boolean(cur && cur.answer_a);
    const hasB = Boolean(cur && cur.answer_b);
    const bothDone = hasA && hasB;

    const statusDuo = $('#qaStatusDuo');
    if (statusDuo) {
      const viewA = bothDone
        ? cur.answer_a
        : hasA
          ? (session.role === 'a' ? `已封存：${cur.answer_a}` : `🔒 ${s.partner_a} 已作答，等你提交后同步翻牌！`)
          : `⏳ 等待 ${s.partner_a} 写下真心话...`;

      const viewB = bothDone
        ? cur.answer_b
        : hasB
          ? (session.role === 'b' ? `已封存：${cur.answer_b}` : `🔒 ${s.partner_b} 已作答，等你提交后同步翻牌！`)
          : `⏳ 等待 ${s.partner_b} 写下真心话...`;

      statusDuo.innerHTML = `
        <div class="qa-status-box${bothDone ? ' revealed' : ''}">
          <strong>🍓 ${s.partner_a} 的回答</strong>
          <span class="qa-txt-a"></span>
        </div>
        <div class="qa-status-box${bothDone ? ' revealed' : ''}">
          <strong>🍑 ${s.partner_b} 的回答</strong>
          <span class="qa-txt-b"></span>
        </div>
      `;
      $('.qa-txt-a', statusDuo).textContent = viewA;
      $('.qa-txt-b', statusDuo).textContent = viewB;
    }

    const archive = $('#spaceQaArchive');
    if (!archive) return;
    archive.innerHTML = '';
    if (!entries.length) {
      archive.innerHTML = '<p style="text-align:center; color:var(--ink-muted); padding:26px 0;">还没有问答记录，先回答左侧第一道盲盒默契题吧 🔮</p>';
      return;
    }

    entries.forEach((item) => {
      const done = Boolean(item.answer_a && item.answer_b);
      const card = document.createElement('article');
      card.className = 'qa-archive-item';
      card.style.cursor = 'pointer';
      card.innerHTML = `
        <div style="display:flex; justify-content:space-between; gap:8px; align-items:center;">
          <span class="qa-archive-q"></span>
          <span class="bucket-item-tag">${done ? '✨ 已翻牌' : '🔒 待另一半作答'}</span>
        </div>
        <div class="qa-archive-answers">
          <div class="qa-mini-ans"><strong>🍓 ${s.partner_a}</strong><span class="a-text"></span></div>
          <div class="qa-mini-ans"><strong>🍑 ${s.partner_b}</strong><span class="b-text"></span></div>
        </div>
      `;
      $('.qa-archive-q', card).textContent = item.question;
      $('.a-text', card).textContent = done ? item.answer_a : (item.answer_a ? (session.role === 'a' ? item.answer_a : '🔒 密封中（点此答题解锁）') : '待作答');
      $('.b-text', card).textContent = done ? item.answer_b : (item.answer_b ? (session.role === 'b' ? item.answer_b : '🔒 密封中（点此答题解锁）') : '待作答');
      card.addEventListener('click', () => {
        session.activeQaQuestion = item.question;
        renderQA(s);
        $('#spaceQaInput')?.focus();
      });
      archive.appendChild(card);
    });
  }

  function renderRituals(s) {
    const rituals = (s.rituals && typeof s.rituals === 'object') ? s.rituals : { checkins: {}, streak: 0, wishes: [] };
    const checkins = rituals.checkins || {};
    const today = todayISO();
    const rec = checkins[today] || { ma: false, mb: false, na: false, nb: false };
    const streak = Number(rituals.streak || 0);

    const streakBadge = $('#ritualStreakBadge');
    if (streakBadge) streakBadge.textContent = `累计陪伴打卡 ${streak} 次`;

    const morningPills = $('#morningDuoPills');
    if (morningPills) {
      morningPills.innerHTML = `
        <span class="ritual-badge${rec.ma ? ' checked' : ''}">${rec.ma ? '✓' : '○'} ${s.partner_a} ${rec.ma ? '已早安' : '未打卡'}</span>
        <span class="ritual-badge${rec.mb ? ' checked' : ''}">${rec.mb ? '✓' : '○'} ${s.partner_b} ${rec.mb ? '已早安' : '未打卡'}</span>
      `;
    }
    const nightPills = $('#nightDuoPills');
    if (nightPills) {
      nightPills.innerHTML = `
        <span class="ritual-badge${rec.na ? ' checked' : ''}">${rec.na ? '✓' : '○'} ${s.partner_a} ${rec.na ? '已晚安' : '未打卡'}</span>
        <span class="ritual-badge${rec.nb ? ' checked' : ''}">${rec.nb ? '✓' : '○'} ${s.partner_b} ${rec.nb ? '已晚安' : '未打卡'}</span>
      `;
    }

    const banner = $('#ritualTodayBanner');
    if (banner) {
      if (rec.ma && rec.mb && rec.na && rec.nb) {
        banner.textContent = '🏆 满级陪伴！今天你们的双向早安与晚安已全部点亮 💞';
      } else if (rec.ma && rec.mb) {
        banner.textContent = '☀️ 今日双向早安已达成！记得今晚睡前再来互道晚安 🌙';
      } else if (rec.na && rec.nb) {
        banner.textContent = '🌙 今晚双向晚安已达成！祝你们做同一个甜甜的梦 ✨';
      } else {
        banner.textContent = `今日打卡进度（${today}）：点亮下方按钮向 ${partnerName()} 报个早晚安 💗`;
      }
    }

    // Wishes
    const wishes = Array.isArray(rituals.wishes) ? rituals.wishes : [];
    const wCnt = $('#dashWishCount');
    if (wCnt) wCnt.textContent = `${wishes.length} 颗星`;
    const wList = $('#spaceWishList');
    if (!wList) return;
    wList.innerHTML = '';

    if (!wishes.length) {
      wList.innerHTML = '<p style="grid-column:1/-1; text-align:center; color:var(--ink-muted); padding:26px 0;">星罐还是空的，快投进第一颗双人心愿星吧 🌠</p>';
      return;
    }

    wishes.forEach((w) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `wish-star-card${w.done ? ' done' : ''}`;
      btn.innerHTML = `
        <span>${w.done ? '🌟 已共同实现！' : '✨ 许愿星'}</span>
        <strong></strong>
        <small></small>
      `;
      $('strong', btn).textContent = w.text;
      $('small', btn).textContent = w.by ? `由 ${w.by} 投入星罐 · 点击标记实现` : '点击标记实现';
      btn.addEventListener('click', async (e) => {
        const nextRituals = JSON.parse(JSON.stringify(rituals));
        const target = (nextRituals.wishes || []).find((x) => x.id === w.id);
        if (target) target.done = !target.done;
        try {
          session.space = await rpc('couple_update_rituals', {
            p_room_code: session.roomCode,
            p_password: session.password,
            p_rituals: nextRituals
          });
          renderDashboard();
          broadcastEvent({ type: 'refresh', sender: myName() });
          if (target?.done) {
            if (Audio()) Audio().playCelebrate(0.85);
            if (Core()) {
              Core().addSweetness(8, e.clientX, e.clientY);
              Core().showBanner(`🌟 太棒啦！共同心愿「${w.text}」已点亮实现！`);
            }
          } else if (Audio()) {
            Audio().playPop(0.9);
          }
        } catch (err) {
          if (Core()) Core().showBanner(formatFriendlyError(err));
        }
      });
      wList.appendChild(btn);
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

    renderAlbum(s);
    renderAnniversaries(s);
    renderQA(s);
    renderRituals(s);
    updateBackendBadge();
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
    session.isLocalSandbox = false;
    $('#spaceDashView').hidden = true;
    $('#spaceGateView').hidden = false;
    showGateAlert('');
    updateBackendBadge();
    if (Audio()) Audio().playPop(0.85);
    if (Core()) Core().showBanner('🔒 已安全锁上私有空间大门');
  }

  function initCoupleSpace() {
    updateBackendBadge();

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

    // 1-Click Local Sandbox Demo (NEVER pollutes live Supabase database!)
    const demoBtn = $('#tryDemoSpaceBtn');
    if (demoBtn) {
      demoBtn.addEventListener('click', async () => {
        showGateAlert('');
        session.isLocalSandbox = true;
        try {
          const space = await localRPC('enter_couple_space', { p_room_code: 'woobb-520', p_password: '5201314' });
          await enterUnlockedSpace(space, 'woobb-520', '5201314', 'a');
          if (Core()) Core().showBanner('🧪 已进入本地试玩示例空间（仅本机演示，绝不写入你的 Supabase 云端库）');
        } catch (err) {
          session.isLocalSandbox = false;
          showGateAlert(formatFriendlyError(err));
        }
      });
    }

    // Submit: Enter Existing Space (Uses live Supabase Cloud when configured!)
    const enterForm = $('#enterSpaceForm');
    if (enterForm) {
      enterForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        showGateAlert('');
        session.isLocalSandbox = false;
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

    // Submit: Create New Space (Uses live Supabase Cloud when configured!)
    const createForm = $('#createSpaceForm');
    if (createForm) {
      createForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        showGateAlert('');
        session.isLocalSandbox = false;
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

    // Real-Time "Miss You" Love Ping with 4 Poke Styles & Dynamic Bubble Stage
    let selectedPokeStyle = 'hug';

    $$('[data-poke-style]', $('#pokeStyleRow')).forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('[data-poke-style]', $('#pokeStyleRow')).forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        selectedPokeStyle = btn.getAttribute('data-poke-style') || 'hug';
        const pack = POKE_PACKS[selectedPokeStyle] || POKE_PACKS.hug;
        const lbl = $('#sendPingBtnLabel');
        if (lbl) lbl.textContent = pack.btnLabel;
        if (Audio()) Audio().playPop(1.15);
      });
    });

    async function fireLovePoke(e) {
      if (!session.space) return;
      const pack = POKE_PACKS[selectedPokeStyle] || POKE_PACKS.hug;
      const line = pack.lines[Math.floor(Math.random() * pack.lines.length)];
      try {
        session.space = await rpc('couple_send_message', {
          p_room_code: session.roomCode,
          p_password: session.password,
          p_sender: myName(),
          p_kind: 'ping',
          p_content: line,
          p_emoji: pack.emoji
        });
        renderDashboard();
        broadcastEvent({
          type: 'ping',
          sender: myName(),
          text: line,
          emoji: pack.emoji,
          styleKey: selectedPokeStyle
        });
        if (Audio()) {
          Audio().playHeartbeat(0.8);
          Audio().playCelebrate(1.05);
        }
        if (FX()) FX().celebrationRain(1800);
        if (Core()) Core().addSweetness(10, e?.clientX, e?.clientY);
        triggerLovePokeStage({
          emoji: pack.emoji,
          badge: `${pack.emoji} 已向 ${partnerName()} 发射爱情泡泡波！`,
          text: line,
          styleKey: selectedPokeStyle,
          isIncoming: false
        });
      } catch (err) {
        if (Core()) Core().showBanner(formatFriendlyError(err));
      }
    }

    $('#sendLovePingBtn')?.addEventListener('click', fireLovePoke);
    $('#pokeCloseBtn')?.addEventListener('click', hideLovePokeStage);
    $('#pokeBackBtn')?.addEventListener('click', (e) => {
      hideLovePokeStage();
      fireLovePoke(e);
    });
    $('#lovePokeStage')?.addEventListener('click', (e) => {
      if (e.target.id === 'lovePokeStage') hideLovePokeStage();
    });

    // Space Settings Modal (Update Room Code / Change Password / Delete Space)
    const settingsModal = $('#spaceSettingsModal');
    const settingsAlert = $('#settingsAlert');

    function showSettingsAlert(msg) {
      if (!settingsAlert) return;
      if (!msg) {
        settingsAlert.hidden = true;
        settingsAlert.textContent = '';
      } else {
        settingsAlert.hidden = false;
        settingsAlert.textContent = msg;
      }
    }

    function switchSettingsTab(tabName) {
      $$('[data-stab]', settingsModal).forEach((t) => {
        const active = t.getAttribute('data-stab') === tabName;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      $('#updateRoomForm').hidden = tabName !== 'room';
      $('#changePassForm').hidden = tabName !== 'password';
      $('#deleteSpaceForm').hidden = tabName !== 'delete';
      showSettingsAlert('');
    }

    function openSettingsModal() {
      if (!session.space || !settingsModal) return;
      $('#editRoomCode').value = session.space.room_code;
      $('#editPartnerA').value = session.space.partner_a;
      $('#editPartnerB').value = session.space.partner_b;
      $('#editStartDate').value = session.space.start_date;
      $('#oldPassInput').value = '';
      $('#newPassInput').value = '';
      $('#confirmPassInput').value = '';
      $('#deleteConfirmRoom').value = '';
      $('#deleteConfirmPass').value = '';
      $('#deleteRoomEcho').textContent = `#${session.space.room_code}`;
      $('#deleteRoomHint').textContent = session.space.room_code;
      switchSettingsTab('room');
      settingsModal.hidden = false;
      if (Audio()) Audio().playPop(1.05);
    }

    function closeSettingsModal() {
      if (settingsModal) settingsModal.hidden = true;
      showSettingsAlert('');
    }

    $('#openSettingsBtn')?.addEventListener('click', openSettingsModal);
    $('#closeSettingsBtn')?.addEventListener('click', closeSettingsModal);
    settingsModal?.addEventListener('click', (e) => {
      if (e.target === settingsModal) closeSettingsModal();
    });

    $$('[data-stab]', settingsModal).forEach((btn) => {
      btn.addEventListener('click', () => {
        switchSettingsTab(btn.getAttribute('data-stab') || 'room');
        if (Audio()) Audio().playPop(1.08);
      });
    });

    // Settings Form 1: Update Room Code & Couple Profile
    $('#updateRoomForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!session.space) return;
      showSettingsAlert('');
      const newRoom = $('#editRoomCode').value.trim().toLowerCase();
      const newA = $('#editPartnerA').value.trim();
      const newB = $('#editPartnerB').value.trim();
      const newDate = $('#editStartDate').value;
      try {
        const updated = await rpc('couple_update_settings', {
          p_room_code: session.roomCode,
          p_password: session.password,
          p_new_room_code: newRoom,
          p_partner_a: newA,
          p_partner_b: newB,
          p_start_date: newDate
        });
        const changedRoom = updated.room_code !== session.roomCode;
        if (changedRoom) {
          broadcastEvent({ type: 'room_changed', newRoom: updated.room_code, sender: myName() });
          session.roomCode = updated.room_code;
          await subscribeRealtime(session.roomCode, session.password);
        } else {
          broadcastEvent({ type: 'refresh', sender: myName() });
        }
        session.space = updated;
        renderDashboard();
        closeSettingsModal();
        if (Audio()) Audio().playCelebrate(0.85);
        if (Core()) Core().showBanner(`✅ 空间资料已更新！当前房间暗号：#${updated.room_code}`);
      } catch (err) {
        showSettingsAlert(formatFriendlyError(err));
      }
    });

    // Settings Form 2: Change Password
    $('#changePassForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!session.space) return;
      showSettingsAlert('');
      const oldPass = $('#oldPassInput').value.trim();
      const newPass = $('#newPassInput').value.trim();
      const confirmPass = $('#confirmPassInput').value.trim();
      if (newPass !== confirmPass) {
        showSettingsAlert('🥺 两次输入的新密码不一致，请再核对一下哟！');
        return;
      }
      if (newPass.length < 4) {
        showSettingsAlert(ERROR_MAP.INVALID_PASSWORD);
        return;
      }
      try {
        const updated = await rpc('couple_change_password', {
          p_room_code: session.roomCode,
          p_old_password: oldPass,
          p_new_password: newPass
        });
        broadcastEvent({ type: 'password_changed', sender: myName() });
        session.password = newPass;
        session.space = updated;
        await subscribeRealtime(session.roomCode, session.password);
        closeSettingsModal();
        if (Audio()) Audio().playCelebrate(0.9);
        if (Core()) Core().showBanner('🔑 私有空间密码修改成功！记得告诉你的小宝贝新密码哦~');
      } catch (err) {
        showSettingsAlert(formatFriendlyError(err));
      }
    });

    // Settings Form 3: Permanently Delete Space
    $('#deleteSpaceForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!session.space) return;
      showSettingsAlert('');
      const typedRoom = $('#deleteConfirmRoom').value.trim().toLowerCase();
      const typedPass = $('#deleteConfirmPass').value.trim();
      if (typedRoom !== session.roomCode) {
        showSettingsAlert(`⚠️ 请输入准确的当前房间暗号「${session.roomCode}」以防误删！`);
        return;
      }
      try {
        await rpc('delete_couple_space', {
          p_room_code: session.roomCode,
          p_password: typedPass
        });
        const deletedName = session.roomCode;
        broadcastEvent({ type: 'deleted', sender: myName() });
        closeSettingsModal();
        lockAndExitSpace();
        if (Audio()) Audio().playPop(0.75);
        if (Core()) Core().showBanner(`🗑️ 私有空间 #${deletedName} 已永久删除并清空所有记录。`, 4500);
      } catch (err) {
        showSettingsAlert(formatFriendlyError(err));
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

    // 5-Module Tab Switcher inside Private Space
    $$('[data-smod]', $('#spaceModuleTabs')).forEach((btn) => {
      btn.addEventListener('click', () => {
        const mod = btn.getAttribute('data-smod');
        $$('[data-smod]', $('#spaceModuleTabs')).forEach((b) => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-selected', String(active));
        });
        $$('.space-module-panel').forEach((panel) => {
          const active = panel.id === `smod-${mod}`;
          panel.hidden = !active;
          panel.classList.toggle('active', active);
        });
        if (Audio()) Audio().playPop(1.1);
      });
    });

    // --- Module 2: Photo Album Handlers ---
    const photoDateEl = $('#spacePhotoDate');
    if (photoDateEl) photoDateEl.value = todayISO();

    $$('[data-pfilter]', $('#photoFilterRow')).forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('[data-pfilter]', $('#photoFilterRow')).forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        session.photoFilter = btn.getAttribute('data-pfilter') || 'strawberry';
        const prev = $('#photoPreviewImg');
        if (prev) prev.className = `photo-preview-img pfilter-${session.photoFilter}`;
        if (Audio()) Audio().playPop(1.1);
      });
    });

    $('#spacePhotoFile')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const compressed = await compressImageFile(file);
        session.pendingPhotoData = compressed;
        const prev = $('#photoPreviewImg');
        const holder = $('#photoDropPlaceholder');
        if (prev) {
          prev.src = compressed;
          prev.className = `photo-preview-img pfilter-${session.photoFilter}`;
          prev.hidden = false;
        }
        if (holder) holder.hidden = true;
        if (Audio()) Audio().playPop(1.2);
      } catch (err) {
        if (Core()) Core().showBanner(formatFriendlyError(err));
      }
    });

    $('#spacePhotoForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!session.space) return;
      if (!session.pendingPhotoData) {
        if (Core()) Core().showBanner('📷 请先点击虚线框选择一张照片哦~');
        return;
      }
      const caption = $('#spacePhotoCaption').value.trim() || '定格这一刻的心动 ✨';
      const photoDate = $('#spacePhotoDate').value || todayISO();
      try {
        session.space = await rpc('couple_add_photo', {
          p_room_code: session.roomCode,
          p_password: session.password,
          p_uploader: myName(),
          p_caption: caption,
          p_photo_date: photoDate,
          p_filter: session.photoFilter,
          p_image_data: session.pendingPhotoData
        });
        session.pendingPhotoData = '';
        $('#spacePhotoFile').value = '';
        $('#spacePhotoCaption').value = '';
        $('#photoPreviewImg').hidden = true;
        $('#photoDropPlaceholder').hidden = false;
        renderDashboard();
        broadcastEvent({ type: 'refresh', sender: myName() });
        if (Audio()) Audio().playCelebrate(0.9);
        if (Core()) {
          Core().addSweetness(10);
          Core().showBanner('📸 新拍立得已冲洗存入你们的私密情侣相册！');
        }
      } catch (err) {
        if (Core()) Core().showBanner(formatFriendlyError(err));
      }
    });

    // Lightbox Controls
    const closeLightbox = () => {
      const box = $('#photoLightbox');
      if (box) box.hidden = true;
      session.lightboxPhotoId = null;
    };
    $('#closeLightboxBtn')?.addEventListener('click', closeLightbox);
    $('#photoLightbox')?.addEventListener('click', (e) => {
      if (e.target.id === 'photoLightbox') closeLightbox();
    });
    $('#lightboxLikeBtn')?.addEventListener('click', async (e) => {
      if (!session.space || !session.lightboxPhotoId) return;
      try {
        session.space = await rpc('couple_like_photo', {
          p_room_code: session.roomCode,
          p_password: session.password,
          p_photo_id: session.lightboxPhotoId
        });
        const updated = (session.space.photos || []).find((p) => p.id === session.lightboxPhotoId);
        if (updated) $('#lightboxLikes').textContent = String(updated.likes || 1);
        renderDashboard();
        broadcastEvent({ type: 'refresh', sender: myName() });
        if (Audio()) Audio().playPop(1.28);
        if (Core()) Core().addSweetness(5, e.clientX, e.clientY);
      } catch (err) {
        if (Core()) Core().showBanner(formatFriendlyError(err));
      }
    });
    $('#lightboxDelBtn')?.addEventListener('click', async () => {
      if (!session.space || !session.lightboxPhotoId) return;
      try {
        session.space = await rpc('couple_delete_photo', {
          p_room_code: session.roomCode,
          p_password: session.password,
          p_photo_id: session.lightboxPhotoId
        });
        closeLightbox();
        renderDashboard();
        broadcastEvent({ type: 'refresh', sender: myName() });
        if (Audio()) Audio().playPop(0.85);
        if (Core()) Core().showBanner('🗑️ 照片已从私密相册移除');
      } catch (err) {
        if (Core()) Core().showBanner(formatFriendlyError(err));
      }
    });

    // --- Module 3: Anniversary Countdown Handlers ---
    const annivDateEl = $('#annivDateInput');
    if (annivDateEl) annivDateEl.value = daysFromNowISO(30);

    $$('[data-aemoji]', $('#annivEmojiRow')).forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('[data-aemoji]', $('#annivEmojiRow')).forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        session.annivEmoji = btn.getAttribute('data-aemoji') || '🎂';
        if (Audio()) Audio().playPop(1.1);
      });
    });

    $('#spaceAnnivForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!session.space) return;
      const title = $('#annivTitleInput').value.trim();
      const targetDate = $('#annivDateInput').value;
      const repeatYearly = $('#annivRepeatCheck').checked;
      if (!title || !targetDate) return;
      try {
        session.space = await rpc('couple_add_anniversary', {
          p_room_code: session.roomCode,
          p_password: session.password,
          p_title: title,
          p_target_date: targetDate,
          p_emoji: session.annivEmoji,
          p_repeat_yearly: repeatYearly,
          p_created_by: myName()
        });
        $('#annivTitleInput').value = '';
        renderDashboard();
        broadcastEvent({ type: 'refresh', sender: myName() });
        if (Audio()) Audio().playCelebrate(0.85);
        if (Core()) {
          Core().addSweetness(8);
          Core().showBanner(`🗓️ 纪念日「${title}」已加入倒计时墙！`);
        }
      } catch (err) {
        if (Core()) Core().showBanner(formatFriendlyError(err));
      }
    });

    // --- Module 4: Blind Couple Q&A Handlers ---
    $('#nextQaPromptBtn')?.addEventListener('click', () => {
      session.qaPromptIdx = (session.qaPromptIdx + 1) % QA_PROMPTS.length;
      session.activeQaQuestion = QA_PROMPTS[session.qaPromptIdx];
      if (session.space) renderQA(session.space);
      if (Audio()) Audio().playChime(session.qaPromptIdx);
    });

    $('#spaceQaForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!session.space) return;
      const input = $('#spaceQaInput');
      const answer = input.value.trim();
      if (!answer) return;
      try {
        session.space = await rpc('couple_submit_qa', {
          p_room_code: session.roomCode,
          p_password: session.password,
          p_question: session.activeQaQuestion,
          p_role: session.role,
          p_answer: answer
        });
        input.value = '';
        const entry = (session.space.qa_entries || []).find((x) => x.question === session.activeQaQuestion);
        const bothDone = Boolean(entry && entry.answer_a && entry.answer_b);
        renderDashboard();
        broadcastEvent({ type: 'refresh', sender: myName() });
        if (bothDone) {
          if (Audio()) Audio().playCelebrate(1.1);
          if (FX()) FX().celebrationRain(2000);
          if (Core()) Core().showBanner('🎉 双方都已作答！双人盲盒默契答案已同步翻牌揭晓！', 4200);
        } else {
          if (Audio()) Audio().playWaxBreak();
          if (Core()) Core().showBanner(`🔒 你的答案已密封！快叫 ${partnerName()} 来作答解锁双方真心话~`);
        }
        if (Core()) Core().addSweetness(8);
      } catch (err) {
        if (Core()) Core().showBanner(formatFriendlyError(err));
      }
    });

    // --- Module 5: Daily Goodmorning / Goodnight Check-In & Starry Wish Jar ---
    async function doRitualCheckin(slot, e) {
      if (!session.space) return;
      const rituals = JSON.parse(JSON.stringify(
        (session.space.rituals && typeof session.space.rituals === 'object')
          ? session.space.rituals
          : { checkins: {}, streak: 0, wishes: [] }
      ));
      if (!rituals.checkins) rituals.checkins = {};
      const today = todayISO();
      const rec = rituals.checkins[today] || { ma: false, mb: false, na: false, nb: false };
      const field = slot === 'morning'
        ? (session.role === 'a' ? 'ma' : 'mb')
        : (session.role === 'a' ? 'na' : 'nb');

      if (!rec[field]) {
        rec[field] = true;
        rituals.streak = Number(rituals.streak || 0) + 1;
      }
      rituals.checkins[today] = rec;

      try {
        session.space = await rpc('couple_update_rituals', {
          p_room_code: session.roomCode,
          p_password: session.password,
          p_rituals: rituals
        });
        renderDashboard();
        broadcastEvent({ type: 'refresh', sender: myName() });
        const mutual = slot === 'morning' ? (rec.ma && rec.mb) : (rec.na && rec.nb);
        if (mutual) {
          if (Audio()) Audio().playCelebrate(1.1);
          if (FX()) FX().celebrationRain(2000);
          if (Core()) Core().showBanner(slot === 'morning' ? '☀️ 双向早安达成！祝你们今天元气满糖！' : '🌙 双向晚安达成！祝你们在梦里重逢 ✨');
        } else {
          if (Audio()) Audio().playChime(5);
          if (Core()) Core().showBanner(slot === 'morning' ? `☀️ ${myName()} 已送出今日早安，等待 ${partnerName()} 回应~` : `🌙 ${myName()} 已送出今晚晚安，好梦哟~`);
        }
        if (Core()) Core().addSweetness(7, e?.clientX, e?.clientY);
      } catch (err) {
        if (Core()) Core().showBanner(formatFriendlyError(err));
      }
    }

    $('#checkinMorningBtn')?.addEventListener('click', (e) => doRitualCheckin('morning', e));
    $('#checkinNightBtn')?.addEventListener('click', (e) => doRitualCheckin('night', e));

    $('#spaceWishForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!session.space) return;
      const input = $('#spaceWishInput');
      const text = input.value.trim();
      if (!text) return;
      const rituals = JSON.parse(JSON.stringify(
        (session.space.rituals && typeof session.space.rituals === 'object')
          ? session.space.rituals
          : { checkins: {}, streak: 0, wishes: [] }
      ));
      if (!Array.isArray(rituals.wishes)) rituals.wishes = [];
      rituals.wishes.unshift({
        id: `w_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        text: text.slice(0, 64),
        by: myName(),
        done: false
      });
      try {
        session.space = await rpc('couple_update_rituals', {
          p_room_code: session.roomCode,
          p_password: session.password,
          p_rituals: rituals
        });
        input.value = '';
        renderDashboard();
        broadcastEvent({ type: 'refresh', sender: myName() });
        if (Audio()) Audio().playCelebrate(0.8);
        if (Core()) {
          Core().addSweetness(6);
          Core().showBanner('🌠 新的双人心愿星已投入星罐！');
        }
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
