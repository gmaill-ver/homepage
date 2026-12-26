// 大富豪の進行(画面なし)。4人、0番が人。
(function (root) {
'use strict';
const D = typeof module !== 'undefined' ? require('./rules.js') : root.Daifugo;
const RANKS = ['大富豪', '富豪', '貧民', '大貧民'];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
const sortHand = h => h.sort((a, b) => a.r - b.r || a.s - b.s);

// prev: 前回の順位(順位→人の番号)。あればカード交換をする
function deal(opt, prev) {
  const hands = [[], [], [], []];
  shuffle(D.deck()).forEach((c, i) => hands[i % 4].push(c));
  hands.forEach(sortHand);
  let swapped = [];
  if (prev && opt.swap) {
    for (const [hi, lo, n] of [[prev[0], prev[3], 2], [prev[1], prev[2], 1]]) {
      const up = hands[lo].slice().sort((a, b) => D.power(b.r) - D.power(a.r)).slice(0, n); // 下位は強い札を渡す
      const down = hands[hi].slice().sort((a, b) => D.power(a.r) - D.power(b.r)).slice(0, n); // 上位は弱い札を返す
      hands[lo] = sortHand(hands[lo].filter(c => !up.includes(c)).concat(down));
      hands[hi] = sortHand(hands[hi].filter(c => !down.includes(c)).concat(up));
      if (hi === 0) swapped = [down, up]; if (lo === 0) swapped = [up, down];
    }
  }
  const turn = prev ? prev[3] : hands.findIndex(h => h.some(c => c.r === 3 && c.s === 2));
  return { opt, hands, turn, field: null, fieldCards: [], owner: -1, rev: false, passed: [false, false, false, false], out: [], bad: [], done: false, swapped, log: '' };
}
const alive = (g, p) => g.hands[p].length > 0 && !g.bad.includes(p);
function nextFrom(g, p) {
  for (let i = 1; i <= 4; i++) { const q = (p + i) % 4; if (alive(g, q) && !g.passed[q]) return q; }
  return -1;
}
function clear(g, lead) {
  g.field = null; g.fieldCards = []; g.owner = -1; g.passed = [false, false, false, false];
  let q = lead;
  while (!alive(g, q)) q = (q + 1) % 4;
  g.turn = q;
}
function finishCheck(g) {
  const rest = [0, 1, 2, 3].filter(p => alive(g, p));
  if (rest.length > 1) return false;
  g.order = g.out.concat(rest, g.bad.slice().reverse()); g.done = true; return true;
}
// cards=null はパス。出せなければ false
function act(g, cards) {
  if (g.done) return false;
  const p = g.turn;
  if (!cards) {
    if (!g.field) return false;
    g.passed[p] = true; g.log = 'パス';
    const q = nextFrom(g, p);
    if (q === -1 || q === g.owner) clear(g, g.owner);
    else g.turn = q;
    return true;
  }
  if (!cards.every(c => g.hands[p].includes(c))) return false;
  const m = D.meld(cards, g.opt);
  if (!D.beats(m, g.field, g.rev)) return false;
  g.hands[p] = g.hands[p].filter(c => !cards.includes(c));
  g.field = m; g.fieldCards = cards; g.owner = p; g.log = '';
  if (cards.length >= 4 && g.opt.revolution) { g.rev = !g.rev; g.log = '革命！'; }
  const eight = g.opt.eight && (m.type === 'set' ? m.r === 8 : m.low <= 8 && m.high >= 8);
  if (!g.hands[p].length) {
    // 反則あがり: ジョーカー・2(革命中は3)・8 で上がると最下位
    const top = g.rev ? 3 : 15;
    if (g.opt.foul && (eight || cards.some(c => c.r === 16 || c.r === top))) { g.bad.push(p); g.log = '反則あがり'; }
    else g.out.push(p);
    if (finishCheck(g)) return true;
  }
  if (eight) { g.log += ' 8切り'; clear(g, p); return true; }
  const q = nextFrom(g, p);
  if (q === -1 || q === p) clear(g, p); else g.turn = q;
  return true;
}
function auto(g) {
  const p = g.turn;
  const others = [0, 1, 2, 3].filter(q => q !== p && alive(g, q)).map(q => g.hands[q].length);
  let cards = D.choose(g.hands[p], g.field, g.rev, g.opt, Math.min(...others));
  if (!cards && !g.field) cards = [g.hands[p][0]];
  return act(g, cards);
}
const api = { RANKS, deal, act, auto };
if (typeof module !== 'undefined') module.exports = api; else root.DaifugoGame = api;
})(this);
