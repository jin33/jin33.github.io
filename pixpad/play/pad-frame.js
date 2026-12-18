/*
  Pix Pad の演奏ページ側（各 pageN.html の <head> 先頭で読む）。
  ページは index.html（pad-chrome.js の殻）の iframe として前後2つ先まで先読みされ、
  「開始」の合図が来るまで休眠する（描画も音も止まっている）。押した瞬間に切り替わるための仕組み。
  - 休眠/一時停止: performance.now と requestAnimationFrame と AudioContext を差し替えて止める
  - 殻からの合図: postMessage の { pcDown: start | stop | pause | resume | hush | unhush | fade | clear | kill }
  - 殻への報告: { pcUp: ready | bg }
  - 下段の隠し機能（左下=エフェクト、中下=ビート、右下=カラー）
  単独で開かれたら index.html?p= へ回す。
*/
(() => {
  // 押したマスの色の濃さの倍率（1 = 元のまま）。ページごとの値は pad-chrome.js の PAGE_FX。各ページは押したマスの着色だけに掛け、波紋などの演出には掛けない（2026-11-17 Jin）
  window.padFx = 1;
  window.padVol = 1; window.padBgm = 1;   // 押した音・BGM の音量の倍率（同じく PAGE_FX）
  // 自前の音を持つページ（page1〜9）向け。BGM の刻み（setInterval の scheduler）を padBgmTick で包むと、その間に
  // 作った音は BGM、それ以外（押した瞬間に作った音）は押した音として、padMix() が倍率を返す。音の部品の gain に掛ける
  window.__padInBgm = false;
  window.padMix = () => (window.__padInBgm ? window.padBgm : window.padVol);
  window.padBgmTick = fn => function () { window.__padInBgm = true; try { return fn.apply(this, arguments); } finally { window.__padInBgm = false; } };
  const m = location.pathname.match(/page(\d+)\.html$/);
  const no = m ? Number(m[1]) : 0;
  if (window.top === window) { location.replace('index.html?p=' + no); return; }

  /* ---- 画面の角丸に沿った外周の枠（page2・3・5 の拍の枠。現在は3ページとも演出をコメントアウト中で未使用） ----
     四角い strokeRect だと iPhone の丸い画面角で枠が切れて見えるので、画面角と同じ丸みの角丸で描く。
     画面角の半径は Web から取れず、UIKit の取得口は非公開APIなので、画面サイズ（pt）から機種を当てて決め打ちする。 */
  const screenCornerPt = (() => {
    const a = Math.min(screen.width, screen.height), b = Math.max(screen.width, screen.height), k = `${a}x${b}`;
    const table = { '402x874': 62, '440x956': 62, '420x912': 62,   // 16 Pro / 16 Pro Max / 17 Air 以降
      '393x852': 55, '430x932': 55,                                    // 14 Pro〜16・16 Plus
      '390x844': 47.33, '428x926': 53.33, '375x812': 39, '414x896': 41.5, '360x780': 44 };
    if (table[k]) return table[k];
    if (/iPad/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && a >= 700)) return 18;
    return a >= 360 && b / a > 2 ? 47 : 0;                            // 不明な縦長機種は角丸あり、ホームボタン機は四角
  })();
  window.padScreenFrame = (ctx, W, H, DPR, inset = 0) => {
    const r = Math.max(0, screenCornerPt * DPR - inset);
    ctx.beginPath();
    ctx.roundRect(inset, inset, W - inset * 2, H - inset * 2, r);
    ctx.stroke();
  };

  /* ---- パッドの並び（iPhone Duo 対応。2026-11-12 Jin 決定の案A、まず page1 で試作） ----
     パッドは番号 idx = 段×3 + 列 の 3列×9段。縦長の窓ではそのまま並べ、横長の窓（Duo の内側を横に持ったとき）では
     盤面を右へ90度倒して 9列×3段にする。番号と音の対応は変えない。
     ・右へ倒す理由（2026-11-12 Jin）: 縦では上の段ほど高い音。ピアノと同じく高い音を右に置くため、1段目を右端にする。
       殻のボタン（戻る・ホーム・再生/停止・進む）は動かさず、画面の上に横並びのまま（pad-chrome.js）。
       下段の隠し機能は左端の列（上からエフェクト・ビート・カラー）。
     ・引き伸ばした 3×9 のままだと内側の横で1マスが約317×74ptになり押しにくいため。
     W・H と x・y は同じ単位（px でも pt でも、ドット単位でも）で渡す。倒すのは window.padGridTurns = true を立てたページだけ
     （立てていないページは横長の窓でも従来の 3×9 のまま）。毎フレーム呼ぶので、四角は x・y・幅・高さを別々の関数で返す。 */
  /* 盤面の上の空き（2026-11-22 Jin「背景やエフェクトだけツールバー部分まで、パッドはツールバーの下まで」）。
     アイランド型の殻（pad-chrome.js）では、ページは画面の一番上から描くが、マスはアイランドの行（ボタンの段）の下だけを割る。
     空きの高さは殻が窓の高さに対する割合で window.__padTopFrac に入れる（W・H がドット単位のページでも同じ割合で効く）。
     区切り線を引くときは cellY / lineY / top を使う（r * H / down のように 0 から数えない） */
  const topFrac = () => { try { return Math.max(0, Math.min(0.3, +window.parent.__padTopFrac || 0)); } catch (e) { return 0; } };
  window.padGrid = (() => {
    const COLS = 3, ROWS = 9;
    const isWide = (W, H) => !!window.padGridTurns && W > H;
    /** 盤面の上端（この上は描くだけでマスがない） */
    const top = (W, H) => (W > H ? 0 : H * topFrac());
    /** 画面上の横の区切り数・縦の区切り数 */
    const across = (W, H) => isWide(W, H) ? ROWS : COLS;
    const down = (W, H) => isWide(W, H) ? COLS : ROWS;
    const cellW = (W, H) => W / across(W, H);
    const cellH = (W, H) => (H - top(W, H)) / down(W, H);
    /** パッド idx が画面上で左から何列目・上から何段目か */
    const screenCol = (idx, W, H) => isWide(W, H) ? ROWS - 1 - ((idx / COLS) | 0) : idx % COLS;
    const screenRow = (idx, W, H) => isWide(W, H) ? idx % COLS : (idx / COLS) | 0;
    return {
      isWide, across, down, cellW, cellH, screenCol, screenRow, top,
      cellX: (idx, W, H) => screenCol(idx, W, H) * cellW(W, H),
      cellY: (idx, W, H) => top(W, H) + screenRow(idx, W, H) * cellH(W, H),
      /** 上から r 本目の横の区切りの高さ（0 = 盤面の上端、down = 下端） */
      lineY: (r, W, H) => top(W, H) + r * cellH(W, H),
      /** 画面上の点にあるパッドの番号。外なら -1 */
      at(x, y, W, H) {
        y -= top(W, H);
        if (x < 0 || y < 0 || x >= W || y >= H - top(W, H)) return -1;
        const sc = Math.floor(x / cellW(W, H)), sr = Math.floor(y / cellH(W, H));
        return isWide(W, H) ? (ROWS - 1 - sc) * COLS + sr : sr * COLS + sc;
      },
    };
  })();

  const style = document.createElement('style');
  style.textContent = '#bar { display: none !important; } #toast { display: none !important; } #intro, #hint { display: none !important; }';
  (document.head || document.documentElement).appendChild(style);

  /* ---- 休眠・一時停止（休眠で始まる） ---- */
  let paused = true, pauseStart = 0, pausedTotal = 0, hushed = false, started = false;
  const realNow = performance.now.bind(performance);
  pauseStart = realNow();
  performance.now = () => (paused ? pauseStart : realNow()) - pausedTotal;

  const realRAF = window.requestAnimationFrame.bind(window);
  let held = [];
  window.requestAnimationFrame = cb => realRAF(ts => {
    if (paused) held.push(cb); else cb(ts - pausedTotal);
  });

  // 殻が持つ共有 AudioContext（同一オリジンで取れたときだけ）。ページごとに出力の箱（bus）を持ち、音量は殻が時刻指定で操れる。
  let shared = null;
  try { shared = window.parent !== window && window.parent.__padAudio ? window.parent.__padAudio : null; } catch (e) { shared = null; }
  const buses = [];
  let usedCtx = null;   // このページの配線が載っている共有 Context。殻が作り直したら（pad-chrome.js の renew）配線も作り直す
  const applyBus = () => {
    const on = !paused && !hushed;
    buses.forEach(b => { try { const g = b.gain, t = b.context.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(on ? 1 : 0, t, 0.015); } catch (e) {} });
  };
  const contexts = [];
  ['AudioContext', 'webkitAudioContext'].forEach(name => {
    const Original = window[name];
    if (typeof Original !== 'function') return;
    const Wrapped = function () {
      if (shared) {
        const real = shared.ctx, bus = shared.newBus();
        usedCtx = real;
        bus.gain.value = (paused || hushed) ? 0 : 1;
        buses.push(bus);
        let closed = false;
        const px = new Proxy(real, {
          get(t, k) {
            if (k === 'destination' || k === '__padMaster') return bus;
            if (k === 'state') return closed ? 'closed' : t.state;
            if (k === 'resume' || k === 'suspend') return () => Promise.resolve();
            if (k === 'close') return () => { closed = true; try { bus.disconnect(); } catch (e) {} return Promise.resolve(); };
            const v = Reflect.get(t, k, t);
            return typeof v === 'function' ? v.bind(t) : v;
          },
          set(t, k, v) { return Reflect.set(t, k, v, t); },
        });
        contexts.push(px);
        return px;
      }
      const ctx = Reflect.construct(Original, arguments, Wrapped);
      contexts.push(ctx);
      // 出力の手前に共通の音量弁を挟む（ホーム・一覧への遷移で音を落とすのに使う）
      try {
        const master = ctx.createGain();
        master.connect(ctx.destination);
        Object.defineProperty(ctx, 'destination', { get: () => master, configurable: true });
        ctx.__padMaster = master;
      } catch (e) {}
      // 休眠・一時停止・背面中は、外側（ネイティブや各ページ）からの resume() を受け付けない
      const origResume = ctx.resume.bind(ctx);
      ctx.resume = () => (paused || hushed ? Promise.resolve() : origResume());
      if (paused || hushed) try { ctx.suspend(); } catch (e) {}
      return ctx;
    };
    Wrapped.prototype = Original.prototype;
    Object.setPrototypeOf(Wrapped, Original);
    window[name] = Wrapped;
  });
  const eachCtx = fn => {
    for (let i = contexts.length - 1; i >= 0; i--) {
      const c = contexts[i];
      if (!c || c.state === 'closed') { contexts.splice(i, 1); continue; }
      try { fn(c); } catch (e) {}
    }
  };
  function setPaused(on) {
    if (on === paused) return;
    if (on) {
      pauseStart = realNow();
      paused = true;
      eachCtx(c => c.suspend());
      applyBus();
    } else {
      pausedTotal += realNow() - pauseStart;
      paused = false;
      eachCtx(c => c.resume());
      applyBus();
      const list = held; held = [];
      list.forEach(cb => realRAF(ts => cb(ts - pausedTotal)));
    }
  }
  // 裏へ行くときは出口の音量を0にするだけ。配線は捨てない（作り直しは殻が Context を替えたときだけ。下の rebuildAudio）。
  // 以前はここで __audioStale を立て、戻るたびに全ページの配線を作り直していた（2026-11-19 音のライフサイクルを整理）
  const hush = () => { hushed = true; eachCtx(c => c.suspend()); applyBus(); };
  const unhush = () => { hushed = false; if (!paused) eachCtx(c => c.resume()); applyBus(); };

  /* ---- 開始: 各ページの「touch to ...」を待たず、開いた瞬間から鳴らす ---- */
  const autostart = () => {
    const introEl = document.getElementById('intro');
    if (introEl) {
      introEl.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' }));
    } else if (typeof window.initAudio === 'function') {
      window.initAudio();
    } else if (document.getElementById('hint')) {
      document.getElementById('hint').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'touch' }));
    }
  };
  // 先読み: 休眠のまま音の配線とスケジューラだけ作っておく（ctx は止まっているので鳴らない）。
  // 開始の合図で resume するだけになり、最初の拍がすぐ出る。
  let warmed = false;
  const warm = () => { if (!warmed) { warmed = true; autostart(); } };
  // ネイティブ側から各 iframe で resume を実行してもらう（iframe 内では操作なしの resume が通らないことがある）
  const nativeResume = () => {
    try { window.webkit.messageHandlers.padResume.postMessage(1); } catch (e) {}
  };
  const start = () => {
    setPaused(false);
    warm();
    // 先読みしている間に殻が共有 Context を作り直していたら、古い Context の配線のままなので作り直す
    if (shared && usedCtx && shared.ctx !== usedCtx) rebuildAudio();
    const kick = () => { if (shared) shared.resume(); eachCtx(c => { if (c.state !== 'running') c.resume(); }); nativeResume(); };
    kick(); setTimeout(kick, 120); setTimeout(kick, 400); setTimeout(kick, 1000);
  };

  // 次の拍まであと何秒か（各ページの先読みスケジューラの位置から求める）。分からなければ null
  const beatIn = () => {
    try {
      if (typeof WaveAudio !== 'undefined' && WaveAudio.ctx && WaveAudio.ctx.state === 'running') {
        return (4 - (WaveAudio.stepFloat() % 4)) * WaveAudio.SIXTEENTH;
      }
      const a = typeof audio !== 'undefined' ? audio : null;
      if (!a || a.state !== 'running') return null;
      const dur = typeof stepDur === 'function' ? stepDur() : 0;
      let t = null;
      if (dur && typeof nextStepTime === 'number' && typeof nextStep === 'number') t = nextStepTime + ((4 - nextStep % 4) % 4) * dur;
      else if (dur && typeof bgNextTime === 'number' && typeof bgStep === 'number') t = bgNextTime + ((4 - bgStep % 4) % 4) * dur;
      else if (dur && typeof seqNext === 'number' && typeof seqStep === 'number') t = seqNext + ((4 - seqStep % 4) % 4) * dur;
      else if (typeof BPM === 'number' && typeof transportStartTime === 'number' && transportStartTime !== null) {
        const beat = 60 / BPM, el = Math.max(0, a.currentTime - transportStartTime);
        t = a.currentTime + beat - (el % beat);
      }
      if (t === null) return null;
      let n = t - a.currentTime;
      if (n < 0.03) n += dur ? 4 * dur : 0.5;
      return n;
    } catch (e) { return null; }
  };
  // 押したときの音の確認。復旧は殻が戻った直後に自分で行う（pad-chrome.js の __resumeAudio）が、押す操作は
  // 演奏ページ（iframe）の中で起きて殻には届かないので、念のため音声セッションの有効化と時計の確認を頼む。
  // 殻は復旧の途中なら重ねない。続けて押しても1.5秒に1回まで
  let lastAudioPoke = 0;
  window.addEventListener('pointerdown', e => {
    if (paused) return;
    eachCtx(c => { if (c.state !== 'running') c.resume(); });
    const t = realNow();
    if (!e.isTrusted || t - lastAudioPoke < 1500) return;
    lastAudioPoke = t;
    nativeResume();
    try { if (shared && window.parent.__padAudioCheck) window.parent.__padAudioCheck(); } catch (err) {}
  }, true);

  const fade = ms => eachCtx(c => {
    const g = c.__padMaster && c.__padMaster.gain;
    if (!g) return;
    const t = c.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + ms / 1000);
  });

  // 殻が共有 Context を作り直した（pad-chrome.js の renew。時計が止まって戻らなかったとき）ときだけ、
  // 表示中ページと見た目の設定を残して音声配線を作り直す。各ページの initAudio は __audioStale を見て作り直す。
  // Context が同じなら再開するだけ。一時停止のまま裏へ行ったページは、再生に戻した時点でここを通る
  const rebuildAudio = () => {
    if (shared && usedCtx && shared.ctx !== usedCtx) window.__audioStale = true;
    if (window.__audioStale && typeof window.initAudio === 'function') {
      try { window.initAudio(); } catch (e) { eachCtx(c => c.resume()); }
    } else if (window.__audioStale && window.WaveAudio) {
      try { window.WaveAudio.init(); } catch (e) { eachCtx(c => c.resume()); }
    } else eachCtx(c => c.resume());
  };

  window.addEventListener('message', e => {
    const d = e.data;
    if (!d || !d.pcDown) return;
    switch (d.pcDown) {
      case 'warm': if (!shared) warm(); break;
      case 'start': start(); break;
      case 'beat': { const n = beatIn(); up({ kind: 'beat', in: n === null ? -1 : n * 1000 }); break; }
      case 'stop': setPaused(true); break;
      case 'pause': setPaused(!!d.on); if (!d.on && warmed) rebuildAudio(); break;
      case 'resume': if (!paused) rebuildAudio(); break;
      case 'hush': hush(); break;
      case 'unhush': unhush(); break;
      case 'fade': fade(d.ms || 200); break;
      case 'fadeAt': buses.forEach(b => { const g = b.gain, now = b.context.currentTime, at = Math.max(now, d.at || now); g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.setValueAtTime(g.value, at); g.linearRampToValueAtTime(0, at + (d.ms || 140) / 1000); }); break;
      case 'clear': { const clr = document.getElementById('btnClr'); if (clr) clr.click(); break; }
      case 'kill': setPaused(true); eachCtx(c => c.close()); break;
      // 確認用（開発ビルドのみ）: 押したときの反応の強さ（pad-chrome.js のバー）。各ページは window.padFx を掛けて使う
      case 'fx':
        window.padFx = Math.max(0.1, +d.v || 1);
        // 押した音・BGM の音量の倍率（wave-audio.js と、自前の音のページが読む）。0 も許す
        window.padVol = Number.isFinite(+d.vol) ? Math.max(0, +d.vol) : 1;
        window.padBgm = Number.isFinite(+d.bgm) ? Math.max(0, +d.bgm) : 1;
        if (d.accent && window.__padTintColor) window.__padTintColor(d.accent);   // 押したマスの着色に使うページの色
        window.dispatchEvent(new Event('padfx'));
        break;
    }
  });

  /* ---- 下段の隠し機能 ----
     全ページで 左下 = エフェクト、中下 = ビート、右下 = カラー に揃える（2026-11-07 Jin 指示）。目印・文字は出さない
     （小さな目印も試したが「ださい」で取りやめ）。各ページの隠れたボタンを、ここが裏から押す。
     ・エフェクト: 見た目の切替があればそれ、なければ残響など音の効果
     ・ビート: リズムパターンの切替があればそれ（page2）、なければ伴奏・拍の切替
     ・カラー: 色を1つのマスにまとめる。多くのページは右下のマス（番号26）を自分で色送りにしているので、
       ここで押すのは色をボタンで持つページ（page1・2 の btnCol、page4 の btnPal）だけ。
       page3 は「世界を変える」（色と効果の組）が左下と右下の両方にあったので、右下だけにした（ページ側の WORLD_BTN） */
  const EFFECT = ['btnMode', 'btnFlip', 'btnShift', 'btnWind', 'btnSym', 'btnScan', 'btnArp', 'btnRev'];
  const BEAT = ['btnPtn', 'btnBeat', 'btnRing'];
  const COLOR = ['btnCol', 'btnPal'];
  const pick = ids => { for (const id of ids) { const el = document.getElementById(id); if (el) return el; } return null; };
  window.addEventListener('pointerdown', e => {
    if (paused) return;
    const W = window.innerWidth, H = window.innerHeight;
    // 押された場所をパッド番号に直してから列・段を出す（並びを倒すページの横長の窓では、9段目は左端の列になる）
    const idx = window.padGrid.at(e.clientX, e.clientY, W, H);
    if (idx < 0) return;
    const c = idx % 3, r = (idx / 3) | 0;
    if (r !== 8) return;
    const target = pick([EFFECT, BEAT, COLOR][c] || []);
    if (target) target.click();
  }, true);

  /* ---- 押したマスの淡い着色（2026-11-17 Jin「押したときの反応を調節」。page1・2 と同じ形を全ページへ） ----
     page1・2 は自前で押したマスに色を付けている（window.padOwnTint = true）。それ以外のページには、ここで
     ページの絵の上に透明な板を1枚重ね、押したマスを殻から届くページの色（accent）で淡く塗る（page1 と同じく
     濃さ 0.14 から1コマごとに 0.88 倍で消える）。濃さは window.padFx（pad-chrome.js の PAGE_FX）を掛ける。
     マスの位置は padGrid（横長の窓では 9列×3段）。板は触れず、押した扱いはページ側にそのまま届く。
     window.padNoTint = true のページは着色しない（page24〜27。もともと押したマスを光らせない作りで、
     2026-11-17 Jin が調節バーで最小にして「いらない」と判断） */
  let tintColor = '255,255,255';
  const tintGlow = new Float32Array(27);
  let tintCanvas = null, tintCtx = null, tintRunning = false;
  let lineCanvas = null, lineCtx = null;   // 撮影用ビルドの区切り線の板（オーバーレイで重ねる）
  const hexToRgb = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ''); if (!m) return null; const n = parseInt(m[1], 16); return `${n >> 16},${(n >> 8) & 255},${n & 255}`; };
  function tintFrame() {
    if (!tintCanvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
    if (tintCanvas.width !== Math.floor(W * dpr) || tintCanvas.height !== Math.floor(H * dpr)) {
      tintCanvas.width = Math.floor(W * dpr); tintCanvas.height = Math.floor(H * dpr);
    }
    tintCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    tintCtx.clearRect(0, 0, W, H);
    const G = window.padGrid, cw = G.cellW(W, H), ch = G.cellH(W, H);
    let any = false;
    for (let i = 0; i < 27; i++) {
      if (SHOT && shotTintOn && shotHeld[i]) tintGlow[i] = 1;   // 撮影用: 押している間は消えない
      const v = tintGlow[i];
      if (v <= 0.01) { tintGlow[i] = 0; continue; }
      any = true;
      tintCtx.fillStyle = `rgba(${tintColor},${SHOT ? 0.62 * v : Math.min(0.85, 0.14 * v * window.padFx)})`;
      tintCtx.fillRect(G.cellX(i, W, H), G.cellY(i, W, H), cw, ch);
      tintGlow[i] = v * (SHOT ? 0.93 : 0.88);
    }
    if (lineCtx && window.padShotOwnLines) lineCtx.clearRect(0, 0, lineCanvas.width, lineCanvas.height);
    // ページが自分で線をオブジェクトの下に描く（window.padShotOwnLines。pixel-page.js の scene.shotLine）ときは重ねない
    if (SHOT && shotLine > 0 && lineCtx && !window.padShotOwnLines) {
      // 撮影用: マスの区切り線を太く、どのページでも常に見せる（外周は画面の縁がそのまま枠になるので引かない）。
      // 和紙など明るい地のページ（sumi）では白い線が見えないので、地の明るさで白か墨色かを選ぶ。
      // 線は押したマスの色とは別の板に描き、板ごと「オーバーレイ」で重ねる。暗い地では線が見え、明るい光や
      // 黒い墨などのエフェクトの上では線がなじんでほぼ消える（2026-11-19 Jin「召喚とかエフェクトに区切り線がかぶるのいや」案2）
      if (lineCanvas.width !== tintCanvas.width || lineCanvas.height !== tintCanvas.height) {
        lineCanvas.width = tintCanvas.width; lineCanvas.height = tintCanvas.height;
      }
      // window.padShotPlainLines のページ（page4 orbit）は合成せず、はっきり見える線をそのまま重ねる
      // （2026-11-20 Jin「これは線の入れ方をかえよう。その前のはっきりみえるかたちに、撮影だけ」）
      const blend = window.padShotPlainLines ? 'normal' : 'overlay';
      if (lineCanvas.style.mixBlendMode !== blend) lineCanvas.style.mixBlendMode = blend;
      lineCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      lineCtx.clearRect(0, 0, W, H);
      const across = G.across(W, H), down = G.down(W, H);
      lineCtx.strokeStyle = shotLightBg() ? 'rgba(40,34,30,0.8)' : 'rgba(255,255,255,0.85)';
      lineCtx.lineWidth = shotLine;
      lineCtx.beginPath();
      for (let c = 1; c < across; c++) { lineCtx.moveTo(c * cw, 0); lineCtx.lineTo(c * cw, H); }
      for (let r = 1; r < down; r++) { lineCtx.moveTo(0, r * ch); lineCtx.lineTo(W, r * ch); }
      lineCtx.stroke();
    }
    if (any || SHOT) window.requestAnimationFrame(tintFrame); else tintRunning = false;
  }
  function tintCanvasReady() {
    if (tintCanvas) return true;
    if (!document.body) return false;
    tintCanvas = document.createElement('canvas');
    tintCanvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:5;';
    document.body.appendChild(tintCanvas);
    tintCtx = tintCanvas.getContext('2d');
    if (window.__padShot) {
      lineCanvas = document.createElement('canvas');
      lineCanvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:6;mix-blend-mode:overlay;';
      document.body.appendChild(lineCanvas);
      lineCtx = lineCanvas.getContext('2d');
    }
    return true;
  }
  /* 撮影用ビルド（ネイティブが PIX_PAD_SCREENSHOTS のときだけ window.__padShot を入れる）。2026-11-18 Jin
     「スクショで枠線とパッドを押した色を確認しやすく。枠線は太く、色ははっきり」。区切り線を常に太く引き、押したマスを
     ページの色で濃く塗る（押している間は消えない）。自前で塗るページ・着色なしのページにも重ねる。通常の配布ビルドは変わらない */
  const SHOT = !!window.__padShot;
  const shotLine = Number.isFinite(+window.__padShotLine) ? +window.__padShotLine : 4;
  // 押したマスの色を塗るか（起動引数 -pixpad.shotTint 0 で塗らない。見比べ用、2026-11-20 Jin「押しなしもみせて」）
  const shotTintOn = window.__padShotTint !== 0;
  // 自分の絵の途中（背景を塗った直後）に区切り線を描くページ用。page24 のインクを線より手前に出す（2026-11-19 Jin）。
  // 呼ぶと、上から重ねる線（lineCanvas）は引かなくなる。ctx は CSS px 単位の 2D コンテキスト
  window.padShotDrawLines = (ctx, W, H) => {
    if (!SHOT || shotLine <= 0) return;
    window.padShotOwnLines = true;
    const G = window.padGrid, across = G.across(W, H), down = G.down(W, H), cw = W / across, ch = H / down;
    ctx.save();
    ctx.globalAlpha = 1;
    // 地の上に直接描くので、なじませ（オーバーレイ）ではなく半透明で描く。ほぼ黒い地（page25）ではオーバーレイの線が消えた
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = shotLightBg() ? 'rgba(40,34,30,0.38)' : 'rgba(255,255,255,0.38)';
    ctx.lineWidth = shotLine;
    ctx.beginPath();
    for (let c = 1; c < across; c++) { ctx.moveTo(c * cw, 0); ctx.lineTo(c * cw, H); }
    for (let r = 1; r < down; r++) { ctx.moveTo(0, r * ch); ctx.lineTo(W, r * ch); }
    ctx.stroke();
    ctx.restore();
  };
  let shotBgKey = '', shotBgLight = false;
  function shotLightBg() {
    const c = getComputedStyle(document.body).backgroundColor;
    if (c !== shotBgKey) {
      shotBgKey = c;
      const m = c.match(/[\d.]+/g) || [0, 0, 0];
      shotBgLight = (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) > 140;
    }
    return shotBgLight;
  }
  const shotHeld = new Uint8Array(27);
  const shotPointers = new Map();   // pointerId → 押しているマス
  function shotHold(id, idx) {
    const was = shotPointers.get(id);
    if (was !== undefined && was >= 0) shotHeld[was] = Math.max(0, shotHeld[was] - 1);
    if (idx === undefined) { shotPointers.delete(id); return; }
    shotPointers.set(id, idx);
    if (idx >= 0) shotHeld[idx]++;
  }
  if (SHOT) {
    const startShot = () => { if (!tintRunning && tintCanvasReady()) { tintRunning = true; window.requestAnimationFrame(tintFrame); } };
    if (document.body) startShot(); else window.addEventListener('DOMContentLoaded', startShot);
    // 本物のタッチだけ数える。autostart がヒントへ送る合成の pointerdown（座標 0,0・pointerup なし）を数えると、
    // 左上のマスが押されたままになった（2026-11-19 Jin、page15・16）
    window.addEventListener('pointerdown', e => { if (e.isTrusted) shotHold(e.pointerId, window.padGrid.at(e.clientX, e.clientY, innerWidth, innerHeight)); }, true);
    window.addEventListener('pointermove', e => { if (shotPointers.has(e.pointerId)) shotHold(e.pointerId, window.padGrid.at(e.clientX, e.clientY, innerWidth, innerHeight)); }, true);
    ['pointerup', 'pointercancel'].forEach(t => window.addEventListener(t, e => shotHold(e.pointerId), true));
  }
  function tintPad(idx) {
    if ((!SHOT && (window.padOwnTint || window.padNoTint)) || (SHOT && !shotTintOn) || idx < 0 || idx >= 27) return;
    if (!tintCanvasReady()) return;
    tintGlow[idx] = 1;
    if (!tintRunning) { tintRunning = true; window.requestAnimationFrame(tintFrame); }
  }
  const tintLast = new Map();   // pointerId → 最後に塗ったマス（なぞって隣へ移ったときも塗る）
  window.addEventListener('pointerdown', e => {
    if (paused || !e.isTrusted) return;   // autostart の合成の pointerdown（座標 0,0）で左上が光らないように
    const idx = window.padGrid.at(e.clientX, e.clientY, innerWidth, innerHeight);
    tintLast.set(e.pointerId, idx); tintPad(idx);
  }, true);
  window.addEventListener('pointermove', e => {
    if (paused || !tintLast.has(e.pointerId)) return;
    const idx = window.padGrid.at(e.clientX, e.clientY, innerWidth, innerHeight);
    if (idx !== tintLast.get(e.pointerId)) { tintLast.set(e.pointerId, idx); tintPad(idx); }
  }, true);
  ['pointerup', 'pointercancel'].forEach(t => window.addEventListener(t, e => tintLast.delete(e.pointerId), true));
  window.__padTintColor = hex => { const c = hexToRgb(hex); if (c) tintColor = c; };

  /* ---- 殻への報告 ---- */
  const up = msg => { try { parent.postMessage(Object.assign({ pcUp: 1, no }, msg), '*'); } catch (e) {} };
  let lastBg = '';
  setInterval(() => {
    if (paused || !document.body) return;
    const meta = document.querySelector('meta[name=theme-color]');
    const key = getComputedStyle(document.body).backgroundColor + '|' + (meta ? meta.content : '');
    if (key === lastBg) return;
    lastBg = key;
    up({ kind: 'bg', body: getComputedStyle(document.body).backgroundColor, meta: meta ? meta.content : '' });
  }, 200);
  window.addEventListener('load', () => up({ kind: 'ready', shared: !!shared }));
})();
