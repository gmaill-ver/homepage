// 勝ち切る練習: 優勢な局面から始めて、コンピュータ(強さ60)に最後まで勝つ。finish.html とテスト(node)で使う。
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined';
const { Game } = isNode ? require('./engine.js') : root.Shogi;
const LEVEL = 60, MAXN = 120; // 相手の強さ / 始めてからこの手数で終わらなければ、勝ち切れなかったことにする
const RANKS = { e: ['やさしい', '大きく優勢'], m: ['ふつう', 'はっきり優勢'], h: ['むずかしい', '少し優勢'] };
// [番号, はじめの局面までの棋譜(1手を36進数の3文字で書いたもの)]。どれも指す番の側が優勢
const STARTS = [
  ['e1', '4vu2s34oo3oc5kw16q6o61dw3zl1hq6kq1e74hi36f5e10eb6ry2vo3lk3a05301am4s92oi5k42z95zj3dl56l2dj33c42o4031z55a649u43g42g42w5632j62ds27326k4a14wk5630w066o34i44436geuh27462cj756kr5797ul6z66z3it03eu40j5si1ee3aa1902fp2a51eg39z0i60hw28n7a06oc6dxgt22ht42y1i178p79c25413e2tw1ad2c62a5dr057bemt6hi'],
  ['e2', '4oo3a056l36f6ry1e24vu16s6ks13g6gy42o6khiz46dm1ad5kw4yx6od4696h71713zl0zm7cx07f4zf4y65vo4364s85024vv1ex5l52oi5w23kr5rk5v65v51jr3x32dj7gi42g6ka2z9e5j1hi0nr0i71dy1dx5024h04hi6aa6a04g04hr6afdkd7rr0zt0zm72e5sj6rni4f6hh6gn6h66397nojp97rh7uv4367rj5s276g7cx5hw6kajzr7cy5sm2xg2vo2qcfd46nv6re3832c23ma3kr0k87km6h74lw5hd4ia6dm6o43p46hh5kn'],
  ['e3', '4vu2s34oo3oc5kw16q6o61dw3zl1hq6kq0eb3sf1e74s80w06ry1vu72o1hi5a63h65l52z95302ko5zj3a043g0sw33c4qweu70lq4s907g2ae16q1hz1hi15h5si5s32s303v10c'],
  ['e4', '4oo3a04s92s36km16q6rw1dw6v81hq6yt0eb3w032ue9s1lb6ob1hh6va4695l50hw6rx2vo7np3h66h626k5072z92zr447eqm6216vi5oy5ohji56v840l3zm3z309j0waete57b'],
  ['m1', '4oo3a04s92s36km16q6rw1dw6v81hq6yt1ab5l54693w01e75a60ek6vh1hh72o2dj56l42g6ry3yo7ra3oc4vu36w4zfill5z852i53055s62b46s5z94kl4l35hu2fm2dr53mj0746r5sn7nyj7e6kq7a06odjt53bo1hq5vg4sz5zj7go7gj6hi6obj746rn5kx43g'],
  ['m2', '4oo2s356l3oc5kw3a06dm1hh6h7i6o5kw16q6ry0hw4ac1ab6kh2dj4vu2z97gi36f6k83x36va4o76h749k5ky3vz6yt3dl56u0ek40n1oo2zs2ru3ry3305s42vo2sm2zj5302oi21e17i4s933b6ks0zw3zl2andqs'],
  ['m3', '4oo3a056l36f6ry1e24vu16s6ks13g6gy3h66kh2kw5s42a63sf3dl3zl16z4ac49u4au3f66y31dy4b649u4au1n66od1ad4zf0el3f62dj563469f4y2hcf5g4df0pl1370sn49k'],
  ['m4', '4oo3a04s92s36kq3oc5kw16q5oi1ab6h72dj6kh2vo6nt1dy5302z95zj32u6ry3z372e36f5a63h67gj42o6d41z56ob4kl4l34ju6gy4oe5kx5hu7cw3sf66f3o44pej073sfi790600d2cn5'],
  ['h1', '56l2s34ac3oc6h71hh3e33dl3eu2j66xu1ai6kq1dy4au0zx6ry3h63f62knf4y49m1i12kw0k616s1dx63c7rh4kl4l3htp1n93dm0sw4l05hv5gu5hdi2y7cy6hi6h66d32jc4degwp6gw7h279d5a63f63hn6hh7dgk017nw7614dx7gq3dv'],
  ['h2', '4oo3a04s92s36km16q6rw1dw6v81hq6yt0wa3w03dle9s1l21xz1abdjn0w01204476h6j3d6h72fr5l54t1cqyi7k44436g5kxi746rm36f6dz5o827d26k0w15rt1s905w1024wk'],
  ['h3', '4oo3a04s92s36km16q6rw1dw6v81hq6yt0ek6ob1ab3w0iz46dm4695kw1dx6vh36f4s80i76a02dj5l542o4vu1hi1nb1oodg00rb6ry3oc7ra2vo56l1z56yt4kl4l34ju6du5hu0p40pb3mf1wu5hc2oi4kk3kr5rk1hj3zl3h67k33o43p43o33842qc5kei3pdy81am3lk7djen86kq6ka69j00k4wk7dj6hf3830lh6dyje96ryk0169s6hk5hbiwx6du4lu5kn6db5so6af7r8i3y5h4'],
  ['h4', '4oo3a04s92s36km16q6rw1dw6v81hq6yt1ab3w0469e9s1l26ob0ek6va1e53sf3oc4zf13e5l50zv56l2dj4vu2ru4hi4kl4l34kc6de5hu79c4vi5vn4kx6a00lr5a62su3pu3do15jj076dl5hu5hc7h34l3iiz5vp55u6vi09i']
];
const read = s => s.match(/.{3}/g).map(x => parseInt(x, 36));
const opening = id => { const p = STARTS.find(p => p[0] === id); return p ? read(p[1]) : null; };
// はじめの局面のあとの手 more まで進めた局面。指せない手があれば null
function build(id, more = []) { const g = new Game(); for (const m of [...opening(id), ...more]) { if (g.result() || !g.legal().includes(m)) return null; g.play(m); } return g; }
// 終わったか。winner は勝った側(引き分けと手数切れは0)
const result = (g, n) => g.result() || (n >= MAXN ? { winner: 0, reason: '手数が長いため' } : null);
// 保存: { cur: 今の局面, moves: 始めてからの手, help: ヒントか待ったを使ったか, done: { 番号: [自分の手数, 助けなしなら1] } }
function readWin(text) {
  let s = null; try { s = JSON.parse(text); } catch (e) {} s = s && typeof s === 'object' ? s : {};
  const done = {}, d = s.done && typeof s.done === 'object' ? s.done : {};
  for (const [id] of STARTS) { const x = d[id]; if (Array.isArray(x) && Number.isInteger(x[0]) && x[0] > 0 && x[0] <= MAXN) done[id] = [x[0], x[1] === 1 ? 1 : 0]; }
  const cur = STARTS.some(p => p[0] === s.cur) ? s.cur : STARTS[0][0], ok = s.cur === cur && Array.isArray(s.moves) && s.moves.length <= MAXN && s.moves.every(Number.isInteger) && build(cur, s.moves);
  return { cur, moves: ok ? s.moves : [], help: !!ok && s.help === true, done };
}
// 記録をよいほうに直す: 助けなしが上、同じなら手数の少ないほう
const better = (old, now) => !old || now[1] > old[1] || now[1] === old[1] && now[0] < old[0] ? now : old;
const api = { LEVEL, MAXN, RANKS, STARTS, opening, build, result, readWin, better };
if (isNode) module.exports = api; else root.ShogiFinish = api;
})(this);
