/*
  Pix Pad の YouTube Playables 版だけで読む、殻（index.html）と YouTube の SDK のつなぎ。
  build-playables.mjs が playables/index.html の <head> で SDK の直後に入れる。iOS 版では読まない。

  - 言語: SDK の getLanguage を待ってから、元の殻のスクリプト（pad-i18n → pad-chrome → pad-start → pad-screen-shape）を順に読む。
    pad-i18n は読み込んだ瞬間に window.__padLang で言語を決めるため（navigator.language は Playables で使えない決まり）
  - 一時停止: onPause / onResume だけで扱う（Page Visibility API は使えない決まり。元のコードの該当箇所はビルドで外す）。
    止まる間は、殻の requestAnimationFrame を預かり、表の演奏ページを止め（{ pcDown: 'pause' }）、音を絞って止める（__padHush）
  - 音: isAudioEnabled がオフの間は、共有 AudioContext の出口を 0 のままにして止める。演奏ページのタッチなどから
    鳴らし直す合図（unmute / resume）が来ても、オフの間は通さない
  - 進み具合として残すものがない（毎回スタート画面から始まる）ので、クラウドセーブは使わない
  SDK がないとき（手元で開いたとき）は、英語・音あり・一時停止なしでそのまま動く。
*/
(() => {
  const yt = typeof ytgame !== 'undefined' ? ytgame : null;
  const SHELL_SCRIPTS = ['pad-i18n.js', 'pad-chrome.js', 'pad-start.js', 'pad-screen-shape.js'];

  let ytPaused = false;      // YouTube が止めている間
  let audioOn = true;        // YouTube の音の設定
  let pausedFrameNo = 0;     // 止めたときに表で演奏していたページ（戻すときはそのページだけ動かす）
  window.__ytPaused = () => ytPaused;

  /* ---- 殻の描画を止める: 止まっている間に頼まれたフレームは預かり、戻ったら渡す ---- */
  const realRAF = window.requestAnimationFrame.bind(window);
  let held = [];
  window.requestAnimationFrame = cb => {
    if (!ytPaused) return realRAF(cb);
    held.push(cb);
    return -held.length;
  };

  /* ---- 音: 共有 AudioContext（pad-chrome.js の __padAudio）の、鳴らし直す口をオフの間はふさぐ ---- */
  function guardAudio() {
    const A = window.__padAudio;
    if (!A || A.__ytGuarded) return;
    A.__ytGuarded = true;
    const unmute = A.unmute.bind(A), resume = A.resume.bind(A), renew = A.renew.bind(A);
    const allowed = () => audioOn && !ytPaused;
    A.unmute = () => { if (allowed()) unmute(); };
    A.resume = () => (allowed() ? resume() : Promise.resolve(false));
    // 作り直した Context は出口の音量が 1 から始まるので、オフの間は作り直さない
    A.renew = () => (allowed() ? renew() : A.ctx);
    // 演奏ページのタッチ（__padAudioCheck）から来る「鳴らし直し」も、オフの間は通さない
    const resumeAudio = window.__resumeAudio;
    if (resumeAudio) window.__resumeAudio = () => { if (allowed()) resumeAudio(); };
  }
  const silence = () => { if (window.__padHush) window.__padHush(); };
  const sound = () => {
    if (!audioOn || ytPaused) return;
    if (window.__padUnhush) window.__padUnhush();
    if (window.__resumeAudio) window.__resumeAudio();
  };
  function setAudioEnabled(on) {
    audioOn = !!on;
    if (audioOn) sound(); else silence();
  }

  /* ---- 一時停止 ---- */
  const activeFrame = no => {
    if (!no) return null;
    return [...document.querySelectorAll('#pcStage iframe')].find(f => (f.getAttribute('src') || '').indexOf('page' + no + '.html') >= 0) || null;
  };
  const userPaused = () => document.documentElement.classList.contains('paused') || document.body.classList.contains('paused');
  function pauseGame() {
    if (ytPaused) return;
    ytPaused = true;
    const shell = window.PadChrome && window.PadChrome.shell;
    pausedFrameNo = 0;
    if (shell && shell.activeNo && !userPaused()) {
      const f = activeFrame(shell.activeNo);
      if (f && f.contentWindow) { f.contentWindow.postMessage({ pcDown: 'pause', on: true }, '*'); pausedFrameNo = shell.activeNo; }
    }
    silence();
  }
  function resumeGame() {
    if (!ytPaused) return;
    ytPaused = false;
    const list = held; held = [];
    list.forEach(cb => realRAF(cb));
    const shell = window.PadChrome && window.PadChrome.shell;
    if (pausedFrameNo && shell && shell.activeNo === pausedFrameNo) {
      const f = activeFrame(pausedFrameNo);
      if (f && f.contentWindow) f.contentWindow.postMessage({ pcDown: 'pause', on: false }, '*');
    }
    pausedFrameNo = 0;
    sound();
  }

  /* ---- 起動 ---- */
  const loadScript = src => new Promise((done, fail) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = done;
    s.onerror = () => fail(new Error('load ' + src));
    document.body.appendChild(s);
  });
  async function boot() {
    if (yt) {
      yt.game.firstFrameReady();
      try { audioOn = !!yt.system.isAudioEnabled(); } catch (e) {}
      try { window.__padLang = await yt.system.getLanguage(); } catch (e) {}
    }
    if (!window.__padLang) window.__padLang = 'en';
    for (const src of SHELL_SCRIPTS) await loadScript(src);
    guardAudio();
    if (yt) {
      yt.system.onPause(pauseGame);
      yt.system.onResume(resumeGame);
      yt.system.onAudioEnabledChange(setAudioEnabled);
      if (!audioOn) silence();
    }
    // スタート画面が描けてから「遊べる」と知らせる
    realRAF(() => realRAF(() => { if (yt) yt.game.gameReady(); }));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
