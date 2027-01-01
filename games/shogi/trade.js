// 駒の取り合い: 1つのマスで駒を取り合うと、得になるか損になるかを数える練習。trade.html とテスト(node)で使う
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined';
const NAME = ['', '歩', '香', '桂', '銀', '金', '角', '飛'], POINT = [0, 1, 3, 4, 5, 6, 8, 10], MANY = [0, 18, 4, 4, 4, 4, 2, 2]; // 駒の点は「形勢判断の練習」と同じ
const TEN = 10; // 1回の問題の数
const LEVELS = [{ n: 'やさしい', d: '取る駒は1枚' }, { n: 'ふつう', d: 'おたがいに何枚か' }, { n: 'むずかしい', d: 'うしろの駒もきく' }];
const ANS = [[1, '得する'], [0, '同じ'], [-1, '損する']];
const GOLD = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0]], DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]], LINE = [[-1, 0], [0, -1], [0, 1], [1, 0]]; // [段, 筋]。自分は上へ進む
const STEP = { 1: [[-1, 0]], 3: [[-2, -1], [-2, 1]], 4: [[-1, 0], ...DIAG], 5: GOLD }, SLIDE = { 2: [[-1, 0]], 6: DIAG, 7: LINE };
const place = i => '９８７６５４３２１'[i % 9] + '一二三四五六七八九'[i / 9 | 0], mark = s => s > 0 ? '▲' : '△', on = (r, c) => r >= 0 && r < 9 && c >= 0 && c < 9;
// f の駒 v が sq へ動けるか。through=true なら、間に駒があっても数える
function reach(b, f, sq, v, through) {
  const s = Math.sign(v), t = Math.abs(v), r = f / 9 | 0, c = f % 9, R = sq / 9 | 0, C = sq % 9;
  if ((STEP[t] || []).some(([y, x]) => r + y * s === R && c + x === C)) return true;
  for (const [y, x] of SLIDE[t] || []) for (let a = r + y * s, d = c + x; on(a, d); a += y * s, d += x) { if (a === R && d === C) return true; if (!through && b[a * 9 + d]) break; }
  return false;
}
const takers = (b, sq, s) => { const l = []; b.forEach((v, f) => { if (v * s > 0 && f !== sq && reach(b, f, sq, v)) l.push(f); }); return l.sort((x, y) => Math.abs(b[x]) - Math.abs(b[y]) || x - y); }; // 安い駒が先
const take = (b, f, sq) => { const n = b.slice(); n[sq] = n[f]; n[f] = 0; return n; };
// s の側が sq の駒を、かならず1回は取る時の一番よい点と手順。そのあとは、おたがいに得になる時だけ取り返す。取れる駒がなければ null
// all: はじめの1手ごとの点 [もとのマス, 点] / only: このマスの駒だけで取り合う時
function best(b, sq, s, only) {
  const cap = Math.abs(b[sq]), all = []; let top = null;
  for (const f of takers(b, sq, s)) {
    if (only && !only.has(f)) continue;
    const nb = take(b, f, sq), re = best(nb, sq, -s, only), go = re && re.v > 0, v = POINT[cap] - (go ? re.v : 0);
    all.push([f, v]); if (!top || v > top.v) top = { v, line: [{ f, t: Math.abs(b[f]), cap, s }, ...(go ? re.line : [])], more: go ? re.more : !!re }; // more: まだ取れるのに、得にならないので やめた
  }
  return top && { ...top, all };
}
// 安い駒から、取れるだけ取り合った時の手の数と、はじめは うしろにかくれていた駒があるか
function full(b, sq) {
  const first = new Set([...takers(b, sq, 1), ...takers(b, sq, -1)]); let n = 0, hid = false, s = 1;
  for (let l; (l = takers(b, sq, s)).length; s = -s, n++) { if (!first.has(l[0])) hid = true; b = take(b, l[0], sq); }
  return { n, hid };
}
const sane = b => { // 二歩がなく、枚数が本物の駒を超えないか
  const n = new Array(8).fill(0), seen = new Set();
  for (let i = 0; i < 81; i++) { const v = b[i]; if (!v) continue; if (++n[Math.abs(v)] > MANY[Math.abs(v)]) return false; if (Math.abs(v) === 1) { const k = v * 10 + i % 9 * 100; if (seen.has(k)) return false; seen.add(k); } }
  return true;
};
// 問題 { b: 盤, sq: 取り合うマス, v: 点, ans: 1得 0同じ -1損, line, all, more }。だれも成れないように、取り合いは四〜六段目、自分の駒は四段目より下、相手の駒は六段目より上
function build(level, want, rnd = Math.random) {
  const pick = a => a[rnd() * a.length | 0], deep = level === 2 && rnd() < .7; // deep: うしろの駒を数えないと、答えがちがってしまう問題
  for (;;) {
    const b = new Int8Array(81), sq = (3 + (rnd() * 3 | 0)) * 9 + 1 + (rnd() * 7 | 0); b[sq] = -pick([1, 1, 2, 3, 4, 4, 5, 5, 6, 7]);
    const put = (s, k, aim) => { for (let i = 0, j = 0; i < k && j < 60; j++) { const t = pick(level ? [1, 2, 3, 4, 4, 5, 5, 6, 7] : [1, 3, 4, 4, 5, 5, 6, 7]), f = (s > 0 ? 27 : 0) + (rnd() * 54 | 0); if (b[f] || reach(b, f, sq, t * s, true) !== aim) continue; b[f] = t * s; i++; } };
    put(1, [1, 2, 3][level], true); put(-1, level === 2 ? 2 + (rnd() * 2 | 0) : level ? 1 + (rnd() * 2 | 0) : rnd() * 3 | 0, true); put(1, 1, false); put(-1, 1 + (rnd() * 2 | 0), false); if (!sane(b)) continue;
    const me = takers(b, sq, 1).length, you = takers(b, sq, -1).length, { n, hid } = full(b, sq);
    if (level === 0 ? me !== 1 || hid : level === 1 ? me !== 2 || !you || hid : me < 1 || !you || n < 4 || !hid) continue;
    const r = best(b, sq, 1); if (Math.sign(r.v) !== want) continue;
    if (deep && Math.sign(best(b, sq, 1, new Set([...takers(b, sq, 1), ...takers(b, sq, -1)])).v) === want) continue;
    return { b, sq, ans: want, ...r };
  }
}
// 1回分(10問)の答えの順番: 3つの答えが、どれも3回か4回
function order(rnd = Math.random) { const a = [1, 1, 1, 0, 0, 0, -1, -1, -1, [1, 0, -1][rnd() * 3 | 0]]; for (let i = a.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }
const sign = n => n > 0 ? `＋${n}` : n < 0 ? `−${-n}` : '0';
const text = m => `${mark(m.s)}${NAME[m.t]}で${NAME[m.cap]}を取る（${sign(POINT[m.cap] * m.s)}）`;
const after = (q, k) => q.line.slice(0, k).reduce((b, m) => take(b, m.f, q.sq), q.b); // k 回取り合ったあとの盤
// 終わりの説明
function why(q) {
  const last = q.line[q.line.length - 1], n = mark(-last.s), same = x => q.all.some(y => y[0] !== x[0] && q.b[y[0]] === q.b[x[0]] && Math.sign(y[1]) !== Math.sign(x[1])), piece = l => [...new Set(l.map(x => (same(x) ? place(x[0]) + 'の' : '') + NAME[q.b[x[0]]]))].join('や'), zero = piece(q.all.filter(x => !x[1])), minus = piece(q.all.filter(x => x[1] < 0));
  const out = [q.more ? `このあと${n}は、取り返しても得にならないので、やめます。` : `このあと、${n}は取り返せません。`, q.ans ? `合わせて${Math.abs(q.v)}点の${q.ans > 0 ? '得です。' : '損です。ここは、取らないのがよい所です。'}` : '合わせて0点で、損も得もありません。'];
  if (q.ans > 0 && zero) out.push(`${zero}で先に取ると、得が消えてしまいます。`); if (q.ans >= 0 && minus) out.push(`${minus}で先に取ると、損になります。`); if (out.length > 2) out.push('取る順番も大切です。');
  return out;
}
// 保存: { best: [やさしい, ふつう, むずかしい] の正解の数 }
function readTrade(t) { let s = null; try { s = JSON.parse(t); } catch (e) {} const b = s && Array.isArray(s.best) ? s.best : []; return { best: LEVELS.map((_, i) => Number.isInteger(b[i]) && b[i] > 0 && b[i] <= TEN ? b[i] : 0) }; }
const api = { NAME, POINT, TEN, LEVELS, ANS, place, reach, takers, best, full, sane, build, order, text, after, why, sign, readTrade };
if (isNode) module.exports = api; else root.ShogiTrade = api;
})(this);
