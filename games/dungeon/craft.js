// 我が家ダンジョン: 道場の問題を つくる(問題の形・検査・リンクの文字。画面なし)。ほかのファイルには たよらない
(function (root) {
'use strict';
const SIZE = 7, NAME = 16, KEEP = 20, MOVES = 8, MAXMON = 8, MAXITEM = 8, HPS = [6, 12, 20, 36], HP = 2; // HP = はじめの体力(HPS の番号)
// 置ける敵と道具。c はリンクの中の1文字(公開したリンクが開けなくなるので、変えない)。o = 敵の強さ / s = 盤の上の短い名前
const MONS = {
  mouse: { c: 'a', o: { hp: 12, at: 6, df: 0 }, d: 'まっすぐ 近づいてくる' },
  bee:   { c: 'b', o: { hp: 12, at: 5, df: 0 }, d: '2回 うごく' },
  golem: { c: 'c', o: { hp: 24, at: 20, df: 0 }, d: 'かたいけれど おそい' },
  frog:  { c: 'd', o: { hp: 14, at: 8, df: 0 }, d: 'まっすぐの位置から うってくる' },
  bomb:  { c: 'e', o: { hp: 14, mhp: 42, at: 18, df: 0 }, d: '弱っていて、たたくと 爆発する。一気に たおす' },
  daruma:{ c: 'f', o: { hp: 20, at: 16, df: 0 }, d: 'こちらが 歩いたときだけ せまる' },
  koro:  { c: 'g', o: { hp: 8, mhp: 16, at: 9, df: 0 }, d: 'たおしても 1回だけ おきあがる' },
  ball:  { c: 'h', o: { hp: 14, at: 7, df: 0 }, d: 'たたくと まっすぐ とんでいく' },
};
const ITEMS = {
  arrow:  { c: 'j', s: 'や' },
  stone:  { c: 'k', s: 'いし' },
  koma:   { c: 'l', s: 'コマ' },
  otedama:{ c: 'm', s: 'だま' },
  bubble: { c: 'n', s: 'あわ' },
  blow:   { c: 'o', s: 'ふき' },
  swap:   { c: 'p', s: 'いれ' },
  pull:   { c: 'q', s: 'ひき' },
};
const own = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);
const AMMO = ['arrow', 'stone', 'koma', 'otedama', 'bubble']; // 1つ置くと 1回分。もちものでは まとめて数える
const CELL = { '': '', wall: 'w', hero: 'x', stairs: 'y' };
for (const k in MONS) CELL[k] = MONS[k].c; for (const k in ITEMS) CELL[k] = ITEMS[k].c;
const BACK = {}; for (const k in CELL) if (CELL[k]) BACK[CELL[k]] = k;
// U+200D(絵文字を つなぐ字)は のこす。\u115f\u1160\u3164\uffa0\u2800 は 見えない文字
const BAD = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u115f\u1160\u180e\u200b\u200c\u200e\u200f\u2800\u3164\uffa0\u2028-\u202e\u2060-\u206f\ufeff\ufff9-\ufffb]|\p{Cs}/gu;
const SEEN = /[^\s\p{M}\p{Cf}\p{Default_Ignorable_Code_Point}]/u; // 見える字が 1つもない名前は、名前なしと同じ
const cleanName = x => { const s = [...String(x === null || x === undefined ? '' : x).replace(BAD, '').trim()].slice(0, NAME).join('').trim(); return SEEN.test(s) ? s : ''; };
const blank = () => ({ n: '', g: 'kill', max: 3, hp: HP, b: Array(SIZE * SIZE).fill(''), bag: [] });
const count = (p, list) => p.b.filter(v => own(list, v)).length;
// 置き方のまちがい。問題がなければ ''(名前は べつに見る)
function fault(p) {
  if (!p || typeof p !== 'object' || !Array.isArray(p.b) || p.b.length !== SIZE * SIZE || !Array.isArray(p.bag)) return '問題の形が おかしいです';
  if (p.g !== 'kill' && p.g !== 'stairs') return '目標を えらんでください';
  if (!Number.isInteger(p.max) || p.max < 1 || p.max > MOVES) return `手数は 1〜${MOVES}です`;
  if (!Number.isInteger(p.hp) || p.hp < 0 || p.hp >= HPS.length) return '体力を えらんでください';
  for (let i = 0; i < p.b.length; i++) if (!own(CELL, p.b[i])) return '知らないものが あります';
  if (!p.bag.every(v => own(ITEMS, v))) return '知らない道具が あります';
  if (p.b.filter(v => v === 'hero').length !== 1) return '主人公を 1人 置いてください';
  const st = p.b.filter(v => v === 'stairs').length;
  if (st > 1) return '階段は 1つだけです';
  if (p.g === 'stairs' && !st) return '階段を 置いてください';
  if (p.g === 'kill' && !count(p, MONS)) return '敵を 1匹は 置いてください';
  if (count(p, MONS) > MAXMON) return `敵は ${MAXMON}匹までです`;
  if (count(p, ITEMS) + p.bag.length > MAXITEM) return `道具は ぜんぶで ${MAXITEM}こまでです`;
  return '';
}
// つくりかけ(端末に しまった物)の検査。まだ 足りない所が あっても よいが、知らない物・多すぎる物は null
function draftOf(d) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.b) || d.b.length !== SIZE * SIZE || !Array.isArray(d.bag)) return null;
  if ((d.g !== 'kill' && d.g !== 'stairs') || !Number.isInteger(d.max) || d.max < 1 || d.max > MOVES || !Number.isInteger(d.hp) || d.hp < 0 || d.hp >= HPS.length) return null;
  const p = { n: cleanName(typeof d.n === 'string' ? d.n : ''), g: d.g, max: d.max, hp: d.hp, b: Array.from(d.b), bag: Array.from(d.bag) };
  if (!p.b.every(v => own(CELL, v)) || !p.bag.every(v => own(ITEMS, v))) return null;
  if (p.b.filter(v => v === 'hero').length > 1 || p.b.filter(v => v === 'stairs').length > 1 || count(p, MONS) > MAXMON || count(p, ITEMS) + p.bag.length > MAXITEM) return null;
  return p;
}
// ---- 文字にする・読む ----  1.目標と手数と体力.盤.もちもの.名前.たしかめ
function sum(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h >>> 0) % 1296).toString(36).padStart(2, '0'); }
const pack = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const unpack = s => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0)));
// 名前と たしかめを のぞいた、問題の中身(「とけた」の印に使う)
function body(p) {
  if (fault(p)) return '';
  let s = '', n = 0; const flush = () => { while (n > 0) { s += Math.min(9, n); n -= 9; } n = 0; };
  for (const v of p.b) { if (!v) { n++; continue; } flush(); s += CELL[v]; }
  flush();
  return `1.${p.g === 'kill' ? 'k' : 's'}${p.max}${p.hp}.${s}.${p.bag.map(v => CELL[v]).join('') || '0'}`;
}
function encode(p) {
  const b = body(p), n = p && cleanName(p.n); if (!b || !n || n !== p.n) return null;
  const s = `${b}.${pack(n)}`; return `${s}.${sum(s)}`;
}
// リンクの文字 → 問題。おかしな所が1つでもあれば null
function decode(code) {
  if (typeof code !== 'string' || code.length > 300) return null;
  const m = /^1\.([ks])([1-8])([0-3])\.([1-9a-hj-qwxy]{1,49})\.(0|[j-q]{1,8})\.([A-Za-z0-9_-]{1,90})\.[0-9a-z]{2}$/.exec(code);
  if (!m) return null;
  try {
    const b = [];
    for (const c of m[4]) { if (c >= '1' && c <= '9') { for (let i = 0; i < +c; i++) b.push(''); } else b.push(BACK[c]); if (b.length > SIZE * SIZE) return null; }
    const p = { n: unpack(m[6]), g: m[1] === 'k' ? 'kill' : 'stairs', max: +m[2], hp: +m[3], b, bag: m[5] === '0' ? [] : [...m[5]].map(c => BACK[c]) };
    return encode(p) === code ? p : null; // 書きなおして同じになる形だけ 開く(長さ・名前・たしかめの 検査もここで)
  } catch (e) { return null; }
}
// 道場の問題(data.js の DOJO と同じ形)にする。まわりは かべ
function build(p) {
  if (fault(p)) return null;
  const map = [], mons = {}, items = [], bag = [['umb']], n = {}; let letter = 0;
  for (let y = 0; y < SIZE; y++) {
    let r = '#';
    for (let x = 0; x < SIZE; x++) {
      const v = p.b[y * SIZE + x];
      if (own(MONS, v)) { const c = 'abcdefgh'[letter++]; mons[c] = [v, { ...MONS[v].o }]; r += c; } else r += v === 'wall' ? '#' : v === 'hero' ? '@' : v === 'stairs' ? '>' : '.';
      if (own(ITEMS, v)) items.push([x + 1, y + 1, v, 1]);
    }
    map.push(r + '#');
  }
  const edge = '#'.repeat(SIZE + 2);
  for (const id of p.bag) { if (!AMMO.includes(id)) bag.push([id, 0, 1]); else if (n[id]) n[id][2]++; else bag.push(n[id] = [id, 0, 1]); }
  return { id: 'craft', n: cleanName(p.n) || 'わたしの問題', cls: 'hero', goal: p.g, max: p.max, h: 'じぶんたちで つくった問題。', p: { hp: HPS[p.hp] }, bag, mons, items, map: [edge, ...map, edge] };
}
// ---- ちょこっと冒険の 挑戦状 ----  1.職業.地形の種.点(36進数).名前(なければ 0).たしかめ 。種と 職業が 同じなら、地形・敵・道具・とびらも 同じ
const JOB = { hero: 'a', ninja: 'b', mage: 'c', tamer: 'd', cook: 'e', bard: 'f', paint: 'g', trick: 'h' }, WHO = 10, TOP = 999999; // 公開したリンクが 開けなくなるので、文字は 変えない
const whoName = x => [...cleanName(x)].slice(0, WHO).join('').trim();
function dareCode(d) {
  if (!d || !own(JOB, d.cls) || typeof d.seed !== 'string' || !/^[a-z0-9]{4,20}$/.test(d.seed) || !Number.isInteger(d.score) || d.score < 0 || d.score > TOP) return null;
  const n = whoName(d.name), s = `1.${JOB[d.cls]}.${d.seed}.${d.score.toString(36)}.${n ? pack(n) : '0'}`; return `${s}.${sum(s)}`;
}
function dareOpen(code) { // リンクの文字 → { cls, seed, score, name }。おかしな所が1つでもあれば null
  const m = typeof code === 'string' && code.length <= 120 ? /^1\.([a-h])\.([a-z0-9]{4,20})\.([0-9a-z]{1,4})\.([A-Za-z0-9_-]{1,60})\.[0-9a-z]{2}$/.exec(code) : null; if (!m) return null;
  try { const d = { cls: Object.keys(JOB).find(k => JOB[k] === m[1]), seed: m[2], score: parseInt(m[3], 36), name: m[4] === '0' ? '' : unpack(m[4]) }; return dareCode(d) === code ? d : null; } catch (e) { return null; }
}
const api = { WHO, whoName, dareCode, dareOpen, SIZE, NAME, KEEP, MOVES, MAXMON, MAXITEM, HPS, MONS, ITEMS, blank, fault, draftOf, cleanName, body, encode, decode, build, sum };
root.DungeonCraft = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
