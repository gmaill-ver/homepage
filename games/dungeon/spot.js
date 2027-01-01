// まちがいさがし(あそび小屋): 左と右の絵の、ちがう所を 3つ さがす。ui.js とテスト(node)で使う
(function (root) {
'use strict';
const LEN = 6, DIFF = 3, W = 3, TURN = 4; // 絵の組の数 / まちがいの数 / 横のマス / この番目からは 大きくて、さかさまの子も いる(左右は 同じ形の絵が 多くて 見分けられない)
const NEAR = 70, TURNED = 100; // ちがうドットが これより少ない絵は、見分けにくいので 入れかえに 使わない。さかさまにする子は、もっと はっきり ちがう絵だけ
const mix = (l, rnd) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
const far = (a, b) => { let n = 0; for (let y = 0; y < a.length; y++) for (let x = 0; x < a[y].length; x++) if (a[y][x] !== b[y][x]) n++; return n; };
const turned = px => [...px].reverse();
// 問題の列 [{ h: たてのマス, a: 左の絵, b: 右の絵, diff: ちがうマス }]。絵のマスは null(なし) か { id, flip }。pool は 出してよい敵、px(id) は ドット絵の行
function ask(pool, px, rnd = Math.random) {
  const ids = [...new Set(pool)].filter(px), face = ids.filter(i => far(px(i), turned(px(i))) >= TURNED), out = [];
  for (let k = 0; k < LEN; k++) {
    const late = k + 1 >= TURN, h = late ? 5 : 4, all = mix([...Array(W * h).keys()], rnd), diff = all.slice(0, DIFF), a = Array(W * h).fill(null), kinds = late ? ['turn', 'swap', 'gone'] : ['swap', 'swap', 'gone'];
    for (let i = 0; i < a.length; i++) a[i] = { id: ids[rnd() * ids.length | 0], flip: false };
    a[all[DIFF]] = null; if (late) a[all[DIFF + 1]] = null; // まちがいではない、あいたマス
    if (late && face.length) a[diff[0]] = { id: face[rnd() * face.length | 0], flip: false };
    if (late && face.length) for (const i of all.slice(DIFF + 2, DIFF + 4)) a[i] = { id: face[rnd() * face.length | 0], flip: true }; // どちらの絵でも さかさまの子(さかさま＝答え に ならないように)
    const b = a.map(x => x && { ...x });
    diff.forEach((i, n) => {
      const t = kinds[n] === 'turn' && !face.length ? 'swap' : kinds[n];
      if (t === 'turn') b[i].flip = true;
      else if (t === 'gone') b[i] = null;
      else { const l = ids.filter(x => x !== a[i].id && far(px(x), px(a[i].id)) >= NEAR); b[i] = { id: l[rnd() * l.length | 0], flip: false }; }
    });
    for (const i of diff) if (rnd() < .5) [a[i], b[i]] = [b[i], a[i]]; // 左だけに いる・右だけに いる
    out.push({ h, a, b, diff: diff.sort((x, y) => x - y) });
  }
  return out;
}
const api = { LEN, DIFF, W, TURN, NEAR, TURNED, far, turned, ask };
if (typeof module !== 'undefined') module.exports = api; else root.DungeonSpot = api;
})(this);
