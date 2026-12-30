// 我が家ダンジョン: ドット絵の続き(動物・虫・ボス・道具・設備)。sprites.js のあとに読み込む
(function (root) {
'use strict';
const S = root.DungeonSprites || require('./sprites.js');
const BASE = { k: '#2b1d22', w: '#ffffff', p: '#ff9191', m: '#c2545a', n: '#2b1d22' };
// 8文字の行は左半分。右半分は鏡うつしにする
const add = (key, emoji, pal, text) => {
  const px = text.trim().split(/\s+/).map(r => r.length === 8 ? r + [...r].reverse().join('') : r);
  S.SPRITES[key] = { pal: Object.assign({}, BASE, pal), px }; if (emoji) S.BY_EMOJI[emoji] = key;
};
add('dust', '🫧', { o: '#b9c4d6', h: '#eef3fb', d: '#8d9ab0' }, `
........ ........ ........ ......kk ....kkoo ..kkoooo .kohhooo .kohoooo
koookooo koookooo koppoooo koooooom kooooooo .kdddddd ..kkkkkk ........`);
add('mouse', '🐭', { g: '#a9a3ad', n: '#ff7f95' }, `
........ .kkk.... kgppk... kgpppkkk kggpgggg .kkggggg ..kggggg ..kggkgg
..kggkgg ..kpgggn ..kggggw ...kkkkk ..kggwww ..kggwww ...kkkkk ........`);
add('bat', '🦇', { b: '#6d5aa8', v: '#4a3b7c', y: '#ffe05a', r: '#e2564f' }, `
........ ........ ....kk.. ....kbkk k...kbbb kk.kbbbb kvkkbbbb kvvkbyyb
kvvvbykb kvvvbbbb kvkvrrrr kk.kbbwb k...kbbb .....kkk ........ ........`);
add('cat', '🐱', { o: '#f0a04a', d: '#c9772c', m: '#3a3f5c', n: '#e0607a' }, `
........ .kk..... .kok.... .kopkkkk .kooodoo .koooodo .mmmmmmm .mmwkmmm
.koooooo .kowwwwn ..kwwwwk ...kkkkk ..koooww ..koooww ..kwkkkk ........`);
add('mush', '🍄', { r: '#e2473f', s: '#ffe6c4', h: '#ff8d7f' }, `
........ .....kkk ...kkrrr ..khrrww .khwwrww krrwwrrr krrrrrrr kkrrrrrr
..kkkkkk ...kssss ...kskss ...kskss ...kpssm ...kssss ....kkkk ........`);
add('bee', '🐝', { y: '#ffcf3f', c: '#d8f1ff', u: '#8cc7e8' }, `
........ .....k.. ......k. .uuu.kkk ucccukyy ucccckyy uccckyky .uuukyky
...kpyyy ...kyyym ...kkkkk ...kyyyy ...kkkkk ....kyyy .....kkk .......k`);
add('frog', '🐸', { g: '#63bf4b', l: '#e9f7b8', d: '#3f9138' }, `
........ ........ ..kkk... .kwwwk.. .kwkwkkk .kwkwggg .kgggggg kggggggg
kgpggggg kggmmmmm kggggggg .kggllll .kdkllll kggkllll kkkkkkkk ........`);
add('owl', '🦉', { b: '#9a6a3e', l: '#f1dcae', y: '#ffb52e', d: '#6f4826' }, `
........ .k...... .kk.kkkk .kbkbbbb .kbbbdbb .kbwwwbb .kbwkwbb .kbwwwby
.kbbbbyy kdbbllll kdbbldll kdbbllll kkbbldll ..kbllll ...kyykk ........`);
add('bomb', '💣', { b: '#4a4f66', h: '#aeb6d6', y: '#ffe05a', o: '#ff8a2a', f: '#d8c39a', s: '#e5a13b' }, `
.......y ......yo .......f .....kkk ...kkbbb ..kbbbbb .kbhbbbb .kbbbbbb
.kbwkbbb .kbwkbbb .kbpbbmm .kbbbbbb ..kbbbbb ...kkbbb ..ksskkk ..kkkk..`);
add('scorp', '🦂', { r: '#c4456a', y: '#ffe05a', d: '#93304e' }, `
........kkkkk... .......krrrrrk.. .......krkkkrrk. ......kyk...krrk .kk....k....krrk krrk.kk.....krrk krkrkrrk...krrk. krkkkrrk..krrk..
.krrkkkkkkrrk... ..kkrrrrrrrrk... ..krwkrrwkrrrk.. ..krwkrrwkrrdk.. ..krrrmmrrrddk.. ...krrrrrrddk... ..k.kk.kk.kk.k.. .k..k..k...k..k.`);
add('wolf', '🐺', { g: '#6f86ad', d: '#4d6288', y: '#ffe05a' }, `
........ .kk..... .kgk.... .kgpkkkk .kgggddd .kggggdd .kgyykgg .kggykgg
..kwwggg ..kwwwwn ...kwwwk ...kkwww ..kgkkkk ..kggdww ..kgkdww ..kkkkkk`);
add('dragon', '🐉', { r: '#d8483c', v: '#8c2740', l: '#ffd98a', y: '#fff0b8' }, `
..y..... ..yk.kkk ...kkrrr k..krrrr vk.krwkr vvkkrwkr vvvkrrrr vvvkrrnr
vkvkrlll k.vkkwlw ...krkkk ..krrlll ..krrlll ..krrlll ..kwkkww ...kk.kk`);
add('gold', '🌟', { y: '#ffd93b', h: '#fff7bd', o: '#efa91f' }, `
.......k ......kh ......kh .....kyh .kkkkkyy khhhyyyy .kyyyyyy ..kyykyy
..kyykyy ..kpyyym .kyyyyyy .kyyyyyo .kyyookk kyok.... kkk..... ........`);
add('dog', '🐶', { b: '#a8683a', r: '#e2473f', y: '#ffd93b' }, `
........ ........ ..kkkkkk .kbkwwww kbbkwwww kbbkwkww kbbkwkww kbbkwwwn
.kkkpwwk ...kwwww ....kkkk ....krry ...kwwww ...kwwww ...kwkww ...kkkkk`);
add('rabbit', '🐰', { c: '#5fa8e8', n: '#ff7f95' }, `
...kk... ..kwpk.. ..kwpk.. ..kwpk.. ..kwpkkk ..kwwwww .kwwwwww .kwwkwww
.kwwkwww .kwpwwwn ..kwwwww ...kkkkk ..kwcccc ...kcccc ...kwwkk ...kkkk.`);
add('bear', '🐻', { b: '#a06a3c', l: '#ecc894', c: '#e2473f' }, `
........ .kkk.... kbbbkkkk kblbbbbb kkbbbbbb .kbbbbbb .kbbkbbb .kbbkbll
.kbpblln ..kbblll ...kkkkk ..kbcccc ..kbcccc ...kbbbb ...kbbkk ...kkkk.`);
add('dino', '🦖', { g: '#57b36a', l: '#e4f5b5', y: '#ffb52e' }, `
.......y ....kkky ...kgggg ..kggggg ..kgwkgg ..kgwkgg ..kggggg ..kpgggg
..kwmwmw ...kgggg ...kkkkk ..kgglll .kgkglll ..kkglll ...kggkk ...kkkk.`);
add('bug', '🐛', { g: '#7c86a0', h: '#b9c3d8', d: '#525b75', f: '#ffd9a8' }, `
........ ........ ....k... .....k.. ....kkkk ...kffff ..kfffff ..kfkfff
..kpfffm .kkkkkkk .kgghhhh kdddgggg .kgghhhh kdddgggg .kkddddd ...kkkkk`);
add('cord', '🔌', { b: '#4b5672', h: '#8794b8', y: '#ffd23f', o: '#e0922a' }, `
.....y.. .....y.. ....ky.. ...kkykk ..khhhhh ..khbbbb ..kbwkbb ..kbwkbb
..kbpbbm ...kbbbb ....kkkk ..kkkooo .kooookk .kokkooo ..kooook ...kkkko`);
add('monkey', '🐵', { b: '#9a5f38', l: '#f3c99a', d: '#734322' }, `
........ ....kkkk ...kbbbb .kkbbbbb klkblllb klkbllll klkblkll .kkblkll
..kbpllm ...kblll ...kkkkk ..kbbbbb .kbkblll .kbkblll .kkkbbbb ...kkkkk`);
add('kettle', '🫖', { r: '#d8483c', h: '#ff9b86', d: '#9c2d2c', s: '#e9f4ff', y: '#ffd23f' }, `
..s..... .s...... ..s...kk ......ky ...kkkkk ..kkdddd kkkhrrrr krkrrrrr
krkrwkrr kkkrwkrr .kkprrrm ..krrrrr ..kdrrrr ...kdddd ....kkkk ........`);
add('drum', '🥁', { r: '#d8483c', d: '#9c2d2c', c: '#fff0cf', y: '#ffd23f', b: '#a4622f' }, `
kk...... kbk..... .kbk.... ..kbkkkk ..kkcccc .kcccccc .kyccccc .kyyyyyy
.krkwkrr .krwwkrr .krprrrm .krrrrrr .kyyyyyy .kdddddd ..kkdddd ....kkkk`);
add('doll', '🪆', { r: '#e0496a', f: '#ffdfc0', h: '#8a4a2a', y: '#ffd23f', g: '#5fae5a', b: '#3f7fc4' }, `
......kk ....kkrr ...krrrr ...krhhh ..krhfff ..krfkff ..krpffm ...krfff
..kkyyyy .kbbbrrr .kbbrrgr .kbbrgyy .kbbrrgr .kbbbrrr ..kyyyyy ...kkkkk`);
add('tanuki', '🦝', { b: '#9b7a58', d: '#4b382c', l: '#f2dcb8', g: '#6cc75a' }, `
.....ggg .kk..kgg kddkkkkk kdbbbbbb .kbbbbbb .kbllbbb .kddddll kdddwkll
kldddkln .kllllln ..klllmm ...kkkkk ..kbblll ..kbblll ..kddlll ...kkkkk`);
add('shadow', '👤', { v: '#4a3a78', d: '#2c2150', h: '#7560ab', y: '#ffe05a' }, `
........ .....kkk ...kkhhh ..khvvvv ..kvvvvv .kvvvvvv .kvyyvvv .kvvyyvv
.kvvvvvv .kvvvyvy .kvvvvyv kvvvvvvv kvdvvvvv kddvvdvv .kkdddvd ...kkkdd`);
add('mirror', '🪞', { y: '#e5b13b', h: '#fff0a0', c: '#a8def2', b: '#74b9dc', d: '#a4731c' }, `
.....yhh ...kyyyy ..kyyccc .kyycccc .kycwccc kyycckcc kyccckcc kycpcccc
kycccccm kyyccccc .kyybbbb .kdyybbb ..kddyyy ...kkddd .....kdd ...kkddd`);
add('b1', '🌪️', { o: '#b7bdd0', h: '#eef2fb', d: '#838ba5', y: '#ffd23f', r: '#e2473f' }, `
...y..yy ...yy.yy ...yyyyr ..kkkkkk .koooooo koohhhoo kwwkkooo kowwkooo
.koooomm ..kooomw ..kddooo ...kohhh ....kddo ....kooo .....kdd ......kk`);
add('b2', '🐲', { c: '#4fa9c9', d: '#2f7d9e', i: '#c9f4ff', g: '#8fa3b3', w: '#f4fbff', y: '#ffe05a' }, `
.i....k. .ik..kkk ..kkkccc i..kcccc ik.kcykc iikkcykc iiikcccc iiikccnc
ikikwwww k.ikkcwc ...kkkkk ..kwwwww ..kwwgww ..kkkkkk ..kwwgww ..kkkkkk`);
add('grave', '🪦', { g: '#a5adb8', d: '#7b8492', h: '#d3d9e2', l: '#5f9a4c' }, `
........ ........ ....kkkk ...khggg ..khgggg ..kggggg ..kgdddd ..kggggg
..kggddd ..kggggg ..kggggg ..kggggd ..kggggg .lkggggd lllkkkkk ........`);
add('spring', '⛲', { b: '#52b4ee', h: '#d4f3ff', g: '#c5cad6', d: '#8b93a5' }, `
.......h .....h.h ......hb ....h..b .......b ..kkkkkb .kgbbbbb .kgbbhbb
.kdggggg ..kkkkkk .....kgg .....kgg .kkkkkgg kgbbhbbb kdgggggg kkkkkkkk`);
add('forge', '⚒️', { g: '#8d97ab', h: '#d5dceb', d: '#5a6377', b: '#8a5a33', o: '#ff8a2a', y: '#ffe05a' }, `
.........oy..... ......y..o...... ................ .kkkkkkkkkkkkkk. khhhhhhhhhhhhhhk .kggggggggggggk. ..kkgggggggggk.. ....kggggggkk...
.....kddddk..... .....kddddk..... ....kggggggk.... ...kddddddddk... ..kkkkkkkkkkkk.. ..kbbbbbbbbbbk.. ..kbbbbbbbbbbk.. ..kkkkkkkkkkkk..`);
add('chest', '🎁', { b: '#a4622f', d: '#7a4420', y: '#ffd23f', o: '#d99a1e' }, `
........ ........ ........ ...kkkkk ..kbbbbb .kybbbbb .kybbbbb .kyyyyyy
.kkkkkky .kybbbky .kybbbko .kybbbbk .kyddddd .kyddddd ..kkkkkk ........`);

// ---- 道具: 形を塗ってから、まわりに自動でふちを付ける ----
function icon(key, emoji, paint) {
  const g = Array.from({ length: 16 }, () => Array(16).fill('.')), pal = Object.assign({}, BASE), names = {}; let n = 0;
  const ch = c => names[c] || (pal[names[c] = 'ABCDEFGHIJ'[n++]] = c, names[c]);
  const dot = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < 16 && y < 16) g[y][x] = ch(c); };
  const o = { dot, rect: (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x + i, y + j, c); },
    line: (x0, y0, x1, y1, c, w) => { const m = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= m; i++) { const x = x0 + (x1 - x0) * i / m, y = y0 + (y1 - y0) * i / m; dot(x, y, c); if (w) dot(x + 1, y, c); } },
    disc: (x, y, r, c, ry) => { for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) if (((i - x) / r) ** 2 + ((j - y) / (ry || r)) ** 2 <= 1) dot(i, j, c); } };
  paint(o); const src = g.map(r => r.slice());
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (src[y][x] === '.' && [[0,1],[1,0],[0,-1],[-1,0]].some(([a, b]) => src[y + b] && src[y + b][x + a] && src[y + b][x + a] !== '.')) g[y][x] = 'k';
  S.SPRITES[key] = { pal, px: g.map(r => r.join('')) }; S.BY_EMOJI[emoji] = key;
}
const blade = (c, h, grip, guard, wide) => o => { o.line(5, 10, 13, 2, c, 1); if (wide) o.line(5, 9, 12, 2, c); o.line(6, 9, 12, 3, h); o.line(2, 13, 4, 11, grip, 1); o.line(3, 8, 7, 12, guard, 1); };
icon('i_dagger', '🗡️', blade('#c9d6ea', '#ffffff', '#7a4a2a', '#d8483c', 1));
icon('i_sword', '⚔️', blade('#ffe27a', '#fffbe0', '#3a4fae', '#e2a11e', 1));
icon('i_vamp', '🔱', blade('#d23a55', '#ff9aa8', '#3b2440', '#7d2c8a', 1));
icon('i_bat', '🏏', o => { o.line(6, 9, 11, 4, '#d9a05c', 1); o.line(7, 10, 13, 4, '#d9a05c', 1); o.line(7, 7, 11, 3, '#f2c98a', 1); o.line(2, 13, 5, 10, '#8a5530', 1); });
icon('i_umbrella', '🌂', o => { o.line(5, 11, 12, 4, '#ff7fae', 1); o.line(6, 8, 10, 4, '#ffb3d0', 1); o.line(7, 11, 12, 6, '#d6497f', 1); o.line(12, 3, 13, 2, '#e9e9f2'); o.line(4, 12, 3, 13, '#8a5530'); o.dot(2, 12, '#8a5530'); });
icon('i_broom', '🧹', o => { o.line(6, 8, 13, 1, '#a4622f', 1); o.disc(5, 11, 3.3, '#e8c052'); o.line(2, 11, 4, 13, '#c99a2e'); o.line(5, 7, 8, 10, '#d8483c'); });
icon('i_pan', '🍳', o => { o.disc(6, 6, 4.6, '#565d70'); o.disc(6, 6, 3.4, '#3b4152'); o.disc(6, 6, 2.4, '#ffffff'); o.dot(6, 6, '#ffc02e'); o.line(10, 10, 13, 13, '#8a5530', 1); });
icon('i_hammer', '🔨', o => { o.line(3, 13, 9, 7, '#a4622f', 1); o.line(6, 3, 12, 9, '#9aa5ba', 1); o.line(7, 2, 13, 8, '#d5dceb', 1); o.line(6, 4, 11, 9, '#727d94', 1); });
icon('i_axe', '🪓', o => { o.line(3, 13, 11, 5, '#a4622f', 1); o.disc(9, 4, 3.2, '#c9d6ea'); o.line(6, 3, 9, 1, '#ffffff'); o.line(10, 6, 12, 4, '#7a4420', 1); });
icon('i_shield', '🛡️', o => { o.rect(3, 2, 10, 7, '#4a7fd6'); o.rect(4, 9, 8, 2, '#4a7fd6'); o.rect(5, 11, 6, 1, '#3a63ad'); o.rect(7, 12, 2, 1, '#3a63ad'); o.rect(7, 3, 2, 8, '#ffd23f'); o.rect(4, 5, 8, 2, '#ffd23f'); });
icon('i_ring', '💍', o => { o.disc(7.5, 9.5, 4.4, '#ffd23f'); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if ((x - 7.5) ** 2 + (y - 9.5) ** 2 <= 6.4) o.dot(x, y, '#5a4a20'); o.rect(6, 2, 4, 3, '#5fe0e8'); o.rect(6, 2, 2, 1, '#ffffff'); });
icon('i_herb', '🌿', o => { o.line(7, 14, 8, 6, '#3f8a3a'); o.disc(4.5, 8, 2.6, '#6cc75a', 1.8); o.disc(11, 9, 2.6, '#6cc75a', 1.8); o.disc(5.5, 4, 2.4, '#8ddc72', 2); o.disc(10, 4.5, 2.6, '#8ddc72', 2); });
icon('i_scroll', '📜', o => { o.rect(4, 3, 9, 10, '#f3e2b4'); o.rect(3, 2, 11, 2, '#d8b978'); o.rect(3, 12, 11, 2, '#d8b978'); o.rect(6, 6, 5, 1, '#a07a4a'); o.rect(6, 8, 5, 1, '#a07a4a'); o.rect(6, 10, 3, 1, '#d8483c'); });
icon('i_wand', '🪄', o => { o.line(3, 13, 10, 6, '#8a5530', 1); o.disc(11.5, 4.5, 2.4, '#b06df0'); o.dot(11, 4, '#f0dcff'); o.dot(6, 3, '#ffe05a'); o.dot(14, 9, '#ffe05a'); });
icon('i_rice', '🍙', o => { o.disc(7.5, 5, 2.4, '#ffffff'); o.disc(7.5, 8, 4.2, '#ffffff', 3); o.rect(3, 9, 10, 4, '#ffffff'); o.rect(6, 9, 4, 4, '#2f3a4a'); });
icon('i_bento', '🍱', o => { o.rect(2, 4, 12, 9, '#c23b34'); o.rect(3, 5, 5, 7, '#ffffff'); o.rect(5, 8, 1, 1, '#e2473f'); o.rect(9, 5, 4, 3, '#ffc94a'); o.rect(9, 9, 4, 3, '#6cc75a'); });
icon('i_pudding', '🍮', o => { o.rect(5, 4, 6, 2, '#8a4a1e'); o.rect(4, 6, 8, 5, '#ffd86a'); o.rect(5, 6, 1, 2, '#8a4a1e'); o.rect(9, 6, 1, 3, '#8a4a1e'); o.rect(2, 11, 12, 2, '#e9eef7'); });
icon('i_bow', '🏹', o => { o.line(4, 2, 10, 3, '#a4622f'); o.line(10, 3, 12, 6, '#a4622f'); o.line(12, 6, 13, 12, '#a4622f'); o.line(3, 13, 11, 5, '#e6d3a5'); o.line(4, 3, 12, 11, '#dfe6f2'); o.dot(12, 4, '#c9d6ea'); o.dot(11, 4, '#c9d6ea'); o.dot(3, 12, '#d8483c'); o.dot(4, 13, '#d8483c'); });
icon('i_stone', '🪨', o => { o.disc(7.5, 9, 5, '#9aa0ae', 3.8); o.disc(6, 7.6, 2.4, '#c9ceda', 1.4); });
icon('i_cookie', '🍪', o => { o.disc(7.5, 7.5, 5, '#d99a52'); o.disc(6.5, 6.5, 3, '#ecb872'); for (const [x, y] of [[5, 6], [9, 5], [7, 9], [10, 9]]) o.dot(x, y, '#5a3218'); });
icon('i_coin', '🪙', o => { o.disc(7.5, 7.5, 5, '#e2a11e'); o.disc(7.5, 7.5, 4, '#ffd23f'); o.rect(7, 5, 2, 5, '#b87a10'); o.dot(5, 5, '#fff7bd'); });
icon('i_medal', '🏅', o => { o.line(4, 1, 7, 6, '#e2473f', 1); o.line(11, 1, 8, 6, '#4a7fd6', 1); o.disc(7.5, 9.5, 3.9, '#ffd23f'); o.disc(7.5, 9.5, 2.2, '#fff0a0'); o.dot(7, 9, '#e2a11e'); o.dot(8, 10, '#e2a11e'); });
// イベント部屋と、2026-12-31 からの敵。絵文字のかわりに名前で引く
icon('ev_well', '井戸', o => { o.rect(2, 2, 12, 2, '#d8483c'); o.rect(4, 1, 8, 1, '#ff8d7f'); o.rect(3, 4, 1, 5, '#a4622f'); o.rect(12, 4, 1, 5, '#a4622f'); o.rect(7, 4, 1, 3, '#e6d3a5'); o.rect(6, 7, 3, 2, '#c98a4a'); o.rect(2, 9, 12, 2, '#d3d9e2'); o.rect(4, 10, 8, 1, '#5fc0ee'); o.rect(3, 11, 10, 3, '#a5adb8'); o.rect(5, 12, 2, 1, '#7b8492'); o.rect(9, 13, 2, 1, '#7b8492'); });
icon('ev_bell', '鐘', o => { o.rect(2, 1, 12, 2, '#c98a4a'); o.rect(2, 3, 1, 11, '#a4622f'); o.rect(13, 3, 1, 11, '#a4622f'); o.rect(7, 3, 2, 1, '#e6d3a5'); o.rect(6, 4, 4, 2, '#ffe27a'); o.rect(5, 6, 6, 4, '#ffd23f'); o.rect(4, 10, 8, 2, '#e2a11e'); o.rect(6, 6, 1, 4, '#fff7bd'); o.rect(7, 12, 2, 1, '#a4731c'); });
icon('ev_jizo', 'おじぞうさま', o => { o.disc(7.5, 4.5, 3.6, '#c9ceda'); o.rect(6, 4, 1, 1, '#2b1d22'); o.rect(9, 4, 1, 1, '#2b1d22'); o.rect(7, 6, 2, 1, '#c2545a'); o.rect(5, 8, 6, 5, '#a5adb8'); o.rect(4, 9, 8, 3, '#a5adb8'); o.rect(5, 8, 6, 2, '#e2473f'); o.rect(6, 10, 4, 1, '#e2473f'); o.rect(3, 13, 10, 1, '#7b8492'); });
icon('ev_seer', 'うらない師', o => { o.disc(7.5, 4.8, 4.2, '#8a63c9'); o.rect(5, 4, 6, 4, '#ffe0c2'); o.rect(6, 5, 1, 1, '#2b1d22'); o.rect(9, 5, 1, 1, '#2b1d22'); o.rect(7, 7, 2, 1, '#c2545a'); o.rect(7, 1, 2, 1, '#ffd23f'); o.rect(3, 9, 10, 5, '#a984e0'); o.disc(7.5, 11, 2.4, '#a8def2'); o.dot(7, 10, '#ffffff'); });
icon('crab', 'カニ', o => { o.disc(7.5, 9.5, 4.6, '#ff8f6b', 3.2); o.rect(1, 3, 3, 3, '#ffd23f'); o.rect(12, 3, 3, 3, '#ffd23f'); o.rect(2, 3, 1, 1, '#2b1d22'); o.rect(13, 3, 1, 1, '#2b1d22'); o.line(3, 6, 4, 8, '#ff8f6b'); o.line(12, 6, 11, 8, '#ff8f6b'); o.rect(5, 7, 2, 3, '#ffffff'); o.rect(9, 7, 2, 3, '#ffffff'); o.rect(6, 8, 1, 2, '#2b1d22'); o.rect(9, 8, 1, 2, '#2b1d22'); o.rect(7, 11, 2, 1, '#c2545a'); o.dot(3, 13, '#d96a48'); o.dot(5, 14, '#d96a48'); o.dot(10, 14, '#d96a48'); o.dot(12, 13, '#d96a48'); });
icon('moth', 'ガ', o => { o.disc(3.5, 6, 3, '#ffe27a', 3.4); o.disc(11.5, 6, 3, '#ffe27a', 3.4); o.disc(4, 11, 2.2, '#f2b84a'); o.disc(11, 11, 2.2, '#f2b84a'); o.rect(3, 5, 2, 2, '#5fc0ee'); o.rect(10, 5, 2, 2, '#5fc0ee'); o.disc(7.5, 8.5, 2, '#fff3d6', 4.6); o.rect(6, 6, 1, 2, '#2b1d22'); o.rect(9, 6, 1, 2, '#2b1d22'); o.rect(7, 9, 2, 1, '#c2545a'); o.dot(5, 2, '#a4731c'); o.dot(6, 3, '#a4731c'); o.dot(10, 2, '#a4731c'); o.dot(9, 3, '#a4731c'); });
icon('pig', 'ちょきんばこ', o => { o.disc(7.5, 8.5, 5.4, '#ffb3c4', 4.6); o.rect(3, 3, 2, 2, '#ff8fa8'); o.rect(10, 3, 2, 2, '#ff8fa8'); o.rect(6, 4, 4, 1, '#7a4a5a'); o.rect(4, 7, 1, 2, '#2b1d22'); o.rect(10, 7, 1, 2, '#2b1d22'); o.rect(6, 8, 4, 3, '#ff8fa8'); o.dot(6, 9, '#7a4a5a'); o.dot(9, 9, '#7a4a5a'); o.rect(4, 13, 2, 1, '#ff8fa8'); o.rect(9, 13, 2, 1, '#ff8fa8'); o.rect(6, 1, 4, 2, '#ffd23f'); });
// 2027-01-01 からの敵・道具・設備
icon('archer', 'わりばし', o => { o.rect(5, 2, 5, 8, '#f0d3a0'); o.rect(7, 2, 1, 4, '#c99a5c'); o.rect(5, 1, 5, 1, '#e2574a'); o.rect(5, 6, 1, 2, '#2b1d22'); o.rect(9, 6, 1, 2, '#2b1d22'); o.rect(7, 8, 1, 1, '#c2545a'); o.rect(5, 10, 2, 4, '#e0b87c'); o.rect(8, 10, 2, 4, '#e0b87c'); o.line(12, 3, 13, 7, '#8a5530'); o.line(13, 7, 12, 11, '#8a5530'); o.rect(10, 7, 3, 1, '#c9d6ea'); });
icon('snail', 'ナメクジ', o => { o.disc(8, 11, 6, '#b9d98a', 2.6); o.disc(5, 8, 3.2, '#cbe8a0'); o.rect(3, 2, 1, 4, '#b9d98a'); o.rect(7, 2, 1, 4, '#b9d98a'); o.rect(3, 2, 1, 1, '#2b1d22'); o.rect(7, 2, 1, 1, '#2b1d22'); o.rect(3, 8, 1, 1, '#2b1d22'); o.rect(6, 8, 1, 1, '#2b1d22'); o.rect(3, 9, 1, 2, '#5fc0ee'); o.rect(6, 9, 1, 2, '#5fc0ee'); o.rect(4, 11, 2, 1, '#c2545a'); o.rect(10, 10, 2, 1, '#94b866'); });
icon('clock', 'めざまし', o => { o.disc(4, 3, 2, '#ffd23f'); o.disc(11, 3, 2, '#ffd23f'); o.disc(7.5, 8.5, 5.2, '#ef7a6a'); o.disc(7.5, 8.5, 3.9, '#fffaf0'); o.rect(5, 7, 1, 2, '#2b1d22'); o.rect(9, 7, 1, 2, '#2b1d22'); o.rect(7, 5, 1, 3, '#5a6377'); o.rect(6, 10, 3, 1, '#c2545a'); o.rect(3, 13, 2, 1, '#a4731c'); o.rect(10, 13, 2, 1, '#a4731c'); });
icon('armor', 'ヨロイ', o => { o.rect(4, 2, 7, 5, '#a9b8d4'); o.rect(5, 1, 5, 1, '#d9e2f2'); o.rect(5, 4, 5, 2, '#3a4258'); o.rect(6, 4, 1, 1, '#ffe05a'); o.rect(8, 4, 1, 1, '#ffe05a'); o.rect(7, 0, 1, 2, '#ef7a6a'); o.rect(3, 8, 9, 4, '#8fa0c0'); o.rect(4, 12, 2, 2, '#7383a4'); o.rect(9, 12, 2, 2, '#7383a4'); o.rect(1, 7, 5, 5, '#5f8fe0'); o.rect(3, 7, 1, 5, '#ffd23f'); o.rect(1, 9, 5, 1, '#ffd23f'); });
icon('ev_pot', 'おなべ', o => { o.rect(4, 1, 1, 2, '#e9f4ff'); o.rect(8, 0, 1, 3, '#e9f4ff'); o.rect(11, 1, 1, 2, '#e9f4ff'); o.rect(2, 5, 12, 2, '#8d97ab'); o.rect(4, 5, 8, 1, '#b48ae0'); o.rect(6, 5, 1, 1, '#f0dcff'); o.rect(3, 7, 10, 4, '#6f7a92'); o.rect(4, 11, 8, 1, '#5a6377'); o.rect(4, 8, 1, 2, '#c3ccdc'); o.rect(4, 13, 8, 1, '#ff8a2a'); o.rect(6, 12, 1, 1, '#ffd23f'); o.rect(9, 12, 1, 1, '#ffd23f'); });
icon('i_ribbon', 'リボン', o => { o.disc(4, 6, 2.8, '#ff7f95'); o.disc(11, 6, 2.8, '#ff7f95'); o.rect(6, 5, 4, 3, '#e0496a'); o.line(6, 8, 4, 13, '#ff9fb0', 1); o.line(9, 8, 10, 13, '#ff9fb0', 1); o.dot(3, 5, '#ffd0da'); o.dot(10, 5, '#ffd0da'); });
icon('i_bell', 'すず', o => { o.rect(6, 1, 3, 2, '#e2473f'); o.disc(7.5, 8, 4.8, '#ffd23f'); o.rect(3, 8, 10, 1, '#d99a1e'); o.rect(7, 10, 2, 3, '#7a4a1a'); o.rect(5, 5, 2, 1, '#fff7bd'); });
icon('i_scarf', 'スカーフ', o => { o.disc(7.5, 5, 5, '#7fd0b0', 2.6); o.rect(5, 4, 5, 1, '#4fa98a'); o.line(9, 7, 11, 13, '#7fd0b0', 1); o.line(6, 7, 6, 11, '#a4e4cc', 1); o.rect(11, 12, 2, 1, '#fffaf0'); o.rect(6, 10, 2, 1, '#fffaf0'); });
// 2027-01-02 からの敵・道具
icon('slip', 'スリッパ', o => { o.disc(7.5, 9, 5.6, '#ff9fb4', 4.4); o.disc(7.5, 5, 4.4, '#ffe3c9', 2.6); o.rect(2, 9, 12, 4, '#f47f9b'); o.rect(4, 8, 2, 2, '#2b1d22'); o.rect(9, 8, 2, 2, '#2b1d22'); o.dot(4, 8, '#ffffff'); o.dot(9, 8, '#ffffff'); o.rect(6, 11, 3, 1, '#a8405c'); o.rect(6, 6, 3, 1, '#ffffff'); });
icon('baku', 'バク', o => { o.disc(8, 8, 5.6, '#b9a5e8', 5); o.disc(8.5, 11, 4, '#f3ecff', 2.8); o.rect(2, 2, 3, 3, '#9b84d4'); o.rect(11, 2, 3, 3, '#9b84d4'); o.rect(5, 6, 1, 2, '#2b1d22'); o.rect(10, 6, 1, 2, '#2b1d22'); o.rect(6, 8, 4, 5, '#9b84d4'); o.rect(6, 13, 3, 1, '#ff9fb4'); o.dot(13, 1, '#fff3b0'); });
icon('sheep', 'ひつじ', o => { for (const [x, y, r] of [[4, 6, 3.2], [11, 6, 3.2], [7.5, 4, 3.4], [4, 10, 3.2], [11, 10, 3.2], [7.5, 11, 3.4]]) o.disc(x, y, r, '#f4f8ff'); o.disc(7.5, 8, 3.2, '#ffe0c2'); o.rect(5, 7, 2, 1, '#2b1d22'); o.rect(9, 7, 2, 1, '#2b1d22'); o.rect(7, 9, 2, 1, '#d27f92'); o.rect(2, 7, 2, 2, '#e5b98f'); o.rect(12, 7, 2, 2, '#e5b98f'); });
icon('knight', 'つみき', o => { o.rect(3, 9, 9, 5, '#8fd0a0'); o.rect(4, 4, 7, 5, '#ffd77a'); o.line(4, 3, 7, 0, '#ff9f8a', 1); o.line(10, 3, 7, 0, '#ff9f8a'); o.rect(4, 3, 7, 1, '#ff9f8a'); o.rect(6, 2, 3, 1, '#ff9f8a'); o.rect(5, 6, 1, 2, '#2b1d22'); o.rect(9, 6, 1, 2, '#2b1d22'); o.rect(0, 8, 4, 5, '#9cc4f0'); o.rect(1, 10, 2, 1, '#ffffff'); o.rect(7, 13, 1, 1, '#5c9a72'); });
icon('star', 'ながれ星', o => { o.line(7, 1, 7, 13, '#ffe27a', 1); o.rect(1, 5, 14, 3, '#ffe27a'); o.disc(7.5, 7.5, 4.2, '#ffe27a'); o.rect(3, 11, 3, 3, '#ffe27a'); o.rect(10, 11, 3, 3, '#ffe27a'); o.rect(5, 6, 1, 3, '#2b1d22'); o.rect(10, 6, 1, 3, '#2b1d22'); o.rect(7, 9, 2, 1, '#c2545a'); o.dot(6, 3, '#fffbe0'); o.dot(1, 1, '#9cc4f0'); o.dot(14, 2, '#ffb3d0'); });
icon('b5', '時計王', o => { o.rect(2, 1, 2, 3, '#ffd23f'); o.rect(7, 0, 2, 4, '#ffd23f'); o.rect(12, 1, 2, 3, '#ffd23f'); o.rect(2, 3, 12, 2, '#ffd23f'); o.disc(7.5, 9.5, 5.4, '#8f7bd0'); o.disc(7.5, 9.5, 4.2, '#fffaf0'); o.rect(5, 9, 2, 1, '#2b1d22'); o.rect(9, 9, 2, 1, '#2b1d22'); o.rect(7, 6, 1, 3, '#8f7bd0'); o.rect(7, 12, 2, 1, '#c2545a'); o.dot(12, 7, '#7cc4e4'); });
icon('b6', 'ハウス', o => { for (let i = 0; i < 6; i++) o.rect(7 - i, 1 + i, 2 + i * 2, 1, i % 2 ? '#7fa8e8' : '#9cc4f0'); o.rect(3, 7, 10, 7, '#ffe9cf'); o.rect(4, 8, 3, 3, '#ffd23f'); o.rect(9, 8, 3, 3, '#ffd23f'); o.rect(5, 9, 1, 2, '#2b1d22'); o.rect(10, 9, 1, 2, '#2b1d22'); o.rect(6, 12, 4, 2, '#c2545a'); o.rect(11, 1, 2, 3, '#c9a5f0'); o.dot(13, 0, '#ffffff'); });
icon('i_ladle', 'おたま', o => { o.line(12, 1, 7, 8, '#dfe6f2', 1); o.disc(5.5, 10.5, 3.6, '#c9d6ea', 3); o.disc(5.5, 9.5, 2.2, '#8fa3b3', 1.2); o.dot(13, 1, '#ffb27a'); });
icon('i_pillow', 'まくら', o => { o.rect(2, 4, 12, 8, '#cfe0ff'); o.disc(2.5, 4.5, 1.5, '#a9c4f5'); o.disc(12.5, 4.5, 1.5, '#a9c4f5'); o.disc(2.5, 11.5, 1.5, '#a9c4f5'); o.disc(12.5, 11.5, 1.5, '#a9c4f5'); o.rect(5, 6, 5, 1, '#ffffff'); o.dot(8, 9, '#ffd23f'); o.dot(9, 8, '#ffd23f'); });
icon('i_futon', 'ふとん', o => { o.rect(2, 2, 11, 12, '#ffc2d4'); o.rect(2, 2, 11, 3, '#ffffff'); for (const [x, y] of [[4, 7], [9, 7], [6, 10], [11, 10], [4, 12]]) o.dot(x, y, '#f47f9b'); o.rect(2, 5, 11, 1, '#f47f9b'); });
icon('i_mochi', 'おもち', o => { o.rect(3, 4, 10, 9, '#fffaf0'); o.rect(4, 4, 8, 3, '#f0c98a'); o.rect(5, 5, 4, 1, '#c98a4a'); o.rect(6, 8, 4, 5, '#3c5a48'); });
icon('i_beans', 'まめ', o => { for (const [x, y] of [[5, 5], [10, 6], [4, 10], [8, 9], [11, 11]]) { o.disc(x, y, 1.8, '#f0cf92'); o.dot(x, y - 1, '#fff3d6'); } });
// 2027-01-03 からの敵・道具・設備と、村のもの
icon('chick', 'ひよこ', o => { o.disc(7.5, 5.5, 4, '#ffe27a'); o.disc(7.5, 10.5, 4.8, '#ffe27a', 3.6); o.rect(5, 5, 1, 2, '#2b1d22'); o.rect(10, 5, 1, 2, '#2b1d22'); o.rect(7, 7, 2, 1, '#ff9a5c'); o.rect(7, 0, 2, 2, '#ef7a6a'); o.rect(3, 10, 2, 2, '#ffcf5a'); o.rect(11, 10, 2, 2, '#ffcf5a'); o.rect(5, 14, 2, 1, '#ff9a5c'); o.rect(9, 14, 2, 1, '#ff9a5c'); });
icon('magnet', 'じしゃく', o => { o.disc(7.5, 6, 5.6, '#f08a86', 5); o.rect(2, 6, 11, 6, '#f08a86'); for (let y = 8; y < 16; y++) for (let x = 6; x < 10; x++) o.rect(x, y, 1, 1, '#fff6ea'); o.rect(2, 11, 4, 3, '#dfe6f2'); o.rect(10, 11, 4, 3, '#dfe6f2'); o.rect(10, 6, 4, 5, '#8fb4ee'); o.rect(4, 5, 1, 2, '#2b1d22'); o.rect(10, 5, 1, 2, '#2b1d22'); o.rect(6, 7, 3, 1, '#a8405c'); });
icon('candle', 'ろうそく', o => { o.disc(7.5, 3, 2.2, '#ffb25c', 2.8); o.rect(7, 2, 2, 3, '#fff3b0'); o.rect(4, 6, 8, 8, '#fff6e6'); o.rect(4, 6, 2, 4, '#f3dcc0'); o.rect(10, 6, 2, 2, '#f3dcc0'); o.rect(5, 9, 1, 2, '#2b1d22'); o.rect(9, 9, 1, 2, '#2b1d22'); o.rect(7, 11, 1, 1, '#c2545a'); o.rect(2, 13, 12, 2, '#e2b04a'); });
icon('robot', 'ロボ', o => { o.disc(7.5, 9, 6.2, '#c6d3e8', 4.6); o.disc(7.5, 7.5, 5, '#e6eefa', 3); o.rect(4, 7, 7, 3, '#4a5a78'); o.rect(5, 8, 1, 1, '#a4f0d8'); o.rect(9, 8, 1, 1, '#a4f0d8'); o.rect(7, 1, 1, 3, '#8d97ab'); o.rect(6, 0, 3, 1, '#ff9f8a'); o.rect(2, 13, 11, 1, '#8fd0a0'); o.rect(3, 14, 9, 1, '#6fb884'); });
icon('hopper', 'つきうさぎ', o => { o.disc(8, 8, 7, '#fff0b8'); o.rect(4, 1, 2, 6, '#ffffff'); o.rect(9, 1, 2, 6, '#ffffff'); o.rect(4, 2, 1, 4, '#ffc2d4'); o.rect(10, 2, 1, 4, '#ffc2d4'); o.disc(7.5, 8.5, 4, '#ffffff', 3.4); o.disc(7.5, 12, 3.6, '#ffffff', 2.4); o.rect(5, 8, 1, 2, '#2b1d22'); o.rect(9, 8, 1, 2, '#2b1d22'); o.rect(7, 10, 1, 1, '#f47f9b'); });
icon('marble', 'ビー玉', o => { o.disc(7.5, 8, 6.4, '#9ed8ea'); o.disc(6.5, 7, 4.6, '#c9f0fa'); o.line(3, 11, 11, 3, '#ff9fb4', 1); o.line(5, 13, 13, 6, '#a5da80', 1); o.rect(5, 7, 1, 2, '#2b1d22'); o.rect(9, 7, 1, 2, '#2b1d22'); o.rect(7, 10, 2, 1, '#c2545a'); o.rect(4, 4, 2, 1, '#ffffff'); });
icon('octo', 'たこ', o => { for (let i = 0; i < 6; i++) o.rect(7 - i, 1 + i, 2 + i * 2, 1, '#ffb0a0'); for (let i = 0; i < 5; i++) o.rect(3 + i, 7 + i, 10 - i * 2, 1, '#ffd77a'); o.rect(5, 5, 1, 2, '#2b1d22'); o.rect(10, 5, 1, 2, '#2b1d22'); o.rect(7, 8, 2, 1, '#c2545a'); o.line(7, 12, 5, 15, '#9cc4f0'); o.line(8, 12, 11, 15, '#ff9fb4'); });
icon('crayon', 'クレヨン', o => { o.rect(6, 1, 3, 2, '#cdb6f5'); o.rect(5, 3, 5, 2, '#b79cec'); o.rect(4, 5, 7, 9, '#cdb6f5'); o.rect(4, 6, 7, 1, '#8f7bd0'); o.rect(4, 12, 7, 1, '#8f7bd0'); o.rect(5, 8, 1, 2, '#2b1d22'); o.rect(9, 8, 1, 2, '#2b1d22'); o.rect(7, 10, 1, 1, '#c2545a'); o.line(12, 13, 14, 11, '#ff9fb4'); o.line(1, 12, 2, 14, '#ffd77a'); });
icon('b7', '将軍', o => { o.rect(4, 0, 8, 4, '#4f6fae'); o.rect(4, 3, 8, 1, '#ffd23f'); o.rect(7, 0, 2, 2, '#ffd23f'); o.rect(5, 4, 6, 4, '#ffe0c2'); o.rect(6, 5, 1, 1, '#2b1d22'); o.rect(9, 5, 1, 1, '#2b1d22'); o.rect(5, 7, 6, 1, '#8a5530'); o.rect(3, 8, 10, 5, '#ef7a6a'); o.rect(7, 8, 2, 5, '#ffd23f'); o.rect(2, 8, 2, 2, '#ffd23f'); o.rect(12, 8, 2, 2, '#ffd23f'); o.rect(5, 13, 2, 2, '#4a5a78'); o.rect(9, 13, 2, 2, '#4a5a78'); o.line(14, 3, 14, 12, '#dfe6f2'); });
icon('b8', 'アルバム', o => { o.rect(1, 2, 14, 12, '#a8785a'); o.rect(2, 3, 6, 10, '#fff6e6'); o.rect(9, 3, 5, 10, '#fff6e6'); o.rect(8, 2, 1, 12, '#7a4a2a'); o.rect(3, 4, 4, 3, '#9cc4f0'); o.rect(10, 4, 3, 3, '#a5da80'); o.rect(4, 5, 1, 2, '#2b1d22'); o.rect(11, 5, 1, 2, '#2b1d22'); o.rect(5, 10, 6, 1, '#c2545a'); o.rect(3, 9, 2, 1, '#ffb0a0'); o.rect(12, 9, 2, 1, '#ffb0a0'); o.rect(13, 0, 1, 4, '#ff9fb4'); });
icon('i_pole', 'さお', o => { o.line(1, 14, 14, 1, '#8fc58a', 1); for (const i of [4, 8, 12]) o.dot(i, 15 - i, '#5c9a5a'); o.rect(7, 8, 4, 4, '#ffffff'); o.rect(7, 8, 1, 1, '#9cc4f0'); });
icon('i_kendama', 'けん玉', o => { o.line(4, 14, 8, 8, '#c98a4a', 1); o.rect(5, 6, 7, 2, '#e0b87c'); o.disc(10.5, 3.5, 2.9, '#ef7a6a'); o.dot(10, 2, '#ffd0c8'); o.line(5, 9, 3, 11, '#dfe6f2'); });
icon('i_mshield', 'かがみのたて', o => { o.disc(7.5, 7.5, 6.2, '#e2b04a'); o.disc(7.5, 7.5, 4.8, '#bfe6f5'); o.line(5, 9, 9, 4, '#ffffff', 1); });
icon('i_apron', '前かけ', o => { o.rect(5, 2, 6, 4, '#ffb3c4'); o.rect(3, 6, 10, 8, '#ffb3c4'); o.line(5, 2, 3, 0, '#f47f9b'); o.line(10, 2, 12, 0, '#f47f9b'); o.rect(3, 6, 10, 1, '#f47f9b'); o.rect(6, 9, 4, 3, '#fff6ea'); });
icon('i_fish', 'やきざかな', o => { o.disc(6.5, 7.5, 5, '#d9a05c', 3); o.rect(11, 5, 3, 2, '#c08244'); o.rect(11, 8, 3, 2, '#c08244'); o.rect(3, 7, 1, 1, '#2b1d22'); for (const x of [5, 7, 9]) o.line(x, 6, x - 1, 9, '#8a5530'); o.rect(1, 12, 13, 1, '#e9eef7'); });
icon('i_boots', 'くつ', o => { o.rect(5, 2, 4, 7, '#7cc4b4'); o.rect(5, 9, 8, 3, '#7cc4b4'); o.rect(5, 12, 8, 1, '#8a5530'); o.rect(5, 2, 4, 1, '#d4f5ea'); o.line(1, 5, 3, 5, '#ffffff'); o.line(1, 8, 3, 8, '#ffffff'); });
icon('ev_quiz', '石像', o => { o.rect(4, 1, 8, 9, '#b9c0cc'); o.rect(3, 3, 1, 5, '#a5adb8'); o.rect(12, 3, 1, 5, '#a5adb8'); o.rect(5, 4, 2, 1, '#4a5162'); o.rect(9, 4, 2, 1, '#4a5162'); o.rect(7, 4, 2, 4, '#d3d9e2'); o.rect(6, 9, 4, 1, '#7b8492'); o.rect(3, 11, 10, 3, '#8d95a3'); o.rect(7, 11, 2, 1, '#ffd23f'); o.rect(7, 13, 2, 1, '#ffd23f'); });
icon('memo', 'かけら', o => { o.rect(4, 3, 8, 10, '#fff6e6'); o.rect(5, 4, 6, 5, '#9cc4f0'); o.disc(8, 6.5, 1.8, '#ffe27a'); o.rect(5, 11, 4, 1, '#c9a873'); o.dot(13, 2, '#ffe27a'); o.dot(2, 5, '#ffe27a'); o.dot(14, 11, '#ffb3d0'); });
icon('v_card', 'カード', o => { o.rect(4, 2, 8, 12, '#8a63c9'); o.rect(5, 3, 6, 10, '#a984e0'); o.disc(7.5, 7.5, 2, '#ffe27a'); });
// 2027-01-04 からの敵・道具・設備と、畑の作物
const eyes = (o, a, b, y, c) => { o.rect(a, y, 1, 2, c || '#2b1d22'); o.rect(b, y, 1, 2, c || '#2b1d22'); };
icon('soap', 'せっけん', o => { o.disc(7.5, 9, 6, '#ffc9dc', 4); o.disc(7.5, 8, 4.8, '#ffe0ea', 2.6); eyes(o, 5, 9, 8); o.rect(7, 10, 2, 1, '#c2545a'); o.disc(3, 3, 1.6, '#d9f3fb'); o.disc(11.5, 2.5, 2, '#d9f3fb'); o.dot(11, 2, '#ffffff'); o.dot(3, 2, '#ffffff'); });
icon('parrot', 'インコ', o => { o.disc(7.5, 5.5, 4.2, '#a5dc84'); o.disc(7.5, 10.5, 4.4, '#8fd07c', 3.8); o.rect(6, 9, 4, 4, '#fff3b0'); eyes(o, 5, 10, 4); o.rect(7, 6, 2, 2, '#ffb25c'); o.rect(6, 0, 1, 2, '#ff9fb4'); o.rect(8, 0, 1, 2, '#ffe27a'); o.rect(3, 9, 1, 4, '#7cc4e4'); o.rect(12, 9, 1, 4, '#7cc4e4'); o.rect(6, 14, 1, 1, '#ffb25c'); o.rect(9, 14, 1, 1, '#ffb25c'); });
icon('balloon', 'ふうせん', o => { o.disc(7.5, 6, 5.4, '#ffaebb'); o.disc(5.5, 4, 1.4, '#ffe3e8'); eyes(o, 5, 10, 6); o.rect(7, 8, 2, 1, '#c2545a'); o.rect(7, 12, 2, 1, '#f47f9b'); o.line(7, 13, 9, 15, '#dfe6f2'); });
icon('snowman', 'ゆきだるま', o => { o.disc(7.5, 5, 3.8, '#ffffff'); o.disc(7.5, 11, 4.8, '#f2f8ff', 3.8); o.rect(5, 0, 5, 2, '#7cc4b4'); o.rect(4, 1, 7, 1, '#7cc4b4'); eyes(o, 6, 9, 4); o.rect(7, 6, 2, 1, '#ffb25c'); o.rect(4, 8, 8, 1, '#ff9f8a'); o.rect(10, 9, 1, 3, '#ff9f8a'); o.dot(7, 11, '#8fa3b3'); o.dot(7, 13, '#8fa3b3'); });
icon('thunder', 'かみなりぐも', o => { o.disc(4.5, 6, 3.4, '#cfd6ea'); o.disc(10.5, 6, 3.4, '#cfd6ea'); o.disc(7.5, 4.5, 3.8, '#e2e7f4'); o.rect(3, 6, 10, 3, '#cfd6ea'); eyes(o, 5, 10, 5); o.rect(7, 7, 2, 1, '#c2545a'); o.line(8, 9, 6, 12, '#ffe27a', 1); o.line(7, 12, 5, 15, '#ffe27a', 1); o.rect(6, 12, 3, 1, '#ffe27a'); });
icon('trike', '三輪車', o => { o.line(4, 3, 7, 9, '#ff9f8a', 1); o.line(7, 9, 12, 9, '#ff9f8a', 1); o.rect(2, 2, 4, 1, '#8fa0c0'); o.rect(9, 6, 4, 2, '#7cc4b4'); o.disc(4.5, 11.5, 3.2, '#8fa0c0'); o.disc(4.5, 11.5, 1.8, '#fff6e6'); o.disc(11.5, 12.5, 2.2, '#8fa0c0'); o.disc(11.5, 12.5, 1, '#fff6e6'); eyes(o, 6, 9, 3); o.dot(4, 11, '#ffd23f'); });
icon('plane', '紙ひこうき', o => { for (let i = 0; i <= 10; i++) o.line(14, 2, 1 + i * .5, 5 + i * .5, '#fffaf0', 1); for (let i = 0; i <= 8; i++) o.line(14, 2, 7 + i * .4, 9 + i * .6, '#dfe9f6', 1); o.line(14, 2, 5, 10, '#a9c4e6'); o.line(5, 10, 6, 13, '#c9d6ea', 1); eyes(o, 6, 9, 5); });
icon('morrow', 'あした雲', o => { o.disc(8, 4, 3.6, '#ffd77a'); o.disc(4.5, 9, 3.6, '#ffffff'); o.disc(11, 9, 3.6, '#ffffff'); o.disc(7.5, 8, 4, '#ffffff'); o.rect(3, 10, 10, 2, '#e9f4ff'); eyes(o, 5, 10, 8); o.rect(7, 10, 2, 1, '#c2545a'); o.dot(4, 14, '#9cc4f0'); o.dot(8, 15, '#9cc4f0'); o.dot(11, 14, '#9cc4f0'); });
icon('sprout', 'ふたば', o => { o.disc(4, 3.5, 3.2, '#a5da80', 2.2); o.disc(11, 3.5, 3.2, '#a5da80', 2.2); o.rect(7, 4, 2, 4, '#7cbf62'); o.disc(7.5, 11, 4.8, '#e0b87c', 3.6); eyes(o, 5, 9, 10); o.rect(7, 12, 2, 1, '#c2545a'); o.dot(3, 3, '#d9f5c0'); o.dot(10, 3, '#d9f5c0'); });
icon('b9', '設計図', o => { o.rect(2, 1, 12, 9, '#9cc4f0'); o.rect(3, 2, 10, 7, '#c9e0fa'); o.line(4, 5, 7, 2, '#ffffff'); o.line(8, 2, 11, 5, '#ffffff'); o.rect(4, 5, 8, 1, '#ffffff'); eyes(o, 5, 10, 6); o.rect(7, 8, 2, 1, '#c2545a'); o.rect(5, 10, 6, 2, '#ffe9cf'); o.rect(1, 5, 1, 6, '#ffd77a'); o.rect(1, 11, 1, 2, '#ffb0a0'); o.rect(14, 5, 1, 6, '#ffd77a'); o.rect(14, 11, 1, 2, '#ffb0a0'); o.rect(4, 12, 3, 3, '#8fa0c0'); o.rect(9, 12, 3, 3, '#8fa0c0'); });
icon('b10', '明日', o => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; o.line(7.5 + Math.cos(a) * 5, 7.5 + Math.sin(a) * 5, 7.5 + Math.cos(a) * 7, 7.5 + Math.sin(a) * 7, '#ffc2a0'); } o.disc(7.5, 7.5, 5, '#ffe6a8'); o.disc(7.5, 8.5, 3.8, '#fff6dc'); eyes(o, 5, 9, 7); o.rect(6, 10, 4, 1, '#ff9f8a'); o.rect(3, 12, 9, 2, '#cdb6f5'); });
icon('c_bard', 'ラッパ', o => { o.rect(2, 7, 8, 2, '#ffd77a'); for (let i = 0; i < 4; i++) o.rect(10 + i, 6 - i, 1, 4 + i * 2, '#ffd23f'); o.rect(1, 6, 1, 4, '#e2a11e'); for (const x of [4, 6, 8]) o.rect(x, 5, 1, 2, '#fff0b8'); o.rect(4, 9, 5, 2, '#e2a11e'); o.rect(5, 9, 3, 1, '#5a4a20'); });
icon('ev_gacha', 'ガチャ', o => { o.disc(7.5, 5, 5, '#e9f6fc', 4.6); for (const [x, y, c] of [[5, 4, '#ff9fb4'], [9, 3, '#ffe27a'], [7, 6, '#a5da80'], [10, 6, '#9cc4f0'], [4, 7, '#cdb6f5']]) o.rect(x, y, 2, 2, c); o.rect(3, 9, 10, 5, '#ff9f8a'); o.rect(3, 9, 10, 1, '#ffd0c4'); o.disc(6, 11.5, 1.4, '#fff6e6'); o.rect(9, 11, 3, 3, '#7a4a5a'); });
icon('ev_baby', 'まいご', o => { o.disc(7.5, 8, 4.6, '#ffe9b8', 4.4); eyes(o, 5, 9, 7); o.rect(7, 9, 2, 1, '#c2545a'); o.dot(4, 9, '#ffb3c4'); o.dot(11, 9, '#ffb3c4'); o.rect(4, 1, 7, 3, '#ffffff'); o.rect(3, 3, 9, 1, '#ffffff'); o.dot(4, 4, '#ffffff'); o.dot(7, 4, '#ffffff'); o.dot(10, 4, '#ffffff'); for (let x = 3; x < 13; x++) o.rect(x, x % 2 ? 11 : 12, 1, x % 2 ? 4 : 3, '#ffffff'); o.dot(6, 2, '#9cc4f0'); });
icon('ev_wara', 'わらしべ', o => { o.disc(7.5, 4, 5.4, '#f0cf92', 2.6); o.rect(5, 1, 5, 2, '#e0b87c'); o.rect(5, 5, 6, 4, '#ffe0c2'); eyes(o, 6, 9, 5); o.rect(7, 8, 2, 1, '#c2545a'); o.rect(4, 9, 8, 5, '#8fc7a8'); o.rect(7, 9, 2, 5, '#fff6e6'); o.line(12, 13, 14, 5, '#ffe27a'); o.dot(14, 4, '#ff9fb4'); });
icon('season', 'きせつ', o => { o.rect(2, 6, 12, 8, '#ffc9dc'); o.rect(2, 6, 12, 2, '#ff9fb4'); o.rect(7, 6, 2, 8, '#ffe27a'); o.disc(5, 4, 2.2, '#ffe27a', 1.6); o.disc(10, 4, 2.2, '#ffe27a', 1.6); o.rect(7, 4, 2, 2, '#e2a11e'); });
icon('i_uchiwa', 'うちわ', o => { o.disc(8.5, 5.5, 5, '#cfeaf7'); o.disc(8.5, 5.5, 2, '#ff9f8a'); o.line(5, 10, 2, 14, '#c98a4a', 1); });
icon('i_pencil', 'えんぴつ', o => { o.line(4, 11, 11, 4, '#ffd77a', 1); o.line(5, 12, 12, 5, '#f2b84a', 1); o.rect(12, 2, 2, 3, '#ff9fb4'); o.rect(3, 12, 2, 2, '#ffe9cf'); o.dot(2, 14, '#4a5162'); });
icon('i_cushion', 'ざぶとん', o => { o.rect(2, 4, 12, 9, '#cdb6f5'); o.rect(3, 5, 10, 7, '#e2d4fb'); o.rect(7, 8, 2, 1, '#ffd77a'); for (const [x, y] of [[1, 3], [14, 3], [1, 13], [14, 13]]) o.dot(x, y, '#ffd77a'); });
icon('i_blank', 'しろいたて', o => { o.rect(3, 2, 10, 7, '#ffffff'); o.rect(4, 9, 8, 2, '#ffffff'); o.rect(5, 11, 6, 1, '#e6eefa'); o.rect(7, 12, 2, 1, '#e6eefa'); o.line(5, 7, 9, 4, '#c9d6ea'); });
icon('i_dango', 'だんご', o => { o.line(2, 14, 13, 3, '#e0b87c'); o.disc(5.5, 10.5, 2.2, '#f0c070'); o.disc(8.5, 7.5, 2.2, '#f0c070'); o.disc(11.5, 4.5, 2.2, '#f0c070'); for (const [x, y] of [[5, 9], [8, 6], [11, 3]]) o.dot(x, y, '#fff0c8'); });
icon('i_badge', 'バッジ', o => { o.disc(7.5, 7.5, 5.6, '#9cc4f0'); o.rect(7, 3, 2, 9, '#ffe27a'); o.rect(3, 6, 10, 2, '#ffe27a'); o.rect(5, 5, 6, 5, '#ffe27a'); o.dot(6, 6, '#fff7d0'); });
icon('i_carrot', 'にんじん', o => { for (let i = 0; i < 8; i++) o.rect(5 + Math.floor(i / 3), 5 + i, 6 - Math.floor(i / 3) * 2, 1, '#ffb070'); o.rect(7, 13, 2, 1, '#ffb070'); o.rect(6, 7, 2, 1, '#f08a4a'); o.rect(8, 10, 1, 1, '#f08a4a'); o.line(7, 4, 4, 1, '#8fd07c', 1); o.line(8, 4, 8, 0, '#a5da80'); o.line(9, 4, 12, 1, '#8fd07c'); });
icon('i_potato', 'じゃがいも', o => { o.disc(7.5, 8.5, 5.6, '#e6c88a', 4.4); o.disc(6, 7, 2.4, '#f3dfb0', 1.4); for (const [x, y] of [[9, 7], [5, 10], [10, 10]]) o.dot(x, y, '#b08a52'); });
icon('i_berry', 'いちご', o => { o.rect(3, 4, 10, 4, '#ff9aa6'); o.rect(4, 8, 8, 2, '#ff9aa6'); o.rect(5, 10, 6, 2, '#ff8392'); o.rect(7, 12, 2, 2, '#ff8392'); for (const [x, y] of [[5, 6], [8, 6], [11, 6], [6, 9], [9, 9]]) o.dot(x, y, '#fff3b0'); o.rect(4, 2, 8, 2, '#8fd07c'); o.rect(7, 1, 2, 1, '#7cbf62'); });
icon('i_tomato', 'トマト', o => { o.disc(7.5, 8.5, 5.4, '#ff9a86', 4.8); o.disc(5.5, 6.5, 1.5, '#ffd0c4'); o.rect(4, 3, 8, 1, '#8fd07c'); o.rect(7, 1, 2, 4, '#7cbf62'); });
icon('i_pumpkin', 'かぼちゃ', o => { o.disc(4.5, 9, 3.4, '#ffc07a', 4.4); o.disc(10.5, 9, 3.4, '#ffc07a', 4.4); o.disc(7.5, 9, 2.8, '#ffd39a', 4.8); o.rect(7, 2, 2, 3, '#7cbf62'); });
icon('i_melon', 'メロン', o => { o.disc(7.5, 8.5, 5.6, '#b9e2a0'); for (const i of [4, 8, 11]) o.line(i, 4, i - 1, 13, '#e6f7d6'); o.line(2, 7, 13, 7, '#e6f7d6'); o.line(3, 11, 12, 11, '#e6f7d6'); o.rect(7, 0, 2, 3, '#7cbf62'); o.rect(5, 0, 6, 1, '#7cbf62'); });
{ const F = (root.DungeonData || require('./data.js')).FISH; for (const k in F) { const [a, b] = F[k].c; icon('f_' + k, '魚' + k, F[k].boot ? o => { o.rect(5, 2, 5, 8, a); o.rect(5, 10, 8, 3, a); o.rect(5, 2, 5, 1, b); o.rect(5, 13, 8, 1, '#5a6377'); } : k === 'fugu' ? o => { o.disc(7, 8, 5, a); o.disc(7, 10, 3.6, b, 2.4); o.rect(12, 6, 2, 4, a); o.rect(4, 6, 1, 2, '#2b1d22'); for (const [x, y] of [[7, 2], [2, 4], [11, 3], [7, 14]]) o.dot(x, y, a); } : k === 'unagi' ? o => { o.line(1, 6, 5, 10, a, 1); o.line(5, 10, 9, 6, a, 1); o.line(9, 6, 13, 10, a, 1); o.line(2, 6, 5, 9, b); o.rect(1, 5, 3, 3, a); o.dot(2, 6, '#2b1d22'); } : o => { const r = k === 'nushi' ? 4.4 : k === 'medaka' ? 2.2 : 3.4; o.disc(6.5, 8, 5.4, a, r); o.disc(6, 9, 4, b, r * .55); o.rect(12, 5, 2, 2, a); o.rect(11, 7, 2, 2, a); o.rect(12, 9, 2, 2, a); o.rect(3, 7, 1, 1, '#2b1d22'); if (k === 'koi') o.rect(6, 5, 3, 2, '#ffffff'); if (k === 'tobi') o.line(6, 6, 10, 1, b, 1); if (k === 'nushi') { o.rect(5, 2, 4, 1, '#ffd23f'); o.dot(5, 1, '#ffd23f'); o.dot(7, 1, '#ffd23f'); o.dot(8, 1, '#ffd23f'); } }); } }
// ---- バッチ12: 新しい敵・道具・部屋・手紙・家具 ----
icon('kasa', 'かさおばけ', o => { for (let i = 0; i < 9; i++) o.rect(7 - Math.floor(i / 2.4), 1 + i, 2 + Math.floor(i / 2.4) * 2, 1, i % 3 === 2 ? '#a98fdc' : '#c3b0ee'); o.rect(5, 5, 6, 4, '#ffffff'); o.rect(7, 6, 2, 2, '#2b1d22'); o.rect(6, 10, 4, 1, '#ffb3c4'); o.rect(7, 11, 2, 3, '#ff9fb4'); o.rect(7, 14, 3, 1, '#c98a4a'); });
icon('kasa2', 'かさひらき', o => { o.disc(7.5, 8, 7, '#c3b0ee', 6); o.rect(0, 9, 16, 6, '#c3b0ee'); for (let y = 9; y < 16; y++) for (let x = 0; x < 16; x++) if (y > 9) o.dot(x, y, '#c3b0ee'); for (const x of [1, 5, 9, 13]) o.line(7.5, 2, x, 9, '#a98fdc'); o.rect(5, 6, 6, 3, '#ffffff'); o.rect(7, 6, 2, 2, '#2b1d22'); });
S.SPRITES.kasa2.px = S.SPRITES.kasa2.px.map((r, y) => y < 10 ? r : y === 10 ? '.kk.kk.kk.kk.kk.' : y < 14 ? '......kwwk......' : y === 14 ? '......kkkk......' : '................');
icon('asagao', 'あさがお', o => { o.line(7, 9, 5, 15, '#8fd07c', 1); o.line(9, 12, 13, 10, '#8fd07c'); o.line(6, 13, 2, 11, '#8fd07c'); o.disc(13, 10, 1.6, '#a5da80'); o.disc(2.5, 11, 1.8, '#a5da80'); o.disc(7.5, 5.5, 5.6, '#a9b8f5', 5); o.disc(7.5, 5.5, 3.2, '#e2e8ff'); eyes(o, 6, 9, 4); o.rect(7, 7, 2, 1, '#ff9fb4'); });
icon('dice', 'サイコロ', o => { o.rect(2, 3, 12, 11, '#ffffff'); o.rect(2, 3, 12, 2, '#eef3fb'); o.rect(12, 3, 2, 11, '#d5dceb'); o.rect(7, 4, 2, 2, '#ff8f8f'); eyes(o, 4, 10, 7); o.rect(6, 10, 3, 1, '#2b1d22'); o.dot(4, 12, '#7f86a8'); o.dot(10, 12, '#7f86a8'); o.rect(3, 14, 3, 1, '#ff8f8f'); o.rect(10, 14, 3, 1, '#ff8f8f'); });
icon('mole', 'もぐら', o => { o.disc(7.5, 8, 5.4, '#b08f78', 5.6); o.disc(7.5, 10, 3.6, '#e6cdb4', 3); o.rect(5, 6, 2, 1, '#2b1d22'); o.rect(9, 6, 2, 1, '#2b1d22'); o.rect(7, 8, 2, 2, '#ff9fb4'); o.rect(1, 9, 3, 3, '#ffd9b8'); o.rect(12, 9, 3, 3, '#ffd9b8'); o.rect(4, 2, 8, 2, '#ffd77a'); o.rect(3, 4, 10, 1, '#e2b04a'); o.rect(1, 14, 14, 1, '#d9c088'); });
icon('tv', 'テレビ', o => { o.line(7, 3, 4, 0, '#8d97ab'); o.line(8, 3, 11, 0, '#8d97ab'); o.rect(1, 3, 14, 10, '#e2b58a'); o.rect(2, 4, 10, 8, '#dfe6ef'); for (let i = 0; i < 16; i++) o.dot(2 + i * 7 % 10, 4 + i * 3 % 8, i % 2 ? '#aab4c6' : '#ffffff'); eyes(o, 4, 9, 6); o.rect(6, 10, 2, 1, '#2b1d22'); o.rect(13, 5, 1, 1, '#ff8f8f'); o.rect(13, 7, 1, 1, '#8fd07c'); o.rect(3, 13, 2, 2, '#8a5a33'); o.rect(11, 13, 2, 2, '#8a5a33'); });
icon('jelly', 'クラゲ', o => { o.disc(7.5, 6, 6, '#bfe3f7', 5); o.rect(2, 7, 12, 2, '#bfe3f7'); o.disc(5, 4, 1.6, '#ffffff'); eyes(o, 5, 10, 6); o.rect(7, 8, 2, 1, '#ff9fb4'); for (const [x, c] of [[3, '#ffe27a'], [6, '#d9c6fa'], [9, '#ffe27a'], [12, '#d9c6fa']]) { o.dot(x, 10, c); o.dot(x + (x % 2 ? 1 : -1), 11, c); o.dot(x, 12, c); o.dot(x + (x % 2 ? 1 : -1), 13, c); } });
icon('dome', 'スノードーム', o => { o.disc(7.5, 6.5, 6.2, '#d9f0fb', 6); o.disc(5, 4, 1.4, '#ffffff'); o.rect(3, 9, 9, 2, '#ffffff'); o.rect(7, 4, 2, 5, '#8fd07c'); o.rect(6, 6, 4, 2, '#8fd07c'); eyes(o, 5, 10, 7); for (const [x, y] of [[11, 3], [10, 5], [4, 6], [12, 8]]) o.dot(x, y, '#ffffff'); o.rect(2, 12, 12, 3, '#e58a9a'); o.rect(2, 12, 12, 1, '#ffb3c4'); });
icon('phone', 'いとでんわ', o => { o.line(4, 9, 11, 9, '#e8604f'); o.rect(1, 3, 5, 7, '#ffd9a0'); o.rect(1, 3, 5, 1, '#fff3d6'); o.rect(10, 3, 5, 7, '#a9d4ff'); o.rect(10, 3, 5, 1, '#e2f1ff'); eyes(o, 2, 4, 5); eyes(o, 11, 13, 5); o.dot(3, 8, '#2b1d22'); o.dot(12, 8, '#2b1d22'); o.rect(2, 11, 1, 3, '#c98a4a'); o.rect(4, 11, 1, 3, '#c98a4a'); o.rect(11, 11, 1, 3, '#c98a4a'); o.rect(13, 11, 1, 3, '#c98a4a'); });
icon('doodle', 'らくがきん', o => { o.rect(3, 1, 10, 12, '#fffdf4'); o.rect(4, 2, 8, 1, '#ffb27a'); o.line(4, 3, 4, 8, '#9cc4f0'); o.line(11, 3, 11, 8, '#a5da80'); o.rect(4, 8, 8, 1, '#ff9fb4'); eyes(o, 6, 9, 4); o.line(6, 7, 9, 7, '#e8604f'); o.line(3, 9, 0, 6, '#ffb27a'); o.line(12, 9, 15, 6, '#9cc4f0'); o.rect(5, 13, 2, 2, '#a5da80'); o.rect(9, 13, 2, 2, '#ff9fb4'); });
icon('i_yoyo', 'ヨーヨー', o => { o.disc(6, 10, 4.4, '#ff9fb4'); o.disc(6, 10, 2.4, '#fff0b8'); o.dot(6, 10, '#ff8392'); o.line(9, 7, 13, 1, '#ffffff'); o.rect(12, 1, 3, 2, '#9cc4f0'); });
icon('i_brush', 'えふで', o => { o.line(12, 1, 6, 8, '#e0b87c', 1); o.rect(4, 8, 4, 2, '#c9d6ea'); o.disc(4, 11.5, 2.5, '#9cc4f0'); o.line(2, 14, 3, 12, '#7fb0e6'); o.dot(10, 12, '#ff9fb4'); o.dot(12, 13, '#ffe27a'); });
icon('i_mitten', 'なべつかみ', o => { o.disc(7.5, 6, 4.6, '#ffc07a', 5); o.rect(3, 6, 9, 6, '#ffc07a'); o.disc(12.5, 7.5, 2.2, '#ffc07a'); o.rect(3, 11, 9, 3, '#fff6e6'); o.rect(6, 5, 3, 3, '#ff9f8a'); o.dot(7, 4, '#ff9f8a'); });
icon('i_cake', 'ケーキ', o => { o.rect(2, 7, 12, 7, '#fff0c8'); o.rect(2, 6, 12, 3, '#ffffff'); o.rect(2, 11, 12, 1, '#ffb3c4'); for (let i = 0; i < 6; i++) o.rect(7 - i, 3 + Math.floor(i / 2), 2 + i * 2, 1, '#ffffff'); o.disc(7.5, 2.5, 1.8, '#ff8392'); });
icon('i_boomer', 'ブーメラン', o => { o.line(2, 12, 8, 3, '#ffd77a', 1); o.line(3, 12, 9, 4, '#ffd77a', 1); o.line(8, 3, 14, 11, '#ffd77a'); o.line(9, 3, 14, 10, '#ffd77a', 1); o.line(8, 5, 12, 11, '#ffd77a', 1); o.line(4, 10, 5, 11, '#ff9f8a'); o.line(12, 9, 13, 8, '#ff9f8a'); });
icon('i_purse', 'おさいふ', o => { o.disc(7.5, 9.5, 5.6, '#ffb3c9', 4.6); o.rect(3, 4, 9, 2, '#ffd77a'); o.disc(7.5, 3, 1.4, '#ffe9a0'); o.disc(7.5, 10, 2, '#ffe27a'); o.dot(5, 8, '#ffe0ea'); });
icon('palette', 'パレット', o => { o.disc(7.5, 8, 6.4, '#f0d3a0', 5.6); o.disc(10.5, 11, 1.5, '#8a6a4a'); for (const [x, y, c] of [[4, 6, '#ff9fb4'], [7, 4.5, '#ffe27a'], [10.5, 5.5, '#9cc4f0'], [4.5, 10, '#a5da80']]) o.disc(x, y, 1.5, c); });
icon('ev_doors', 'とびら', o => { for (const [x, a, b] of [[0, '#ffa8a0', '#e88a82'], [6, '#a9cdf5', '#86aedc'], [11, '#ffe08a', '#e6c164']]) { const w = x === 6 ? 4 : 5; o.rect(x, 4, w, 11, a); o.rect(x + 1, 3, w - 2, 1, a); o.rect(x + 1, 6, w - 2, 3, b); o.dot(x + w - 2, 10, '#fffbe0'); } });
icon('ev_scale', 'てんびん', o => { o.rect(7, 2, 2, 11, '#e2b04a'); o.rect(4, 13, 8, 2, '#c9943a'); o.rect(2, 3, 12, 1, '#ffd77a'); o.line(2, 4, 1, 8, '#c9d6ea'); o.line(2, 4, 4, 8, '#c9d6ea'); o.line(13, 4, 12, 8, '#c9d6ea'); o.line(13, 4, 15, 8, '#c9d6ea'); o.rect(0, 9, 6, 1, '#ffd77a'); o.rect(1, 10, 4, 1, '#ffd77a'); o.rect(10, 9, 6, 1, '#ffd77a'); o.rect(11, 10, 4, 1, '#ffd77a'); o.disc(2.5, 7.5, 1.4, '#ff9fb4'); o.disc(12.5, 7.5, 1.4, '#9cc4f0'); });
icon('letter', 'てがみ', o => { o.rect(1, 4, 14, 9, '#fffaf0'); o.line(1, 4, 7, 9, '#d9c9b0'); o.line(14, 4, 8, 9, '#d9c9b0'); o.disc(7.5, 8.5, 1.9, '#ff9fb4'); });
icon('h_bed', '家ベッド', o => { o.rect(1, 1, 14, 3, '#c98a4a'); o.rect(2, 4, 12, 10, '#ffffff'); o.rect(4, 4, 8, 3, '#e6f1fb'); o.rect(2, 8, 12, 6, '#a9cdf5'); o.rect(2, 8, 12, 1, '#d5e7fa'); o.rect(1, 14, 14, 1, '#c98a4a'); });
icon('h_desk', '家つくえ', o => { o.rect(1, 6, 14, 3, '#e0b87c'); o.rect(2, 9, 2, 6, '#c9954f'); o.rect(10, 9, 4, 6, '#c9954f'); o.dot(12, 11, '#ffe27a'); o.dot(12, 13, '#ffe27a'); o.rect(3, 4, 5, 2, '#fffaf0'); o.rect(11, 2, 1, 4, '#ff9f8a'); o.rect(12, 3, 1, 3, '#9cc4f0'); });
icon('h_sofa', '家ソファ', o => { o.rect(2, 3, 12, 6, '#f5b8c4'); o.rect(1, 7, 14, 6, '#ffcdd6'); o.rect(0, 6, 3, 7, '#f5b8c4'); o.rect(13, 6, 3, 7, '#f5b8c4'); o.rect(7, 8, 1, 3, '#e79aa9'); o.rect(2, 13, 2, 2, '#c98a4a'); o.rect(12, 13, 2, 2, '#c98a4a'); });
icon('h_shelf', '家本だな', o => { o.rect(1, 0, 14, 15, '#c9954f'); for (const y of [2, 7, 11]) { o.rect(2, y, 12, 3, '#8a6238'); for (let i = 0; i < 6; i++) o.rect(2 + i * 2, y, 1 + (i + y) % 2, 3, ['#ff9f8a', '#9cc4f0', '#ffe27a', '#a5da80'][(i + y) % 4]); } });
icon('h_plant', '家うえき', o => { o.disc(7.5, 5, 4.4, '#8fd07c', 4.6); o.disc(5, 6, 2.6, '#b2e09a'); o.disc(10, 4, 2, '#b2e09a'); o.rect(7, 8, 2, 3, '#a4774a'); o.rect(4, 11, 8, 1, '#ffb98a'); o.rect(5, 12, 6, 3, '#f0a06a'); });
icon('h_lamp', '家ランプ', o => { o.disc(7.5, 5, 4.6, '#fff0a8'); o.disc(6, 4, 1.6, '#fffce6'); o.rect(7, 10, 2, 4, '#c9a873'); o.rect(4, 14, 8, 1, '#c9a873'); });
icon('h_rug', '家ラグ', o => { o.disc(7.5, 8, 7, '#cdb6f5', 5.4); o.disc(7.5, 8, 5, '#e9defc', 3.8); o.disc(7.5, 8, 2.6, '#ffc9dc', 2); });
icon('h_kotatsu', '家こたつ', o => { o.rect(0, 8, 16, 6, '#ffb27a'); for (let i = 0; i < 16; i += 4) o.rect(i, 8, 2, 6, '#ffd0a4'); o.rect(1, 6, 14, 3, '#e0b87c'); o.rect(1, 6, 14, 1, '#f2d5a4'); o.disc(6, 4.5, 1.6, '#ffa94a'); o.disc(9, 4.5, 1.6, '#ffa94a'); o.dot(9, 3, '#8fd07c'); });
icon('h_piano', '家ピアノ', o => { o.rect(1, 2, 14, 7, '#7d8bb8'); o.rect(1, 2, 14, 1, '#a9b5da'); o.rect(4, 4, 4, 3, '#fffaf0'); o.rect(0, 9, 16, 3, '#ffffff'); for (const x of [1, 3, 6, 8, 10, 13]) o.rect(x, 9, 1, 2, '#2b1d22'); o.rect(1, 12, 2, 3, '#7d8bb8'); o.rect(13, 12, 2, 3, '#7d8bb8'); });
icon('h_tank', '家水そう', o => { o.rect(1, 3, 14, 9, '#bfe6f5'); o.rect(1, 3, 14, 1, '#ffffff'); o.rect(1, 11, 14, 1, '#ecd9a8'); o.disc(5, 7, 1.8, '#ffb27a', 1.2); o.dot(7, 7, '#ffb27a'); o.disc(11, 5.5, 1.5, '#ffb3c9', 1); o.line(12, 8, 12, 10, '#8fd07c'); o.line(3, 9, 3, 10, '#8fd07c'); o.rect(2, 12, 12, 3, '#c9954f'); });
icon('h_train', '家きしゃ', o => { o.rect(1, 6, 6, 6, '#ff9f8a'); o.rect(2, 7, 3, 2, '#fff6d0'); o.rect(7, 8, 7, 4, '#9cc4f0'); o.rect(11, 5, 2, 3, '#7fb0e6'); o.rect(1, 5, 6, 1, '#e2836f'); for (const x of [3, 8, 12]) o.disc(x, 13, 1.5, '#ffe27a'); o.disc(13, 2.5, 1.5, '#ffffff'); });
icon('h_swing', '家ブランコ', o => { o.line(3, 1, 0, 14, '#8fd0a0', 1); o.line(12, 1, 14, 14, '#8fd0a0', 1); o.rect(2, 1, 12, 1, '#ffd77a'); o.line(5, 2, 5, 9, '#c9d6ea'); o.line(10, 2, 10, 9, '#c9d6ea'); o.rect(4, 10, 8, 2, '#ff9f8a'); });
icon('h_window', '家まど', o => { o.rect(1, 1, 14, 13, '#e0b87c'); o.rect(3, 3, 10, 9, '#cdebfa'); o.disc(6, 6, 1.8, '#fff0a8'); o.rect(8, 9, 5, 2, '#ffffff'); o.rect(7, 3, 1, 9, '#e0b87c'); o.rect(3, 7, 10, 1, '#e0b87c'); });
icon('h_clock', '家とけい', o => { for (let i = 0; i < 4; i++) o.rect(7 - i * 2, 1 + i, 2 + i * 4, 1, '#e58a9a'); o.rect(2, 5, 12, 7, '#e0b87c'); o.disc(7.5, 8.5, 2.9, '#fffdf4'); o.line(7, 8, 7, 7, '#2b1d22'); o.dot(9, 8, '#2b1d22'); o.dot(8, 8, '#2b1d22'); o.rect(5, 13, 1, 2, '#ffd77a'); o.rect(10, 13, 1, 2, '#ffd77a'); });
icon('h_photo', '家しゃしん', o => { o.rect(1, 2, 14, 11, '#ffd77a'); o.rect(3, 4, 10, 7, '#e2f1ff'); for (const [x, c] of [[4, '#ffb27a'], [7, '#9cc4f0'], [10, '#ff9fb4']]) { o.rect(x, 6, 2, 2, '#ffe0c2'); o.rect(x, 5, 2, 1, '#7a5a4a'); o.rect(x, 8, 2, 3, c); } });
icon('h_flag', '家はた', o => { for (let x = 0; x < 16; x++) o.dot(x, 3 + Math.round(Math.sin(x / 15 * Math.PI) * 2), '#c9a873'); for (const [x, y, c] of [[0, 4, '#ff9f8a'], [4, 6, '#ffe27a'], [8, 6, '#a5da80'], [12, 5, '#9cc4f0']]) { o.rect(x, y, 3, 2, c); o.rect(x + 1, y + 2, 1, 2, c); } });
// ---- 第7弾 ----
icon('eraser', 'けしゴム', o => { o.rect(3, 2, 10, 12, '#fffaf0'); o.rect(3, 9, 10, 5, '#7fa8e6'); o.rect(3, 11, 10, 1, '#ffe27a'); o.rect(3, 2, 3, 1, '#d9d2c4'); eyes(o, 5, 9, 5); o.rect(6, 7, 3, 1, '#c2545a'); o.dot(4, 7, '#ffb3c9'); o.dot(11, 7, '#ffb3c9'); });
icon('nobi', 'のびもち', o => { o.disc(7.5, 10, 5.5, '#fffaf0', 4); o.rect(5, 3, 6, 6, '#fffaf0'); o.disc(7.5, 3.5, 3, '#fffaf0'); o.rect(5, 1, 5, 2, '#f0c98a'); o.rect(6, 1, 2, 1, '#c98a4a'); eyes(o, 5, 9, 6); o.rect(7, 9, 2, 1, '#c2545a'); o.dot(4, 9, '#ffb3c9'); o.dot(11, 9, '#ffb3c9'); });
icon('needle', 'はりねずみ', o => { for (let i = 0; i < 6; i++) o.line(7, 10, 1 + i * 2, i % 2 ? 1 : 3, '#8a6248', 1); o.disc(6.5, 9.5, 5, '#a97a58', 4); o.disc(10.5, 10.5, 3.2, '#ffe6c4', 2.8); o.dot(11, 9, '#2b1d22'); o.dot(11, 10, '#2b1d22'); o.dot(14, 11, '#c2545a'); o.rect(4, 14, 2, 1, '#ffe6c4'); o.rect(9, 14, 2, 1, '#ffe6c4'); });
icon('remote', 'リモコン', o => { o.rect(4, 1, 8, 14, '#59607c'); o.rect(4, 1, 8, 1, '#8b93b3'); o.rect(5, 3, 6, 4, '#d5f0dc'); eyes(o, 6, 9, 4); o.dot(6, 9, '#e8554e'); o.dot(9, 9, '#ffe27a'); for (const x of [5, 7, 9]) { o.rect(x, 11, 1, 1, '#ffffff'); o.rect(x, 13, 1, 1, '#9cc4f0'); } });
icon('kota', 'こたつむり', o => { o.rect(1, 6, 11, 2, '#c9954f'); o.rect(1, 8, 11, 6, '#e8776f'); for (const x of [2, 6, 10]) o.rect(x, 8, 2, 6, '#ffc9b8'); o.disc(6.5, 4, 2.2, '#ffa94a', 1.6); o.dot(6, 2, '#6fb35a'); o.disc(12.5, 11, 2.6, '#f4e3a8', 3); o.line(12, 8, 11, 6, '#f4e3a8'); o.line(14, 8, 14, 6, '#f4e3a8'); o.dot(12, 10, '#2b1d22'); o.dot(14, 10, '#2b1d22'); });
icon('stampy', 'ハンコ', o => { o.disc(7.5, 3.5, 2.8, '#c9803f'); o.rect(6, 5, 4, 3, '#b06a30'); o.rect(3, 7, 10, 6, '#d9954f'); o.rect(3, 7, 10, 1, '#f0bd80'); eyes(o, 5, 10, 9); o.rect(7, 11, 2, 1, '#2b1d22'); o.rect(3, 13, 10, 2, '#e8453f'); });
icon('glass', 'すなどけい', o => { o.rect(3, 1, 10, 2, '#c9954f'); o.rect(3, 13, 10, 2, '#c9954f'); for (let i = 0; i < 5; i++) { o.rect(4 + Math.min(i, 3), 3 + i, 8 - Math.min(i, 3) * 2, 1, '#d5effa'); o.rect(4 + Math.min(i, 3), 12 - i, 8 - Math.min(i, 3) * 2, 1, '#d5effa'); } o.rect(6, 5, 4, 1, '#ffd77a'); o.rect(7, 6, 2, 4, '#ffd77a'); o.rect(5, 11, 6, 2, '#ffd77a'); eyes(o, 5, 10, 3); });
icon('washer', '洗たく機', o => { o.rect(1, 1, 14, 14, '#e6edf7'); o.rect(1, 1, 14, 3, '#b8c6de'); o.dot(3, 2, '#e8554e'); o.rect(10, 2, 4, 1, '#59607c'); o.disc(7.5, 9, 4.6, '#8494b4'); o.disc(7.5, 9, 3.6, '#7cc6ee'); o.line(5, 10, 9, 11, '#ffffff'); o.dot(10, 10, '#ffffff'); eyes(o, 6, 9, 7); o.rect(3, 15, 2, 1, '#59607c'); o.rect(11, 15, 2, 1, '#59607c'); });
icon('range', '電子レンジ', o => { o.rect(0, 3, 16, 11, '#59607c'); o.rect(0, 3, 16, 1, '#8b93b3'); o.rect(1, 5, 10, 7, '#ffb347'); o.rect(1, 5, 10, 1, '#ffe27a'); eyes(o, 3, 8, 7); o.rect(4, 10, 4, 1, '#c2453a'); o.dot(13, 6, '#e8554e'); o.dot(13, 8, '#ffffff'); o.dot(13, 10, '#ffffff'); o.rect(2, 14, 2, 1, '#2b1d22'); o.rect(12, 14, 2, 1, '#2b1d22'); });
icon('i_hago', 'はごいた', o => { o.rect(4, 1, 8, 9, '#f0c98a'); o.rect(7, 10, 2, 5, '#c98a4a'); o.disc(7.5, 5, 2.4, '#ff9fb4'); o.dot(7, 5, '#ffe27a'); o.dot(8, 5, '#ffe27a'); o.rect(4, 1, 8, 1, '#e8554e'); o.disc(13, 12, 1.2, '#2b1d22'); o.dot(13, 10, '#8fd07c'); });
icon('i_kine', 'きね', o => { o.line(4, 14, 9, 5, '#c98a4a', 1); o.rect(4, 2, 10, 5, '#e6bd82'); o.rect(4, 2, 10, 1, '#f7dcae'); o.rect(4, 2, 2, 5, '#fffaf0'); o.rect(12, 2, 2, 5, '#c98a4a'); });
icon('i_hanten', 'はんてん', o => { o.rect(3, 2, 10, 12, '#e0605c'); o.rect(0, 3, 4, 6, '#e0605c'); o.rect(12, 3, 4, 6, '#e0605c'); o.rect(7, 2, 2, 12, '#3a3f5c'); for (const [x, y] of [[4, 5], [11, 5], [5, 10], [11, 10], [1, 6], [14, 6]]) o.dot(x, y, '#ffe27a'); o.rect(3, 13, 10, 1, '#b8453f'); });
icon('i_mikan', 'みかん', o => { o.disc(7.5, 9, 5.8, '#ffa23a', 5); o.disc(5.5, 7, 1.6, '#ffc777', 1.2); o.rect(7, 3, 2, 1, '#6f9a4a'); o.disc(10, 3, 2, '#7dc25f', 1.1); });
icon('i_osechi', 'おせち', o => { o.rect(1, 3, 14, 11, '#2f2430'); o.rect(1, 12, 14, 2, '#c2453a'); o.rect(2, 4, 6, 4, '#ffe27a'); o.rect(9, 4, 5, 4, '#ff9f8a'); o.rect(10, 5, 3, 1, '#ffffff'); o.rect(2, 9, 4, 3, '#4a352c'); o.rect(7, 9, 3, 3, '#a5da80'); o.rect(11, 9, 3, 3, '#ffb3c9'); o.dot(3, 10, '#8a6248'); });
icon('i_koma', 'コマ', o => { o.rect(7, 1, 2, 4, '#c98a4a'); o.rect(2, 5, 12, 2, '#e8554e'); o.rect(1, 7, 14, 2, '#ffe27a'); o.rect(3, 9, 10, 1, '#7fa8e6'); o.rect(5, 10, 6, 2, '#e8554e'); o.rect(7, 12, 2, 3, '#59607c'); });
icon('i_cglass', 'メガネ', o => { o.disc(4, 8, 3.4, '#8a4b8f'); o.disc(11, 8, 3.4, '#8a4b8f'); o.disc(4, 8, 2.2, '#d5f0fa'); o.disc(11, 8, 2.2, '#d5f0fa'); o.rect(7, 7, 2, 1, '#8a4b8f'); o.dot(3, 7, '#ffffff'); o.dot(10, 7, '#ffffff'); });
icon('c_hat', 'シルクハット', o => { o.rect(4, 2, 8, 9, '#4a4468'); o.rect(5, 2, 1, 9, '#7d76a5'); o.rect(4, 8, 8, 2, '#e8554e'); o.rect(1, 11, 14, 2, '#4a4468'); o.rect(1, 11, 14, 1, '#7d76a5'); o.dot(13, 3, '#ffe27a'); o.dot(14, 5, '#ffe27a'); });
icon('v_lock', 'カギの箱', o => { o.rect(1, 4, 14, 10, '#6f86c4'); o.rect(1, 4, 14, 3, '#93a8e0'); o.rect(1, 7, 14, 1, '#3f4f86'); o.rect(5, 6, 6, 6, '#ffd24a'); o.rect(5, 6, 6, 1, '#fff0a8'); o.rect(7, 8, 2, 1, '#2b1d22'); o.rect(7, 9, 1, 2, '#2b1d22'); o.rect(2, 4, 1, 10, '#3f4f86'); o.rect(13, 4, 1, 10, '#3f4f86'); });
icon('v_mikuji', 'おみくじ', o => { o.rect(4, 5, 8, 10, '#e0605c'); o.rect(4, 5, 8, 1, '#ff9f8a'); o.rect(4, 13, 8, 2, '#b8453f'); o.rect(6, 7, 4, 5, '#fffaf0'); o.line(7, 8, 7, 11, '#2b1d22'); o.dot(8, 9, '#2b1d22'); o.line(8, 5, 11, 0, '#f0c98a', 1); });
icon('v_dove', 'ハト', o => { o.disc(7, 9, 4.6, '#ffffff', 3); o.disc(11.5, 5.5, 2.3, '#ffffff'); o.line(2, 8, 0, 6, '#dbe5f4', 1); o.line(6, 8, 4, 2, '#dbe5f4', 1); o.line(7, 8, 7, 3, '#ffffff', 1); o.dot(12, 5, '#2b1d22'); o.rect(14, 6, 2, 1, '#ffb347'); o.rect(6, 12, 1, 2, '#ffb347'); o.rect(9, 12, 1, 2, '#ffb347'); });
icon('v_key', 'カギ', o => { o.disc(4.5, 5, 3.6, '#ffd24a'); o.disc(4.5, 5, 1.4, '#a8741c'); o.line(7, 7, 13, 13, '#ffd24a', 1); o.dot(12, 10, '#ffd24a'); o.dot(13, 10, '#ffd24a'); o.dot(3, 3, '#fff0a8'); });
icon('h_kado', '家かどまつ', o => { for (const [x, y] of [[4, 4], [7, 1], [10, 3]]) { o.rect(x, y, 2, 11, '#a5da80'); o.dot(x, y, '#fffdf4'); o.rect(x, y + 4, 2, 1, '#7dc25f'); } o.disc(3, 9, 1.8, '#5ea86a'); o.disc(13, 9, 1.8, '#5ea86a'); o.rect(3, 11, 10, 4, '#e0b87c'); o.rect(3, 12, 10, 1, '#ff9f8a'); o.dot(7, 10, '#ff9fb4'); });
icon('h_kagami', '家かがみもち', o => { o.disc(7.5, 3, 2, '#ffb27a', 1.8); o.dot(8, 1, '#8fd07c'); o.disc(7.5, 6.5, 3.8, '#fffdf4', 2); o.disc(7.5, 10, 5.5, '#fffaf0', 2.2); o.rect(3, 12, 10, 1, '#ff9f8a'); o.rect(4, 13, 8, 2, '#e0b87c'); });
icon('h_globe', '家ちきゅうぎ', o => { o.disc(7.5, 6.5, 5.4, '#e0b87c'); o.disc(7.5, 6.5, 4.6, '#9cd0f0'); o.disc(6, 5, 1.8, '#a5da80', 1.4); o.disc(9.5, 8.5, 1.5, '#a5da80', 1.2); o.dot(9, 3, '#ffffff'); o.rect(7, 12, 2, 1, '#c9954f'); o.rect(4, 13, 8, 2, '#e0b87c'); });
icon('h_guitar', '家ギター', o => { o.line(9, 7, 14, 1, '#c9954f', 1); o.disc(8, 8, 2.8, '#ffb27a'); o.disc(5, 11, 3.8, '#ffb27a', 3.4); o.disc(6.5, 9.5, 1.3, '#7a5a4a'); o.rect(3, 12, 2, 1, '#7a5a4a'); o.dot(14, 0, '#ffe27a'); });
icon('h_robo', '家ロボ', o => { o.rect(4, 2, 8, 6, '#b8cbe8'); o.rect(7, 0, 1, 2, '#ff9f8a'); eyes(o, 6, 9, 4, '#3f6ea8'); o.rect(6, 6, 4, 1, '#ff9f8a'); o.rect(3, 9, 10, 4, '#9cc4f0'); o.dot(7, 10, '#ffe27a'); o.dot(8, 10, '#ffe27a'); o.rect(1, 9, 2, 3, '#b8cbe8'); o.rect(13, 9, 2, 3, '#b8cbe8'); o.rect(4, 13, 3, 2, '#b8cbe8'); o.rect(9, 13, 3, 2, '#b8cbe8'); });
icon('h_kite', '家たこ', o => { o.rect(3, 1, 10, 9, '#fffaf0'); o.rect(3, 1, 10, 1, '#ff9f8a'); o.rect(3, 9, 10, 1, '#ff9f8a'); o.disc(7.5, 5, 2.4, '#ff9f8a'); o.rect(7, 2, 1, 7, '#e0b87c'); o.line(5, 10, 3, 14, '#9cc4f0', 1); o.line(10, 10, 12, 14, '#a5da80', 1); });
// ---- 第9弾 ----
icon('jouro', 'じょうろ', o => { o.disc(7, 9, 5, '#8ec9ee', 4.4); o.rect(3, 5, 8, 2, '#b9e2f8'); o.line(11, 9, 14, 4, '#8ec9ee', 1); o.rect(13, 2, 3, 2, '#6aa7d4'); o.disc(3, 8, 2.4, '#b9e2f8', 3); eyes(o, 6, 9, 7); o.rect(7, 10, 2, 1, '#c2545a'); o.rect(4, 13, 2, 2, '#6aa7d4'); o.rect(9, 13, 2, 2, '#6aa7d4'); o.dot(14, 6, '#5fc0ee'); o.dot(15, 8, '#5fc0ee'); });
icon('koro', 'こぼし', o => { o.disc(7.5, 10, 5.8, '#ff9f8a', 4.8); o.disc(7.5, 5, 3.8, '#ffe9cf'); o.rect(4, 1, 7, 2, '#5a4a6a'); o.rect(5, 0, 5, 1, '#5a4a6a'); eyes(o, 6, 9, 4); o.rect(7, 7, 2, 1, '#c2545a'); o.disc(7.5, 11, 2.4, '#ffe27a'); o.dot(7, 11, '#ffffff'); });
icon('daruma', 'だるま', o => { o.disc(7.5, 8, 6.6, '#e8554e', 6.4); o.disc(7.5, 7, 4.6, '#ffe9cf', 3.4); o.rect(4, 5, 3, 1, '#2b1d22'); o.rect(9, 5, 3, 1, '#2b1d22'); eyes(o, 5, 10, 6); o.rect(7, 9, 2, 1, '#c2545a'); o.rect(4, 12, 2, 1, '#ffd23f'); o.rect(7, 12, 2, 2, '#ffd23f'); o.rect(10, 12, 2, 1, '#ffd23f'); });
icon('kitsune', 'かげえ', o => { o.rect(2, 1, 3, 5, '#8f83c4'); o.rect(10, 1, 3, 5, '#8f83c4'); o.rect(3, 2, 1, 3, '#cdb6f5'); o.rect(11, 2, 1, 3, '#cdb6f5'); o.disc(7.5, 8, 5.4, '#8f83c4', 4); o.disc(7.5, 10, 2.8, '#e2d9fb', 2); eyes(o, 5, 10, 6, '#ffe27a'); o.rect(7, 9, 2, 1, '#2b1d22'); o.rect(5, 12, 6, 3, '#7568ab'); o.disc(13, 12, 2, '#cdb6f5'); });
icon('trump', 'トランプ兵', o => { o.rect(3, 1, 10, 12, '#fffaf0'); o.rect(3, 1, 10, 1, '#d9d2c4'); o.dot(4, 3, '#e8554e'); o.dot(11, 11, '#e8554e'); eyes(o, 6, 9, 4); o.rect(7, 7, 2, 1, '#c2545a'); o.rect(6, 9, 2, 1, '#e8554e'); o.rect(9, 9, 1, 1, '#e8554e'); o.rect(6, 10, 4, 1, '#e8554e'); o.rect(7, 11, 2, 1, '#e8554e'); o.line(14, 1, 14, 13, '#c9954f'); o.rect(13, 0, 3, 2, '#b8c6de'); o.rect(4, 13, 2, 2, '#59607c'); o.rect(10, 13, 2, 2, '#59607c'); });
icon('chande', 'シャンデリア', o => { o.rect(7, 0, 2, 3, '#e2a11e'); o.disc(7.5, 8, 4.8, '#ffe27a', 4); o.disc(7.5, 7.5, 3.4, '#fff7c9', 2.8); o.rect(1, 6, 2, 3, '#fffaf0'); o.rect(13, 6, 2, 3, '#fffaf0'); o.rect(1, 3, 2, 3, '#ffb347'); o.rect(13, 3, 2, 3, '#ffb347'); o.rect(1, 9, 14, 1, '#e2a11e'); eyes(o, 5, 9, 6); o.rect(6, 9, 4, 1, '#c2453a'); for (const x of [3, 7, 11]) { o.rect(x, 12, 1, 2, '#9cd8f0'); o.dot(x, 14, '#ffffff'); } });
icon('i_bachi', 'バチ', o => { o.line(3, 13, 11, 4, '#e6bd82', 1); o.disc(12, 3.5, 2, '#fffaf0'); o.line(12, 13, 5, 5, '#c98a4a', 1); o.disc(4, 3.5, 2, '#ff9f8a'); });
icon('i_randsel', 'ランドセル', o => { o.rect(3, 3, 10, 11, '#e8554e'); o.rect(3, 3, 10, 6, '#ff7a70'); o.rect(5, 1, 6, 2, '#b8453f'); o.rect(6, 9, 4, 2, '#ffd23f'); o.rect(3, 12, 10, 1, '#b8453f'); o.dot(4, 4, '#ffd0c8'); o.rect(1, 5, 2, 7, '#b8453f'); o.rect(13, 5, 2, 7, '#b8453f'); });
icon('i_nabe', 'なべりょうり', o => { o.rect(5, 0, 1, 2, '#e9f4ff'); o.rect(9, 0, 1, 2, '#e9f4ff'); o.disc(7.5, 9, 6.2, '#b06a45', 4.6); o.rect(1, 5, 13, 3, '#f7e3b8'); o.rect(2, 5, 3, 2, '#a5da80'); o.rect(6, 4, 3, 3, '#ffffff'); o.rect(10, 5, 3, 2, '#ff9f5a'); o.rect(0, 8, 2, 2, '#7a4a2a'); o.rect(14, 8, 2, 2, '#7a4a2a'); });
icon('i_hanabi', '花火', o => { o.disc(6, 10, 4.4, '#ff8fa8'); o.disc(6, 10, 2.8, '#ffe27a'); o.disc(6, 10, 1.2, '#ff8fa8'); o.line(9, 7, 11, 5, '#c98a4a'); o.disc(12.5, 3.5, 1.5, '#ffe27a'); o.dot(10, 2, '#ffb347'); o.dot(14, 6, '#ffb347'); o.dot(12, 3, '#ffffff'); });
icon('i_cband', 'ハチマキ', o => { o.rect(2, 5, 11, 3, '#fffaf0'); o.rect(2, 8, 11, 1, '#d9d2c4'); o.disc(7.5, 6.5, 1.6, '#e8554e'); o.line(12, 7, 15, 12, '#fffaf0', 1); o.line(12, 6, 15, 3, '#fffaf0'); });
icon('ev_hide', 'かくれんぼ', o => { o.disc(7.5, 5.5, 4.6, '#8a5a3c'); o.disc(7.5, 6.5, 3.8, '#ffe0c2', 3.4); eyes(o, 5, 9, 6); o.rect(7, 9, 2, 1, '#c2545a'); o.rect(1, 10, 14, 5, '#d9a86a'); o.rect(1, 10, 14, 1, '#f0cf92'); o.rect(7, 11, 2, 4, '#c08a4a'); o.rect(3, 9, 2, 2, '#ffe0c2'); o.rect(11, 9, 2, 2, '#ffe0c2'); });
icon('ev_shelf', '本だな', o => { o.rect(1, 0, 14, 16, '#a4704a'); o.rect(2, 1, 12, 4, '#5a3c28'); o.rect(2, 6, 12, 4, '#5a3c28'); o.rect(2, 11, 12, 4, '#5a3c28'); const c = ['#ff9f8a', '#9cc4f0', '#ffe27a', '#a5da80', '#cdb6f5', '#ffb3c9']; for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) if ((i + j) % 5 !== 4) o.rect(2 + i * 2, 1 + j * 5 + (i + j) % 2, 2 - (i % 3 === 2 ? 1 : 0), 4 - (i + j) % 2, c[(i + j * 2) % 6]); o.dot(8, 8, '#ffffff'); });
icon('h_chabu', '家ちゃぶ台', o => { o.disc(7.5, 6, 7, '#d9a86a', 3); o.disc(7.5, 5.5, 5.6, '#f0cf92', 2); o.rect(3, 8, 2, 5, '#a4704a'); o.rect(11, 8, 2, 5, '#a4704a'); o.rect(6, 3, 3, 2, '#9cc4f0'); o.rect(6, 3, 3, 1, '#ffffff'); });
// ---- 第10弾 ----
icon('ball', 'ボール', o => { o.disc(7.5, 8.5, 6.2, '#ff7a70'); o.disc(5.5, 6, 2.4, '#ffd0c8'); o.line(2, 10, 13, 10, '#fffaf0', 1); o.rect(7, 12, 2, 3, '#fffaf0'); eyes(o, 5, 10, 6); o.rect(7, 8, 2, 1, '#8a2f2a'); });
icon('gama', 'がまぐち', o => { o.disc(7.5, 9.5, 6.4, '#7cbf62', 5); o.disc(7.5, 11, 4.4, '#b9e59a', 3); o.rect(1, 6, 14, 2, '#ffd23f'); o.rect(1, 6, 14, 1, '#fff3b0'); o.disc(5.5, 4, 1.6, '#e2a11e'); o.disc(9.5, 4, 1.6, '#e2a11e'); eyes(o, 4, 11, 9); o.rect(6, 12, 4, 1, '#3f7a3a'); });
icon('nendo', 'ねんど', o => { o.disc(7.5, 10, 6.2, '#d99a6a', 4.8); o.disc(7.5, 5.5, 4, '#e8b48a', 3.6); o.disc(5, 9, 2.2, '#e8b48a', 1.6); o.dot(4, 12, '#b87a4c'); o.dot(10, 13, '#b87a4c'); o.rect(1, 8, 2, 3, '#d99a6a'); o.rect(13, 8, 2, 3, '#d99a6a'); eyes(o, 6, 9, 5); o.rect(7, 7, 2, 1, '#8a4f2c'); });
icon('fan', 'せんぷうき', o => { o.disc(7.5, 6, 5.8, '#b9c6d8'); o.disc(7.5, 6, 4.8, '#eaf4fb'); o.disc(7.5, 3.4, 1.7, '#7cc4e4', 2); o.disc(5, 7.6, 2, '#7cc4e4', 1.6); o.disc(10.2, 7.6, 2, '#7cc4e4', 1.6); eyes(o, 6, 9, 5); o.rect(7, 12, 2, 2, '#8d97ab'); o.rect(4, 14, 8, 2, '#6b758c'); o.dot(10, 14, '#ff8fa8'); });
icon('rocket', 'ロケット', o => { o.rect(6, 1, 4, 2, '#e8554e'); o.rect(5, 3, 6, 9, '#f4f6fb'); o.rect(5, 3, 1, 9, '#c4cede'); o.disc(7.5, 6, 2.2, '#9cc4f0'); eyes(o, 6, 9, 5); o.rect(3, 9, 2, 4, '#e8554e'); o.rect(11, 9, 2, 4, '#e8554e'); o.rect(7, 9, 2, 1, '#c2545a'); o.rect(6, 12, 4, 1, '#8d97ab'); o.rect(6, 13, 4, 1, '#ffb347'); o.rect(7, 14, 2, 1, '#ffe27a'); });
icon('hdrag', 'ひなドラ', o => { o.disc(7.5, 5.5, 4.4, '#ff8f78', 4); o.disc(7.5, 11.5, 3.8, '#ff8f78', 3); o.disc(7.5, 12, 2.2, '#ffe9c0', 2); o.rect(4, 0, 2, 2, '#ffe27a'); o.rect(10, 0, 2, 2, '#ffe27a'); o.rect(1, 8, 3, 3, '#ffb27a'); o.rect(12, 8, 3, 3, '#ffb27a'); eyes(o, 5, 10, 4); o.rect(6, 7, 4, 1, '#c2453a'); o.rect(5, 14, 2, 1, '#e2674e'); o.rect(9, 14, 2, 1, '#e2674e'); });
icon('hdrop', 'ひなしずく', o => { o.rect(7, 0, 2, 2, '#8fd0f5'); o.rect(6, 2, 4, 2, '#8fd0f5'); o.disc(7.5, 9, 5.8, '#8fd0f5', 5.2); o.disc(5, 7, 1.6, '#e2f5ff'); o.disc(7.5, 11.5, 3, '#c4e9fc', 2); eyes(o, 5, 10, 8); o.rect(7, 10, 2, 1, '#c2545a'); o.dot(4, 10, '#ffb3c9'); o.dot(11, 10, '#ffb3c9'); });
icon('hstar', 'ひなぼし', o => { o.rect(7, 0, 2, 3, '#ffe27a'); o.rect(6, 2, 4, 3, '#ffe27a'); o.rect(1, 5, 14, 3, '#ffe27a'); o.disc(7.5, 8, 4.8, '#ffe27a', 3.6); o.rect(3, 10, 4, 4, '#ffe27a'); o.rect(9, 10, 4, 4, '#ffe27a'); o.rect(7, 1, 1, 3, '#fffbe0'); eyes(o, 5, 10, 6); o.rect(7, 9, 2, 1, '#c2545a'); o.dot(4, 8, '#ffb27a'); o.dot(11, 8, '#ffb27a'); });
icon('i_kozuchi', 'こづち', o => { o.line(3, 14, 9, 8, '#c98a4a', 1); o.rect(5, 2, 8, 6, '#ffd23f'); o.rect(5, 2, 8, 1, '#fff3b0'); o.rect(4, 3, 1, 4, '#e2a11e'); o.rect(13, 3, 1, 4, '#e2a11e'); o.rect(8, 4, 2, 2, '#e8554e'); o.dot(2, 4, '#ffe27a'); o.dot(14, 11, '#ffe27a'); });
icon('i_tsui', 'ついたて', o => { o.rect(1, 2, 14, 11, '#8a5530'); o.rect(2, 3, 5, 9, '#fff6e0'); o.rect(9, 3, 5, 9, '#fff6e0'); o.disc(4, 7, 1.6, '#ff9fb4'); o.disc(11, 6, 1.6, '#7dbb6c'); o.rect(11, 8, 1, 3, '#7dbb6c'); o.rect(2, 13, 3, 2, '#6b3f22'); o.rect(11, 13, 3, 2, '#6b3f22'); });
icon('i_curry', 'カレー', o => { o.disc(7.5, 10, 7, '#e9eef5', 4); o.disc(7.5, 9.5, 5.8, '#c9812f', 2.8); o.disc(4.6, 8.4, 3, '#ffffff', 2.2); o.rect(9, 8, 2, 2, '#ff8a4a'); o.rect(7, 11, 2, 1, '#f0cf92'); o.rect(11, 10, 1, 1, '#7dbb6c'); o.rect(6, 1, 1, 3, '#ffd0c8'); o.rect(10, 0, 1, 3, '#ffd0c8'); });
icon('i_bubble', 'しゃぼん玉', o => { o.disc(6, 9, 5, '#a9d8f5'); o.disc(6, 9, 3.8, '#e2f5ff'); o.rect(3, 6, 2, 2, '#ffffff'); o.dot(8, 11, '#ffb3d9'); o.disc(12, 4, 2.6, '#a9d8f5'); o.disc(12, 4, 1.5, '#fbe8ff'); o.dot(13, 12, '#a9d8f5'); });
icon('i_cbro', 'ブローチ', o => { o.disc(7.5, 7.5, 5.6, '#ffd23f'); o.disc(7.5, 7.5, 4.2, '#ff9fb4'); o.rect(5, 6, 2, 2, '#ffffff'); o.rect(9, 6, 2, 2, '#ffffff'); o.rect(5, 8, 6, 1, '#ffffff'); o.rect(6, 9, 4, 1, '#ffffff'); o.rect(7, 10, 2, 1, '#ffffff'); o.rect(7, 13, 2, 2, '#e2a11e'); });
icon('ev_nest', 'たまごの巣', o => { o.disc(4, 7, 2.6, '#ff9f8a', 3.6); o.disc(7.5, 5.5, 2.8, '#9cd0f5', 4); o.disc(11.2, 7, 2.6, '#ffe27a', 3.6); o.dot(3, 5, '#ffffff'); o.dot(7, 3, '#ffffff'); o.dot(10, 5, '#ffffff'); o.disc(7.5, 12, 7.2, '#d9a860', 3.2); o.line(1, 11, 6, 13, '#f0cf92'); o.line(5, 11, 11, 13, '#b98545'); o.line(9, 11, 14, 12, '#f0cf92'); });
icon('ev_sugo', 'すごろく', o => { o.rect(0, 2, 16, 12, '#a4704a'); o.rect(1, 3, 14, 10, '#fff3d6'); const c = ['#ff9f8a', '#ffe27a', '#a5da80', '#9cc4f0']; for (let i = 0; i < 4; i++) { o.rect(2 + i * 3, 4, 2, 2, c[i]); o.rect(2 + i * 3, 10, 2, 2, c[3 - i]); } o.rect(11, 7, 2, 2, '#ff9f8a'); o.rect(4, 6, 5, 4, '#ffffff'); o.dot(5, 7, '#e8554e'); o.dot(7, 8, '#2b1d22'); });
icon('egg_r', 'たまご赤', o => { o.disc(7.5, 8.5, 5.4, '#ff9f8a', 6.8); o.disc(5.6, 5.5, 1.4, '#ffe0d8', 2); o.rect(8, 9, 3, 2, '#ffd0c4'); o.rect(4, 11, 2, 2, '#ffd0c4'); });
icon('egg_b', 'たまご青', o => { o.disc(7.5, 8.5, 5.4, '#9cd0f5', 6.8); o.disc(5.6, 5.5, 1.4, '#eefaff', 2); o.rect(8, 9, 3, 2, '#d3edfc'); o.rect(4, 11, 2, 2, '#d3edfc'); });
icon('egg_y', 'たまご黄', o => { o.disc(7.5, 8.5, 5.4, '#ffe27a', 6.8); o.disc(5.6, 5.5, 1.4, '#fffbe0', 2); o.rect(8, 9, 3, 2, '#fff3b8'); o.rect(4, 11, 2, 2, '#fff3b8'); });
icon('h_scope', '家ぼうえんきょう', o => { o.line(3, 8, 12, 2, '#4a7fd6', 1); o.line(4, 9, 13, 3, '#7ba6e8', 1); o.rect(12, 1, 3, 4, '#ffd23f'); o.rect(1, 8, 3, 3, '#345ea8'); o.line(8, 8, 4, 15, '#a4704a'); o.line(8, 8, 8, 15, '#a4704a'); o.line(8, 8, 12, 15, '#a4704a'); });
icon('h_slide', '家すべり台', o => { o.rect(2, 3, 1, 12, '#8d97ab'); o.rect(5, 3, 1, 12, '#8d97ab'); for (let y = 5; y < 15; y += 3) o.rect(2, y, 4, 1, '#b9c6d8'); o.rect(1, 1, 6, 2, '#ffd23f'); o.line(6, 4, 14, 13, '#ff8fa8', 1); o.line(6, 3, 14, 12, '#ffd0dc'); o.rect(13, 13, 3, 2, '#ff8fa8'); });
icon('h_eggch', '家たまごいす', o => { o.disc(7.5, 7, 6, '#fffaf0', 6.6); o.disc(7.5, 8, 4.2, '#ffb3c4', 4.6); o.disc(7.5, 10.5, 3.6, '#ff8fa8', 1.8); o.rect(6, 13, 4, 1, '#8d97ab'); o.rect(4, 14, 8, 1, '#6b758c'); });
// きらきらモンスター: 色ちがいの やわらかい色にした絵。もとの絵の名前から作り、作ったものは使い回す
S.shine = e => {
  const key = Object.hasOwn(S.BY_EMOJI, e) && S.BY_EMOJI[e], name = e + '・きらきら'; if (!key) return e; if (S.BY_EMOJI[name]) return name;
  const sp = S.SPRITES[key], pal = {}, base = Object.values(BASE);
  for (const [k, c] of Object.entries(sp.pal)) { const [r, g, b] = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), lo = Math.min(r, g, b), hi = Math.max(r, g, b); const soft = (hi - lo < 24 ? [hi, hi * .9, hi * .6] : [b, r, g]).map(v => Math.round(v * .68 + 255 * .32)); pal[k] = base.includes(c.toLowerCase()) || hi < 70 ? c : '#' + soft.map(v => v.toString(16).padStart(2, '0')).join(''); }
  S.SPRITES[key + '*s'] = { pal, px: sp.px }; S.BY_EMOJI[name] = key + '*s'; return name;
};
if (typeof module !== 'undefined') module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
