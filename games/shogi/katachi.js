// 詰みの形ずかん: 名前のついた詰みの形を図で見て、最後の1手を自分で指して覚える。katachi.html とテスト(node)で使う
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined';
const { checkers, moveName } = isNode ? require('./ui.js') : root.ShogiUI;
const { parse, write, mirror, game } = isNode ? require('./tsumero.js') : root.ShogiTsumero;
const from = m => m & 127, to = m => m >> 7 & 127;
const TEN = 10, CHOICES = 3;

// 最後に指した金が、相手の玉(上側)から見てどこにあるか。d は「行き先 − 玉」(+9 が玉の前)
const gold = (g, m, list) => g.board[to(m)] === 5 && list.includes(to(m) - g.king[1]) && Math.abs(to(m) % 9 - g.king[1] % 9) <= 1;
// is は「指したあとの盤 g と、その手 m」がその形かを調べる
const SHAPES = [
  { id: 'atama', name: '頭金', yomi: 'あたまきん', about: '玉の頭（すぐ前）に金を打つ形です。玉は前にも、ななめにも逃げられません。', is: (g, m) => gold(g, m, [9]) },
  { id: 'hara', name: '腹金', yomi: 'はらきん', about: '玉の腹（すぐ横）に金を打つ形です。', is: (g, m) => gold(g, m, [-1, 1]) },
  { id: 'shiri', name: '尻金', yomi: 'しりきん', about: '玉の尻（すぐうしろ）に金を打つ形です。玉がうしろ（画面の上）へ下がれないようにする形です。', is: (g, m) => gold(g, m, [-9]) },
  { id: 'kata', name: '肩金', yomi: 'かたきん', about: '玉の肩（ななめ前）に金を打つ形です。', is: (g, m) => gold(g, m, [8, 10]) },
  { id: 'ikken', name: '一間龍', yomi: 'いっけんりゅう', about: '龍が、玉からたてか横に１マスあけた所に来る形です。あいだが空いていても、玉は逃げられません。相手に持ち駒がないので、間に打つ駒もありません。',
    is: g => checkers(g).some(s => { const k = g.king[1], d = s - k; return g.board[s] === 15 && (Math.abs(d) === 18 || (Math.abs(d) === 2 && (s / 9 | 0) === (k / 9 | 0))) && !g.board[k + d / 2]; }) },
  { id: 'ryou', name: '両王手', yomi: 'りょうおうて', about: '２つの駒で同時に王手をする形です。片方を取っても、もう片方が残るので、玉が逃げられなければ詰みです。', is: g => checkers(g).length === 2 },
  { id: 'tsuki', name: '突き歩詰め', yomi: 'つきふづめ', about: '盤の上の歩を１つ進めて詰ませる形です。持ち駒の歩を打って詰ませるのは反則ですが、進めて詰ませるのは反則ではありません。',
    is: (g, m) => from(m) < 81 && !(m >> 14) && g.board[to(m)] === 1 },
  { id: 'setchin', name: '雪隠詰め', yomi: 'せっちんづめ', about: '盤のすみにいる玉を詰ませる形です。「雪隠（せっちん）」はトイレの古い呼び方で、すみのせまい場所にたとえています。', is: g => [0, 8, 72, 80].includes(g.king[1]) },
  { id: 'miyako', name: '都詰め', yomi: 'みやこづめ', about: '盤のまん中の５五で、玉が詰む形です。めったに出ない、めずらしい形です。', is: g => g.king[1] === 40 }
];
const IDS = SHAPES.map(s => s.id), byId = id => SHAPES[IDS.indexOf(id)];

// 1問 = "正解の手 盤 持ち駒"(書き方は詰めろの見分けと同じ。指す前の盤)。各形の1つ目が見本。wip/make67-katachi.js で作る
const DATA = {
  atama: ['3542 9/9/kS7/9/9/9/9/9/9 G', '1622 3k5/9/4+B4/9/9/9/9/9/9 G', '2134 7k1/9/8G/9/9/9/9/9/9 G'],
  hara: ['1366 9/k8/1R7/9/9/9/9/9/9 G', '2134 9/8k/9/7+R1/9/9/9/9/9 G', '3286 9/9/8k/6S2/8+P/9/9/9/9 G'],
  shiri: ['1110 9/7Bk/6+P2/9/9/9/9/9/9 G', '2390 9/9/9/kB7/9/1R7/9/9/9 G', '726 9/5k3/3+R3B1/9/9/9/9/9/9 G'],
  kata: ['4438 7+R1/9/8k/9/9/9/9/9/9 G', '1750 1+B1k5/9/3B5/9/9/9/9/9/9 G', '1238 1k7/9/P8/2R6/9/9/9/9/9 G'],
  ikken: ['1050 6k2/9/5+P2+R/9/9/9/9/9/9 -', '423 1k7/9/1+B7/9/3+R5/9/9/9/9 -', '663 7k1/9/5+R1G1/9/9/9/9/9/9 -'],
  ryou: ['17691 9/k8/2S6/N8/R8/9/9/9/9 -', '18852 9/2S6/k8/9/N8/L8/9/9/9 -', '3235 9/6B1k/9/8+B/8R/9/9/9/9 -'],
  tsuki: ['4524 9/9/7Sk/6+P2/8P/9/9/9/9 -', '3492 +P8/9/k8/9/P+R7/9/9/9/9 -', '3750 3+R5/9/2k6/9/1+RP6/9/9/9/9 -'],
  setchin: ['2261 8k/6R2/9/9/9/9/9/9/9 S', '17297 8k/7LB/9/9/9/9/9/9/9 -', '18457 8k/9/7P1/9/7+R1/9/9/9/9 -'],
  miyako: ['6331 9/9/4+B4/9/4k4/9/5+P3/6+B2/9 -', '6329 9/9/2S6/9/4k4/5R3/3+R5/9/9 -', '6222 9/9/9/5R3/4k4/9/9/3+R5/6+B2 -']
};

function build(id, i, flip) {
  const p = parse(DATA[id][i]), s = sq => sq - sq % 9 + 8 - sq % 9, f = from(p.n);
  const m = flip ? (f > 80 ? f : s(f)) | s(to(p.n)) << 7 | (p.n >> 14) << 14 : p.n;
  return { id, i, own: false, b: flip ? mirror(p.b) : p.b, hand: p.hand, m };
}
// この盤で、指すと詰みになる手の全部
function mates(g) {
  return g.legal().filter(m => { g.make(m); const y = g.inCheck() && !g.hasLegal(); g.unmake(); return y; });
}
// 指したあとの形の名前(当てはまるもの全部)
function shapesOf(g, m) { g.make(m); const out = SHAPES.filter(s => s.is(g, m)).map(s => s.id); g.unmake(); return out; }
function after(q) { const g = game(q); g.make(q.m); return g; }
const sayMove = q => '▲' + moveName(game(q), q.m);

const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// クイズの10問: 全部の形が1回ずつと、もう1問。{ id, i, flip, choices }
function order(rnd = Math.random) {
  const ids = shuffle(IDS.slice(), rnd); while (ids.length < TEN) ids.push(IDS[rnd() * IDS.length | 0]);
  const used = {};
  return shuffle(ids, rnd).map(id => {
    const left = DATA[id].map((_, i) => i).filter(i => !(used[id] || []).includes(i)), i = left[rnd() * left.length | 0];
    (used[id] = used[id] || []).push(i);
    return { id, i, flip: rnd() < .5, choices: shuffle([id, ...shuffle(IDS.filter(x => x !== id), rnd).slice(0, CHOICES - 1)], rnd) };
  });
}
// 保存: { got: 覚えた形, best: クイズでいちばん多く正解した数 }
function readKatachi(t) {
  let s = null; try { s = JSON.parse(t); } catch (e) {}
  return { got: IDS.filter(id => s && Array.isArray(s.got) && s.got.includes(id)), best: s && Number.isInteger(s.best) && s.best > 0 && s.best <= TEN ? s.best : 0 };
}
const api = { TEN, CHOICES, SHAPES, IDS, DATA, byId, build, mates, shapesOf, after, sayMove, order, readKatachi, game, parse, write, checkers };
if (isNode) module.exports = api; else root.ShogiKatachi = api;
})(this);
