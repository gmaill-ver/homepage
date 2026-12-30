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
// n 手以内で必ず詰む手(攻方の番)。limit 個見つかったらやめる。memo は同じ局面を2度読まないための覚え書き
function mates(g, n, limit = Infinity, memo = new Map()) {
  const out = [];
  for (const m of g.pseudo()) {
    const mover = g.side;
    g.make(m);
    let ok = false;
    if (!g.inCheck(mover) && g.inCheck()) {
      const replies = g.legal();
      // 歩を打って詰ますのは反則
      ok = replies.length ? n > 1 && replies.every(r => { g.make(r); const y = canMate(g, n - 2, memo); g.unmake(); return y; }) : (m & 127) !== 82;
    }
    g.unmake();
    if (ok && out.push(m) >= limit) break;
  }
  return out;
}
function canMate(g, n, memo) {
  const key = n + ':' + g.key();
  let y = memo.get(key);
  if (y === undefined) {
    y = (n > 2 && canMate(g, n - 2, memo)) || mates(g, n, 1, memo).length > 0; // 短い詰みから調べる
    memo.set(key, y);
  }
  return y;
}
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
  const pool = PROBLEMS.map((p, i) => i).filter(i => PROBLEMS[i][0] > 1), n = pool.length, gcd = (a, b) => b ? gcd(b, a % b) : a;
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
