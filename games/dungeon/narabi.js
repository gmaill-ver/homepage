// ならび あて: かくれている 3〜4匹の ならびを、手がかりを 見ながら 当てる。ui.js とテスト(node)で使う
(function (root) {
'use strict';
const WHO = ['mouse', 'cat', 'frog', 'bee', 'owl', 'dog']; // 出てくる なかま(むずかしさごとに 前から kinds 匹)
const LEVEL = [
  { id: 'line1', n: '3びきの ならび', d: '5ひきの中から 3びき。おなじ子は いない', size: 3, kinds: 5, max: 8 },
  { id: 'line2', n: '4ひきの ならび', d: '6ぴきの中から 4ひき。おなじ子は いない', size: 4, kinds: 6, max: 9 },
  { id: 'line3', n: 'ふたごの ならび', d: '6ぴきの中から 4ひき。おなじ子が いるかも', size: 4, kinds: 6, max: 10, twin: true }
];
function make(L, rnd = Math.random) { const l = [], left = [...Array(L.kinds).keys()]; while (l.length < L.size) { const i = rnd() * left.length | 0; l.push(left[i]); if (!L.twin) left.splice(i, 1); } return l; }
// hit=場所も ぴったりの数 near=いるけれど 場所が ちがう数。1匹は 1回しか 数えない
function judge(want, put) { let hit = 0, same = 0; want.forEach((x, i) => { if (put[i] === x) hit++; }); for (const k of new Set(want)) same += Math.min(want.filter(x => x === k).length, put.filter(x => x === k).length); return { hit, near: same - hit }; }
// いままでの答えと 手がかりに ぜんぶ合う ならび
function rest(L, log) { const out = [], go = l => { if (l.length === L.size) { if (log.every(g => { const r = judge(l, g.put); return r.hit === g.hit && r.near === g.near; })) out.push(l); return; } for (let k = 0; k < L.kinds; k++) if (L.twin || !l.includes(k)) go([...l, k]); }; go([]); return out; }
const api = { WHO, LEVEL, make, judge, rest };
if (typeof module !== 'undefined') module.exports = api; else root.DungeonNarabi = api;
})(this);
