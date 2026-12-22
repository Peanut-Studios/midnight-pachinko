// Midnight Pachinko: boots the page and wires the rules (logic.js), the parlor (scene.js), the page (ui.js),
// the sound (audio.js) and saving (save.js) together.
// URL options: ?manual (no real-time clock: tests drive time with __pw.advance), ?seed=N, ?fresh (ignore the save),
// ?quality=low|high.
import { Game } from './logic.js';
import { Saver } from './save.js';
import { Scene } from './scene.js';
import { Fx } from './fx.js';
import { UI, $ } from './ui.js';
import { audio } from './audio.js';
import { MACHINES, PRIZES, REGULARS } from './data.js';
import { fmt } from './format.js';
import { openModal, closeModal, modalKind, titleHTML, awayHTML, closeHTML, wonHTML, settingsHTML } from './modals.js';

const params = new URLSearchParams(location.search);
const MANUAL = params.has('manual');
const AWAY = 60; // seconds away before the "welcome back" card
const state = { phase: 'loading', game: null, view: 'title', hasSave: false, savedAt: 0, closing: false, right: false };
const newSeed = () => Number(params.get('seed')) || Math.floor(Math.random() * 1e9) + 1;
let scene; let ui; let fx; let hiddenAt = 0;
const saver = new Saver();
const prefs = { quality: 'high', fps: 60 };
try { Object.assign(prefs, JSON.parse(localStorage.getItem('midnight-pachinko.prefs') || '{}')); } catch { /* blocked storage: defaults */ }
if (prefs.fps !== 30) prefs.fps = 60;
if (params.get('quality')) prefs.quality = params.get('quality');
const savePrefs = () => { try { localStorage.setItem('midnight-pachinko.prefs', JSON.stringify(prefs)); } catch { /* blocked */ } };

// ---------- the rules talk to everything that shows or sounds ----------
function flush() {
  const g = state.game; const ev = g.drain(); if (!ev.length) return;
  scene.handle(ev, g); audio.handle(ev, g);
  for (const e of ev) {
    if (e.type === 'pay' && state.view === 'seat' && !scene.moving) { const p = scene.project(e.x, e.y); fx.pay(e.src === 'gate' ? 'gate' : `${e.x | 0},${e.y | 0}`, p.x, p.y, e.amount, { gold: e.gold, hot: e.hot, gate: e.src === 'gate' }); }
    if (e.type === 'jackpot') { document.body.classList.add('fever'); fx.shower(e.chain > 1 ? 120 : 90, scene.insets.right); ui.banner(e.kind === 'bloom' ? 'Full bloom!' : e.chain > 1 ? `Chain x${e.chain}` : 'Jackpot!', e.kind === 'bloom' ? 'Every tulip stays open' : e.kind === 'reels' ? (g.hands.right ? '' : 'Turn the handle right') : 'The wings stay open'); if (e.kind === 'reels' && g.stats.jackpots < 5 && !g.hands.right) state.right = true; }
    if (e.type === 'feverEnd') { document.body.classList.remove('fever'); state.right = false; if (e.run > 0) ui.toast(`Jackpot paid ${fmt(e.run)} balls`); }
    if (e.type === 'beaten') { ui.banner('Machine beaten', 'The house shuts it down'); fx.shower(160, scene.insets.right); if (e.machine < MACHINES.length - 1) setTimeout(() => ui.toast(`Machine ${e.machine + 2} is open: ${MACHINES[e.machine + 1].name}`, 'good'), MANUAL ? 0 : 1800); }
    if (e.type === 'won') setTimeout(() => { openModal('won', wonHTML(state.game)); audio.play('ending'); }, MANUAL ? 0 : 2600);
    if (e.type === 'attendantEnd' && e.taken) ui.toast(`The attendant hands you ${fmt(e.amount)} balls`, 'good');
    if (e.type === 'prize') ui.toast(`${PRIZES.find((p) => p.id === e.id).name} is yours`, 'good');
    if (e.type === 'sit') { document.body.classList.toggle('fever', g.jackpot); scene.seatChanged = true; }
  }
}

// One hint at a time, only when it helps.
function hint(g) {
  if (state.phase !== 'play' || state.view !== 'seat') return '';
  const s = g.stats;
  if (state.right && g.board.wantRight && g.dial < 88) return 'Jackpot! Turn the handle all the way right';
  if (s.shots < 3) return matchMedia('(pointer: coarse)').matches ? 'Hold the red button to shoot balls' : 'Hold the red button (or Space) to shoot balls';
  if (s.shots < 60 && Math.abs(g.dial - MACHINES[g.seat].aim) > 7 && g.nights === 1) return 'Turn the handle up to the green mark. Balls fly further';
  if (!g.hands.coin && g.balls >= g.cost('coin')) return 'Buy the coin: it keeps the handle firing for you';
  if (g.unlocked(g.seat + 1) && g.machines[g.seat].beaten && g.seat < 5 && !g.machines[g.seat + 1].paid) return `Machine ${g.seat + 2} is open. Press its number to sit down there`;
  if (g.seat > 0 && !g.regs.some((n) => n) && g.canBuy('reg', 0)) return `${REGULARS[0].name} would like your old seat. See the Regulars tab`;
  if (g.goldEver === 0 && g.canClose && g.goldFor() >= 5 && g.nightTime > 500) return 'It is getting late. The Gold tab shows what closing time is worth';
  return '';
}

// ---------- views ----------
function setView(v) { if (state.phase !== 'play') return; state.view = v; document.body.dataset.view = v; scene.setView(v, state.game.seat); state.game.setHold(false); }
function sit(i) { const g = state.game; if (!g.unlocked(i)) { audio.play('error'); return false; } const ok = g.sit(i); if (ok) flush(); if (ui.tab === 'prizes') ui.setTab('machine'); setView('seat'); ui.render(0, true); return ok; }

const act = {
  dial(v) { state.game.setDial(v); audio.play('ratchet'); },
};

function startPlay(sec) {
  state.phase = 'play'; document.body.dataset.phase = 'play'; closeModal(); setView('seat');
  if (sec > AWAY) { const o = state.game.applyOffline(sec); if (o.won > 0) openModal('away', awayHTML(o)); }
  saver.start(() => (state.phase === 'play' && !state.closing ? state.game : null)); saver.save(state.game); audio.ambience(true); ui.render(0, true);
}
function fresh() { state.game = new Game(newSeed()); state.hasSave = false; ui.sig = ''; ui.seen.clear(); document.body.classList.remove('fever'); scene.demo = {}; }

// Closing time: the lights go out along the aisle while the old song plays, and the next evening starts.
function closeUp() {
  const g = state.game; if (state.closing || !g.canClose || g.goldFor() < 1) return; closeModal(); g.setHold(false); state.closing = true; document.body.classList.add('closing'); document.body.classList.remove('fever'); scene.setView('title'); audio.play('closing'); audio.ambience(false);
  const done = () => {
    if (!state.closing) return; clearTimeout(state.closeTimer); const bars = g.closeUp(); state.closing = false; document.body.classList.remove('closing'); audio.stopSong(); audio.ambience(true); flush(); saver.save(g); ui.setTab('gold'); setView('seat'); ui.toast(`Night ${g.nights}. ${bars} gold bars are waiting in the Gold tab`, 'good'); ui.render(0, true);
  };
  state.closeDone = done; if (MANUAL) done(); else state.closeTimer = setTimeout(done, 9500);
}

// ---------- settings ----------
function openSettings() { openModal('settings', settingsHTML(state.game, { volume: audio.volume, ambience: audio.ambienceOn, music: audio.musicOn, quality: prefs.quality, fps: prefs.fps, where: saver.where })); $('code').value = Saver.exportCode(state.game); }
function setOption(name, v) { if (name === 'quality') { prefs.quality = v; prefs.chosen = true; pace.done = true; savePrefs(); scene.setQuality(v); } else if (name === 'fps') { prefs.fps = Number(v); savePrefs(); } else if (name === 'ambience') audio.setAmbience(v === 'true'); else audio.setMusic(v === 'true'); const code = $('code').value; openSettings(); $('code').value = code; }

function onClick(ev) {
  if (state.closing && state.closeDone) { state.closeDone(); return; }
  const t = ev.target.closest('[data-act],[data-tab]'); if (!t || t.disabled) return; const a = t.dataset.act; const g = state.game; let ok = true;
  if (t.dataset.tab) { audio.play('click'); const was = ui.tab; ui.setTab(t.dataset.tab); if (ui.tab === 'prizes') setView('counter'); else if (was === 'prizes') setView('seat'); return; }
  if (!['buy', 'prize', 'perk', 'sit', 'tray'].includes(a)) audio.play('click');
  if (a === 'start') { if (state.phase === 'title') startPlay(state.hasSave ? (Date.now() - state.savedAt) / 1000 : 0); } else if (a === 'new') openModal('confirm', '<h2>Start a new game?</h2><p>Your saved parlor will be replaced.</p><div class="acts"><button class="btn" data-act="new-yes">Start new</button><button class="btn ghost" data-act="new-no">Keep it</button></div>');
  else if (a === 'new-no') openModal('title', titleHTML(state.hasSave ? g : null)); else if (a === 'new-yes') { fresh(); startPlay(0); } else if (a === 'close') closeModal();
  else if (a === 'mute') { audio.setMuted(!audio.muted); $('muteBtn').classList.toggle('off', audio.muted); } else if (a === 'settings') openSettings(); else if (a === 'set') setOption(t.dataset.name, t.dataset.v);
  else if (a === 'copy') { const c = $('code'); c.value = Saver.exportCode(g); c.select(); const done = () => { $('codeMsg').className = 'msg'; $('codeMsg').textContent = 'Copied. Keep it somewhere safe.'; }; if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(c.value).then(done, () => { document.execCommand('copy'); done(); }); else { document.execCommand('copy'); done(); } } else if (a === 'load') { try { const { game } = Saver.importCode($('code').value); fresh(); state.game = game; saver.save(game); closeModal(); setView('seat'); scene.setView('seat', game.seat); ui.toast('Save loaded. Welcome back', 'good'); ui.render(0, true); } catch (e) { $('codeMsg').className = 'msg bad'; $('codeMsg').textContent = e.message; } } else if (a === 'wipe') openModal('confirm', '<h2>Start over from nothing?</h2><p>Balls, gold and prizes are gone for good.</p><div class="acts"><button class="btn" data-act="wipe-yes">Start over</button><button class="btn ghost" data-act="close">Keep playing</button></div>'); else if (a === 'wipe-yes') { fresh(); saver.save(state.game); startPlay(0); }
  else if (state.phase === 'play') {
    if (a === 'buy') { const n = ui.amount === 1 || !['pay', 'reg'].includes(t.dataset.kind) ? 1 : ui.amount === 'max' ? 500 : 10; ok = g.buyMany(t.dataset.kind, Number(t.dataset.i), n) > 0; if (ok) ui.bought(`#body [data-kind="${t.dataset.kind}"][data-i="${t.dataset.i}"]`); } else if (a === 'prize') ok = g.buyPrize(t.dataset.id); else if (a === 'perk') ok = g.buyPerk(t.dataset.id);
    else if (a === 'sit') { if (Number(t.dataset.i) === g.seat) setView('seat'); else sit(Number(t.dataset.i)); } else if (a === 'coin') g.toggleCoin(); else if (a === 'tray') ok = g.takeTray() > 0; else if (a === 'amount') { ui.amount = t.dataset.n === 'max' ? 'max' : Number(t.dataset.n); ui.sig = ''; } else if (a === 'seat') { if (ui.tab === 'prizes') ui.setTab('machine'); setView('seat'); } else if (a === 'look-left') setView('left'); else if (a === 'look-right') setView(g.seat === 5 ? 'behind' : 'right'); else if (a === 'closeup') openModal('confirm', closeHTML(g)); else if (a === 'closeup-yes') closeUp();
    if (!ok) audio.play('error'); flush(); ui.render(0, true);
  }
}

const hold = (on) => { if (state.phase !== 'play' || (on && (modalKind() || state.closing))) return; state.game.setHold(on); };
const keys = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 };
function onKey(ev) {
  if (ev.target.closest && ev.target.closest('textarea,input')) return;
  if (ev.key === 'm' || ev.key === 'M') { $('muteBtn').click(); return; }
  if (ev.key === 'Escape' && ['settings', 'confirm', 'away', 'won'].includes(modalKind()) && state.phase === 'play') { closeModal(); return; }
  if (state.phase !== 'play' || modalKind()) return;
  if (ev.code === 'Space') { ev.preventDefault(); if (!ev.repeat) hold(true); } else if (keys[ev.key]) { ev.preventDefault(); act.dial(state.game.dial + keys[ev.key] * (ev.shiftKey ? 5 : 1)); } else if (ev.key >= '1' && ev.key <= '6') sit(Number(ev.key) - 1); else if (ev.key === 'q' || ev.key === 'Q') setView(state.view === 'left' ? 'seat' : 'left'); else if (ev.key === 'e' || ev.key === 'E') setView(state.view === 'right' ? 'seat' : 'right'); else if (ev.key === 'Escape') { if (ui.tab === 'prizes') ui.setTab('machine'); setView('seat'); }
}

function layout() {
  const w = innerWidth; const h = innerHeight; const p = $('panel').getBoundingClientRect(); const portrait = p.left < 5 && p.top > 60;
  scene.setInsets({ right: portrait ? 0 : p.width, bottom: portrait ? p.height : 0, top: portrait ? 90 : 0 }); scene.resize(w, h); fx.resize(w, h);
}

// ---------- the loop ----------
// The picture is drawn only as often as it helps, so the game does not keep the graphics card busy for nothing:
// 60 times a second while you play, 30 while you only watch (or on the title and in a card), 15 while another
// window is in use, and not at all in a hidden tab. A fast screen (144 Hz) no longer means more work.
const IDLE = 20; // seconds without a hand on anything before it counts as watching
let last = performance.now(); let lastTick = last; let tick = 1 / 60; let skipped = 0; let touched = last;
function wantFps(now) {
  if (!document.hasFocus()) return 15;
  if (state.phase !== 'play' || modalKind()) return 30;
  if (scene.moving || state.game.hold) return prefs.fps;
  return now - touched > IDLE * 1000 ? 30 : prefs.fps;
}
// A slow computer gets the light picture by itself, once, unless the player chose one. Counts screen refreshes:
// they only fall behind when a frame takes too long.
const pace = { t: 0, n: 0, slow: 0, done: MANUAL || prefs.chosen || prefs.quality === 'low' };
function watchPace(dt) {
  if (pace.done || state.phase !== 'play' || !document.hasFocus()) { pace.t = 0; pace.n = 0; return; } pace.t += dt; pace.n++; if (pace.t < 4) return;
  if (pace.n / pace.t < 32) { if (++pace.slow >= 2) { pace.done = true; prefs.quality = 'low'; savePrefs(); scene.setQuality('low'); ui.toast('Switched to light graphics so the balls run smoothly'); } } else pace.slow = 0; pace.t = 0; pace.n = 0;
}
function frame(now) {
  requestAnimationFrame(frame);
  const since = Math.min(0.25, Math.max(0, (now - lastTick) / 1000)); lastTick = now; watchPace(since); if (since > 0.002) tick += (Math.min(since, 0.05) - tick) * 0.1;
  // Every n-th refresh, never "whenever 16 ms are over": an even beat looks smoother than an exact one.
  // Rounded towards less work: a 144 Hz screen gets 48, a 240 Hz one 60, a 75 Hz one keeps its 75.
  if (++skipped < Math.max(1, Math.ceil(1 / wantFps(now) / tick - 0.3))) return; skipped = 0;
  const dt = Math.min(0.25, Math.max(0, (now - last) / 1000)); last = now; const g = state.game; drawn++;
  if (state.phase === 'play' && !MANUAL && !document.hidden && !state.closing && modalKind() !== 'confirm') { g.step(dt); flush(); }
  if (!window.__pw.still) show(dt);
}
let drawn = 0;
function show(dt) {
  const g = state.game; scene.update(dt, g, { closing: state.closing, night: Math.min(1, g.nightTime / 2400), jackpots: g.stats.jackpots }); scene.draw(); fx.draw(dt); if (state.phase === 'play') { ui.render(dt); ui.hint(hint(g)); }
}

async function boot() {
  await Promise.all(['40px Shrikhand', '40px "Reggae One"', '40px DSEG7', '40px "Barlow Condensed"', '500 16px Barlow', '700 16px Barlow'].map((f) => document.fonts.load(f, '大当り18A').catch(() => {})));
  const rec = await saver.load();
  if (rec && !params.has('fresh')) { state.game = rec.game; state.savedAt = rec.savedAt; state.hasSave = true; } else state.game = new Game(newSeed());
  try { scene = new Scene($('scene'), { quality: prefs.quality }); } catch (e) { $('loading').innerHTML = '<b>No 3D here</b><span>This game needs WebGL. Try another browser, or turn on hardware acceleration.</span>'; throw e; }
  if (scene.software && !MANUAL) { pace.done = true; scene.setQuality('low'); scene.starve(); prefs.fps = 30; setTimeout(() => ui.toast('This browser draws without your graphics card. Turning on hardware acceleration makes the game smoother and cooler'), 6000); }
  fx = new Fx($('fx')); ui = new UI({ getGame: () => state.game, act }); ui.pictures = scene.pictures; $('muteBtn').classList.toggle('off', audio.muted);
  layout(); window.addEventListener('resize', layout); if (scene.seat !== state.game.seat) scene.setView('title', state.game.seat);
  document.addEventListener('click', onClick); document.addEventListener('keydown', onKey); document.addEventListener('keyup', (e) => { if (e.code === 'Space') hold(false); }); window.addEventListener('blur', () => hold(false));
  const wake = () => audio.unlock(); window.addEventListener('pointerdown', wake, { capture: true }); window.addEventListener('keydown', wake, { capture: true });
  for (const e of ['pointerdown', 'pointermove', 'keydown', 'wheel']) window.addEventListener(e, () => { touched = performance.now(); }, { capture: true, passive: true });
  const cv = $('scene'); cv.addEventListener('pointerdown', (e) => { if (state.view === 'seat') hold(true); else if (state.phase === 'play') { const i = scene.pick(e.clientX, e.clientY); if (i >= 0 && state.view !== 'counter') sit(i); } });
  $('shoot').addEventListener('pointerdown', () => hold(true)); window.addEventListener('pointerup', () => hold(false)); window.addEventListener('pointercancel', () => hold(false)); cv.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('pointermove', (e) => { scene.mouse.x = (e.clientX / innerWidth) * 2 - 1; scene.mouse.y = (e.clientY / innerHeight) * 2 - 1; });
  $('hud').parentElement.addEventListener('wheel', (e) => { if (state.phase === 'play' && !modalKind() && !(e.target.closest && e.target.closest('#panel'))) act.dial(state.game.dial - Math.sign(e.deltaY) * 1.5); }, { passive: true });
  document.addEventListener('input', (e) => { if (e.target.id === 'vol') audio.setVolume(Number(e.target.value) / 100); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); hold(false); audio.suspend(true); return; } audio.suspend(false); if (!hiddenAt || state.phase !== 'play' || MANUAL) return;
    const gap = (Date.now() - hiddenAt) / 1000; hiddenAt = 0; const o = state.game.applyOffline(gap); flush(); if (gap > AWAY && o.won > 0 && !modalKind()) openModal('away', awayHTML(o));
  });
  state.phase = 'title'; document.body.dataset.phase = 'title'; openModal('title', titleHTML(state.hasSave ? state.game : null)); show(0.016); requestAnimationFrame(frame); $('loading').classList.add('gone'); document.body.dataset.ready = '1';
}

// Hooks for the browser smoke test (tests/smoke.mjs). Keep these.
window.__pw = {
  state, get game() { return state.game; }, get scene() { return scene; }, get ui() { return ui; }, get fx() { return fx; }, audio,
  advance(sec) { const g = state.game; for (let t = 0; t < sec; t += 0.25) { g.step(Math.min(0.25, sec - t)); flush(); } ui.render(0, true); return g.time; },
  get frames() { return drawn; }, get rate() { return wantFps(performance.now()); },
  save() { return saver.save(state.game); }, sit, setView, still: MANUAL, // still: no drawing of its own (software 3D is slow); settle() draws
  settle() { for (let i = 0; i < 100; i++) scene.update(1 / 30, state.game, { closing: state.closing, night: 0.4, jackpots: state.game.stats.jackpots }); show(1 / 30); }, // let the camera arrive, then draw one frame
};
boot();
