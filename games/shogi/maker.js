// 「詰将棋をつくる」の部品。make.html(つくる画面)・tsume.html(送られた問題を解く)・テスト(node)で使う。
// Web Worker として動かすと、問題を受け取って調べた結果を返す(画面を止めないため)
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined', isWorker = !isNode && typeof window === 'undefined';
if (isWorker) importScripts('engine.js', 'tsume.js');
const { mateMoves, Game } = isNode ? require('./engine.js') : root.Shogi, { load, solution } = isNode ? require('./tsume.js') : root.Tsume;
const LET = ['', 'P', 'L', 'N', 'S', 'G', 'B', 'R', 'K'], TOTAL = [0, 18, 4, 4, 4, 4, 2, 2, 1]; // 駒の文字と、1組の枚数(玉は玉方の1枚だけ)
const LONG = 9, NODES = 80000, KEEP = 30, NAME = 12; // 調べる手数 / 調べる局面の数の上限 / のこせる問題の数 / 題名の文字の数

/* ---- 問題を文字にする・読む ---- */
// 盤(81マス。攻め方が正、玉方が負)と攻め方の持ち駒 → [盤の文字, 持ち駒の文字]
function write(board, hand) {
  const rows = [];
  for (let r = 0; r < 9; r++) {
    let s = '', n = 0;
    for (let c = 0; c < 9; c++) {
      const p = board[r * 9 + c], t = Math.abs(p);
      if (!p) { n++; continue; }
      const ch = LET[t > 8 ? t - 8 : t]; s += (n || '') + (t > 8 ? '+' : '') + (p > 0 ? ch : ch.toLowerCase()); n = 0;
    }
    rows.push(s + (n || ''));
  }
  let h = ''; for (let t = 7; t >= 1; t--) if (hand[t]) h += (hand[t] > 1 ? hand[t] : '') + LET[t];
  return [rows.join('/'), h || '-'];
}
// 盤の文字 → { board, hand }。形がおかしい・駒が多すぎる時は null
function read(sfen, hold) {
  if (typeof sfen !== 'string' || typeof hold !== 'string') return null;
  const board = new Int8Array(81), hand = new Int8Array(8), left = TOTAL.slice(), rows = sfen.split('/');
  if (rows.length !== 9) return null;
  for (let r = 0; r < 9; r++) {
    if (!/^(?:[1-9]|\+?[PLNSBRplnsbr]|[Ggk])+$/.test(rows[r])) return null;
    let c = 0;
    for (const x of rows[r].match(/\+?[A-Za-z]|\d/g)) {
      if (x >= '1' && x <= '9') { c += +x; continue; }
      const ch = x.slice(-1), t = LET.indexOf(ch.toUpperCase());
      if (c > 8 || --left[t] < 0) return null;
      board[r * 9 + c++] = (t + (x[0] === '+' ? 8 : 0)) * (ch < 'a' ? 1 : -1);
    }
    if (c !== 9) return null;
  }
  if (!/^(?:-|(?:[2-9]?[PLNSGBR])+)$/.test(hold)) return null;
  for (const x of hold === '-' ? [] : hold.match(/\d?[A-Z]/g)) { const t = LET.indexOf(x.slice(-1)), n = x.length > 1 ? +x[0] : 1; if (hand[t] || (left[t] -= n) < 0) return null; hand[t] = n; }
  return { board, hand };
}
// リンクに入れる文字。「/」と「+」はリンクで化けやすいので、ほかの文字に置きかえる
const toCode = (board, hand) => { const [s, h] = write(board, hand); return s.replaceAll('/', '_').replaceAll('+', '~') + '.' + h; };
function fromCode(code) {
  if (typeof code !== 'string' || code.length > 200) return null;
  const a = code.split('.'); return a.length === 2 ? read(a[0].replaceAll('_', '/').replaceAll('~', '+'), a[1]) : null;
}
const cleanName = x => [...String(x === null || x === undefined ? '' : x).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').trim()].slice(0, NAME).join('');
// 盤に無い駒の残り(玉方の持ち駒になる)
function rest(board, hand) { const left = TOTAL.slice(); for (const p of board) if (p) { const t = Math.abs(p); left[t > 8 ? t - 8 : t]--; } for (let t = 1; t < 8; t++) left[t] -= hand[t]; return left; }

/* ---- 置き方のまちがい ---- */
// 問題がなければ ''。あれば、その説明
function fault(board, hand) {
  const k = board.indexOf(-8), sq = i => '９８７６５４３２１'[i % 9] + '一二三四五六七八九'[i / 9 | 0];
  if (k < 0) return '玉方の玉を1つ置いてください';
  if (!board.some(p => p > 0) && !hand.some(n => n > 0)) return '攻め方の駒を置いてください';
  for (const s of [1, -1]) for (let c = 0; c < 9; c++) { let n = 0; for (let r = 0; r < 9; r++) if (board[r * 9 + c] === s) n++; if (n > 1) return `${'９８７６５４３２１'[c]}の筋に、${s > 0 ? '攻め方' : '玉方'}の歩が2つあります（二歩）`; }
  for (let i = 0; i < 81; i++) { const p = board[i], t = Math.abs(p), r = p > 0 ? i / 9 | 0 : 8 - (i / 9 | 0); if ((t <= 2 && t && !r) || (t === 3 && r < 2)) return `${sq(i)}の${['', '歩', '香', '桂'][t]}は、もう動けない場所にあります`; }
  if (load([1, ...write(board, hand)]).attacked(k, 1)) return '玉に、もう王手がかかっています。王手がかかっていない形から始めます';
  return '';
}

/* ---- 調べる ---- */
// extra: いらない駒も調べるか(時間がかかるので、送られた問題を開く時は調べない)
// { n: 手数(0は見つからない), firsts: 正解になる最初の手, line: 答えの手順, sure: 全部調べきったか, waste: 無くても同じ手数で詰む駒のマス, cost: 調べた局面の数 }
function solve(board, hand, nodes = NODES, extra = true) {
  const p = write(board, hand), left = { n: nodes }, memo = new Map(), g = load([1, ...p]);
  for (let n = 1; n <= LONG; n += 2) {
    const firsts = mateMoves(g, n, Infinity, memo, left), sure = left.n >= 0;
    if (!firsts.length) { if (!sure) return { n: 0, firsts, line: [], sure, waste: [], cost: nodes }; continue; }
    const cost = nodes - Math.max(0, left.n), waste = [];
    if (!sure) return { n, firsts, line: [], sure, waste, cost };
    const l = { n: nodes }; // 上限は、駒1つごとではなく全部の駒で分けあう
    for (let i = 0; extra && i < 81 && l.n >= 0; i++) { // 1つずつ外しても、同じ手で同じ手数なら、いらない駒
      if (!board[i] || board[i] === -8) continue;
      const b = Int8Array.from(board); b[i] = 0; const m = mateMoves(load([1, ...write(b, hand)]), n, Infinity, new Map(), l);
      if (l.n >= 0 && m.length === firsts.length && m.every(x => firsts.includes(x)) && (n < 3 || !mateMoves(load([1, ...write(b, hand)]), n - 2, 1, new Map(), l).length) && l.n >= 0) waste.push(i);
    }
    return { n, firsts, line: solution([n, ...p]), sure, waste, cost };
  }
  return { n: 0, firsts: [], line: [], sure: true, waste: [], cost: nodes - left.n };
}
// リンクや一覧から開く時: 形・置き方・詰むことを全部たしかめる。だめなら null
function verify(code) {
  const x = fromCode(code); if (!x || fault(x.board, x.hand)) return null;
  const r = solve(x.board, x.hand, NODES, false); return r.n && r.sure ? { ...r, code: toCode(x.board, x.hand), p: [r.n, ...write(x.board, x.hand)] } : null;
}

/* ---- 保存 { draft: つくりかけ, list: [{ code, name, n, t }] } ---- */
function readMake(text) {
  let s = null; try { s = JSON.parse(text); } catch (e) {}
  const seen = new Set(), list = (s && Array.isArray(s.list) ? s.list : []).filter(x => x && fromCode(x.code) && [1, 3, 5, 7, 9].includes(x.n) && x.t > 0 && !seen.has(x.code) && seen.add(x.code)).map(x => ({ code: x.code, name: cleanName(x.name), n: x.n, t: x.t }));
  return { draft: s && fromCode(s.draft) ? s.draft : '', name: cleanName(s && s.name), list: list.slice(-KEEP) };
}
const api = { TOTAL, KEEP, NAME, LONG, NODES, write, read, toCode, fromCode, cleanName, rest, fault, solve, verify, readMake };
if (isNode) module.exports = api; else root.Maker = api;
if (isWorker) root.onmessage = e => { const { id, code } = e.data, x = fromCode(code); root.postMessage({ id, ...(e.data.verify ? { ok: verify(code) } : solve(x.board, x.hand)) }); };
})(typeof self !== 'undefined' ? self : this);
