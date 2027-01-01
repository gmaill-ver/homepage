// かげあて(あそび小屋): まっ黒な かげを見て、だれかを 4つの名前から えらぶ。ui.js とテスト(node)で使う
(function (root) {
'use strict';
const LEN = 10, HALF = 6; // 問題の数 / この番目からは 上はんぶんだけの かげ
const BASE = ['mouse', 'cat', 'frog', 'mush', 'bee', 'owl', 'dog', 'bat', 'ghost', 'crab', 'chick', 'monkey']; // まだ 会っていなくても 出る敵(6階までに 出る敵だけ)
// かげの形: ドット絵の 透明でない所を 1にした列。half は 上はんぶんだけ
const shape = (px, half) => (half ? px.slice(0, px.length / 2) : px).map(l => [...l].map(c => c === '.' ? 0 : 1));
// 2つの かげの ちがうドットの数。左右の向きを かえた形と、1マス ずらした形でも くらべて、いちばん少ない数にする
function gap(a, b) { return Math.min(far(a, b), far(b, a)); } // はんぶんの かげは、上に ずらすか 下に ずらすかで 切れ目の数え方が かわるので、両方
function far(a, b) {
  const h = a.length, w = a[0].length; let best = Infinity;
  for (const flip of [0, 1]) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { let n = 0; for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) { const p = (a[y] || [])[x] || 0, r = b[y + dy], q = r && r[flip ? w - 1 - x + dx : x + dx] || 0; if (y + dy >= h && p) continue; if (p !== q) n++; } best = Math.min(best, n); }
  return best;
}
const NEAR = [20, 16]; // ちがいが これより少ない敵は、いっしょに 出さない(ぜんしん・上はんぶん)
const mix = (l, rnd) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
// 問題の列 [{ id, half, list: 候補の id 4つ, ans: 正解の番号 }]。pool は 出してよい敵、px(id) は ドット絵の行
function ask(pool, px, rnd = Math.random) {
  const ids = mix([...new Set(pool)].filter(px), rnd), out = [];
  for (let k = 0; k < LEN; k++) {
    const half = k + 1 >= HALF, s = id => shape(px(id), half), id = ids[k % ids.length], list = [id];
    for (const x of mix(ids, rnd)) if (list.length < 4 && x !== id && gap(s(x), s(id)) >= NEAR[+half]) list.push(x);
    const l = mix(list, rnd); out.push({ id, half, list: l, ans: l.indexOf(id) });
  }
  return out;
}
const api = { LEN, HALF, BASE, NEAR, shape, gap, ask };
if (typeof module !== 'undefined') module.exports = api; else root.DungeonKage = api;
})(this);
