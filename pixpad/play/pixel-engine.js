/* ============================================================================
   pixel-engine.js — page15〜19（ドット系）共通のドット描画エンジン

   16ビット機のスプライトアニメーションふうに描くための土台。
   ・画面を「1ドット = S pt」の低解像度グリッドに落とす。S は短辺がおよそ130ドットになる整数。
   ・描画はすべてパレット番号のバッファ（Uint8Array）へ整数座標で書く。
     グラデーション・アンチエイリアス・shadowBlur は使わない。
   ・最後に Uint32 の ImageData へ色を引き、整数倍で拡大転送する。
   ・色はパレット番号で持つので、パレットを差し替えるだけで情景の色が一瞬で変わる（右下パッド）。
   ・毎フレームの割り当てはゼロ。粒子は型付き配列のプールを再利用する。

   使い方（pixel-page.js が呼ぶ。各ページの情景は下の描画関数だけを使う）:
     PixelKit.resize(cssW, cssH)       画面サイズ変更。バッファが作り直されたら true
     PixelKit.setPalette(hexArray)     パレット差し替え
     PixelKit.frameStart()             out ← bg をコピーし、スプライト層と光マップを空にする
     PixelKit.bgPut / bgRect           背景層（静的。変わるときだけ描き直す）
     PixelKit.sp / spRect / spLine / spEllipse   スプライト層（輪郭線とリムライトが付く）
     PixelKit.fx / fxRect / fxLine     効果層（輪郭なし、最前面）
     PixelKit.light(x, y, r, col)      点光源。範囲内のスプライトの光源側の縁が col で光る
     PixelKit.compose(outlineCol)      輪郭線とリムライトを付けて out へ合成
     PixelKit.emit(...) / stepParticles() / drawParticles(ramps)   粒子
     PixelKit.blit(ctx, dpr)           拡大転送
   ============================================================================ */
window.PixelKit = (() => {
  let S = 3, LW = 0, LH = 0, N = 0;
  const off = document.createElement('canvas');
  const octx = off.getContext('2d');
  let img = null, pix = null, bg = null, spr = null, out = null;
  const pal32 = new Uint32Array(256);

  // 点光源（同時に8個まで）。リムライトは最も近い光源の方向から当たる
  const L_MAX = 8;
  const lX = new Float32Array(L_MAX), lY = new Float32Array(L_MAX), lR = new Float32Array(L_MAX);
  const lC = new Uint8Array(L_MAX);
  let lN = 0;

  const api = {
    get S() { return S; }, get LW() { return LW; }, get LH() { return LH; }, get N() { return N; },
    get bg() { return bg; }, get out() { return out; }, get spr() { return spr; },
  };

  function resize(cssW, cssH) {
    // 切り捨て: 四捨五入だと Duo の外側（短辺466pt）が 4 になり、iPhone（402pt で 3）よりドットとキャラが3割大きくなる
    const s = Math.max(2, Math.floor(Math.min(cssW, cssH) / 130));
    const lw = Math.ceil(cssW / s), lh = Math.ceil(cssH / s);
    if (s === S && lw === LW && lh === LH && img) return false;
    S = s; LW = lw; LH = lh; N = lw * lh;
    off.width = lw; off.height = lh;
    img = octx.createImageData(lw, lh);
    pix = new Uint32Array(img.data.buffer);
    bg = new Uint8Array(N); spr = new Uint8Array(N); out = new Uint8Array(N);
    return true;
  }

  function setPalette(hex) {
    for (let i = 0; i < hex.length; i++) {
      const v = parseInt(hex[i].slice(1), 16);
      pal32[i] = (0xff << 24) | ((v & 0xff) << 16) | (v & 0xff00) | ((v >> 16) & 0xff);
    }
  }

  function frameStart() { out.set(bg); spr.fill(0); lN = 0; }

  // ---- 背景層 ----
  function bgPut(x, y, c) { if (x >= 0 && x < LW && y >= 0 && y < LH) bg[y * LW + x] = c; }
  function bgRect(x, y, w, h, c) {
    const x0 = Math.max(0, x), y0 = Math.max(0, y), x1 = Math.min(LW, x + w), y1 = Math.min(LH, y + h);
    for (let yy = y0; yy < y1; yy++) bg.fill(c, yy * LW + x0, yy * LW + x1);
  }

  // ---- スプライト層（整数座標のみ。小数は四捨五入） ----
  function sp(x, y, c) {
    x = Math.round(x); y = Math.round(y);
    if (x >= 0 && x < LW && y >= 0 && y < LH) spr[y * LW + x] = c;
  }
  function spRect(x, y, w, h, c) {
    x = Math.round(x); y = Math.round(y);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) sp(x + i, y + j, c);
  }
  function spLine(x0, y0, x1, y1, c) { line(x0, y0, x1, y1, c, sp); }
  // 楕円の塗り。行ごとに半幅を整数へ丸めて塗るので、ドット絵らしい段が出る
  function spEllipse(cx, cy, rx, ry, c) {
    cx = Math.round(cx); cy = Math.round(cy);
    for (let dy = -ry; dy <= ry; dy++) {
      const t = dy / (ry + 0.5);
      const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - t * t)));
      for (let dx = -hw; dx <= hw; dx++) sp(cx + dx, cy + dy, c);
    }
  }

  // ---- 効果層（最前面、輪郭なし） ----
  function fx(x, y, c) {
    x = Math.round(x); y = Math.round(y);
    if (x >= 0 && x < LW && y >= 0 && y < LH) out[y * LW + x] = c;
  }
  function fxRect(x, y, w, h, c) {
    x = Math.round(x); y = Math.round(y);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) fx(x + i, y + j, c);
  }
  function fxLine(x0, y0, x1, y1, c) { line(x0, y0, x1, y1, c, fx); }

  function line(x0, y0, x1, y1, c, put) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      put(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  function light(x, y, r, col) {
    if (lN >= L_MAX) return;
    lX[lN] = x; lY[lN] = y; lR[lN] = r; lC[lN] = col; lN++;
  }

  // 輪郭線（スプライトに接する空きドット）と、光源側の縁の1ドットのリムライトを付けて合成する。
  // 光源側が空いていても反対側も空いている1ドット幅の部位は、全体が光って形が崩れるので照らさない。
  function compose(outline, noRim) {
    for (let y = 0; y < LH; y++) {
      for (let x = 0; x < LW; x++) {
        const i = y * LW + x, v = spr[i];
        const l = x > 0 ? spr[i - 1] : 0, r = x < LW - 1 ? spr[i + 1] : 0;
        const u = y > 0 ? spr[i - LW] : 0, d = y < LH - 1 ? spr[i + LW] : 0;
        if (v === 0) { if (l | r | u | d) out[i] = outline; continue; }
        let c = v;
        if (lN && v !== outline && !(noRim && noRim[v])) {
          let best = -1, bd = 1e9;
          for (let k = 0; k < lN; k++) {
            const dx = lX[k] - x, dy = lY[k] - y, d2 = dx * dx + dy * dy;
            if (d2 < lR[k] * lR[k] && d2 < bd) { bd = d2; best = k; }
          }
          if (best >= 0) {
            const dx = lX[best] - x, dy = lY[best] - y;
            const nx = dx > 0.5 ? r : dx < -0.5 ? l : 1, ny = dy > 0.5 ? d : dy < -0.5 ? u : 1;
            const bx = dx > 0.5 ? l : dx < -0.5 ? r : 1, by = dy > 0.5 ? u : dy < -0.5 ? d : 1;
            if ((nx === 0 && bx !== 0) || (ny === 0 && by !== 0)) c = lC[best];
          }
        }
        out[i] = c;
      }
    }
  }

  function blit(ctx, dpr) {
    for (let i = 0; i < N; i++) pix[i] = pal32[out[i]];
    octx.putImageData(img, 0, 0);
    const k = Math.max(1, Math.round(S * dpr));   // 実画素でも整数倍にする
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, LW, LH, 0, 0, LW * k, LH * k);
    ctx.imageSmoothingEnabled = true;
  }

  // ---- 粒子プール ----
  // ramp は各ページの RAMPS 表（1系統 5段: 0=芯 … 4=消える直前）の系統番号
  const PMAX = 1024;
  const pX = new Float32Array(PMAX), pY = new Float32Array(PMAX);
  const pVX = new Float32Array(PMAX), pVY = new Float32Array(PMAX);
  const pLife = new Float32Array(PMAX), pMax = new Float32Array(PMAX);
  const pGrav = new Float32Array(PMAX), pDrag = new Float32Array(PMAX);
  const pRamp = new Uint8Array(PMAX), pOn = new Uint8Array(PMAX), pFloor = new Int16Array(PMAX);
  let pCur = 0;
  function emit(x, y, vx, vy, life, ramp, grav, drag, floorY) {
    for (let k = 0; k < PMAX; k++) {
      const i = (pCur + k) & (PMAX - 1);
      if (pOn[i]) continue;
      pCur = (i + 1) & (PMAX - 1);
      pOn[i] = 1; pX[i] = x; pY[i] = y; pVX[i] = vx; pVY[i] = vy;
      pLife[i] = pMax[i] = life; pRamp[i] = ramp;
      pGrav[i] = grav || 0; pDrag[i] = drag == null ? 0.96 : drag; pFloor[i] = floorY == null ? 32767 : floorY;
      return;
    }
  }
  function stepParticles() {
    for (let i = 0; i < PMAX; i++) {
      if (!pOn[i]) continue;
      pX[i] += pVX[i]; pY[i] += pVY[i];
      pVX[i] *= pDrag[i]; pVY[i] = pVY[i] * pDrag[i] + pGrav[i];
      if (pY[i] > pFloor[i]) { pY[i] = pFloor[i]; pVY[i] *= -0.4; }
      if (--pLife[i] <= 0) pOn[i] = 0;
    }
  }
  function drawParticles(ramps) {
    for (let i = 0; i < PMAX; i++) {
      if (!pOn[i]) continue;
      const k = Math.min(4, ((1 - pLife[i] / pMax[i]) * 5) | 0);
      fx(pX[i], pY[i], ramps[pRamp[i] * 5 + k]);
    }
  }
  function clearParticles() { pOn.fill(0); }

  // ---- 固定 60Hz ----
  let acc = 0, last = -1;
  function run(nowSec, step) {
    if (last < 0) last = nowSec;
    acc += Math.min(0.25, Math.max(0, nowSec - last));
    last = nowSec;
    while (acc >= 1 / 60) { step(); acc -= 1 / 60; }
  }

  let seed = 0x2545f491;
  function rnd() {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  }

  const RING_N = 32;
  const COS = new Float32Array(RING_N), SIN = new Float32Array(RING_N);
  for (let k = 0; k < RING_N; k++) { COS[k] = Math.cos(k / RING_N * Math.PI * 2); SIN[k] = Math.sin(k / RING_N * Math.PI * 2); }
  function fxRing(cx, cy, r, c, stride, squash) {
    for (let k = 0; k < RING_N; k += stride || 1) fx(cx + COS[k] * r, cy + SIN[k] * r * (squash || 1), c);
  }

  // 基本パレットから色違いを作る（右下パッドの色送り用）。番号の役割はそのまま、色だけ変わる。
  //   night … 青い月明かり  gb … 携帯ゲーム機ふうの緑4階調  sepia … 古い写真  mono … 灰5階調
  const GB = ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'];
  function derivePalette(hex, kind) {
    const outHex = [];
    for (let i = 0; i < hex.length; i++) {
      const v = parseInt(hex[i].slice(1), 16);
      let r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255;
      const y = 0.3 * r + 0.59 * g + 0.11 * b;
      if (kind === 'gb') { outHex.push(GB[Math.min(3, (y / 64) | 0)]); continue; }
      if (kind === 'mono') { const q = Math.min(4, (y / 52) | 0) * 60 + 12; r = g = b = q; }
      else if (kind === 'sepia') { r = y * 1.07 + 20; g = y * 0.87 + 8; b = y * 0.62; }
      else if (kind === 'night') { r = r * 0.45 + y * 0.1; g = g * 0.55 + y * 0.12; b = b * 0.7 + y * 0.35 + 18; }
      const h = n => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
      outHex.push('#' + h(r) + h(g) + h(b));
    }
    return outHex;
  }

  Object.assign(api, { derivePalette,
    resize, setPalette, frameStart, bgPut, bgRect, sp, spRect, spLine, spEllipse,
    fx, fxRect, fxLine, fxRing, light, compose, blit,
    emit, stepParticles, drawParticles, clearParticles, run, rnd, RING_N, COS, SIN,
  });
  return api;
})();
