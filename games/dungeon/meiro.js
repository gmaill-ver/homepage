// めいろ工房: めいろの形・検査・歩き方・リンクの文字・おまかせ。ui.js(描くだけ)と テスト(node)で使う
(function (root) {
'use strict';
const C = root.DungeonCraft || require('./craft.js'); // 名前の そうじと たしかめの文字は 道場と おなじ
const NAME = 10, KEEP = 6, LINK = 200, DEFNAME = 'わたしの めいろ';
const SIZES = [{ size: 9, n: 'ちいさい' }, { size: 11, n: 'ふつう' }, { size: 13, n: 'おおきい' }];
const DIR = { up: [0, -1], left: [-1, 0], right: [1, 0], down: [0, 1] };
// めいろ { n: 題名, by: 作った人, size: 一辺, w: '0'(道)と'1'(かべ)を 左上から, s: スタート, g: ゴール }
const okSize = x => SIZES.some(v => v.size === x);
const blank = (size = 11) => ({ n: '', by: '', size, w: '0'.repeat(size * size), s: 0, g: size * size - 1 });
const settle = (f, x) => { let v = typeof x === 'string' ? x : '', w = f(v); while (w !== v) { v = w; w = f(v); } return w; };
const cleanName = x => settle(s => [...C.cleanName(s)].slice(0, NAME).join('').trim(), x);
const cleanBy = x => settle(C.whoName, x);
// しまってあった物(つくりかけ)の検査。形が おかしければ null。道は つながっていなくても よい
function clean(v) {
  if (!v || typeof v !== 'object' || !okSize(v.size)) return null;
  const all = v.size * v.size, at = i => Number.isInteger(i) && i >= 0 && i < all;
  if (typeof v.w !== 'string' || v.w.length !== all || !/^[01]+$/.test(v.w) || !at(v.s) || !at(v.g) || v.s === v.g || v.w[v.s] !== '0' || v.w[v.g] !== '0') return null;
  return { n: cleanName(v.n), by: cleanBy(v.by), size: v.size, w: v.w, s: v.s, g: v.g };
}
const put = (w, i, c) => w.slice(0, i) + c + w.slice(i + 1);
// かべを おく(true)・けす。スタートと ゴールの マスには おけないので null
const wall = (m, i, on) => (i === m.s || i === m.g ? null : { ...m, w: put(m.w, i, on ? '1' : '0') });
// スタート(key='s')・ゴール('g')を うつす。そこの かべは けす。もう一方と おなじマスには おけない
const mark = (m, key, i) => (i === (key === 's' ? m.g : m.s) ? null : { ...m, [key]: i, w: put(m.w, i, '0') });
// 1歩。かべ・そとへは すすめないので null
function step(m, p, dir) {
  const d = Object.hasOwn(DIR, dir) ? DIR[dir] : null; if (!d) return null;
  const x = p % m.size + d[0], y = Math.floor(p / m.size) + d[1], i = y * m.size + x;
  return x >= 0 && y >= 0 && x < m.size && y < m.size && m.w[i] === '0' ? i : null;
}
// なぞり: おなじ 行か 列で、とちゅうに かべが なければ、そこまでの 向きの列。まがり角を こえて 道を 探すことは しない
function straight(m, p, to) {
  const dx = to % m.size - p % m.size, dy = Math.floor(to / m.size) - Math.floor(p / m.size); if (to < 0 || to >= m.size * m.size || !dx === !dy) return null;
  const dir = dx ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up', out = [];
  for (let k = Math.abs(dx || dy), a = p; k; k--) { a = step(m, a, dir); if (a === null) return null; out.push(dir); }
  return out;
}
// なぞりの 前の場所 a=[列,行] から b までの マス(a は のぞく)。速く なぞっても ぬけないように。盤の そとは 入れない
function between(size, a, b) {
  const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1])), out = [];
  for (let k = 1; k <= n; k++) { const x = Math.round(a[0] + (b[0] - a[0]) * k / n), y = Math.round(a[1] + (b[1] - a[1]) * k / n); if (x >= 0 && y >= 0 && x < size && y < size) out.push(y * size + x); }
  return out;
}
// スタートから ゴールまで いちばん短い 歩数。つながっていなければ null
function shortest(m) {
  const far = new Map([[m.s, 0]]), q = [m.s];
  for (const a of q) { if (a === m.g) return far.get(a); for (const k in DIR) { const b = step(m, a, k); if (b !== null && !far.has(b)) { far.set(b, far.get(a) + 1); q.push(b); } } }
  return null;
}
// おまかせ: ひと筆で ほっていく。どのマスへも 行き方が 1つだけの めいろに なる(左上 → 右下)
function auto(size = 11, rand = Math.random) {
  const w = Array(size * size).fill('1'), stack = [0]; w[0] = '0';
  while (stack.length) {
    const a = stack[stack.length - 1], x = a % size, y = Math.floor(a / size);
    const next = Object.values(DIR).map(([dx, dy]) => [x + dx * 2, y + dy * 2, dx, dy]).filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < size && ny < size && w[ny * size + nx] === '1');
    if (!next.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = next[Math.min(next.length - 1, Math.floor(rand() * next.length))];
    w[(y + dy) * size + x + dx] = '0'; w[ny * size + nx] = '0'; stack.push(ny * size + nx);
  }
  return { n: '', by: '', size, w: w.join(''), s: 0, g: size * size - 1 };
}
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const bytes = s => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
const pack = s => (s ? b64(new TextEncoder().encode(s)) : '0');
const unpack = s => (s === '0' ? '' : new TextDecoder('utf-8', { fatal: true }).decode(bytes(s)));
const packWall = w => b64(w.match(/.{1,8}/g).map(x => parseInt(x.padEnd(8, '0'), 2)));
const unpackWall = (s, n) => [...bytes(s)].map(x => x.toString(2).padStart(8, '0')).join('').slice(0, n);
// めいろ → 文字。 1.一辺.スタート.ゴール.かべ.題名.作った人.たしかめ 。道が つながっていなければ null
function encode(maze) {
  const o = clean(maze); if (!o || shortest(o) === null) return null;
  const s = `1.${o.size}.${o.s}.${o.g}.${packWall(o.w)}.${pack(o.n)}.${pack(o.by)}`; return `${s}.${C.sum(s)}`;
}
// 文字 → めいろ。おかしな所が1つでもあれば null。書きなおして おなじになる形だけ 開く
function decode(code) {
  const m = typeof code === 'string' && code.length <= LINK ? /^1\.(9|11|13)\.(\d{1,3})\.(\d{1,3})\.([A-Za-z0-9_-]{1,40})\.([A-Za-z0-9_-]{1,60})\.([A-Za-z0-9_-]{1,60})\.[0-9a-z]{2}$/.exec(code) : null; if (!m) return null;
  try { const size = +m[1], o = { n: unpack(m[5]), by: unpack(m[6]), size, w: unpackWall(m[4], size * size), s: +m[2], g: +m[3] }; return encode(o) === code ? o : null; } catch (e) { return null; }
}
const api = { NAME, KEEP, LINK, DEFNAME, SIZES, DIR, blank, clean, cleanName, cleanBy, wall, mark, step, straight, between, shortest, auto, encode, decode };
root.DungeonMeiro = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
