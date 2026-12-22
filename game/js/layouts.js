// Where every nail, pocket and windmill sits on the six boards. Pure data builders: no DOM, no state.
// Board units: a circle of radius 49 round (50, 50); y grows downwards; a ball is 1.3 in radius.
export const BOARD = { cx: 50, cy: 50, R: 49, ball: 1.3, nail: 0.42, railR: 45.4, railFrom: -150, railTo: -52, stop: 50 };

const line = (x1, y1, x2, y2, n) => Array.from({ length: n }, (_, i) => {
  const t = n === 1 ? 0 : i / (n - 1);
  return [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t];
});
const mirror = (list) => list.concat(list.filter(([x]) => Math.abs(x - 50) > 0.6).map(([x, y]) => [100 - x, y]));

// A staggered nail field inside a box. `keep(x, y)` drops nails where something else sits.
function field(x0, y0, x1, y1, dx, dy, keep = () => true) {
  const out = [];
  for (let r = 0, y = y0; y <= y1 + 0.01; y += dy, r++) {
    for (let x = x0 + (r % 2 ? dx / 2 : 0); x <= x1 + 0.01; x += dx) if (keep(x, y)) out.push([x, y]);
  }
  return out;
}
const inBowl = (x, y, m = 5) => Math.hypot(x - 50, y - 50) < 49 - m && !(x < 50 && Math.hypot(x - 50, y - 50) > 45.4 - m + 1.4);
// Drops nails that would crowd a pocket (its mouth, its throat and the space for an open tulip).
function clearOf(nails, pockets, extra = []) {
  const zones = pockets.map((p) => ({ x: p.x, y: p.y - 0.5, rx: Math.max(p.w, p.wide || 0) / 2 + 2.3, ry: 4.2 })).concat(extra);
  return nails.filter(([x, y]) => inBowl(x, y, 1.9) && !zones.some((z) => ((x - z.x) / z.rx) ** 2 + ((y - z.y) / z.ry) ** 2 < 1));
}
// Two guard nails over a pocket. The gap between them is what "Open the nails" widens.
const guards = (p) => [{ p, side: -1 }, { p, side: 1 }];

// The start pocket sits under the centre unit, with a sloped road of nails leading to it from the left.
function digital({ unit, start, attacker, sides = [], extra = [], tulips = [], roads = 1, warp = true }) {
  const { x0, y0, x1, y1 } = unit;
  // The side door: a small mouth in the crown. A ball that finds it rolls out right over the start pocket.
  const door = { id: 'warp', kind: 'warp', x: x0 + 9, y: y0 - 5.5, w: 4.2, pay: 1, to: { x: start.x, y: start.y - 9 } };
  const pockets = [start, ...tulips, ...sides, ...extra, ...(warp ? [door] : [])];
  let n = [];
  // Heaven nails: a crown over the unit that sends balls left or right.
  n.push(...line(x0 + 2, y0 - 5.2, 46, y0 - 9, 5), ...line(54, y0 - 9, x1 - 2, y0 - 5.2, 5), [50, y0 - 12.5]);
  n.push(...line(27, 14, 36, 10.5, 3), ...line(64, 10.5, 73, 14, 3));
  // Left lane: a loose field the ball rattles down.
  n.push(...field(10.5, 24, x0 - 3.4, y1 - 2, 6.6, 6.2));
  // Right lane: fewer nails, so balls run fast down to the attacker.
  n.push(...field(x1 + 5.2, 26, 91, y1 + 3, 7.4, 7.6));
  // The roads into the start pocket.
  n.push(...line(x0 - 9, y1 + 3.4, start.x - 5.4, start.y - 4.4, 9).filter((_, i) => i !== 2 && i !== 5)); // two holes to lose balls through
  n.push(...line(start.x + 5.4, start.y - 4.4, start.x + 10, start.y - 7.2, 3)); // a fence that sends overshoots back
  if (roads > 1) n.push(...line(x1 + 7, y1 + 4.4, start.x + 12.4, start.y - 8.2, 5));
  // A loose skirt left of the start pocket, and some life around the bottom.
  n.push(...field(15, y1 + 10, start.x - 9, 88, 7.2, 6.4));
  n.push(...line(start.x + 6.5, start.y + 5, start.x + 15, start.y + 9.5, 4));
  // The road into the attacker.
  n.push(...line(x1 + 13.5, y1 + 7, attacker.x + attacker.w / 2 + 3, attacker.y - 5.5, 4));
  n.push(...line(x1 + 1, y1 + 9.5, attacker.x - attacker.w / 2 - 1.6, attacker.y - 4.5, 3));
  n = clearOf(n, pockets, [
    { x: attacker.x, y: attacker.y - 1, rx: attacker.w / 2 + 1.2, ry: 4.5 },
    { x: (x0 + x1) / 2, y: (y0 + y1) / 2, rx: (x1 - x0) / 2 + 3.4, ry: (y1 - y0) / 2 + 3.4 },
  ]).concat(warp ? [[door.x - 3, door.y - 2.6], [door.x + 3, door.y - 3.4], [door.x + 5.6, door.y - 5]] : [])
    .filter(([x, y]) => !(x > x0 - 2.6 && x < x1 + 2.6 && y > y0 - 2.6 && y < y1 + 2.6));
  return { unit, pockets, attacker, nails: n, guards: guards(start) };
}

const start = (x, y, w = 4.7) => ({ id: 'start', kind: 'start', x, y, w, pay: 3 });
const side = (id, x, y, pay = 4, w = 4) => ({ id, kind: 'plain', x, y, w, pay });
const tulip = (id, x, y, pay = 5) => ({ id, kind: 'tulip', x, y, w: 3.8, wide: 10.5, pay });

export const LAYOUTS = {
  // 1. Tulip Garden: no screen, five tulips in a bed of nails.
  tulip() {
    const heaven = { id: 'heaven', kind: 'heaven', x: 50, y: 27, w: 4, pay: 8 };
    const pockets = [heaven, tulip('t0', 50, 50), tulip('t1', 25, 47), tulip('t2', 75, 47), tulip('t3', 36, 69), tulip('t4', 64, 69),
      side('s0', 17, 68, 3), side('s1', 83, 68, 3)];
    let n = field(12, 19, 88, 86, 7.6, 6.6);
    n.push(...mirror([...line(39, 17.5, 45.5, 21.5, 3), ...line(27, 13, 35, 9.5, 3)]));
    n = clearOf(n, pockets);
    return { unit: null, pockets, attacker: null, nails: n, guards: pockets.filter((p) => p.kind === 'tulip').flatMap(guards),
      mills: [{ x: 36, y: 33, r: 2.5 }, { x: 64, y: 33, r: 2.5 }] };
  },
  // 2. Big Wing: a little airfield in the middle. Start pockets flap the wings open.
  wing() {
    const unit = { x0: 34, y0: 31, x1: 66, y1: 58, wings: true };
    const pockets = [{ id: 'start', kind: 'start', x: 50, y: 74, w: 4.6, pay: 2, flaps: 2 },
      { id: 'one0', kind: 'start', x: 29, y: 77, w: 4.2, pay: 2, flaps: 1 }, { id: 'one1', kind: 'start', x: 71, y: 77, w: 4.2, pay: 2, flaps: 1 },
      side('s0', 13.5, 62), side('s1', 86.5, 62)];
    let n = [...mirror([...line(28, 13, 36, 10.5, 3), ...line(31, 25.5, 37, 21, 3), ...field(10.5, 26, 30.6, 56, 6.6, 6.2),
      ...line(24, 62, 43, 69, 7), ...field(15, 69, 24, 88, 7.2, 6.4), ...line(35, 79, 43, 83, 3)])];
    n = clearOf(n, pockets).filter(([x, y]) => !(x > 31.2 && x < 68.8 && y > 28 && y < 61));
    return { unit, pockets, attacker: null, nails: n, guards: pockets.filter((p) => p.kind === 'start').flatMap(guards),
      mills: [{ x: 22, y: 61, r: 2.4 }, { x: 78, y: 61, r: 2.4 }] };
  },
  // 3. Lucky Bay: the first digital machine. Reels, reach, jackpot, shoot right.
  bay() {
    const l = digital({ unit: { x0: 33, y0: 29, x1: 70, y1: 58 }, start: start(50, 73), attacker: { x: 77, y: 75, w: 13 },
      sides: [side('s0', 14, 71), side('s1', 23, 80), side('s2', 88, 55, 3)] });
    l.mills = [{ x: 24, y: 63, r: 2.4 }];
    return l;
  },
  // 4. Dragon Matsuri: chains. Two tulips catch what the start pocket misses.
  matsuri() {
    const l = digital({ unit: { x0: 32, y0: 27, x1: 68, y1: 57 }, start: start(49, 72), attacker: { x: 77, y: 76, w: 13 },
      sides: [side('s0', 12.5, 66), side('s2', 89, 54, 3)], tulips: [tulip('t0', 24, 78, 5), tulip('t1', 36, 84, 5)] });
    l.mills = [{ x: 25, y: 61, r: 2.4 }, { x: 80, y: 62, r: 2.4 }];
    return l;
  },
  // 5. Raijin: nails feed a thunder gauge.
  raijin() {
    const l = digital({ unit: { x0: 34, y0: 32, x1: 66, y1: 57 }, start: start(50, 72.5), attacker: { x: 77, y: 75, w: 13 },
      sides: [side('s0', 14, 72), side('s1', 24, 81), side('s2', 88, 54, 3)] });
    l.nails.push(...clearOf([...line(41, 17, 47, 14, 3), ...line(53, 14, 59, 17, 3)], l.pockets));
    l.mills = [{ x: 24, y: 64, r: 2.4 }];
    return l;
  },
  // 6. Ginga: the house's own machine. A black hole splits balls, reels, chains and tulips.
  ginga() {
    const hole = { id: 'hole', kind: 'split', x: 50, y: 21, w: 5, pay: 2 };
    const l = digital({ unit: { x0: 33, y0: 31, x1: 67, y1: 59 }, start: start(50, 74), attacker: { x: 77, y: 76, w: 13 },
      sides: [side('s0', 13, 68), side('s2', 89, 55, 3)], tulips: [tulip('t0', 22, 77, 6), tulip('t1', 35, 85, 6)], extra: [hole], warp: false });
    l.nails = l.nails.filter(([x, y]) => !(Math.abs(x - 50) < 6 && y < 27));
    l.nails.push([44.2, 16.5], [55.8, 16.5], [45.6, 19.5], [54.4, 19.5]);
    l.mills = [{ x: 25, y: 63, r: 2.4 }, { x: 80, y: 63, r: 2.4 }];
    return l;
  },
};
