// 「局面をつくって指す」の部品。free.html(つくる・指す画面)・kifu.html(局面をわたす)・テスト(node)で使う。
// Web Worker として動かすと、局面と指し手を受け取って次の手を返す(engine.js の Worker は平手と駒落ちの局面からしか考えないため)
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined', isWorker = !isNode && typeof window === 'undefined';
if (isWorker) importScripts('engine.js');
const { Game, think, levelParams } = isNode ? require('./engine.js') : root.Shogi;
const LET = ['', 'P', 'L', 'N', 'S', 'G', 'B', 'R', 'K'], KJ = ['', '歩', '香', '桂', '銀', '金', '角', '飛', '玉'];
const TOTAL = [0, 18, 4, 4, 4, 4, 2, 2, 2]; // 2人分を合わせた1組の枚数
const KEEP = 20, NAME = 12, MAXN = 300, LINK = 700; // のこせる数 / 題名の文字の数 / この手数で終わらなければ引き分け / リンクの「#」から後ろの長さの上限
const LEVELS = [['とてもよわい', 10], ['よわい', 25], ['ふつう', 45], ['つよい', 65], ['とてもつよい', 90]]; // [名前, index.html の強さ]

/* ---- 局面 { board: 81マス(あなたが正、相手が負), hand: [あなた, 相手], side: 次に指す側(あなた1・相手-1) } ---- */
const blank = () => ({ board: new Int8Array(81), hand: [new Int8Array(8), new Int8Array(8)], side: 1 });
function hirate() { const g = new Game(); return { board: g.board, hand: g.hand, side: 1 }; }
function kings() { const x = blank(); x.board[76] = 8; x.board[4] = -8; return x; }
// 盤を半回転して、あなたと相手を入れかえる(後手の側から見ていた棋譜を、あなたが下になるように)
function flip({ board, hand, side }) { const x = blank(); board.forEach((p, i) => { x.board[80 - i] = -p; }); x.hand = [Int8Array.from(hand[1]), Int8Array.from(hand[0])]; x.side = -side; return x; }

/* ---- 局面を文字にする・読む(「盤.持ち駒.番」。/ と + はリンクで化けやすいので _ と ~) ---- */
function toCode({ board, hand, side }) {
  const rows = [];
  for (let r = 0; r < 9; r++) {
    let s = '', n = 0;
    for (let c = 0; c < 9; c++) {
      const p = board[r * 9 + c], t = Math.abs(p);
      if (!p) { n++; continue; }
      const ch = LET[t > 8 ? t - 8 : t]; s += (n || '') + (t > 8 ? '~' : '') + (p > 0 ? ch : ch.toLowerCase()); n = 0;
    }
    rows.push(s + (n || ''));
  }
  let h = '';
  for (let s = 0; s < 2; s++) for (let t = 7; t >= 1; t--) if (hand[s][t]) h += (hand[s][t] > 1 ? hand[s][t] : '') + (s ? LET[t].toLowerCase() : LET[t]);
  return [rows.join('_'), h || '-', side > 0 ? 'b' : 'w'].join('.');
}
// 形がおかしい時は null。指せる局面かどうかは fault で調べる
function fromCode(code) {
  if (typeof code !== 'string' || code.length > 260) return null;
  const a = code.split('.'); if (a.length !== 3 || (a[2] !== 'b' && a[2] !== 'w')) return null;
  const x = blank(), rows = a[0].split('_');
  if (rows.length !== 9) return null;
  for (let r = 0; r < 9; r++) {
    if (!/^(?:[1-9]|~?[PLNSBRplnsbr]|[GKgk])+$/.test(rows[r])) return null;
    let c = 0;
    for (const w of rows[r].match(/~?[A-Za-z]|\d/g)) {
      if (w >= '1' && w <= '9') { c += +w; continue; }
      const ch = w.slice(-1), t = LET.indexOf(ch.toUpperCase());
      if (c > 8) return null;
      x.board[r * 9 + c++] = (t + (w[0] === '~' ? 8 : 0)) * (ch < 'a' ? 1 : -1);
    }
    if (c !== 9) return null;
  }
  if (!/^(?:-|(?:(?:[2-9]|1[0-8])?[PLNSGBRplnsgbr])+)$/.test(a[1])) return null;
  for (const w of a[1] === '-' ? [] : a[1].match(/\d*[A-Za-z]/g)) {
    const ch = w.slice(-1), t = LET.indexOf(ch.toUpperCase()), s = ch < 'a' ? 0 : 1;
    if (x.hand[s][t]) return null;
    x.hand[s][t] = w.length > 1 ? +w.slice(0, -1) : 1;
  }
  x.side = a[2] === 'b' ? 1 : -1;
  return x;
}
// まだ使っていない枚数
function left({ board, hand }) {
  const n = TOTAL.slice();
  for (const p of board) if (p) { const t = Math.abs(p); n[t > 8 ? t - 8 : t]--; }
  for (let t = 1; t < 8; t++) n[t] -= hand[0][t] + hand[1][t];
  return n;
}
const cleanName = x => [...String(x === null || x === undefined ? '' : x).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, '').trim()].slice(0, NAME).join('').trim();

// 局面から対局を始める。fault が '' の局面で使う
function game(x) {
  const g = new Game();
  g.board = Int8Array.from(x.board); g.hand = [Int8Array.from(x.hand[0]), Int8Array.from(x.hand[1])]; g.side = x.side;
  g.king = [g.board.indexOf(8), g.board.indexOf(-8)]; g.h1 = g.h2 = 0;
  for (let sq = 0; sq < 81; sq++) if (g.board[sq]) g.xorBoard(g.board[sq], sq);
  for (let s = 0; s < 2; s++) for (let t = 1; t < 8; t++) for (let n = 1; n <= g.hand[s][t]; n++) g.xorHand(s, t, n);
  g.keys = [g.key()]; g.checks = [g.inCheck()]; g.stack = [];
  return g;
}
/* ---- 指せない局面の説明 ---- */
// 指せる局面なら ''
const who = s => s > 0 ? 'あなた' : '相手';
const place = i => '９８７６５４３２１'[i % 9] + '一二三四五六七八九'[i / 9 | 0];
function fault(x) {
  const { board, side } = x;
  for (const s of [1, -1]) {
    const n = board.filter(p => p === 8 * s).length;
    if (!n) return `${who(s)}の玉を置いてください`;
    if (n > 1) return `${who(s)}の玉が${n}枚あります。1枚にしてください`;
  }
  const rest = left(x);
  for (let t = 1; t < 8; t++) if (rest[t] < 0) return `${KJ[t]}が多すぎます。盤と持ち駒を合わせて、${TOTAL[t]}枚までです`;
  for (const s of [1, -1]) for (let c = 0; c < 9; c++) {
    let n = 0; for (let r = 0; r < 9; r++) if (board[r * 9 + c] === s) n++;
    if (n > 1) return `${'９８７６５４３２１'[c]}の筋に、${who(s)}の歩が${n}枚あります（二歩）`;
  }
  for (let i = 0; i < 81; i++) {
    const p = board[i], t = Math.abs(p), r = p > 0 ? i / 9 | 0 : 8 - (i / 9 | 0);
    if (((t === 1 || t === 2) && r === 0) || (t === 3 && r < 2)) return `${place(i)}の${who(Math.sign(p))}の${KJ[t]}は、もう動けない場所にあります（行き所のない駒）`;
  }
  const g = game(x);
  if (g.inCheck(-side)) return `${who(-side)}の玉に王手がかかっています。${who(side)}の番だと、すぐに取れてしまいます。王手をはずすか、始める番をかえてください`;
  if (!g.hasLegal()) return g.inCheck() ? `${who(side)}の玉は、もう詰んでいます` : `${who(side)}の番ですが、指せる手がありません`;
  return '';
}
const playable = code => { const x = fromCode(code); return x && !fault(x) ? x : null; };

/* ---- 対局 ---- */
// 指し手を最後まで進めた局面。指せない局面や手があれば null
function replay(code, moves = []) {
  const x = playable(code); if (!x || !Array.isArray(moves) || moves.length > MAXN) return null;
  const g = game(x);
  for (const m of moves) { if (g.result() || !g.legal().includes(m)) return null; g.play(m); }
  return g;
}
// 終わったか。winner は勝った側(引き分けは0)。resigned は投了した側
const result = (g, n, resigned = 0) => resigned ? { winner: -resigned, reason: '投了' } : g.result() || (n >= MAXN ? { winner: 0, reason: '手数が長いため' } : null);

/* ---- リンク(「#」から後ろ。サーバーには送られない) ---- */
const toHash = (code, name) => '#p=' + code + (cleanName(name) ? '&t=' + encodeURIComponent(cleanName(name)) : '');
// リンクでなければ null。開けない時は { error }
function readHash(hash) {
  if (!hash || hash === '#') return null;
  if (hash.length > LINK) return { error: 'リンクが長すぎるので、開けません' };
  const broken = { error: 'リンクがこわれているので、開けません。もう一度送ってもらってください' };
  const m = /^#p=([^&]+)(?:&t=([^&]*))?$/.exec(hash); if (!m) return broken;
  let code, name;
  try { code = decodeURIComponent(m[1]); name = decodeURIComponent(m[2] || ''); } catch (e) { return broken; }
  if (!fromCode(code)) return broken;
  if (cleanName(name) !== name) return { error: 'リンクの題名に使えない文字があるか、長すぎるので、開けません' };
  const bad = fault(fromCode(code)); if (bad) return { error: `このリンクの局面は指せません。${bad}` };
  return { code: toCode(fromCode(code)), name };
}

/* ---- 保存 { draft: つくりかけ, mode, level: LEVELS の番号, list: [{ code, name, t }], game: とちゅうの対局か null } ---- */
function readFree(text) {
  let s = null; try { s = JSON.parse(text); } catch (e) {} s = s && typeof s === 'object' ? s : {};
  const mode = m => m === 'two' ? 'two' : 'cpu', level = n => LEVELS[n] && Number.isInteger(n) ? n : 2, seen = new Set();
  const list = (Array.isArray(s.list) ? s.list : []).filter(x => x && x.t > 0 && playable(x.code) && !seen.has(x.code) && seen.add(x.code)).map(x => ({ code: x.code, name: cleanName(x.name), t: x.t })).slice(-KEEP);
  let now = null;
  const a = s.game;
  if (a && typeof a === 'object' && playable(a.code)) {
    const moves = Array.isArray(a.moves) && replay(a.code, a.moves) ? a.moves : [];
    now = { code: a.code, mode: mode(a.mode), level: level(a.level), moves, resigned: a.resigned === 1 || a.resigned === -1 ? a.resigned : 0 };
  }
  return { draft: fromCode(s.draft) ? s.draft : '', mode: mode(s.mode), level: level(s.level), list, game: now };
}
const api = { TOTAL, KEEP, NAME, MAXN, LINK, LEVELS, KJ, blank, hirate, kings, flip, toCode, fromCode, left, cleanName, game, fault, playable, replay, result, toHash, readHash, readFree };
if (isNode) module.exports = api; else root.ShogiFree = api;
if (isWorker) root.onmessage = e => { const { id, code, moves, level, params } = e.data, g = replay(code, moves); root.postMessage({ id, move: g ? think(g, params || levelParams(LEVELS[level][1])).move : 0 }); };
})(typeof self !== 'undefined' ? self : this);
