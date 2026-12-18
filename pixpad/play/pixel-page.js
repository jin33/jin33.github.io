/* ============================================================================
   pixel-page.js — page15〜19（ドット系）共通の画面・入力・コントロール

   ドット系の各ページは「情景（scene）」だけを書き、PixelPage.start(scene) に渡す。
   キャンバス・27パッドの入力・コントロールバー・トースト・開始ヒント・色送り（右下パッド）・
   音（wave-audio.js）への橋渡しはここで持つ。page11〜14 と同じ操作体系にそろえてある。

   scene に書くもの:
     name, palettes: [{ name, hex: [...] }]（どのパレットも同じ番号に同じ役割）,
     ramps: Uint8Array（粒子の色。1系統5段 = 芯→消える直前）, outline: 輪郭線の色番号,
     build()        背景層を描く（サイズ変更・色送りのときだけ呼ばれる）
     step(tick)     固定 60Hz の更新
     render()       毎フレームの描画（frameStart と blit の間）。compose は scene 側で呼ぶ
     padDown(idx, vel) / padUp(idx) / clear()
   scene が使える道具: PixelPage.beat16()（16分音符単位の拍位置。伴奏と同期）,
     PixelPage.cellX(idx) / cellY(idx) / cellW() / cellH()（パッドの矩形、ドット単位）,
     PixelPage.gridAcross() / gridDown()（画面上の列数・段数）/ screenRowOf(idx)（画面上で上から何段目か）
   ============================================================================ */
window.PixelPage = (() => {
  const COLS = 3, ROWS = 9, PADS = COLS * ROWS;
  const WORLD_PAD = PADS - 1;
  const LAST_PAGE = 19;
  const KEYS = ['1','2','3','4','5','6','7','8','9',
                'q','w','e','r','t','y','u','i','o',
                'a','s','d','f','g','h','z','x','c'];
  const K = PixelKit;
  let scene = null, palIdx = 0;
  let cssW = 0, cssH = 0, DPR = 1;
  let canvas, ctx, tick = 0, now = 0;
  let lastUI = 0, audioReady = false, t0 = performance.now();

  const api = {
    COLS, ROWS, PADS, WORLD_PAD,
    colOf: i => i % COLS, rowOf: i => (i / COLS) | 0,
    // 画面上の位置は pad-frame.js の padGrid に任せる（window.padGridTurns を立てた情景は、横長の窓で 9列×3段に倒れる）。
    // 情景は「段 = 上から何番目」と決め打ちせず、ここの cellX / cellY と gridAcross / gridDown / screenRowOf から位置を出す
    cellW: () => window.padGrid.cellW(K.LW, K.LH), cellH: () => window.padGrid.cellH(K.LW, K.LH),
    cellX: i => window.padGrid.cellX(i, K.LW, K.LH), cellY: i => window.padGrid.cellY(i, K.LW, K.LH),
    gridAcross: () => window.padGrid.across(K.LW, K.LH), gridDown: () => window.padGrid.down(K.LW, K.LH),
    screenRowOf: i => window.padGrid.screenRow(i, K.LW, K.LH),
    gridTop: () => window.padGrid.top(K.LW, K.LH),   // 盤面の上端（アイランド型ではボタンの段の下。その上は情景だけ）
    get tick() { return tick; }, get now() { return now; },
    get palIdx() { return palIdx; },
    markShotBase: () => markShotBase(),   // 撮影用ビルドの区切り線: ここまで描いたものを背景とみなす（下の markShotBase）
  };

  // 16分音符単位の拍位置。音が始まる前もそのページのテンポ（wave-presets.js）で進めて、キャラが止まって見えないようにする
  api.beat16 = () => {
    const f = audioReady && WaveAudio.stepFloat ? WaveAudio.stepFloat() : 0;
    return f > 0 ? f : (performance.now() - t0) / (WaveAudio.SIXTEENTH * 1000);
  };

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    cssW = innerWidth; cssH = innerHeight;
    canvas.width = Math.floor(cssW * DPR); canvas.height = Math.floor(cssH * DPR);
    canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
    K.resize(cssW, cssH);
    rebuild();
  }
  function rebuild() {
    K.setPalette(scene.palettes[palIdx].hex);
    K.bg.fill(0);
    scene.build();
    buildShotLines();
  }
  /* 撮影用ビルド（window.__padShot）の区切り線（page15〜19）。
     見た目は pad-frame.js と同じ「オーバーレイで重ねてなじむ線」（2026-11-19 Jin「さっきのいい感じの線」）にしつつ、
     キャラ・光・粒の上には引かない（2026-11-19 Jin「オブジェクトを最前面に」）。
     線の位置（マスの境目の1ドット）を覚えておき、毎フレーム「背景のままのドット」にだけ線の色を置いた板を作って、
     オーバーレイで重ねる。暗いドットには白、明るいドットには墨色。pad-frame.js の上からの線は引かない（padShotOwnLines） */
  const shotMask = document.createElement('canvas');
  const shotCtx = shotMask.getContext('2d');
  let shotImg = null, shotPix = null, shotIdx = null;
  function buildShotLines() {
    // 線の太さ 0（-pixpad.shotLine 0、線なしの見比べ用）では引かない
    if (!window.__padShot || +window.__padShotLine === 0) return;
    window.padShotOwnLines = true;
    const W = K.LW, H = K.LH, across = window.padGrid.across(W, H), down = window.padGrid.down(W, H);
    const list = [];
    const gTop = Math.round(window.padGrid.top(W, H));   // 盤面の上端（アイランド型ではボタンの段の下）
    for (let c = 1; c < across; c++) { const x = Math.round(c * W / across); for (let y = gTop; y < H; y++) list.push(y * W + x); }
    for (let r = 1; r < down; r++) { const y = Math.round(window.padGrid.lineY(r, W, H)); for (let x = 0; x < W; x++) list.push(y * W + x); }
    shotIdx = Int32Array.from(list);
    shotMask.width = W; shotMask.height = H;
    shotImg = shotCtx.createImageData(W, H);
    shotPix = new Uint32Array(shotImg.data.buffer);
  }
  // 風景を毎フレーム効果層に描くページ（page19 の山・丘・地面）は、風景を描き終えたところで api.markShotBase() を呼ぶ。
  // その時点の絵を「背景」とみなし、線は風景の上・キャラの下に入る（2026-11-19 Jin）。呼ばないページは背景層（K.bg）が基準
  let shotBase = null, shotBaseMarked = false;
  function markShotBase() {
    if (!shotIdx) return;
    if (!shotBase || shotBase.length !== K.N) shotBase = new Uint8Array(K.N);
    shotBase.set(K.out); shotBaseMarked = true;
  }
  function drawShotLines() {
    if (!shotIdx) return;
    const out = K.out, bgBuf = shotBaseMarked ? shotBase : K.bg, pal = scene.palettes[palIdx].hex;
    shotBaseMarked = false;
    // 半透明で重ねる（ABGR）。オーバーレイだと、マスの間のすき間がほぼ黒いページ（page17）で線が消えた（2026-11-19 シミュレーターで確認）
    const WHITE = (96 << 24) | 0xffffff, INK = (96 << 24) | (30 << 16) | (34 << 8) | 40;
    for (let n = 0; n < shotIdx.length; n++) {
      const i = shotIdx[n];
      // キャラ・光・粒がいるドットには線を置かない。scene.shotLinesFront のページ（page19）は何の上にも置く（線が1番手前）
      if (!scene.shotLinesFront && out[i] !== bgBuf[i]) { shotPix[i] = 0; continue; }
      const v = parseInt(pal[out[i]].slice(1), 16);
      const lum = 0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255);
      shotPix[i] = lum > 150 ? INK : WHITE;
    }
    shotCtx.putImageData(shotImg, 0, 0);
    const k = Math.max(1, Math.round(K.S * DPR));
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(shotMask, 0, 0, K.LW, K.LH, 0, 0, K.LW * k, K.LH * k);
    ctx.restore();
  }

  // 毎フレームの割り当てを避けるため、固定ステップの本体は一度だけ作る
  function stepOnce() { tick++; scene.step(tick); K.stepParticles(); }
  function frame(ts) {
    requestAnimationFrame(frame);
    now = ts / 1000;
    if (audioReady) WaveAudio.read();
    K.run(now, stepOnce);
    K.frameStart();
    scene.render();
    K.blit(ctx, DPR);
    drawShotLines();
    updateBar();
  }

  // ---- 音 ----
  function initAudio() {
    WaveAudio.init(); WaveAudio.resume();
    if (audioReady) return;
    audioReady = true;
    WaveAudio.setGroove(2);
  }

  // ---- 入力 ----
  const pointers = new Map();
  const held = new Map();
  function markUI() { lastUI = performance.now(); }
  function cellFrom(x, y) {
    return window.padGrid.at(x, y, cssW, cssH);
  }
  function padDown(key, idx) {
    if (idx < 0 || idx >= PADS) return;
    initAudio();
    padUp(key);
    // 色を送る。音と絵の反応は普通に出す。scene.colorPad === false のページ（page17。2026-11-17 Jin）は色送りなしの普通のマス
    if (idx === WORLD_PAD && scene.colorPad !== false) cycleColor();
    scene.padDown(idx, 1);
    held.set(key, { idx, voice: WaveAudio.pluck(idx, 1.0, { hold: true }) });
  }
  function padUp(key) {
    const h = held.get(key); if (!h) return;
    held.delete(key);
    scene.padUp(h.idx);
    WaveAudio.release(h.voice);
  }

  function bindInput() {
    canvas.addEventListener('pointerdown', e => {
      markUI();
      const c = cellFrom(e.clientX, e.clientY);
      pointers.set(e.pointerId, c);
      if (c >= 0) padDown(e.pointerId, c);
    });
    canvas.addEventListener('pointermove', e => {
      if (e.clientY < 74) markUI();
      if (!pointers.has(e.pointerId)) return;
      const c = cellFrom(e.clientX, e.clientY);
      if (c >= 0 && c !== pointers.get(e.pointerId)) { pointers.set(e.pointerId, c); padDown(e.pointerId, c); }
    });
    ['pointerup', 'pointercancel'].forEach(t =>
      window.addEventListener(t, e => { pointers.delete(e.pointerId); padUp(e.pointerId); }));
    window.addEventListener('keydown', e => {
      if (e.repeat) return;
      markUI();
      const i = KEYS.indexOf(e.key.toLowerCase());
      if (i >= 0) { e.preventDefault(); padDown('k' + i, i); return; }
      if (e.key === 'b') cycleBeat();
      else if (e.key === 'v') toggleRev();
      else if (e.key === 'n') stopAll();
    });
    window.addEventListener('keyup', e => {
      const i = KEYS.indexOf(e.key.toLowerCase());
      if (i >= 0) padUp('k' + i);
    });
  }

  // ---- コントロール ----
  let bar = null, toastT = null;
  function updateBar() { bar.classList.toggle('hidden', performance.now() - lastUI >= 3600); }
  function showToast(m) {
    const t = document.getElementById('toast');
    t.textContent = m; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 1400);
  }
  function cycleBeat() {
    initAudio();
    const g = WaveAudio.cycleGroove();
    const b = document.getElementById('btnBeat');
    b.classList.toggle('on', g > 0);
    b.textContent = g === 0 ? 'beat' : 'beat ' + g;
    showToast(g === 0 ? 'groove off' : 'groove ' + g);
  }
  function toggleRev() {
    initAudio();
    const on = WaveAudio.toggleReverb();
    document.getElementById('btnRev').classList.toggle('on', on);
    showToast(on ? 'reverb on' : 'reverb off');
  }
  function stopAll() { scene.clear(); K.clearParticles(); showToast('clear'); }
  function cycleColor() {
    palIdx = (palIdx + 1) % scene.palettes.length;
    rebuild();
    const bgHex = scene.palettes[palIdx].hex[1];
    document.querySelector('meta[name=theme-color]').setAttribute('content', bgHex);
    document.body.style.background = bgHex;
    showToast(scene.palettes[palIdx].name);
  }

  // ページ骨格（バー・開始ヒント・トースト）と CSS を差し込む。5ページで同じものを重複させないため。
  // 各ページは <head> で pad-frame.js を読み込む（殻 index.html が iframe で先読みする）。
  const CSS = `
    :root { color-scheme: dark; }
    html, body { margin: 0; padding: 0; width: 100%; height: 100%; background: #0a0a1c; overflow: hidden;
      -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent;
      overscroll-behavior: none; touch-action: none;
      font-family: ui-monospace, "SF Mono", Menlo, Consolas, monospace; }
    #stage { position: fixed; inset: 0; display: block; image-rendering: pixelated; }
    #bar { position: fixed; top: 0; left: 0; right: 0; display: flex; gap: 6px; padding: 8px;
      padding-top: calc(8px + env(safe-area-inset-top)); justify-content: center; flex-wrap: wrap;
      background: linear-gradient(#0a0a1ccc, #0a0a1c00); transition: opacity .35s ease; z-index: 10; }
    #bar.hidden { opacity: 0; pointer-events: none; }
    #bar button { border: 1px solid #ffffff2e; border-radius: 11px; background: #ffffff10; color: #fff;
      font: inherit; font-size: 13px; line-height: 1; padding: 10px 12px; min-width: 42px; cursor: pointer; }
    #bar button:active { background: #ffffff30; }
    #bar button.on { background: #fff; color: #0a0a1c; border-color: #fff; }
    #hint { position: fixed; inset: 0; z-index: 20; display: flex; align-items: center; justify-content: center;
      background: #0a0a1c; color: #b8bce8; font-size: 14px; letter-spacing: .3em; text-transform: lowercase; }
    #hint.gone { display: none; }
    #toast { position: fixed; left: 50%; bottom: calc(30px + env(safe-area-inset-bottom)); transform: translateX(-50%);
      background: #e8ecf4ee; color: #0a0a1c; font-size: 13px; padding: 8px 15px; border-radius: 999px;
      opacity: 0; transition: opacity .3s ease; z-index: 15; pointer-events: none; }
    #toast.show { opacity: 1; }`;
  function injectShell(hintText) {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    document.body.insertAdjacentHTML('beforeend', `
      <canvas id="stage"></canvas>
      <div id="bar" class="hidden">
        <button id="btnPage">p1→</button>
        <button id="btnBeat" title="伴奏">beat</button>
        <button id="btnRev" title="残響" class="on">rev</button>
        <button id="btnClr" title="すべて消す">clr</button>
      </div>
      <div id="hint">${hintText}</div>
      <div id="toast"></div>`);
  }

  api.start = (sc) => {
    scene = sc;
    injectShell(sc.hint || 'touch to play');
    canvas = document.getElementById('stage');
    ctx = canvas.getContext('2d', { alpha: false });
    bar = document.getElementById('bar');
    window.addEventListener('resize', resize);
    resize();
    bindInput();
    ['pointerdown', 'pointermove'].forEach(ev => bar.addEventListener(ev, markUI));
    const m = location.pathname.match(/page(\d+)\.html$/);
    const n = m ? Number(m[1]) : 15, next = n >= LAST_PAGE ? 1 : n + 1;
    const bp = document.getElementById('btnPage');
    bp.textContent = 'p' + next + '→'; bp.title = 'page ' + next + ' へ';
    bp.onclick = () => { location.href = 'page' + next + '.html'; };
    document.getElementById('btnBeat').onclick = () => { markUI(); cycleBeat(); };
    document.getElementById('btnRev').onclick = () => { markUI(); toggleRev(); };
    document.getElementById('btnClr').onclick = () => { markUI(); stopAll(); };
    const hint = document.getElementById('hint');
    hint.addEventListener('pointerdown', e => {
      e.preventDefault(); hint.classList.add('gone'); markUI();
      initAudio(); WaveAudio.toggleReverb();   // rev は既定 ON（page14 と同じ）
      document.getElementById('btnBeat').classList.add('on');
      document.getElementById('btnBeat').textContent = 'beat 2';
    }, { once: true });
    requestAnimationFrame(frame);
  };
  return api;
})();
