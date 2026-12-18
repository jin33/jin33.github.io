/*
  Pix Pad の殻。index.html 1枚にスタート画面と演奏が同居する（Pix Piano と同じく、画面遷移はページ移動ではなくその場の重ね合わせ）。
  - 共通: ページ一覧データ、ページ名の幕（veil）、選択タイル、縦ドラッグスクロール
  - 演奏: 演奏ページ（pad-frame.js を読む pageN.html）を iframe で前後2つ先まで先読みし、
    矢印を押した瞬間にカットで切り替える。1段目の操作・ページ名フラッシュ・ボタン色追従もここ。
  - スタート画面とスタート⇄演奏の遷移は pad-start.js。ここは window.PadChrome.shell で操作口だけ出す。
*/
(() => {
  const PAGES = [
    { no: 1,  name: 'waves',    accent: '#6ff0d0', bg: '#02100f', style: 'glass',   veil: 'fade' },
    { no: 2,  name: 'beat',     accent: '#ffb347', bg: '#150c02', style: 'glass',   veil: 'fade' },
    { no: 3,  name: 'scope',    accent: '#7dffb0', bg: '#021208', style: 'square',  veil: 'blinds' },
    { no: 4,  name: 'orbit',    accent: '#a89bff', bg: '#08061a', style: 'line',    veil: 'fade' },
    { no: 5,  name: 'glyph',    accent: '#ffd9a0', bg: '#140f08', style: 'square',  veil: 'fade' },
    { no: 6,  name: 'sumi',     tileAccent: '#ff8fb8', accent: '#2a2622', bg: '#efe9dc', style: 'sumi',    veil: 'fade' }, // タイトルは従来の共通タイルと桃色を維持。演奏画面だけ和紙・墨色にする（Jin指示）。
    // 演奏画面は明るい紙の地（bauhaus #e8e4dc）なので、殻の地もそれに合わせる。暗い地のままだと、開いた直後に
    // ツールバーが暗く出てから明るく切り替わった（2026-11-19 Jin）。タイトルのタイルは従来の水色のまま
    { no: 7,  name: 'tangle',   tileAccent: '#7fd6ff', accent: '#1e4094', bg: '#e8e4dc', style: 'line',    veil: 'fade' },
    { no: 8,  name: 'flock',    accent: '#ffe27a', bg: '#141004', style: 'pill',    veil: 'fade' },
    { no: 9,  name: 'sai',      accent: '#ff6fd0', bg: '#150512', style: 'pill',    veil: 'fade' },
    { no: 10, name: 'pulse',    accent: '#6ad9ff', bg: '#020f18', style: 'glass',   veil: 'fade' },
    { no: 11, name: 'loom',     accent: '#e0b98a', bg: '#130d06', style: 'square',  veil: 'blinds' },
    { no: 12, name: 'shatter',  accent: '#c4ecff', bg: '#050d14', style: 'angular', veil: 'blinds' },
    { no: 13, name: 'tide',     accent: '#66ff88', bg: '#020e05', style: 'ascii',   veil: 'steps' },
    { no: 14, name: 'strings',  accent: '#ffcf70', bg: '#120c03', style: 'line',    veil: 'blinds' },
    { no: 15, name: 'choir',    accent: '#ffd23f', bg: '#140f02', style: 'pixel',   veil: 'steps' },
    { no: 16, name: 'parade',   accent: '#ff7a59', bg: '#160805', style: 'pixel',   veil: 'steps' },
    { no: 17, name: 'summon',   accent: '#b894ff', bg: '#0c0618', style: 'pixel',   veil: 'steps' },
    { no: 18, name: 'aquarium', accent: '#4dd6ff', bg: '#02121a', style: 'pixel',   veil: 'steps' },
    { no: 19, name: 'quest',    accent: '#7ee36b', bg: '#04120a', style: 'pixel',   veil: 'steps' },
    { no: 20, name: 'reef',     accent: '#8fbfe0', bg: '#f1f1ee', style: 'ascii',   veil: 'steps' },   // 明るいページ。1段目の色は syncColor が背景から暗い色を作る
    { no: 21, name: 'gears',    accent: '#9fd0ff', bg: '#123d6e', style: 'line',    veil: 'blinds' },  // 青焼きの図面
    // 22〜27 は「押した場所でそのまま大きく反応する」6枚（field-page.js）。一覧は3列×9段になる
    { no: 22, name: 'hanabi',   accent: '#ffd27a', bg: '#05081a', style: 'glass',   veil: 'fade' },
    { no: 23, name: 'volt',     accent: '#b48cff', bg: '#080512', style: 'angular', veil: 'blinds' },
    { no: 24, name: 'paint',    accent: '#ff4f7b', bg: '#faf7f0', style: 'pill',    veil: 'fade' },    // 明るいページ（page20 と同じ扱い）
    { no: 25, name: 'onibi',    accent: '#ff9a3d', bg: '#0a0504', style: 'pixel',   veil: 'steps' },
    { no: 26, name: 'bloom',    accent: '#ff8fb8', bg: '#0a181a', style: 'pill',    veil: 'fade' },
    { no: 27, name: 'jelly',    accent: '#ff5d8f', bg: '#fff4dc', style: 'pill',    veil: 'fade' },    // 明るいページ
  ];
  const byNo = no => PAGES.find(p => p.no === no);

  /* ---- 鍵（2026-10-01 Jin 決定、2026-10-21 日替わりに変更） ----
     毎日、4つおきの番号が無料で開く（1日目 1・5・9・13・17 → 2日目 2・6・10・14・18 → 3日目 3・7・… → 4日目 4・8・… → 1日目へ）。
     端末の時刻の深夜0時で切り替わる。以前の「1〜3は常に無料」はやめた（Jin 決定）。それ以外は、リワード広告を1本見ると24時間すべて開く。期限の保存と広告はネイティブ（PadUnlock.swift）が持ち、
     ここは期限を受け取って「開いているか」を答えるだけ。ネイティブの橋がない（ブラウザで開いた）ときは全部開けておく。
     再読み込み直後（?p=）は期限がまだ届いていないので、鍵を見ずにそのページを再開する（鍵で止めるのはスタート画面と前後送りだけ） */
  const FREE_STRIDE = 4;
  // 端末の時刻での通し日数。何日目から数えるかに意味はなく、毎日1つずつ組がずれればよい
  const localDay = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); };
  const freeGroup = () => ((localDay() % FREE_STRIDE) + FREE_STRIDE) % FREE_STRIDE;
  const isFreeToday = no => (no - 1) % FREE_STRIDE === freeGroup();
  const adBridge = () => window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.padAd;
  const analyticsBridge = () => window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.padAnalytics;
  const analytics = (event, values = {}) => {
    const bridge = analyticsBridge();
    if (bridge) bridge.postMessage(Object.assign({ event }, values));
  };
  let unlockUntil = 0;
  const unlockListeners = [];
  const isUnlocked = no => isFreeToday(no) || !adBridge() || Date.now() < unlockUntil;
  window.__padUnlock = ms => { unlockUntil = Number(ms) || 0; unlockListeners.forEach(f => { try { f(); } catch (e) {} }); };
  let adResultCb = null;
  // reason はネイティブが広告を出せなかったとき 'unavailable' を渡す（解放はしない。2026-10-27 Jin 指示）
  window.__padAdResult = (ok, reason) => { const f = adResultCb; adResultCb = null; if (f) f(!!ok, reason || ''); };
  const requestUnlock = (padNo, cb) => {
    if (!adBridge()) { cb(true); return; }
    adResultCb = cb;
    adBridge().postMessage({ action: 'watch', pad_no: padNo });
  };
  const isShell = !!document.querySelector('meta[name=pad-shell]');
  // ?p= があるのは演奏中の再読み込み（背面から復帰など）だけ。ないときはスタート画面から始める
  let currentNo = isShell ? (Number(new URLSearchParams(location.search).get('p')) || 0) : 0;
  let current = byNo(currentNo);
  const theme = current || { accent: '#8fe3ff', bg: '#070a18', style: 'glass', veil: 'fade' };

  const css = document.createElement('style');
  css.textContent = `
    #pcVeil { position: fixed; inset: 0; z-index: 300; pointer-events: none; overflow: hidden; }
    #pcVeil i { position: absolute; left: 0; right: 0; background: var(--pc-bg); }
    #pcVeil.fade i { inset: 0; opacity: 0; }
    #pcVeil.fade.cover i { animation: pcFadeIn .16s ease forwards; }
    #pcVeil.fade.reveal i { opacity: 1; animation: pcFadeOut .30s ease .02s forwards; }
    #pcVeil.steps i { inset: 0; opacity: 0; }
    #pcVeil.steps.cover i { animation: pcFadeIn .20s steps(4, end) forwards; }
    #pcVeil.steps.reveal i { opacity: 1; animation: pcFadeOut .28s steps(4, end) .02s forwards; }
    #pcVeil.blinds i { transform: scaleY(0); }
    #pcVeil.blinds.cover i { transform-origin: top; animation: pcBlindIn .18s ease forwards; }
    #pcVeil.blinds.reveal i { transform: scaleY(1); transform-origin: bottom; animation: pcBlindOut .30s ease .02s forwards; }
    #pcVeil .pc-label { position: absolute; left: 0; right: 0; top: 50%; transform: translateY(-50%); text-align: center;
      font: 600 clamp(26px, 8vw, 40px) ui-monospace, "SF Mono", Menlo, monospace; letter-spacing: .2em; color: var(--pc-a);
      text-shadow: 0 0 24px var(--pc-a); opacity: 0; }
    #pcVeil.cover .pc-label { animation: pcLabelIn .16s ease .04s forwards; }
    #pcVeil.reveal .pc-label { opacity: 1; animation: pcFadeOut .3s ease .02s forwards; }
    /* 前後送り: 画面はカットで切り替わり、到着したページの中央にページ名だけがシュッと出てシュッと消える */
    #pcVeil.slide .pc-label { top: 42%; opacity: 0; transform: none; font-size: clamp(30px, 9vw, 46px); }
    #pcVeil.slide.reveal .pc-label { opacity: 0; animation: pcNameFlash .75s cubic-bezier(.2, .9, .25, 1) forwards; }
    #pcVeil.slide.hold .pc-label { animation: pcNameHold .18s cubic-bezier(.2, .9, .25, 1) forwards; }
    #pcVeil.slide.out .pc-label { opacity: 1; animation: pcNameLeave .36s cubic-bezier(.5, 0, .8, .4) forwards; }
    /* スタートから入ったとき: カードから飛んできた文字をそのまま引き継ぐので登場アニメなし */
    #pcVeil.slide.steady .pc-label { opacity: 1; }
    #pcVeil .pc-label .nf-no { margin-right: .6em; }
    @keyframes pcNameHold { from { opacity: 0; transform: translateX(calc(var(--dir) * 60px)); letter-spacing: .5em; } to { opacity: 1; transform: none; letter-spacing: .2em; } }
    @keyframes pcNameLeave { from { opacity: 1; transform: none; letter-spacing: .2em; } to { opacity: 0; transform: translateX(calc(var(--dir) * -60px)); letter-spacing: .04em; } }
    @keyframes pcNameFlash {
      0% { opacity: 0; transform: translateX(calc(var(--dir) * 60px)); letter-spacing: .5em; }
      22% { opacity: 1; transform: none; letter-spacing: .2em; }
      62% { opacity: 1; transform: none; letter-spacing: .2em; }
      100% { opacity: 0; transform: translateX(calc(var(--dir) * -60px)); letter-spacing: .04em; }
    }
    @keyframes pcLabelIn { from { opacity: 0; transform: translateY(-38%); } to { opacity: 1; transform: translateY(-50%); } }
    @keyframes pcFadeIn { to { opacity: 1; } }
    @keyframes pcFadeOut { to { opacity: 0; } }
    @keyframes pcBlindIn { to { transform: scaleY(1); } }
    @keyframes pcBlindOut { to { transform: scaleY(0); } }

    /* ---- 選択タイル（スタート画面） ---- */
    .pc-tile {
      appearance: none; position: relative; overflow: hidden; display: grid; grid-template-rows: 1fr auto;
      aspect-ratio: 1 / 1.02; padding: 9px 9px 8px; text-align: left; cursor: pointer;
      border: 1px solid color-mix(in srgb, var(--a) 38%, transparent); border-radius: 17px;
      background: linear-gradient(155deg, color-mix(in srgb, var(--a) 20%, #0b0e1e), #080a16 78%);
      color: #e8f0ff; font: inherit; -webkit-tap-highlight-color: transparent;
      box-shadow: inset 0 1px #ffffff12; transition: transform .14s ease, border-color .14s ease, box-shadow .14s ease;
    }
    .pc-tile:active { transform: scale(.955); border-color: var(--a); box-shadow: 0 0 26px color-mix(in srgb, var(--a) 40%, transparent); }
    .pc-tile.current { border-color: var(--a); box-shadow: 0 0 24px color-mix(in srgb, var(--a) 32%, transparent), inset 0 0 22px color-mix(in srgb, var(--a) 14%, transparent); }
    .pc-cells { display: grid; grid-template-columns: repeat(3, 1fr); grid-auto-rows: 1fr; gap: 3px; min-height: 0; }
    .pc-cells b { border-radius: 3px; background: var(--a); opacity: .10; }
    .pc-cells b.on { opacity: .82; animation: pcTwinkle 2.6s ease-in-out infinite; animation-delay: var(--d); }
    .pc-cells b.on.dim { opacity: .38; }
    @keyframes pcTwinkle { 50% { opacity: .30; } }
    /* 番号・名前は中央のページ名表示と同じ書体・色・並び（番号→名前）。遷移で文字がそこへ飛ぶとき、変わるのが大きさ・字間・光だけになるように */
    .pc-meta { display: flex; justify-content: flex-start; align-items: baseline; margin-top: 8px; gap: .6em; min-width: 0;
      font: 600 13px ui-monospace, "SF Mono", Menlo, monospace; letter-spacing: .06em; color: var(--a); }
    .pc-name { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    #pcVeil[data-style=sumi] .pc-label { text-shadow: none; }
    @media (max-width: 390px) { .pc-tile { border-radius: 14px; padding: 7px; } .pc-meta { font-size: 12px; } }
    @media (prefers-reduced-motion: reduce) { .pc-cells b.on { animation: none; } #pcVeil i { animation-duration: .01s !important; } }
  `;
  document.head.appendChild(css);

  const veil = document.createElement('div');
  veil.id = 'pcVeil';
  const labelHtml = p => `<span class="nf-no">${String(p.no).padStart(2, '0')}</span><span class="nf-nm">${p.name}</span>`;
  const veilFor = (p, dir) => {
    veil.style.setProperty('--pc-bg', p.bg); veil.style.setProperty('--pc-a', p.accent || '#fff');
    veil.className = p.veil;
    veil.dataset.style = p.style;
    veil.style.setProperty('--dir', dir || 1);
    veil.innerHTML = p.veil === 'blinds' || p.veil === 'slide' ? '' : '<i></i>';
    if (p.veil === 'blinds') {
      for (let k = 0; k < 8; k++) {
        const s = document.createElement('i');
        s.style.top = (k * 12.5) + '%'; s.style.height = '12.6%';
        s.style.animationDelay = (k * 0.018) + 's';
        veil.appendChild(s);
      }
    }
    if (p.name) { const l = document.createElement('div'); l.className = 'pc-label'; l.innerHTML = labelHtml(p); veil.appendChild(l); }
  };
  const mountVeil = () => { if (!veil.parentNode) document.body.appendChild(veil); };
  if (document.body) mountVeil(); else document.addEventListener('DOMContentLoaded', mountVeil);

  // 到着: 幕が開く（演奏中の再読み込みで ?p= 付きで開いたときだけ。スタート画面から始まるときは出さない）
  if (current) {
    veilFor(theme);
    veil.classList.add('reveal');
    setTimeout(() => { veil.className = ''; veil.innerHTML = ''; }, 600);
  }

  // 一覧の縦スクロール。ページ側の touch-action:none に負けないよう、指の動きを自前で scrollTop に写す。
  function dragScroll(el) {
    el.style.touchAction = 'none';
    let y0 = 0, top0 = 0, down = false, moved = false, lastY = 0, lastT = 0, v = 0, raf = 0;
    el.addEventListener('pointerdown', e => {
      cancelAnimationFrame(raf);
      down = true; moved = false; y0 = lastY = e.clientY; top0 = el.scrollTop; lastT = e.timeStamp; v = 0;
    });
    el.addEventListener('pointermove', e => {
      if (!down) return;
      const dy = e.clientY - y0;
      if (!moved && Math.abs(dy) > 6) moved = true;
      if (!moved) return;
      el.scrollTop = top0 - dy;
      const dt = Math.max(1, e.timeStamp - lastT);
      v = 0.8 * v + 0.2 * ((lastY - e.clientY) / dt);
      lastY = e.clientY; lastT = e.timeStamp;
    });
    const end = () => {
      if (!down) return;
      down = false;
      if (!moved) return;
      let vel = v * 16;
      const tick = () => { el.scrollTop += vel; vel *= 0.94; if (Math.abs(vel) > 0.4) raf = requestAnimationFrame(tick); };
      raf = requestAnimationFrame(tick);
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  }

  function tileEl(p) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'pc-tile';
    b.dataset.no = p.no;
    b.style.setProperty('--a', p.tileAccent || p.accent);
    b.setAttribute('aria-label', p.name);
    let cells = '';
    for (let i = 0; i < 12; i++) {
      const v = (p.no * 7 + i * 13 + ((i * p.no) % 5)) % 7;
      const on = v < 3;
      cells += `<b class="${on ? 'on' : ''}${on && v === 2 ? ' dim' : ''}" style="--d:${((i * 0.37 + p.no * 0.21) % 2.6).toFixed(2)}s"></b>`;
    }
    b.innerHTML = `<div class="pc-cells">${cells}</div><div class="pc-meta"><span class="pc-no">${String(p.no).padStart(2, '0')}</span><span class="pc-name">${p.name}</span></div>`;
    return b;
  }

  window.PadChrome = { pages: PAGES, byNo, tileEl, dragScroll,
    isUnlocked, isFreeToday, requestUnlock, onUnlock: fn => unlockListeners.push(fn), get unlockUntil() { return adBridge() ? unlockUntil : 0; } };
  if (!isShell) return;

  /* ============================== 演奏 ============================== */
  document.documentElement.style.background = theme.bg;
  document.body.style.background = theme.bg;

  const iconsFor = style => style === 'ascii'
    ? { home: '[~]', pause: '[||]', play: '[&gt;]', prev: '[&laquo;]', next: '[&raquo;]' }
    : {
        home: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 11 12 4l8.5 7"/><path d="M6 9.5V20h12V9.5"/></svg>',
        pause: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><rect x="6" y="5" width="4.2" height="14" rx="1"/><rect x="13.8" y="5" width="4.2" height="14" rx="1"/></svg>',
        play: '<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor"><path d="M7 4.6v14.8a1 1 0 0 0 1.5.86l12-7.4a1 1 0 0 0 0-1.72l-12-7.4A1 1 0 0 0 7 4.6z"/></svg>',
        prev: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 5 7.5 12l7 7"/></svg>',
        next: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 5l7 7-7 7"/></svg>',
      };
  let ICON = iconsFor(theme.style);

  const chromeCss = document.createElement('style');
  chromeCss.textContent = `
    #bar { display: none !important; }
    #pcRoot.gone { opacity: 0; pointer-events: none; }   /* スタートへ戻る遷移中: 縮む穴の中に1段目が見えないよう隠す */
    /* 縦長の画面では、ボタンをパッドの3列にそろえる（2026-11-19 Jin「ボタンが区切り線にかぶってださい」）。
       左の列に戻る、真ん中の列にホームと一時停止、右の列に次。各列の中央に置くので縦の区切り線と重ならない。
       横長の窓（9列）では従来どおり4つを両端と中央に並べる（.pc-mid は display: contents で1つずつ扱う） */
    .pc-mid { display: contents; }
    #pcRoot.cols { display: grid; grid-template-columns: repeat(3, 1fr); justify-items: center; align-items: start; padding: 0; }
    #pcRoot.cols .pc-mid { display: flex; gap: 14px; pointer-events: none; }
    /* ツールバー型（2026-11-19 Jin「1番上に適切な大きさのバーをおいて、エフェクトはその下からにしてみて」）。
       画面の一番上に、アイランドの下から高さ56ptの帯を置いてボタンを並べ、演奏ページ（iframe）は帯の下から始める。
       パッドの27マスは帯の下の領域を割るので、ボタンと区切り線が重ならない */
    /* ボタン4つは帯の中で等間隔（2026-11-19 Jin「その場合ボタンは等間隔で」） */
    /* バーの高さは「アイランドの下に56pt」か「カメラの穴（pad-screen-shape.js が --pc-cam に入れる下端）のすぐ下」の高い方。
       Duo外側は穴が safe area より下に出ていて、バーの境目の線が穴で途切れた（2026-11-19 Jin）。
       ボタンの列は下げない（穴の下まで列ごと下げたらバーが穴よりだいぶ下まで伸びた。2026-11-19 Jin）。
       穴にかかるボタンは pad-screen-shape.js が横へずらす */
    :root { --pc-bar-h: max(calc(env(safe-area-inset-top) + 56px), calc(var(--pc-cam, 0px) + 8px)); }
    #pcRoot.bar { height: var(--pc-bar-h); padding: env(safe-area-inset-top) 0 0; align-items: center;
      justify-content: space-evenly; background: var(--bg); border-bottom: 1px solid color-mix(in srgb, var(--a) 28%, transparent); }
    body.pc-bar #pcStage { top: var(--pc-bar-h); }
    /* ノッチの機種（帯のまま）は、ボタンの下を12pt広げる。ボタンの位置は変えず、帯の下端と1段目を下げる（2026-11-22 Jin「ボタンの下の余白もう少し」） */
    body.pc-notch { --pc-bar-h: calc(env(safe-area-inset-top) + 68px); }
    body.pc-notch #pcRoot.bar { padding-bottom: 12px; }
    /* アイランド型（2026-11-22 Jin「アイランドのせいで変な空間。アイランドの左右にボタンを2こずつ」の試作）。
       縦持ちでアイランドのあるiPhoneだけ、帯をやめてアイランドの左右の空き（safe area の上の高さ）にボタンを2つずつ置く。
       左に 戻る・ホーム、右に 一時停止・次（今の並びを左右に分ける）。
       演奏ページは画面の一番上から描き、背景とエフェクトがボタンの後ろまで届く（2026-11-22 Jin「鏡はやめて、シンプルに
       背景とかエフェクトがツールバー部分までいけばいい」）。ただしマス（3列×9段）はボタンの段の下だけを割る
       （同日 Jin「背景やエフェクトだけくる、パッドはツールバーの下まで」。下の layout() が window.__padTopFrac を渡す）。
       外側のボタンは画面の角丸にかからないよう28pt内側へ（角丸の半径約55ptで、ボタンの上端の高さに要る距離）。
       判定は layout() の islandMode()。Duo（穴が画面の隅）と横向きは従来のツールバー型のまま */
    #pcRoot.island { height: env(safe-area-inset-top); padding: 0 var(--ig, 28px); display: grid; grid-template-columns: auto auto 1fr auto auto;
      column-gap: var(--ig, 12px); align-items: center; justify-items: center; background: transparent; border-bottom: 0; }
    #pcRoot.island .pc-mid { display: contents; }
    #pcRoot.island .pc-btn[data-act=home] { grid-column: 2; }
    #pcRoot.island .pc-btn[data-act=pause] { grid-column: 4; }
    #pcRoot.island .pc-btn[data-act=next] { grid-column: 5; }
    body.pc-island #pcStage { top: env(safe-area-inset-top); }
    body.pc-island.pc-island-fx #pcStage { top: 0; }
    body.pc-island:not(.pc-island-fx) #pcRoot.island { background: var(--bg); }   /* エフェクトなし: ボタンの段はページの地の色 */
    #pcRoot { --a: ${theme.accent}; --bg: ${theme.bg}; --s: 40px; position: fixed; z-index: 12; left: 0; right: 0; top: 0;
      height: calc(100% / 9); display: flex; justify-content: space-between; align-items: flex-start; pointer-events: none;
      padding: 0 12px; box-sizing: border-box; }
    /* 縦位置は layout() が決める: 行の中央、ただしダイナミックアイランドの下に逃がす */
    /* 下段の隠し機能は文字を出さない: 各ページの toast を全体で非表示 */
    #toast { display: none !important; }
    .pc-btn { appearance: none; pointer-events: auto; width: var(--s); height: var(--s); display: grid; place-items: center;
      color: var(--a); font: inherit; font-size: 17px; letter-spacing: 0; cursor: pointer; padding: 0;
      -webkit-tap-highlight-color: transparent; touch-action: none;
      border: 1px solid color-mix(in srgb, var(--a) 55%, transparent);
      background: color-mix(in srgb, var(--bg) 70%, transparent);
      -webkit-backdrop-filter: blur(10px); backdrop-filter: blur(10px);
      transition: transform .12s ease, background .35s ease, color .35s ease, border-color .35s ease, box-shadow .35s ease; }
    .pc-btn[data-act=prev]:active, .pc-btn[data-act=next]:active { transform: scale(.86); }
    .pc-btn:active { transform: scale(.9); background: color-mix(in srgb, var(--a) 28%, var(--bg)); }
    #pcRoot.paused .pc-btn[data-act=pause] { background: var(--a); color: var(--bg); box-shadow: 0 0 22px color-mix(in srgb, var(--a) 60%, transparent); }
    /* 和紙の上では墨色を保ち、光彩・ガラスのぼかしを使わない。 */
    #pcRoot[data-style=sumi] .pc-btn { border-radius: 2px; box-shadow: none; backdrop-filter: none; -webkit-backdrop-filter: none; }
    #pcRoot[data-style=sumi].paused .pc-btn[data-act=pause] { box-shadow: none; }
    #pcRoot[data-style=glass] .pc-btn { border-radius: 50%; box-shadow: 0 0 18px color-mix(in srgb, var(--a) 22%, transparent), inset 0 1px #ffffff1c; }
    #pcRoot[data-style=pill] .pc-btn { border-radius: 50%; box-shadow: 0 0 16px color-mix(in srgb, var(--a) 24%, transparent); }
    #pcRoot[data-style=line] .pc-btn { border-radius: 50%; border-width: 1px; background: transparent; box-shadow: 0 0 0 4px color-mix(in srgb, var(--a) 10%, transparent); }
    #pcRoot[data-style=square] .pc-btn { border-radius: 0; border-width: 2px; }
    #pcRoot[data-style=angular] .pc-btn { border-radius: 2px; transform: skewX(-12deg); border-color: var(--a);
      background: linear-gradient(135deg, color-mix(in srgb, var(--a) 26%, var(--bg)), color-mix(in srgb, var(--bg) 70%, transparent)); }
    #pcRoot[data-style=angular] .pc-btn > * { transform: skewX(12deg); }
    #pcRoot[data-style=angular] .pc-btn:active { transform: skewX(-12deg) scale(.9); }
    #pcRoot[data-style=pixel] .pc-btn { border-radius: 0; border: 3px solid var(--a); box-shadow: 3px 3px 0 color-mix(in srgb, var(--a) 45%, #000); }
    #pcRoot[data-style=pixel] .pc-btn svg { shape-rendering: crispEdges; }
    #pcRoot[data-style=pixel] .pc-btn:active { transform: translate(2px, 2px); box-shadow: 1px 1px 0 color-mix(in srgb, var(--a) 45%, #000); }
    #pcRoot[data-style=ascii] .pc-btn { width: auto; min-width: var(--s); border: 0; background: transparent; font-size: 20px; font-weight: 700;
      text-shadow: 0 0 10px var(--a); -webkit-backdrop-filter: none; backdrop-filter: none; }
    #pcRoot[data-style=ascii].paused .pc-btn[data-act=pause] { background: transparent; color: var(--a); text-decoration: underline; }

    #pcStage { position: fixed; inset: 0; z-index: 1; }
    #pcStage iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; background: transparent; }
    #pcShield { position: fixed; inset: 0; z-index: 11; display: none; background: color-mix(in srgb, var(--bg) 62%, transparent);
      -webkit-backdrop-filter: blur(3px) saturate(.7); backdrop-filter: blur(3px) saturate(.7); }
    #pcRoot.paused ~ #pcShield { display: block; }

  `;
  document.head.appendChild(chromeCss);

  const root = document.createElement('div');
  root.id = 'pcRoot';
  const renderButtons = () => {
    root.dataset.style = theme.style;
    root.innerHTML = `
    <button class="pc-btn" type="button" data-act="prev" aria-label="${PadText('prev')}">${ICON.prev}</button>
    <span class="pc-mid"><button class="pc-btn" type="button" data-act="home" aria-label="${PadText('home')}">${ICON.home}</button><button class="pc-btn" type="button" data-act="pause" aria-label="${paused ? PadText('play') : PadText('pause')}">${paused ? ICON.play : ICON.pause}</button></span>
    <button class="pc-btn" type="button" data-act="next" aria-label="${PadText('next')}">${ICON.next}</button>`;
  };
  let paused = false;
  renderButtons();
  const shield = document.createElement('div');
  shield.id = 'pcShield';
  document.body.appendChild(root);
  document.body.appendChild(shield);
  const stage = document.createElement('div');
  stage.id = 'pcStage';
  document.body.insertBefore(stage, root);

  const pauseBtn = () => root.querySelector('[data-act=pause]');
  // 行の高さ = 画面高さ/9。ボタンの大きさは行と列幅に収まる範囲で決める。
  // 横長の窓でパッドを 9列×3段に倒すページでも、このボタンは画面の上に横並びのまま動かさない（2026-11-12 Jin）
  // true = ツールバー型（上に帯、演奏はその下）。false = 帯なしでボタンを1段目のマスに重ねる型（3列そろえ）。
  // 2026-11-19 両方を Jin が見比べている途中
  const TOOLBAR = true;
  // アイランド型で、背景・エフェクトをボタンの段まで描くか。false = 演奏ページはボタンの段の下から（段は地の色）。
  // 2026-11-22 Jin「見比べる、アイランドが逆に気になるかも、エフェクトなしに戻して」で false。見比べ用に残す
  const ISLAND_EFFECT = false;
  // safe area の上の高さを env() で測る見本（起動直後は 0 のことがあるので、resize と遅れての測り直しで追従する）
  const safeProbe = document.createElement('i');
  safeProbe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:env(safe-area-inset-top);visibility:hidden;pointer-events:none';
  document.body.appendChild(safeProbe);
  // アイランド型にするか: 縦持ち、safe area の上が54pt以上（アイランドの機種）、画面の上の方に隅の穴（Duo外側のカメラ）がない。
  // ノッチの機種（safe area の上 44〜50pt: X〜14・16e など）は、ノッチが幅広くホーム・一時停止がふちにかかるので帯のまま
  // （2026-11-22 Jin、iPhone 14・16e の合成を見て「1」＝帯に戻す）。アイランドの機種は 59pt 以上。
  // 予約領域にアイランド自体が来ても、中央にある穴なら隅の穴とは扱わない
  const islandMode = () => {
    const W = window.innerWidth, H = window.innerHeight;
    if (H < W || safeProbe.offsetHeight < 54) return false;
    const cam = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pc-cam')) || 0;
    return cam === 0 || (window.__padTopHoles || []).every(([l, , r]) => Math.abs((l + r) / 2 - W / 2) < W * 0.1);
  };
  const layout = () => {
    if (TOOLBAR) {
      const island = islandMode();
      const safeTop = safeProbe.offsetHeight;
      document.body.classList.toggle('pc-notch', !island && window.innerHeight >= window.innerWidth && safeTop >= 44 && safeTop < 54);
      document.body.classList.toggle('pc-bar', !island);
      document.body.classList.toggle('pc-island', island);
      root.classList.toggle('bar', !island);
      root.classList.toggle('island', island);
      document.body.classList.toggle('pc-island-fx', island && ISLAND_EFFECT);
      root.classList.remove('cols');
      root.style.setProperty('--s', island ? '36px' : '40px');
      // アイランドの左右の空きそれぞれに、画面の端・ボタン・ボタン・アイランドの間を同じ幅で並べる（2026-11-22 Jin「スペースに均等に配置」）。
      // 間 g は「g・ボタン・g・ボタン・g・[アイランド]・g・ボタン・g・ボタン・g」で W = 6g + 4×36 + アイランドの幅。
      // アイランドの幅は 126pt（解説記事の値。Apple の公式値ではない）。iOS 27 の予約領域で届く穴は実物より広く、
      // それで割ると間が下限に張り付いたので使わない（2026-11-22 17 Pro Max・Air で確認）
      if (island) {
        root.style.setProperty('--ig', Math.max(12, (window.innerWidth - 126 - 4 * 36) / 6).toFixed(1) + 'px');
      }
      // 演奏ページは画面全体に描き、マスはアイランドの行の下から割る（pad-frame.js の padGrid.top）。割合が変わったら
      // 各ページに resize を送り、作り置きの背景・区切り線を描き直させる
      const frac = island && ISLAND_EFFECT ? safeProbe.offsetHeight / Math.max(1, window.innerHeight) : 0;
      if (frac !== window.__padTopFrac) {
        window.__padTopFrac = frac;
        document.querySelectorAll('#pcStage iframe').forEach(f => { try { f.contentWindow.dispatchEvent(new Event('resize')); } catch (e) {} });
      }
      root.style.paddingTop = '';
      return;
    }
    const rowH = window.innerHeight / 9;
    // 戻ると進むを両端、ホームと再生/停止を中央へ置く。一覧はスタート画面に一本化したので置かない。
    // 大きさは5ボタン時代と同じ式のまま（押しやすさを変えないため）
    const s = Math.round(Math.max(40, Math.min(58, window.innerWidth / 5 - 14)));
    // ボタンは1段目のマスの中に収める（下端が1段目と2段目の境目の線にかからない。2026-11-19 Jin）。
    // アイランドの下から1段目の下端の少し手前まで、の高さに入らなければ小さくする
    root.style.setProperty('--s', `min(${s}px, calc(${rowH - 8}px - env(safe-area-inset-top) - 2px))`);
    root.classList.toggle('cols', window.innerHeight >= window.innerWidth);
    // 上端はダイナミックアイランドの下へ逃がす。安全領域の高さはJSで一度だけ測らず、CSS の env() に直接任せる
    // （起動直後は WKWebView の安全領域がまだ 0 のことがあり、測った値のままだとアイランドにかぶる。env() なら後から追従する）
    root.style.paddingTop = `max(calc(${rowH / 2}px - var(--s) / 2), calc(env(safe-area-inset-top) + 2px))`;
  };
  layout();
  window.addEventListener('resize', layout);
  // safe area・カメラの穴は起動より後に届くことがあるので、届いたときと少し後にも型を決め直す
  window.__padRelayout = layout;
  [300, 1200].forEach(ms => setTimeout(layout, ms));

  const probeEl = document.createElement('i');
  probeEl.style.cssText = 'position:fixed;width:0;height:0;visibility:hidden';
  document.body.appendChild(probeEl);
  const toRgb = v => {
    if (!v) return null;
    probeEl.style.color = '';
    probeEl.style.color = v;
    const mm = getComputedStyle(probeEl).color.match(/[\d.]+/g);
    return mm && mm.length >= 3 && (mm.length < 4 || Number(mm[3]) > 0.5) ? mm.slice(0, 3).map(Number) : null;
  };
  const hslOf = ([r, g, b]) => {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1));
    const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h * 60, s, l];
  };
  let liveBody = '', liveMeta = '';
  let baseHsl = hslOf(toRgb(theme.accent) || [143, 227, 255]);
  let liveKey = '';
  const syncColor = () => {
    const bg = toRgb(liveBody) || toRgb(liveMeta) || toRgb(theme.bg);
    if (!bg) return;
    const key = bg.join(',');
    if (key === liveKey) return;
    liveKey = key;
    const [h, s, l] = hslOf(bg);
    const lum = (0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2]) / 255;
    const useOwn = s > 0.14 && l > 0.02 && l < 0.97;
    const hue = useOwn ? h : baseHsl[0], sat = useOwn ? Math.min(0.9, Math.max(0.55, s)) : Math.max(0.5, baseHsl[1]);
    const light = lum > 0.5;
    const accent = theme.style === 'sumi' ? theme.accent : `hsl(${hue.toFixed(0)} ${(sat * 100).toFixed(0)}% ${light ? 26 : 74}%)`;
    root.style.setProperty('--a', accent);
    root.style.setProperty('--bg', `rgb(${bg.join(',')})`);
  };


  /* ---- 演奏ページ（iframe）の管理 ---- */
  const frames = {}, ready = {}, sharedFrame = {};
  // 共有 AudioContext（全ページの音の時計と出口を1つにする）。ページは pad-frame.js 経由でこれを使う
  const padAudio = (() => {
    let ctx = null, out = null, suspendTimer = 0;
    const AC = window.AudioContext || window.webkitAudioContext;
    function ensureContext() {
      if (ctx && ctx.state !== 'closed') return ctx;
      ctx = new AC(); out = ctx.createGain();
      // 全ページ共通の最後の安全リミッター。各ページのリミッターは音作り用で、ビートの立ち上がりなどが上限(0dB)を
      // 超えて音割れしていた（03はビートだけで数秒おき）。ここは音色を変えず、はみ出した山だけを潰す設定にする
      const safety = ctx.createDynamicsCompressor();
      safety.threshold.value = -2; safety.knee.value = 0; safety.ratio.value = 20;
      safety.attack.value = 0.001; safety.release.value = 0.1;
      out.connect(safety); safety.connect(ctx.destination);
      return ctx;
    }
    return {
      get ctx() { return ensureContext(); },
      newBus() { const current = ensureContext(), g = current.createGain(); g.gain.value = 0; g.connect(out); return g; },
      // 裏へ行く前に自分で止める。iOS に止められるより、自分で止めた Context の方が戻りが速く、
      // 時計が止まったままになる状態（下の renew の説明）に入りにくいのを期待（2026-11-19）
      // 鳴っている途中で止めると、最後の一瞬の音が引き伸ばされて「プーン」と鳴った（2026-11-19 Jin）。
      // 全体の出口を 0.03 秒で 0 まで絞りきってから止める。戻るときは unmute で出口を戻す
      suspend() {
        if (!ctx || ctx.state !== 'running') return;
        const c = ctx, g = out.gain, t = c.currentTime;
        try { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + 0.03); } catch (e) {}
        suspendTimer = setTimeout(() => { try { if (c.state === 'running') c.suspend(); } catch (e) {} }, 60);
      },
      unmute() {
        clearTimeout(suspendTimer);
        if (!ctx || !out) return;
        const g = out.gain, t = ctx.currentTime;
        try { g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(1, t + 0.02); } catch (e) {}
      },
      resume() {
        const current = ensureContext();
        if (current.state === 'running') return Promise.resolve(true);
        try { return current.resume().then(() => current.state === 'running', () => false); }
        catch (e) { return Promise.resolve(false); }
      },
      // 背面から戻った AudioContext は、resume() すると state は running になるのに currentTime が止まったままで、
      // 二度と鳴らない（2026-10-23 iPhone 17 Pro / iOS 27.0.1 の実機で、復帰後ずっと 2.89 秒のまま止まるのを確認）。
      // state では見分けられないので、復帰時は Context ごと捨てて新しく作る。各ページは 'resume' の合図で新しい
      // Context の上に配線を作り直す（pad-frame.js）。ページの見た目やエフェクトの設定は触らない
      renew() {
        const old = ctx;
        ctx = null; out = null;
        try { if (old && old.state !== 'closed') old.close(); } catch (e) {}
        return ensureContext();
      },
    };
  })();
  window.__padAudio = padAudio;
  window.addEventListener('pointerdown', () => padAudio.resume(), true);
  padAudio.ctx;
  // ページごとの「開始の合図 → 最初の音」までの遅れを覚えて、次の拍に頭が合うよう合図を早める
  let leads = {};
  let armLead = null;
  try {
    const proto = (window.AudioScheduledSourceNode || {}).prototype;
    const origStart = proto && proto.start;
    if (origStart) proto.start = function (when) {
      if (armLead && this.context === padAudio.ctx) {
        const w = typeof when === 'number' && when > 0 ? when : this.context.currentTime;
        const lead = (w - armLead.c0) * 1000;
        if (lead >= 0 && lead < 1500) { leads[armLead.no] = Math.max(30, Math.min(600, lead)); }
        armLead = null;
      }
      return origStart.apply(this, arguments);
    };
  } catch (e) {}
  const leadOf = no => (sharedFrame[no] && leads[no]) || 100;
  let activeNo = 0, wantStart = 0;
  const wrap = n => ((n - 1 + PAGES.length) % PAGES.length) + 1;
  // 前後送り・先読みは開いているページだけを巡る（2026-10-01 Jin 指示）。開いているものがなければその場に留まる
  const nextOpen = (no, dir) => {
    let n = no;
    for (let k = 0; k < PAGES.length; k++) { n = wrap(n + dir); if (isUnlocked(n)) return n; }
    return no;
  };
  const post = (no, msg) => { const f = frames[no]; if (f && f.contentWindow) f.contentWindow.postMessage(Object.assign({ pcDown: 1 }, msg, { pcDown: msg.pcDown }), '*'); };
  const broadcast = msg => Object.keys(frames).forEach(no => post(no, msg));
  function ensureFrame(no) {
    if (frames[no]) return;
    const f = document.createElement('iframe');
    f.src = `page${no}.html`;
    f.setAttribute('allow', 'autoplay');
    f.setAttribute('aria-hidden', 'true');
    f.style.visibility = 'hidden'; f.style.pointerEvents = 'none';
    stage.appendChild(f);
    frames[no] = f;
  }
  function dropFrame(no) {
    const f = frames[no];
    if (!f) return;
    post(no, { pcDown: 'kill' });
    delete frames[no]; delete ready[no]; delete warmed[no]; delete sharedFrame[no];
    setTimeout(() => f.remove(), 150);
  }
  // 今のページの前後2つ先まで先読みして休眠させ、それ以外は片付ける
  let preloadTimer = null;
  function manageFrames() {
    const n1 = nextOpen(activeNo, 1), p1 = nextOpen(activeNo, -1), n2 = nextOpen(n1, 1), p2 = nextOpen(p1, -1);
    const keep = new Set([audibleNo, activeNo, n1, p1, n2, p2]);
    Object.keys(frames).map(Number).forEach(no => { if (!keep.has(no)) dropFrame(no); });
    clearTimeout(preloadTimer);
    preloadTimer = setTimeout(() => {
      ensureFrame(n1); ensureFrame(p1);
      setTimeout(() => { if (activeNo) { ensureFrame(n2); ensureFrame(p2); } }, 700);
    }, 120);
  }

  // 前後1つ先は音の配線まで先読みしておく（AudioContext は数に限りがあるので2つ先はDOMだけ）
  const warmed = {};
  function warmNeighbors() {
    [nextOpen(activeNo, 1), nextOpen(activeNo, -1)].forEach(no => {
      if (frames[no] && ready[no] && !warmed[no] && !sharedFrame[no]) { warmed[no] = true; post(no, { pcDown: 'warm' }); }
    });
  }

  // ページ名: 押した瞬間に中央へシュッと出て（hold）、切り替わる拍で消える（out）
  function nameHold(p, dir) {
    clearTimeout(nameHold.t);
    if (!veil.classList.contains('hold')) veilFor({ ...p, veil: 'slide' }, dir);
    veil.className = 'slide hold';
    const l = veil.querySelector('.pc-label');
    if (l) { l.innerHTML = labelHtml(p); l.style.animation = 'none'; void l.offsetWidth; l.style.animation = ''; }
  }
  // 登場アニメなしで中央に置く（スタートからの遷移用）。hidden=true なら寸法を測るためだけに見えない状態で置く
  function nameSteady(p, hidden) {
    clearTimeout(nameHold.t);
    veilFor({ ...p, veil: 'slide' }, 1);
    veil.className = 'slide steady';
    veil.style.visibility = hidden ? 'hidden' : '';
    return veil.querySelector('.pc-label');
  }
  function nameClear() { clearTimeout(nameHold.t); veil.className = ''; veil.innerHTML = ''; veil.style.visibility = ''; }
  function nameOut() {
    veil.classList.remove('hold'); veil.classList.add('out');
    clearTimeout(nameHold.t);
    nameHold.t = setTimeout(() => { veil.className = ''; veil.innerHTML = ''; }, 500);
  }

  function setPaused(on) {
    if (on === paused) return;
    paused = on;
    analytics('pause_changed', { paused });
    post(activeNo, { pcDown: 'pause', on });
    root.classList.toggle('paused', paused);
    const b = pauseBtn();
    b.innerHTML = paused ? ICON.play : ICON.pause;
    b.setAttribute('aria-label', paused ? PadText('play') : PadText('pause'));
  }

  // 画面（activeNo）と音（audibleNo）は別々に動く。矢印は画面だけ即切り替え、音は次の拍で切ってつなぐ。
  let audibleNo = 0;
  function startAudible() {
    audibleNo = activeNo;
    padAudio.resume();
    armLead = { no: activeNo, c0: padAudio.ctx.currentTime };
    setTimeout(() => { if (armLead && armLead.no === audibleNo) armLead = null; }, 1800);
    if (ready[activeNo]) post(activeNo, { pcDown: 'start' }); else wantStart = activeNo;
  }
  function activate(no, dir, deferAudio, source) {
    if (no === activeNo) return;
    if (source === 'home') analytics('performance_started', { pad_no: no, source });
    if (source === 'restore') analytics('performance_resumed', { pad_no: no, source });
    if (source !== 'home' && source !== 'restore') {
      analytics('pad_selected', { pad_no: no, source: source || (dir > 0 ? 'next' : 'previous') });
    }
    const old = activeNo;
    activeNo = no;
    current = byNo(no);
    // 離れたページは捨てる（戻ったとき頭から始まるよう、manageFrames が新しく先読みし直す）。
    // 今鳴っているページ（audibleNo）は、拍で切り替わるまで音を残す
    if (old && frames[old]) {
      frames[old].style.visibility = 'hidden'; frames[old].style.pointerEvents = 'none';
      if (old !== audibleNo || !deferAudio) { post(old, { pcDown: 'stop' }); dropFrame(old); }
    }
    if (!deferAudio && audibleNo && audibleNo !== old && frames[audibleNo]) { post(audibleNo, { pcDown: 'stop' }); dropFrame(audibleNo); }
    ensureFrame(no);
    const f = frames[no];
    f.style.visibility = 'visible'; f.style.pointerEvents = 'auto';
    f.setAttribute('aria-hidden', 'false');
    paused = false; root.classList.remove('paused');
    // テーマ（ボタンの形・色）を新しいページへ
    theme.accent = current.accent; theme.bg = current.bg; theme.style = current.style;
    ICON = iconsFor(theme.style);
    renderButtons();
    liveKey = ''; liveBody = ''; liveMeta = '';
    baseHsl = hslOf(toRgb(current.accent) || [143, 227, 255]);
    root.style.setProperty('--a', current.accent); root.style.setProperty('--bg', current.bg);
    document.documentElement.style.background = current.bg; document.body.style.background = current.bg;
    if (!deferAudio) startAudible();
    try { history.replaceState(null, '', `?p=${no}`); } catch (e) {}
    manageFrames();
  }
  // 前後送り: 押すとページ名がすぐ出て、今のテンポの「次の拍」でカットして次ページの頭を入れる。
  // 連打は行き先だけ進め、拍の位置で1回だけ切り替える。
  let beatAt = 0;
  let awaitingBeat = false, beatTimer = null, commitTimer = null;
  function commit() {
    clearTimeout(beatTimer); clearTimeout(commitTimer);
    awaitingBeat = false; commitTimer = null;
    const oldNo = audibleNo;
    startAudible();
    if (oldNo && oldNo !== activeNo && frames[oldNo]) {
      // 共有時計のとき: 前のページを拍の時刻から短く下げて、そのあと片付ける（空白も途切れもなく音楽としてつなぐ）
      const at = sharedFrame[oldNo] && beatAt ? beatAt : 0;
      if (at) post(oldNo, { pcDown: 'fadeAt', at, ms: 140 });
      const wait = at ? Math.max(0, (at - padAudio.ctx.currentTime) * 1000) + 350 : 0;
      setTimeout(() => {
        if (oldNo === activeNo || oldNo === audibleNo || !frames[oldNo]) return;
        post(oldNo, { pcDown: 'stop' }); dropFrame(oldNo);
      }, wait);
    }
    manageFrames();
    clearTimeout(commit.nt); commit.nt = setTimeout(nameOut, 420);
  }
  function step(dir) {
    if (!activeNo) return;   // スタート画面が出ている間・戻る遷移中は動かさない
    const target = nextOpen(activeNo, dir > 0 ? 1 : -1);
    if (target === activeNo) return;
    activate(target, dir, true, dir > 0 ? 'next' : 'previous');
    nameHold(byNo(target), dir);
    clearTimeout(commit.nt);
    if (awaitingBeat || commitTimer) return;
    awaitingBeat = true;
    post(audibleNo, { pcDown: 'beat' });
    beatTimer = setTimeout(commit, 350);   // 拍の位置が分からないページはすぐ切り替える
  }

  window.addEventListener('message', e => {
    const d = e.data;
    if (!d || !d.pcUp) return;
    if (d.kind === 'ready') {
      ready[d.no] = true; sharedFrame[d.no] = !!d.shared;
      sendFx(d.no);   // ページの色と、押したときの反応の強さ（PAGE_FX）
      if (d.no === activeNo && wantStart === d.no) { wantStart = 0; post(d.no, { pcDown: 'start' }); }
      warmNeighbors();
    } else if (d.kind === 'beat') {
      if (!awaitingBeat) return;
      clearTimeout(beatTimer); awaitingBeat = false;
      beatAt = d.in < 0 ? 0 : padAudio.ctx.currentTime + d.in / 1000;
      commitTimer = setTimeout(commit, d.in < 0 ? 0 : Math.max(0, d.in - leadOf(activeNo)));
    } else if (d.kind === 'bg' && d.no === activeNo) {
      liveBody = d.body; liveMeta = d.meta; syncColor();
    }
  });

  /* ---- 音のライフサイクル（2026-11-19 作り直し。Jin「その場しのぎになってない？」） ----
     以前は裏から戻るたびに共有 Context を無条件に作り直し、合図9種類以上・待ち時間6通りの再試行を重ねていた。
     作り直しは iOS が音を許す前だと止まったままになり、アプリを落とすまで音が戻らなかった（2026-11-19 Jin 実機）。
     いまの決まり:
       裏へ行く   : ネイティブが __padHush を呼ぶ（各ページの出口の音量を0にし、共有 Context を自分で止める）
       表へ戻る   : ネイティブ（戻る直前 willEnterForeground・復帰・割り込み終了・出力先の変更）と、
                    表示の切り替え・ページ内のタッチが __padUnhush / __resumeAudio を呼ぶ。最速で鳴らす（2026-11-19 Jin）
                    1. 共有 Context を resume する（画面がまだ表に出ていなくても、再開だけは先に頼む）
                    2. 時計（currentTime）が 0.08 秒で進むか測る。進めば各ページへ 'resume'（出口を戻すだけ）で終わり
                    3. 止まっていれば Context を作り直し（renew）、各ページへ 'resume'。ページは Context が替わったのを見て
                       配線を作り直す（pad-frame.js の rebuildAudio）。0.3 秒後に 1 からもう一度
                    4. 表に出ている間、最大20回（約10秒）まで繰り返す。押すのを待たず、BGM は戻った直後から鳴らす
       音声サービスの作り直し（mediaServicesWereReset）: ネイティブが __padAudioRenew を呼ぶ（必ず作り直す）
     作り直しが要るのは、iOS が止めた Context が state は running のまま時計だけ止まることがあるため（padAudio.renew の説明） */
  window.__padHush = () => { broadcast({ pcDown: 'hush' }); padAudio.suspend(); };
  window.__padUnhush = () => { padAudio.unmute(); padAudio.resume(); broadcast({ pcDown: 'unhush' }); };
  let audioRun = 0, audioBusy = false;
  const resumeWithin = (ms) => new Promise(done => {
    // iOS が resume() の約束を返さないまま止まることがあるので、待つのは ms まで
    const timer = setTimeout(() => done(false), ms);
    padAudio.resume().then(ok => { clearTimeout(timer); done(ok); }, () => { clearTimeout(timer); done(false); });
  });
  window.__resumeAudio = () => {
    // まだ表に出ていないときは再開だけ先に頼み、確認と作り直しは表に出たとき（下の visibilitychange）に行う
    // 全体の出口（裏へ行くとき 0 に絞った）は、どの合図から戻っても必ず戻す
    padAudio.unmute();
    if (window.__ytPaused && window.__ytPaused()) return;
    const run = ++audioRun;
    audioBusy = true;
    let tries = 0;
    const attempt = () => {
      if (run !== audioRun) return;
      if (window.__ytPaused && window.__ytPaused()) { audioBusy = false; return; }
      const c = padAudio.ctx;
      resumeWithin(150).then(() => {
        if (run !== audioRun) return;
        const t0 = c.currentTime;
        setTimeout(() => {
          if (run !== audioRun) return;
          if (padAudio.ctx === c && c.state === 'running' && c.currentTime !== t0) {
            audioBusy = false;
            broadcast({ pcDown: 'resume' });
            return;
          }
          if (++tries > 20) { audioBusy = false; return; }
          padAudio.renew();
          broadcast({ pcDown: 'resume' });
          setTimeout(attempt, 300);
        }, 80);
      });
    };
    attempt();
  };
  // ページ内のタッチ（pad-frame.js）や出力先の変更から呼ぶ確認。復旧の途中なら重ねない
  window.__padAudioCheck = () => { if (!audioBusy) window.__resumeAudio(); };
  window.__padAudioRenew = () => { padAudio.renew(); window.__resumeAudio(); };
  // ネイティブの「復帰」の合図は、WKWebView の画面がまだ表に出ていないうちに届くことがある。表に出た時点でもう一度
  window.__padFadeOut = ms => broadcast({ pcDown: 'fade', ms });

  // スタートへ戻りきったあと: 前後送りの途中状態を捨て、全ページを片付けて無音・未選択に戻す
  function leave() {
    analytics('performance_ended', { reason: 'home' });
    clearTimeout(beatTimer); clearTimeout(commitTimer); clearTimeout(commit.nt);
    awaitingBeat = false; commitTimer = null;
    Object.keys(frames).map(Number).forEach(no => { post(no, { pcDown: 'stop' }); dropFrame(no); });
    clearTimeout(preloadTimer);
    activeNo = 0; audibleNo = 0; wantStart = 0; current = null;
    paused = false; root.classList.remove('paused');
    nameClear();
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
  }
  window.PadChrome.shell = {
    get activeNo() { return activeNo; },
    enter: no => activate(no, 0, false, 'home'),
    leave,
    preload: ensureFrame,
    fadeOut: ms => window.__padFadeOut(ms),
    hud: on => root.classList.toggle('gone', !on),
    unpause: () => setPaused(false),
    nameSteady, nameOut, nameClear,
    onHome: null,   // pad-start.js が入れる
  };

  /* ---- ボタン動作 ---- */
  let longTimer = null, longFired = false;
  root.addEventListener('click', e => {
    const b = e.target.closest('.pc-btn');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'home') { if (activeNo && window.PadChrome.shell.onHome) window.PadChrome.shell.onHome(); }
    else if (act === 'prev' || act === 'next') step(act === 'next' ? 1 : -1);
    else if (act === 'pause') { if (longFired) { longFired = false; return; } setPaused(!paused); }
  });
  // 一時停止の長押し = 場を消す（隠し機能）
  root.addEventListener('pointerdown', e => {
    if (!e.target.closest('[data-act=pause]')) return;
    longFired = false;
    longTimer = setTimeout(() => { longFired = true; post(activeNo, { pcDown: 'clear' }); }, 650);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => root.addEventListener(ev, () => clearTimeout(longTimer)));
  shield.addEventListener('pointerdown', e => { e.preventDefault(); setPaused(false); });

  /* ---- 押したときの反応の強さ（ページごと） ----
     2026-11-17〜18 Jin が開発ビルドの調節バーで決めた値（端末に残っていた値をそのまま書き写し、バーは外した）。
     fx = 押したマスの色の濃さ、vol = 押した音の音量、bgm = 伴奏の音量。どれも 1 = 元のまま。書いていないものは 1 */
  const PAGE_FX = {
    1: { fx: 2 }, 2: { fx: 4, vol: 1.1 }, 3: { fx: 3, vol: 2.7, bgm: 0.85 }, 4: { fx: 2.5, vol: 1.55 },
    5: { fx: 2, vol: 0.9 }, 7: { fx: 2.1, vol: 1.25 }, 8: { fx: 1.1, bgm: 1.05 }, 11: { fx: 1.4 }, 12: { fx: 1.1 },
    13: { fx: 1.8, vol: 1.05 }, 17: { vol: 1.3 }, 19: { fx: 3.8 }, 21: { fx: 1.3 },
  };
  function sendFx(no) {
    const p = no && byNo(no);
    if (!p) return;
    const k = PAGE_FX[no] || {};
    post(no, { pcDown: 'fx', v: k.fx || 1, vol: k.vol ?? 1, bgm: k.bgm ?? 1, accent: p.accent });
  }

  if (currentNo) activate(currentNo, 0, false, 'restore');
})();
