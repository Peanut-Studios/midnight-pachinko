// The cards: title, away, closing time, the ending, settings and stats.
import { MACHINES } from './data.js';
import { fmt, clock } from './format.js';
import { $ } from './ui.js';

export function openModal(kind, inner) { const m = $('modal'); m.className = `on ${kind}`; m.dataset.kind = kind; $('card').innerHTML = inner; $('card').scrollTop = 0; }
export function closeModal() { const m = $('modal'); m.classList.remove('on'); m.dataset.kind = ''; }
export const modalKind = () => $('modal').dataset.kind || '';

export const titleHTML = (g) => `<div class="jp">パーラー銀河</div><h1>Midnight Pachinko</h1>
<p>Take a seat, turn the handle, and win until the house shuts the machine. Then take the next one.</p>
<div class="acts"><button class="btn" data-act="start">${g ? 'Back to your seat' : 'Walk in'}</button>${g ? '<button class="btn ghost" data-act="new">New game</button>' : ''}</div>
${g ? `<p class="fine">Night ${g.nights}, ${fmt(g.balls)} balls in the tray</p>` : '<p class="fine">Best with sound. All balls are pretend: no real money, nothing to buy.</p>'}`;

export const awayHTML = (o) => `<h2>Welcome back</h2><p>You were out for ${clock(o.sec)}. Your regulars kept the handles warm${o.capped ? ` for ${clock(o.used)} of it` : ''} and won you</p><p class="led" style="font-size:46px">${fmt(o.won)} balls</p><div class="acts"><button class="btn" data-act="close">Take them</button></div>`;

export const closeHTML = (g) => `<h2>Call it a night?</h2><p>The parlor trades tonight's balls for <b class="gold">${fmt(g.goldFor())} gold bars</b>. Tomorrow you start with an empty tray: machines, upgrades and regulars start over.</p><p>Gold, what gold bought, and your prizes stay.</p><div class="acts"><button class="btn" data-act="closeup-yes">Close up</button><button class="btn ghost" data-act="close">Keep playing</button></div>`;

export const wonHTML = (g) => `<div class="jp">打止</div><h2>You broke the house</h2><p>Ginga is out of balls. The manager bows, the regulars stand up, and somebody starts to clap.</p><dl><dt>Time at the handle</dt><dd>${clock(g.wonAt || g.time)}</dd><dt>Nights</dt><dd>${g.nights}</dd><dt>Balls shot</dt><dd>${fmt(g.stats.shots)}</dd><dt>Balls won</dt><dd>${fmt(g.stats.earned)}</dd><dt>Jackpots</dt><dd>${fmt(g.stats.jackpots)}</dd></dl><p>The doors stay open for you, so play on as long as you like.</p><div class="acts"><button class="btn" data-act="close">Sit back down</button></div>`;

export function settingsHTML(g, s) {
  const seg = (name, v, opts) => `<div class="seg">${opts.map(([k, l]) => `<button data-act="set" data-name="${name}" data-v="${k}" class="${String(v) === String(k) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  const best = g.stats.byMachine.indexOf(Math.max(...g.stats.byMachine));
  return `<h2>Settings</h2><label>Volume <input type="range" id="vol" min="0" max="100" value="${Math.round(s.volume * 100)}"></label>
<label>Parlor noise ${seg('ambience', s.ambience, [[true, 'On'], [false, 'Off']])}</label><label>Jackpot music ${seg('music', s.music, [[true, 'On'], [false, 'Off']])}</label><label>Graphics ${seg('quality', s.quality, [['high', 'Full'], ['low', 'Light']])}</label><label>Frames a second ${seg('fps', s.fps, [[60, '60'], [30, '30']])}</label>
<h2 style="font-size:24px;margin-top:14px">Your record</h2><dl><dt>Time played</dt><dd>${clock(g.time)}</dd><dt>Balls won</dt><dd>${fmt(g.stats.earned)}</dd><dt>Balls shot</dt><dd>${fmt(g.stats.shots)}</dd><dt>Jackpots</dt><dd>${fmt(g.stats.jackpots)}</dd><dt>Biggest jackpot</dt><dd>${fmt(g.stats.bestJackpot)}</dd><dt>Longest chain</dt><dd>${g.stats.bestChain}</dd><dt>Kindest machine</dt><dd>${g.stats.earned ? MACHINES[best].name : 'None yet'}</dd></dl>
<h2 style="font-size:24px;margin-top:14px">Save code</h2><p style="font-size:14px">The game saves by itself (${s.where === 'memory' ? 'not possible in this browser, so copy the code' : 'every few seconds'}). Use the code to move to another device.</p><textarea id="code" spellcheck="false" aria-label="Save code"></textarea><div class="msg" id="codeMsg"></div>
<div class="acts" style="margin-top:6px"><button class="btn ghost" data-act="copy">Copy</button><button class="btn ghost" data-act="load">Load code</button><button class="btn" data-act="close">Done</button></div>
<p class="fine">Keys: Space shoots, arrow keys or the wheel turn the handle, 1 to 6 change seat, Q and E look around, M mutes. <button data-act="wipe" style="text-decoration:underline">Start over from nothing</button></p>`;
}
