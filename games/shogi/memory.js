// 盤をおぼえる: 盤を少しのあいだ見て、どこが変わったかを当てる。memory.html とテスト(node)で使う
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined';
const { GAMES, position } = isNode ? require('./eye.js') : root.ShogiEye;
const LIFE = 3, SHOW = [2500, 250], MOST = 22; // まちがいの数 / 見せる時間(もとの長さと、駒1枚ごと。ミリ秒) / 駒の数の上限
const NAME = ['', '歩', '香', '桂', '銀', '金', '角', '飛', '玉', 'と', '成香', '成桂', '成銀', '', '馬', '龍'];
const row = i => i / 9 | 0, col = i => i % 9, far = (a, b) => Math.max(Math.abs(row(a) - row(b)), Math.abs(col(a) - col(b)));
const place = i => '９８７６５４３２１'[col(i)] + '一二三四五六七八九'[row(i)];
const count = stage => Math.min(3 + stage, MOST); // 段が進むほど駒がふえる
const time = n => SHOW[0] + SHOW[1] * n;
// 段ごとの変わり方: turn=ちがう駒になる gone=消える add=ふえる move=動く side=持ち主(向き)が変わる
const WAYS = stage => stage < 4 ? ['turn', 'gone', 'add'] : stage < 8 ? ['turn', 'gone', 'add', 'move', 'move'] : ['turn', 'gone', 'add', 'move', 'move', 'side'];
// その駒を置いてよいか(行き所のない駒と二歩をさける)。b は、その駒を置く前の盤
function fits(b, p, sq) {
  const t = Math.abs(p), r = p > 0 ? row(sq) : 8 - row(sq);
  if ((t === 1 || t === 2) && r === 0 || t === 3 && r < 2) return false;
  if (t === 1) for (let i = col(sq); i < 81; i += 9) if (i !== sq && b[i] === p) return false;
  return true;
}
function build(stage, rnd = Math.random) { // { before, after, way, ans: 正解にするマス, see: 見せる時間 }
  const pick = a => a[rnd() * a.length | 0], n = count(stage);
  for (;;) {
    const i = rnd() * GAMES.length | 0, len = GAMES[i].length / 3, { g } = position(i, 16 + (rnd() * (len - 16) | 0));
    const all = []; g.board.forEach((p, sq) => { if (p) all.push(sq); }); if (all.length < n) continue;
    const mid = pick(all), near = all.map(sq => [far(sq, mid) + rnd() * .9, sq]).sort((a, b) => a[0] - b[0]).slice(0, n).map(x => x[1]); // ひとかたまりの駒だけを残す
    const before = new Int8Array(81); for (const sq of near) before[sq] = g.board[sq];
    const after = Int8Array.from(before), way = pick(WAYS(stage)), sq = pick(near), p = before[sq], s = Math.sign(p), t = Math.abs(p);
    let ans = [sq];
    if (way === 'gone') after[sq] = 0;
    else if (way === 'turn') { if (t === 8) continue; after[sq] = 0; const to = [1, 2, 3, 4, 5, 6, 7].filter(x => x !== t && fits(after, x * s, sq)); after[sq] = pick(to) * s; }
    else if (way === 'side') { if (t === 8) continue; after[sq] = 0; if (!fits(after, -p, sq)) continue; after[sq] = -p; }
    else {
      const room = []; for (let q = 0; q < 81; q++) if (!before[q] && (way === 'move' ? far(q, sq) <= 2 : near.some(x => far(x, q) === 1))) room.push(q);
      if (way === 'move') { after[sq] = 0; const to = room.filter(q => fits(after, p, q)); if (!to.length) continue; const q = pick(to); after[q] = p; ans = [q, sq]; }
      else { if (!room.length) continue; const q = pick(room), side = rnd() < .5 ? 1 : -1, to = [1, 2, 3, 4, 5, 6, 7].filter(x => fits(after, x * side, q)); after[q] = pick(to) * side; ans = [q]; }
    }
    return { before, after, way, ans, see: time(n) };
  }
}
function tell({ before, after, way, ans }) { // 何が変わったかを文で
  const a = ans[0], b = ans[1];
  if (way === 'gone') return `${place(a)}の${NAME[Math.abs(before[a])]}が、消えました`;
  if (way === 'turn') return `${place(a)}の${NAME[Math.abs(before[a])]}が、${NAME[Math.abs(after[a])]}に変わりました`;
  if (way === 'side') return `${place(a)}の${NAME[Math.abs(after[a])]}の向きが、変わりました`;
  if (way === 'add') return `${place(a)}に、${NAME[Math.abs(after[a])]}がふえました`;
  return `${place(b)}の${NAME[Math.abs(after[a])]}が、${place(a)}へ動きました`;
}
// 保存: { best: いちばん多く当てた数, last: [{ t, n }] }
function readMemory(text) {
  let s = null; try { s = JSON.parse(text); } catch (e) {} s = s && typeof s === 'object' ? s : {};
  const ok = n => Number.isInteger(n) && n >= 0 && n < 10000;
  return { best: ok(s.best) ? s.best : 0, last: (Array.isArray(s.last) ? s.last : []).filter(x => x && x.t > 0 && ok(x.n)).map(x => ({ t: x.t, n: x.n })).slice(-20) };
}
const api = { LIFE, MOST, NAME, count, time, WAYS, fits, build, tell, readMemory, place };
if (isNode) module.exports = api; else root.ShogiMemory = api;
})(this);
