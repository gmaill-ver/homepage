// 形勢判断の練習: 局面を見て、どちらがよいかを答える。judge.html とテスト(node)で使う。
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined';
const { Game } = isNode ? require('./engine.js') : root.Shogi;
const RANKS = { e: ['やさしい', '駒の損得がはっきり'], m: ['ふつう', '駒の損得だけでなく、玉や働きも見る'], h: ['むずかしい', '駒の数だけでは決まらない'] };
const CHOICES = [[1, '先手がよい'], [0, 'だいたい互角'], [-1, '後手がよい']];
const PART = { mat: '駒の損得', king: '玉の安全', act: '駒の働き' };
const NAME = ['', '歩', '香', '桂', '銀', '金', '角', '飛'], POINT = [0, 1, 3, 4, 5, 6, 8, 10]; // 駒の点(目安)。成った駒は、成る前の駒で数える
const EDGE = 3; // この点より差が小さければ「ほとんど同じ」

// [番号(はじめの字がむずかしさ), 正解(1=先手 0=互角 -1=後手), 平手の始めからその局面までの手(1手を36進数の3文字)]
const LIST = [
  ['e01', -1, '6km16q6a03h64oo32u6ob2kn5302s36rw1dy4sg3oc56l4kl4l34ju6de5hu46r6d36dm7h45kg3ou11u36fcqyjwr0016cl6d46dl6l46hh2tu6386z2'],
  ['e02', 1, '6ry0w05301hi5zj1ai6kq0ls6va1dx4s916q4oo2oi5l507746r0i74vu1s16a03dl6yt32u7uu3z33w02s33zl3yl5s22vo4l31l23p446geg51s934k53o7r81amdun17140i0as4sg0zm4ze3ai2j934k33c3353zm1b31ll1l934n5hx'],
  ['e03', -1, '5a61dy4l313e3ou2vo6kq1z56ry16z7r82z96rw3a066o0wc4vu2dj7kb16q4hi3o45s242g4sa3rx3sg4pe4rq3vi3zk32u6odi795l5i7j5kw4pe2501ac6k83z3'],
  ['e04', 1, '4hi1hh5301dy6kq3a04zf3dl7cw16q6rq1ac4l30el6ob32u6vi2vo7gs49u4vu3z35zj5633zl62c62t3yo4wi2eg5a63h64ak36g5e22e8f1n2dj6d2'],
  ['e05', 0, '6kq13e6ry16q5a60zv66n13e4dx3dl4hi32u5e10775300w04vu1dx4oo1hi46r2oi3ai2hb6va0as4zf0zv56l2vo4362s34l31s15kw1oo5z903u6d40sw6ob0eb5302z93ou3oc6ur3vi'],
  ['e06', 1, '6oc1dy4hi36f7kd2oi4s942o56l16q6kq1s16rn3a03w02dj7no3o24l34yx4zf2z92zr5k55kw1ab6ry'],
  ['e07', 0, '4oo1hm6va16r72o2s356l2oi6ry36f4hi1e73sf1s05l50zm5301ad5zj42o4vu4yx6od0as4zf4y65vo0j66rp1vu4l31dy4423h66kr2kw36x1lm7gs0ed4ac32u7k31oo6h613n7cw2z96nv0lg2w62vo5hd1z5'],
  ['e08', -1, '6ry1364zf1ad4s92z96oc16r4oo3h66va2kn7r93a06h70as7kd2oi4l30w05kx2316a032u3sf1dy6kj3kr75s3686go3vi4361ls7gi4rr4vu2z95vo4695303ry46r1ak5l44o675k36f18y16r6kq42o5zj3dl7cy49u7ny'],
  ['e09', -1, '6ry1ai4hi16q4l32s36kq1376oc2z95a60as72o07f3l93h67k30ed4oo1hp5e13a01mo1l21xz136hhv5hz3sfhbr4z52306ob4kv56l2oi2p02o04ia4gr2w62vp4dx4df4ef4co5hu3se4l34km6va'],
  ['e10', 0, '6vi1ac6rx32u6oc0wa56l16x4ac2oi6kr3a07gi2vo7kb1366a02dj75s3kr7np1dy7gj3rx6od4694l326m62u3h64s91z56yl36f5a62z962u0eb56l1s04vu1dw6ks2s36h60b06dk0774zf42o4360ls3w03vi'],
  ['e11', 1, '6ry3h64oo1hi72o16y5kw1364s91oo4l41dx6a03dl6oc49u3w02oi7kb2s35ke1ak7r832u7gj2kn6kq3kr6rx3z36va4vc6o40i66ryiep5s24wi4ze1s05301e55z80774s836f34i1ad3sg2a62sm0i756l0sw3zm1vv7q442o4l30aq4ac3a04su49m6yk5hu5762dz7d7iep5s36d36dh4h04ac'],
  ['e12', 0, '6ry1dy6kq2s37r81ac53036f72o32u4hi2vo5e026m5zj1z56ry3rx46r1714zf2oi6od0ed4363oc75s3z37uu1367nz3h64s94df7yl2ru5a659o5af2mq7o02zg5oj1ab5vo0w07yl0as56l0eb4eq'],
  ['m01', 1, '4hi3dl5a616q4zf1dx5302z96h62s346r49u66n56356l1vu5ds3vi6oc3h672e1am6vb0w07kb1e54am1am6rn3oc6yt1037cm1dy66o2vo6ks07g72e16s3l90em7k41z56dm3rx6o232u6rw3z36kj0ls7gi1l26ob1375ds0ls4oo26e3sm45yd9i5625zm4kl0p22xe4l3'],
  ['m02', -1, '6kq0wa72e16r4l31366ry2s35301ad5zj32u6a01dy46r0as4oo0lq6yv1oo6va0zt5l51vu4hi0w03sf3dl7r92z95a60sw72o1033l936f6od3h65dr2kx6vi3z34hi1dy7r922z4zf26m4361l47ny42o43g36e7r832t5024685vx52i6rfipf2p02oi4dx4df4vu3kr3zl5z17no42n4364h01jp5si5s26s26re6rg6ry6vp7yl638dcfkl91l3'],
  ['m03', 1, '4s91hh6va3a04oo1dy3sf16q6yt0lr6rx0hy6vi2dj5l52oi6a01s14hi2s36h63o256l49k3p4iln5zj3oc72e3684es4kl4l353of58jeb6rw1n63dl55s5ds3kr2fo1hhdco4h07cm1oo0sn76e49u3783f82dr43g3dk3e35786yv2hc1oojhw6va3dl5hd6hh6h73mc4hr5gk5hd79k27d26k2j87d5cod4rk539jsg3ar6386z96hj2ox4085064yw4zff5t62u1p5efv1370w01vu1w27kl7k46oi6rw1vv06009g0750d2cqq2oj'],
  ['m04', -1, '6o61dy4vu3a04hi3dl6ry3h63zl2z95e02oi6kq1s13l93kr4l34693li2qa2p01371sr1s03bo2kwe1t1dx7cw5hw5ea6z76dmkhy6h72s34s916z5s452i5303ki72oi045e14ic5hdizx6d34ia2qc0wa1jpi0ddcf6d21xw1361ua1s93ma1w23tg1sj0sn6gw5oi5kx4vt5p06rw7h369vi4r75r5ee6od6z3dnf5zm7rn00i00a6d37ns72e7a079c79p6zc7no6d27gp'],
  ['m05', 0, '6kq1366ob1ac4l32vo4s93dl6ry0w03ou0el4hi1dy4vu3a05s42s32sl2ru4lu4kc7cyi3y6rx0777nw16q5300az3w01z55e13v84zei7b5kw5jk6dw3h65yqhfc72e5kn6kq1oo5ky5kg1y05hugb7j072w52tu5jx75s6d44b76yk3872tci743a4'],
  ['m06', 1, '6kq2s37cy36f6kq3dl6a03oc6ry2ru7d716q4s92vo72e1oo4zf3h67gs4kl4l34kc6h64ry11u5hu7cw6d36dm5hu5hd1z5cqy1dy4on4z40015hu75s'],
  ['m07', -1, '4s93a04oo1dy6ry16q4vu2dj6od49k56l1ac5kwiln5zj4696kq52i4ak0el3bo0ls62u3dl3w01ooe1t1dxdh449u1oo4t05s356356lilv5z84b64ac3f646j0i64sa6382fn1dye541hh5sl2fn3bmkl92kx0urf1d2ko1i00lq0lr1abe5m0as0i70ek6yk72o7raisa53o3iv3eb0ir0hy16s6re6ym5s27vc1dx1e553r47m4377rae5e1hq0ra6vi7rn6rp6rede771l6x343r5sk5s47ra6ks6vi6s36dx'],
  ['m08', -1, '6oc3h66kq16y7cw2z96ry2s37k31dy4l323056l2oi6ob1s07gs32u6a02vo72o3rx6va16s7kb3vi7r93a053026m5a63685z82dj7gs1zp7kb42g4ac5yh5zj6hh'],
  ['m09', 0, '6ry1dy6kq16s4vu3a04hi0em3l94695s41ad4s92z97cy2316od1364oo0wa5kw1ac5e01oo4hi2s33sf2ds5a60t46d42dk5kw36g6re2vo2w63dl2p02oi3w02vp37c36f1g76af6h63kr76a0i5d8u5le5l51dx0p24pe6a05kf5kx4h01oni0d4pf5h22wf5kn13x1370k62a621h1z56he5oz66vk3d7gs4sz7kb6l26kj6k87nw6ol6vh7o57r93vi1dx1cm1am1av2xg0ek'],
  ['m10', 1, '56l16q6kq0w06ob1ab4vu1dx6rw3a072o2s353036846r4694zf2dj7k40i643642g6rq52i43o55s6ry36f4a1jec6rn6hh6af'],
  ['h01', 0, '6kq32u4hi16q4vu3h65a62ko56l2oi5301s146r13e66n4df4am59o6va0zv2ln2kw5ao4eq4dx3dm4s94de5393844z753n6ry5641qq1l27yr4eq4oo46s4363a05zm4v4ey1je96rx5yr5z8'],
  ['h02', 0, '6h63dl6va16q5a61dy6o53h66ry2vo66n2kn56l2s36kj1z56ob3a07gh3oc4vu2oi4oo36f53032u4s942o5oi3685z83v86k94kl3w0izk6dei3y6kg6du387jwgdgg7d52fo7gq7gs5lg7kb1ad383jw8dco4jue1s1e52fp4oee1k1dw1l4jzj7h25l66he4l42kw7610m21am4jq4l31js2a5d8v0eb2zr2z946r46945i1av42y'],
  ['h03', 1, '6kq2s36rq1dy5301ab56l2oi4ac2z95zj1s16vi2vo43g36f3e33dleuh26m2j60ls46r53o6o41dye8pjlf0pc1oo1l33h61ow7ye2kx53n5zn5yr5z93pv6h749u3h642o4pg16q2j63rx6yk7v4e8p4o64oo6z36yr5zo6rx7rp4aujf26rw53q'],
  ['h04', -1, '4oo2oi6ry2z94vu16q4zf3kr5l50wa5302vo6oc1s14hi3a06kq3o23l91hi6va32u2p0i795ky05w3pw1z52051zgefv1ah1w2jr475s3pw4s83mb5ea5d02501dw6dkiwm5vo6db1zni792vo6he2zh16r40j5hc33c28ieu726k27226l3121au3sf6ky6krk015s20cz6rn22r23i0wd2qa2o93ma3kr4ia4h05kgi6o28k0ed6odiwd4t13lk3wz6ky2w6k3m76a75r4ia4h0en11ci17816s17926leqv4es57a3h65a60cy1ak0lq26t0k50i50i74dx4df2ae1g236f4pe5ea5e04eo4co4dw'],
  ['h05', 0, '6ry3dl4l31hm4zf2z96kq1ab6od32u4oo26l3sf1au56l1e73ou16q5l52oi5303h65zj2ko43g36f2sl2s3f1l2dj11u4pg7cw1s1cqy42o0014yx72oj736kr2j9'],
  ['h06', 0, '6kq16q6ry3dl5302z94l33h66od1dy4s92kn56l4df5zj3a04oo2oi4hi32u5e13vi5a61s14dx4r44sg4rr3hoib45oj4sy4vtib4f8j6k96ks6dx1nb38736836f4t35ds5e03103744v24vu2fq6cg6af43gi4ff282dq2c41dwf1l2dq24y5dj17916y6o22ag1qq4t07nn4hi7kb72q72o5p37rh1oo1p6hixf9j4kt']
];
const read = s => s.match(/.{3}/g).map(x => parseInt(x, 36));
const PROBLEMS = LIST.map(([id, ans, kifu]) => ({ id, rank: id[0], ans, kifu }));
function build(p) { const g = new Game(), moves = read(p.kifu); for (const m of moves) g.play(m); return { g, moves }; }

const sq = i => [i / 9 | 0, i % 9], dist = (a, b) => Math.max(Math.abs(sq(a)[0] - sq(b)[0]), Math.abs(sq(a)[1] - sq(b)[1]));
// 駒の損得: 盤と持ち駒を合わせた数。more[0] は先手のほうが多い駒、more[1] は後手のほうが多い駒。point は先手から見た点の差
function material(g) {
  const n = [Array(8).fill(0), Array(8).fill(0)];
  for (let s = 0; s < 2; s++) for (let t = 1; t < 8; t++) n[s][t] = g.hand[s][t];
  for (const p of g.board) if (p && Math.abs(p) !== 8) n[p > 0 ? 0 : 1][Math.abs(p) & 7]++;
  const more = [[], []]; let point = 0;
  for (let t = 7; t >= 1; t--) { const d = n[0][t] - n[1][t]; if (d) more[d > 0 ? 0 : 1].push([t, Math.abs(d)]); point += d * POINT[t]; }
  return { n, more, point };
}
// 玉の安全(side は玉の持ち主: 1か-1): 玉から2マス以内の、守りの駒(金・銀・成った駒)と、相手の駒
function safety(g, side) {
  const k = g.king[side > 0 ? 0 : 1], guards = [], foes = [];
  g.board.forEach((p, i) => {
    const t = Math.abs(p); if (!p || t === 8 || dist(i, k) > 2) return;
    if (p * side < 0) foes.push(i); else if (t === 4 || t === 5 || t > 8) guards.push(i);
  });
  const hand = [2, 3, 4, 5, 6, 7].reduce((a, t) => a + g.hand[side > 0 ? 1 : 0][t], 0); // 相手の持ち駒(歩はのぞく)
  return { king: k, guards, foes, hand, danger: 2 * foes.length - guards.length + (foes.length ? Math.min(3, hand) : 0) };
}
// 駒の働き: 成った駒、持ち駒(歩はのぞく)、相手の玉から3マス以内にいる駒
function activity(g, side) {
  const k = g.king[side > 0 ? 1 : 0], pro = [], near = [];
  g.board.forEach((p, i) => { if (p * side <= 0 || Math.abs(p) === 8) return; if (Math.abs(p) > 8) pro.push(i); if (dist(i, k) <= 3) near.push(i); });
  const hand = [2, 3, 4, 5, 6, 7].reduce((a, t) => a + g.hand[side > 0 ? 0 : 1][t], 0);
  return { pro, near, hand, total: 2 * pro.length + hand + near.length };
}
const lean = (v, edge = EDGE) => v >= edge ? 1 : v <= -edge ? -1 : 0;
// 3つに分けて調べる。f は、それぞれどちらがよいか(1=先手 -1=後手 0=ほとんど同じ)
function look(g) {
  const mat = material(g), king = [safety(g, 1), safety(g, -1)], act = [activity(g, 1), activity(g, -1)];
  return { mat, king, act, f: { mat: lean(mat.point), king: lean(king[1].danger - king[0].danger), act: lean(act[0].total - act[1].total) } };
}
// 正解と、調べた数の向きが合うか。合うなら、むずかしさ(e m h)を返す
function rankOf(info, ans) {
  const { f, mat } = info, v = Object.values(f), p = Math.abs(mat.point);
  if (!ans) {
    const mixed = v.includes(1) && v.includes(-1), none = v.every(x => !x);
    if (!mixed && !none) return null;
    return p >= 5 ? 'h' : none ? 'e' : 'm';
  }
  if (!v.includes(ans)) return null;
  if (f.mat === -ans) return 'h';
  if (f.mat === ans && p >= 5 && f.king !== -ans) return 'e';
  return f.king ? 'm' : null;
}

const SIDE = s => s > 0 ? '先手' : '後手';
const pieces = list => list.length ? list.map(([t, n]) => `${NAME[t]}${n}枚`).join('・') : 'なし';
const points = m => m.point ? `${SIDE(m.point)}が${Math.abs(m.point)}点多い` : '点は同じ';
// なぜその答えか。調べた数だけで、1〜2文にする
function explain(info, ans) {
  const { f, mat, king, act } = info, p = Math.abs(mat.point), of = d => Object.keys(PART).filter(k => f[k] === d).map(k => PART[k]).join('と');
  if (!ans) {
    if (!f.mat && !f.king && !f.act) return `駒の損得も、玉の安全も、駒の働きも、大きな差はありません。これからの指し方しだいの、だいたい互角の局面です。`;
    return `${of(1)}では先手が、${of(-1)}では後手がよくなっています。よい所が分かれていて、つり合っているので、だいたい互角です。`;
  }
  const W = SIDE(ans), L = SIDE(-ans), good = of(ans), bad = of(-ans);
  if (f.mat === -ans) return `${bad}は${L}が上なので、${L}がよく見えるかもしれません（駒の点は${L}が${p}点多い）。それでも、ここでは${good}でまさる${W}がよい局面です。`;
  if (f.mat === ans) {
    if (bad) return `${bad}では${L}がよいのですが、駒の得（${W}が${p}点多い）のほうが大きく、${W}がよい局面です。`;
    const rest = ['king', 'act'].filter(k => f[k] === ans).map(k => PART[k]).join('と');
    return `${W}は駒の点が${p}点多く、得をしています。${rest ? `${rest}でも${W}が上です。` : ''}`;
  }
  return `駒の損得はほとんど同じです。${good}で${W}がまさっているので、${W}がよい局面です。`;
}

// 保存: { ok: { 番号: 1(1回で正解) か 2(あとで正解) }, miss: [まちがえた番号], cur: 最後に見た番号 }
function readJudge(text) {
  let s = null; try { s = JSON.parse(text); } catch (e) {} s = s && typeof s === 'object' ? s : {};
  const ok = {}, o = s.ok && typeof s.ok === 'object' ? s.ok : {};
  for (const { id } of PROBLEMS) if (o[id] === 1 || o[id] === 2) ok[id] = o[id];
  const has = id => PROBLEMS.some(p => p.id === id), miss = Array.isArray(s.miss) ? [...new Set(s.miss.filter(has))] : [];
  return { ok, miss, cur: has(s.cur) ? s.cur : null };
}
// 答えた結果を足す。前に正解した印は変えない
function mark(rec, id, right) {
  const ok = { ...rec.ok }, miss = [...rec.miss];
  if (right) ok[id] = ok[id] || (miss.includes(id) ? 2 : 1); else if (!miss.includes(id)) miss.push(id);
  return { ...rec, ok, miss };
}
const api = { RANKS, CHOICES, PART, NAME, POINT, EDGE, PROBLEMS, read, build, material, safety, activity, look, rankOf, pieces, points, explain, readJudge, mark };
if (isNode) module.exports = api; else root.ShogiJudge = api;
})(this);
