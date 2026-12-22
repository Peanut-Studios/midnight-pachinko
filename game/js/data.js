// Every number and name in Midnight Pachinko. Pure data: no DOM, no state.
export const TITLE = 'Midnight Pachinko';
export const SAVE_KEY = 'midnight-pachinko.save.v1';

// The six machines on the aisle. `base` = balls per payout unit; `limit` = what the machine can pay in one
// night before the house shuts it (打止, "uchidome"). `aim` = a good dial position; `ev` = units per ball that a
// regular gets out of it (measured with tools/board_lab.mjs).
export const MACHINES = [
  { id: 'tulip', no: 1, name: 'Tulip Garden', jp: 'チューリップ', year: 1974, base: 1, limit: 3000, aim: 59, ev: 1.5,
    blurb: 'All brass, no screen. Open all five tulips at once.',
    special: { name: 'Deep roots', text: 'Open tulips catch one more ball before they shut', max: 8, cost: 400, grow: 3.4 },
    ink: { a: '#f2e3c0', b: '#d8483a', c: '#2f7d5b', lamp: '#ff7a4a', lamp2: '#ffd27a' } },
  { id: 'wing', no: 2, name: 'Big Wing', jp: 'ビッグウイング', year: 1981, base: 9, limit: 110e3, aim: 57, ev: 1.7,
    blurb: 'Side pockets flap the wings. Land a ball on them and hope for the V.',
    special: { name: 'Tailwind', text: 'Wings stay open longer and more balls find the V', max: 8, cost: 400, grow: 3.4 },
    ink: { a: '#bfe3ea', b: '#1f5f8b', c: '#f08a3c', lamp: '#4fc3e8', lamp2: '#ffb35a' } },
  { id: 'bay', no: 3, name: 'Lucky Bay', jp: 'ラッキー湾', year: 1985, base: 110, limit: 4.5e6, aim: 56, ev: 1.6,
    blurb: 'Feed the start pocket to spin the reels. Three of a kind opens the gate on the right.',
    special: { name: 'Loose reels', text: 'Reels hit the jackpot more often', max: 8, cost: 400, grow: 3.4 },
    ink: { a: '#0f5f73', b: '#0a2f4a', c: '#ffb7a0', lamp: '#2fe0c8', lamp2: '#ff8f7a' } },
  { id: 'matsuri', no: 4, name: 'Dragon Matsuri', jp: '龍神まつり', year: 1987, base: 1500, limit: 420e6, aim: 56, ev: 1.7,
    blurb: 'Jackpots can chain. Every link pays one more time over.',
    special: { name: 'Drum spirit', text: 'Jackpots are more likely to continue', max: 7, cost: 400, grow: 3.6 },
    ink: { a: '#a3161f', b: '#3d0710', c: '#ffc13d', lamp: '#ff3b30', lamp2: '#ffc13d' } },
  { id: 'raijin', no: 5, name: 'Raijin', jp: '雷神', year: 1988, base: 23e3, limit: 70e9, aim: 54, ev: 2.2,
    blurb: 'Every nail feeds the thunder gauge. Struck balls pay many times over.',
    special: { name: 'Storm front', text: 'Thunder strikes sooner and harder', max: 8, cost: 400, grow: 3.4 },
    ink: { a: '#3a2a78', b: '#140c33', c: '#ffe14a', lamp: '#9a6bff', lamp2: '#ffe14a' } },
  { id: 'ginga', no: 6, name: 'Ginga', jp: '銀河', year: 1989, base: 380e3, limit: 40e12, aim: 60, ev: 2.6,
    blurb: 'The house machine. The black hole splits balls, the reels chain, the tulips bloom.',
    special: { name: 'Event horizon', text: 'One more ball comes out of the black hole', max: 6, cost: 500, grow: 4.4 },
    ink: { a: '#1a2350', b: '#05060f', c: '#ff5fb0', lamp: '#ff5fb0', lamp2: '#6fd6ff' } },
];

// Upgrades of the machine you sit at. Costs are multiplied by the machine's base.
export const MACHINE_UPS = {
  pay: { name: 'Fatter payouts', text: 'Every pocket on this machine pays more. Doubles every 25 levels', cost: 30, grow: 1.3 },
  open: { name: 'Bend the nails', text: 'Widen the gap over the start pockets', max: 6, cost: 150, grow: 4 },
};
export const payMul = (lv) => (1 + 0.2 * lv) * 2 ** Math.floor(lv / 25);

// Your own hands. These follow you from seat to seat (until closing time).
export const HAND_UPS = {
  coin: { name: 'Coin in the handle', text: 'Wedge a coin in: the handle fires by itself', max: 1, cost: 45, grow: 1 },
  speed: { name: 'Quick feed', text: 'The handle fires 16% faster', max: 14, cost: 90, grow: 4 },
  gold: { name: 'Gold balls', text: 'One more ball in a hundred is gold and pays 10 times over', max: 15, cost: 900, grow: 4.4 },
  right: { name: 'Muscle memory', text: 'Your wrist shoots right during jackpots, then finds its old spot again', max: 1, cost: 60e3, grow: 1 },
};
export const BASE_RATE = 1.7; // balls a second
export const rateFor = (lv) => BASE_RATE * 1.16 ** lv;

// Regulars play the machines you are not sitting at.
export const REGULARS = [
  { id: 'ume', name: 'Granny Ume', line: 'Here since the doors opened. Of the building.' },
  { id: 'sato', name: 'Mr. Sato', line: 'His office thinks he is at the dentist.' },
  { id: 'ken', name: 'Ken', line: 'The hair takes two hours. The scooter is outside.' },
  { id: 'rei', name: 'Rei', line: 'Never looks at the board. Never misses.' },
  { id: 'gen', name: 'Old Gen', line: 'Straightens nails in his sleep.' },
  { id: 'mama', name: 'Mama Kiyo', line: 'Runs the bar upstairs. Runs everything, really.' },
];
export const REG = { cost: 260, grow: 1.21, rate: 1.4 };
export const regMul = (lv) => (lv <= 0 ? 0 : (0.75 + 0.25 * lv) * 2 ** Math.floor(lv / 25));

// The prize counter. Yours for good, even after closing time.
export const PRIZES = [
  { id: 'coffee', name: 'Canned coffee', text: 'Handle fires 10% faster', cost: 1500 },
  { id: 'choco', name: 'Milk chocolate', text: 'All payouts +30%', cost: 18e3 },
  { id: 'cat', name: 'Lucky cat', text: 'The attendant comes by twice as often', cost: 150e3 },
  { id: 'radio', name: 'Transistor radio', text: 'Reels spin 30% faster', cost: 1.8e6 },
  { id: 'shades', name: 'Sunglasses', text: 'All payouts +50%', cost: 20e6 },
  { id: 'perfume', name: 'Perfume', text: 'Regulars earn double', cost: 160e6 },
  { id: 'watch', name: 'Wristwatch', text: 'Jackpot balls pay 50% more', cost: 1.5e9 },
  { id: 'camera', name: 'Camera', text: 'Gold balls pay 20 times over instead of 10', cost: 16e9 },
  { id: 'deck', name: 'Cassette deck', text: 'All payouts double', cost: 150e9 },
  { id: 'bag', name: 'Handbag', text: 'Regulars earn triple', cost: 1.2e12 },
  { id: 'bike', name: 'Racing bicycle', text: 'Handle fires 15% faster', cost: 9e12 },
  { id: 'tv', name: 'Colour television', text: 'All payouts triple', cost: 60e12 },
];

// Closing time: tonight's balls become gold bars (the parlor's "special prize"), which buy these for good.
export const PERKS = {
  face: { name: 'Known face', text: 'All payouts x1.5', max: 12, cost: 2, grow: 1.75 },
  pocket: { name: 'Coin in your pocket', text: 'Start the night with the coin and the muscle memory', max: 1, cost: 3, grow: 1 },
  hands: { name: 'Warm hands', text: 'Start with 2 more levels of Quick feed', max: 3, cost: 3, grow: 3 },
  nails: { name: 'Friend of the nail man', text: 'Nails on every machine start one step wider', max: 3, cost: 5, grow: 3 },
  loyal: { name: 'Loyal regulars', text: 'Regulars earn double', max: 6, cost: 4, grow: 2.2 },
  rounds: { name: 'Long jackpots', text: 'Jackpots last 2 more rounds', max: 4, cost: 6, grow: 2.6 },
  lucky: { name: 'Lucky seven', text: 'Reels hit 12% more often', max: 5, cost: 5, grow: 2.2 },
  touch: { name: 'Golden touch', text: 'Two more balls in a hundred are gold', max: 5, cost: 6, grow: 2.2 },
  seat: { name: 'Reserved seats', text: 'One more machine is already beaten when the doors open', max: 4, cost: 8, grow: 3.4 },
  train: { name: 'Last train', text: 'Regulars keep playing for 8 more hours while you are away', max: 2, cost: 4, grow: 3 },
};
export const GOLD = { from: 20e3, pow: 0.27, each: 0.02, unlock: 2 }; // unlock: machines to beat before closing time is offered

export const EVENTS = {
  service: { every: [150, 230], last: 22, mul: 2 }, // "Service time!": the PA doubles every payout
  attendant: { every: [70, 120], last: 14, seconds: 45, min: 60 }, // hands you a tray of balls
};
export const OFFLINE_HOURS = 8;
