// オセロのルールとコンピュータの思考。黒=1、白=-1、盤は長さ64の配列。
(function (root) {
'use strict';
const RAYS = [];
for (let s = 0; s < 64; s++) {
  RAYS[s] = [];
  for (const dr of [-1, 0, 1]) for (const dc of [-1, 0, 1]) {
    if (!dr && !dc) continue;
    const a = []; let r = (s >> 3) + dr, c = (s & 7) + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8) { a.push(r * 8 + c); r += dr; c += dc; }
    if (a.length > 1) RAYS[s].push(a);
  }
}
const start = () => { const b = new Int8Array(64); b[27] = b[36] = -1; b[28] = b[35] = 1; return b; };
function flips(b, s, me) {
  if (b[s]) return [];
  const out = [];
  for (const ray of RAYS[s]) {
    let i = 0;
    while (i < ray.length && b[ray[i]] === -me) i++;
    if (i && i < ray.length && b[ray[i]] === me) for (let j = 0; j < i; j++) out.push(ray[j]);
  }
  return out;
}
function moves(b, me) {
  const out = [];
  for (let s = 0; s < 64; s++) { const f = flips(b, s, me); if (f.length) out.push([s, f]); }
  return out;
}
function put(b, s, f, me) { b[s] = me; for (const x of f) b[x] = me; }
function undo(b, s, f, me) { b[s] = 0; for (const x of f) b[x] = -me; }
const count = (b, c) => b.reduce((n, x) => n + (x === c), 0);

const W = [
  120,-20, 20,  5,  5, 20,-20,120,
  -20,-40, -5, -5, -5, -5,-40,-20,
   20, -5, 15,  3,  3, 15, -5, 20,
    5, -5,  3,  3,  3,  3, -5,  5];
for (let i = 31; i >= 0; i--) W[63 - i] = W[i];
function evaluate(b, me) {
  let v = 0;
  for (let s = 0; s < 64; s++) v += W[s] * b[s];
  // 角が埋まったら、隣のマイナスは消す
  for (const [c, a, d, e] of [[0,1,8,9],[7,6,15,14],[56,57,48,49],[63,62,55,54]])
    if (b[c]) v -= W[a] * b[a] + W[d] * b[d] + W[e] * b[e];
  return v * me + 12 * (moves(b, me).length - moves(b, -me).length);
}
function solve(b, me, alpha, beta, passed) {
  const list = moves(b, me);
  if (!list.length) {
    if (passed) return count(b, me) - count(b, -me);
    return -solve(b, -me, -beta, -alpha, true);
  }
  list.sort((x, y) => W[y[0]] - W[x[0]]);
  for (const [s, f] of list) {
    put(b, s, f, me); const v = -solve(b, -me, -beta, -alpha, false); undo(b, s, f, me);
    if (v > alpha) { alpha = v; if (alpha >= beta) break; }
  }
  return alpha;
}
function search(b, me, depth, alpha, beta, passed) {
  if (depth <= 0) return evaluate(b, me);
  const list = moves(b, me);
  if (!list.length) {
    if (passed) return (count(b, me) - count(b, -me)) * 1000;
    return -search(b, -me, depth - 1, -beta, -alpha, true);
  }
  list.sort((x, y) => W[y[0]] - W[x[0]]);
  for (const [s, f] of list) {
    put(b, s, f, me); const v = -search(b, -me, depth - 1, -beta, -alpha, false); undo(b, s, f, me);
    if (v > alpha) { alpha = v; if (alpha >= beta) break; }
  }
  return alpha;
}
const LEVELS = [{ name: 'やさしい', depth: 1, exact: 0, noise: 80 }, { name: 'ふつう', depth: 3, exact: 6, noise: 10 }, { name: 'つよい', depth: 6, exact: 12, noise: 0 }];
function think(board, me, level) {
  const b = Int8Array.from(board), L = LEVELS[level], list = moves(b, me);
  const empty = count(b, 0);
  let best = -1, bv = -Infinity;
  for (const [s, f] of list) {
    put(b, s, f, me);
    const v = empty <= L.exact ? -solve(b, -me, -65, 65, false)
      : -search(b, -me, L.depth - 1, -Infinity, L.noise ? Infinity : -bv, false) + Math.random() * L.noise;
    undo(b, s, f, me);
    if (v > bv) { bv = v; best = s; }
  }
  return best;
}
const api = { start, flips, moves, put, count, think, LEVELS };
if (typeof module !== 'undefined') module.exports = api; else root.Othello = api;
if (typeof window === 'undefined' && typeof self !== 'undefined' && typeof module === 'undefined') {
  self.onmessage = e => self.postMessage({ id: e.data.id, move: think(e.data.board, e.data.side, e.data.level) });
}
})(this);
