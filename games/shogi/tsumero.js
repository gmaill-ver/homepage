// 詰めろの見分け: 「相手が何もしなければ、次に詰ませられる形か」を答える練習。tsumero.html とテスト(node)で使う
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined';
const { Game, matePath } = isNode ? require('./engine.js') : root.Shogi;
const { checkers, moveName } = isNode ? require('./ui.js') : root.ShogiUI;
const TEN = 10, OWN = 3; // 1回の問題の数・「むずかしい」にまぜる「自分の玉」の問題の数
const LEVELS = [{ n: 'やさしい', d: '1手で詰む形か' }, { n: 'ふつう', d: '1手か3手で詰む形か' }, { n: 'むずかしい', d: '3手か5手・自分の玉の問題も' }];
const ANS = [[true, '詰めろ', '（次に詰む）'], [false, '詰めろ', 'ではない']];
const from = m => m & 127, to = m => m >> 7 & 127;

/* ---- 盤の文字 ---- */
// "手数 段/段/…/段 持ち駒"。大文字=攻める側、小文字=受ける側、+は成り駒、数字=空きマス、持ち駒がない時は -。
// 手数は詰みまで(0は詰めろでない)。頭の - は「自分の玉」の問題(出す時に盤を180度回して、攻める側を相手にする)
const LETTER = ' PLNSGBRK';
function parse(text) {
  const [head, rows, h] = text.split(' '), b = new Int8Array(81), hand = [new Array(8).fill(0), new Array(8).fill(0)];
  rows.split('/').forEach((row, r) => { let c = 0; for (const x of row.match(/\+?./g)) { if (x >= '1' && x <= '9') { c += +x; continue; } const ch = x.slice(-1), t = LETTER.indexOf(ch.toUpperCase()) + (x.length > 1 ? 8 : 0); b[r * 9 + c++] = ch === ch.toUpperCase() ? t : -t; } });
  if (h !== '-') for (const x of h) hand[x === x.toUpperCase() ? 0 : 1][LETTER.indexOf(x.toUpperCase())]++;
  return { own: head[0] === '-', n: Math.abs(+head), b, hand };
}
function write(q) {
  const rows = [], ch = v => { const t = Math.abs(v), s = (t > 8 ? '+' : '') + LETTER[t > 8 ? t - 8 : t]; return v > 0 ? s : s.toLowerCase(); };
  for (let r = 0; r < 9; r++) { let s = '', n = 0; for (let c = 0; c < 9; c++) { const v = q.b[r * 9 + c]; if (!v) { n++; continue; } if (n) { s += n; n = 0; } s += ch(v); } rows.push(s + (n || '')); }
  const h = q.hand.map((l, side) => l.map((n, t) => (side ? LETTER[t].toLowerCase() : LETTER[t]).repeat(n)).join('')).join('');
  return `${q.own ? '-' : ''}${q.n} ${rows.join('/')} ${h || '-'}`;
}
// 左右の入れかえと、180度回して攻める側をかえる
const mirror = b => Int8Array.from({ length: 81 }, (_, i) => b[i - i % 9 + 8 - i % 9]);
const turn = b => Int8Array.from({ length: 81 }, (_, i) => -b[80 - i]);
function build(level, i, flip) {
  const p = parse(DATA[level][i]); let b = p.own ? turn(p.b) : p.b; if (flip) b = mirror(b);
  return { level, i, flip: !!flip, own: p.own, n: p.n, ans: p.n > 0, b, hand: p.own ? [p.hand[1], p.hand[0]] : p.hand };
}
// 攻める側の番にした局面(受ける側が何もしなかった、という形)。own なら相手が攻める
function game(q) {
  const g = new Game(); g.board.set(q.b); g.hand[0].set(q.hand[0]); g.hand[1].set(q.hand[1]); g.side = q.own ? -1 : 1;
  g.king = [q.b.indexOf(8), q.b.indexOf(-8)];
  // 局面の番号を、この盤に合わせて作り直す(同じ局面かを調べるのに使う)
  g.h1 = 0; g.h2 = 0; for (let s = 0; s < 81; s++) if (g.board[s]) g.xorBoard(g.board[s], s);
  q.hand.forEach((l, s) => l.forEach((n, t) => { for (let k = 1; k <= n; k++) g.xorHand(s, t, k); }));
  return g;
}

/* ---- 詰まないことの確かめ ---- */
// 攻める側の番で、王手を続けて詰むか。true=詰む / false=何手かけても詰まない / null=調べきれない。同じ局面にもどる王手は、続けられないので詰みではない
function prove(g, left = { n: 60000 }, depth = 31, path = new Set()) {
  if (depth <= 0 || --left.n < 0) return null;
  const key = g.h1 + ',' + g.h2;
  if (path.has(key)) return false;
  path.add(key);
  let out = false;
  for (const m of g.checkMoves()) {
    g.make(m);
    const replies = g.evasions();
    let y = replies.length ? true : from(m) !== 82; // 歩を打って詰ますのは反則
    for (const r of replies) {
      g.make(r); const x = prove(g, left, depth - 2, path); g.unmake();
      if (x === false) { y = false; break; }
      if (x === null) y = null;
    }
    g.unmake();
    if (y) { out = true; break; }
    if (y === null) out = null;
    if (left.n < 0) { out = null; break; }
  }
  path.delete(key);
  return out;
}
// n 手以内で詰むか(受け方を並べる時の目安)
function within(g, n) {
  return g.checkMoves().some(m => {
    g.make(m);
    const replies = g.evasions(), y = replies.length ? n > 1 && replies.every(r => { g.make(r); const z = within(g, n - 2); g.unmake(); return z; }) : from(m) !== 82;
    g.unmake();
    return y;
  });
}
// 詰めろでない局面の「いちばん惜しい王手」と受け方。受け方の少ない王手からえらび、受けたあと詰まないことを確かめた手を1つ返す
// { check, reply: 手(打ち歩詰めで反則の時は null), kind: 'foul' 'escape' 'kingTake' 'take' 'block' } / 王手がなければ null
function near(g) {
  const list = [];
  for (const m of g.checkMoves()) {
    g.make(m);
    const replies = g.evasions();
    if (!replies.length) { if (from(m) === 82) list.push({ m, safe: [], all: 0 }); }
    else list.push({ m, all: replies.length, safe: replies.filter(r => { g.make(r); const y = within(g, 1) || within(g, 3); g.unmake(); return !y; }) });
    g.unmake();
  }
  list.sort((a, b) => a.safe.length - b.safe.length || a.all - b.all || a.m - b.m);
  for (const x of list) {
    if (!x.all) return { check: x.m, reply: null, kind: 'foul' };
    g.make(x.m);
    const k = g.king[g.side > 0 ? 0 : 1], att = checkers(g);
    const kind = r => from(r) === k ? att.includes(to(r)) ? 'kingTake' : 'escape' : att.includes(to(r)) ? 'take' : 'block';
    const proven = n => x.safe.find(r => { g.make(r); const y = prove(g, { n }); g.unmake(); return y === false; });
    const reply = proven(1000) ?? proven(20000), found = reply === undefined ? null : { check: x.m, reply, kind: kind(reply) };
    g.unmake();
    if (found) return found;
  }
  return null;
}

/* ---- 答えと言葉 ---- */
const mark = s => s > 0 ? '▲' : '△';
// 手順の名前。同じ所へ行ける駒がある時は、元のマスを足す
function names(g, moves) {
  let prev = -1;
  const out = moves.map(m => {
    const f = from(m), same = g.legal().filter(x => to(x) === to(m) && (from(x) > 80) === (f > 80) && (x >> 14) === (m >> 14) && (f > 80 ? from(x) === f : g.board[from(x)] === g.board[f]));
    const s = mark(g.side) + moveName(g, m, prev) + (same.length > 1 ? `（${moveName(g, f * 129).slice(0, 2)}から）` : '');
    g.make(m); prev = to(m); return s;
  });
  moves.forEach(() => g.unmake());
  return out;
}
const HOW = { escape: r => `${r}と逃げられます`, kingTake: r => `${r}と玉で取れます`, take: r => `${r}と取れます`, block: r => `${r}と間に駒を入れられます` };
// 答えのあとで見せるもの { moves: 盤で確かめる手順, names, text: 説明の文 }
function solve(q) {
  const g = game(q), who = q.own ? 'あなたの玉' : '相手の玉';
  if (q.ans) {
    const moves = matePath(g, q.n), l = names(g, moves);
    return { moves, names: l, text: [q.own ? `あなたの玉は詰めろです。あなたが受けないと、${l[0]}から${moves.length}手で詰まされます。` : `詰めろです。相手が受けないと、${l[0]}から${moves.length}手で詰みます。`, ...(moves.length > 1 ? ['受ける側は、いちばん長くねばる手を指した例です。'] : [])] };
  }
  const x = near(g), moves = x.reply === null ? [x.check] : [x.check, x.reply], l = names(g, moves);
  return { moves, names: x.reply === null ? [l[0] + '（反則）'] : l, near: x, text: [`${who}は、詰めろではありません。王手を続けても詰みません。`, x.reply === null ? `惜しいのは${l[0]}ですが、歩を打って詰ますのは「打ち歩詰め」で反則です。` : `惜しいのは${l[0]}の王手です。でも、${HOW[x.kind](l[1])}。`] };
}

/* ---- 問題 ---- */
// 前もって作り、どれも全部の手で確かめた局面(確かめはテストでもする)
const DATA = [
['1 1n1sk1s2/1r1g5/3p1+R1p1/pp2p4/9/P7P/7P1/9/4K4 Gppppn','0 1n1sk1s2/1r1g5/3p3p1/pp2p4/9/P7P/7P1/9/4K4 Gppppn','1 8+N/8+N/5G1kS/5pg1p/5spP1/4P4/9/2+p5K/9 Ppppprr','0 8+N/8+N/5G1k1/5pg1p/5spP1/4P4/9/2+p5K/9 Ppppprr','1 3s5/4kg2+R/3gp4/5Rp2/1Pp6/9/9/9/4K4 PSBpppllnnb','1 4+R4/1bk1+P4/3R5/p1p1l4/6s2/2PN5/2N5K/9/9 Ppppppplssggg','1 3g2G2/3sks+R2/4pp3/2pp5/2N6/9/9/9/3K5 Lppb','1 8+N/8+N/5G1kS/3p4p/4N2P1/6b2/7SP/8K/9 Ppppprr','1 1nk6/1g1g5/l2p5/1pp1NB3/3P5/2P6/9/5K3/9 LSpppppppllbr','1 3k5/G1srs4/p4g3/3pp1pB1/9/9/9/9/3K5 PRppllnn','1 3gk4/1rs2g3/2pp5/p3N2Bp/1pP6/2l6/9/9/4K4 Pppppnns','1 1nG6/k2sG4/l1pp5/p2n1+B3/1+R7/2P6/P2P5/4K4/9 PLNpppppgb','1 4r+L1n1/1S1gk1g2/3psPp2/9/9/PP2P3B/9/3K5/9 ppppns','1 kSgl5/2G3+N2/2s6/p1p2+S3/3P5/9/9/5K3/9 PNppppppppgb','1 l3k4/3s1s1b1/3+P2n2/2p3g2/3p5/4P4/9/9/5K3 Gppl','1 1nk3+N2/1g1g5/lr1p5/p1p1NB3/3PG2+S1/P8/4K4/9/9 ppppppplllsb','1 3g1k1+S1/4gl3/2npp3p/2p3Pp1/4P1p2/4R4/9/9/4K4 Rpns','1 +R2skn1+N1/2Bl1g3/5pp2/9/3p4+B/9/9/5K3/9 Spppppllngg','1 lns1g4/2gk5/2ppp+B3/p8/2+B6/9/9/9/3K5 PSpppn','1 l8/k3+B4/p6+R1/gpN6/2N3p2/9/3P1S3/5K3/9 Lpppppl','1 2S6/kb1+R5/nspp5/1p7/N2P5/5K3/9/9/9 PGppngg','1 5k1n1/2rgs2b1/1p3P2p/6p2/p3p4/9/9/9/3K5 Gpppppnn','1 3gsg3/2r1k4/5ps2/1p2P2p1/9/7B1/9/9/4K4 Bppp','1 1n1gk4/1r1sgs+L2/2p4+Bp/9/3p2p2/9/9/9/4K4 ppppnnnsg','0 3gk2n1/5L3/1p1pp4/r1s6/1P7/4P4/7P1/4K4/9 PGpplnnsbb','0 4s4/7p+N/5G1kS/5pg2/7P1/4P4/9/9/7K1 Pppppbrr','0 k8/1lG3+N2/1n7/p1pS1+S3/3P5/9/9/5K3/9 PNppppppppgb','0 lnsgg4/r1k2+P3/pp1pp4/2N6/5p3/9/3P5/3K5/9 PSp','0 5g2l/3sk1s2/2+Np1p3/2p1p1N2/6G2/9/9/9/4K4 ppplnb','0 3skgb2/6s2/1sg1r3l/5pp2/1P7/1+b6P/4S4/3N5/4K4 PLNpppppppnn','0 2sks1b2/l1g1g4/p3p4/5pp2/2p1P4/5PP2/9/9/5K3 Lpppppn','0 l2k5/2s1g4/nrp1p3n/p5p2/1pP6/8P/9/6K2/9 PLpppppnsg','0 9/4ks1b1/2sg1gn2/3ppp3/1np6/1P7/7P1/9/3K5 PRplnb','0 1n1gk4/r1s1g1sP1/1pp5p/3p3p1/PP7/2P6/9/5K3/9 Rp','0 7+P1/4ks3/p1n1pp3/6Pp1/3p5/P6L1/9/9/4K4 Gppplnnnb','0 4k1+Nn1/2g2s3/2N1Gpp2/3p5/9/9/9/9/4K4 Ppppgb','0 9/8+N/5G1kS/5ss1l/5s3/4P4/9/9/7K1 Pppppbrr','0 4g1sn1/3r1kgb1/7p1/1s2+Bpp2/1p5P1/4P4/9/9/4K4 Pp','0 5g3/3sk1s2/1p1p1p3/4p1N2/7P1/9/9/9/4KG3 PGpplnb','0 3gkgn1+P/2r6/1p1+Np2+P1/2p4p1/5p3/4P4/L8/5K3/9 PNpsssg','0 1n1gk4/1r1sg3l/2p2s1p1/5p3/6pP1/9/9/9/4K4 Bpn','0 3g1G3/1S1kg4/2pss4/1p7/4+b4/9/9/3P5/4K4 pppppns','0 1n2gg+N1l/3sk4/Pp2pp2p/5l3/p2P5/3p5/9/9/7K1 Bpppppnsb','0 3gg3l/4k4/1rps1p+B2/4p1p2/9/9/4P2P1/5S3/3K5 Ppnsb'],
['3 9/3P5/1G+N2GL2/2N1k1S1l/5pP2/3S5/2P1PP3/2+p1K3B/9 PPppppppnngbr','0 9/3P5/1G3GL2/2N1k1S1l/5pP2/3S5/2P1PP3/2+p1K3B/9 PPppppppnngbr','1 8+N/+L7+N/5G1kS/3p1pg1p/4NspP1/4P4/1g1P4P/9/7K1 PPpppbrr','0 8+N/+L7+N/5G1k1/3p1pg1p/4NspP1/4P4/1g1P4P/9/7K1 PPpppbrr','1 1n1k4l/lrs1s4/p1pp+Np3/4pbp2/1p5n1/4P2S1/4S4/9/3K5 Gp','0 1n1kg3l/lrs1s4/p1pp+Np3/4pbp2/1p5n1/4P2S1/4S4/9/3K5 Gp','3 3gkg1n1/l2P1snb1/p2+P2p1p/3pN2p1/1p2p2P1/3s5/9/9/4K4 Rpp','3 9/2ssk4/2n1ppS+P1/2p2PB1+B/3PP3p/9/9/9/5K3 PPGpplng','1 kS7/l1G3+N2/1p1+R5/p1p2+S+BN1/3P5/9/1P1GPP3/5K3/9 PPNGpppppplb','1 4r+L1n1/3gk1g2/1p1psPps1/+B1p1p4/9/4P3B/9/3K5/9 PNppps','3 2k2n2l/2s4+R1/2ps1gpp1/1p1p1p3/B5P1n/3P3P1/9/9/5K3 PPGBp','3 9/1+L1gkbR1l/3s1p3/2pp2pB1/1p7/2P4PP/8L/9/5K3 PPNSplnng','3 ks1+B2+N2/5+R3/pg4p2/1p1pB4/3N5/PPPP5/4PPK2/4G2R1/9 PPNSplsg','3 9/3+LSsk1G/6n1p/2p1p3g/5pp2/2PGP2P1/9/3K1PS2/9 PLBpppppnr','1 3lk3+B/L2sg4/3p2n+B1/2+R2N3/3P1p2P/6P2/7P1/9/4K4 PPGppppppplss','3 1+R5R1/3g2B2/1p2p4/2p2p3/3L1k3/4P3P/1P3P3/5G3/3GK3L PPSpppnnss','1 4k4/3s1s1bl/3+P2n1p/1pp1p1gp1/1N1p1Pp1P/7P1/9/9/5K3 Gppl','3 1n1g5/3s1kP1l/4p3p/1p1p1pB2/7p1/1P6+n/3PR1G2/9/4K4 SGpppn','1 1ns2k2l/3B1gs2/5pb1p/1p2Rg1Pn/9/4P1G1P/9/5K3/9 PPpps','1 1l1kS+N2+B/1+Pp1g4/3psp2p/p1P1p1p2/5n3/1S7/9/3K5/9 GRpp','3 1g2k4/l3np3/4nS3/pP1p5/1pL2P2+B/+p3P4/9/6K2/9 PPpppn','3 5k3/+B2g1g2+R/3ps2pp/p3psN2/2BP5/P1PS2P1P/5l3/4K4/9 PPLNpppplnn','3 lbs2+R1R1/1k1g5/np2p4/2p2p3/p8/4P4/1PPP1P3/2S6/L3K4 PPLSGpppnn','1 3gsg3/l1r1k4/2pp1ps2/4P1ppp/P6n1/7B1/9/9/4K4 PPBp','1 1n1gkp+R2/3s4l/2p1p+S1Pn/pr1p4p/1p5p1/9/1PN6/9/5K3 ppp','0 lr2kg2+L/3g5/1p2sp3/p1pp5/5P3/9/2N1P4/9/4K4 PPNBpppln','0 6g1+N/+L7+N/4PG1kS/3p1pl1p/4N1p2/5s3/3P4P/9/7K1 Ppppbrr','0 5gb2/1r1sk1s2/1p+Np1ppp1/2p1p1N2/6G2/1P6P/5P3/9/4K4 ppplnb','0 5gb2/3sk1s2/1p1p1p1pp/2p1p1N2/7P1/1PP3P1P/3P5/9/4K4 PGpplnb','0 5k3/3sg2bl/2ppp1n2/4spg2/2P6/5PK2/2N6/9/9 PPNBl','0 1r1k5/3ggs3/ls1p1pNp1/ppp1p1p2/9/2P3P2/8p/9/5K3 LSGppplnnnb','0 l2k2S+B1/3rng3/2s2p3/p1ppp1p2/3P5/9/9/9/4K4 PLGpn','0 1k1G5/p2+L5/3p4p/1p3pp2/2p2n3/4Pb3/2P6/2G6/3K5 PLppplnnb','0 5g1G1/5k1bl/3s1s1N1/1p1ppp2p/9/1Pp5P/N1P6/L3K4/6R2 Ppplb','0 1n3gsnl/2+Ns1k1r1/2p1p3p/5gPp1/pp1p1p3/2P4P1/9/9/4K4 PSppnbb','0 2g1k2+L1/1n1s1g3/4r1p2/1pppp4/7pP/1P7/3P5/9/4K4 PPLNppn','0 5g2l/3sk4/2gpps3/1p3p3/1n4p2/L6P1/2P6/5K3/9 PRp','0 3g3n1/r1s1ks3/1p+P2p2p/3p3p1/4pg3/2S4P1/3N5/9/4K4 PPn','0 l1sgg4/1r7/ppk6/2ps5/4P4/2P6/1P3P3/9/4K4 PPLBpp','0 3k2b2/l1sg1s3/n1pp4n/2r1Pp1+S1/pp5p1/3P2P1P/9/9/5K3 PPGpn','0 1n+R1s4/s3g1+S2/p2pk3n/4pg1Bp/1s1+b1p3/P8/2G3P2/9/4K2N1 PPNpppppp','0 4gg+N2/+r2sk4/Pp2pp3/5l3/3P5/6P2/4G1+n2/2p6/2+p4K1 SBpppppnb','0 5k1n1/s1rg3b1/lp5sp/6p2/pPS1p2p1/8P/4PS3/2L6/3K5 Gppppppnn','0 1n1g4l/l2rk2b1/p1psp2pn/3p4p/6s2/1PP6/P2PP4/9/4K4 PPGpn'],
['3 1+P2g2+N1/4sk1+Bs/2+PNs3n/3ppp3/2P6/1Bl2P1PP/3PPKP2/+l2S3R1/3G5 PPPPPGlr','0 1+P2g2+N1/4sk2s/2+PNs3n/3ppp3/2P6/1Bl2P1PP/3PPKP2/+l2S3R1/3G5 PPPPPGlr','3 l4k1nl/1n1+S3b1/1NspL1gb1/p1p1ppp2/5P1pp/PP7/4PSP2/5K3/9 PPGs','-0 l4k1nl/1n1+S5/1NspL1gb1/p1p1ppp2/5P1pp/PP7/4PSP2/5K3/9 PPGs','5 2b1+R4/4+P4/3p5/ppp1l4/3kp1s2/P1PN5/1P2PP1SK/2NN5/1g7 PPPPLLNGGRb','3 1n6+N/l2sgksR1/p2ppppGp/1pp6/9/PP1P1P1bP/2P1G1P2/4K4/8S PPPLL','5 l1skS+N1n1/2p1g2R1/3p1p3/p1+B1p1p2/9/1S5P1/2B4g1/9/3K5 PPPGp','-3 3g1kp1R/3s2s+B1/2pppp3/9/1PP2PN2/3PP1P2/4S4/3K1R2+l/6+n2 PPPPPLLGpnb','5 3g2p2/3s1k2l/l1p1p1bPn/pr1p2S1p/1p2g2p1/3PP1R1P/L1N1S4/9/5K3 PPGp','-3 lbs2+R1R1/1k1g5/np2p4/2p2p3/p8/P3P4/1PPP1P3/1B3G3/LN1GK1S+p1 PPPPPLSGnn','-3 1g2k4/l3np3/r3nS3/pP1p5/1pL1+BP2+B/+p3P2P1/3P1SPp1/6KsR/3g5 PPPPPn','-3 6sk1/+R7g/8p/6p2/1nB+Spp2+b/P3P1P1+n/2P2G3/R4P3/L3K4 PPLLSGpplng','3 2k2nl2/2s4+R1/2ps1gp2/1p1p1p1Np/B1P1G1P2/3P1P1P1/4S1R1P/5S3/5K3 PPPGB','5 lnsk4l/3Bg4/pSpp3p1/3+bp3p/Np4P2/P2GP1p2/L2P5/4KS3/7+r1 NGRpppplng','5 1ns1g2+B1/2r2p3/ppp1k3p/6pp1/9/1PP6/3PPP1PP/2S6/4K4 PNGGpplnn','-5 l1+N3S2/k3G+B3/1g1+N5/pp2+R4/2N2PS2/P1l1P4/2+n1G1P1+r/5S3/L3KS3 PPPPPPPGppplb','3 lnk6/r2sG2bl/ppp+RBpp2/7pp/PP4P2/2P5P/5P3/2GS5/3K5 PPPSng','-3 9/1+B1+LSsk1G/6n1p/2p1p3g/1p3pp2/2PGPl1PN/6PGN/1S1K1PS2/9 PLBpppppnr','5 3gkg1+B1/3rn4/2spNplp+B/ppp1p1p2/3P3P1/P1P5P/4G4/9/4K4 PLS','3 ks1+B2+N2/5+R3/pg4p2/1p1pB3p/3N1p3/PPPP2P2/4PPK1P/1s1G3R1/L8 PPPNSlsg','3 pnnS5/1kg2+R+R2/l1ps5/gp2p4/2Pp5/L3P1P1P/PL1PS4/9/2K6 PPPPBB','5 3gk2+S1/2s4R1/2npp3p/2p4p1/p2PP3P/2P1R2P1/P7+b/1+p2K4/9 LLGpppplns','-5 ks4+N2/5+R3/pg3B3/1p1pB4/3N1p3/PPPP2P2/6K2/1G2G4/2s6 PPNSls','5 ks4+Nn1/5+R3/pg4p2/1p1pB3p/3N1p1+B1/PPPP5/4P1KPP/9/9 PPPNSlsg','-0 4s+R3/2G1G4/3pp4/6p2/2pn1p3/pk7/2PGPPP1P/P2G2+l2/L1+p1K2N1 NSBpppr','0 3g2s2/3k2gb1/1p1p5/5r1pP/lNpPp4/1PN6/2P3P2/6K2/8L PPPSns','0 ln+R1s3l/s3g1+S2/p2pk4/4pg1B1/1s1+b1p3/P8/6PPP/L3G3L/4K4 PPPPPNppp','-0 l1sgg4/1r6+N/ppk2p3/2ps2p2/4Pn3/2P4P1/PP3PP2/7G1/L3K3L PPPLBp','0 ln3g1nl/r2s1k1s1/1p4p1p/2p1B4/9/2PP3g1/PP1SP2pP/8L/4K2N1 PPPPb','0 lr2kg2+L/3g5/np2sp3/p1pp5/1P3P1p1/2PP5/2N1P2S1/2S6/4K4 PPNBpppln','0 l2skg3/1r2gs2+L/p3p4/1ppp2+Bp1/3n5/1bPSP2P1/P8/4K2RL/L8 PPPPN','-0 1nsgkg3/1r3s1+N1/2pppp2l/lp4ppp/2PPB4/1P4P1P/1+p7/6R2/4K4 NNBps','-0 ln1g1g1+P1/1r3s3/2pkpp3/1p1p2Lb1/6p2/3PPP3/N1K6/S3S4/9 LNRpppppg','-0 1k1G5/p2+L3+S1/3p5/1p3ppp1/2p2n3/1s1PPbP2/2P1s2P1/9/+r1SK5 PLLpppnnb','0 4ggbnl/1r2k4/1pn1s1p+P1/5p2p/p2p5/5PP2/P7P/L2GG4/3K5 PPPSs','0 1ng1g3l/2sk1s3/2pp1p2n/pp2pbP2/2Pn5/3G5/1P4SPP/9/3K5 PBR','0 3gk3b/l2s1sg1l/1pp1p1p1n/p2p3P1/6n2/2P6/8L/9/3K5 PPPPNp','0 2g1k2+L1/+Sn1s1g3/4r1p1+B/1pppp4/3n3p1/1P3P3/7P1/9/4K4 PPPLNpn','0 1r1k5/3ggs3/ls1p1pNp1/ppp1p1p2/7P1/P1P2P3/9/3+bG4/5K3 LSGppplnnnb','0 ln1g1G3/1r1kgs+L2/p1ps1p3/1p2p4/3p2pP1/2+b5P/LN3P3/4N3L/4K4 PNBpppp','-0 l5snl/3k1g3/pr1ppppp1/9/3PP4/3+s1bP2/b4sNP1/+l4G1RL/6K2 PNGppppsg','0 2s2gsn1/4gk1b1/2plppp+Lp/9/9/1BP2P3/1P7/1R7/4KG3 PPPppln','0 l2g1k3/2rs1s2l/2n1p2pp/pp1p5/2p2p2P/1P1P2p2/2P2P2L/9/5K3 PNGps','0 3rg3l/l2k2+NS1/p1nsg3b/2pN4p/Pp3pp2/3+rp3P/2P5L/4K4/4G4 PPNppls']
];
const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// 1回分(10問) [問題の番号, 左右反転]: 「詰めろ」は4〜6問。「むずかしい」は「自分の玉」の問題を OWN 問まぜる
function order(level, rnd = Math.random) {
  const yes = 4 + (rnd() * 3 | 0), data = DATA[level], pool = (y, own) => shuffle(data.map((_, i) => i).filter(i => { const t = data[i], o = t[0] === '-'; return (t[o ? 1 : 0] !== '0') === y && o === own; }), rnd);
  const ownYes = level === 2 ? 1 + (rnd() * (OWN - 1) | 0) : 0, own = level === 2 ? OWN : 0;
  const pick = [...pool(true, false).slice(0, yes - ownYes), ...pool(false, false).slice(0, TEN - yes - (own - ownYes)), ...pool(true, true).slice(0, ownYes), ...pool(false, true).slice(0, own - ownYes)];
  return shuffle(pick, rnd).map(i => [i, rnd() < .5]);
}
// 保存: { best: [やさしい, ふつう, むずかしい] の正解の数 }
function readTsumero(t) { let s = null; try { s = JSON.parse(t); } catch (e) {} const b = s && Array.isArray(s.best) ? s.best : []; return { best: LEVELS.map((_, i) => Number.isInteger(b[i]) && b[i] > 0 && b[i] <= TEN ? b[i] : 0) }; }
const api = { TEN, OWN, LEVELS, ANS, DATA, parse, write, mirror, turn, build, game, prove, within, near, names, solve, order, readTsumero };
if (isNode) module.exports = api; else root.ShogiTsumero = api;
})(this);
