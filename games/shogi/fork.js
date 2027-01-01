// 両取りをさがす: 1手で相手の駒を2枚以上ねらう手を、盤で指す練習。fork.html とテスト(node)で使う
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined';
const { Game } = isNode ? require('./engine.js') : root.Shogi;
const NAME = ['', '歩', '香', '桂', '銀', '金', '角', '飛', '玉', 'と', '成香', '成桂', '成銀', '', '馬', '龍'], POINT = [0, 1, 3, 4, 5, 6, 8, 10]; // 駒の点は「駒の取り合い」と同じ
const worth = p => POINT[Math.abs(p) & 7]; // 成った駒は、もとの駒の点で数える(取った方の持ち駒になるのは、もとの駒)
const TEN = 10, MISS = 2; // 1回の問題の数・まちがえてよい回数
const LEVELS = [{ n: 'やさしい', d: '桂・銀・角・飛を動かす' }, { n: 'ふつう', d: '持ち駒を打つ手もある' }, { n: 'むずかしい', d: '駒が多く、王手や成る手もある' }];
const from = m => m & 127, to = m => m >> 7 & 127, pair = m => m & 16383; // pair: 成る・成らないを分けない「動く駒と行き先」
const place = i => '９８７６５４３２１'[i % 9] + '一二三四五六七八九'[i / 9 | 0];

/* ---- 取り合いの計算 ---- */
// 手番の側が sq の駒を取る時の一番よい点(取り返しは、おたがいに得になる時だけ)。取れなければ null
function see(g, sq) {
  let top = null; const done = new Set();
  for (const m of g.pseudo(true)) {
    if (to(m) !== sq || done.has(from(m)) || !g.isLegal(m)) continue;
    done.add(from(m)); const v = worth(g.board[sq]); g.make(m); const back = see(g, sq); g.unmake();
    const net = v - Math.max(0, back || 0); if (top === null || net > top) top = net;
  }
  return top;
}
// 手 m で動かした(打った)駒が、いまねらっている相手の駒。{ hit: ねらえる(取ると得・王手) , seen: 利いている駒全部, lose: 相手がその駒を取った時の相手の得 }
function aim(g, m) {
  const t = to(m), hit = [], seen = [];
  g.make(m);
  const check = g.inCheck(), back = see(g, t), you = g.side;
  g.side = -you; // もう一度こちらの番だとしたら
  for (const x of g.pseudo(true)) {
    const s = to(x), king = Math.abs(g.board[s]) === 8; if (from(x) !== t || seen.includes(s) || !(king || g.isLegal(x))) continue;
    seen.push(s);
    if (king) { if (check) hit.push(s); continue; }
    const v = worth(g.board[s]); g.make(x); const re = see(g, s); g.unmake();
    if (v - Math.max(0, re || 0) > 0) hit.push(s);
  }
  g.side = you; g.unmake();
  return { hit: hit.sort((a, b) => a - b), seen, lose: Math.max(0, back || 0), guard: back !== null };
}
const isFork = a => a.hit.length >= 2 && !a.lose;
// 手 m を指してすぐの取り合いの点(取った駒の点 − そのあと相手がそこで得する点)
function now(g, m) { const c = worth(g.board[to(m)]); g.make(m); const back = see(g, to(m)); g.unmake(); return c - Math.max(0, back || 0); }
// 自分の番で、いちばん得な1手の点。need 点以上が見つかったら、そこでやめる
function bestNext(g, need) {
  let top = -99;
  const list = g.legal().sort((a, b) => worth(g.board[to(b)]) - worth(g.board[to(a)]));
  for (const m of list) {
    if (worth(g.board[to(m)]) <= top) { if (top >= 0) break; }
    const v = now(g, m); if (v > top) top = v; if (top >= need) break;
  }
  return top;
}
// 手 m のあと、相手がどう応じても(全部の手)、次の自分の番で駒の得が need 点以上になる手が残るか
function sure(g, m, need = 2) {
  const c = worth(g.board[to(m)]);
  g.make(m);
  let ok = g.hasLegal(); // 詰みになる手は、両取りの問題にしない
  if (ok) for (const r of g.legal()) { const lost = worth(g.board[to(r)]); g.make(r); const y = c - lost + bestNext(g, need - c + lost) >= need; g.unmake(); if (!y) { ok = false; break; } }
  g.unmake();
  return ok;
}
// 両取りになる手の全部(成る・成らないは別々)。問題では、動く駒と行き先が1つだけ
const solve = g => g.legal().filter(m => isFork(aim(g, m)));

/* ---- 盤の文字 ---- */
// "段/段/…/段 持ち駒"。大文字=あなた、小文字=相手、数字=空きマス。相手の持ち駒はない
const LETTER = ' PLNSGBRK';
function parse(text) {
  const [rows, h = ''] = text.split(' '), b = new Int8Array(81), hand = new Array(8).fill(0);
  rows.split('/').forEach((row, r) => { let c = 0; for (const x of row) { if (x >= '1' && x <= '9') c += +x; else { const t = LETTER.indexOf(x.toUpperCase()); b[r * 9 + c++] = x === x.toUpperCase() ? t : -t; } } });
  for (const x of h) hand[LETTER.indexOf(x)]++;
  return { b, hand };
}
function write(b, hand) {
  const rows = [];
  for (let r = 0; r < 9; r++) { let s = '', n = 0; for (let c = 0; c < 9; c++) { const v = b[r * 9 + c]; if (!v) { n++; continue; } if (n) { s += n; n = 0; } s += v > 0 ? LETTER[v] : LETTER[-v].toLowerCase(); } rows.push(s + (n || '')); }
  const h = hand.map((n, t) => LETTER[t].repeat(n)).join('');
  return rows.join('/') + (h ? ' ' + h : '');
}
// 左右を入れかえた盤
const mirror = b => Int8Array.from({ length: 81 }, (_, i) => b[i - i % 9 + 8 - i % 9]);
function game(q) {
  const g = new Game(); g.board.set(q.b); g.hand[0].set(q.hand); g.hand[1].fill(0); g.side = 1;
  g.king = [q.b.indexOf(8), q.b.indexOf(-8)];
  return g;
}

/* ---- 問題 ---- */
// 前もって作り、どれも上の決まりで確かめた局面(確かめはテストでもする)
const DATA = [
['9/2r1k2b1/2p6/5Psp1/9/9/9/1B2K2R1/9','1n2k4/1r7/p1p6/1p5p1/8p/5B3/9/9/4K4','7n1/4k4/1p4p2/9/5p1p1/9/2P3PR1/9/4K4','2r1k4/3g5/lS7/p8/9/9/9/3S5/4K4','9/3s1k3/1n7/4p4/9/5N3/P8/9/3K5','l8/5k3/9/3p1pp2/9/3P5/4P4/5R3/3K5','9/9/5k3/9/3p1n3/5L3/P3S4/3K4b/L8','r5k2/9/l8/3p5/1Np6/1B6P/9/9/6K2','4k4/1r7/9/p2p5/2p1p4/9/2P6/4R4/4GK3','3k5/5s1b1/9/6p2/7Np/7N1/2P6/3S5/4K4','5k3/5g3/1r7/9/2Sn5/4P4/9/3GK4/9','9/9/r1k6/9/pp7/4P4/2N6/4K4/9','1n7/3k5/p8/9/9/R4P3/8N/1g7/5K3','1ns6/4k4/2p6/5p3/4B1p2/9/9/2K6/7N1','6g2/4k1s2/p5p2/8p/9/9/g1B6/9/4K4','4k4/9/1pp6/9/9/2np5/9/2S6/4K4','4k1s2/3s5/6p2/3pp4/9/9/6P2/4R4/4K4','9/1r3k3/1p2p4/3p2p2/4B4/1g7/9/9/L3K4','9/9/1p4k2/8l/7R1/9/9/2KG5/6g2','4k4/2s1rs3/4p1np1/6p2/9/4B4/9/9/4K4','9/4k4/9/9/4p1bn1/P2P5/5S3/9/3K1N3','4k4/9/n7n/9/p7p/9/P8/8R/4K2N1','3k1gn2/9/3p4p/9/5N3/9/9/4K4/9','4k4/5s3/6p2/9/p1pn5/4P4/P2S5/9/5K3','4k4/1r1s5/1p7/2p6/4p4/3N3P1/9/5K3/9','l3k3l/3g5/9/9/4p4/5B3/7P1/9/4K4','3k5/9/p8/6g2/3Pp4/3R5/5Ps2/9/3K5','2g1k4/5g3/p5p2/9/4N4/9/9/5K3/9','9/3k5/4s1b2/1p7/5p3/9/6N2/9/1G3K3','4k4/1b6l/8n/6pS1/9/9/4S4/3K5/6g2','4k4/5g3/2np5/7B1/9/9/3P2n2/3K5/1N7','9/4k4/3s1g2G/9/4p4/9/3N5/9/5K3','1n2k4/5r3/9/1p2p3p/9/1R3P3/9/9/4K4','4k4/2r1g4/p8/9/9/2N6/2P6/3S5/4K4','5k3/4g1g2/9/1p7/9/2P1N4/P8/9/4K3L','4k4/9/9/9/2bn5/7P1/1P1S5/9/1N2K4','8l/5k3/2n6/1B1s5/9/9/2n2P2P/9/2K5L','2s2k3/9/9/2p4b1/6p2/2R6/6P2/9/4K4','1n7/3k5/p1s1g4/9/3p5/9/2N4P1/4K4/9','9/3r1k3/5p3/3p5/9/5N3/P7P/2K2R3/9'],
['4k3l/3s1g1b1/4p3p/9/9/9/P1PP5/9/LN2KG3 N','1n2k4/4g1s1l/rp7/p7p/9/9/9/9/4KG3 S','8l/4k4/5pn2/8p/P8/9/2N6/9/5K3 B','2l2k1n1/1r4s2/4s4/5p2P/1p7/9/9/9/4K4 R','2g1k2n1/5s1b1/pp4pp1/3p5/9/8P/2P1G4/9/4K4 N','1n2k4/5r3/2s2s3/2p6/6P2/7P1/N4P3/6S1L/4GK3 R','4g4/3srk3/1p3p3/9/2g6/4p4/7PP/4GS3/4K4 B','1n7/3r1k3/p1p3n2/6p2/3N5/4G4/9/4K4/9 S','9/9/2nk1r1b1/3pg4/9/1P7/9/2SK5/4G4 N','4kg1n1/3s4l/2p3s1p/2b1p4/9/3P5/9/9/4K4 R','8l/lr3k3/1p7/p4bP2/4P1p2/3B5/9/9/4K4 S','2sk3nl/4g4/2g3s1p/4p4/9/9/9/9/4K4 B','3k5/7b1/5p2n/7P1/9/4P4/2PP5/3G5/4KG3','1n1k3n1/3g3bl/2p3ppp/9/9/9/1P7/3K5/9 S','1n1gk3l/2s2gs2/l6p1/4pp3/9/5P3/9/3G5/4K4 R','5k3/8l/3p5/2p1p2pp/3n5/2G6/8N/3S4L/4K4','3k3n1/4g2b1/1p5p1/8L/9/3P5/9/1B7/4K4','9/4k4/p8/5p3/6p2/5Kn2/9/9/9','4k4/9/p4p3/9/4bnp2/9/2P1PKP2/2G6/7N1','1r3s1n1/3k5/2P6/1p7/P3P4/2R5P/9/9/1N2K4','l3k1b2/8l/p1p3p2/7pp/5p3/9/9/9/3GK4 N','l8/2rkg4/1pp3s1p/9/7P1/9/P8/5K3/1N7 N','9/r7l/3k4p/2p1p4/9/2P4p1/2B6/9/4K2N1 B','l1s1kg3/9/2g1pppp1/9/9/9/8P/9/4KG3 R','2sk4l/1r1g2s2/1pp5n/7L1/2P6/9/9/9/4K4','3k5/9/2p1p4/3n1Np1p/3p1G3/8P/2G3P2/9/4K4','1ns3s2/l2kg4/p4p3/5s3/9/9/9/2K6/1N1G5 R','1n7/1r1k5/5G3/4p4/pp7/9/P4P3/1BG6/3K1G2L N','4k4/4r2b1/p7p/1g5p1/6P2/3G5/4S1N2/5SK2/8L B','4k4/7b1/3p2pp1/6P2/9/6R2/9/9/4K4','l5r2/3nk4/pg5s1/3s2p2/9/6P2/g8/5G3/5K3 B','1n3g1n1/1r2ks2l/1pp5p/6p2/5P3/P8/7P1/9/L3K4 S','l3k4/1r1g1s3/9/p4B1p1/9/9/3P1G3/L8/3RKG3 S','4k4/r3g1n2/p3p2pp/9/9/9/9/7L1/4K4','4k4/5s3/3p5/2p6/3nb4/9/P1PG2S1P/9/LN2K2N1','9/3kg3l/6pp1/1p7/7RP/4P4/9/3S5/4K3L','4k4/2r1g4/5p2p/9/P7P/2N6/2PP5/L2S5/4K4','2r1k4/l5s2/6pp1/2p6/4B4/P5P2/9/L8/4K4','4k4/9/5p3/9/4bn3/7P1/2P2SPRP/3SK4/L1B4N1','4k4/l8/n7p/1P7/9/9/5K3/9/9'],
['l3kg3/2r5p/1pp1ppn2/p5p2/3p3p1/2P5P/2B1SP1PL/9/4K4 S','1n1k1s3/2sg5/2ppp1B2/p7p/9/2PPP2P1/P4p1SL/3S5/1N1GK2N1 PPLNG','ln1k3nl/1rg1gs1b1/2p6/1p7/9/2PP5/PP4PPP/1B2K4/L4G1N1 PPR','3k3nl/6gb1/p2r1p1p1/4L4/4p4/P8/4PPP1P/3S3R1/1N1GKG1NL PPSG','l8/1k2g1sbl/n1s2pppn/1ppp5/9/2P6/PP1P1PP1P/L3R1G2/5K3 PPSR','3gkgb2/l1rs5/2pp5/p5p2/7pp/2P1P4/P2P1P1P1/9/L1SK3N1 PPLN','1n5nl/1r1k5/l2p4p/p4bp2/5p2P/1P2g4/2BP3PL/4G2G1/1N2K2Nr PP','1r6l/4g1kb1/p4p3/3p3p1/6N2/1P4P2/2S1P2SP/3GR4/L3K3L PS','6s2/6kb1/p4p2n/4p1pP1/3p5/1P1PPP3/3S5/1B3S1R1/1N1KG2N1','ln3k3/1b3s3/p6N1/4Sppp1/1N7/1P7/3P5/4G4/4K4 PPB','1n1g5/lr3k3/1p5p1/5bP2/4P1p2/1PPB3PP/P4PN2/5S2R/L2GKG2L PS','1n2kg2l/1s7/2ppsp1p1/6p2/9/P8/1P1PR3P/1S3K3/5G1N1 PP','l7l/5k1b1/p2p1p1pp/6p2/9/5N1P1/P1PP1P3/1B1S5/3GKG2L','l2g1g3/4k4/p1n2sn2/2pp1P3/9/2P4PP/PP1PP1P1N/1B3R3/3SGK2L P','2s6/1rg1kb3/5s3/9/1P1L5/P1P6/N1B6/2G1S4/L3KG3 PPN','6bn1/3kg2nl/1r2p3p/7L1/1p4P1P/9/LPPP5/9/4K3L','ln2g2n1/1r1s1k1s1/1p6p/4pp3/9/2PP5/P3P1P2/1B1S5/3GK1SN1 PB','l8/3r1kgb1/p5n2/4pp2p/6p2/3p1PP2/NP5S1/L1G5R/3KG4 N','l3kb1n1/1rg6/p1n1S1p1b/7p1/9/2P6/1P5P1/2S5R/4K4 PPNS','4k4/l1gs2gbP/3p2n1l/2p1p1pr1/9/2P6/P6P1/7S1/1NSK5 R','1r2k3l/4g2b1/1ps6/2p2p2p/P3B2p1/1P3P3/4PGPPP/6R2/LN3K2L PP','l8/1r1kg4/pp3p3/8p/9/8P/3PPP1PN/3S5/L2GK1S2 PNSB','l3k3l/1g1s1s3/pp1pn4/6ppp/7n1/4P4/6P1L/7R1/5K1N1 PPR','ln5g1/r2sb4/p5k2/1p5p1/2P6/4P4/1P1P1P1P1/3S1S2L/LNRGKG1N1 PPG','5gs1l/3s1kr2/p3ppnL1/1p7/9/9/8P/3S3RL/3GK2N1','4k1b2/l1r1g4/2p1s1pSn/5g1pp/5p3/PP1P3PP/9/LB5R1/3K5','ln5n1/1s1g1ksb1/1p2p1ppp/p1p2p3/9/1P1P1R3/5PP2/3S3R1/L3K3L','1ns2k2l/6gb1/3g5/8p/1p3S3/4R3P/1P2PP3/4RG3/3GK2N1 PPB','1n1g5/1Rb1k4/l4p3/1P1sp1p2/3p5/7P1/5P3/1N2G1R2/4K2NL PPL','l3g4/1r1sk4/2n2s1pb/pBp6/1N7/PPN1PP2P/2PPS3L/2SK5/2G6 P','l1g1k4/2s3r2/2p1Gpb2/1p5p1/9/3NP3P/3P5/3S5/4KG2L P','ln2k4/3s5/9/3pp1g1p/9/3P4P/P4PP1B/L2SR4/4K2NL P','4kgrn1/1r2gs3/p1pp1p3/7L1/7Pp/5P3/6P2/4G1K2/4G1SN1 PB','1n1g1k2l/3rg4/p2pp3p/3s5/SN3s3/1PP5P/P2P2PK1/5G2R/4G2NL PPB','2k3snl/1s5b1/p3g1pp1/4p4/8p/PB7/1P4PPP/3SK4/7N1','2rgkg3/5bs1l/p4p2n/2p4pp/1P2p4/2P6/PSNKPP3/1B3S3/L2G5 PPN','l3r2gl/2s6/1ppp1kp1p/4p2B1/P8/9/2N4P1/1B6L/L2K3g1 PPNSR','1n1k3n1/2sgg4/pr3p1p1/4p1P1l/1p1N5/7R1/4S3P/4G4/L1SK4L PP','2sgk3l/5r3/3p4p/5p3/1P2N4/P8/2P1P2PL/9/LNS1KG3','4k1b1l/3g3g1/2pppppP1/7R1/3P5/2P6/P3P3P/1B3K3/LN5N1 P']
];
function build(level, i, flip) { const q = parse(DATA[level][i]); return { level, i, flip: !!flip, b: flip ? mirror(q.b) : q.b, hand: q.hand }; }
const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// 1回分(10問): 同じ問題は出さず、左右反転もまぜる。「ふつう」は持ち駒を打つ問題と動かす問題の両方
function order(level, rnd = Math.random) {
  const all = shuffle(DATA[level].map((_, i) => i), rnd), drop = i => / /.test(DATA[level][i]);
  const pick = level === 1 ? shuffle([...all.filter(drop).slice(0, 6), ...all.filter(i => !drop(i)).slice(0, 4)], rnd) : all.slice(0, TEN);
  return pick.map(i => [i, rnd() < .5]);
}

/* ---- 言葉 ---- */
const moveText = (g, m) => { const f = from(m), t = f > 80 ? f - 81 : Math.abs(g.board[f]), s = g.side > 0 ? '▲' : '△'; return s + place(to(m)) + NAME[t] + (m >> 14 ? '成' : '') + (f > 80 ? '打' : ''); };
const names = (b, l) => l.map(s => NAME[Math.abs(b[s])]);
const join = (b, l) => { const n = names(b, l); return n.length === 2 && n[0] === n[1] ? `${n[0]}2枚` : [...new Set(n)].map(x => { const k = n.filter(y => y === x).length; return k > 1 ? `${x}${k}枚` : x; }).join('と'); };
const after = (g, moves) => { moves.forEach(m => g.make(m)); const b = Int8Array.from(g.board), hand = [...g.hand[0]]; moves.forEach(() => g.unmake()); return { b, hand }; };
// まちがいの理由(本当のことだけ)
function why(g, m) {
  const a = aim(g, m), f = from(m), t = f > 80 ? f - 81 : Math.abs(g.board[f]), me = NAME[m >> 14 ? t + 8 : t], { b } = after(g, [m]), head = moveText(g, m) + 'だと、';
  if (a.lose) {
    const c = worth(g.board[to(m)]), net = c - a.lose;
    if (!c) return head + (canRetake(g, m) ? `${me}を取られます。取り返しても、損になります。` : `${me}を、ただで取られてしまいます。`);
    return head + (net < 0 ? `${NAME[Math.abs(g.board[to(m)])]}は取れますが、${me}を取り返されて損になります。` : `相手に${me}を取り返されて、両取りが残りません。`);
  }
  const rest = a.seen.filter(s => !a.hit.includes(s)), safe = rest.length ? `${join(b, rest)}は守られていて、取っても得になりません。` : '';
  if (a.hit.length === 1) return head + (b[a.hit[0]] === -8 ? '動かした駒では王手だけで、ほかにねらえる駒はありません。' : `動かした駒でねらえるのは、${join(b, a.hit)}の1枚だけです。`) + safe;
  if (!a.hit.length) return head + safe + '動かした駒でねらえる駒はありません。';
  return head + '相手の応じ方しだいで、得にならなくなります。';
}
// 相手がその駒を取ったあと、こちらが取り返せるか
function canRetake(g, m) {
  const t = to(m); g.make(m);
  const y = g.legal().some(r => { if (to(r) !== t) return false; g.make(r); const back = see(g, t) !== null; g.unmake(); return back; });
  g.unmake(); return y;
}
// 手 m のあと相手が r と指した時の、ねらった駒(玉は除く)のいるマス。ねらわれた駒が動けば、動いた先
const marks = (b, hit, r) => hit.filter(s => Math.abs(b[s]) !== 8).map(s => s === from(r) ? to(r) : s);
// 王手でない両取りで、相手がどう応じても、ねらった駒のどれかを得して取れるか(「両方は守れません」と言ってよいか)
function both(g, m) {
  const a = aim(g, m), c = worth(g.board[to(m)]);
  g.make(m);
  const y = g.legal().every(r => {
    const lost = worth(g.board[to(r)]), s = marks(g.board, a.hit, r); g.make(r);
    const ok = g.legal().some(x => { if (!s.includes(to(x))) return false; const v = now(g, x); return v > 0 && c - lost + v >= 2; });
    g.unmake(); return ok;
  });
  g.unmake(); return y;
}
// 答えのあとで見せる一例 [自分の手, 相手の応手, 取る手]。ねらわれた駒が逃げる(王手なら受ける)と、別の駒を取る、という形を先にえらぶ
function line(g, m) {
  const a = aim(g, m), c = worth(g.board[to(m)]), t = to(m), check = a.hit.some(s => Math.abs(after(g, [m]).b[s]) === 8);
  let best = null;
  g.make(m);
  for (const r of g.legal()) {
    const lost = worth(g.board[to(r)]), away = a.hit.includes(from(r)), s = marks(g.board, a.hit, r); g.make(r);
    let top = null;
    for (const x of g.legal()) {
      if (!s.includes(to(x))) continue; // 取る手は、ねらった駒を取るものだけ
      const v = now(g, x), rank = (from(x) === t ? 100 : 0) + v;
      if (c - lost + v >= 2 && (!top || rank > top.rank)) top = { x, v, rank };
    }
    g.unmake();
    if (!top) continue;
    // 形の自然さ → 相手にとってのよさ(こちらの得が小さい)の順
    const shape = (away && from(top.x) === t ? 2 : away || (check && from(top.x) === t) ? 1 : 0), score = shape * 1000 - (c - lost + top.v) * 10 + (away ? worth(after(g, [r]).b[to(r)]) : 0);
    if (!best || score > best.score) best = { score, moves: [m, r, top.x], gain: c - lost + top.v };
  }
  g.unmake();
  return best;
}
// 名前は、本当に当てはまる時だけ
function title(g, m, a = aim(g, m)) {
  const f = from(m), drop = f > 80, t = drop ? f - 81 : Math.abs(g.board[f]), p = m >> 14 ? t + 8 : t, { b } = after(g, [m]), s = to(m), king = a.hit.some(x => b[x] === -8), other = a.hit.filter(x => b[x] !== -8);
  if (p === 3) return 'ふんどしの桂';
  if (p === 4 && drop && a.hit.every(x => (x / 9 | 0) === (s / 9 | 0) + 1 && Math.abs(x % 9 - s % 9) === 1)) return '割り打ちの銀';
  if (king && other.some(x => b[x] === -7)) return '王手飛車取り';
  if (p === 7 && a.hit.length === 2 && a.hit.every(x => (x / 9 | 0) === (s / 9 | 0) || x % 9 === s % 9) && ((a.hit[0] / 9 | 0) === (s / 9 | 0)) !== ((a.hit[1] / 9 | 0) === (s / 9 | 0))) return '十字飛車';
  return '';
}
function explain(g, m) {
  const a = aim(g, m), { b } = after(g, [m]), king = a.hit.some(s => b[s] === -8), name = title(g, m, a), n = names(b, [...a.hit].sort((x, y) => (b[y] === -8) - (b[x] === -8)));
  const out = [`${moveText(g, m)}は、${n.join('と')}を同時にねらっています。`, ...(king ? ['王手なので、相手はまず玉を守らなければなりません。'] : both(g, m) ? [a.hit.length > 2 ? '相手は全部は守れません。' : '相手は両方は守れません。'] : [])];
  if (name) out.push(`これは「${name}」です。`);
  return out;
}
// 保存: { best: [やさしい, ふつう, むずかしい] の1回目で正解した数 }
function readFork(t) { let s = null; try { s = JSON.parse(t); } catch (e) {} const b = s && Array.isArray(s.best) ? s.best : []; return { best: LEVELS.map((_, i) => Number.isInteger(b[i]) && b[i] > 0 && b[i] <= TEN ? b[i] : 0) }; }
const api = { NAME, POINT, TEN, MISS, LEVELS, DATA, place, pair, see, aim, isFork, now, sure, both, solve, parse, write, mirror, game, build, order, moveText, after, why, line, title, explain, readFork };
if (isNode) module.exports = api; else root.ShogiFork = api;
})(this);
