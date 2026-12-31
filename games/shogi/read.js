// 頭の中で動かす: 盤はそのまま、書いてある手を頭の中で進めて、あとの局面を答える。read.html とテスト(node)で使う
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined';
const { GAMES, position } = isNode ? require('./eye.js') : root.ShogiEye;
const { moveName } = isNode ? require('./ui.js') : root.ShogiUI;
const LIFE = 3, LONG = 8; // まちがいの数 / いちばん長い手数
const NAME = ['', '歩', '香', '桂', '銀', '金', '角', '飛', '玉', 'と', '成香', '成桂', '成銀', '', '馬', '龍'];
const NONE = new Int8Array(81), MANY = [0, 18, 4, 4, 4, 4, 2, 2]; // その駒が全部で何枚あるか
const place = i => '９８７６５４３２１'[i % 9] + '一二三四五六七八九'[i / 9 | 0], mark = s => s > 0 ? '▲' : '△';
const steps = stage => Math.min(2 + ((stage - 1) / 3 | 0), LONG); // 3問ごとに1手ふえる
const piece = v => v ? mark(v) + NAME[Math.abs(v)] : '何もない', from = m => m & 127, to = m => m >> 7 & 127;
// 手の書き方。もとのマスは書かない(どの駒が動いたかは、盤を見て考える)。同じ種類の駒がほかにも行ける時だけ書く
const write = (g, m) => mark(g.side) + moveName(g, m) + (from(m) < 81 && g.legal().some(x => to(x) === to(m) && from(x) !== from(m) && from(x) < 81 && g.board[from(x)] === g.board[from(m)]) ? `(${place(from(m))})` : '');
// 候補に出してもおかしくない駒か(行き所のない駒と二歩をのぞく)
function fits(b, v, sq) {
  const t = Math.abs(v), r = v > 0 ? sq / 9 | 0 : 8 - (sq / 9 | 0); if ((t === 1 || t === 2) && r === 0 || t === 3 && r < 2) return false;
  if (t === 1) for (let i = sq % 9; i < 81; i += 9) if (i !== sq && b[i] === v) return false;
  return true;
}
const shuffle = (a, rnd) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
// 問題 { i, at, n, moves, text: 手の文, kind: 'at'(マスの駒) 'hand'(持ち駒の数) 'took'(取られた駒), sq / side, type / step, ask, list: 答えの候補の文, ans: 正解の番号 }
// 手の文だけを読んでも答えが決まらない問題を選ぶ
function build(stage, rnd = Math.random, used = new Set()) {
  const pick = a => a[rnd() * a.length | 0], n = steps(stage);
  for (let k = 0; ; k++) {
    const i = rnd() * GAMES.length | 0, len = GAMES[i].length / 3, at = 12 + (rnd() * (len - 12 - n) | 0), id = i + ':' + at; if (k < 300 && used.has(id)) continue;
    const { g } = position(i, at), first = Int8Array.from(g.board), hand = [[...g.hand[0]], [...g.hand[1]]], moves = [], text = [], seen = new Map(), pieces = new Set(), took = [];
    for (let j = 0; j < n; j++) {
      const m = parseInt(GAMES[i].slice((at + j) * 3, (at + j) * 3 + 3), 36), cap = g.board[to(m)]; text.push(write(g, m)); moves.push(m); if (cap) took.push([j, cap]);
      for (const s of [from(m), to(m)]) if (s < 81) { seen.set(s, (seen.get(s) || 0) + 1); if (g.board[s]) pieces.add(g.board[s]); }
      g.play(m); pieces.add(g.board[to(m)]);
    }
    const base = { i, at, n, moves, text }, end = to(moves[n - 1]), dice = rnd();
    if (dice < .3) { // 持ち駒の数。かわらない駒も、ときどき聞く
      const now = [], same = []; for (const s of [0, 1]) for (let t = 1; t < 8; t++) if (g.hand[s][t] !== hand[s][t]) now.push([s, t]); else if (hand[s][t] && took.length) same.push([s, t]);
      const group = same.length && rnd() < .3 ? same : now; if (!group.length) continue;
      const [s, type] = pick(group), v = g.hand[s][type], was = hand[s][type], set = new Set([v, was]);
      for (let d = 1; d < 4; d++) for (const x of shuffle([v + d, v - d], rnd)) if (x >= 0 && x <= MANY[type] && Math.abs(x - was) <= (n + 1 >> 1) + 1 && set.size < 4) set.add(x);
      const nums = [...set].sort((a, b) => a - b); used.add(id);
      return { ...base, kind: 'hand', side: s ? -1 : 1, type, ask: `${n}手のあと、${mark(s ? -1 : 1)}の持ち駒の${NAME[type]}は、何枚？`, list: nums.map(x => x + '枚'), ans: nums.indexOf(v) };
    }
    if (dice < .5) { // 取られた駒。取ったことは、文には書いていない
      const late = n > 2 ? took.filter(([j]) => j) : took; if (!late.length) continue; // 1手目の取りは、見れば分かる
      const [j, v] = pick(late), sq = to(moves[j]); if (n > 2 && v === first[sq] && rnd() < .5) continue; // はじめから見えている駒が答えになる問題をへらす
      const set = new Set([v]);
      for (const x of [...shuffle([...pieces, 1, 3, 4, 5], rnd), 6, 7].map(x => Math.abs(x) * Math.sign(v))) if (set.size < 4 && Math.abs(x) !== 8 && fits(NONE, x, sq)) set.add(x);
      const vals = shuffle([...set], rnd); used.add(id);
      return { ...base, kind: 'took', sq, step: j, ask: `${j + 1}手目で、取られた駒は？`, list: vals.map(piece), ans: vals.indexOf(v) };
    }
    // マスの駒。「行き先として1回だけ出る」マスは文だけで分かるので、2手の時のほかは聞かない。動いた駒と同じ種類の、動かなかった駒のマスも聞く
    const all = [...seen.keys()].filter(s => s !== end && (seen.get(s) > 1 || !g.board[s] || n === 2 && first[s] !== g.board[s]));
    g.board.forEach((v, s) => { if (v && !seen.has(s) && Math.abs(v) > 1 && Math.abs(v) !== 8 && moves.some(m => from(m) < 81 && first[from(m)] === v)) all.push(s); });
    const full = all.filter(s => g.board[s]), none = all.filter(s => !g.board[s]), group = rnd() < .65 ? full : none; if (!group.length) continue;
    const twice = group.filter(s => seen.get(s) > 1), sq = twice.length && rnd() < .7 ? pick(twice) : pick(group), v = g.board[sq]; if (n > 2 && v === first[sq] && rnd() < .35) continue;
    const set = new Set([v, first[sq]]);
    for (const x of shuffle([0, ...pieces], rnd)) if (set.size < 4 && (!x || fits(g.board, x, sq))) set.add(x);
    for (const x of shuffle([4, -4, 5, -5, 6, -6], rnd)) if (set.size < 4) set.add(x);
    const vals = shuffle([...set], rnd).sort((a, b) => !a - !b); used.add(id); // 「何もない」は いつも最後
    return { ...base, kind: 'at', sq, ask: `${n}手のあと、${place(sq)}にいる駒は？`, list: vals.map(piece), ans: vals.indexOf(v) };
  }
}
const after = (q, k) => { const { g, last } = position(q.i, q.at + k); return { g, last }; }; // k手進めた局面
// 保存: { best: いちばん多く正解した数, last: [{ t, n }] }
function readRead(text) {
  let s = null; try { s = JSON.parse(text); } catch (e) {} s = s && typeof s === 'object' ? s : {};
  const ok = n => Number.isInteger(n) && n >= 0 && n < 10000;
  return { best: ok(s.best) ? s.best : 0, last: (Array.isArray(s.last) ? s.last : []).filter(x => x && x.t > 0 && ok(x.n)).map(x => ({ t: x.t, n: x.n })).slice(-20) };
}
const api = { LIFE, LONG, NAME, steps, build, after, piece, place, write, fits, readRead };
if (isNode) module.exports = api; else root.ShogiRead = api;
})(this);
