// 大富豪のルールとコンピュータの打ち方。カードは {r, s}: r=3..13(K),14(A),15(2),16(ジョーカー) / s=0♠ 1♥ 2♦ 3♣ 4ジョーカー
(function (root) {
'use strict';
function deck() {
  const d = [];
  for (let s = 0; s < 4; s++) for (let r = 3; r <= 15; r++) d.push({ r, s });
  d.push({ r: 16, s: 4 }, { r: 16, s: 4 });
  return d;
}
// 強さ(革命中は逆。ジョーカー単体はいつも最強)
const power = (r, rev) => r === 16 ? 100 : rev ? 20 - r : r;

// 選んだカードが役になるか。組(同じ数字)か、同じマークの3枚以上の連番(階段)
function meld(cards, opt) {
  if (!cards.length) return null;
  const jk = cards.filter(c => c.r === 16).length, n = cards.filter(c => c.r !== 16);
  if (!n.length) return { type: 'set', n: cards.length, r: 16, low: 16, high: 16 };
  if (n.every(c => c.r === n[0].r)) return { type: 'set', n: cards.length, r: n[0].r, low: n[0].r, high: n[0].r };
  if (!opt.stairs || cards.length < 3 || !n.every(c => c.s === n[0].s)) return null;
  const rs = n.map(c => c.r).sort((a, b) => a - b);
  if (rs.some((r, i) => i && r === rs[i - 1])) return null;
  let gap = rs[rs.length - 1] - rs[0] + 1 - rs.length;
  if (gap > jk) return null;
  let extra = jk - gap, low = rs[0], high = rs[rs.length - 1];
  const up = Math.min(extra, 15 - high); high += up; extra -= up; low -= extra;
  return { type: 'stair', n: cards.length, r: low, low, high };
}
// 場に出せるか(field が null なら何でも出せる)
function beats(m, field, rev) {
  if (!m) return false;
  if (!field) return true;
  if (m.type !== field.type || m.n !== field.n) return false;
  if (m.type === 'set') return power(m.r, rev) > power(field.r, rev);
  return rev ? m.high < field.low : m.low > field.high;
}
// 手札から出せる組み合わせを列挙
function options(hand, field, rev, opt) {
  const out = [], jokers = hand.filter(c => c.r === 16), by = {};
  for (const c of hand) if (c.r !== 16) (by[c.r] = by[c.r] || []).push(c);
  const push = cards => { const m = meld(cards, opt); if (beats(m, field, rev)) out.push({ cards, m }); };
  for (const r in by) for (let k = 1; k <= by[r].length; k++) for (let j = 0; j <= jokers.length; j++) push(by[r].slice(0, k).concat(jokers.slice(0, j)));
  for (let j = 1; j <= jokers.length; j++) push(jokers.slice(0, j));
  if (opt.stairs) for (let s = 0; s < 4; s++) for (let lo = 3; lo <= 15; lo++) for (let hi = lo + 2; hi <= 15; hi++) {
    const got = []; let miss = 0;
    for (let r = lo; r <= hi; r++) { const c = hand.find(x => x.r === r && x.s === s); c ? got.push(c) : miss++; }
    if (miss <= jokers.length && got.length) push(got.concat(jokers.slice(0, miss)));
  }
  return out;
}
// コンピュータ: 出すカードの配列か、パスなら null
function choose(hand, field, rev, opt, minOthers) {
  const list = options(hand, field, rev, opt);
  if (!list.length) return null;
  const all = list.find(o => o.cards.length === hand.length);
  if (all) return all.cards;
  const same = {};
  for (const c of hand) same[c.r] = (same[c.r] || 0) + 1;
  const late = hand.length <= 5 || minOthers <= 3;
  const score = o => {
    const p = power(o.m.type === 'stair' ? (rev ? o.m.low : o.m.high) : o.m.r, rev);
    let v = Math.min(p, 20);                       // 弱い札から出す
    v += o.cards.filter(c => c.r === 16).length * (late ? 4 : 25);   // ジョーカーは温存
    if (o.m.type === 'set' && o.m.r !== 16) v += (same[o.m.r] - o.cards.filter(c => c.r !== 16).length) * 6; // 組は崩さない
    if (!field) v -= o.cards.length * 5;           // 親ではまとめて出す
    if (opt.eight && o.m.low <= 8 && o.m.high >= 8 && !late) v += 3;
    if (o.cards.length >= 4) v += late ? -10 : 8;  // 革命
    return v;
  };
  list.sort((a, b) => score(a) - score(b));
  const best = list[0];
  if (field && !late && score(best) >= 15) return null; // 強い札は終盤まで取っておく
  return best.cards;
}
const api = { deck, power, meld, beats, options, choose };
if (typeof module !== 'undefined') module.exports = api; else root.Daifugo = api;
})(this);
