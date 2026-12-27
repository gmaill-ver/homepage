// 我が家ダンジョン: タイトルの横長ドット絵(160×72)。CSS で image-rendering:pixelated にして拡大する
(function () {
'use strict';
const W = 160, H = 72;
function banner(cv) {
  cv.width = W; cv.height = H; const c = cv.getContext('2d'), r = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
  let seed = 7; const rnd = n => (seed = seed * 1103515245 + 12345 & 0x7fffffff, (seed >> 8) % n);
  // 夜空: 段ごとの色と、さかい目の市松
  const sky = ['#10122e', '#161a3e', '#1e2450', '#2a3163', '#3b4076', '#554f86'], b = 10;
  sky.forEach((col, i) => { r(0, i * b, W, b, col); if (i) for (let x = 0; x < W; x += 2) { r(x, i * b - 1, 1, 1, col); r(x + 1, i * b, 1, 1, sky[i - 1]); } });
  for (let i = 0; i < 46; i++) { const x = rnd(W), y = rnd(38); r(x, y, 1, 1, i % 4 ? '#8c93c8' : '#fff3cf'); }
  for (const [x, y] of [[22, 12], [58, 7], [101, 14], [150, 30]]) { r(x - 1, y, 3, 1, '#c9cdf0'); r(x, y - 1, 1, 3, '#c9cdf0'); r(x, y, 1, 1, '#fff'); }
  // 月
  const disc = (cx, cy, q, col) => { for (let y = -q; y <= q; y++) for (let x = -q; x <= q; x++) if (x * x + y * y <= q * q + q * .6) r(cx + x, cy + y, 1, 1, col); };
  disc(132, 16, 9, '#e9d9a0'); disc(131, 15, 8, '#fff2c4'); r(127, 12, 3, 2, '#ead9a2'); r(133, 17, 4, 3, '#ead9a2'); r(129, 19, 2, 1, '#ead9a2');
  // 雲
  const cloud = (x, y, w, col) => { r(x, y, w, 2, col); r(x + 4, y - 1, w - 10, 1, col); r(x + 3, y + 2, w - 5, 1, col); };
  cloud(112, 23, 30, '#6a6598'); cloud(8, 27, 26, '#4a4a80'); cloud(38, 21, 18, '#343a6c');
  // 遠くの山と、手前の丘
  const hill = (f, col, top) => { for (let x = 0; x < W; x++) { const y = Math.round(f(x)); r(x, y, 1, H - y, col); if (top) r(x, y, 1, 1, top); } };
  hill(x => 46 - 5 * Math.sin(x / 13) - 3 * Math.sin(x / 5.3 + 1), '#25305a');
  hill(x => 51 - 3 * Math.sin(x / 9 + 2), '#1e3a4c');
  const top = x => 46 + ((x - 80) / 20) ** 2 * 1.3;
  hill(x => Math.min(66, top(x)), '#2f6b45', '#5fa653'); hill(x => Math.min(68, top(x) + 5), '#285c40');
  for (let i = 0; i < 70; i++) { const x = rnd(W), y = Math.round(Math.min(66, top(x))) + 3 + rnd(20); r(x, y, 1, 2, i % 3 ? '#3d7f4c' : '#1f4a36'); }
  // 木
  const tree = (x, y) => { r(x + 3, y + 9, 2, 5, '#5a3d2a'); r(x + 2, y, 4, 2, '#3c8a50'); r(x + 1, y + 2, 6, 3, '#34794a'); r(x, y + 5, 8, 4, '#2a6641'); r(x + 2, y + 2, 2, 2, '#5cae62'); r(x + 1, y + 6, 2, 1, '#3c8a50'); };
  tree(44, 39); tree(33, 43); tree(112, 40);
  // 我が家
  r(63, 32, 34, 15, '#e8cfa0'); r(63, 32, 34, 2, '#b08a62'); r(63, 32, 2, 15, '#c9a878'); r(95, 32, 2, 15, '#c9a878'); r(63, 46, 34, 1, '#7a5a44');
  r(87, 16, 5, 9, '#9a5a4a'); r(86, 15, 7, 2, '#c07a62'); r(90, 17, 2, 8, '#7a4238');
  for (let i = 0; i < 12; i++) { const y = 20 + i, x = 72 - i; r(x, y, 16 + i * 2, 1, i % 3 === 2 ? '#8f3432' : '#c04c40'); r(x, y, 2, 1, '#e07a5c'); r(x + 14 + i * 2, y, 2, 1, '#7a2a2c'); }
  r(60, 32, 40, 1, '#6a2428'); r(77, 24, 6, 5, '#6a2428'); r(78, 25, 4, 4, '#ffd978'); r(80, 25, 1, 4, '#6a2428');
  const win = x => { r(x, 36, 8, 7, '#7a5a44'); r(x + 1, 37, 6, 5, '#ffd978'); r(x + 1, 37, 3, 2, '#fff2b8'); r(x + 4, 37, 1, 5, '#7a5a44'); r(x + 1, 39, 6, 1, '#7a5a44'); };
  win(66); win(86); r(76, 36, 8, 11, '#5a3a2c'); r(77, 37, 6, 10, '#8a5636'); r(81, 41, 1, 2, '#ffd978');
  for (const [x, y] of [[90, 12], [92, 9], [91, 8], [95, 5], [94, 4]]) r(x, y, 3, 2, '#7a78a8'); // けむり
  // 床下への光る扉: 丘のふもとの石のアーチから光がもれる
  const glow = (x, y, w, h, o) => r(x, y, w, h, `rgba(255,205,96,${o})`);
  glow(62, 66, 36, 6, .16); glow(66, 63, 28, 9, .2); glow(69, 53, 22, 19, .22);
  r(71, 54, 18, 18, '#4a4a5c'); r(73, 52, 14, 2, '#4a4a5c'); r(71, 54, 3, 18, '#6e6e84'); r(73, 52, 13, 1, '#8a8aa2'); r(86, 54, 3, 18, '#5a5a70');
  for (let y = 57; y < 72; y += 4) { r(71, y, 3, 1, '#3a3a4a'); r(86, y, 3, 1, '#3a3a4a'); } r(76, 52, 1, 2, '#3a3a4a'); r(83, 52, 1, 2, '#3a3a4a');
  r(74, 56, 12, 16, '#ffc24a'); r(75, 55, 10, 1, '#ffc24a'); r(75, 57, 10, 15, '#ffe08a'); r(77, 58, 6, 14, '#fff6d0');
  r(74, 56, 4, 16, '#8a5636'); r(75, 55, 3, 1, '#8a5636'); r(77, 56, 1, 16, '#5a3a2c'); r(74, 60, 4, 1, '#5a3a2c'); r(74, 67, 4, 1, '#5a3a2c'); r(76, 63, 1, 2, '#ffd978'); // 半分あいた扉
  r(79, 68, 7, 1, '#d99a3a'); r(79, 70, 7, 1, '#c07f2c');
  for (const [x, y] of [[68, 58], [92, 55], [65, 63], [95, 62], [81, 49], [90, 66]]) r(x, y, 1, 1, '#ffe9a0');
}
window.DungeonScene = { banner };
})();
