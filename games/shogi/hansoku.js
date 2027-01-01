// 反則の見分け: 「この手は指せる？指せない？」を答える練習。hansoku.html とテスト(node)で使う
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined';
const { checkers, moveName } = isNode ? require('./ui.js') : root.ShogiUI;
const { parse, write, mirror, game } = isNode ? require('./tsumero.js') : root.ShogiTsumero;
const TEN = 10;
const LEVELS = [{ n: 'やさしい', d: '二歩など、基本の反則' }, { n: 'ふつう', d: '王手や成りの決まりも' }, { n: 'むずかしい', d: '打ち歩詰めなど、まぎらわしい手' }];
const ANS = [[true, '指せる'], [false, '指せない']];
const KN = ['', '歩', '香', '桂', '銀', '金', '角', '飛', '玉'];
const from = m => m & 127, to = m => m >> 7 & 127, rank = sq => sq / 9 | 0, SELF = ['into', 'pin', 'ignore'];

// この手の反則を全部返す(なければ [])。あなた(▲)の番の局面で調べる。駒の動き方そのものは正しい手が前提
function faults(g, m) {
  const f = from(m), t = to(m), pr = m >> 14, drop = f > 80, type = drop ? f - 81 : g.board[f], out = [];
  const dead = (type <= 2 && rank(t) === 0) || (type === 3 && rank(t) < 2), checked = g.inCheck();
  if (drop && type === 1 && g.board.some((p, i) => p === 1 && i % 9 === t % 9)) out.push('nifu');
  if (drop && dead) out.push('dead');
  if (!drop && !pr && dead) out.push('deadmove');
  if (pr && (type >= 8 || type === 5 || (rank(f) > 2 && rank(t) > 2))) out.push('nari');
  g.make(m);
  if (g.inCheck(1)) out.push(type === 8 && !drop ? 'into' : checked ? 'ignore' : 'pin');
  else if (drop && type === 1 && g.inCheck() && !g.hasLegal()) out.push('uchifu');
  g.unmake();
  return out;
}

/* ---- 問題 ---- */
// 1問 = "指し手の番号 盤 持ち駒"(書き方は詰めろの見分けと同じ)。種類ごとに分けて入れる。wip/make63-hansoku.js で作る
const DATA = [
{ nifu: ['5458 6k2/9/1p5g1/9/2P1p4/7P1/N1B3P2/5K3/5N3 PGsg','1874 2k4s1/9/9/9/1N2gP1r1/L8/9/8K/9 PGl','3410 9/p7s/n2k3p1/8s/2P5R/9/9/3K5/6P1P PLg','8274 6s2/9/1P3k3/9/9/9/K8/3S3N1/7B1 Pp','6866 9/8k/3s5/s8/1l1P5/9/1N7/8P/2K2P3 PG','4306 1k3p3/9/r8/5n3/9/5N2P/9/9/G2K2P2 Plg','9682 3g5/8k/5p3/s8/5gp2/9/P8/K2P5/2N6 Ppg','1746 9/7k1/l3P4/8p/n2p1P1P1/9/7K1/1P7/9 Pp'],
  dead: ['595 1p7/9/4k4/2p6/L8/9/9/KL7/9 Lls','210 p6g1/8k/9/1l7/2SPG4/9/5K3/9/7P1 Ppl','210 n5pk1/3l5/1p1bb4/9/9/9/5K3/3P5/9 Pp','2260 9/3p5/4s1k1s/2l6/5P3/9/2R6/8K/1GP6 NG','851 2p6/5pk2/7p1/9/r8/9/3P3K1/6N1P/8B LG','84 5r3/9/3p3k1/9/5p3/9/9/5P2S/5K2B Nss','980 1k7/9/9/3g5/1S3g3/2L6/1L7/6P1R/G4K2R Nns','467 2r1k4/9/9/9/3l5/7LP/9/4P4/K5P2 Lg'],
  into: ['6967 3r1s3/p2k5/7l1/9/l3P4/9/lK7/9/2P6 -','8255 3k4p/7g1/9/9/3S5/1P2R1P1P/2b6/K8/9 L','8782 9/4k4/7b1/9/p8/7S1/3Rs4/5r3/2G3K2 Pgg','6329 7g1/9/k2s5/1p1p1l3/4p4/9/3K5/9/9 Pn','9289 k8/p6g1/5p2p/9/7P1/9/2b6/8P/bK7 ps','8909 3p3k1/4r4/9/6s2/7N1/4P4/5s3/9/5K3 -','9038 7p1/7k1/8r/9/1p4p2/6B2/8g/7r1/2P3K2 Nl','6967 2k1p4/n3r2s1/6p1p/1b1b5/6L2/9/1K7/9/9 Nl'],
  nari: ['22714 4k4/6p2/5r3/9/p3N3p/5N3/4PK3/9/9 Lg','25423 5k3/2p6/9/9/1r2NP3/9/9/9/2K4P1 Ps','24878 3p4k/9/9/9/3BPr3/1B7/3P5/5G2S/3KL4 Lll','23230 1p5l1/5k3/9/9/1g3s3/9/8P/B8/3K5 ps','22327 1r7/9/3bg1k2/9/9/L8/1P2R4/9/K8 Gg','25423 8k/9/n1s5s/3r5/3b4p/9/8K/9/7P1 s'],
  aite: ['6994 9/1p5p1/6k2/2l6/9/p4P3/9/9/4K1P2 PNp','8146 9/p8/3bk4/s8/3Gp3P/9/9/4K4/G8 PNs','10322 9/9/5k3/1g4gpp/4p4/2P6/4PP3/9/3K5 PSpn','4306 8k/9/p8/g1s6/9/2P3p2/5P3/3K5/9 Ppl','9170 9/1k6b/4b4/9/3P1N1n1/8p/3KP4/9/2S6 P','9042 9/6k2/p2np4/b6p1/9/9/3P2P2/LK6P/9 Ppn','1746 9/1l4p2/8k/5p3/3gp4/9/9/3K5/7S1 PNpn','2386 k3p4/9/1p7/p7s/3p4P/9/9/5P1K1/1PP6 P'],
  edge: ['1874 2k6/9/9/9/7S1/7R1/4K4/1L1P5/2G6 PLl','2644 3p3k1/3l5/9/3l5/7p1/7GN/9/3P5/2P3K2 Np','3412 3k5/5p3/1p7/6r2/2B6/9/9/3P5/2B4K1 N','1875 5p3/1k6p/9/9/p3RP3/9/7P1/1P5K1/9 LN','2002 p3n2k1/9/n8/r3n4/3g5/8P/2P3K2/8R/9 Ppl','2516 9/pk7/9/1p2g4/3R1p1NS/9/3G5/5K3/1P7 Nn','1618 4p4/9/8k/p8/1p1n5/6S2/3K5/1SB6/6BP1 P','3028 4n1s1k/9/9/7p1/3N5/9/9/6P2/3K1G3 Npg'],
  narieru: ['17951 6p2/1g7/8k/2l1N4/4P4/9/9/1G3K3/9 -','16909 n4k3/4P4/1s7/9/9/9/9/7SN/2P1K4 Nln','17425 2r4p1/6k1P/2b5l/9/3SP4/7R1/2L6/2K6/9 G','17425 1k7/5lp1P/1p7/9/2P4n1/9/9/9/5PSK1 Ps','17101 9/1r7/k7p/N3s4/1p7/3P5/4S4/1K7/5L3 L','16522 9/1L2k4/3gp4/9/6P2/6R2/7K1/9/4P2S1 l','17951 9/p6k1/1p7/4N4/2g6/4P4/R2K5/9/9 L','17194 k8/1P7/3p5/9/6L2/9/2R5P/2GP1L3/1N5K1 g'],
  king: ['6458 1s7/9/3pk4/1r7/1Ps6/3nSl3/4K4/4P4/9 pp','9536 5b3/2s3k2/8p/6p2/4p4/9/9/sK7/6R2 Pnn','9031 1b7/1pp3k2/9/2b6/4p4/9/2S4P1/P6lK/9 ss','8763 6r2/6k2/l8/3n4p/4sg1b1/6r2/5K3/9/3N5 ls','9418 1k7/8n/1p1n5/9/9/P8/4s4/8R/1sK5G Gpg','7492 1b7/9/3k4p/9/9/3P5/2S6/5K1l1/8L ps','9416 3k3p1/4l4/9/9/7P1/1b1P5/6P2/9/Ks1G5 pn','8395 6b2/3k5/9/9/2N2B2p/1g2S2S1/4r4/1P1S5/3K5 -'] },
{ nifu: ['5330 3l1s3/1p4b2/2k6/5Pp1l/9/7N1/5B3/9/2K6 P','3666 1k7/9/9/5n1p1/1P1n5/7P1/G8/1B7/L3K4 PNp','8914 l2k5/9/9/P8/4p1Pp1/8P/9/1KN5N/9 Pn','4434 4k4/1g7/9/9/g2L1b1p1/9/2SP1K3/7P1/3S5 P','3922 5p3/4p1k2/p2gl4/4P4/4L4/5P3/K6N1/8L/3P5 Pp','2770 9/1b7/1k7/2P6/1SLB5/4S4/1R1PK2P1/9/9 Pg'],
  deadmove: ['396 5p3/3Lp2s1/2k6/9/9/G8/6N2/4P4/7K1 Ln','654 9/5Lk2/9/9/9/4P4/K1SP5/2G2P3/4B4 Np','459 9/8k/7p1/9/5R2p/9/P8/9/3LK4 P','1436 8k/9/7p1/1N1p5/5b3/3R5/9/6P2/1P1N3K1 p','19 9/n3s4/1N1k5/2n6/7p1/9/K1B1L4/9/9 L','2083 3r5/2k6/p8/8N/9/9/GP7/4G4/KL7 p'],
  nari: ['24778 2s6/9/2p5k/9/4p4/9/1KG6/9/2S6 Gl','22096 1l7/4g4/4k4/4p4/1G4p2/1P7/4K4/9/8R P','25166 9/2p4k1/9/4r4/5PP2/3PP4/9/9/2K3B2 ns','26062 6k2/9/2n6/9/1p7/8P/6P2/3S5/K5R2 g','26315 3p4s/p3k4/4b3s/9/5P3/3P5/9/2K6/3R5 P','25140 9/6k2/1p1p1n2l/4ll3/9/4N2B1/9/1K7/9 Sns'],
  pin: ['7619 3k2br1/9/9/b2g5/3N5/9/9/4S4/2R2K3 s','5177 2p4k1/9/9/7l1/5p2s/8N/r2N1K3/4P3P/9 n','6718 6r2/3k5/9/5p1n1/3p5/6B1l/4P3S/8K/N5P2 P','7877 4k4/9/6p2/2s2r3/3b2R2/G8/8S/4S1S2/P6K1 n','5445 1g1b5/9/4k4/9/2l1s4/9/9/2Pr2RK1/5B3 pp','8763 9/9/1k4r2/7p1/L1pP5/5NbL1/5G3/9/3K5 -'],
  ignore: ['8136 9/4kn3/9/1p2g4/2bP5/9/P2K2r2/9/G3B4 p','7507 2k6/4p4/s5b2/7g1/1n6p/9/9/1K4B2/9 Lg','6311 p5k2/4p1n1s/9/9/3S3P1/9/8N/P8/1r2K4 ns','6866 5p3/lkb5n/9/6n2/3S5/9/R6K1/2P6/9 Ppg','9774 5p3/9/k8/l3n4/7pP/1B7/K8/9/9 -','9279 4k4/5p3/9/5l1n1/2l6/4P4/5K3/G7N/5P1P1 -'],
  tokin: ['7506 4+P4/1k1p5/9/rp7/p1b4g1/2P6/9/9/5K3 Pnn','7250 9/9/2+P2k3/9/p1pN5/8P/4L4/K8/1S7 PGp','7506 4p4/k8/5n2p/9/1P2+PP3/9/9/9/3G3K1 PL','9170 p8/7p+P/k1s6/9/2b1s4/9/2P2P3/1K2L4/9 PSl','4306 3kp1+P2/9/9/9/p5gpp/9/6L2/9/3K5 P','4178 3pl1k2/3n3s1/5+P3/3s5/4p4/9/9/9/6K2 P'],
  back: ['21012 6p2/6k2/2B6/3pn4/2P4S1/9/5K3/3P5/9 -','21782 9/s8/4Bk3/9/9/9/PP5B1/9/2KN4P pn','20762 9/3p5/1k5bS/9/6g2/9/8P/9/7K1 Spg','20889 8k/n8/5p1B1/p7n/1p4P2/9/1K2N4/P8/9 g','24471 3p5/1gr6/2p1kB3/9/1N5G1/9/3S3S1/9/K8 G','21655 9/2p1s4/2k1sR3/9/4P1l2/9/5K2P/9/4B4 -'],
  fix: ['8910 6p1s/5k2l/9/2p6/9/8B/2P1P4/S6P1/6K1r S','7879 2p6/9/5k3/p3p4/G4g3/2P5r/9/1G6K/L2P4P -','7612 6r2/3k1g3/5n3/9/3P5/9/6K2/5NN2/5N3 Ll','8773 2p4k1/9/6r2/9/9/9/3PL4/1PR3K2/2P3N2 -','7634 6p2/9/4k4/5gn1p/1p3s3/9/4r3K/P3P4/6P2 Pnn','7104 9/7k1/1gp6/9/3l5/1PNb2S2/3P5/1K4S1S/9 S'],
  edge: ['2259 4k4/9/9/1g1n5/B6b1/2N2G3/3P1P3/1K7/9 L','2900 4k4/pr5r1/9/2p3p2/9/9/8P/P5K2/3S5 NS','2900 8b/5p3/6pk1/2r6/2s5B/P2N5/2K6/9/9 NGps','2003 3k5/9/1p7/3s4g/5p3/9/1P7/3K5/6L2 PLng','2131 3k5/2p6/9/9/1P3b3/1B2G4/2P2P3/K8/3P5 LS','2388 5r3/7p1/4k4/9/L8/6P2/6K2/2P6/6B2 PN'],
  king: ['8910 9/1p1p5/4k4/9/1n3S3/9/4+p3S/6b2/P5K2 g','7879 5s3/8k/9/3p5/7P1/6P2/S8/8K/7N1 Sln','7363 3g3k1/7p1/9/1pp6/p8/9/3n4P/4K4/9 Lp','7750 4l4/g2b3p1/k8/2r6/8R/7G1/5P3/6bK1/6P2 N','8771 9/4k4/8s/4p2g1/g2r2n2/2s6/2P6/4KbP1B/9 Lp','5814 1p1p1k3/9/2r1ns3/2r6/1l1P5/1N7/K8/9/9 l'],
  into: ['9029 1r5r1/k5p1l/9/9/9/3S2n1B/5L2P/6Kb1/6P2 S','8781 2gk5/6g2/8p/9/9/9/3pb4/3GN2N1/3P1K3 lg','6202 8p/5l1k1/9/2n6/2+p6/2Nl5/4K2P1/1P7/9 Pln','7103 9/9/5k3/9/9/2+p6/3G5/K8/PPP1N4 p','5943 2pb4k/9/8l/1+pl6/1p7/1b7/1K7/P8/6P2 Ns','9022 9/9/3pk3p/5gs2/4GPp2/9/6gRK/3G4N/9 Ns'],
  funari: ['3144 1sp4k1/9/3S5/6s2/7r1/9/6P2/2R2K3/B8 S','2736 5p3/3p2k2/1p7/7L1/1r3P3/3R3SP/P8/9/5K2L s','1181 5k3/8p/3g5/2B4n1/6G2/7S1/4P4/3P2K2/7L1 pl','3105 9/7n1/1k6b/6P2/p8/P8/9/1S2K4/9 Gpl','1869 8k/8b/8P/8r/S6G1/9/9/S8/3K1L3 ps','3363 8p/1k7/9/8S/N7P/9/2P1K4/9/3P5 Pg'] },
{ uchifu: ['2258 8k/9/9/2p6/3P5/9/3B3L1/3N5/3KP4 PSsg','1234 k8/1p7/+P8/3r1b3/8s/3P5/1G4LBL/8K/2N6 PGpg','2258 8k/7s1/7G1/7p1/1N7/9/1B5BN/6K2/1L2PP3 Pp','1234 k8/9/2G6/2B6/g8/9/3L5/4K4/1L7 Pg','2130 6pkn/8p/7S1/2l6/p3L2B1/3G5/9/7K1/2P6 PNpl','3282 6g2/5GSk1/5Bp2/9/G8/9/8L/3P5/4K3P P','2642 1R7/S1k6/3nG4/9/5G3/1S7/9/1P1K3B1/7N1 PNn','1490 2kp5/9/2S6/2B4p1/4p4/3B5/2K6/8P/1R7 P','2386 9/kS7/2+P6/9/pGpp5/7R1/2S3B2/L8/3K4G Pp','2386 9/k8/1R7/G8/gl1B5/7G1/9/7B1/5K3 PNpl'],
  pin: ['9390 l5k2/1sp1b4/l1l6/9/b7g/1R1R5/6P2/3K5/9 G','7750 8g/9/7k1/9/1N1p1pp2/9/5P2b/6NG1/6K2 -','8395 9/7k1/7pp/9/GnG2P3/6P2/L8/3P5/1K1G2r2 pg','7234 3pkg3/p7b/9/9/4p1n2/9/P2l5/B2S5/2PK5 s','6469 5p3/2kn3p1/9/9/9/1P6B/8S/R4rNK1/9 pp','4921 9/p3k4/l8/9/5P1G1/6P2/r2NK4/3B2L2/3S5 ns'],
  into: ['7105 9/9/6l1k/9/6pb1/1pP6/1n1PGS3/P1K6/9 gg','5943 9/9/6k1g/p4g3/9/8P/1Kb3S2/1P7/9 p','8006 2b3k2/2l4n1/9/1b7/1L6P/8L/P7l/7KN/4P4 N','6587 9/1r7/4k4/9/6s1p/3N3bP/2B2K3/8G/9 G','6200 8r/1n3p3/6k2/3b5/9/G2n+p4/2K5G/B8/9 lg','8375 5r3/9/r3k1p2/2p2p3/2lp5/9/1K7/6B2/S8 ss'],
  ignore: ['7103 p5k2/9/3p5/3l5/5p3/6N2/8N/G2K5/2R6 Lgg','5074 9/7n1/5b1k1/p2p5/6s1p/2P6/9/9/P2r2K2 Ps','5061 3n5/2l1sp1k1/9/9/n3b4/9/6P2/6B2/KP2P4 p','9173 9/9/1pl5k/6n2/4n4/2PR1P3/8S/3K3r1/9 S','3906 1p7/8p/7k1/4b1p2/s8/G8/9/K1PR5/3P5 ls','6994 1n7/2k6/1p7/4p1r2/gS3s3/9/9/BP2P1K1G/9 P'],
  tsukifu: ['5814 6b2/9/9/ns+P6/kp7/9/PGN5S/8K/1B7 -','6846 8p/6s2/9/8l/6Bpk/N7g/7SP/4K4/5P3 P','5685 1p3p3/9/7sg/7pk/8g/7+PP/2P6/4K3R/9 Lgg','4653 6l1p/9/p8/klS6/1s1P5/PG7/9/5P1P1/7K1 l','5814 9/9/9/gg7/kn7/9/PP7/GN4P2/5N1K1 Sg','3492 9/l8/kl7/9/PS2B3S/9/5K3/G8/9 pl','4653 9/9/gg7/kp7/9/P6L1/L1RS5/1L7/K8 pn','3492 9/g1G6/kl7/9/PG1P5/9/3NK4/9/8L L'],
  fucheck: ['2258 8k/7s1/9/1g2s2l1/6B2/9/R3N4/9/1K2G4 Pp','3282 9/6sk1/8R/9/1P2n4/9/2R2G3/8P/2P5K P','2514 9/1k7/p1g6/9/2p1S4/3P5/1K7/9/1G4G2 P','2514 g8/1k7/2g6/9/1pl4p1/9/9/P2K5/8P Ppl','3410 7l1/7sk/9/6+P2/6SG1/1B7/3K5/6R2/1P7 Pl','2642 1G1p5/2k6/9/9/1Gl1G4/S4P3/9/1K2P4/6B2 Pl'],
  kinuchi: ['2134 8k/6G2/9/r5RG1/9/P8/5P1K1/9/7N1 SGg','1366 k8/2+P6/9/7b1/1B7/8N/9/6G2/3L1P1K1 LGp','2261 8k/7l1/7G1/9/3b5/1PG6/6L2/2K6/5P2G S','1366 k8/9/2G6/9/3S5/S8/R4P3/8K/9 NG','2134 8k/9/9/b5N2/2p1N4/9/9/1N7/1K1P2B2 PGg','1237 k8/9/G8/1b1b5/9/9/8S/P8/1K2G1P2 Sg'],
  along: ['6331 9/6p2/4k4/5p3/9/P3b2P1/4LG3/2P3K2/5P3 p','9676 1p2s1sp1/8s/k4g3/9/4n4/9/9/9/r3GK3 ln','7225 6p2/1b2p4/2k6/g8/2Sp5/4P3P/1K1G3r1/9/9 -','7490 4n4/1p3pk2/7b1/9/P8/5RN2/4b3G/1P1G2N2/2K6 pp','5428 9/2k1n4/4b4/9/PS2L4/7S1/2P5K/7P1/9 p','7490 4s4/9/1k3l3/9/6lNL/9/4b4/2NS5/2KRP2P1 Gp'],
  tokin: ['9298 5k1p1/+P7s/pn7/9/1p1p5/7G1/9/9/6K2 Pn','1234 9/1k7/9/9/+P1L5R/9/G1L2K1L1/7P1/5B3 PNp','1746 7k1/9/9/p3+P4/1n1P1R3/7PS/7S1/2K6/9 PSl','6994 4r4/2lp5/+P1k6/2p3r1p/2N3P2/9/1L6K/6L2/9 PSpl','1362 2n2k3/9/9/1+P7/5P1G1/9/4S4/9/P1GK4P P','9426 3b5/sl6k/4p4/1+Pn6/7g1/1N5L1/5K3/9/9 Pn'],
  king: ['7103 9/2k2g3/4p4/3p3n1/1r1P1g3/1P7/1p7/K8/4B4 -','9407 3k3rp/5pp2/6b2/9/1n7/L8/1GP5L/K5R2/9 Pp','7879 8k/9/9/2n6/2p4S1/9/1PL4l1/4R2PK/2N6 Ls','7233 1k3gr2/9/1p7/7s1/R6p1/9/3n5/+p1KP5/9 -','7750 9/2r5k/p3p2p1/8p/5P2s/4P4/1P4p2/3G3KB/3G5 Gpp','8393 5k3/9/7p1/b8/9/S8/1N7/l8/1K1N1PR2 p'] }
];
const NG = ['nifu', 'dead', 'deadmove', 'nari', 'into', 'pin', 'ignore', 'uchifu'];
const isOk = kind => !NG.includes(kind);
const flipMove = m => { const s = sq => sq - sq % 9 + 8 - sq % 9, f = from(m); return (f > 80 ? f : s(f)) | s(to(m)) << 7 | (m >> 14) << 14; };
function build(level, kind, i, flip) {
  const p = parse(DATA[level][kind][i]);
  return { level, kind, i, flip: !!flip, own: false, b: flip ? mirror(p.b) : p.b, hand: p.hand, m: flip ? flipMove(p.n) : p.n, ans: isOk(kind) };
}
// 手の名前と、やることの説明
function say(q) {
  const g = game(q), m = q.m, f = from(m), drop = f > 80, type = drop ? f - 81 : g.board[f];
  const keep = !drop && !(m >> 14) && type < 8 && type !== 5 && (rank(f) < 3 || rank(to(m)) < 3);
  return { name: '▲' + moveName(g, m) + (keep ? '不成' : ''), how: drop ? `持ち駒の${KN[type]}を打つ` : `オレンジ色の枠の駒を動かす${m >> 14 ? '（成る）' : keep ? '（成らない）' : ''}` };
}
const WHY = {
  nifu: () => '指せません。同じたての列に、自分の歩がもういます。歩を2枚ならべる「二歩（にふ）」は反則です。',
  dead: k => `指せません。そこに${k}を打つと、もう先へ動けません。「行き所のない駒」になる手は反則です。`,
  deadmove: k => `指せません。成らないと、${k}はもう先へ動けません。ここへ進むなら、必ず成ります。`,
  nari: () => '指せません。成れるのは、敵の陣地（上の3段）に入る時、中で動く時、出る時だけです。この手はどれでもないので、成れません。',
  into: () => '指せません。動いた先は、相手の駒がきいています。玉が取られる手は反則です。',
  pin: k => `指せません。${k}が動くと、うしろの相手の駒が、あなたの玉に当たります。玉が取られる手は反則です。`,
  ignore: () => '指せません。いま王手がかかっています。この手では王手が残り、玉が取られます。王手は必ず防ぎます。',
  uchifu: () => '指せません。持ち駒の歩を打って詰ませるのは「打ち歩詰め（うちふづめ）」という反則です。',
  aite: () => '指せます。同じ列にあるのは相手の歩です。二歩になるのは、自分の歩が2枚ならぶ時だけです。',
  edge: k => `指せます。ここなら、${k}はまだ先へ動けます。行き所のない駒にはなりません。`,
  narieru: k => `指せます。成れば動けるので、だいじょうぶです。${k}は、成らずにここへは進めません。`,
  tokin: () => '指せます。同じ列にあるのは「と金」です。と金は歩に数えないので、二歩になりません。',
  back: () => '指せます。敵の陣地から外へ出る手でも、成ることができます。',
  fix: () => '指せます。この手で王手を防げています。',
  king: (k, take) => take ? '指せます。取る駒には、相手のほかの駒がきいていません。玉で取っても、取られません。' : '指せます。動いた先には、相手の駒がきいていません。玉は取られません。',
  funari: k => `指せます。敵の陣地では、成るか成らないかを選べます。この${k}は、成らなくてもまだ動けます。`,
  along: () => '指せます。この駒を動かしても、あなたの玉はまだ守られています。玉が取られないので、反則ではありません。',
  fucheck: () => '指せます。歩を打って王手をするのは、かまいません。相手に受ける手があるので、打ち歩詰めではありません。',
  kinuchi: k => `指せます。これで詰みです。打って詰ませるのが反則なのは、歩だけです。${k}は打って詰ませられます。`,
  tsukifu: () => '指せます。これで詰みです。盤の上の歩を進めて詰ませる「突き歩詰め」は、反則ではありません。'
};
// 答えのあとで見せるもの { text, marks: 盤で印をつけるマス, after: 指した形で王が取られる様子を見せるか }
function solve(q) {
  const g = game(q), f = from(q.m), t = to(q.m), type = f > 80 ? f - 81 : g.board[f], col = p => [...g.board].map((x, i) => x === p && i % 9 === t % 9 ? i : -1).filter(i => i >= 0);
  const marks = q.kind === 'nifu' ? col(1) : q.kind === 'tokin' ? col(9) : q.kind === 'aite' ? col(-1) : q.kind === 'uchifu' ? [g.king[1]] : [];
  return { text: WHY[q.kind](KN[type], g.board[t] < 0), marks, self: SELF.includes(q.kind) };
}
// 指したあとの盤。玉が取られる手は、あなたの番のままにして、王手の印が出るようにする
function after(q) { const g = game(q); g.make(q.m); if (SELF.includes(q.kind)) g.side = 1; return g; }

const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// 1回分(10問) [種類, 番号, 左右反転]: 「指せる」は4〜6問。反則や指せる手の種類は、順ぐりに出して偏らないようにする
function order(level, rnd = Math.random) {
  const yes = 4 + (rnd() * 3 | 0), out = [];
  for (const [ok, n] of [[true, yes], [false, TEN - yes]]) {
    const kinds = shuffle(Object.keys(DATA[level]).filter(k => isOk(k) === ok), rnd), left = kinds.map(k => shuffle(DATA[level][k].map((_, i) => i), rnd));
    for (let j = 0; j < n; j++) out.push([kinds[j % kinds.length], left[j % kinds.length].pop(), rnd() < .5]);
  }
  return shuffle(out, rnd);
}
// 保存: { best: [やさしい, ふつう, むずかしい] の正解の数 }
function readHansoku(t) { let s = null; try { s = JSON.parse(t); } catch (e) {} const b = s && Array.isArray(s.best) ? s.best : []; return { best: LEVELS.map((_, i) => Number.isInteger(b[i]) && b[i] > 0 && b[i] <= TEN ? b[i] : 0) }; }
const api = { TEN, LEVELS, ANS, DATA, NG, isOk, faults, build, say, solve, after, order, readHansoku, flipMove, game, parse, write, checkers };
if (isNode) module.exports = api; else root.ShogiHansoku = api;
})(this);
