/*
  Pix Pad のスタート画面（index.html の #start）と、スタート⇄演奏の遷移。Pix Piano の effect-picker.js と同じ仕組み。
  - タイルが「演奏画面への窓」になる。行き（launchFromTile）は押したタイルが画面いっぱいまで広がり、
    帰り（returnToStart）はその逆で、演奏画面がいまのパッドのタイルまで縮んで並びに収まる。
  - どちらも runTilePortal の同じ仕組みで、開き具合 o（0=タイルの大きさ, 1=画面全体）だけを逆向きに動かす。
    - #start に角丸の穴を開け（clip-path の evenodd）、穴の大きさ=o。穴の向こうは本物の演奏ページ（iframe）
    - 穴には同じ外形の枠(.st-portal)を重ね、o が小さいほどタイルの地と点が濃くなる（=タイルそのものに見える）
    - タイルの番号・名前と、中央のページ名表示（pad-chrome.js の幕の .pc-label）の間を、文字がそのまま飛ぶ
  演奏の中身（iframe・音・1段目）は pad-chrome.js が持ち、ここは PadChrome.shell 経由で操作するだけ。
*/
(() => {
  const PC = window.PadChrome, shell = PC.shell;
  const startEl = document.getElementById('start');
  const mainEl = startEl.querySelector('main');
  const grid = startEl.querySelector('.grid');
  grid.setAttribute('aria-label', PadText('padList'));
  const logo = startEl.querySelector('.logo');
  for (let i = 0; i < 9; i++) { const b = document.createElement('b'); b.style.setProperty('--i', i); logo.appendChild(b); }

  const tiles = {};
  const LOCK_SVG = '<svg class="pc-lock" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  PC.pages.forEach(p => {
    const b = PC.tileEl(p);
    b.insertAdjacentHTML('beforeend', LOCK_SVG);
    if (!PC.isUnlocked(p.no)) b.classList.add('locked');   // 作った時点で鍵を付ける（refreshLocks までの間にグレーだけ見えないように）
    b.addEventListener('click', () => (PC.isUnlocked(p.no) ? launchFromTile(b, p) : openLockCard(b, p)));
    grid.appendChild(b);
    tiles[p.no] = b;
  });

  /* ---- 鍵: タイルの鍵表示と、解放カード ----
     その日の無料の番号（pad-chrome.js の isFreeToday）以外に鍵が付く。1回の広告で24時間すべて開く。
     開いている間は見出しの下に残り時間を、開いていない間は今日の無料の番号を出す */
  const subEl = startEl.querySelector('.sub');
  // 広告を見たあとは、ネイティブが ?unlocked=1 付きでページを読み直してくる（音を作り直すため）。期限が届いたら演出を出す
  const arrival = new URLSearchParams(location.search);
  let celebratePending = arrival.has('unlocked');
  const adClosedEarly = arrival.has('adclosed');
  if (celebratePending || adClosedEarly) { try { history.replaceState(null, '', location.pathname); } catch (e) {} }
  function refreshLocks() {
    if (celebratePending) {                    // 演出の前に一斉に開けない。読み直し直後は鍵が付いていないので、今日の無料以外に鍵を付けて開く瞬間を見せる
      PC.pages.forEach(p => { if (!PC.isFreeToday(p.no)) tiles[p.no].classList.add('locked'); });
      return;
    }
    PC.pages.forEach(p => {
      const locked = !PC.isUnlocked(p.no);
      tiles[p.no].classList.toggle('locked', locked);
      tiles[p.no].setAttribute('aria-label', locked ? p.name + PadText('locked') : p.name);
    });
    const left = PC.unlockUntil - Date.now();
    const freeNos = PC.pages.filter(p => PC.isFreeToday(p.no)).map(p => p.no).join(' ');
    subEl.textContent = '';
  }
  PC.onUnlock(() => {
    if (!celebratePending) { refreshLocks(); return; }
    if (PC.unlockUntil <= Date.now()) return;
    celebratePending = false;
    celebrateUnlock();
  });
  setInterval(refreshLocks, 60000);          // 期限切れと日付の変わり目（無料の番号の入れ替え）をスタート画面へ反映する
  refreshLocks();
  if (celebratePending && PC.unlockUntil > Date.now()) { celebratePending = false; setTimeout(celebrateUnlock, 0); }   // 期限の通知が先に届いていた場合

  const lockCard = document.createElement('div');
  lockCard.id = 'lockCard';
  lockCard.setAttribute('aria-hidden', 'true');
  lockCard.innerHTML = `<section class="lc-box" role="dialog" aria-modal="true" aria-label="${PadText('unlockDialog')}">
    <button class="lc-close" type="button" aria-label="${PadText('close')}">×</button>
    <div class="lc-icon">${LOCK_SVG}</div>
    <h2>${PadText('unlockTitle')}</h2>
    <p>${PadText('unlockBodyHtml')}</p>
    <button class="lc-go" type="button">${PadText('watchAd')}</button>
    <p class="lc-note" aria-live="polite"></p></section>`;
  document.body.appendChild(lockCard);
  // ---- 歯車メニュー（2026-10-30 Jin）: 「free today」の行の右端の歯車から開く。ご意見・レビュー・プライバシー・ほかのアプリの4つ ----
  // 4つともネイティブ側の画面（AppFeedback / App Store / AppPrivacySettingsViewController / AppPromotionListViewController）がこのメニューの上に出る。
  // メニューは閉じずに残すので、その画面を閉じる・アプリへ戻ると、このメニューが見える。
  const startGear = document.getElementById('startGear');
  const aboutMenu = document.createElement('div');
  aboutMenu.id = 'aboutMenu';
  aboutMenu.setAttribute('aria-hidden', 'true');
  aboutMenu.innerHTML = `<section class="am-box" role="dialog" aria-modal="true" aria-labelledby="aboutMenuTitle">
    <div class="am-head"><button class="am-close" type="button" aria-label="${PadText('close')}">×</button><span class="am-title" id="aboutMenuTitle">menu</span></div>
    <div class="am-list">
      <button class="am-row" type="button" data-action="feedback">${PadText('menuFeedback')}</button>
      <button class="am-row" type="button" data-action="review">${PadText('menuReview')}</button>
      <button class="am-row" type="button" data-action="privacy">${PadText('menuPrivacy')}</button>
      <button class="am-row" type="button" data-action="apps">${PadText('menuApps')}</button>
    </div></section>`;
  document.body.appendChild(aboutMenu);
  startGear.setAttribute('aria-label', PadText('menuShow'));
  // iPhone Duo の机の形（内側を縦に持ち、折り目が横）では、メニューを下半分の中央に出す（2026-11-15 Jin「中開きにした時の設定ビューは
  // 適切に下画面に行くように」）。ネイティブ（WaveGridWKWebView.deskFoldJSON）が折り目の [上, 下] をページの座標で渡し、平らなら null。
  // 画面全体（WebView）の大きさは変えず、メニューの上の余白だけを折り目の下まで広げる。暗くする幕は画面全体のまま
  window.__setFold = function (fold) {
    const bottom = Array.isArray(fold) && fold.length === 2 ? +fold[1] || 0 : 0;
    aboutMenu.style.paddingTop = bottom > 0 ? Math.ceil(bottom + 16) + 'px' : '';
  };
  function openAboutMenu() {
    aboutMenu.classList.add('open'); aboutMenu.setAttribute('aria-hidden', 'false'); startGear.setAttribute('aria-expanded', 'true');
    aboutMenu.querySelector('.am-close').focus();
  }
  function closeAboutMenu() {
    aboutMenu.classList.remove('open'); aboutMenu.setAttribute('aria-hidden', 'true'); startGear.setAttribute('aria-expanded', 'false');
    startGear.focus();
  }
  startGear.addEventListener('click', openAboutMenu);
  aboutMenu.querySelector('.am-close').addEventListener('click', closeAboutMenu);
  aboutMenu.addEventListener('click', e => { if (e.target === aboutMenu) closeAboutMenu(); });
  aboutMenu.querySelectorAll('.am-row').forEach(row => row.addEventListener('click', () => {
    try { window.webkit.messageHandlers.padMenu.postMessage(row.dataset.action); } catch (e) {}
  }));
  const lcGo = lockCard.querySelector('.lc-go'), lcNote = lockCard.querySelector('.lc-note');
  let lockTarget = null;
  // 広告のあとはページが読み直されるので、見ていたスクロール位置は sessionStorage で受け渡す
  try {
    const v = sessionStorage.getItem('padUnlockScroll');
    if (v !== null) { mainEl.scrollTop = +v; requestAnimationFrame(() => { mainEl.scrollTop = +v; }); sessionStorage.removeItem('padUnlockScroll'); }
  } catch (e) {}
  function openLockCard(b, p) {
    try { sessionStorage.setItem('padUnlockScroll', mainEl.scrollTop); } catch (e) {}
    lockTarget = { b, p };
    lockCard.style.setProperty('--a', (p.tileAccent || p.accent));
    lcGo.disabled = false; lcGo.textContent = PadText('watchAd'); lcNote.textContent = '';
    lockCard.classList.add('open'); lockCard.setAttribute('aria-hidden', 'false');
  }
  function closeLockCard() { lockCard.classList.remove('open'); lockCard.setAttribute('aria-hidden', 'true'); lockTarget = null; }
  lockCard.querySelector('.lc-close').addEventListener('click', closeLockCard);
  // 閉じるのは pointerdown ではなく click で。pointerdown で閉じると、続く click が下のタイルに届いて別の解放カードが開いてしまう
  lockCard.addEventListener('click', e => { if (e.target === lockCard) closeLockCard(); });
  lcGo.addEventListener('click', () => {
    lcGo.disabled = true; lcGo.textContent = PadText('loadingAd'); lcNote.textContent = '';
    PC.requestUnlock(lockTarget?.p.no, (ok, reason) => {
      if (!ok) {                                 // 広告を出せなかった／途中で閉じた: 報酬なし
        lcGo.disabled = false; lcGo.textContent = PadText('watchAd');
        lcNote.textContent = PadText(reason === 'unavailable' ? 'adUnavailable' : 'watchToEnd');
        return;
      }
      // 解放してもいきなり演奏へ移らない。スタート画面でメッセージを出し、鍵を順に開けて見せる（2026-10-01 Jin 指示）
      closeLockCard();
      celebrateUnlock();
    });
  });

  /* ---- 解放の演出: メッセージを出し、鍵の付いた番号を番号順にテンポよく開ける。1つ開くごとにペンタの音を1つずつ上がっていく ---- */
  const unlockMsg = document.createElement('div');
  unlockMsg.id = 'unlockMsg';
  unlockMsg.setAttribute('role', 'status');
  unlockMsg.innerHTML = '<b></b><span></span>';
  unlockMsg.querySelector('b').textContent = PadText('unlocked');
  unlockMsg.querySelector('span').textContent = PadText('unlockedBody');
  startEl.appendChild(unlockMsg);
  function showMsg(title, body, ms) {
    unlockMsg.querySelector('b').textContent = title;
    unlockMsg.querySelector('span').textContent = body;
    unlockMsg.classList.remove('show'); void unlockMsg.offsetWidth; unlockMsg.classList.add('show');
    clearTimeout(showMsg.t); showMsg.t = setTimeout(() => unlockMsg.classList.remove('show'), ms);
  }
  if (adClosedEarly) setTimeout(() => showMsg(PadText('notUnlocked'), PadText('notUnlockedBody'), 3200), 300);
  const UNLOCK_STEP_MS = 95;
  // 最初の鍵が開くまでの間。読み直した直後の画面が落ち着き、メッセージが出きってから始める（短いと最初の鍵が見えない）
  const UNLOCK_LEAD_MS = 900;
  function unlockBlip(k) {
    try {
      const A = window.__padAudio, ac = A.ctx;
      A.resume();
      const semis = [0, 2, 4, 7, 9][k % 5] + 12 * Math.floor(k / 5);   // C メジャーペンタを下から
      const f = 261.63 * Math.pow(2, semis / 12), t = ac.currentTime + 0.01;
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g); g.connect(ac.destination);
      o.start(t); o.stop(t + 0.4);
    } catch (e) {}
  }
  function celebrateUnlock() {
    showMsg(PadText('unlocked'), PadText('unlockedBody'), 3600);
    const locked = PC.pages.filter(p => tiles[p.no].classList.contains('locked'));
    locked.forEach((p, k) => setTimeout(() => {
      const b = tiles[p.no];
      b.classList.remove('locked');
      b.classList.remove('unlocking'); void b.offsetWidth; b.classList.add('unlocking');
      unlockBlip(k);
    }, UNLOCK_LEAD_MS + k * UNLOCK_STEP_MS));
    setTimeout(refreshLocks, UNLOCK_LEAD_MS + locked.length * UNLOCK_STEP_MS + 400);
  }
  PC.dragScroll(mainEl);

  /* ---- 確認用（開発ビルドのみ）: タイトルの右上に初期化・解放・広告表示の切替。ネイティブが __padShowDebug を呼んだときだけ出る ---- */
  window.__padSetDebugBannerVisible = visible => {
    const button = document.querySelector('#dbgBar [data-a="debugToggleBanner"]');
    if (button) button.textContent = visible ? '広告を隠す' : '広告を表示';
  };
  window.__padShowDebug = () => {
    if (document.getElementById('dbgBar')) return;
    const bar = document.createElement('div');
    bar.id = 'dbgBar';
    bar.innerHTML = '<button type="button" data-a="debugReset">初期化</button><button type="button" data-a="debugUnlock">開放</button><button type="button" data-a="debugToggleBanner">広告を隠す</button>';
    bar.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (b && window.webkit && window.webkit.messageHandlers.padDebug) window.webkit.messageHandlers.padDebug.postMessage(b.dataset.a);
    });
    startEl.appendChild(bar);
  };
  // 押した瞬間に演奏ページの読み込みを始めておく（click までの間に少しでも先に進め、穴の向こうが空で見える時間を減らす）
  grid.addEventListener('pointerdown', e => { const t = e.target.closest('.pc-tile'); if (t) shell.preload(+t.dataset.no); });

  // ?p= 付きで開いた（演奏中の再読み込み）ときは、スタートを出さずに演奏から始める
  if (shell.activeNo) startEl.classList.add('gone');

  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PORTAL_MS = 620;
  function rrPath(x, y, w, h, r) {
    return `M${x + r},${y} H${x + w - r} A${r},${r} 0 0 1 ${x + w},${y + r} V${y + h - r} A${r},${r} 0 0 1 ${x + w - r},${y + h}`
      + ` H${x + r} A${r},${r} 0 0 1 ${x},${y + h - r} V${y + r} A${r},${r} 0 0 1 ${x + r},${y} Z`;
  }

  // opening=true: タイル→画面全体 / false: 画面全体→タイル。#start は表示中で、b は見える位置にある前提
  function runTilePortal(b, p, opening, onDone) {
    startEl.classList.add('launching');
    const W0 = innerWidth, H0 = innerHeight;
    const from = b.getBoundingClientRect();
    const r0 = parseFloat(getComputedStyle(b).borderTopLeftRadius) || 17;

    // 枠: タイルの地と点のコピーを載せる
    const portal = document.createElement('div');
    portal.className = 'st-portal';
    portal.style.setProperty('--a', (p.tileAccent || p.accent));
    const bg = document.createElement('div'); bg.className = 'pt-bg';
    const cellsSrc = b.querySelector('.pc-cells'), cr = cellsSrc.getBoundingClientRect();
    const cells = cellsSrc.cloneNode(true);
    cells.style.width = cr.width + 'px'; cells.style.height = cr.height + 'px';
    const cDx = cr.left + cr.width / 2 - (from.left + from.width / 2), cDy = cr.top + cr.height / 2 - (from.top + from.height / 2);
    portal.append(bg, cells);
    document.body.appendChild(portal);

    // 文字: 中央のページ名を最終状態で見えないまま置いて寸法だけ測り、番号・名前それぞれをタイル上の大きさとの間で飛ばす
    const label = shell.nameSteady(p, true);
    const flyers = [['.pc-no', '.nf-no'], ['.pc-name', '.nf-nm']].map(([srcSel, dstSel]) => {
      const srcEl = b.querySelector(srcSel), s = srcEl.getBoundingClientRect(), d = label.querySelector(dstSel).getBoundingClientRect();
      const cs = getComputedStyle(srcEl);
      const el = document.createElement('span');
      el.className = 'nf-fly'; el.textContent = label.querySelector(dstSel).textContent;
      el.style.setProperty('--a', (p.tileAccent || p.accent));
      el.style.left = d.left + 'px'; el.style.top = d.top + 'px';
      document.body.appendChild(el);
      return { el, s: s.height / d.height, dx: s.left - d.left, dy: s.top - d.top,
        ls0: parseFloat(cs.letterSpacing) / parseFloat(cs.fontSize) || 0 };
    });
    if (!opening) shell.nameClear();

    const t0 = performance.now();
    const ease = q => 1 - Math.pow(1 - q, 4);             // 動き出しは速く、行き先でそっと止まる
    const seg = (v, a, z) => Math.max(0, Math.min(1, (v - a) / (z - a)));
    const tick = () => {
      const q = Math.min(1, (performance.now() - t0) / PORTAL_MS);
      const o = opening ? ease(q) : 1 - ease(q);
      const x = from.left * (1 - o), y = from.top * (1 - o);
      const w = from.width + (W0 - from.width) * o, h = from.height + (H0 - from.height) * o;
      const r = r0 * (1 - o);
      startEl.style.clipPath = `path(evenodd, 'M0,0 H${W0} V${H0} H0 Z ${rrPath(x, y, w, h, r)}')`;
      Object.assign(portal.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', borderRadius: r + 'px' });
      const fill = 1 - seg(o, 0.25, 0.9);                  // タイルの地と点: 小さいうちは濃く、広がるほど溶けて奥が見える
      bg.style.opacity = fill;
      cells.style.opacity = fill;
      cells.style.transform = `translate(calc(-50% + ${cDx * (1 - o)}px), calc(-50% + ${cDy * (1 - o)}px)) scale(${1 + o * 1.5})`;
      portal.style.opacity = 1 - seg(o, 0.93, 1);           // 枠と光: 画面いっぱいに近づくと消える
      // 周りの光: 行きは押したタイルが光ったまま広がる。帰りは本物のタイル（光なし）へ引き継ぐので、収まる直前に消しておく
      const glow = opening ? 1 : seg(o, 0, 0.35);
      portal.style.boxShadow = `0 0 ${60 * glow}px ${8 * glow}px color-mix(in srgb, ${(p.tileAccent || p.accent)} ${60 * glow}%, transparent)`;
      for (const f of flyers) {
        const k = f.s + (1 - f.s) * o;
        f.el.style.transform = `translate(${f.dx * (1 - o)}px, ${f.dy * (1 - o)}px) scale(${k})`;
        // 書体と色はタイルと同じなので、変わるのは字間と光だけ。どちらも開き具合に合わせて少しずつ変える
        f.el.style.letterSpacing = (f.ls0 + (0.2 - f.ls0) * o).toFixed(3) + 'em';
        f.el.style.textShadow = `0 0 24px color-mix(in srgb, ${(p.tileAccent || p.accent)} ${Math.round(o * 100)}%, transparent)`;
      }
      if (q < 1) { requestAnimationFrame(tick); return; }
      // 帰りは枠を外す前に穴を閉じる。1フレームでも穴が残ると、タイルの位置に奥の演奏画面がチラッと透けて見える
      if (!opening) startEl.style.clipPath = '';
      portal.remove();
      flyers.forEach(f => f.el.remove());
      startEl.classList.remove('launching');
      onDone(label);
      if (opening) requestAnimationFrame(() => { startEl.style.clipPath = ''; });
    };
    tick();
  }

  function launchFromTile(b, p) {
    if (startEl.classList.contains('launching')) return;
    shell.enter(p.no);
    if (reduced()) { startEl.classList.add('gone'); shell.nameSteady(p, false); setTimeout(shell.nameOut, 700); return; }
    runTilePortal(b, p, true, () => {
      // 穴が画面全体になった＝スタートは見えていないので、その場で消す。名前は飛んできた文字を幕のページ名が引き継ぐ
      startEl.classList.add('gone');
      shell.nameSteady(p, false);
      setTimeout(shell.nameOut, 700);
    });
  }

  // 1段目のホームから戻る。音を下げながら、演奏画面がいまのパッドのタイルへ縮んで収まる
  function returnToStart() {
    if (startEl.classList.contains('launching')) return;
    const p = PC.byNo(shell.activeNo), b = tiles[p.no];
    shell.unpause();
    shell.fadeOut(reduced() ? 150 : PORTAL_MS);
    if (reduced()) { startEl.classList.remove('gone'); shell.leave(); return; }
    shell.hud(false);                                        // 1段目は穴の中に残って見えるので先に隠す（戻りきればスタートの下に隠れる）
    // 開いた瞬間は穴=画面全体にしておく（スタートを一瞬も見せない）。その上で並びをいまのタイルが中央に来るよう送ってから寸法を測る
    startEl.style.clipPath = `path(evenodd, 'M0,0 H${innerWidth} V${innerHeight} H0 Z M0,0 H${innerWidth} V${innerHeight} H0 Z')`;
    startEl.classList.remove('gone');
    const tr = b.getBoundingClientRect(), mr = mainEl.getBoundingClientRect();
    mainEl.scrollTop += tr.top + tr.height / 2 - (mr.top + mr.height / 2);
    runTilePortal(b, p, false, () => { shell.leave(); shell.hud(true); });
  }
  shell.onHome = returnToStart;
})();
