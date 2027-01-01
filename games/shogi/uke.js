// 王手の受け方: 王手された時に「逃げる・間に入れる・取る」のどれができるかを全部えらぶ練習。uke.html とテスト(node)で使う
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined';
const { Game } = isNode ? require('./engine.js') : root.Shogi;
const { checkers, moveName } = isNode ? require('./ui.js') : root.ShogiUI;
const NAME = ['', '歩', '香', '桂', '銀', '金', '角', '飛'], MANY = [0, 18, 4, 4, 4, 4, 2, 2];
const TEN = 10; // 1回の問題の数
const LEVELS = [{ n: 'やさしい', d: '少ない駒' }, { n: 'ふつう', d: '持ち駒と、守られた駒' }, { n: 'むずかしい', d: '見落としやすい形' }];
const WAYS = [[1, '玉が', '逃げる'], [2, '間に駒を', '入れる'], [4, '王手の駒を', '取る']]; // 答えは、この3つの数の足し算。0 は詰み
const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
const row = s => s / 9 | 0, col = s => s % 9, on = (r, c) => r >= 0 && r < 9 && c >= 0 && c < 9, adjacent = (a, b) => Math.max(Math.abs(row(a) - row(b)), Math.abs(col(a) - col(b))) === 1;
// a と b の間のマス。たて・よこ・ななめに並んでいない時(桂)は、ない
function between(a, b) {
  const y = row(b) - row(a), x = col(b) - col(a), out = [];
  if (y && x && Math.abs(y) !== Math.abs(x)) return out;
  for (let i = 1; i < Math.max(Math.abs(y), Math.abs(x)); i++) out.push(a + i * (Math.sign(y) * 9 + Math.sign(x)));
  return out;
}
// 問題 { b: 盤, hand: 自分の持ち駒の枚数 } を、▲の番の局面にする
function game(q) {
  const g = new Game(); g.board = Int8Array.from(q.b); g.hand = [Int8Array.from(q.hand), new Int8Array(8)]; g.side = 1; g.king = [g.board.indexOf(8), g.board.indexOf(-8)];
  return g;
}
// 王手の駒・間のマス・3つの受け方それぞれの手(成る・成らないは1つに数える)
function solve(g) {
  const from = checkers(g), k = g.king[0], gaps = from.flatMap(c => between(k, c)), ways = [new Map(), new Map(), new Map()];
  for (const m of g.legal()) {
    const f = m & 127, t = m >> 7 & 127;
    ways[from.includes(t) ? 2 : f === k ? 0 : 1].set(m & 16383, m); // 成らない手があとに出るので、そちらが残る
  }
  const moves = ways.map(w => [...w.values()]);
  return { from, gaps, moves, ans: moves.reduce((n, l, i) => n + (l.length ? WAYS[i][0] : 0), 0) };
}
// できない時の短い理由
function reason(g, s, way) {
  const k = g.king[0], two = s.from.length > 1;
  if (way === 0) {
    const near = [-10, -9, -8, -1, 1, 8, 9, 10].map(d => k + d).filter(t => t >= 0 && t < 81 && adjacent(k, t) && !s.from.includes(t)), own = near.filter(t => g.board[t] > 0).length;
    if (own === near.length) return s.from.some(c => adjacent(k, c)) ? '王手の駒のほかは、自分の駒でふさがっています。' : 'まわりが自分の駒で、ふさがっています。';
    return own ? 'まわりは、自分の駒でふさがっているか、相手の駒がきいています。' : '玉の行ける所には、どこも相手の駒がきいています。';
  }
  const tries = g.pseudo();
  if (way === 1) {
    if (two) return '王手の駒が2枚あるので、間に入れても防げません。';
    if (!s.gaps.length) return Math.abs(g.board[s.from[0]]) === 3 ? '桂は駒を飛びこえるので、間に入れられません。' : '王手の駒が玉のすぐそばにいて、間のマスがありません。';
    const out = [], h = g.hand[0];
    if (tries.some(m => (m & 127) < 81 && (m & 127) !== k && s.gaps.includes(m >> 7 & 127))) out.push('間に入れそうな駒は、動くと別の駒で王手になるので動かせません。');
    if (h[1] && s.gaps.every(t => g.board.some((p, i) => p === 1 && col(i) === col(t)))) out.push('歩は、二歩になるので打てません。');
    else if ((h[1] || h[2] || h[3]) && !tries.some(m => (m & 127) > 80 && s.gaps.includes(m >> 7 & 127))) out.push('持ち駒を打つと、行き所のない駒になります。');
    return out.join('') || '間のマスに動ける駒も、打てる持ち駒もありません。';
  }
  const hit = tries.filter(m => (m & 127) < 81 && s.from.includes(m >> 7 & 127)), byKing = hit.some(m => (m & 127) === k), other = hit.some(m => (m & 127) !== k);
  if (two) return byKing ? '王手の駒が2枚あります。玉で取ると、ほかの相手の駒にねらわれます。' : '王手の駒が2枚あるので、ほかの駒で1枚を取っても防げません。';
  return (byKing ? '玉で取ると、ほかの相手の駒にねらわれます。' : '') + (other ? '取れそうな駒は、動くと別の駒で王手になるので動かせません。' : '') || '王手の駒に届く駒がありません。';
}
// その駒が sq にきくマス(ほかに駒がない盤で)
const memo = new Map();
function origins(sq, p) {
  const key = p * 100 + sq; let l = memo.get(key);
  if (!l) { const g = new Game(); g.board.fill(0); l = []; for (let f = 0; f < 81; f++) { if (f === sq) continue; g.board[f] = p; if (g.attacked(sq, Math.sign(p))) l.push(f); g.board[f] = 0; } memo.set(key, l); }
  return l;
}
const kind = p => Math.abs(p) & 7;
const dead = (p, sq) => { const t = Math.abs(p), r = p > 0 ? row(sq) : 8 - row(sq); return (t === 1 || t === 2) && r === 0 || t === 3 && r < 2; };
// 本物の駒の枚数を超えず、二歩と行き所のない駒がないか
function sane(q) {
  const n = new Array(8).fill(0), seen = new Set(), king = [0, 0];
  q.hand.forEach((v, t) => { n[t] += v; });
  for (let i = 0; i < 81; i++) {
    const p = q.b[i]; if (!p) continue;
    if (Math.abs(p) === 8) { king[p > 0 ? 0 : 1]++; continue; }
    n[kind(p)]++; if (dead(p, i)) return false;
    if (Math.abs(p) === 1) { const k = p * 10 + col(i) * 100; if (seen.has(k)) return false; seen.add(k); }
  }
  return king[0] === 1 && king[1] === 1 && n.every((v, t) => v <= MANY[t]);
}
// 駒 p(相手の駒)が x から to へ動いてきたと言えるか。成った駒は、成る前の駒で来てもよい(x か to が敵陣の時)。戻した局面では、玉に王手がかかっていないこと
function came(b, k, x, to, p) {
  const t = -p;
  return [t, ...(t > 8 && (row(x) > 5 || row(to) > 5) ? [t - 8] : [])].some(was => {
    if (!origins(to, -was).includes(x) || !between(x, to).every(i => !b[i]) || dead(-was, x) || was === 1 && b.some((v, i) => v === -1 && i !== to && col(i) === col(x))) return false;
    const g = new Game(); g.board = Int8Array.from(b); g.board[to] = 0; g.board[x] = -was;
    return !g.attacked(k, -1);
  });
}
// 2枚の王手が、直前の1手で起こる形か: 片方の駒が、もう片方の走り駒と玉の間からどいて王手した
const opened = (b, k, from) => from.some(c => from.some(d => d !== c && between(k, d).some(x => !b[x] && came(b, k, x, c, b[c]))));
// 乱数で盤を1つ作る。ねらい(want)に合いそうな所へ駒を置き、あとで合うかを調べる
function scatter(level, want, trick, rnd) {
  const pick = a => a[rnd() * a.length | 0], b = new Int8Array(81), hand = [0, 0, 0, 0, 0, 0, 0, 0];
  const edge = !(want & 1) && rnd() < .7, k = (edge ? 7 + (rnd() * 2 | 0) : 5 + (rnd() * 4 | 0)) * 9 + (edge && rnd() < .6 ? pick([0, 1, 7, 8]) : rnd() * 9 | 0);
  b[k] = 8; b[(rnd() * 3 | 0) * 9 + (rnd() * 9 | 0)] = -8;
  const count = [0, 0]; // 置いた駒の数 [自分, 相手]
  const put = (p, cells) => { const l = cells.filter(i => !b[i] && !dead(p, i)); if (!l.length) return -1; const i = pick(l); b[i] = p; count[p > 0 ? 0 : 1]++; return i; };
  const checker = (types, far) => {
    const t = pick(types), l = origins(k, -t), f = far ? l.filter(i => between(k, i).length) : l;
    return put(-t, f.filter(i => between(k, i).every(j => !b[j])));
  };
  const c = checker(trick === 'knight' ? [3] : trick === 'double' ? [2, 6, 7, 14, 15] : want & 2 ? [2, 6, 7, 6, 7, 14, 15] : level ? [1, 2, 3, 4, 5, 6, 7, 9, 14, 15] : [1, 2, 4, 5, 6, 7, 9], !!(want & 2));
  if (c < 0 || trick !== 'knight' && trick !== 'double' && Math.abs(b[c]) === 3 && level !== 1) return null;
  if (trick === 'double') { // もう1枚は、1枚目の通り道からどいて王手した形に置く
    const line = between(k, c); if (!line.length) return null;
    const x = pick(line), t = pick([1, 3, 4, 5, 6, 7, 9, 10, 11, 12, 14, 15]);
    if (put(-t, origins(k, -t).filter(i => !line.includes(i) && between(k, i).every(j => !b[j]) && came(b, k, x, i, -t))) < 0) return null;
  }
  const gaps = between(k, c).filter(i => !b[i]);
  const near = d => [...Array(81).keys()].filter(i => Math.abs(row(i) - row(k)) <= d && Math.abs(col(i) - col(k)) <= d);
  const MINE = [1, 2, 3, 4, 4, 5, 5, 6, 7, 9];
  // 取る役・間に入る役
  if (want & 4 && rnd() < .7) { const t = pick(MINE); put(t, origins(c, t)); }
  if (want & 2) { if (rnd() < (level === 1 ? .7 : .45)) hand[pick(level ? [1, 2, 3, 4, 5, 6, 7] : [1, 4, 5, 5, 6])]++; else if (gaps.length) { const t = pick(MINE); put(t, origins(pick(gaps), t)); } }
  if (trick === 'pin') { // できないはずの「取る」「間に入れる」ができそうに見える駒を、相手の飛・角の前に置く
    const aim = (want & 6) === 6 ? [c, ...gaps] : [...(want & 4 ? [] : [c]), ...(want & 2 ? [] : gaps)];
    const spots = [];
    for (const [dy, dx] of DIRS) {
      const line = [];
      for (let y = row(k) + dy, x = col(k) + dx; on(y, x) && !b[y * 9 + x]; y += dy, x += dx) line.push(y * 9 + x);
      line.slice(0, -1).forEach((i, at) => { for (const t of MINE) if (!dead(t, i) && aim.some(j => origins(j, t).includes(i))) spots.push({ i, t, back: line.slice(at + 1), slant: dy && dx }); });
    }
    if (!spots.length) return null;
    const v = pick(spots); b[v.i] = v.t; count[0]++;
    if (put(-pick(v.slant ? [6, 14] : [7, 15]), v.back) < 0) return null;
  }
  if (trick === 'nifu') { if (!gaps.length) return null; hand[1] = 1; const t = pick(gaps); put(1, [...Array(9).keys()].map(r => r * 9 + col(t)).filter(i => i !== t && !gaps.includes(i))); }
  else if (level && rnd() < (level === 1 ? .35 : .2)) hand[pick([1, 1, 2, 3, 4, 5])]++;
  // 守りの駒と、逃げ道をふさぐ相手の駒
  if (rnd() < (want & 4 ? .25 : .6)) { const t = pick([1, 2, 4, 5, 6, 7, 9]); put(-t, origins(c, -t)); }
  for (let i = rnd() * (want & 1 ? 2 : [3, 4, 4][level]) | 0; i > 0; i--) { const t = pick(MINE); put(t, near(1)); }
  for (let i = rnd() * (want & 1 ? 2 : 3) | 0; i > 0; i--) { const t = pick([1, 4, 5, 5, 6, 7, 9]); put(-t, near(3)); }
  if (level === 2) for (let i = rnd() * 3 | 0; i > 0; i--) { const t = pick(MINE); put(t * pick([1, -1]), near(4)); }
  const held = hand.reduce((n, v) => n + v, 0);
  if (level === 0 ? count[0] > 3 || count[1] > 3 || held > 1 : count[0] > 6 || count[1] > 6 || held > 2) return null;
  return { b, hand };
}
// 問題 { b, hand, ans, trick }。want は答え(0〜7)
function build(level, want, rnd = Math.random) {
  // むずかしいは、決まりを見落とすと答えが変わる形。「間に入れる」と「取る」の両方できる答え(6・7)では作れないので、動けない駒か守られた駒がある形にする
  const tricks = level < 2 || (want & 6) === 6 ? [''] : want & 2 ? ['pin'] : ['pin', 'nifu', 'double', 'knight'];
  let trick = tricks[rnd() * tricks.length | 0];
  for (let n = 1; ; n++) {
    if (n % 1500 === 0) trick = tricks[rnd() * tricks.length | 0]; // 作りにくい形が続く時は、ほかの形にする
    const q = scatter(level, want, trick || (level === 2 ? 'pin' : ''), rnd); // 6・7でも、動けない駒を置くと早く作れる
    if (!q || !sane(q)) continue;
    const g = game(q), from = checkers(g), k = g.king[0];
    if (from.length !== (trick === 'double' ? 2 : 1) || g.attacked(g.king[1], 1)) continue;
    // 2枚の王手は、直前の1手で起こる形だけ
    if (from.length > 1 && !opened(q.b, k, from)) continue;
    if (trick === 'knight' && Math.abs(q.b[from[0]]) !== 3) continue;
    const s = solve(g);
    if (s.ans !== want) continue;
    if (q.hand[1] && s.gaps.includes(g.king[1] + 9)) continue; // 打ち歩詰めがからむ形は出さない
    const tries = g.pseudo(), aim = [...from, ...s.gaps], one = from.length === 1;
    const pinned = one ? tries.filter(m => (m & 127) < 81 && (m & 127) !== k && aim.includes(m >> 7 & 127) && !g.isLegal(m)) : [], stuck = pinned.length > 0; // 動けない駒がある
    const guarded = tries.some(m => (m & 127) === k && from.includes(m >> 7 & 127) && !g.isLegal(m)); // 取れそうで、守られている
    const drop = s.moves[1].some(m => (m & 127) > 80);
    if (level === 0 && (stuck || Math.abs(q.b[from[0]]) === 3)) continue;
    if (level === 1 && (stuck || !drop && !guarded)) continue;
    if (trick === 'pin' && !pinned.some(m => !(want & (from.includes(m >> 7 & 127) ? 4 : 2)))) continue; // 動けると思うと、答えが変わる
    if (trick === 'nifu' && !s.gaps.some(t => row(t) > 0 && q.b.some((p, i) => p === 1 && col(i) === col(t)))) continue; // 打てると思うと「間に入れる」がふえる
    if (level === 2 && !trick && !stuck && !guarded) continue;
    return { ...q, ans: want, trick };
  }
}
// 1回分(10問)の答え: 8通りを1回ずつと、ほかに2問。詰みは1〜3問、同じ組み合わせは3問まで
function order(rnd = Math.random) { const a = [0, 1, 2, 3, 4, 5, 6, 7, rnd() * 8 | 0, rnd() * 8 | 0]; for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
// 手の名前。同じ名前になる手だけ、元のマスを足す
const names = (g, moves) => { const l = moves.map(m => '▲' + moveName(g, m)); return l.map((x, i) => l.indexOf(x) === l.lastIndexOf(x) ? x : `${x}（${moveName(g, (moves[i] & 127) * 129).slice(0, 2)}から）`); };
// 保存: { best: [やさしい, ふつう, むずかしい] の正解の数 }
function readUke(t) { let s = null; try { s = JSON.parse(t); } catch (e) {} const b = s && Array.isArray(s.best) ? s.best : []; return { best: LEVELS.map((_, i) => Number.isInteger(b[i]) && b[i] > 0 && b[i] <= TEN ? b[i] : 0) }; }
const api = { NAME, TEN, LEVELS, WAYS, between, game, solve, reason, sane, build, order, names, readUke };
if (isNode) module.exports = api; else root.ShogiUke = api;
})(this);
