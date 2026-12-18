/* ============================================================================
   field-page.js — page22〜27（花 hanabi / 雷 volt / 塗 paint / 鬼火 onibi / 咲 bloom / 弾 jelly）共通の画面・入力・コントロール

   この6枚は「画面全体が1つの場（夜空・放電する盤・カンバス・看板の壁など）で、押した場所でそのまま大きく反応する」という作り。
   文字や目印は出さない（押した結果そのものが目印になる。2026-11-12 Jin: 触って反応する感じを最優先）。
   各ページは場（scene）だけを書き、FieldPage.start(scene) に渡す。
   キャンバス・27パッドの入力・コントロールバー・開始ヒント・色送り（右下パッド）・描き方送り（左下）・
   音（wave-audio.js、音色は wave-presets.js のページ番号）への橋渡し・拍の刻みはここで持つ。
   ドット系の pixel-page.js と同じ役割で、5ページ目以降に同じ骨格を重複させないためのもの。

   横長の窓（iPhone Duo の内側の横持ち）では 9列×3段に倒れる（pad-frame.js の padGrid）。
   場は画面全体なので、scene は「段 = 上から何番目」と決め打ちせず、押された位置（x, y）と
   FieldPage.cellCx / cellCy だけを使うこと。

   scene に書くもの:
     hint: 開始ヒントの文字, modes: ['a', 'b', 'c']（左下で送る描き方の名前）,
     palettes: [{ name, bg: [r, g, b], ... }]（右下で送る色。bg 以外は scene が自由に持つ）,
     resize()            画面サイズが変わった（FieldPage.W / H / DPR / U を読む）
     frame(dt)           毎フレームの更新と描画。ctx は CSS px 単位（DPR は掛けてある）
     step(s16, step)     16分音符ごと（伴奏と同じ拍。音が始まる前もそのページのテンポで刻む）
     padDown(idx, x, y)  押した（x, y は CSS px）/ padUp(idx) 離した / clear() 場を消す
     modeChanged() / colorChanged()   任意
   scene が使える道具: 下の api
   ============================================================================ */
window.padGridTurns = true;
window.FieldPage = (() => {
  const COLS = 3, ROWS = 9, PADS = COLS * ROWS;
  const WORLD_PAD = PADS - 1;
  const KEYS = ['1','2','3','4','5','6','7','8','9',
                'q','w','e','r','t','y','u','i','o',
                'a','s','d','f','g','h','z','x','c'];
  const G = window.padGrid;
  let scene = null, canvas = null, ctx = null, safeEl = null;
  let W = 0, H = 0, DPR = 1, U = 1;
  let now = 0, last = 0, palIdx = 0, modeIdx = 0;
  let audioReady = false, lastUI = 0, t0 = performance.now();
  let lastStep = -1, beatWasAudio = false;
  const safe = { t: 0, r: 0, b: 0, l: 0 };
  const holds = new Map();    // 入力の鍵（pointerId / 'k'+番号）→ パッド番号
  const voices = new Map();   // 入力の鍵 → WaveAudio の voice
  const heldN = new Uint8Array(PADS);   // そのパッドを押さえている指の数

  const api = {
    COLS, ROWS, PADS, WORLD_PAD,
    colOf: i => i % COLS, rowOf: i => (i / COLS) | 0,
    get W() { return W; }, get H() { return H; }, get DPR() { return DPR; }, get U() { return U; },
    get now() { return now; }, get ctx() { return ctx; }, get canvas() { return canvas; }, safe,
    get palIdx() { return palIdx; }, pal: () => scene.palettes[palIdx],
    get modeIdx() { return modeIdx; }, mode: () => scene.modes[modeIdx],
    // パッドの画面上の位置（CSS px）。横長の窓では 9列×3段に倒れる
    cellW: () => G.cellW(W, H), cellH: () => G.cellH(W, H),
    cellX: i => G.cellX(i, W, H), cellY: i => G.cellY(i, W, H),
    cellCx: i => G.cellX(i, W, H) + G.cellW(W, H) / 2, cellCy: i => G.cellY(i, W, H) + G.cellH(W, H) / 2,
    isHeld: i => heldN[i] > 0,
    get heldTotal() { return holds.size; },
    get audioReady() { return audioReady; },
    noteOf: i => WaveAudio.noteOf(i),
    level: () => audioReady ? WaveAudio.level : 0,
    pulse: () => audioReady ? WaveAudio.pulse : 0,
    rgba: (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`,
    rgb: c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`,
  };

  // 16分音符単位の拍位置。音が始まる前もそのページのテンポ（wave-presets.js）で進めて、場が止まって見えないようにする
  api.beat16 = () => {
    const f = audioReady && WaveAudio.stepFloat ? WaveAudio.stepFloat() : 0;
    return f > 0 ? f : (performance.now() - t0) / (WaveAudio.SIXTEENTH * 1000);
  };

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight; U = Math.min(W, H);
    canvas.width = Math.floor(W * DPR); canvas.height = Math.floor(H * DPR);
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    const cs = getComputedStyle(safeEl);
    safe.t = parseFloat(cs.paddingTop) || 0; safe.r = parseFloat(cs.paddingRight) || 0;
    safe.b = parseFloat(cs.paddingBottom) || 0; safe.l = parseFloat(cs.paddingLeft) || 0;
    if (W > 0 && H > 0) scene.resize();
  }

  // 拍の刻み: 拍位置の整数部が進んだぶんだけ scene.step を呼ぶ。音の時計（AudioContext）から求めるので音とずれない。
  // 音が始まった瞬間は時計の出どころが変わって値が飛ぶので、そこでは刻まずに数え直す
  function runSteps() {
    const usesAudio = audioReady && WaveAudio.stepFloat && WaveAudio.stepFloat() > 0;
    const s = Math.floor(api.beat16());
    if (usesAudio !== beatWasAudio || lastStep < 0 || s < lastStep || s - lastStep > 8) { beatWasAudio = usesAudio; lastStep = s; return; }
    while (lastStep < s) { lastStep++; scene.step(((lastStep % 16) + 16) % 16, lastStep); }
  }

  function frame(ts) {
    requestAnimationFrame(frame);
    const t = ts / 1000, dt = last ? Math.min(0.05, Math.max(0, t - last)) : 0.016;
    last = t; now = t;
    if (W <= 0 || H <= 0) return;
    if (audioReady) WaveAudio.read();
    runSteps();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    scene.frame(dt);
    bar.classList.toggle('hidden', performance.now() - lastUI >= 3600);
  }

  // ---- 音 ----
  function initAudio() {
    WaveAudio.init(); WaveAudio.resume();
    if (audioReady) return;
    audioReady = true;
    WaveAudio.setGroove(2);
  }

  // ---- 入力 ----
  const pointers = new Map();   // pointerId → 最後に鳴らしたパッド
  function markUI() { lastUI = performance.now(); }
  function padDown(key, idx, x, y) {
    if (idx < 0 || idx >= PADS) return;
    initAudio();
    padUp(key);
    if (idx === WORLD_PAD) cycleColor();   // 色を送る。音と場の反応は普通に出す
    holds.set(key, idx); heldN[idx]++;
    scene.padDown(idx, x, y);
    voices.set(key, WaveAudio.pluck(idx, 1.0, { hold: true }));
  }
  function padUp(key) {
    if (!holds.has(key)) return;
    const idx = holds.get(key);
    holds.delete(key); if (heldN[idx] > 0) heldN[idx]--;
    scene.padUp(idx);
    const v = voices.get(key);
    if (v) { voices.delete(key); WaveAudio.release(v); }
  }
  function bindInput() {
    canvas.addEventListener('pointerdown', e => {
      markUI();
      const c = G.at(e.clientX, e.clientY, W, H);
      pointers.set(e.pointerId, c);
      if (c >= 0) padDown(e.pointerId, c, e.clientX, e.clientY);
    });
    canvas.addEventListener('pointermove', e => {
      if (!pointers.has(e.pointerId)) return;
      const c = G.at(e.clientX, e.clientY, W, H);
      if (c >= 0 && c !== pointers.get(e.pointerId)) { pointers.set(e.pointerId, c); padDown(e.pointerId, c, e.clientX, e.clientY); }
    });
    ['pointerup', 'pointercancel'].forEach(t =>
      window.addEventListener(t, e => { pointers.delete(e.pointerId); padUp(e.pointerId); }));
    window.addEventListener('keydown', e => {
      if (e.repeat) return;
      markUI();
      const i = KEYS.indexOf(e.key.toLowerCase());
      if (i >= 0) { e.preventDefault(); padDown('k' + i, i, api.cellCx(i), api.cellCy(i)); return; }
      if (e.key === 'm') cycleMode();
      else if (e.key === 'b') cycleBeat();
      else if (e.key === 'v') toggleRev();
      else if (e.key === 'n') stopAll();
    });
    window.addEventListener('keyup', e => {
      const i = KEYS.indexOf(e.key.toLowerCase());
      if (i >= 0) padUp('k' + i);
    });
  }

  // ---- コントロール（バーは殻の中では非表示。下段の隠し機能が pad-frame.js からこのボタンを押す） ----
  let bar = null, toastT = null;
  function showToast(m) {
    const t = document.getElementById('toast');
    t.textContent = m; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1400);
  }
  function cycleMode() {
    modeIdx = (modeIdx + 1) % scene.modes.length;
    document.getElementById('btnMode').textContent = scene.modes[modeIdx];
    if (scene.modeChanged) scene.modeChanged();
    showToast(scene.modes[modeIdx]);
  }
  function cycleBeat() {
    initAudio();
    const g = WaveAudio.cycleGroove();
    document.getElementById('btnBeat').textContent = 'beat ' + g;
    showToast('groove ' + g);
  }
  function toggleRev() {
    initAudio();
    const on = WaveAudio.toggleReverb();
    document.getElementById('btnRev').classList.toggle('on', on);
    showToast(on ? 'reverb on' : 'reverb off');
  }
  function stopAll() { scene.clear(); showToast('clear'); }
  function applyBg() {
    const bg = api.rgb(scene.palettes[palIdx].bg);
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', bg);
    document.body.style.background = bg;
    document.documentElement.style.background = bg;
  }
  function cycleColor() {
    palIdx = (palIdx + 1) % scene.palettes.length;
    applyBg();
    if (scene.colorChanged) scene.colorChanged();
    showToast(scene.palettes[palIdx].name);
  }

  const CSS = `
    :root { color-scheme: dark; }
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden;
      -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent;
      overscroll-behavior: none; touch-action: none;
      font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; }
    #stage { position: fixed; inset: 0; display: block; }
    #bar { position: fixed; top: 0; left: 0; right: 0; display: flex; gap: 6px; padding: 8px;
      padding-top: calc(8px + env(safe-area-inset-top)); justify-content: center; flex-wrap: wrap;
      transition: opacity .35s ease; z-index: 10; }
    #bar.hidden { opacity: 0; pointer-events: none; }
    #bar button { border: 1px solid #ffffff55; border-radius: 9px; background: #00000066; color: #fff;
      font: inherit; font-size: 13px; line-height: 1; padding: 10px 12px; min-width: 42px; cursor: pointer; }
    #bar button.on { background: #fff; color: #111; border-color: #fff; }
    #hint { position: fixed; inset: 0; z-index: 20; display: flex; align-items: center; justify-content: center;
      background: #000000cc; color: #ddd; font-size: 14px; letter-spacing: .3em; text-transform: lowercase; }
    #hint.gone { display: none; }
    #toast { position: fixed; left: 50%; bottom: calc(30px + env(safe-area-inset-bottom)); transform: translateX(-50%);
      background: #000000cc; color: #fff; font-size: 13px; padding: 8px 15px; border-radius: 999px;
      opacity: 0; transition: opacity .3s ease; z-index: 15; pointer-events: none; }
    #toast.show { opacity: 1; }
    /* 安全領域の幅を JS で読むための見えない箱 */
    #safe { position: fixed; left: 0; top: 0; width: 0; height: 0; visibility: hidden; pointer-events: none;
      padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); }`;
  function injectShell(hintText) {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    document.body.insertAdjacentHTML('beforeend', `
      <canvas id="stage"></canvas>
      <div id="safe"></div>
      <div id="bar" class="hidden">
        <button id="btnMode" title="描き方">${scene.modes[0]}</button>
        <button id="btnBeat" title="伴奏の濃さ" class="on">beat 2</button>
        <button id="btnRev" title="残響">rev</button>
        <button id="btnClr" title="場を消す">clr</button>
      </div>
      <div id="hint">${hintText}</div>
      <div id="toast"></div>`);
  }

  api.start = sc => {
    scene = sc;
    injectShell(sc.hint || 'touch to play');
    canvas = document.getElementById('stage');
    ctx = canvas.getContext('2d', { alpha: false });
    safeEl = document.getElementById('safe');
    bar = document.getElementById('bar');
    applyBg();
    window.addEventListener('resize', resize);
    resize();
    bindInput();
    ['pointerdown', 'pointermove'].forEach(ev => bar.addEventListener(ev, markUI));
    document.getElementById('btnMode').onclick = () => { markUI(); cycleMode(); };
    document.getElementById('btnBeat').onclick = () => { markUI(); cycleBeat(); };
    document.getElementById('btnRev').onclick = () => { markUI(); toggleRev(); };
    document.getElementById('btnClr').onclick = () => { markUI(); stopAll(); };
    // 殻（pad-frame.js の autostart）はこのヒントへ pointerdown を送って音を始める
    const hint = document.getElementById('hint');
    hint.addEventListener('pointerdown', e => { e.preventDefault(); hint.classList.add('gone'); markUI(); initAudio(); }, { once: true });
    requestAnimationFrame(frame);
  };
  return api;
})();
