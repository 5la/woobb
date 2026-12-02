/* ==========================================================================
   Woobb.com · 追贝 — Interactive Expansion Pack
   1. 100-Day Love Timeline Stepper
   2. 5-Round Couple Telepathy Quiz + Persona Diagnosis
   3. High-DPI Canvas Candy Spin Wheel (Truth & Dare)
   4. Playable 8-Key Strawberry Piano + Auto Demo Melodies + Emoji Cipher
   5. Shakeable Glass Candy Jar Fortune + 25-Quote Editorial Archive
   6. 16-Item Couple Bucket List with localStorage Persistence
   ========================================================================== */

(function () {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const Audio = () => window.WoobbAudio;
  const FX = () => window.WoobbFX;
  const Core = () => window.WoobbCore;

  async function copyText(str, okMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(str);
      }
    } catch { /* fallback below */ }
    if (Core()) Core().showBanner(okMsg || '📋 已复制到剪贴板，快去粘贴发给 TA 吧！');
  }

  /* ------------------------------------------------------------------------
     1. 100-Day Love Timeline Stepper (恋爱升温手账)
     ------------------------------------------------------------------------ */
  const TIMELINE_DATA = [
    {
      badge: 'CHAPTER 01',
      emoji: '🫧',
      title: 'Day 01 · 从“刚好路过”到“其实我是专门找你”',
      sub: '关键词：轻试探 · 制造共同话题 · 零压力邀约',
      body: '暧昧最上头的瞬间，是两个人都假装镇定，却悄悄在输入框里删删改改五分钟。这个阶段不需要沉重的承诺，只需要一次轻松有趣的契机——比如一起拧一颗约会扭蛋，或者测测彼此的恋爱默契度，把“我想约你”藏进一场游戏里。',
      chatA: '“我刚在追贝抽到一张傍晚吃草莓甜筒的约会票，系统说缺一位搭档 🍓”',
      chatB: '“这么巧？那我勉为其难帮系统完成任务好啦 💗”',
      tip: '💡 追贝建议：先用「约会扭蛋机」或「双人默契快问」自然破冰！',
      target: '#playground',
      tab: 'gacha'
    },
    {
      badge: 'CHAPTER 02',
      emoji: '🌙',
      title: 'Day 14 · 把每天最后一句“晚安”，只留给同一个人',
      sub: '关键词：深夜分享欲 · 共享歌单 · 暗语暗号',
      body: '当分享欲开始不受控制——路边偶遇的小猫、下班时粉紫色的云、耳机里循环的副歌，都想第一时间拍给 TA 看。这时候用草莓暗语发一条只有你们能解开的悄悄话，或者在糖果罐里抽一句睡前晚安，心动就会悄悄发酵。',
      chatA: '“给你发了一串草莓密语，解开之前不许睡觉 🍓🫧✨”',
      chatB: '“解开了！！你居然说今天偷看了我四次 🙈”',
      tip: '💡 追贝建议：试试「草莓钢琴与密语翻译器」或「糖果情话罐」！',
      target: '#playground',
      tab: 'piano'
    },
    {
      badge: 'CHAPTER 03',
      emoji: '💘',
      title: 'Day 30 · 藏不住的偏爱，需要一场亮晶晶的官宣',
      sub: '关键词：直球告白 · 火漆拆信 · 心跳飙升',
      body: '双向奔赴到了临界点，缺的往往不是喜欢，而是一个让彼此永生难忘的瞬间。把所有没说出口的温柔写进 3D 火漆追贝信，发一个专属链接给 TA；或者打开“逃跑的拒绝告白台”，看 TA 笑着把鼠标点向「好呀，当然愿意」。',
      chatA: '“别点拒绝啦，那个按钮长腿跑路了，快把这封火漆信拆开看看 💌”',
      chatB: '“好啦好啦，早就想答应你了，以后请多多宠爱你的小宝贝！”',
      tip: '💡 追贝建议：前往「3D 火漆情书工坊」封印一条专属告白链接！',
      target: '#studio',
      tab: null
    },
    {
      badge: 'CHAPTER 04',
      emoji: '🍓',
      title: 'Day 99 · 把平凡的烟火日常，过成发光的纪念日',
      sub: '关键词：撒娇特权 · 刮刮乐哄好 · 共同清单',
      body: '在一起久了最珍贵的，是依然愿意为小事费心思。吵架闹别扭时递出一张「生气一键哄好刮刮乐」，周末窝在沙发上转一次「真心话大冒险转盘」，把一起完成的小事一件件勾选打卡，日常就会一直冒甜泡。',
      chatA: '“不气啦，快把这张玫瑰金刮刮乐刮开，今天特权全归你 🪄”',
      chatB: '“哼，刮出免单奶茶投喂券了，立刻生效不许反悔 🧋”',
      tip: '💡 追贝建议：打开「玫瑰金刮刮乐」或「恋爱 16 件小事清单」！',
      target: '#bucketlist',
      tab: null
    },
    {
      badge: 'CHAPTER ∞',
      emoji: '✨',
      title: 'Day ∞ · 爱不是追到就结束，是每天都想再追你一次',
      sub: '关键词：长期浪漫 · 双向奔赴 · Woo Baby',
      body: '真正长久的亲密关系，不是热情褪去后的习惯，而是见过彼此最真实的模样后，依然会因为 TA 笑起来的样子心跳加速。把每一次旅行、每一次拥抱和每一张拍立得贴在追贝墙上，继续一起奔向下一个春夏秋冬。',
      chatA: '“今天把第 12 件恋爱小事打钩啦，下一件想去海边看日出 🌅”',
      chatB: '“好呀，无论去哪，牵好我的手就永远不会走散 💞”',
      tip: '💡 追贝建议：去「双向奔赴拍立得墙」贴下今天的心动瞬间！',
      target: '#wall',
      tab: null
    }
  ];

  function initLoveTimeline() {
    const stepper = $('#timelineStepper');
    const jumpBtn = $('#timelineJumpBtn');
    if (!stepper) return;

    let currentStep = 0;

    function renderStep(idx) {
      currentStep = idx;
      const item = TIMELINE_DATA[idx];
      $$('.step-pill', stepper).forEach((btn, i) => btn.classList.toggle('active', i === idx));

      $('#timelineStageBadge').textContent = item.badge;
      $('#timelineEmoji').textContent = item.emoji;
      $('#timelineTitle').textContent = item.title;
      $('#timelineSub').textContent = item.sub;
      $('#timelineBody').textContent = item.body;
      $('#timelineChatA').textContent = item.chatA;
      $('#timelineChatB').textContent = item.chatB;
      $('#timelineTip').textContent = item.tip;
    }

    $$('.step-pill', stepper).forEach((btn) => {
      btn.addEventListener('click', (e) => {
        const idx = Number(btn.getAttribute('data-step')) || 0;
        renderStep(idx);
        if (Audio()) Audio().playChime(idx);
        if (Core()) Core().addSweetness(5, e.clientX, e.clientY);
      });
    });

    if (jumpBtn) {
      jumpBtn.addEventListener('click', () => {
        const item = TIMELINE_DATA[currentStep];
        if (item.tab && Core()) Core().switchPlaygroundTab(item.tab);
        const el = $(item.target);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (Audio()) Audio().playPop(1.15);
      });
    }

    renderStep(0);
  }

  /* ------------------------------------------------------------------------
     2. 5-Round Couple Telepathy Quiz (双人默契快问快答)
     ------------------------------------------------------------------------ */
  const QUIZ_ROUNDS = [
    {
      q: '下雨天原本计划好的户外约会突然泡汤了，你们最可能？',
      hint: '选出最戳中你的那一个，看看你们的浪漫频率有多契合！',
      options: [
        { ico: '☔', title: '撑一把伞去压雨后的马路', desc: '踩着倒映霓虹的水洼，买两杯热饮笑成傻瓜', type: 'spark' },
        { ico: '🛋️', title: '立刻切换宅家电影 + 热可可模式', desc: '拉上窗帘窝在同一条毯子里重温老爱情片', type: 'pudding' },
        { ico: '🍰', title: '拐进街角甜品店点两块草莓蛋糕', desc: '听着窗外雨声慢悠悠聊天，把遗憾变成甜味', type: 'sunset' },
        { ico: '📸', title: '就近逛美术馆或拍复古四格大头贴', desc: '把突发状况变成意料之外的宝藏记忆', type: 'starlight' }
      ]
    },
    {
      q: '如果两人拌嘴闹了点小别扭，超过 10 分钟谁先破冰？',
      hint: '恋爱里的小摩擦，往往藏着最可爱的偏爱方式。',
      options: [
        { ico: '🧸', title: '递上一杯奶茶或小零食偷偷求和', desc: '嘴上不说软话，行动早把偏爱写满脸上了', type: 'pudding' },
        { ico: '💬', title: '立刻发一条可爱表情包 + 认真撒娇', desc: '“不气了好不好，再不理我小熊要融化了”', type: 'spark' },
        { ico: '🤗', title: '直接走过去抱住对方 10 秒不松手', desc: '拥抱是世界上最快的静音与和解快捷键', type: 'sunset' },
        { ico: '💌', title: '冷静两分钟后写一段真诚的小作文', desc: '把委屈和爱都好好说清楚，绝不留隔夜情绪', type: 'starlight' }
      ]
    },
    {
      q: '周末清晨难得不用设闹钟，自然醒后的第一件事是？',
      hint: '最放松的时刻，最能看出两个人的相处温度。',
      options: [
        { ico: '☀️', title: '迷迷糊糊往对方怀里再赖床 20 分钟', desc: '听着彼此心跳和窗外阳光，享受慢半拍的幸福', type: 'pudding' },
        { ico: '🍳', title: '一起去菜市场或厨房折腾双人早午餐', desc: '煎一颗溏心蛋，把烟火气过成电影画面', type: 'sunset' },
        { ico: '📱', title: '醒来第一秒给 TA 发早安和窗外天空', desc: '就算隔着屏幕也要把今日份思念准时送达', type: 'spark' },
        { ico: '🚗', title: '临时起意来一场说走就走的短途兜风', desc: '打开喜欢的歌单，把周末开往海边或山野', type: 'starlight' }
      ]
    },
    {
      q: '挑一份没有理由的小惊喜送给对方，你会偏爱哪一种？',
      hint: '比起价格，对方拆开那一刻亮起来的眼神才最珍贵。',
      options: [
        { ico: '💐', title: '下班顺路买的一小束鲜花或草莓', desc: '“路过花店觉得很像你，就带回来啦”', type: 'sunset' },
        { ico: '🎁', title: '悄悄记下 TA 上个月提过的心愿好物', desc: '用超强细节记忆力给 TA 一个“你居然记得”的暴击', type: 'starlight' },
        { ico: '🎫', title: '亲手做一沓可以随时兑换的宠爱券', desc: '拥抱券、按摩券、免单奶茶券全部安排到位', type: 'pudding' },
        { ico: '💌', title: '一封带火漆印章的专属追贝告白网页', desc: '仪式感与惊喜度双双拉满，还能永久保存', type: 'spark' }
      ]
    },
    {
      q: '如果现在有一张随时起飞的双人秘密机票，你最想带 TA 去？',
      hint: '最后一题！选完立刻解锁专属追贝恋爱化学反应报告 ✨',
      options: [
        { ico: '🌊', title: '橘子汽水色落日的温柔海边', desc: '光脚踩在沙滩上听海浪，牵手等到星星亮起来', type: 'sunset' },
        { ico: '❄️', title: '飘着初雪的温暖木屋与热汤小镇', desc: '外面雪花纷飞，屋里一起捧着热茶靠肩看书', type: 'pudding' },
        { ico: '🎡', title: '满是烟花与霓虹的童话游乐园', desc: '戴上可爱发箍疯狂拍照，当一整天无忧小孩', type: 'spark' },
        { ico: '🌌', title: '能看见整条银河的旷野星空露营地', desc: '在宇宙之下分享一副耳机，许下关于未来的约定', type: 'starlight' }
      ]
    }
  ];

  const QUIZ_RESULTS = {
    spark: {
      score: '99.6%',
      title: '🍓 草莓气泡型 · 高甜元气同频恋人',
      desc: '你们的恋爱像刚拧开的冰镇草莓气泡水，处处都是细碎又明亮的笑声！你们擅长把普通瞬间玩出新鲜感，一句俏皮话、一次突发奇想的约会都能让对方心跳加速。永远保持少年感与热烈的分享欲，是你们最迷人的超能力。',
      traits: ['#元气满糖', '#分享欲爆棚', '#永远热恋', '#直球偏爱']
    },
    sunset: {
      score: '99.2%',
      title: '🍑 橘子晚霞型 · 细腻温柔治愈恋人',
      desc: '你们的相处自带电影滤镜，既热烈又松弛。不用刻意找话题，哪怕只是并肩散步、分吃一份甜品，空气里都飘着恰到好处的温柔。你们最懂得用行动和拥抱接住彼此的小情绪，是能让对方彻底卸下防备的避风港。',
      traits: ['#晚霞氛围感', '#温柔治愈', '#情绪稳定', '#细水长流']
    },
    pudding: {
      score: '99.8%',
      title: '🍯 焦糖布丁型 · 黏糊软萌宠溺恋人',
      desc: '甜度严重超标警报！你们是彼此最合格的“专属小宝贝”，擅长用贴贴、投喂和花式撒娇化解所有生活疲惫。别人眼里的琐碎日常，在你们这里都是双向宠溺的游乐场——只要窝在一起，哪里都是全世界最甜的角落。',
      traits: ['#520%黏人精', '#投喂达人', '#一键哄好', '#满级宠爱']
    },
    starlight: {
      score: '99.4%',
      title: '🌌 银河极光型 · 灵魂共振默契恋人',
      desc: '你们既拥有浪漫的仪式感，又拥有深度的灵魂契合。你记得 TA 随口提过的小心愿，TA 也总能读懂你没说出口的温柔。你们一起奔赴远方，也一起认真经营当下，是既能聊星星宇宙、又能并肩走过四季的理想拍档。',
      traits: ['#细节天花板', '#灵魂默契', '#仪式感拉满', '#双向奔赴']
    }
  };

  function initTelepathyQuiz() {
    const qBox = $('#quizQuestionBox');
    const rBox = $('#quizResultBox');
    const optsEl = $('#quizOptions');
    if (!qBox || !rBox || !optsEl) return;

    let step = 0;
    let tally = { spark: 0, sunset: 0, pudding: 0, starlight: 0 };
    let lastResult = QUIZ_RESULTS.spark;

    function renderRound() {
      const round = QUIZ_ROUNDS[step];
      qBox.hidden = false;
      rBox.hidden = true;
      $('#quizStepTag').textContent = `ROUND ${step + 1} / ${QUIZ_ROUNDS.length} · 默契感应中`;
      $('#quizBarFill').style.width = `${((step + 1) / QUIZ_ROUNDS.length) * 100}%`;
      $('#quizQuestionTitle').textContent = round.q;
      $('#quizQuestionHint').textContent = round.hint;

      optsEl.innerHTML = '';
      round.options.forEach((opt) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'quiz-opt-btn';
        btn.innerHTML = `
          <span class="quiz-opt-ico">${opt.ico}</span>
          <span><strong>${opt.title}</strong><small>${opt.desc}</small></span>
        `;
        btn.addEventListener('click', (e) => {
          tally[opt.type] = (tally[opt.type] || 0) + 1;
          if (Audio()) Audio().playChime(step + 1);
          if (Core()) Core().addSweetness(6, e.clientX, e.clientY);

          if (step + 1 < QUIZ_ROUNDS.length) {
            step += 1;
            renderRound();
          } else {
            showResult(e);
          }
        });
        optsEl.appendChild(btn);
      });
    }

    function showResult(e) {
      const winner = Object.entries(tally).sort((a, b) => b[1] - a[1])[0][0];
      lastResult = QUIZ_RESULTS[winner] || QUIZ_RESULTS.spark;
      qBox.hidden = true;
      rBox.hidden = false;

      $('#quizResultScore').textContent = lastResult.score;
      $('#quizResultTitle').textContent = lastResult.title;
      $('#quizResultDesc').textContent = lastResult.desc;
      $('#quizResultTraits').innerHTML = lastResult.traits.map((t) => `<span>${t}</span>`).join('');

      if (Audio()) Audio().playCelebrate(1);
      if (FX()) FX().celebrationRain(2000);
      if (Core()) Core().addSweetness(15, e?.clientX, e?.clientY);
    }

    const restartBtn = $('#quizRestartBtn');
    if (restartBtn) {
      restartBtn.addEventListener('click', () => {
        step = 0;
        tally = { spark: 0, sunset: 0, pudding: 0, starlight: 0 };
        renderRound();
        if (Audio()) Audio().playPop(1.1);
      });
    }

    const toLetterBtn = $('#quizToLetterBtn');
    if (toLetterBtn) {
      toLetterBtn.addEventListener('click', () => {
        const body = $('#letterBody');
        if (body) {
          body.value = `刚在 Woobb 追贝测出我们是「${lastResult.title}」（契合度 ${lastResult.score}）！${lastResult.desc}`;
          if (Core()) Core().syncLetterPreview();
        }
        const studio = $('#studio');
        if (studio) studio.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (Core()) Core().showBanner('💌 恋爱人格诊断已写入 3D 火漆情书，快去封印发给 TA 吧！');
      });
    }

    renderRound();
  }

  /* ------------------------------------------------------------------------
     3. High-DPI Canvas Candy Spin Wheel (真心话 & 甜蜜大冒险转盘)
     ------------------------------------------------------------------------ */
  const WHEEL_DECKS = {
    truth: [
      { short: '初见心动', title: '第一次对我产生心动感觉是哪一瞬间？', desc: '不许敷衍说“一直都喜欢”！请尽量还原当时的天气、穿搭或者那句让你脸红的话 💗' },
      { short: '三个优点', title: '认真夸出我身上三个你最迷恋的小细节', desc: '可以是笑起来的梨涡、认真的眼神，或是某个连我自己都没注意到的可爱习惯 ✨' },
      { short: '吃醋瞬间', title: '老实交代，你有没有偷偷吃过我的醋？', desc: '说说那次心里酸酸的小剧场，说完立刻奖励一个大大的抱抱作为安抚 🍋' },
      { short: '私藏照片', title: '翻出手机里你最喜欢的一张我的照片给我看', desc: '分享一下为什么最偏爱那一张，顺便看看有没有偷偷存下什么搞怪抓拍 📸' },
      { short: '未来画面', title: '你脑海里关于我们五年后最甜的一个画面是什么？', desc: '是养一只小猫、一起窝在客厅看电影，还是牵手在异国街头迷路？说说你的浪漫剧本 🏡' },
      { short: '专属昵称', title: '如果只能给我起一个全世界独一无二的昵称，叫什么？', desc: '起完之后今天一整天都要这样叫我，不许害羞笑场 🍓' },
      { short: '心动情歌', title: '哪首歌的前奏一响起，你脑海里立刻会出现我？', desc: '现在就点开那首歌，或者轻轻哼出最让你想起我的那两句歌词 🎧' },
      { short: '最甜回忆', title: '在一起以来，哪一次约会让你回来后开心了好几天？', desc: '回味一下那天发生的小插曲，顺便约定下次一起复刻那份快乐 🎡' }
    ],
    dare: [
      { short: '对视十秒', title: '深情对视 10 秒钟，谁先笑场谁请喝奶茶！', desc: '眼睛不许乱飘哦，看看是谁先忍不住红了耳朵根 🧋' },
      { short: '语音撒娇', title: '立刻录一条 8 秒超甜撒娇语音发给对方收藏', desc: '台词参考：“宝贝，今天想你想得冒泡啦，快抱抱我嘛~” 🎙️' },
      { short: '掌心画心', title: '闭上眼睛，让对方在你的手心里画一颗爱心', desc: '感受指尖微微痒痒的温度，然后顺势十指紧扣 30 秒 💞' },
      { short: '三连自拍', title: '立刻一起拍一组“比心 + 贴脸 + 搞怪”三连拍！', desc: '不许美颜重拍超过三次，最真实灿烂的笑容才最珍贵 📸' },
      { short: '土味情话', title: '用最深情的播音腔对 TA 说一句超甜情话', desc: '“你知道我为什么爱喝草莓牛奶吗？因为你比它还甜三分！” 🍓' },
      { short: '公主宠爱', title: '立刻帮对方揉肩或递一杯温水，开启 5 分钟贴身管家模式', desc: '全程面带微笑，随时响应小宝贝的撒娇指令 👑' },
      { short: '点歌献唱', title: '给对方清唱两句你最喜欢的甜系情歌', desc: '跑调也没关系，恋爱里认真唱歌的样子自带满分滤镜 🎵' },
      { short: '立刻拥抱', title: '不管此刻在做什么，马上给对方一个 15 秒满满的拥抱！', desc: '如果是异地，请立刻打开视频比一个大大的心发过去 🤗' }
    ]
  };

  const WHEEL_COLORS = ['#ff8fab', '#ffb5a7', '#ffd6a5', '#c8b6ff', '#ff99c8', '#a9def9', '#b8f2e6', '#ffc2d4'];

  function initRomanceWheel() {
    const canvas = $('#romanceWheelCanvas');
    const centerBtn = $('#wheelSpinBtn');
    const actionBtn = $('#wheelSpinActionBtn');
    const copyBtn = $('#wheelCopyBtn');
    const modeSwitch = $('#wheelModeSwitch');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let mode = 'truth';
    let currentAngle = 0;
    let spinning = false;
    let lastItem = WHEEL_DECKS.truth[0];

    function drawWheel() {
      const items = WHEEL_DECKS[mode];
      const W = canvas.width;
      const H = canvas.height;
      const cx = W / 2;
      const cy = H / 2;
      const r = W / 2 - 10;
      const slice = (Math.PI * 2) / items.length;

      ctx.clearRect(0, 0, W, H);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(currentAngle);

      items.forEach((item, i) => {
        const start = i * slice - Math.PI / 2;
        const end = start + slice;

        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, r, start, end);
        ctx.closePath();
        ctx.fillStyle = WHEEL_COLORS[i % WHEEL_COLORS.length];
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Label
        ctx.save();
        ctx.rotate(start + slice / 2);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#3b1929';
        ctx.font = '700 15px "Quicksand", "Noto Sans SC", sans-serif';
        ctx.fillText(item.short, r - 22, 0);
        ctx.restore();
      });

      // Decorative rim pearls
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI * 2) / 16;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (r - 6), Math.sin(a) * (r - 6), 3.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.fill();
      }

      ctx.restore();
    }

    function spinWheel(e) {
      if (spinning) return;
      spinning = true;
      const items = WHEEL_DECKS[mode];
      const slice = (Math.PI * 2) / items.length;
      const extraSpins = Math.PI * 2 * (5 + Math.random() * 3);
      const startAngle = currentAngle;
      const targetAngle = startAngle + extraSpins + Math.random() * Math.PI * 2;
      const duration = 3100;
      const startTime = performance.now();
      let lastTickIdx = -1;

      function animate(now) {
        const t = Math.min(1, (now - startTime) / duration);
        // Smooth quintic ease-out
        const eased = 1 - Math.pow(1 - t, 4);
        currentAngle = startAngle + (targetAngle - startAngle) * eased;
        drawWheel();

        const norm = ((-currentAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const idx = Math.floor(norm / slice) % items.length;
        if (idx !== lastTickIdx) {
          lastTickIdx = idx;
          if (Audio()) Audio().playPop(0.95 + (idx % 4) * 0.12);
        }

        if (t < 1) {
          requestAnimationFrame(animate);
        } else {
          spinning = false;
          lastItem = items[idx];
          $('#wheelModeBadge').textContent = mode === 'truth' ? 'TRUTH · 甜蜜真心话' : 'DARE · 心动大冒险';
          $('#wheelResultTitle').textContent = `🎯 ${lastItem.title}`;
          $('#wheelResultDesc').textContent = lastItem.desc;
          if (Audio()) Audio().playCelebrate(0.95);
          if (Core()) Core().addSweetness(12, e?.clientX, e?.clientY);
        }
      }
      requestAnimationFrame(animate);
    }

    if (centerBtn) centerBtn.addEventListener('click', spinWheel);
    if (actionBtn) actionBtn.addEventListener('click', spinWheel);

    if (modeSwitch) {
      $$('[data-wheel-mode]', modeSwitch).forEach((btn) => {
        btn.addEventListener('click', () => {
          if (spinning) return;
          $$('[data-wheel-mode]', modeSwitch).forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          mode = btn.getAttribute('data-wheel-mode') || 'truth';
          $('#wheelModeBadge').textContent = mode === 'truth' ? 'TRUTH · 甜蜜真心话' : 'DARE · 心动大冒险';
          drawWheel();
          if (Audio()) Audio().playPop(1.1);
        });
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        copyText(`🎡【Woobb 追贝转盘挑战】${lastItem.title} —— ${lastItem.desc}`, '📋 题目已复制，快发给 TA 接受挑战吧！');
      });
    }

    drawWheel();
  }

  /* ------------------------------------------------------------------------
     4. Playable 8-Key Strawberry Piano + Auto Demos + Emoji Love Cipher
     ------------------------------------------------------------------------ */
  const PIANO_FREQS = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77, 1046.5];
  const PIANO_LYRICS = [
    '🍓 Do — 第一次遇见你的心动信号',
    '🍑 Re — 晚风轻轻吹过你的发梢',
    '🌸 Mi — 想把今天的甜都分你一半',
    '🫧 Fa — 冒泡的草莓苏打只给你喝',
    '✨ Sol — 你笑起来的时候整片天空都亮了',
    '🎀 La — 偷偷牵住你的手不许松开',
    '💌 Si — 今晚月色很美，我想你也是',
    '💗 Do+ — Woo Baby，偏爱永远满格！'
  ];
  const PIANO_DEMOS = {
    star: [0, 0, 4, 4, 5, 5, 4, -1, 3, 3, 2, 2, 1, 1, 0],
    sunset: [2, 4, 5, 7, 5, 4, 2, 1, 0, 2, 4, 5, 4, 2, 0],
    waltz: [0, 2, 4, 7, 6, 4, 5, 3, 1, 4, 2, 0]
  };

  // 16 distinct romantic emojis mapping 4-bit hex nibbles (0-F) losslessly!
  const CIPHER_EMOJIS = ['🍓', '🍑', '🍒', '💌', '💗', '🫧', '✨', '🌸', '🎀', '🧁', '🌙', '🍯', '🧸', '🍬', '🦋', '💞'];

  function encodeEmojiCipher(text) {
    const bytes = new TextEncoder().encode(text);
    let out = '🍓W·';
    bytes.forEach((b) => {
      out += CIPHER_EMOJIS[(b >> 4) & 0xf] + CIPHER_EMOJIS[b & 0xf];
    });
    return out;
  }

  function decodeEmojiCipher(str) {
    const clean = str.replace(/^🍓W·/, '').trim();
    const chars = Array.from(clean).filter((c) => CIPHER_EMOJIS.includes(c));
    if (chars.length < 2 || chars.length % 2 !== 0) return null;
    const bytes = new Uint8Array(chars.length / 2);
    for (let i = 0; i < chars.length; i += 2) {
      const hi = CIPHER_EMOJIS.indexOf(chars[i]);
      const lo = CIPHER_EMOJIS.indexOf(chars[i + 1]);
      if (hi < 0 || lo < 0) return null;
      bytes[i / 2] = (hi << 4) | lo;
    }
    try {
      return new TextDecoder().decode(bytes);
    } catch {
      return null;
    }
  }

  function initPianoAndCipher() {
    const keys = $$('.piano-key');
    const lyricBar = $('#pianoLyricBar');
    let demoTimers = [];

    function triggerKey(idx) {
      const keyEl = keys[idx];
      if (!keyEl) return;
      keyEl.classList.add('pressed');
      clearTimeout(keyEl._t);
      keyEl._t = setTimeout(() => keyEl.classList.remove('pressed'), 220);

      if (Audio()) {
        Audio().playTone(PIANO_FREQS[idx], 0.14, 0.72, 'sine');
        Audio().playTone(PIANO_FREQS[idx] * 2, 0.035, 0.35, 'triangle', 0.02);
      }
      if (lyricBar) lyricBar.textContent = PIANO_LYRICS[idx];

      const r = keyEl.getBoundingClientRect();
      if (FX() && r.width > 0) FX().burst(r.left + r.width / 2, r.top + 20, 7);
    }

    keys.forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        const idx = Number(btn.getAttribute('data-note'));
        triggerKey(idx);
        if (Core()) Core().addSweetness(2);
      });
    });

    // Keyboard A-K support when piano panel is active and not typing
    const keyMap = { a: 0, s: 1, d: 2, f: 3, g: 4, h: 5, j: 6, k: 7 };
    window.addEventListener('keydown', (e) => {
      const panel = $('#panel-piano');
      if (!panel || !panel.classList.contains('active')) return;
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      const idx = keyMap[e.key.toLowerCase()];
      if (typeof idx === 'number') triggerKey(idx);
    });

    // Demo melody buttons
    $$('[data-demo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        demoTimers.forEach((id) => clearTimeout(id));
        demoTimers = [];
        const seq = PIANO_DEMOS[btn.getAttribute('data-demo')] || PIANO_DEMOS.star;
        seq.forEach((note, step) => {
          const tid = setTimeout(() => {
            if (note >= 0) triggerKey(note);
          }, step * 310);
          demoTimers.push(tid);
        });
        if (Core()) Core().addSweetness(8);
      });
    });

    // Cipher Translator
    const plainEl = $('#cipherPlainInput');
    const codeEl = $('#cipherCodeOutput');
    const encBtn = $('#cipherEncodeBtn');
    const decBtn = $('#cipherDecodeBtn');
    const cpyBtn = $('#cipherCopyBtn');

    if (encBtn && plainEl && codeEl) {
      encBtn.addEventListener('click', (e) => {
        const raw = plainEl.value.trim();
        if (!raw) return;
        codeEl.value = encodeEmojiCipher(raw);
        if (Audio()) Audio().playCelebrate(0.75);
        if (Core()) {
          Core().addSweetness(7, e.clientX, e.clientY);
          Core().showBanner('🍓 草莓恋爱密语已生成！复制发给 TA，让 TA 来 woobb.com 解密~');
        }
      });
    }

    if (decBtn && plainEl && codeEl) {
      decBtn.addEventListener('click', (e) => {
        const decoded = decodeEmojiCipher(codeEl.value || '');
        if (decoded) {
          plainEl.value = decoded;
          if (Audio()) Audio().playWaxBreak();
          if (Core()) {
            Core().addSweetness(8, e.clientX, e.clientY);
            Core().showBanner(`🔓 解密成功：「${decoded}」`);
          }
        } else if (Core()) {
          Core().showBanner('🥺 这段文字不是有效的追贝草莓密语，先点左边“加密”生成一段试试吧！');
        }
      });
    }

    if (cpyBtn && codeEl) {
      cpyBtn.addEventListener('click', () => {
        if (!codeEl.value.trim() && plainEl) codeEl.value = encodeEmojiCipher(plainEl.value.trim() || '今晚好想见你');
        copyText(codeEl.value, '🍓 草莓暗语已复制！快发去微信考考你的小宝贝~');
      });
    }
  }

  /* ------------------------------------------------------------------------
     5. Shakeable Candy Jar Fortune + 25-Quote Editorial Archive
     ------------------------------------------------------------------------ */
  const FORTUNES = [
    { rank: '✦ 上上签 · 满糖偏爱', color: '幸运色：草莓奶油粉', title: '「宜：主动发一句想你，忌：口是心非」', verse: '今天的晚风偏甜，主动靠近的那一步会被 TA 稳稳接住。发一张你此刻眼前看见的天空或饮品，顺便补一句“看到这个就想到你”。' },
    { rank: '✦ 大吉签 · 心动共振', color: '幸运色：蜜桃橘子汽水', title: '「宜：共享同一副耳机，忌：独自胡思乱想」', verse: '你心里藏着的小期待，其实对方也在悄悄回应。今晚挑一首温柔的歌发给 TA，问一句“这首歌是不是很像我们”。' },
    { rank: '✦ 满糖签 · 惊喜掉落', color: '幸运色：香槟奶油金', title: '「宜：顺路带一份小甜点，忌：等节日才浪漫」', verse: '没有理由的偏爱最让人心动。哪怕只是一颗草莓大福或一杯热拿铁，递到 TA 手里的那一秒就是今天的纪念日。' },
    { rank: '✦ 桃花签 · 双向引力', color: '幸运色：薰衣草微醺紫', title: '「宜：认真夸夸对方的眼睛，忌：把喜欢藏心里」', verse: '别吝啬直白的赞美！今天认真夸奖 TA 的一个细节，对方嘴上说着“哪有啦”，心里其实早已乐开了花。' },
    { rank: '✦ 贴贴签 · 温暖加倍', color: '幸运色：薄荷青提奶绿', title: '「宜：给 TA 一个 15 秒长抱，忌：敷衍回“嗯嗯”」', verse: '亲密关系最好的保鲜剂，是把回复多写五个字、把拥抱多留五秒钟。今天份的温柔能量，已经为你全额充值完毕。' },
    { rank: '✦ 官宣签 · 仪式满分', color: '幸运色：玫瑰丝绒红', title: '「宜：封印一封火漆追贝信，忌：错过最佳时机」', verse: '星轨已经替你们排好了最甜的角度，如果你有酝酿很久的心里话，今天就是把它装进火漆信封寄出的绝佳时机！' }
  ];

  const QUOTES_DB = {
    goodnight: [
      { text: '“月亮打烊了，但我想你的开关忘关了。晚安我的小贝，明天睁眼第一个想见的人还是你。”', note: '适用场景：睡前聊完天准备互道晚安，让 TA 笑着盖好被子。' },
      { text: '“今天辛苦啦，把所有烦心事都寄存在我这里保管，你只负责安心做个草莓味的美梦。”', note: '适用场景：TA 今天加班或有点累，用这句话温柔哄睡。' },
      { text: '“晚安的意思是：今晚梦里见；如果没梦到，那明天醒来立刻见。”', note: '适用场景：热恋期睡前小撩，甜而不腻。' },
      { text: '“宇宙那么大，星星那么多，我只偏心地球上此刻正准备睡觉的这一颗小宝贝。”', note: '适用场景：深夜语音挂断后的文字补刀，安全感拉满。' },
      { text: '“把明天的早安提前预约一下吧，免得醒来太想你排不上队。”', note: '适用场景：睡前留一个小钩子，第二天顺理成章继续聊。' }
    ],
    direct: [
      { text: '“别人问我理想型是什么，以前我说不出来，遇见你以后我只需要报你的名字。”', note: '适用场景：直球表白或纪念日卡片，坚定又真诚。' },
      { text: '“我对你的喜欢不是三分钟热度，是每天看见你，都想重新再追你一次。”', note: '适用场景：Woobb 追贝精神代表句，日常突然撒糖必杀。' },
      { text: '“世界很吵，消息很多，但只要是你发来的，连标点符号我都觉得偏甜。”', note: '适用场景：聊天间隙突然来一句，瞬间拉满偏爱感。' },
      { text: '“我不想只做你通讯录里的置顶，我想做你所有开心和委屈时的第一反应。”', note: '适用场景：表达认真走下去的心意，温暖有分量。' },
      { text: '“全世界的晚霞我都想拍给你看，但其实我最想看的是晚霞映在你脸上的样子。”', note: '适用场景：傍晚拍天空发给 TA 时配文，浪漫指数爆表。' }
    ],
    flirt: [
      { text: '“刚刚路过甜品店，老板问我今天要几分糖，我说不用了，刚跟某个很甜的人聊完天。”', note: '适用场景：暧昧升温期轻松开撩，自然不油腻。' },
      { text: '“我怀疑你偷偷给我的微信施了魔法，不然怎么每次看到你名字心跳就超速？”', note: '适用场景：刚熟悉不久，带一点俏皮暗示。' },
      { text: '“周末天气预报说适合散步和喝奶茶，唯一缺的条件是你有没有空陪我。”', note: '适用场景：高情商自然邀约，给对方舒服的台阶。' },
      { text: '“别对我笑得那么好看呀，我本来定力就不强，这下更想光明正大追你了。”', note: '适用场景：对方发来照片或见面笑起来后，直击心巴。' },
      { text: '“我们之间好像只差一个正式的名分，或者一场只属于两个人的日落约会。”', note: '适用场景：暧昧冲刺阶段推一把窗户纸！' }
    ],
    miss: [
      { text: '“地图上我们隔着好几百公里，可只要手机亮起你的消息，距离就瞬间归零了。”', note: '适用场景：异地恋想念泛滥的傍晚，安抚彼此。' },
      { text: '“今天风很好、云很软、奶茶三分糖刚好，唯独差一个你站在我左边。”', note: '适用场景：一个人吃饭或散步时发给异地的 TA。' },
      { text: '“我把每次想你都攒成了一张拥抱券，等下次见面，记得连本带利一次性还给我。”', note: '适用场景：约定下次见面的倒计时，充满期待。' },
      { text: '“就算现在不能牵你的手，我也一直在看同一轮月亮、奔向同一个有你的明天。”', note: '适用场景：跨城恋爱的深夜情绪共鸣。' },
      { text: '“车票可以改签，航班可能晚点，但我想奔向你的心永远准点起飞。”', note: '适用场景：准备启程去看对方前发的一句心动预告。' }
    ],
    coax: [
      { text: '“报告小宝贝：认错小熊已火速赶到现场，申请立刻用拥抱和奶茶抵消今天的不开心！”', note: '适用场景：闹小情绪时轻松破冰，让对方忍不住笑出声。' },
      { text: '“讲道理哪有讲爱你重要呀，不管刚才怎么啦，我永远先站在你这边。”', note: '适用场景：恋爱情绪价值天花板，瞬间融化委屈。' },
      { text: '“别皱眉啦，皱眉会把好运吓跑的；把不开心全吐给我，我来负责把它变成草莓味。”', note: '适用场景：TA 遇到工作学习挫败时，温柔兜底。' },
      { text: '“我错了嘛，惩罚我今天全天听你指挥、顺便再多爱你两百倍好不好？”', note: '适用场景：自己惹对方生气后的软萌诚恳认错。' },
      { text: '“生气可以，但不许生超过十分钟哦，因为第十一分钟我就会忍不住想抱你。”', note: '适用场景：撒娇式哄人，立刻给台阶和好。' }
    ]
  };

  function initCandyJarAndQuotes() {
    // 1) Candy Jar
    const jarVisual = $('#candyJarVisual');
    const shakeBtn = $('#shakeJarBtn');
    const copyFortuneBtn = $('#copyFortuneBtn');
    let fIdx = 0;

    function shakeAndDraw(e) {
      if (!jarVisual) return;
      jarVisual.classList.remove('shaking');
      void jarVisual.offsetWidth;
      jarVisual.classList.add('shaking');
      if (Audio()) Audio().playGachaSpin();

      fIdx = (fIdx + 1 + Math.floor(Math.random() * (FORTUNES.length - 1))) % FORTUNES.length;
      const item = FORTUNES[fIdx];

      setTimeout(() => {
        $('#fortuneRank').textContent = item.rank;
        $('#fortuneColor').textContent = item.color;
        $('#fortuneTitle').textContent = item.title;
        $('#fortuneVerse').textContent = item.verse;
        if (Audio()) Audio().playChime(fIdx);
        if (Core()) Core().addSweetness(7, e?.clientX, e?.clientY);
      }, 360);
    }

    if (jarVisual) jarVisual.addEventListener('click', shakeAndDraw);
    if (shakeBtn) shakeBtn.addEventListener('click', shakeAndDraw);
    if (copyFortuneBtn) {
      copyFortuneBtn.addEventListener('click', () => {
        const f = FORTUNES[fIdx];
        copyText(`🍬【Woobb 今日追贝签】${f.rank}\n${f.title}\n${f.verse}`, '🍬 今日恋爱上上签已复制，快分享给 TA！');
      });
    }

    // 2) 25-Quote Library
    const catPills = $('#quoteCatPills');
    let curCat = 'goodnight';
    let qIdx = 0;

    function renderQuote() {
      const list = QUOTES_DB[curCat];
      const item = list[qIdx];
      $('#quoteCounter').textContent = `${qIdx + 1} / ${list.length}`;
      $('#quoteMainText').textContent = item.text;
      $('#quoteSceneNote').textContent = item.note;
    }

    if (catPills) {
      $$('[data-qcat]', catPills).forEach((btn) => {
        btn.addEventListener('click', () => {
          $$('[data-qcat]', catPills).forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          curCat = btn.getAttribute('data-qcat') || 'goodnight';
          qIdx = 0;
          renderQuote();
          if (Audio()) Audio().playPop(1.1);
        });
      });
    }

    const prevBtn = $('#prevQuoteBtn');
    const nextBtn = $('#nextQuoteBtn');
    const copyQBtn = $('#copyQuoteBtn');
    const toLetterBtn = $('#quoteToLetterBtn');

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        const len = QUOTES_DB[curCat].length;
        qIdx = (qIdx - 1 + len) % len;
        renderQuote();
        if (Audio()) Audio().playPop(0.95);
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', (e) => {
        const len = QUOTES_DB[curCat].length;
        qIdx = (qIdx + 1) % len;
        renderQuote();
        if (Audio()) Audio().playPop(1.1);
        if (Core()) Core().addSweetness(3, e.clientX, e.clientY);
      });
    }

    if (copyQBtn) {
      copyQBtn.addEventListener('click', (e) => {
        const clean = QUOTES_DB[curCat][qIdx].text.replace(/^[“"]|[”"]$/g, '');
        copyText(clean, '💌 高甜情话已复制，去微信发给你的小宝贝吧！');
        if (Core()) Core().addSweetness(5, e.clientX, e.clientY);
      });
    }

    if (toLetterBtn) {
      toLetterBtn.addEventListener('click', () => {
        const clean = QUOTES_DB[curCat][qIdx].text.replace(/^[“"]|[”"]$/g, '');
        const body = $('#letterBody');
        if (body) {
          body.value = clean;
          if (Core()) Core().syncLetterPreview();
        }
        const studio = $('#studio');
        if (studio) studio.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (Core()) Core().showBanner('💌 这句情话已经写进你的 3D 火漆情书啦！');
      });
    }

    renderQuote();
  }

  /* ------------------------------------------------------------------------
     6. 16-Item Interactive Couple Bucket List (恋爱 16 件浪漫小事打卡)
     ------------------------------------------------------------------------ */
  const BUCKET_KEY = 'woobb_bucket_v1';
  const CAT_LABELS = { daily: '🍓 甜蜜日常', ritual: '✨ 仪式浪漫', night: '🌙 深夜治愈', travel: '✈️ 远方约定' };
  const DEFAULT_BUCKET = [
    { id: 'b1', cat: 'daily', title: '分吃同一支草莓甜筒', desc: '在微风徐徐的傍晚慢慢走，把最甜的最后一口留给对方。', done: true },
    { id: 'b2', cat: 'night', title: '共享一副蓝牙耳机散步', desc: '一人一只耳机听同一首宝藏情歌，世界瞬间安静下来。', done: true },
    { id: 'b3', cat: 'ritual', title: '拍一组复古四格大头贴', desc: '摆出最可爱的比心与搞怪表情，各自夹一张在手机壳背面。', done: true },
    { id: 'b4', cat: 'daily', title: '一起逛超市做一顿双人晚餐', desc: '推着购物车挑选爱吃的零食，把厨房变成浪漫私房餐厅。', done: false },
    { id: 'b5', cat: 'ritual', title: '亲手给对方写一封纸质或火漆信', desc: '把平时不好意思当面说的感谢与偏爱，郑重落笔留存。', done: false },
    { id: 'b6', cat: 'travel', title: '去海边看一次橘子色日落', desc: '光脚踩在软软的沙滩上，等到天空从粉红变成深蓝。', done: false },
    { id: 'b7', cat: 'night', title: '下雨天窝在沙发重看老电影', desc: '盖同一条毛毯，配两杯热可可和窗外滴滴答答的雨声。', done: false },
    { id: 'b8', cat: 'daily', title: '在书店互相挑一本夹纸条的书', desc: '在扉页写下想对 TA 说的话，让阅读也变成双向思念。', done: false },
    { id: 'b9', cat: 'ritual', title: '一起 DIY 一个草莓奶油蛋糕', desc: '在蛋糕上画对方的 Q 版小脸，画歪了也要笑个不停。', done: false },
    { id: 'b10', cat: 'travel', title: '坐一次日落时的摩天轮', desc: '在离天空最近的最高点，认真牵手许下关于未来的心愿。', done: false },
    { id: 'b11', cat: 'night', title: '深夜压马路吃便利店关东煮', desc: '避开白天的喧闹，数着路灯慢悠悠聊彼此小时候的糗事。', done: false },
    { id: 'b12', cat: 'daily', title: '互相给对方挑选一套约会穿搭', desc: '解锁彼此没尝试过的新风格，顺便当一天的专属摄影师。', done: false },
    { id: 'b13', cat: 'travel', title: '一起看今年冬天的第一场初雪', desc: '共用一条温暖围巾，在雪地里踩出并排的两行脚印。', done: false },
    { id: 'b14', cat: 'ritual', title: '为彼此收藏一个专属纪念日歌单', desc: '每次旅行和重要日子都添进一首歌，老了以后再慢慢听。', done: false },
    { id: 'b15', cat: 'night', title: '连麦或面对面讲一个睡前故事', desc: '温柔哄对方入睡，把坏情绪全部挡在梦境之外。', done: false },
    { id: 'b16', cat: 'travel', title: '来一场没有攻略的周末短途兜风', desc: '打开车窗吹自由的风，开到哪里好看就在哪里停下来拍照。', done: false }
  ];

  function initBucketList() {
    const grid = $('#bucketGrid');
    const filters = $('#bucketFilters');
    const form = $('#bucketAddForm');
    const input = $('#bucketAddInput');
    if (!grid) return;

    let items = (() => {
      try {
        const saved = JSON.parse(localStorage.getItem(BUCKET_KEY) || 'null');
        if (Array.isArray(saved) && saved.length) return saved;
      } catch { /* ignore */ }
      return DEFAULT_BUCKET.map((i) => ({ ...i }));
    })();

    let activeCat = 'all';

    function save() {
      try { localStorage.setItem(BUCKET_KEY, JSON.stringify(items)); } catch { /* ignore */ }
    }

    function updateProgress() {
      const doneCount = items.filter((i) => i.done).length;
      const pct = items.length ? Math.round((doneCount / items.length) * 100) : 0;
      $('#bucketProgressText').textContent = `已完成 ${doneCount} / ${items.length} 件 (${pct}%)`;
      $('#bucketProgressFill').style.width = `${pct}%`;
    }

    function render() {
      grid.innerHTML = '';
      const visible = activeCat === 'all' ? items : items.filter((i) => i.cat === activeCat);

      visible.forEach((item) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `bucket-item spotlight-card${item.done ? ' done' : ''}`;
        btn.innerHTML = `
          <div class="bucket-item-top">
            <span class="bucket-item-tag">${CAT_LABELS[item.cat] || '💗 专属约定'}</span>
            <span class="bucket-check" aria-hidden="true">✓</span>
          </div>
          <h4></h4>
          <p></p>
        `;
        $('h4', btn).textContent = item.title;
        $('p', btn).textContent = item.desc;

        btn.addEventListener('click', (e) => {
          item.done = !item.done;
          save();
          render();
          if (Audio()) Audio().playPop(item.done ? 1.25 : 0.85);
          if (item.done && Core()) {
            Core().addSweetness(6, e.clientX, e.clientY);
            if (items.every((x) => x.done)) {
              if (FX()) FX().celebrationRain(3000);
              Core().showBanner('🏆 太甜啦！！你们已完成清单上的全部恋爱小事！');
            }
          }
        });

        grid.appendChild(btn);
      });
      updateProgress();
    }

    if (filters) {
      $$('[data-bcat]', filters).forEach((btn) => {
        btn.addEventListener('click', () => {
          $$('[data-bcat]', filters).forEach((b) => b.classList.remove('active'));
          btn.classList.add('active');
          activeCat = btn.getAttribute('data-bcat') || 'all';
          render();
          if (Audio()) Audio().playPop(1.05);
        });
      });
    }

    if (form && input) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const title = input.value.trim();
        if (!title) return;
        items.unshift({
          id: `b_${Date.now()}`,
          cat: activeCat === 'all' ? 'ritual' : activeCat,
          title,
          desc: '专属于我们的自定义恋爱约定，完成后记得来点亮打卡哟 💗',
          done: false
        });
        save();
        input.value = '';
        render();
        if (Audio()) Audio().playCelebrate(0.75);
        if (Core()) Core().showBanner(`✅ 已将「${title}」加入你们的追贝恋爱清单！`);
      });
    }

    render();
  }

  document.addEventListener('DOMContentLoaded', () => {
    initLoveTimeline();
    initTelepathyQuiz();
    initRomanceWheel();
    initPianoAndCipher();
    initCandyJarAndQuotes();
    initBucketList();
  });
})();
