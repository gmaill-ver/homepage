// オルゴール: 曲の形・検査・リンクの文字・おまかせ・聞ける曲の決まり。ui.js(描くだけ)と テスト(node)で使う
(function (root) {
'use strict';
const C = root.DungeonCraft || require('./craft.js'); // 名前の そうじと たしかめの文字は 道場と おなじ
const COLS = 16, ROWS = 8, CHORD = 2, NAME = 10, KEEP = 6, LINK = 200, DEFNAME = 'わたしの曲';
const NOTES = ['ド', 'レ', 'ミ', 'ファ', 'ソ', 'ラ', 'シ', 'ド'], MIDI = [72, 74, 76, 77, 79, 81, 83, 84]; // 下の ド から 上の ド まで(MIDIの番号)
const WAVES = [{ n: 'オルゴール', w: 'sine', v: .6, l: 2.4 }, { n: 'ふえ', w: 'triangle', v: .5, l: 1.2 }, { n: 'ピコピコ', w: 'square', v: .2, l: .9 }]; // v=音量 l=音の長さ(こま いくつ分)
const SPEEDS = [{ n: 'ゆっくり', b: .4 }, { n: 'ふつう', b: .27 }, { n: 'はやい', b: .18 }];
const rowsOf = m => NOTES.map((x, i) => i).filter(i => m >> i & 1); // 1こま = 8けたの 0と1
const okMask = m => Number.isInteger(m) && m >= 0 && m < 1 << ROWS && rowsOf(m).length <= CHORD;
const empty = () => Array(COLS).fill(0);
const blank = () => ({ n: '', by: '', w: 0, s: 1, cells: empty() });
const count = cells => cells.reduce((a, m) => a + rowsOf(m).length, 0);
// 切ると 見えない字だけが のこることが あるので、かわらなくなるまで 掃除する
const settle = (f, x) => { let v = typeof x === 'string' ? x : '', w = f(v); while (w !== v) { v = w; w = f(v); } return w; };
const cleanName = x => settle(s => [...C.cleanName(s)].slice(0, NAME).join('').trim(), x);
const cleanBy = x => settle(C.whoName, x);
// マスを おした後の ならび。1こまに 3つめは 置けないので null
function toggle(cells, col, row) { const m = cells[col] ^ 1 << row; if (!okMask(m)) return null; const o = cells.slice(); o[col] = m; return o; }
// しまってあった物(つくりかけ)の検査。形が おかしければ null
function clean(v) {
  if (!v || typeof v !== 'object' || !Array.isArray(v.cells) || v.cells.length !== COLS || !Array.from(v.cells).every(okMask) || !WAVES[v.w] || !SPEEDS[v.s] || !Number.isInteger(v.w) || !Number.isInteger(v.s)) return null;
  return { n: cleanName(v.n), by: cleanBy(v.by), w: v.w, s: v.s, cells: Array.from(v.cells) };
}
const pack = s => s ? btoa(String.fromCharCode(...new TextEncoder().encode(s))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '') : '0';
const unpack = s => s === '0' ? '' : new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0)));
// 曲 → 文字。 1.音色と はやさ.16こま(2文字ずつ).題名.作った人.たしかめ 。音が 1つもない曲は null
function encode(song) {
  const o = clean(song); if (!o || !count(o.cells)) return null;
  const s = `1.${o.w}${o.s}.${o.cells.map(m => m.toString(16).padStart(2, '0')).join('')}.${pack(o.n)}.${pack(o.by)}`; return `${s}.${C.sum(s)}`;
}
// 文字 → 曲。おかしな所が1つでもあれば null。書きなおして おなじになる形だけ 開く
function decode(code) {
  const m = typeof code === 'string' && code.length <= LINK ? /^1\.([0-2])([0-2])\.([0-9a-f]{32})\.([A-Za-z0-9_-]{1,60})\.([A-Za-z0-9_-]{1,60})\.[0-9a-z]{2}$/.exec(code) : null; if (!m) return null;
  try { const o = { n: unpack(m[4]), by: unpack(m[5]), w: +m[1], s: +m[2], cells: m[3].match(/../g).map(x => parseInt(x, 16)) }; return encode(o) === code ? o : null; } catch (e) { return null; }
}
// おまかせ の決まり:
//  ・4こまを 1まとまりに、和音(ドミソ・ラドミ・ファラド・ソシレ)を 1つずつ。さいごは かならず ドミソ
//  ・まとまりの はじめは 和音の 2音。1こめと 3こめは 和音の音。あいだは となりか 2つ先の音(ときどき 休み)
//  ・つぎの音へは 大きく とばない。さいごは ド で おわって、16こまめは 休み
const CH = { C: [0, 2, 4, 7], Am: [0, 2, 5, 7], F: [0, 3, 5, 7], G: [1, 4, 6] };
const WALKS = [['C', 'Am', 'G', 'C'], ['C', 'F', 'G', 'C'], ['Am', 'F', 'G', 'C'], ['C', 'G', 'F', 'C']];
function auto(rand = Math.random) {
  const pick = l => l[Math.min(l.length - 1, Math.floor(rand() * l.length))], walk = pick(WALKS), cells = empty(); let last = pick([2, 4]);
  walk.forEach((name, bar) => { const chord = CH[name], near = (l, far) => { const o = l.filter(r => r !== last && Math.abs(r - last) <= far); return o.length ? o : [l.reduce((a, b) => Math.abs(b - last) < Math.abs(a - last) ? b : a)]; };
    for (let i = 0; i < 4; i++) {
      const at = bar * 4 + i;
      if (bar === 3 && i >= 2) { if (i === 2) { last = last >= 4 ? 7 : 0; cells[at] = 1 << last; } continue; }
      if (i % 2 === 0) { const below = t => chord.filter(r => r <= t - 2), top = pick(near(i ? chord : chord.filter(r => below(r).length), 4)); last = top; cells[at] = 1 << top; if (i === 0) cells[at] |= 1 << pick(below(top)); } // 2音めは 下に かさねる
      else if (rand() < .75) { last = pick(near([0, 1, 2, 3, 4, 5, 6, 7], 2)); cells[at] = 1 << last; }
    } });
  return cells;
}
// sound.js の tune() に わたす形
function music(song) { const w = WAVES[song.w] || WAVES[0]; return { b: (SPEEDS[song.s] || SPEEDS[1]).b, w: w.w, v: w.v, l: w.l, notes: song.cells.map(m => rowsOf(m).map(i => MIDI[i])) }; }
// きく: ゲームの曲。「行ったことがある」は いまある記録(いちばん深い階 best・大魔王 cleared)だけで 決める
const deep = f => m => (Number(m.best) || 0) >= f;
const TRACKS = [
  { k: 'title', n: 'タイトル', d: 'はじまりの 曲', ok: () => true }, { k: 'village', n: '冒険の村', d: '日なたを のんびり', ok: () => true },
  { k: 'area1', n: '床下', d: '1〜5階', ok: deep(1) }, { k: 'area2', n: '台所の裏', d: '6〜10階', ok: deep(6) }, { k: 'area3', n: '屋根裏', d: '11〜15階', ok: deep(11) },
  { k: 'ura', n: 'うらの我が家', d: '16〜20階', ok: deep(16) }, { k: 'dream', n: 'ゆめの我が家', d: '21〜30階', ok: deep(21) }, { k: 'memory', n: 'おもいでの我が家', d: '31〜40階', ok: deep(31) }, { k: 'future', n: 'これからの我が家', d: '41階から先', ok: deep(41) },
  { k: 'boss', n: '主との たたかい', d: '5階ごとの主', ok: deep(5) }, { k: 'boss2', n: '本気の 主', d: '主が 本気になった時', ok: deep(6) },
  { k: 'ending', n: 'エンディング', d: '我が家へ帰る道', ok: m => m.cleared === true },
];
const tracks = meta => TRACKS.map(t => t.ok(meta || {}) ? { k: t.k, n: t.n, d: t.d, open: true } : { n: '？？？', d: 'まだ 行ったことがない 場所の曲。行けば 聞けるように なるよ。', open: false }); // 閉じた曲は 名前も しるしも わたさない
const api = { COLS, ROWS, CHORD, NAME, KEEP, LINK, DEFNAME, NOTES, MIDI, WAVES, SPEEDS, CH, rowsOf, okMask, empty, blank, count, cleanName, cleanBy, toggle, clean, encode, decode, auto, music, tracks };
root.DungeonOrugoru = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
