// 詰将棋の問題と、正解の判定。tsume.html とテスト(node)で使う。
// 問題は自動でさがし、「決まった手数で必ず詰む・最初の正解は1つだけ・むだな駒が無い」ことを合法手の総当たりで確かめたものだけ(tests/shogi で毎回確認)
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined';
const { Game, mateMoves: mates, canMate } = isNode ? require('./engine.js') : root.Shogi;

// [手数, 盤(SFEN), 攻方の持ち駒, 玉方の持ち駒]。玉方の持ち駒を書かない時(詰将棋は全部これ)は、残りの駒全部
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
  [5, 'k8/9/+B8/9/9/9/9/9/9', 'NL'],
  [5, '1p1k5/9/5+R3/9/9/9/9/9/9', '3S'],
  [5, '5S2k/9/9/8G/9/9/9/9/9', 'RSN'],
  [5, '9/k8/9/G8/9/9/9/9/9', 'GNL'],
  [5, '9/2k6/9/3+P5/1N2L4/9/9/9/9', 'S'],
  [5, '2s6/k8/9/S1g6/9/9/9/9/9', 'GNL'],
  [5, '9/4k4/4B2+P1/6p2/3N5/9/9/9/9', 'RL'],
  [5, '1+R7/9/4k4/9/3+B1L3/9/9/9/9', 'S'],
  [5, '9/1k1+B5/9/2+S6/9/9/9/9/9', 'L'],
  [5, '9/7k1/9/5S3/9/9/9/9/9', '2GS'],
  [5, '8k/9/9/7+B1/9/9/9/9/9', 'GSL'],
  [5, '1g7/9/1+B1k5/2R6/4+B4/9/9/9/9', 'G'],
  [5, '6G2/7k1/9/9/7G1/9/9/9/9', 'RL'],
  [5, '5lk2/9/9/5B3/9/9/9/9/9', 'BG'],
  [5, '9/7k1/5G3/8+P/9/9/9/9/9', 'RN'],
  [5, '5S1k1/9/9/9/9/9/9/9/9', 'GSL'],
  [5, '9/6k2/9/6+P2/9/9/9/9/9', 'R2S'],
  [5, '9/4k4/6s2/4B4/9/9/9/9/9', 'RGS'],
  // ここから下はバッチ7で足した分。「今日の1問」が順番で決まるので、足す時は最後に足して daily の数も見る
  [1, 'ks7/9/S8/9/9/9/9/9/9', 'N'],
  [1, '9/S1k6/4G4/9/9/3+R5/9/9/9', '-'],
  [1, '7k1/6Lp1/8R/9/9/9/9/9/9', 'G'],
  [1, '1k1G5/g8/2S6/9/9/9/9/9/9', 'R'],
  [1, '4k1G2/4p4/4+P4/9/9/9/9/9/9', 'S'],
  [1, '6k2/4+B1pp+S/9/9/9/9/9/9/9', 'S'],
  [3, '4k4/4B1+R2/9/9/9/9/9/9/9', 'S'],
  [3, '9/2+S6/k1S6/9/9/9/9/9/9', 'RS'],
  [3, '7S1/7k1/9/9/9/6N2/9/9/9', '2G'],
  [3, '6s2/6k2/9/5+BG2/9/9/9/9/9', 'G'],
  [3, '8k/6+PP1/8B/9/9/9/9/9/9', '-'],
  [3, '1B7/9/k8/9/2G6/+N8/9/9/9', 'BG'],
  [3, '1k1+S5/9/1G7/9/3B5/9/9/9/9', 'P'],
  [3, '6+Bpk/9/9/9/9/9/9/9/9', 'RP'],
  [3, '9/9/7k1/9/6RS1/7L1/9/9/9', 'R'],
  [3, '9/k+p7/1P7/+L8/9/9/9/9/9', 'GS'],
  [3, '9/pk7/l8/2L6/9/3+B5/9/9/9', '2R'],
  [3, 'S8/kgS6/9/G8/9/9/9/9/9', 'GL'],
  [5, '9/9/8k/6S2/9/9/9/9/9', 'GSP'],
  [5, '9/kL7/9/9/1+R7/9/9/9/9', 'S'],
  [5, '9/6pk1/9/6+P2/9/9/9/9/9', '3G'],
  [5, 'kp7/9/2R6/9/9/9/9/9/9', 'RP'],
  [5, '8k/6S2/9/8g/9/9/9/9/9', 'GLP'],
  [5, '7pk/9/7R1/9/9/9/9/9/9', 'GSP'],
  [5, '7k1/6L2/7+pB/9/9/9/9/9/9', 'GL'],
  [5, '9/k8/ps+P6/9/9/9/9/9/9', '3S'],
  [5, '2B6/kg7/9/B8/9/9/9/9/9', 'G'],
  [5, 'kpg6/9/2s6/2G6/9/9/9/9/9', 'RBS'],
  [5, 'kp7/9/l+B+S6/9/9/9/9/9/9', '2N'],
  [5, '1p7/k1s6/2+L6/9/2G6/9/9/9/9', 'SLP'],
  [7, '9/6k2/9/5+NB2/9/9/9/9/9', 'G'],
  [7, '9/1p7/k8/9/+S8/2B6/9/9/9', 'GNL'],
  [7, '1BG6/9/1k7/1p+p6/9/9/9/9/9', 'B'],
  [7, '1k7/9/3S5/1P7/9/9/9/9/9', 'SLP'],
  [7, '7s1/7k1/6R2/8+L/9/9/9/9/9', 'P'],
  [7, '3S5/3k5/2R1P4/9/9/9/9/9/9', '2S'],
  [7, '9/7k1/6p2/7B1/6R2/9/9/9/9', 'P'],
  [7, 'n8/9/Lk7/9/P8/9/2L6/9/9', 'GN'],
  [7, '2k6/2s6/3P+S4/1S7/9/9/9/9/9', 'S'],
  [7, 'kg7/9/1S7/9/9/9/9/9/9', '2G2S'],
  [7, '7+pk/9/6+R2/9/9/9/9/9/9', '2G2S'],
  [7, 'k1B6/B8/1gp6/9/9/9/9/9/9', '2S'],
  // ここから下はバッチ9で足した分(9手詰めと11手詰め)
  [9, '2B6/k8/1g7/B8/9/9/9/9/9', 'GL'],
  [9, '9/6k2/9/6B1+N/9/9/9/9/9', 'GP'],
  [9, '2k1p4/2s6/3P+S4/1S7/9/9/9/9/9', 'BN'],
  [9, 'k8/B8/9/2B6/9/9/9/9/9', '2S'],
  [9, '7s1/7k1/6R2/6R2/9/9/9/9/9', 'NP'],
  [9, '9/9/kp7/2B6/+S8/9/9/9/9', 'GNL'],
  [9, '6S1k/6g2/9/8G/9/9/9/9/9', 'RSN'],
  [9, '1BG6/9/1k7/1p7/9/3R5/9/9/9', 'B'],
  [9, '9/7k1/9/7B1/6R2/9/9/9/9', 'NP'],
  [9, '3kn4/3B5/9/5B3/9/9/9/9/9', 'S'],
  [9, 'kp7/9/l1+S6/1+N7/9/9/9/9/9', '2NP'],
  [9, '8k/6S2/7g1/8g/9/9/9/9/9', '2GL'],
  [9, '9/9/Lk7/9/1B7/9/2L6/9/9', 'G2N'],
  [9, '5G1s1/7k1/6R1+n/8+L/9/9/9/9/9', 'P'],
  [9, 'k1B6/9/1g7/1B7/9/9/9/9/9', '2S'],
  [9, '3S5/3k5/2R6/5P3/9/9/9/9/9', '2SN'],
  [9, 'n8/9/1k7/9/P8/9/2L6/9/9', 'BN'],
  [9, '2G6/3G5/1k7/1p+p6/9/9/9/9/9', 'BS'],
  [11, '1sk6/9/3P+S4/1S7/9/9/9/9/9', 'SL'],
  [11, '9/7k1/6p2/6+NB1/6R2/9/9/9/9', 'P'],
  [11, 'k1B6/B8/1g7/2g6/9/9/9/9/9', '2S'],
  [11, '5n3/7k1/6p2/7B1/6R1+B/9/9/9/9', '2P'],
];
const LETTER = { P: 1, L: 2, N: 3, S: 4, G: 5, B: 6, R: 7, K: 8 }, TOTAL = [0, 18, 4, 4, 4, 4, 2, 2];

function load([, sfen, hand, other]) {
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
  const hold = (s, text) => { let n = 0; for (const ch of text === '-' ? '' : text) { if (ch >= '1' && ch <= '9') { n = +ch; continue; } const t = LETTER[ch.toUpperCase()]; g.hand[s][t] = n || 1; left[t] -= n || 1; n = 0; } };
  hold(0, hand);
  if (other) hold(1, other); else for (let t = 1; t <= 7; t++) g.hand[1][t] = left[t];
  g.side = 1; g.h1 = g.h2 = 0; g.keys = [g.key()]; g.checks = [false];
  return g;
}
const givesCheck = (g, m) => { g.make(m); const c = g.inCheck(); g.unmake(); return c; };
// 攻方が指した後の、玉方の手。詰みを逃れる手があればそれを、無ければいちばん長く粘り、次の正解が少ない手を選ぶ(詰みなら 0)
function reply(g, n) {
  const memo = new Map(), all = g.legal();
  if (!all.length) return { move: 0, escapes: false };
  if (n < 1) return { move: all[0], escapes: true };
  let best = 0, few = Infinity;
  for (const r of all) {
    g.make(r);
    let k = 0;
    if (canMate(g, n, memo)) k = n > 2 && canMate(g, n - 2, memo) ? 1e6 : mates(g, n, Infinity, memo).length * 2 + (n > 2 && (r & 127) > 80 ? 1 : 0);
    g.unmake();
    if (!k) return { move: r, escapes: true };
    if (k < few) { few = k; best = r; }
  }
  return { move: best, escapes: false };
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
/* ---- 今日の1問(3手詰めと5手詰めから。同じ日なら家族みんな同じ問題) ---- */
const dayNo = day => { const [y, m, d] = day.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 864e5); }; // day は 2026-12-30 の形
const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function daily(day) {
  // 2026年のうちは最初の42問から(前の版と同じ問題)。2027年からは足した分も入る。7手より長い詰みは時間がかかるので入れない
  const some = day < '2027-01-01' ? PROBLEMS.slice(0, 42) : PROBLEMS, pool = some.map((p, i) => i).filter(i => PROBLEMS[i][0] === 3 || PROBLEMS[i][0] === 5), n = pool.length, gcd = (a, b) => b ? gcd(b, a % b) : a;
  let step = 7; while (gcd(step, n) > 1) step++; // 全部の問題を1回ずつ、とびとびの順に出す
  return pool[dayNo(day) * step % n];
}
// 続けて解いた日数。今日の分がまだなら、昨日までの分を数える
function streak(days, day) {
  const set = new Set(days.map(dayNo)); let d = dayNo(day), n = 0;
  if (!set.has(d)) d--;
  while (set.has(d)) { n++; d--; }
  return n;
}
// 保存を読む。無い・古い・こわれている時は、読める分だけ使う
function readTsume(text) {
  let s = null;
  try { s = JSON.parse(text); } catch (e) {}
  const list = a => Array.isArray(a) ? a.filter(x => typeof x === 'string') : [], i = s ? PROBLEMS.findIndex(p => p[1] === s.cur) : 0;
  return { solved: list(s && s.solved), days: list(s && s.days).filter(d => /^\d{4}-\d\d-\d\d$/.test(d)), cur: Math.max(0, i) };
}
const api = { daily, today, streak, readTsume, PROBLEMS, load, mates, reply, solution, givesCheck };
if (isNode) module.exports = api; else root.Tsume = api;
})(this);
