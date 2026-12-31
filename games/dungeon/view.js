// 我が家ダンジョン: 画面を描く(ルールは engine.js、ここは見るだけで状態を変えない)
(function () {
'use strict';
const { MON, ITEM, TRAP, QUEST, EVENT } = window.DungeonData, { W, H, D } = window.Dungeon;
const MOVE = 90, SHOT = 130, BUMP = 130, NUM = 750, DIE = 320, FX = 480, BLAST = 420, SHAKE = 260, STEP = 400, FLASH = 260;
const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
// 階の帯ごとの色: f=床(地・影・光) h=通路(地・影・光) c=壁の上面(地・点) a=壁の前面(地・影・光) rim=ふち
const THEME = [
  { f: ['#66543f', '#594936', '#72604a'], h: ['#4f4234', '#443829', '#5a4c3c'], c: ['#231d19', '#2e2620'], a: ['#80623f', '#5c4429', '#977650'], rim: '#b08c5e' }, // 床下: 土と板
  { f: ['#546a70', '#495d63', '#617980'], h: ['#415156', '#37464a', '#4c5e63'], c: ['#182226', '#212e33'], a: ['#7c969b', '#566e74', '#97b0b4'], rim: '#b4cccf' }, // 台所の裏: タイル
  { f: ['#6b5248', '#5a443c', '#785d51'], h: ['#523f39', '#46352f', '#5e4942'], c: ['#231a1d', '#2f2327'], a: ['#8a5f58', '#643f3d', '#a37570'], rim: '#c49288' }, // 屋根裏: 板ばり
  { f: ['#464a72', '#3a3d62', '#535882'], h: ['#353858', '#2b2d49', '#414569'], c: ['#131329', '#1d1d3a'], a: ['#5d58a0', '#403c78', '#7873ba'], rim: '#978fe0' }, // うら: 石だたみ
  { f: ['#7d7499', '#6f668b', '#8b82a8'], h: ['#665f83', '#595274', '#736b91'], c: ['#2c2a46', '#3a3759'], a: ['#a58fbe', '#8973a5', '#bfaad4'], rim: '#f0cfe0' }, // ゆめの我が家: ふわふわの雲
  { f: ['#a09a72', '#8d8862', '#aea880'], h: ['#8a7660', '#7a6753', '#98836b'], c: ['#33291f', '#40342a'], a: ['#c8b08c', '#a68e6c', '#dcc6a2'], rim: '#f0dcb8' }, // おもいでの我が家: たたみと しっくい
  { f: ['#93aabb', '#869dae', '#a3b9c9'], h: ['#7f94a6', '#738899', '#8da2b3'], c: ['#2b3742', '#384754'], a: ['#c3d3e0', '#a3b7c7', '#dce8f1'], rim: '#f4f9fc' }, // これからの我が家: せっけい図の青い紙
];
const DARK = '#0b0d10', FAKE = ['🌿', '📜', '🍙', '🪄', '🏹'];
const FEAT = { shop: '🐻', forge: '⚒️', spring: '⛲', chest: '🎁' };
const featIcon = f => f.k === 'npc' ? (QUEST[f.q] || QUEST[0]).e : EVENT[f.k] ? EVENT[f.k].e : FEAT[f.k] || '🎁', itemIcon = i => i.hid ? 'かくれんぼ' : i.memo ? 'かけら' : i.sea ? 'きせつ' : i.medal ? '🏅' : i.gold ? '🪙' : i.grave ? '🪦' : ITEM[i.id].e;
const BIG = new Set(Object.values(MON).filter(m => m.boss).map(m => m.e));
// 小さな印のドット絵
const INK = { k: '#1a1420', w: '#fffaf0', r: '#e0402e', b: '#3f86e0', c: '#a9d4ff', o: '#ff9a3c', y: '#ffe08a', g: '#c9c2cc', p: '#7c5aa8', P: '#b48ae0' };
const MARK = {
  ask: ['.kkkkk.', 'kwwrwwk', 'kwwrwwk', 'kwwrwwk', 'kwwwwwk', 'kwwrwwk', '.kkwkk.', '...k...'],
  done: ['.kkkkk.', 'kwrrrwk', 'kwwwrwk', 'kwwrwwk', 'kwwwwwk', 'kwwrwwk', '.kkwkk.', '...k...'],
  guard: ['kkkkk', 'kcbbk', 'kcbbk', 'kbbbk', '.kbk.', '..k..'],
  cheer: ['..k..', '.kok.', 'koyok', 'kkokk', '.kok.', '.kkk.'],
  card0: ['...k...', '..kbk..', '.kbbbk.', 'kbbbbbk', 'kbbkbbk', '.kkbkk.', '..kkk..'], // トランプの マーク
  card1: ['.kk.kk.', 'krrkrrk', 'krrrrrk', 'krrrrrk', '.krrrk.', '..krk..', '...k...'],
  card2: ['...k...', '..kok..', '.kooko.', 'koooook', '.kooko.', '..kok..', '...k...'],
  card3: ['..kkk..', '..kpk..', 'kkkpkkk', 'kpppppk', 'kkkpkkk', '..kpk..', '..kkk..'],
  key: ['.kkk...', 'kyyykkk', 'kykyyyk', 'kyyykyk', '.kkk.k.'], // カギを持つ敵
  fast: ['kk.kk..', 'kckkck.', 'kcckcck', 'kckkck.', 'kk.kk..'], // はやおくり
  note: ['..kkkkk', '..kyyyk', '..kykyk', '.kkykyk', 'kyykyyk', 'kyykyyk', '.kk.kk.'], // つぎは4拍め
  // ワナ(8×8)
  pit: ['..gggg..', '.gkkkkg.', 'gkkkkkkg', 'gkkkkkkg', 'gkkkkkkg', 'gkkkkkkg', '.gkkkkg.', '..gggg..'],
  mine: ['...y....', '.y.oo.y.', '..orro..', 'oorwwro.', '.orwwroo', '..orro..', '.y.oo.y.', '....y...'],
  gas: ['........', '..pp....', '.pPPp.p.', 'pPPPPpPp', 'pPPPPPPp', '.pPPppp.', '..pp....', '........'],
  dart: ['...w....', '...w..w.', '.w.g..g.', '.g.g.gg.', '.g.gg.g.', 'gg.gg.gg', 'gggggggg', '........'],
  warp: ['..cccc..', '.c....c.', 'c..bb..c', 'c.b..b.c', 'c.b.bb.c', '..b.....', '...bbbb.', '........'],
  hungry: ['.g.g..g.', '.g.g.gg.', '.ggg.gg.', '..g..gg.', '..g...g.', '..g...g.', '..g...g.', '........'],
  call: ['...oo...', '..yyyy..', '..yooy..', '.yyoooy.', '.yyoooy.', '.yyoooy.', 'yyyyyyyy', '...oo...'],
};
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const out = t => 1 - (1 - t) * (1 - t);
const noise = (x, y) => { const n = Math.imul(x * 73856093 ^ y * 19349663, 1540483477); return ((n ^ n >>> 15) >>> 0) / 4294967296; };

// ---- 16×16 のドット絵の床と壁 ----
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function floorArt(q, z, p, v, hall) { // v: 0〜3=模様ちがい 4,5=小物つき
  const [a, d, l] = hall ? p.h : p.f, r = (x, y, w, h, c) => { q.fillStyle = c; q.fillRect(x, y, w, h); }, n = i => noise(i * 7 + v * 31, z * 13 + (hall ? 5 : 2));
  r(0, 0, 16, 16, a);
  if (z === 1 && !hall) { r(0, 15, 16, 1, d); r(15, 0, 1, 16, d); r(0, 0, 15, 1, l); r(0, 0, 1, 15, l); if (v === 1) { r(10, 4, 2, 1, d); r(9, 5, 1, 2, d); } if (v === 2) r(3, 11, 3, 1, l); }
  else if (z === 2 && !hall) {
    r(0, 7, 16, 1, d); r(0, 15, 16, 1, d); r(0, 0, 16, 1, l); r(0, 8, 16, 1, l);
    const s = [4, 11, 7, 13, 5, 10][v]; r(s, 0, 1, 7, d); r((s + 8) % 16, 8, 1, 7, d); r(s + 1, 2, 1, 1, d); r((s + 9) % 16, 12, 1, 1, d); r((s + 3) % 12, 4, 3, 1, d); r((s + 11) % 12, 11, 4, 1, d);
  } else if (z === 3 && !hall) {
    const m = [6, 9, 5, 10, 7, 8][v]; r(0, 7, 16, 1, d); r(0, 15, 16, 1, d); r(m, 0, 1, 7, d); r((m + 7) % 16, 8, 1, 7, d); r(m + 1, 0, 4, 1, l); r(0, 8, 4, 1, l); r((m + 2) % 14, 11, 2, 1, l);
  } else if (z === 5 && !hall) { for (let i = 1; i < 16; i += 2) r(0, i, 16, 1, i % 4 === 1 ? d : l); if (v % 2) { r(0, 0, 1, 16, '#6f7f5a'); r(1, 0, 1, 16, '#8b9a70'); } else if (v === 2) r(0, 0, 16, 1, '#6f7f5a'); // たたみ
  } else if (z === 6 && !hall) { r(0, 0, 16, 1, l); r(0, 0, 1, 16, l); r(8, 0, 1, 16, d); r(0, 8, 16, 1, d); if (v === 1) { r(3, 3, 4, 1, '#c9dbe8'); r(3, 3, 1, 3, '#c9dbe8'); } if (v === 2) for (let i = 0; i < 5; i++) r(10 + i, 14 - i, 1, 1, '#c9dbe8'); // せっけい図の方眼
  } else for (let i = 0; i < 9; i++) { const x = Math.floor(n(i) * 15), y = Math.floor(n(i + 20) * 15), t = i % 3; r(x, y, t ? 1 : 2, 1, t === 1 ? l : d); }
  if (v < 4 || hall) return;
  if (z === 0) { if (v === 4) { r(10, 10, 3, 2, l); r(10, 12, 4, 1, d); r(5, 4, 2, 1, l); r(5, 5, 2, 1, d); } else { r(4, 9, 1, 3, '#8d9a5a'); r(6, 8, 1, 4, '#7a874b'); r(8, 10, 1, 2, '#8d9a5a'); r(3, 12, 7, 1, d); } } // 小石・草
  else if (z === 1) { if (v === 4) { r(4, 4, 8, 8, d); for (let i = 0; i < 3; i++) r(5, 5 + i * 2, 6, 1, p.c[0]); } else { r(4, 10, 2, 1, '#a59a78'); r(8, 6, 1, 1, '#a59a78'); r(10, 11, 1, 1, '#a59a78'); } } // 排水口・パンくず
  else if (z === 2) { if (v === 4) { r(0, 0, 6, 1, '#8f7d76'); r(0, 0, 1, 6, '#8f7d76'); r(1, 3, 2, 1, '#8f7d76'); r(3, 1, 1, 2, '#8f7d76'); r(2, 2, 1, 1, '#8f7d76'); } else { r(9, 9, 3, 3, '#8d7a4e'); r(10, 10, 1, 1, d); } } // くもの巣・ボタン
  else if (z === 5) { if (v === 4) { r(6, 7, 4, 4, '#ffb0a0'); r(6, 7, 4, 1, '#fff0b8'); r(7, 11, 2, 1, d); } else { r(5, 9, 3, 3, '#9cc4f0'); r(8, 8, 3, 3, '#ffd77a'); r(6, 6, 3, 2, '#a5da80'); } } // おはじき・積み木
  else if (z === 6) { if (v === 4) { for (let i = 0; i < 6; i++) r(4 + i, 11 - i, 2, 2, i < 1 ? '#5a6b7a' : i > 4 ? '#ffb3c4' : '#ffd77a'); } else { r(5, 6, 6, 5, '#f4f9fc'); r(6, 5, 4, 1, '#f4f9fc'); r(7, 8, 2, 3, '#9cc4f0'); } } // えんぴつ・家の下書き
  else if (v === 4) { r(5, 10, 1, 3, '#7f86d8'); r(6, 9, 1, 4, '#9aa2ee'); r(8, 11, 1, 2, '#7f86d8'); } else { r(11, 4, 1, 3, '#6a70b8'); r(10, 5, 3, 1, '#6a70b8'); } // 結晶・星のきず
}
function wallArt(q, z, p, v, face) { // face=前面が見える壁(上6段が上面)
  const [a, d, l] = p.a, r = (x, y, w, h, c) => { q.fillStyle = c; q.fillRect(x, y, w, h); };
  r(0, 0, 16, 16, p.c[0]); for (let i = 0; i < 4; i++) r(Math.floor(noise(i + v * 9, z + 40) * 15), Math.floor(noise(i + 30, z + v * 5) * (face ? 4 : 15)), i & 1 ? 2 : 1, 1, p.c[1]);
  if (!face) return;
  r(0, 5, 16, 1, p.rim); r(0, 6, 16, 10, a);
  if (z === 0) for (let i = 0; i < 4; i++) { r(i * 4 + 3, 6, 1, 10, d); r(i * 4, 6, 1, 10, l); r(i * 4 + 1, 8 + (i * 3 + v * 2) % 6, 1, 2, d); }
  else if (z === 2) { for (const y of [6, 11]) { r(0, y, 16, 1, l); r(0, y + 4, 16, 1, d); } r((v * 5 + 3) % 12, 8, 4, 1, d); r((v * 7 + 6) % 11, 13, 4, 1, d); }
  else { r(0, 10, 16, 1, d); r(0, 15, 16, 1, d); r(7, 6, 1, 4, d); r(z === 3 ? 12 : 3, 11, 1, 4, d); r(z === 3 ? 4 : 11, 11, 1, 4, d); r(8, 6, 7, 1, l); r(0, 6, 7, 1, l); r(z === 3 ? 5 : 4, 11, 6, 1, l); }
  if (v === 4) { // 壁のかざり
    if (z === 0) { r(5, 9, 6, 7, p.c[0]); r(6, 8, 4, 1, p.c[0]); r(6, 12, 1, 1, '#ffd34d'); r(9, 12, 1, 1, '#ffd34d'); }  // ねずみの穴
    else if (z === 1) { r(2, 7, 12, 1, '#3f5257'); r(4, 8, 1, 4, '#c9d6d8'); r(3, 12, 3, 2, '#c9d6d8'); r(10, 8, 1, 3, '#b58a52'); r(9, 11, 3, 3, '#b58a52'); } // おたまと へら
    else if (z === 2) { r(5, 7, 6, 7, d); r(6, 7, 4, 7, '#8fb0d8'); r(5, 9, 6, 3, '#8fb0d8'); r(8, 7, 1, 7, d); r(5, 10, 6, 1, d); } // 丸窓
    else { r(7, 11, 2, 4, '#d8d2f0'); r(6, 15, 4, 1, d); r(7, 9, 2, 2, '#ffb84d'); r(7, 8, 1, 1, '#ffe9a0'); r(5, 9, 1, 2, l); r(10, 9, 1, 2, l); } // ろうそく
  }
  q.fillStyle = 'rgba(0,0,0,.16)'; q.fillRect(0, 13, 16, 3); q.fillRect(0, 15, 16, 1);
}
function stairArt(q) { // 下り階段: 奥ほど暗い
  const r = (x, y, w, h, c) => { q.fillStyle = c; q.fillRect(x, y, w, h); };
  r(1, 1, 14, 14, '#e8d6a4'); r(1, 14, 14, 1, '#9c8656'); r(14, 1, 1, 14, '#b9a26c'); r(2, 2, 12, 12, '#0e0c12');
  ['#d6c39a', '#a4926f', '#6f624c', '#3f382f'].forEach((c, i) => { r(2 + i, 2 + i * 3, 12 - i * 2, 2, c); r(2 + i, 4 + i * 3, 12 - i * 2, 1, 'rgba(0,0,0,.45)'); });
}
function trapArt(q) { const r = (x, y, w, h, c) => { q.fillStyle = c; q.fillRect(x, y, w, h); }; r(2, 2, 12, 12, '#c07a62'); r(3, 3, 11, 11, '#6b3b36'); r(3, 3, 10, 10, '#2a1c24'); for (const [x, y] of [[4, 4], [11, 4], [4, 11], [11, 11]]) r(x, y, 1, 1, '#c07a62'); }
function landArt(q, k, f, v) { // 3=水 4=ようがん 5=しげみ 6=お花 7=こおり 8=砂。床の上にかさねる。f=足ぶみのコマ v=模様ちがい
  const r = (x, y, w, h, c) => { q.fillStyle = c; q.fillRect(x, y, w, h); }, s = v * 3;
  if (k === 3) { r(0, 0, 16, 16, '#7cc4e4'); r(0, 0, 16, 1, '#93d2ec'); r((2 + s + f) % 12, 4, 4, 1, '#d4f1fb'); r((9 + s - f + 12) % 12, 10, 4, 1, '#d4f1fb'); r((6 + s + f) % 13, 13, 2, 1, '#5fb0d6'); r((11 + s) % 13, 7, 2, 1, '#5fb0d6'); }
  else if (k === 4) { r(0, 0, 16, 16, '#ffa25c'); r((1 + s) % 11, 3, 5, 2, '#ffd27a'); r((8 + s) % 11, 9, 4, 2, '#ffd27a'); r((3 + s) % 13, 12, 2, 1, '#f27a4a'); r((12 + s) % 14, 5, 2, 1, '#f27a4a'); r((5 + s + f * 3) % 14, 7 - f, 2, 2, '#fff0b8'); }
  else if (k === 8) { r(0, 0, 16, 16, '#ecd9a8'); r(0, 0, 16, 1, '#f8ebc6'); for (const [x, y] of [[2, 4], [9, 3], [5, 9], [12, 8], [3, 13], [10, 13]]) { r((x + s) % 13, y, 3, 1, '#d9c088'); r((x + s) % 13 + 1, y - 1, 2, 1, '#f8ebc6'); } if (v === 2) { r(7, 6, 3, 2, '#fff6e6'); r(8, 5, 1, 1, '#fff6e6'); } } // 砂(たまに貝がら)
  else if (k === 7) { r(0, 0, 16, 16, '#cfeaf7'); r(0, 0, 16, 1, '#f4fcff'); r(0, 15, 16, 1, '#a9d3e8'); for (let i = 0; i < 4; i++) r((3 + s + i) % 14, 6 - i, 2, 1, '#ffffff'); for (let i = 0; i < 3; i++) r((8 + s + i) % 14, 12 - i, 2, 1, '#ffffff'); if (f) r((12 + s) % 15, 4, 1, 1, '#ffffff'); }
  else if (k === 6) { for (const [x, y, c] of [[2, 4, '#ffb3d0'], [10, 3, '#fff0a8'], [6, 9, '#cdb6f5'], [12, 11, '#ffb3d0'], [2, 12, '#fff0a8']]) { const X = (x + v) % 13 + 1, Y = y - (f && x % 4 ? 1 : 0); r(X, Y + 2, 1, 2, '#7cbf62'); r(X - 1, Y, 3, 1, c); r(X, Y - 1, 1, 3, c); r(X, Y, 1, 1, '#ffffff'); } }
  else { for (const [x, y] of [[1, 5], [6, 3], [11, 5], [3, 10], [9, 9], [13, 11]]) { const X = (x + v) % 14, o = f && x % 2 ? 1 : 0; r(X, y, 1, 5, '#7cbf62'); r(X + 1 - o, y - 2, 1, 6, '#a5da80'); r(X + 2, y + 1, 1, 4, '#66a94f'); } if (v === 3) { r(8, 7, 2, 2, '#fff3b0'); } }
}
function dangerArt(q, on) { q.fillStyle = on ? 'rgba(240,60,40,.5)' : 'rgba(210,40,34,.32)'; q.fillRect(0, 0, 16, 16); q.fillStyle = on ? 'rgba(255,190,90,.75)' : 'rgba(255,120,80,.5)'; for (let y = 1; y < 15; y++) for (let x = 1; x < 15; x++) if (x === 1 || y === 1 || x === 14 || y === 14 ? (x + y) % 4 < 2 : (x + y) % 8 === 0) q.fillRect(x, y, 1, 1); }

class View {
  constructor(canvas) {
    this.cv = canvas; this.c = canvas.getContext('2d');
    this.g = null; this.sp = new Map(); this.fx = []; this.cache = new Map();
    this.raf = this.idle = 0; this.w = this.h = 0; this.ts = 32; this.camX = this.camY = 0; this.dots = new Map();
    this._avatar = '🧒'; this._map = false; this._aim = false;
    this.frame = this.frame.bind(this);
    this.resize();
    if (window.ResizeObserver) new ResizeObserver(() => this.resize()).observe(canvas);
    else addEventListener('resize', () => this.resize());
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.refresh(); });
  }
  get avatar() { return this._avatar; } set avatar(v) { this._avatar = v; this.refresh(); }
  get map() { return this._map; } set map(v) { this._map = !!v; this.refresh(); }
  get aim() { return this._aim; } set aim(v) { this._aim = !!v; this.refresh(); }
  get busy() {
    const t = performance.now();
    return this.fx.some(f => (f.k === 'shot' || f.k === 'bump') && t < f.t + f.d) || [...this.sp.values()].some(o => t < o.t + MOVE);
  }
  resize() {
    const r = this.cv.getBoundingClientRect(), dpr = Math.min(3, window.devicePixelRatio || 1);
    if (!r.width || !r.height) return;
    if (r.width === this.w && r.height === this.h && dpr === this.dpr) { this.refresh(); return; } // かくれていた画面が出てきた
    this.w = r.width; this.h = r.height; this.dpr = dpr;
    this.cv.width = Math.round(r.width * dpr); this.cv.height = Math.round(r.height * dpr);
    this.ts = Math.max(1, Math.round(Math.min(52, r.width / 11) * dpr / 16)) * 16 / dpr; // 1ドットが画面の整数画素になる大きさ
    this.cache.clear();
    if (this.g) this.draw(performance.now());
  }
  setGame(g) { this.g = g; this.snap(); this.refresh(); }
  snap() { // 動きなしで今の位置に合わせる
    this.sp.clear(); this.fx = [];
    if (this.g) { const s = this.g.s; this.floor = s.floor; this.camX = s.p.x; this.camY = s.p.y; this.sync(-1e9); }
  }
  refresh() { if (this.g && !this.raf) this.raf = requestAnimationFrame(this.frame); }
  tileAt(cx, cy) {
    if (!this.g) return null;
    const r = this.cv.getBoundingClientRect(), x = cx - r.left, y = cy - r.top;
    if (x < 0 || y < 0 || x >= r.width || y >= r.height) return null;
    const tx = Math.floor((x - this.w / 2) / this.ts + this.camX + .5), ty = Math.floor((y - this.h / 2) / this.ts + this.camY + .5);
    return tx >= 0 && ty >= 0 && tx < W && ty < H ? { x: tx, y: ty } : null;
  }
  push(list) {
    const now = performance.now(), s = this.g && this.g.s; let wait = 0; // 弾や体当たりの後に数字が出るよう、少しずつずらす
    const add = (k, d, o) => this.fx.push(Object.assign({}, o, { k, t: now + wait, d }));
    for (const e of list) {
      if (e.k === 'floor') { this.snap(); wait = 0; add('fade', 260); }
      else if (e.k === 'warp') { this.sp.delete(0); }
      else if (e.k === 'num') { const n = this.fx.filter(f => f.k === 'num' && f.x === e.x && f.y === e.y && f.t > now - 200).length; add('num', NUM, { ...e, up: n * .38, u: s ? this.struck(e, s) : undefined }); }
      else if (e.k === 'shot') { add('shot', SHOT, e); wait += SHOT; }
      else if (e.k === 'bump') { add('bump', BUMP, e); wait += 45; }
      else if (e.k === 'die') add('die', DIE, e);
      else if (e.k === 'fx') add('fx', FX, e);
      else if (e.k === 'blast') add('blast', BLAST, { l: e.l });
      else if (e.k === 'shake' && !(calm && calm.matches)) add('shake', SHAKE);
      wait = Math.min(wait, 500);
    }
    this.refresh();
  }
  struck(e, s) { // ダメージの数字なら、点滅させる相手(0=主人公)
    if (!/^\d/.test(String(e.v))) return undefined;
    if (e.x === s.p.x && e.y === s.p.y) return 0;
    for (const [u, o] of this.sp) if (u && o.x === e.x && o.y === e.y) return u; // まだ動かす前の位置で探す
    const m = s.mons.find(m => m.x === e.x && m.y === e.y); return m && m.u;
  }
  blink(u, now) { // 0=ふつう 1=白く光る 2=消える
    const f = this.fx.find(f => f.k === 'num' && f.u === u && now >= f.t && now < f.t + FLASH); if (!f) return 0;
    const n = Math.floor((now - f.t) / (FLASH / 4)); return calm && calm.matches ? (n ? 0 : 1) : n & 1 ? 0 : u === 0 && n ? 2 : 1;
  }
  sync(now) { // 目標の位置が変わったら、そこへ滑らせる
    const s = this.g.s, live = new Set();
    const go = (u, x, y) => {
      live.add(u); const o = this.sp.get(u);
      if (!o) { this.sp.set(u, { x0: x, y0: y, x, y, t: -1e9 }); return; }
      if (o.x === x && o.y === y) return;
      const p = this.pos(o, now), jump = Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) > 2.6;
      Object.assign(o, { x0: jump ? x : p.x, y0: jump ? y : p.y, x, y, t: jump ? -1e9 : now });
    };
    go(0, s.p.x, s.p.y); for (const m of s.mons) go(m.u, m.x, m.y);
    for (const u of this.sp.keys()) if (!live.has(u)) this.sp.delete(u);
  }
  pos(o, now) { const k = clamp((now - o.t) / MOVE, 0, 1); return { x: o.x0 + (o.x - o.x0) * k, y: o.y0 + (o.y - o.y0) * k }; }
  frame(raf) {
    this.raf = 0; clearTimeout(this.idle); this.idle = 0; if (!this.g || !this.cv.getClientRects().length) return; // 見えていない間は止める
    const now = performance.now();
    if (this.floor !== this.g.s.floor) this.snap();
    this.sync(now); this.fx = this.fx.filter(f => now < f.t + f.d);
    this.draw(now);
    if (document.hidden) return;
    if (this.fx.length || [...this.sp.values()].some(o => now < o.t + MOVE)) this.raf = requestAnimationFrame(this.frame);
    else if (!(calm && calm.matches) && !this._map) { const d = this.g.s.danger ? STEP / 2 : STEP; this.idle = setTimeout(() => { this.idle = 0; this.refresh(); }, d - now % d + 2); } // 足ぶみだけの時は間をあけて描く
  }
  // ---- 部品 ----
  dot(v) { return Math.round(v * this.dpr) / this.dpr; }
  art(key, w, h, paint) { let im = this.dots.get(key); if (!im) { im = canvas(w, h); paint(im.getContext('2d')); this.dots.set(key, im); } return im; }
  sprite(key, x, y, size, alpha, o) { // ドット絵。にじまないよう、1ドットを画面の整数画素にする。o.step=足ぶみで体を1ドット下げる o.white=白く光る
    let im = this.art(key, 16, 16, q => q.drawImage(DungeonSprites.canvasOf(key), 0, 0));
    if (o && o.white) { const src = im; im = this.art(key + '*', 16, 16, q => { q.drawImage(src, 0, 0); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#fff'; q.fillRect(0, 0, 16, 16); }); }
    const c = this.c, d = this.dpr, u = Math.max(1, Math.round(size * d / 16)) / d, w = u * 16, X = this.dot(x - w / 2), Y = this.dot(y - w / 2);
    if (alpha !== undefined) c.globalAlpha = alpha;
    if (o && o.step) { c.drawImage(im, 0, 0, 16, 14, X, Y + u, w, u * 14); c.drawImage(im, 0, 15, 16, 1, X, Y + u * 15, w, u); }
    else c.drawImage(im, X, Y, w, w);
    if (alpha !== undefined) c.globalAlpha = 1;
  }
  mark(name, x, y) { // 左上(x,y)に小さな印
    const m = MARK[name], u = this.ts / 16, im = this.art('m:' + name, m[0].length, m.length, q => m.forEach((r, j) => [...r].forEach((k, i) => { if (INK[k]) { q.fillStyle = INK[k]; q.fillRect(i, j, 1, 1); } })));
    this.c.drawImage(im, this.dot(x), this.dot(y), im.width * u, im.height * u);
  }
  oval(x, y, a, b, col, line, alpha) { // ドットのだ円(a,b はドット数)
    const u = this.ts / 16, w = a * 2, h = b * 2, im = this.art(`o:${a},${b},${col},${line ? 1 : 0}`, w, h, q => {
      const inn = (i, j) => ((i + .5 - a) / a) ** 2 + ((j + .5 - b) / b) ** 2 <= 1; q.fillStyle = col;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inn(i, j) && (!line || !inn(i - 1, j) || !inn(i + 1, j) || !inn(i, j - 1) || !inn(i, j + 1))) q.fillRect(i, j, 1, 1);
    });
    if (alpha !== undefined) this.c.globalAlpha = alpha; this.c.drawImage(im, this.dot(x - a * u), this.dot(y - b * u), w * u, h * u); if (alpha !== undefined) this.c.globalAlpha = 1;
  }
  emoji(e, x, y, size, alpha, o) { // 中心(x,y)に描く。同じ絵は使い回す
    const dot = typeof DungeonSprites !== 'undefined' && DungeonSprites.BY_EMOJI[e]; if (dot) return this.sprite(dot, x, y, size, alpha, o);
    if (o && o.step) y += this.ts / 16;
    const px = Math.max(4, Math.round(size)), key = e + px; let im = this.cache.get(key);
    if (!im) {
      if (this.cache.size > 300) this.cache.clear();
      im = document.createElement('canvas'); im.width = im.height = Math.ceil(px * 1.5 * this.dpr);
      const q = im.getContext('2d'); q.scale(this.dpr, this.dpr); q.textAlign = 'center'; q.textBaseline = 'alphabetic'; q.fillStyle = '#fff';
      q.font = `${px}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
      const m = q.measureText(e), a = m.actualBoundingBoxAscent, b = m.actualBoundingBoxDescent;
      q.fillText(e, px * .75, px * .75 + (a - b) / 2); this.cache.set(key, im);
    }
    const c = this.c, w = px * 1.5; if (alpha !== undefined) c.globalAlpha = alpha;
    c.drawImage(im, x - w / 2, y - w / 2, w, w); if (alpha !== undefined) c.globalAlpha = 1;
  }
  box(x, y, w, h, r) { const c = this.c; c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  disc(x, y, rx, ry, fill) { const c = this.c; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fillStyle = fill; c.fill(); }
  // ---- 全体 ----
  draw(now) {
    const c = this.c, g = this.g, s = g.s, T = this.ts, p = this.pos(this.sp.get(0) || { x0: s.p.x, y0: s.p.y, x: s.p.x, y: s.p.y, t: 0 }, now);
    this.camX = p.x; this.camY = p.y; if (this.g.s.still) { const r = this.g.s.rooms[0]; this.camX = r.x + (r.w - 1) / 2; this.camY = r.y + (r.h - 1) / 2; } // ちえの道場は、部屋ぜんぶを映す
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.imageSmoothingEnabled = false; c.fillStyle = DARK; c.fillRect(0, 0, this.w, this.h);
    let ox = this.w / 2 - (this.camX + .5) * T, oy = this.h / 2 - (this.camY + .5) * T;
    const sh = this.fx.find(f => f.k === 'shake' && now >= f.t);
    if (sh) { const k = 1 - (now - sh.t) / sh.d; ox += Math.sin(now / 13) * 5 * k; oy += Math.cos(now / 17) * 4 * k; }
    ox = this.dot(ox); oy = this.dot(oy); this.beat = calm && calm.matches ? 0 : Math.floor(now / STEP) & 1;
    const X = x => this.dot(ox + x * T), Y = y => this.dot(oy + y * T);
    const x0 = clamp(Math.floor(-ox / T), 0, W - 1), x1 = clamp(Math.ceil((this.w - ox) / T), 0, W - 1), y0 = clamp(Math.floor(-oy / T), 0, H - 1), y1 = clamp(Math.ceil((this.h - oy) / T), 0, H - 1);
    const z = s.floor > 40 && s.ext > 4 ? 6 : s.floor > 30 && s.ext > 3 ? 5 : clamp(Math.floor((s.floor - 1) / 5), 0, 4), lit = s.lit === s.floor;
    const open = (x, y) => x >= 0 && y >= 0 && x < W && y < H && s.map[y * W + x] > 0, seen = (x, y) => !!s.seen[y * W + x];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!seen(x, y)) continue;
      if (!open(x, y) && ![[0,1],[1,0],[0,-1],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]].some(([a, b]) => open(x + a, y + b))) continue; // 岩の奥は描かない
      this.tile(z, x, y, X(x), Y(y), T, open);
      if (!g.visible(x, y)) { c.fillStyle = 'rgba(8,10,16,.52)'; c.fillRect(X(x), Y(y), T, T); }
    }
    if (s.danger) {
      const b = calm && calm.matches ? 1 : Math.floor(now / (STEP / 2)) & 1, im = this.art('danger' + b, 16, 16, q => dangerArt(q, b));
      for (const i of s.danger) c.drawImage(im, X(i % W), Y(Math.floor(i / W)), T, T);
    }
    const mid = (x, y) => [ox + (x + .5) * T, oy + (y + .5) * T], on = o => o.x >= x0 - 1 && o.x <= x1 + 1 && o.y >= y0 - 1 && o.y <= y1 + 1;
    const dim = (x, y) => g.visible(x, y) ? 1 : .5;
    for (const t of s.traps) if (t.seen && seen(t.x, t.y) && on(t)) {
      const [x, y] = mid(t.x, t.y), a = dim(t.x, t.y); c.globalAlpha = a; c.drawImage(this.art('trap', 16, 16, trapArt), X(t.x), Y(t.y), T, T); c.globalAlpha = 1;
      c.globalAlpha = a; if (MARK[t.k]) this.mark(t.k, x - T / 4, y - T / 4); else this.emoji(TRAP[t.k].e, x, y, T * .5); c.globalAlpha = 1;
    }
    if (s.stairs && (seen(s.stairs.x, s.stairs.y)) && on(s.stairs)) { c.globalAlpha = dim(s.stairs.x, s.stairs.y); c.drawImage(this.art('stairs', 16, 16, stairArt), X(s.stairs.x), Y(s.stairs.y), T, T); c.globalAlpha = 1; }
    for (const f of s.feats) if (f.k === 'ishi' && !f.used && (seen(f.gx, f.gy) || lit)) { const [x, y] = mid(f.gx, f.gy); this.emoji('まほうじん', x, y, T, dim(f.gx, f.gy)); } // 石を のせる もよう
    for (const f of s.feats) if (seen(f.x, f.y) && on(f)) {
      const [x, y] = mid(f.x, f.y), npc = f.k === 'npc', a = dim(f.x, f.y) * (f.used ? .4 : 1);
      this.oval(x, y + T * .4, 6, 2, '#000', 0, .3 * a); this.emoji(featIcon(f), x, y - T * .06, T * (npc ? 1 : .9), a, npc && !f.used && { step: this.beat });
      if (npc && !f.used && (!f.st || f.st === 1 && f.got >= f.need)) this.mark(f.st ? 'done' : 'ask', x - T * 3.5 / 16, y - T * 15 / 16 - (this.beat ? T / 16 : 0));
    }
    for (const i of s.items) if ((i.hid ? g.visible(i.x, i.y) || lit : seen(i.x, i.y) || lit) && on(i)) {
      const [x, y] = mid(i.x, i.y), a = dim(i.x, i.y); this.oval(x, y + T * .32, i.grave ? 5 : 4, 1, '#000', 0, .3 * a);
      this.emoji(itemIcon(i), x, y, T * (i.grave ? .9 : .7), a);
    }
    const list = s.mons.filter(m => g.visible(m.x, m.y) && on(m)).sort((a, b) => a.y - b.y || (MON[a.id].boss ? 1 : 0));
    let drawn = false;
    for (const m of list) { if (!drawn && m.y > s.p.y) { this.hero(now, mid, T); drawn = true; } this.mon(m, now, mid, T); }
    if (!drawn) this.hero(now, mid, T);
    if (this._aim) this.arrows(p, mid, T);
    this.effects(now, mid, T, X, Y);
    if (this._map) this.bigMap(); else if (s.floor % 5 && !s.still) this.miniMap(); // ボス階と ちえの道場は一部屋だけなので小さい地図は出さない
    const f = this.fx.find(f => f.k === 'fade'); if (f) { c.fillStyle = `rgba(11,13,16,${1 - clamp((now - f.t) / f.d, 0, 1)})`; c.fillRect(0, 0, this.w, this.h); }
  }
  land(k, x, y, px, py, T) { const f = this.beat ^ (x + y & 1), v = Math.floor(noise(x, y) * 53) % 4; this.c.drawImage(this.art(`l${k}${f}${v}`, 16, 16, q => landArt(q, k, f, v)), px, py, T, T); }
  tile(z, x, y, px, py, T, open) {
    const c = this.c, n = noise(x, y), u = T / 16, p = THEME[z], sh = (a, b, w, h, o) => { c.fillStyle = `rgba(0,0,0,${o})`; c.fillRect(px + a * u, py + b * u, w * u, h * u); };
    if (open(x, y)) {
      const hall = this.g.s.map[y * W + x] === 2, v = !hall && n > .955 ? n > .978 ? 4 : 5 : Math.floor(n * 97) % 4;
      c.drawImage(this.art(`f${z}${hall ? 1 : 0}${v}`, 16, 16, q => floorArt(q, z, p, v, hall)), px, py, T, T);
      if (z === 1 && !hall && x + y & 1) sh(0, 0, 16, 16, .07); // 市松
      const k = this.g.s.map[y * W + x]; if (k > 2) this.land(k, x, y, px, py, T);
      if (!open(x, y - 1)) { sh(0, 0, 16, 2, .36); sh(0, 2, 16, 1, .22); for (let i = 0; i < 16; i += 2) sh(i, 3, 1, 1, .22); }
      if (!open(x - 1, y)) { sh(0, 0, 1, 16, .2); for (let i = 1; i < 16; i += 2) sh(1, i, 1, 1, .2); }
      return;
    }
    const face = open(x, y + 1), v = face && n > .9 && open(x, y + 2) ? 4 : Math.floor(n * 89) % 4;
    c.drawImage(this.art(`w${z}${face ? 1 : 0}${v}`, 16, 16, q => wallArt(q, z, p, v, face)), px, py, T, T);
    c.fillStyle = p.a[1]; // 床に面したふち
    if (open(x, y - 1)) c.fillRect(px, py, T, u); if (open(x - 1, y)) c.fillRect(px, py, u, T); if (open(x + 1, y)) c.fillRect(px + T - u, py, u, T);
  }
  bumped(u, o, now) { // 体当たりで少し前に出る
    const f = this.fx.find(f => f.k === 'bump' && f.u === u && now >= f.t && now < f.t + f.d), p = this.pos(o, now);
    if (f) { const k = Math.sin(Math.PI * (now - f.t) / f.d) * .38; p.x += clamp(f.x - o.x, -1, 1) * k; p.y += clamp(f.y - o.y, -1, 1) * k; }
    return p;
  }
  marks(o, x, y, T) { const l = []; if (o.sleep > 0) l.push('💤'); if (o.conf > 0) l.push('💫'); if (o.stop > 0 || o.root > 0) l.push('⛓️'); if (o.down > 0 || o.daze > 0) l.push('💫'); if (o.calm > 0) l.push('💕'); if (o.bait > 0) l.push('🍪'); if (o.te !== undefined && !o.ally) l.unshift(DungeonData.JANKEN[o.te]); l.forEach((e, i) => this.emoji(e, x + T * (.32 - i * .34), y - T * .36, T * .34)); }
  hero(now, mid, T) {
    const c = this.c, p = this.g.s.p, veil = p.veil > 0 ? .55 : undefined, o = this.sp.get(0), b = this.bumped(0, o, now), [x, y] = mid(b.x, b.y), u = T / 16, f = this.blink(0, now);
    this.oval(x, y + u * 6.5, 7, 3, '#000', 0, .34); this.oval(x, y + u * 6.5, 8, 3, p.poison > 0 ? '#c58bff' : '#ffecb4', 1);
    const [dx, dy] = D[p.face], tx = x + dx * u * (dy ? 9 : 11), ty = y + dy * u * (dx ? 9 : 11); // 向き
    c.fillStyle = '#ffecb4'; const px = (a, b) => c.fillRect(this.dot(tx + (a - .5) * u), this.dot(ty + (b - .5) * u), u, u);
    for (let i = 0; i < 3; i++) if (dx && dy) for (let j = 0; j < 3 - i; j++) px(-dx * i, -dy * j); else for (let j = -i; j <= i; j++) px(-dx * i + (dx ? 0 : j), -dy * i + (dy ? 0 : j));
    if (f < 2) this.emoji(this._avatar, x, y - (p.big > 0 ? u * 4 : u), T * (p.big > 0 ? 1.4 : 1), veil, { step: this.beat && !(p.sleep > 0), white: f === 1 });
    if (p.guard > 0) this.mark('guard', x + u * 4, y + u * 2); if (p.cheer > 0) this.mark('cheer', x - u * 9, y + u * 2); if (this.g.onBeat && this.g.onBeat()) this.mark('note', x + u * 4, y - u * 10); if (this.g.card && this.g.card() >= 0) this.mark('card' + this.g.card(), x + u * 4, y - u * 10);
    this.marks(p, x, y, T);
  }
  mon(m, now, mid, T) {
    const c = this.c, d = MON[m.id], b = this.bumped(m.u, this.sp.get(m.u) || { x0: m.x, y0: m.y, x: m.x, y: m.y, t: 0 }, now), [x, y] = mid(b.x, b.y);
    if (m.hide) { this.oval(x, y + T * .32, 4, 1, '#000', 0, .3); this.emoji(FAKE[m.u % FAKE.length], x, y, T * .7); return; }
    const u = T / 16, k = d.boss ? 1.75 : m.nest ? 1 - m.nest * .2 : m.puff > 0 ? 1 + m.puff * .09 : m.big ? 1.32 : m.mini ? .66 : 1, up = d.boss ? T * .4 : u, f = this.blink(m.u, now), still = m.sleep > 0 || m.stop > 0 || m.down > 0 || d.ab === 'statue' && !m.ally;
    this.oval(x, y + u * 6.5, d.boss ? 11 : 6, d.boss ? 3 : 2, '#000', 0, .34);
    if (m.ally) this.oval(x, y + u * 6.5, 8, 3, '#6fe08a', 1);
    const pic = d.ab === 'shut' && m.open ? 'かさひらき' : d.e; this.emoji(m.shine ? DungeonSprites.shine(pic) : pic, x, y - up, T * (m.down > 0 ? k * .75 : k), d.ab === 'wall' ? .8 : undefined, { step: !still && (this.beat ^ m.u & 1), white: f === 1 });
    if (m.hp < m.mhp) {
      const n = d.boss ? 24 : 12, hx = this.dot(x - n / 2 * u), hy = this.dot(y - (d.boss ? T * 1.36 : T * .66)), v = clamp(m.hp / m.mhp, 0, 1);
      c.fillStyle = '#14100f'; c.fillRect(hx - u, hy - u, (n + 2) * u, u * 3); c.fillStyle = m.ally ? '#6fe08a' : v > .5 ? '#f0c75a' : '#ef6a55'; c.fillRect(hx, hy, Math.max(1, Math.round(n * v)) * u, u);
    }
    if (m.shine) { const n = this.beat ^ m.u & 1; c.fillStyle = '#fffbe0'; for (const [a, b] of n ? [[-7, -6], [6, 1]] : [[6, -7], [-7, 2]]) { c.fillRect(this.dot(x + (a - 1) * u), this.dot(y + b * u), u * 3, u); c.fillRect(this.dot(x + a * u), this.dot(y + (b - 1) * u), u, u * 3); } }
    if (m.key && !m.ally) this.mark('key', x - u * 10, y - u * (this.beat ? 9 : 8)); if (m.turbo > 0 && !m.ally) this.mark('fast', x + u * 4, y + u * 3);
    if (m.tmp > 0 && m.tmp <= 8 && this.beat) this.emoji('✨', x + T * .3, y - T * .4, T * .4);
    if (m.eq) this.emoji(ITEM[m.eq].e, x - T * .34, y + T * .26, T * .42);
    this.marks(m, x, y, T);
  }
  arrows(p, mid, T) {
    const c = this.c, g = this.g;
    D.forEach(([dx, dy], d) => {
      const ok = g.canStep(p.x, p.y, d) || !!g.mon(p.x + dx, p.y + dy); const [x, y] = mid(p.x + dx * 1.05, p.y + dy * 1.05);
      c.save(); c.translate(x, y); c.globalAlpha = ok ? 1 : .25; this.disc(0, 0, T * .3, T * .3, 'rgba(255,210,122,.3)'); c.rotate(Math.atan2(dy, dx));
      c.beginPath(); c.moveTo(T * .2, 0); c.lineTo(-T * .14, -T * .13); c.lineTo(-T * .06, 0); c.lineTo(-T * .14, T * .13); c.closePath(); c.fillStyle = '#ffd27a'; c.fill(); c.restore();
    });
  }
  effects(now, mid, T, X, Y) {
    const c = this.c;
    for (const f of this.fx) {
      const k = (now - f.t) / f.d;
      if (k < 0) { if (f.k === 'die') { const [x, y] = mid(f.x, f.y); this.emoji(f.e, x, y - T / 16, T * (BIG.has(f.e) ? 1.75 : 1)); } continue; }
      if (k > 1) continue;
      if (f.k === 'shot') { const [x, y] = mid(f.x0 + (f.x1 - f.x0) * k, f.y0 + (f.y1 - f.y0) * k); this.emoji(f.e, x, y, T * .6); }
      else if (f.k === 'die') { const [x, y] = mid(f.x, f.y); this.emoji(f.e, x, y - T * .25 * k, T * (BIG.has(f.e) ? 1.75 : 1), 1 - k, { white: k < .25 }); }
      else if (f.k === 'fx') { const [x, y] = mid(f.x, f.y); this.emoji(f.e, x, y - (f.big ? 0 : T * .3 * out(k)), Math.round(T * (f.big ? 1.2 + 1.1 * out(k) : .8) / 4) * 4, 1 - k * k); }
      else if (f.k === 'blast') { c.fillStyle = `rgba(255,${Math.round(210 - 130 * k)},110,${.75 * (1 - k)})`; for (const i of f.l) { const e = T * .5 * k * .4; c.fillRect(X(i % W) + e, Y(Math.floor(i / W)) + e, T - e * 2, T - e * 2); } }
      else if (f.k === 'num') {
        const [x, y] = mid(f.x, f.y), txt = String(f.v), z = Math.round(T * (txt.length > 4 ? .36 : .5)); c.globalAlpha = k > .65 ? (1 - k) / .35 : 1;
        c.font = `800 ${z}px "Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = z * .24; c.strokeStyle = 'rgba(0,0,0,.8)';
        const yy = y - T * (.3 + .5 * out(Math.min(1, k * 1.8)) + f.up); c.strokeText(txt, x, yy); c.fillStyle = f.c || '#fff'; c.fillText(txt, x, yy); c.globalAlpha = 1;
      }
    }
  }
  // ---- 地図 ----
  plot(x0, y0, k) {
    const c = this.c, g = this.g, s = g.s, lit = s.lit === s.floor, dot = (x, y, col, r) => { c.beginPath(); c.arc(x0 + (x + .5) * k, y0 + (y + .5) * k, r, 0, 7); c.fillStyle = col; c.fill(); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = s.map[y * W + x]; if (v && s.seen[y * W + x]) { c.fillStyle = v === 2 ? 'rgba(150,175,190,.6)' : v === 3 ? 'rgba(124,196,228,.9)' : v === 4 ? 'rgba(255,162,92,.9)' : v === 5 ? 'rgba(150,205,120,.85)' : v === 7 ? 'rgba(226,246,255,.95)' : v === 8 ? 'rgba(240,222,170,.9)' : v === 6 ? 'rgba(245,185,212,.9)' : 'rgba(186,208,220,.8)'; c.fillRect(x0 + x * k, y0 + y * k, k + .3, k + .3); } }
    const r = Math.max(1.5, k * .42);
    for (const i of s.items) if (i.hid ? g.visible(i.x, i.y) || lit : s.seen[i.y * W + i.x] || lit) dot(i.x, i.y, i.hid ? '#4fe0cf' : '#ffd34d', r);
    for (const f of s.feats) if (s.seen[f.y * W + f.x] && !f.used) dot(f.x, f.y, f.k === 'chest' ? '#ff9f43' : f.k === 'npc' ? '#4fe0cf' : '#c79bff', r);
    if (s.stairs && s.seen[s.stairs.y * W + s.stairs.x]) { c.fillStyle = '#1f7bff'; const z = r * 2.5; c.fillRect(x0 + (s.stairs.x + .5) * k - z / 2, y0 + (s.stairs.y + .5) * k - z / 2, z, z); }
    for (const m of s.mons) if (g.visible(m.x, m.y)) dot(m.x, m.y, m.hide ? '#ffd34d' : m.ally ? '#35c95c' : '#f0442f', r);
    dot(s.p.x, s.p.y, '#10151a', r * 1.7); dot(s.p.x, s.p.y, '#fff', r * 1.2);
  }
  miniMap() {
    const k = clamp(this.w * .25 / W, 2.2, 3.6), w = W * k, h = H * k, x = this.w - w - 8, y = 8, c = this.c;
    this.box(x - 3, y - 3, w + 6, h + 6, 7); c.fillStyle = 'rgba(8,11,15,.55)'; c.fill(); c.globalAlpha = .85; this.plot(x, y, k); c.globalAlpha = 1;
  }
  bigMap() {
    const k = Math.min((this.w - 32) / W, (this.h - 70) / H, 16), w = W * k, h = H * k, x = (this.w - w) / 2, y = (this.h - h) / 2 + 8, c = this.c;
    c.fillStyle = 'rgba(8,11,15,.86)'; c.fillRect(0, 0, this.w, this.h); this.plot(x, y, k);
    const l = [['#fff', 'じぶん'], ['#1f7bff', 'かいだん'], ['#ffd34d', '道具'], ['#f0442f', 'てき'], ['#c79bff', '店・部屋'], ['#ff9f43', '宝箱'], ['#4fe0cf', '旅人']], sw = Math.min(76, (this.w - 16) / 5);
    c.font = '12px "Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
    l.forEach(([col, t], i) => { const lx = this.w / 2 + (i % 5 - 2.5) * sw + 6, ly = Math.max(14, y - 36) + Math.floor(i / 5) * 18; this.disc(lx, ly, 4, 4, col); c.fillStyle = '#eee8da'; c.fillText(t, lx + 8, ly + 1); });
  }
}
window.DungeonView = View;
})();
