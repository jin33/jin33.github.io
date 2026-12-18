/* iPhone Duo の画面の形（前面カメラの穴・画面の角丸）から、隅のボタンを離す。殻（index.html）でだけ読む。
   Pix Piano（canvas-input.js）と同じ考え方（2026-11-15 Jin「カメラ穴が右上に存在するので、ツールボタンはそこを気をつける」
   「内側で開いた時の、右上と左上ツールボタンが、角丸とかぶっている」）。
   ・カメラの穴: ネイティブ（WaveGridWKWebView）が予約領域 .occlusion をページの座標で [[左, 上, 右, 下], …] と渡す（__setCamera）。
     穴は safe area に入らないことがあり、外側の縦持ちでは右上の「次へ」に重なる。ボタンが穴（＋8px）にかかるときだけ、穴の外まで内側へずらす。
   ・角丸: ネイティブが containerConcentric で実際の画面の角の半径を取り、[左上, 右上, 左下, 右下] で渡す（__setCorners）。
     ボタンの外側の角の点が、角丸の内側（半径から4px内）に入るところまで内側へずらす。
   左半分のボタンは右へ（margin-left）、右半分のボタンは左へ（margin-right）。位置は押した動き（transform）を含めずに測る。
   穴・角丸の情報がない（ブラウザ・普通の iPhone で角丸の値が来る前）ときは何もしない。 */
(function () {
  // 上段の両端のボタン（中央のホーム・再生は space-between で間に残る）と、スタート画面の歯車・カードの×
  const PAD_CORNER_BUTTONS = '#pcRoot .pc-btn[data-act=prev], #pcRoot .pc-btn[data-act=next], .st-gear, .lc-close, .am-close, #dbgBar';
  const HOLE_MARGIN = 8;
  const CORNER_MARGIN = 4;
  let holes = [];
  let corners = [0, 0, 0, 0];
  let queued = false;
  let shifted = false;

  /** 角丸（半径 R）の内側に、角の辺から高さ y の点を入れるのに要る、横の辺からの距離 */
  function cornerInset(R, y) {
    if (R <= 0) return 0;
    const inner = R - CORNER_MARGIN;
    const dy = R - y;
    if (dy <= 0) return 0;
    if (dy >= inner) return R;   // 角の弧より外にはみ出す高さ。弧の外まで横へ逃がす
    return R - Math.sqrt(inner * inner - dy * dy);
  }

  function layoutRect(el) {
    let x = 0, y = 0;
    for (let n = el; n; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
    return { l: x, t: y, r: x + el.offsetWidth, b: y + el.offsetHeight };
  }

  function apply() {
    queued = false;
    if (!holes.length && !corners.some(c => c > 0) && !shifted) return;
    const els = Array.from(document.querySelectorAll(PAD_CORNER_BUTTONS));
    els.forEach(el => { el.style.marginLeft = ''; el.style.marginRight = ''; });
    shifted = false;
    const W = window.innerWidth, H = window.innerHeight, mid = W / 2;
    const [tl, tr, bl, br] = corners;
    els.map(el => {
      const r = layoutRect(el);
      if (!r.r && !r.b) return null;   // 表示されていない
      const onLeft = (r.l + r.r) / 2 < mid;
      let shift = onLeft
        ? Math.max(0, cornerInset(tl, r.t) - r.l, cornerInset(bl, H - r.b) - r.l)
        : Math.max(0, cornerInset(tr, r.t) - (W - r.r), cornerInset(br, H - r.b) - (W - r.r));
      // アイランド型（#pcRoot.island）のボタンは、真ん中のアイランドの左右に置く作り。
      // iOS 27 ではアイランドも穴として届き、右のボタンが窓の幅の2割ぶん内側へずれてアイランドに寄った（2026-11-22 17 Pro Max・Air で確認）
      const besideIsland = el.closest('#pcRoot.island') !== null;
      for (const [hl, ht, hr, hb] of holes) {
        // 穴が今のページの外にはみ出す＝ページの大きさがまだ開閉前のまま。測らずに次の resize・送り直しを待つ
        if (hl < 0 || ht < 0 || hr > W + 1 || hb > H + 1) continue;
        if (besideIsland && Math.abs((hl + hr) / 2 - mid) < W * 0.1) continue;
        const l = hl - HOLE_MARGIN, t = ht - HOLE_MARGIN, rr = hr + HOLE_MARGIN, b = hb + HOLE_MARGIN;
        if (r.l >= rr || r.r <= l || r.t >= b || r.b <= t) continue;
        if (onLeft && (hl + hr) / 2 < mid) shift = Math.max(shift, rr - r.l);
        if (!onLeft && (hl + hr) / 2 >= mid) shift = Math.max(shift, r.r - l);
      }
      // 測り違いでボタンが押し縮められないよう、ずらすのは窓の幅の2割まで（穴・角丸を避けるには十分）
      shift = Math.min(shift, W * 0.2);
      return shift > 0 ? { el, onLeft, shift } : null;
    }).forEach(s => {
      if (!s) return;
      shifted = true;
      const side = s.onLeft ? 'marginLeft' : 'marginRight';
      const base = parseFloat(getComputedStyle(s.el)[side]) || 0;
      s.el.style[side] = (base + Math.ceil(s.shift)) + 'px';
    });
  }

  function queue() {
    if (queued) return;
    queued = true;
    setTimeout(apply, 0);   // 同じ処理の中の変更をまとめる。requestAnimationFrame は画面が隠れていると止まるので使わない
  }

  window.__setCamera = function (rects) {
    // 大きい予約域の中にレンズの穴が入れ子で返る。中に別の枠を含む外側の枠は除き、穴そのものだけを避ける
    const list = (rects || []).filter(a => a.length === 4);
    holes = list.filter(a => !list.some(b => b !== a && b[0] >= a[0] && b[1] >= a[1] && b[2] <= a[2] && b[3] <= a[3]));
    // 画面の上の方にある穴の下端を CSS に渡す（--pc-cam）。ツールバー型ではバーをこの下まで広げ、
    // バーの下の境目の線が穴で途切れないようにする（2026-11-19 Jin、Duo外側）
    const top = holes.filter(a => a[1] < window.innerHeight * 0.25).reduce((m, a) => Math.max(m, a[3]), 0);
    document.documentElement.style.setProperty('--pc-cam', top + 'px');
    // 上の方の穴を殻に渡す。中央の穴（アイランド）か隅の穴（Duo外側）かで、ボタンの置き方を決める（pad-chrome.js の islandMode）
    window.__padTopHoles = holes.filter(a => a[1] < window.innerHeight * 0.25);
    if (window.__padRelayout) window.__padRelayout();
    queue();
  };
  window.__setCorners = function (radii) {
    // 画面の角丸より大きい値（開閉の途中の値）は使わない。ボタンが押し縮められた（2026-11-15 Jin 実機）
    corners = Array.isArray(radii) && radii.length === 4 ? radii.map(v => Math.min(64, Math.max(0, +v || 0))) : [0, 0, 0, 0];
    queue();
  };
  window.addEventListener('resize', queue);
  // 上段のボタンは見た目の型が変わると作り直される（pad-chrome.js の renderButtons）。カードを開いたときも測り直す
  new MutationObserver(queue).observe(document.documentElement,
    { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden'] });
})();
