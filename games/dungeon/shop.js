// おみせやさん(あそび小屋): 買い物の お金を ぴったり 出す・おつりを わたす。ui.js とテスト(node)で使う
(function (root) {
'use strict';
const LEN = 8, LATE = 6, MOST = 20; // お客さんの数 / この番目からは 品物が 3つ / いちどに 出せる お金の枚数
const WARE = [['🍙', 'おにぎり'], ['🍞', 'パン'], ['🍎', 'りんご'], ['🥛', 'ぎゅうにゅう'], ['🍪', 'クッキー'], ['🍌', 'バナナ'], ['🍩', 'ドーナツ'], ['🧀', 'チーズ'], ['🍇', 'ぶどう'], ['🥕', 'にんじん'], ['🍰', 'ケーキ'], ['🍅', 'トマト']];
// pay: お客さんが 出すお金(0なら、合計を ぴったり 出す) coin: 使うお金 lo,hi: 1つの ねだん step: ねだんの きざみ max: 合計の いちばん大きい数
const LEVEL = [
  { id: 'shop1', n: 'ぴったり はらう', d: '品物は ぜんぶで いくら？ 30円まで', pay: 0, coin: [10, 5, 1], lo: 2, hi: 15, step: 1, max: 30 },
  { id: 'shop2', n: '100円の おつり', d: '100円を もらって、おつりを わたす', pay: 100, coin: [50, 10, 5, 1], lo: 8, hi: 60, step: 1, max: 95 },
  { id: 'shop3', n: '1000円の おつり', d: '1000円を もらって、おつりを わたす', pay: 1000, coin: [500, 100, 50, 10], lo: 50, hi: 600, step: 10, max: 950 }];
const WHO = ['mouse', 'cat', 'frog', 'mush', 'bee', 'owl', 'dog', 'bat', 'ghost', 'crab', 'chick', 'monkey']; // お客さん(6階までに 出る敵だけ)
const mix = (l, rnd) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
// 問題の列 [{ who, buy: [[絵, 名前, ねだん]], sum: 合計, pay, want: 出すお金 }]。同じ答えは 続けて 出ない
function ask(level, rnd = Math.random) {
  const L = LEVEL[level], who = mix(WHO, rnd), out = []; let last = 0;
  while (out.length < LEN) {
    const buy = mix(WARE, rnd).slice(0, out.length + 1 >= LATE ? 3 : 2).map(w => [...w, L.lo + (rnd() * ((L.hi - L.lo) / L.step + 1) | 0) * L.step]), sum = buy.reduce((a, w) => a + w[2], 0), want = L.pay ? L.pay - sum : sum;
    if (sum > L.max || want === last) continue;
    last = want; out.push({ who: who[out.length], buy, sum, pay: L.pay, want });
  }
  return out;
}
function few(want, coin) { let n = 0; for (const c of coin) { n += want / c | 0; want %= c; } return n; } // いちばん少ない枚数(coin は 大きい順)
const api = { LEN, LATE, MOST, WARE, LEVEL, WHO, ask, few };
if (typeof module !== 'undefined') module.exports = api; else root.DungeonShop = api;
})(this);
