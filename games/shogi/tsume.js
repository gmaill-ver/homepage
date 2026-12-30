// 詰将棋の問題と、正解の判定。tsume.html とテスト(node)で使う。
// 問題は自動でさがし、「決まった手数で必ず詰む・最初の正解は1つだけ・むだな駒が無い」ことを合法手の総当たりで確かめたものだけ(tests/shogi で毎回確認)
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined';
const { Game } = isNode ? require('./engine.js') : root.Shogi;

// [手数, 盤(SFEN), 攻方の持ち駒]。玉方の持ち駒は、残りの駒全部
const PROBLEMS = [
  [1, 'k8/l8/+R8/9/9/9/9/9/9', 'G'],
  [1, '6ks1/8+R/9/9/9/9/9/9/9', 'G'],
  [1, 'k8/p8/+P8/9/9/9/9/9/9', 'G'],
  [1, '5k3/3+R5/6s2/9/9/9/9/9/9', 'G'],
  [1, 'kn7/9/S8/9/9/9/9/9/9', 'N'],
  [1, '8k/8l/9/7L1/9/9/9/9/9', 'R'],
  [1, 'k8/p8/1+B7/9/9/9/9/9/9', 'G'],
  [1, '7nk/9/7S1/9/9/9/9/9/9', 'B'],
  [1, '2nk5/5+B3/5+R3/9/9/9/9/9/9', '-'],
  [1, '6ks1/9/5+BS2/9/9/9/9/9/9', '-'],
  [1, '9/9/k8/1p7/3B5/9/9/9/9', 'R'],
  [1, '4k4/3l5/5G3/9/9/9/9/9/9', 'S'],
  [3, '1k7/1l7/1+P7/9/9/9/9/9/9', 'RN'],
  [3, '8g/7k1/5S3/7+P1/9/9/9/9/9', 'G'],
  [3, '1k7/4R4/s8/9/9/9/9/9/9', 'GN'],
  [3, '7k+p/9/6S1G/9/9/9/9/9/9', 'R'],
  [3, '4k4/5pR2/3+P5/9/9/9/9/9/9', 'R'],
  [3, '9/6p1k/7p1/8+B/9/9/9/9/9', '2S'],
  [3, '4k4/5g+R2/9/5N3/9/9/9/9/9', 'RS'],
  [3, '6p2/7k1/4R4/8p/9/9/9/9/9', 'GS'],
  [3, '4k4/4p4/9/3+B1L3/9/9/9/9/9', 'R'],
  [3, '5p1k1/9/4B4/8N/9/9/9/9/9', 'R'],
  [3, 'kl7/2+R6/2G6/9/9/9/9/9/9', 'B'],
  [3, '9/4ks3/2+S6/9/5S+R2/9/9/9/9', 'SN'],
];
const LETTER = { P: 1, L: 2, N: 3, S: 4, G: 5, B: 6, R: 7, K: 8 }, TOTAL = [0, 18, 4, 4, 4, 4, 2, 2];

function load([, sfen, hand]) {
  const g = new Game(), left = TOTAL.slice();
  g.board.fill(0); g.king = [-1, -1]; g.stack = [];
  sfen.split('/').forEach((row, r) => {
    let c = 0, up = 0;
    for (const ch of row) {
      if (ch === '+') { up = 8; continue; }
      if (ch >= '1' && ch <= '9') { c += +ch; continue; }
      const t = LETTER[ch.toUpperCase()], side = ch < 'a' ? 1 : -1, sq = r * 9 + c++;
      g.board[sq] = (t + up) * side; up = 0;
      if (t === 8) g.king[side > 0 ? 0 : 1] = sq; else left[t]--;
    }
  });
  let n = 0;
  for (const ch of hand === '-' ? '' : hand) {
    if (ch >= '1' && ch <= '9') { n = +ch; continue; }
    g.hand[0][LETTER[ch]] = n || 1; left[LETTER[ch]] -= n || 1; n = 0;
  }
  for (let t = 1; t <= 7; t++) g.hand[1][t] = left[t];
  g.side = 1; g.h1 = g.h2 = 0; g.keys = [g.key()]; g.checks = [false];
  return g;
}
const givesCheck = (g, m) => { g.make(m); const c = g.inCheck(); g.unmake(); return c; };
// n 手以内で必ず詰む手(攻方の番)。limit 個見つかったらやめる
function mates(g, n, limit = Infinity) {
  const out = [];
  for (const m of g.legal()) {
    if (!givesCheck(g, m)) continue;
    g.make(m);
    const replies = g.legal();
    const ok = !replies.length || (n > 1 && replies.every(r => { g.make(r); const y = mates(g, n - 2, 1).length > 0; g.unmake(); return y; }));
    g.unmake();
    if (ok && out.push(m) >= limit) break;
  }
  return out;
}
// 攻方が指した後の、玉方の手。詰みを逃れる手があればそれを、無ければ次の正解がいちばん少ない手を選ぶ(詰みなら 0)
function reply(g, n) {
  let best = 0, few = Infinity;
  for (const r of g.legal()) {
    g.make(r); const k = n > 0 ? mates(g, n).length : 0; g.unmake();
    if (k < few) { few = k; best = r; }
  }
  return { move: best, escapes: best !== 0 && few === 0 };
}
// 正解の手順
function solution(p) {
  const g = load(p), out = [];
  for (let n = p[0]; n > 0; n -= 2) {
    const m = mates(g, n, 1)[0]; g.make(m); out.push(m);
    const r = reply(g, n - 2).move; if (!r) break;
    g.make(r); out.push(r);
  }
  return out;
}
const api = { PROBLEMS, load, mates, reply, solution, givesCheck };
if (isNode) module.exports = api; else root.Tsume = api;
})(this);
