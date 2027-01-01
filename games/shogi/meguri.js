// 駒めぐり: 1枚の駒で、毎回かならず歩を取りながら進み、全部取りきる1人用のパズル。meguri.html とテスト(node)で使う
(function (root) {
'use strict';
const LINE = [[-1, 0], [0, -1], [0, 1], [1, 0]], SLANT = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
// id: 記録に使う文字 / t: 駒の番号(ui.js の FACE) / step: 1マスだけ / slide: どこまでも(歩にあたるまで)
const KINDS = [
  { id: 'k', t: 5, n: '金', step: [...LINE, [-1, -1], [-1, 1]], slide: [], text: '前・ななめ前・横・後ろへ1マス。ななめ後ろへは行けません' },
  { id: 'g', t: 4, n: '銀', step: [...SLANT, [-1, 0]], slide: [], text: '前と、ななめ4つへ1マス。横と真後ろへは行けません' },
  { id: 'r', t: 7, n: '飛', step: [], slide: LINE, text: 'たてと横へ、どこまでも。歩は飛びこえられません' },
  { id: 'b', t: 6, n: '角', step: [], slide: SLANT, text: 'ななめへ、どこまでも。歩は飛びこえられません' },
  { id: 'd', t: 15, n: '龍', step: SLANT, slide: LINE, text: '飛の動きと、ななめへ1マス' },
  { id: 'h', t: 14, n: '馬', step: LINE, slide: SLANT, text: '角の動きと、前後左右へ1マス' }];
const ABC = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLM';
// 問題: 盤の大きさ・駒の場所・歩の場所(0が左上)。やさしい順
const BOOK = { k: ['5f156bg', '560125af', '5h178deijn', '6m2389ghnst', '6i5789acdefjo', '7t289aghilmszAH'], g: ['5c378bf', '52068bcg', '5b379dhjln', '6f2479aghmn', '6q38acdijkopu', '753479abdfhijop'], r: ['5d6beij', '5h489fgi', '5g36defilo', '6u06cdefghv', '6a349gmpqrsty', '7f78abdemstzHJL'], b: ['5537bjn', '5h179dfl', '53159bhjln', '6q24bglnovx', '60279bcegjqxz', '7e02agikmquwyEM'], d: ['5m1579d', '573adegm', '5h49dfgjmo', '6p238dfgnsy', '6v07bcdfjmqux', '7K38bfgijkoqwGI'], h: ['59026ei', '5n178djo', '5h489abdgm', '6329abgnouv', '6f368deikrxyz', '7c6bjqtuvwBCEGL'] };
const read = s => ({ n: +s[0], at: ABC.indexOf(s[1]), pawns: [...s.slice(2)].map(c => ABC.indexOf(c)) });
const write = q => q.n + ABC[q.at] + [...q.pawns].sort((a, b) => a - b).map(i => ABC[i]).join('');
const ALL = KINDS.flatMap(k => (BOOK[k.id] || []).map((s, i) => k.id + (i + 1)));
const puzzle = id => { const k = KINDS.findIndex(x => x.id === id[0]); return { id, kind: k, ...read(BOOK[id[0]][id[1] - 1]) }; };

// 今いる所から取れる歩。left は残っている歩の Set
function takes(kind, n, at, left) {
  const out = [], r = at / n | 0, c = at % n, K = KINDS[kind], on = (y, x) => y >= 0 && x >= 0 && y < n && x < n;
  for (const [a, b] of K.step) if (on(r + a, c + b) && left.has((r + a) * n + c + b)) out.push((r + a) * n + c + b);
  for (const [a, b] of K.slide) for (let y = r + a, x = c + b; on(y, x); y += a, x += b) if (left.has(y * n + x)) { out.push(y * n + x); break; }
  return out;
}
// 取りきる順番を1つさがす(なければ null)
function solve(kind, n, at, pawns) {
  const left = new Set(pawns), dead = new Set(), way = [];
  const go = p => {
    if (!left.size) return true; const key = p + ':' + [...left].sort((a, b) => a - b).join(); if (dead.has(key)) return false;
    for (const t of takes(kind, n, p, left)) { left.delete(t); way.push(t); if (go(t)) return true; way.pop(); left.add(t); }
    dead.add(key); return false;
  };
  return go(at) ? way : null;
}
// でたらめに進んだ時に取りきれる割合(小さいほど むずかしい)
function luck(kind, n, at, pawns) {
  const left = new Set(pawns), memo = new Map();
  const go = p => {
    if (!left.size) return 1; const key = p + ':' + [...left].sort((a, b) => a - b).join(); if (memo.has(key)) return memo.get(key);
    const l = takes(kind, n, p, left); let v = 0; for (const t of l) { left.delete(t); v += go(t); left.add(t); }
    v = l.length ? v / l.length : 0; memo.set(key, v); return v;
  };
  return go(at);
}
// 乱数 rnd で、歩が count 枚の問題を1つつくる(つくれない時は null)
function build(kind, n, count, rnd) {
  const K = KINDS[kind], at = rnd() * n * n | 0, seen = [at];
  while (seen.length <= count) {
    const p = seen[seen.length - 1], r = p / n | 0, c = p % n, to = [], put = (y, x) => { const ok = y >= 0 && x >= 0 && y < n && x < n; if (ok && !seen.includes(y * n + x)) to.push(y * n + x); return ok; };
    for (const [a, b] of K.step) put(r + a, c + b);
    for (const [a, b] of K.slide) for (let i = 1; put(r + a * i, c + b * i); i++);
    if (!to.length) return null; seen.push(to[rnd() * to.length | 0]);
  }
  const pawns = seen.slice(1); return solve(kind, n, at, pawns) ? { n, at, pawns } : null;
}
// 今日の1問: 日付だけで決まるので、家族みんな同じ問題
function daily(day) {
  let s = 0; for (const c of day) s = (s * 31 + c.charCodeAt(0)) % 2147483647; s = s % 2147483646 + 1;
  const rnd = () => (s = s * 48271 % 2147483647) / 2147483647, [y, m, d] = day.split('-').map(Number), kind = (Date.UTC(y, m - 1, d) / 864e5 | 0) % KINDS.length; let best = null, gap = 9;
  for (let i = 0; i < 400 && gap > .03; i++) { const q = build(kind, 6, 8, rnd); if (!q) continue; const v = Math.abs(luck(kind, q.n, q.at, q.pawns) - .1); if (v < gap) { gap = v; best = q; } }
  return { id: 'day', kind, ...best };
}
function readMeguri(text) {
  let s = null; try { s = JSON.parse(text); } catch (e) {}
  return { day: s && /^\d{4}-\d\d-\d\d$/.test(s.day) ? s.day : '', last: s && ALL.includes(s.last) ? s.last : '' };
}
const api = { KINDS, BOOK, ALL, read, write, puzzle, takes, solve, luck, build, daily, readMeguri };
if (typeof module !== 'undefined') module.exports = api; else root.ShogiMeguri = api;
})(this);
