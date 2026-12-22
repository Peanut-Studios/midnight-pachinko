// The page around the 3D room: ball counter, handle, side panel with its four tabs, hints and toasts.
// It reads the game and calls its actions; it never changes numbers itself.
import { MACHINES, MACHINE_UPS, HAND_UPS, REGULARS, PRIZES, PERKS } from './data.js';
import { fmt } from './format.js';

export const $ = (id) => document.getElementById(id);
// Changes only what differs. Numbers tick ten times a second, and a button that was replaced between the press
// and the release would swallow the click.
function morph(a, b) {
  const x = [...a.childNodes]; const y = [...b.childNodes];
  if (x.length !== y.length || x.some((n, i) => n.nodeName !== y[i].nodeName)) { a.replaceChildren(...y); return; }
  x.forEach((n, i) => {
    if (n.nodeType === 3) { if (n.data !== y[i].data) n.data = y[i].data; return; } if (n.nodeType !== 1) return;
    for (const { name, value } of [...y[i].attributes]) if (n.getAttribute(name) !== value) n.setAttribute(name, value); for (const { name } of [...n.attributes]) if (!y[i].hasAttribute(name)) n.removeAttribute(name); morph(n, y[i]);
  });
}
const html = (el, s) => { if (el._h !== s) { el._h = s; const t = document.createElement('template'); t.innerHTML = s; morph(el, t.content); } };
const text = (el, s) => { if (el._t !== s) { el._t = s; el.textContent = s; } };
const A0 = -220; const A1 = 40; // the dial's sweep in degrees (0 = right, clockwise)
const rad = (d) => (d * Math.PI) / 180;
const arc = (from, to, r) => { const p = (a) => `${(60 + Math.cos(rad(a)) * r).toFixed(2)} ${(60 + Math.sin(rad(a)) * r).toFixed(2)}`; return `M${p(from)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${p(to)}`; };
const dialAngle = (v) => A0 + ((A1 - A0) * v) / 100;

export class UI {
  constructor({ getGame, act }) {
    this.get = getGame; this.act = act; this.tab = 'machine'; this.amount = 1; this.seen = new Set(); this.sig = ''; this.pictures = {}; this.slow = 0; this.shown = 0;
    $('dialTrack').setAttribute('d', arc(A0, A1, 48)); this.dialDrag();
    document.addEventListener('pointerover', (e) => { const t = e.target.closest && e.target.closest('[data-tip]'); this.tip(t); });
    document.addEventListener('pointermove', (e) => { const t = $('tip'); if (t.classList.contains('on')) { const w = t.offsetWidth; const h = t.offsetHeight; t.style.left = `${Math.max(6, Math.min(innerWidth - w - 6, e.clientX - w / 2))}px`; t.style.top = `${e.clientY + 22 + h > innerHeight ? e.clientY - h - 14 : e.clientY + 22}px`; } });
  }

  // ---------- the handle ----------
  dialDrag() {
    const d = $('dial'); let last = null;
    const at = (e) => { const r = d.getBoundingClientRect(); return (Math.atan2(e.clientY - (r.top + r.width / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI; };
    d.addEventListener('pointerdown', (e) => { d.setPointerCapture(e.pointerId); last = at(e); // a tap jumps to the spot, a drag turns from there
      let a = last; if (a > 90) a -= 360; if (a >= A0 - 12 && a <= A1 + 12) { const r = d.getBoundingClientRect(); const q = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.width / 2) / r.width; if (q > 0.3) this.act.dial(((a - A0) / (A1 - A0)) * 100); } });
    d.addEventListener('pointermove', (e) => { if (last === null) return; const a = at(e); let diff = a - last; if (diff > 180) diff -= 360; if (diff < -180) diff += 360; last = a; this.act.dial(this.get().dial + (diff / (A1 - A0)) * 100); });
    const up = () => { last = null; }; d.addEventListener('pointerup', up); d.addEventListener('pointercancel', up);
  }
  drawDial(g) {
    const right = g.board.wantRight && g.hands.right; const v = right ? 98 : g.dial; const key = `${v.toFixed(1)}|${g.seat}|${g.board.wantRight}`; if (key === this.dialKey) return; this.dialKey = key;
    const a = dialAngle(v); $('dialArc').setAttribute('d', arc(A0, Math.max(A0 + 0.5, a), 48)); $('dialKnob').setAttribute('transform', `rotate(${a + 90} 60 60)`); text($('dialNum'), String(Math.round(v)));
    const [lo, hi] = g.board.wantRight ? [90, 100] : [MACHINES[g.seat].aim - 5, MACHINES[g.seat].aim + 3]; $('dialGood').setAttribute('d', arc(dialAngle(lo), dialAngle(hi), 57)); $('dial').setAttribute('aria-valuenow', Math.round(v));
  }

  // ---------- frame update ----------
  render(dt, force = false) {
    const g = this.get(); if (!g) return;
    this.shown = force || Math.abs(g.balls - this.shown) < 1 ? g.balls : this.shown + (g.balls - this.shown) * Math.min(1, dt * 14);
    text($('balls'), fmt(this.shown)); this.drawDial(g);
    this.slow += dt; if (this.slow < 0.1 && !force) return; this.slow = 0;
    text($('income'), g.income >= 0.05 ? `${fmt(g.income)} a second` : '');
    $('gold').classList.toggle('hide', !g.goldEver); text($('gold').querySelector('b'), fmt(g.gold));
    const m = g.machines[g.seat]; const M = MACHINES[g.seat]; text($('limName'), M.name); text($('limText'), m.beaten ? 'Beaten' : `${fmt(m.paid)} / ${fmt(M.limit)}`); $('limFill').style.width = `${Math.min(100, (100 * m.paid) / M.limit)}%`; $('limit').classList.toggle('done', m.beaten);
    $('service').classList.toggle('on', g.service > 0); $('serviceBar').style.width = `${(g.service / 22) * 100}%`; $('trayBtn').classList.toggle('on', g.attendant > 0);
    const c = $('coin'); c.classList.toggle('hide', !g.hands.coin); c.classList.toggle('on', g.coinOn); text(c, g.coinOn ? 'Coin in' : 'Coin out'); $('shoot').classList.toggle('hide', !!g.coinOn && !!g.hands.coin); $('shoot').classList.toggle('down', g.hold);
    this.tabs(g); this.body(g, force); this.seats(g);
  }

  tabs(g) {
    const show = { machine: true, regulars: g.regs.some((n) => n) || g.unlocked(1), prizes: g.prizes.length > 0 || g.stats.earned > 500, gold: g.goldEver > 0 || g.canClose };
    const news = { regulars: REGULARS.some((_, i) => i !== g.seat && !g.regs[i] && g.canBuy('reg', i)), prizes: PRIZES.some((p) => !g.has(p.id) && g.balls >= p.cost), gold: Object.keys(PERKS).some((k) => g.canPerk(k)) };
    for (const b of document.querySelectorAll('#tabs button')) { const t = b.dataset.tab; b.classList.toggle('hide', !show[t]); b.classList.toggle('on', t === this.tab); b.classList.toggle('new', !!news[t] && t !== this.tab); }
  }
  setTab(t) { if (t === this.tab) return; this.tab = t; this.sig = ''; $('body').scrollTop = 0; this.render(0, true); }

  levels(kind, i) { // how many levels the chosen amount buys, and what they cost
    const g = this.get(); if (this.amount === 1) return { n: 1, cost: g.cost(kind, i) };
    const grow = kind === 'reg' ? g.cost('reg', i) : 0; void grow; let n = 0; let sum = 0; let c = g.cost(kind, i); const r = kind === 'reg' ? 1.21 : MACHINE_UPS.pay.grow; const max = this.amount === 'max' ? 500 : 10;
    while (n < max && (this.amount === 'max' ? sum + c <= g.balls : true)) { sum += c; c *= r; n++; } if (!n) return { n: 1, cost: g.cost(kind, i) }; return { n, cost: sum };
  }
  row(kind, i, name, desc, { max = Infinity, bulk = false, always = false } = {}) {
    const g = this.get(); const lv = g.level(kind, i); const key = `${g.nights}:${kind}:${i}`; const q = bulk ? this.levels(kind, i) : { n: 1, cost: g.cost(kind, i) };
    if (lv > 0 || always || g.balls >= g.cost(kind, i) * 0.3) this.seen.add(key); if (!this.seen.has(key)) return null;
    const full = lv >= max; const can = !full && g.balls >= q.cost;
    return { sig: `${kind}${i}`, cls: `up${full ? ' max' : can ? ' can' : ''}`, attr: `data-act="buy" data-kind="${kind}" data-i="${i}"`, n: `${name}${lv ? `<small>${max === 1 ? '' : `level ${lv}${Number.isFinite(max) ? ` of ${max}` : ''}`}</small>` : ''}`, d: desc, c: full ? (max === 1 ? 'Yours' : 'Full') : `${fmt(q.cost)}${q.n > 1 ? `<br><small>x${q.n}</small>` : ''}` };
  }

  body(g, force) {
    let head = ''; let rows = []; let foot = ''; const s = g.seat; const M = MACHINES[s];
    const amount = `<div class="amount">${[1, 10, 'max'].map((n) => `<button data-act="amount" data-n="${n}" class="${this.amount === n ? 'on' : ''}">${n === 'max' ? 'Max' : `x${n}`}</button>`).join('')}</div>`;
    if (this.tab === 'machine') {
      head = `<h2>${M.name}</h2><p class="note">${M.blurb}</p>`;
      rows = [this.row('pay', s, MACHINE_UPS.pay.name, MACHINE_UPS.pay.text, { always: true, bulk: true }), this.row('open', s, MACHINE_UPS.open.name, MACHINE_UPS.open.text, { max: MACHINE_UPS.open.max }), this.row('special', s, M.special.name, M.special.text, { max: M.special.max })];
      const hands = Object.keys(HAND_UPS).filter((k) => k !== 'right' || g.hands.right || g.unlocked(2)).map((k) => this.row(k, s, HAND_UPS[k].name, HAND_UPS[k].text, { max: HAND_UPS[k].max, always: k === 'coin' && g.stats.shots > 5 })).filter(Boolean);
      if (hands.length) rows.push({ sig: 'h', raw: '<h3>Your hands</h3>' }, ...hands);
      if (g.stats.earned > 400) foot = amount;
    } else if (this.tab === 'regulars') {
      head = '<h2>Regulars</h2><p class="note">They play the seats you leave, day and night, even while this page is closed.</p>';
      rows = REGULARS.map((r, i) => { if (!g.unlocked(i)) return null; const rate = g.regRate(i, true); return this.row('reg', i, r.name, g.regs[i] ? `${MACHINES[i].name}: ${fmt(rate)} a second${i === s ? ' (waiting while you sit there)' : ''}` : `Plays ${MACHINES[i].name}. ${r.line}`, { always: true, bulk: true }); });
      foot = amount;
    } else if (this.tab === 'prizes') {
      head = '<h2>Prize counter</h2><p class="note">Trade balls for prizes. They stay yours after closing time.</p>';
      const left = PRIZES.filter((p) => !g.has(p.id)); const mk = (p, own) => ({ sig: p.id, cls: `up pic${own ? ' own' : g.balls >= p.cost ? ' can' : ''}`, attr: own ? '' : `data-act="prize" data-id="${p.id}"`, img: this.pictures[p.id], n: p.name, d: p.text, c: own ? 'Yours' : fmt(p.cost) });
      rows = [...left.slice(0, 4).map((p) => mk(p, false)), left.length > 4 ? { sig: 'more', raw: `<p class="note">${left.length - 4} more on the shelves behind.</p>` } : null, g.prizes.length ? { sig: 'own', raw: '<h3>Yours</h3>' } : null, ...PRIZES.filter((p) => g.has(p.id)).map((p) => mk(p, true))];
    } else {
      const bars = g.goldFor(); const next = g.nextGoldAt();
      head = `<div class="close-card"><p>Close up tonight and trade your balls for</p><div class="row"><b class="big">${fmt(bars)}</b><i class="bar"></i><span>gold bar${bars === 1 ? '' : 's'}</span></div><p>Next bar at ${fmt(next)} balls won tonight (now ${fmt(g.tonight)}).</p><button class="btn" data-act="closeup" ${bars < 1 || !g.canClose ? 'disabled' : ''}>Closing time</button></div>`;
      head += `<h3>${g.goldEver ? `You hold ${fmt(g.gold)} gold bars. Every bar you ever earned adds 2% to all payouts` : 'What gold buys, for good'}</h3>`;
      rows = Object.entries(PERKS).map(([k, p]) => { const lv = g.perks[k]; const full = lv >= p.max; return { sig: k, cls: `up${full ? ' max' : g.canPerk(k) ? ' can' : ''}`, attr: `data-act="perk" data-id="${k}"`, n: `${p.name}${lv ? `<small>${p.max > 1 ? `level ${lv} of ${p.max}` : ''}</small>` : ''}`, d: p.text, c: full ? 'Full' : `${fmt(g.perkCost(k))} <i class="bar"></i>` }; });
    }
    rows = rows.filter(Boolean); const sig = `${this.tab}|${s}|${rows.map((r) => r.sig).join(',')}|${foot ? 1 : 0}`; const el = $('body');
    if (sig !== this.sig || force) { this.sig = sig; el.innerHTML = `<div class="head"></div><div class="foot"></div>${rows.map((r) => (r.raw ? `<div class="raw"></div>` : `<button class="up" ${r.attr}>${r.img ? `<img src="${r.img}" alt="">` : ''}<div class="n"></div><div class="d"></div><div class="c"></div></button>`)).join('')}`; }
    html(el.querySelector('.head'), head); html(el.querySelector('.foot'), foot);
    rows.forEach((r, k) => { const n = el.children[k + 2]; if (r.raw) { html(n, r.raw); return; } if (n._c !== r.cls) { const b = n.classList.contains('bought'); n.className = r.cls + (b ? ' bought' : ''); n._c = r.cls; } html(n.querySelector('.n'), r.n); html(n.querySelector('.d'), r.d); html(n.querySelector('.c'), r.c); });
  }

  seats(g) {
    const top = MACHINES.reduce((a, _, i) => (g.unlocked(i) ? i : a), 0);
    html($('seats'), MACHINES.map((m, i) => { const open = g.unlocked(i); return `<button class="seat${open ? ' open' : ''}${i === g.seat ? ' here' : ''}${g.machines[i].beaten ? ' beaten' : ''}${i === top && i > g.seat && !g.machines[i].paid ? ' fresh' : ''}" data-act="sit" data-i="${i}" data-tip="seat${i}" aria-label="Machine ${m.no}, ${m.name}">${m.no}${g.regs[i] && i !== g.seat ? '<i></i>' : ''}</button>`; }).join(''));
  }

  tip(t) {
    const el = $('tip'); if (!t) { el.classList.remove('on'); return; } const g = this.get(); const k = t.dataset.tip; let s = '';
    if (k === 'limit') s = g.machines[g.seat].beaten ? 'The house has given up on this machine. A regular can take over the seat.' : `Win ${fmt(MACHINES[g.seat].limit)} balls here tonight and the house shuts the machine. That opens the next one.`;
    else if (k.startsWith('seat')) { const i = Number(k.slice(4)); s = g.unlocked(i) ? `${MACHINES[i].name} (${MACHINES[i].year})${g.machines[i].beaten ? ', beaten' : ''}` : `Beat ${MACHINES[i - 1].name} to open this machine`; }
    el.textContent = s; el.classList.toggle('on', !!s);
  }

  hint(s) { const h = $('hint'); if (s) h.textContent = s; h.classList.toggle('on', !!s); }
  toast(s, cls = '') { const t = document.createElement('div'); t.className = `toast ${cls}`; t.textContent = s; const box = $('toasts'); while (box.children.length > 1) box.firstChild.remove(); box.append(t); setTimeout(() => t.remove(), 3600); }
  banner(big, small = '') { const b = $('banner'); b.innerHTML = `<b>${big}</b>${small ? `<span>${small}</span>` : ''}`; b.classList.remove('on'); void b.offsetWidth; b.classList.add('on'); }
  bought(sel) { const n = document.querySelector(sel); if (!n) return; n.classList.remove('bought'); void n.offsetWidth; n.classList.add('bought'); }
}
