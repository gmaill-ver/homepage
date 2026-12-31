// にもつはこび(あそび小屋): たるを おして、ぜんぶ 目じるしへ。ui.js とテスト(node)で使う
(function (root) {
'use strict';
// # かべ / . 目じるし / $ たる / * 目じるしの上の たる / @ 人 / + 目じるしの上の 人。best は たるを おす回数の いちばん少ない数(総当たりで たしかめた)。idは 記録に使うので 変えない
const PUSH = [
  { id: 'p01', n: 'はじめの一歩', best: 3, s: '######/##@ ##/###$ #/#.   #/######' },
  { id: 'p02', n: 'まわりこんで', best: 4, s: '#####/#@  #/#   #/# $##/#. ##/#####' },
  { id: 'p03', n: 'かべぎわ', best: 5, s: '######/#@ ###/#  $ #/#    #/####.#/######' },
  { id: 'p04', n: 'ひろい へや', best: 6, s: '#######/####@ #/# $   #/#     #/##.  ##/#######' },
  { id: 'p05', n: 'ふたつの たる', best: 5, s: '######/#.# ##/#. $@#/# $ ##/#   ##/######' },
  { id: 'p06', n: 'すみっこの 目じるし', best: 6, s: '######/##@###/#.$  #/#  $ #/#.  ##/######' },
  { id: 'p07', n: 'せまい とおりみち', best: 6, s: '#######/#..  ##/# #$$@#/# #   #/#######' },
  { id: 'p08', n: 'おくの たな', best: 8, s: '######/#.  .#/# $$##/##@  #/##   #/######' },
  { id: 'p09', n: 'むこうがわへ', best: 8, s: '#######/#@##  #/# $ $ #/#.   .#/#######' },
  { id: 'p10', n: 'さきに どっち？', best: 9, s: '######/#@   #/#  $ #/### $#/#.  .#/######' },
  { id: 'p11', n: 'まがりかど', best: 10, s: '#######/# .  ##/##. $##/#@$   #/###   #/#######' },
  { id: 'p12', n: 'いったん どける', best: 11, s: '#######/#@ $. #/#  $  #/# . ###/##    #/#######' },
  { id: 'p13', n: 'のぼって おりて', best: 12, s: '#######/###@.##/# #   #/#  $  #/#  $. #/#######' },
  { id: 'p14', n: 'よこから おす', best: 15, s: '#######/##@#  #/# $   #/#. $  #/#. #  #/#######' },
  { id: 'p15', n: 'みっつの たる', best: 8, s: '#######/#.   ##/#  .$##/#$  $+#/#   ###/#######' },
  { id: 'p16', n: 'はしらの まわり', best: 9, s: '######/## #.#/#@$  #/# #  #/# *$ #/# # .#/######' },
  { id: 'p17', n: 'ならべかえ', best: 10, s: '######/# . ##/# .. #/# $  #/# $$##/##@  #/######' },
  { id: 'p18', n: 'まんなかの かべ', best: 11, s: '######/# #+##/#  * #/##   #/# $$ #/#  . #/######' },
  { id: 'p19', n: 'いききの みち', best: 12, s: '#######/##@ # #/##  * #/#. $  #/#  *  #/#######' },
  { id: 'p20', n: 'じゅんばんが だいじ', best: 14, s: '######/#@   #/#..$ #/#  $.#/# #$ #/# #  #/######' },
  { id: 'p21', n: 'もどして すすむ', best: 15, s: '#######/#  #  #/##    #/#@**  #/#.$   #/#######' },
  { id: 'p22', n: 'ぐるりと ひとまわり', best: 17, s: '#######/##@ .##/##  . #/#.$$  #/#  $ ##/#  #  #/#######' },
  { id: 'p23', n: 'くらの ばんにん', best: 24, s: '#######/##@   #/###$$##/#  $  #/# # . #/#..   #/#######' },
  { id: 'p24', n: 'くらの ぬし', best: 23, s: '#######/#  *  #/# .   #/#. $###/#  $@ #/# #   #/#######' }
];
const DIR = { up: [0, -1], left: [-1, 0], right: [1, 0], down: [0, 1] };
// 盤 { w, h, wall: [], goal: [], box: [たるのマス], p: 人のマス, n: おした回数 }
function room(q) {
  const l = q.s.split('/'), w = l[0].length, a = l.join(''), at = c => [...a].map((x, i) => c.includes(x) ? i : -1).filter(i => i >= 0);
  return { w, h: l.length, wall: at('#'), goal: at('.*+'), box: at('$*'), p: at('@+')[0], n: 0 };
}
// 1歩 すすむ。うごけない時は null。前の盤は 書きかえない
function step(r, dir) {
  const d = DIR[dir]; if (!d) return null; const v = d[0] + d[1] * r.w, a = r.p + v, b = a + v; // まわりは ぜんぶ かべなので、はしは こえない
  if (r.wall.includes(a)) return null;
  const i = r.box.indexOf(a); if (i < 0) return { ...r, p: a };
  if (r.wall.includes(b) || r.box.includes(b)) return null;
  const box = [...r.box]; box[i] = b; return { ...r, p: a, box, n: r.n + 1 };
}
// たるを おさずに そのマスまで 行く道(向きの列)。行けない時は null
function path(r, to) {
  const from = new Map([[r.p, null]]), q = [r.p];
  for (const a of q) { if (a === to) break; for (const k in DIR) { const b = a + DIR[k][0] + DIR[k][1] * r.w; if (!from.has(b) && !r.wall.includes(b) && !r.box.includes(b)) { from.set(b, [a, k]); q.push(b); } } }
  if (!from.has(to)) return null; const out = []; for (let a = to; from.get(a); a = from.get(a)[0]) out.unshift(from.get(a)[1]); return out;
}
const done = r => r.box.every(b => r.goal.includes(b));
// もう うごかせない すみに 入った たるが あるか(目じるしの上は のぞく)
const stuck = r => r.box.some(b => !r.goal.includes(b) && (r.wall.includes(b - 1) || r.wall.includes(b + 1)) && (r.wall.includes(b - r.w) || r.wall.includes(b + r.w)));
const api = { PUSH, DIR, room, step, path, done, stuck };
if (typeof module !== 'undefined') module.exports = api; else root.DungeonPush = api;
})(this);
