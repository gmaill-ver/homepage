// 将棋のルールとコンピュータの思考。画面(index.html)と Web Worker、テスト(node)で共用する。
(function (root) {
'use strict';
// 駒: 1歩 2香 3桂 4銀 5金 6角 7飛 8玉 / 成りは+8(と9 成香10 成桂11 成銀12 馬14 龍15)。先手は正、後手は負。
// マス: r*9+c (r=0 が後手側の一段目、c=0 が9筋)
const DIRS = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
const GOLD = [0,1,2,3,4,6];
const STEP = {1:[1],4:[0,1,2,5,7],5:GOLD,8:[0,1,2,3,4,5,6,7],9:GOLD,10:GOLD,11:GOLD,12:GOLD,14:[1,3,4,6],15:[0,2,5,7]};
const SLIDE = {2:[1],6:[0,2,5,7],7:[1,3,4,6],14:[0,2,5,7],15:[1,3,4,6]};
const FLIP = [5,6,7,3,4,0,1,2]; // 後手から見た方向
const stepT = [[], []], slideT = [[], []], stepM = [[], []], slideM = [[], []];
for (let s = 0; s < 2; s++) for (let t = 1; t < 16; t++) {
  const conv = d => s ? FLIP[d] : d;
  stepT[s][t] = (STEP[t] || []).map(conv); slideT[s][t] = (SLIDE[t] || []).map(conv);
  stepM[s][t] = stepT[s][t].reduce((m, d) => m | 1 << d, 0);
  slideM[s][t] = slideT[s][t].reduce((m, d) => m | 1 << d, 0);
}
const RAY = [];
for (let sq = 0; sq < 81; sq++) {
  RAY[sq] = DIRS.map(([dr, dc]) => {
    const a = []; let r = (sq / 9 | 0) + dr, c = sq % 9 + dc;
    while (r >= 0 && r < 9 && c >= 0 && c < 9) { a.push(r * 9 + c); r += dr; c += dc; }
    return a;
  });
}
// 駒ごと・マスごとの行き先(1マスの動き)と、すべる道。毎回計算しないように、先に全部作っておく。[側][駒][マス]
const HOP = [0, 1].map(s => Array.from({ length: 16 }, (_, t) => Array.from({ length: 81 }, (_, f) => (stepT[s][t] || []).filter(d => RAY[f][d].length).map(d => RAY[f][d][0]))));
const RUN = [0, 1].map(s => Array.from({ length: 16 }, (_, t) => Array.from({ length: 81 }, (_, f) => (slideT[s][t] || []).map(d => RAY[f][d]).filter(a => a.length))));
// LINED[玉][マス]: たて・よこ・ななめ・桂馬の位置にあるか(王手になりうるマス)
const LINED = RAY.map((rays, k) => {
  const a = new Uint8Array(81); rays.forEach(ray => ray.forEach(t => { a[t] = 1; }));
  for (let t = 0; t < 81; t++) if (Math.abs((t / 9 | 0) - (k / 9 | 0)) === 2 && Math.abs(t % 9 - k % 9) === 1) a[t] = 1;
  return a;
});
// 乱数は固定の種(同じ局面は毎回同じ値)
let seed = 2463534242;
const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return seed | 0; };
const Z = [0, 1].map(() => ({
  b: Array.from({ length: 31 * 81 }, rnd), h: Array.from({ length: 2 * 8 * 19 }, rnd), side: rnd()
}));

const sideIdx = p => p > 0 ? 0 : 1;
const rankOf = (sq, side) => side > 0 ? (sq / 9 | 0) : 8 - (sq / 9 | 0); // 敵陣の奥が0

// 駒落ち: 上手(盤の上側・後手の位置)から外すマス。駒落ちは上手が先に指す
const HANDICAPS = [
  { name: '平手', off: [] }, { name: '香落ち', off: [8] }, { name: '角落ち', off: [16] }, { name: '飛車落ち', off: [10] },
  { name: '飛香落ち', off: [10, 8] }, { name: '二枚落ち', off: [10, 16] }, { name: '四枚落ち', off: [10, 16, 0, 8] },
  { name: '六枚落ち', off: [10, 16, 0, 8, 1, 7] },
  // ここから下は後から足したもの。保存や通信は番号で覚えているので、順番を変えない
  { name: '五枚落ち', off: [10, 16, 0, 8, 1] }, { name: '八枚落ち', off: [10, 16, 0, 8, 1, 7, 2, 6] }, { name: '十枚落ち', off: [10, 16, 0, 8, 1, 7, 2, 6, 3, 5] }
];

class Game {
  constructor(handicap = 0) {
    this.board = new Int8Array(81);
    this.hand = [new Int8Array(8), new Int8Array(8)];
    const back = [2,3,4,5,8,5,4,3,2];
    for (let c = 0; c < 9; c++) {
      this.board[c] = -back[c]; this.board[72 + c] = back[c];
      this.board[18 + c] = -1; this.board[54 + c] = 1;
    }
    this.board[10] = -7; this.board[16] = -6; this.board[64] = 6; this.board[70] = 7;
    for (const sq of HANDICAPS[handicap].off) this.board[sq] = 0;
    this.side = handicap ? -1 : 1;
    this.king = [76, 4];
    this.h1 = 0; this.h2 = 0;
    for (let sq = 0; sq < 81; sq++) if (this.board[sq]) this.xorBoard(this.board[sq], sq);
    this.keys = [this.key()]; this.checks = [false]; this.stack = [];
  }
  xorBoard(p, sq) { const i = (p + 15) * 81 + sq; this.h1 ^= Z[0].b[i]; this.h2 ^= Z[1].b[i]; }
  xorHand(s, t, n) { const i = (s * 8 + t) * 19 + n; this.h1 ^= Z[0].h[i]; this.h2 ^= Z[1].h[i]; }
  key() { return this.h1 + ',' + this.h2; }

  attacked(sq, by) {
    const s = by > 0 ? 0 : 1, b = this.board;
    for (let d = 0; d < 8; d++) {
      const ray = RAY[sq][d], back = 7 - d; // 相手の駒がこちらへ来る向き
      for (let i = 0; i < ray.length; i++) {
        const p = b[ray[i]];
        if (!p) continue;
        if (p * by > 0) {
          const t = p * by;
          if (i === 0 && (stepM[s][t] >> back & 1)) return true;
          if (slideM[s][t] >> back & 1) return true;
        }
        break;
      }
    }
    const r = (sq / 9 | 0) + 2 * by, c = sq % 9;
    if (r >= 0 && r < 9) {
      if (c > 0 && b[r * 9 + c - 1] === 3 * by) return true;
      if (c < 8 && b[r * 9 + c + 1] === 3 * by) return true;
    }
    return false;
  }
  inCheck(side = this.side) { const k = this.king[side > 0 ? 0 : 1]; return k >= 0 && this.attacked(k, -side); } // 詰将棋の攻方は玉なし(-1)

  // 手は整数: 移動元(0-80、打つ手は81+駒) | 移動先<<7 | 成り<<14
  pseudo(capturesOnly, noDrops) {
    const out = [], b = this.board, side = this.side, s = side > 0 ? 0 : 1;
    const add = (f, t, type) => {
      const rf = rankOf(f, side), rt = rankOf(t, side);
      const can = type <= 7 && type !== 5 && (rf < 3 || rt < 3);
      const dead = ((type === 1 || type === 2) && rt === 0) || (type === 3 && rt < 2);
      if (can) out.push(f | t << 7 | 1 << 14);
      if (!dead) out.push(f | t << 7);
    };
    for (let f = 0; f < 81; f++) {
      const p = b[f];
      if (p * side <= 0) continue;
      const type = p * side;
      const hop = HOP[s][type][f], run = RUN[s][type][f];
      for (let i = 0; i < hop.length; i++) {
        const q = b[hop[i]] * side;
        if (q < 0 || (!q && !capturesOnly)) add(f, hop[i], type);
      }
      for (let j = 0; j < run.length; j++) {
        const ray = run[j];
        for (let i = 0; i < ray.length; i++) {
          const t = ray[i], q = b[t] * side;
          if (q > 0) break;
          if (q < 0 || !capturesOnly) add(f, t, type);
          if (q) break;
        }
      }
      if (type === 3) {
        const r = (f / 9 | 0) - 2 * side, c = f % 9;
        if (r >= 0 && r < 9) for (const dc of [-1, 1]) {
          if (c + dc < 0 || c + dc > 8) continue;
          const t = r * 9 + c + dc, q = b[t] * side;
          if (q < 0 || (!q && !capturesOnly)) add(f, t, 3);
        }
      }
    }
    if (capturesOnly || noDrops) return out;
    const h = this.hand[s];
    let pawnFiles = 0;
    if (h[1]) for (let sq = 0; sq < 81; sq++) if (b[sq] === side) pawnFiles |= 1 << sq % 9;
    for (let type = 1; type <= 7; type++) {
      if (!h[type]) continue;
      for (let t = 0; t < 81; t++) {
        if (b[t]) continue;
        const rt = rankOf(t, side);
        if ((type <= 2 && rt === 0) || (type === 3 && rt < 2)) continue;
        if (type === 1 && (pawnFiles >> t % 9 & 1)) continue; // 二歩
        out.push((81 + type) | t << 7);
      }
    }
    return out;
  }

  make(m) {
    const f = m & 127, t = m >> 7 & 127, pr = m >> 14, b = this.board, side = this.side, s = side > 0 ? 0 : 1;
    const cap = b[t];
    this.stack.push([m, cap, this.h1, this.h2]);
    if (f > 80) {
      const type = f - 81;
      this.xorHand(s, type, this.hand[s][type]--);
      b[t] = type * side; this.xorBoard(b[t], t);
    } else {
      const p = b[f];
      this.xorBoard(p, f); b[f] = 0;
      if (cap) {
        this.xorBoard(cap, t);
        const type = Math.abs(cap) & 7 || 8;
        if (type < 8) this.xorHand(s, type, ++this.hand[s][type]);
      }
      b[t] = pr ? p + 8 * side : p; this.xorBoard(b[t], t);
      if (p * side === 8) this.king[s] = t;
    }
    this.side = -side;
    this.h1 ^= Z[0].side; this.h2 ^= Z[1].side;
  }
  unmake() {
    const [m, cap, h1, h2] = this.stack.pop();
    const f = m & 127, t = m >> 7 & 127, pr = m >> 14, b = this.board;
    this.side = -this.side;
    const side = this.side, s = side > 0 ? 0 : 1;
    if (f > 80) { this.hand[s][f - 81]++; b[t] = 0; }
    else {
      const p = pr ? b[t] - 8 * side : b[t];
      b[f] = p; b[t] = cap;
      if (cap) { const type = Math.abs(cap) & 7; if (type) this.hand[s][type]--; }
      if (p * side === 8) this.king[s] = f;
    }
    this.h1 = h1; this.h2 = h2;
  }

  // 指した後に自玉が取られないか。打ち歩詰めも除く
  isLegal(m) {
    const side = this.side;
    this.make(m);
    let ok = !this.inCheck(side);
    if (ok && (m & 127) === 82 && this.inCheck()) ok = this.hasLegal();
    this.unmake();
    return ok;
  }
  legal() { return this.pseudo().filter(m => this.isLegal(m)); }
  hasLegal() { return this.pseudo().some(m => this.isLegal(m)); }

  // 王手になる手だけ(打ち歩詰めだけは調べていない)。詰みをさがす時に、全部の手を試すより速い
  checkMoves() {
    const side = this.side, s = side > 0 ? 0 : 1, b = this.board, k = this.king[1 - s], h = this.hand[s], out = [];
    if (k < 0) return out;
    const near = LINED[k], safe = this.king[s] < 0 ? () => true : () => !this.inCheck(side);
    for (const m of this.pseudo(false, true)) {
      if (!near[m >> 7 & 127] && !near[m & 127]) continue;
      this.make(m);
      if (this.inCheck() && safe()) out.push(m);
      this.unmake();
    }
    const drop = (type, t) => {
      if (b[t]) return;
      if (type === 1) for (let q = t % 9; q < 81; q += 9) if (b[q] === side) return; // 二歩
      const rt = rankOf(t, side);
      if ((type <= 2 && rt === 0) || (type === 3 && rt < 2)) return;
      const m = 81 + type | t << 7;
      this.make(m); const ok = safe(); this.unmake();
      if (ok) out.push(m);
    };
    for (let type = 1; type <= 7; type++) {
      if (!h[type]) continue;
      if (type === 3) { const r = (k / 9 | 0) + 2 * side, c = k % 9; if (r >= 0 && r < 9) { if (c > 0) drop(3, r * 9 + c - 1); if (c < 8) drop(3, r * 9 + c + 1); } continue; }
      for (let d = 0; d < 8; d++) {
        const ray = RAY[k][7 - d];
        if (stepM[s][type] >> d & 1) { if (ray.length) drop(type, ray[0]); }
        else if (slideM[s][type] >> d & 1) for (const t of ray) { if (b[t]) break; drop(type, t); }
      }
    }
    return out;
  }
  // 王手をされている時の、指せる手の全部(legal と同じ手。順番だけちがう)
  evasions() {
    const side = this.side, s = side > 0 ? 0 : 1, b = this.board, k = this.king[s], out = [], go = new Set(), gap = [];
    let n = 0;
    for (let d = 0; d < 8; d++) {
      const ray = RAY[k][d], back = 7 - d;
      for (let i = 0; i < ray.length; i++) {
        const p = b[ray[i]] * side;
        if (!p) continue;
        if (p < 0 && ((i === 0 && (stepM[1 - s][-p] >> back & 1)) || (slideM[1 - s][-p] >> back & 1))) { n++; go.add(ray[i]); for (let j = 0; j < i; j++) { go.add(ray[j]); gap.push(ray[j]); } }
        break;
      }
    }
    const r = (k / 9 | 0) - 2 * side, c = k % 9;
    if (r >= 0 && r < 9) for (const q of [c - 1, c + 1]) if (q >= 0 && q < 9 && b[r * 9 + q] === -3 * side) { n++; go.add(r * 9 + q); }
    for (const m of this.pseudo(false, true)) if (((m & 127) === k || (n === 1 && go.has(m >> 7 & 127))) && this.isLegal(m)) out.push(m);
    if (n === 1) for (const t of gap) for (let type = 1; type <= 7; type++) {
      if (!this.hand[s][type]) continue;
      const rt = rankOf(t, side);
      if ((type <= 2 && rt === 0) || (type === 3 && rt < 2)) continue;
      if (type === 1) { let two = false; for (let q = t % 9; q < 81; q += 9) if (b[q] === side) two = true; if (two) continue; }
      const m = 81 + type | t << 7;
      if (this.isLegal(m)) out.push(m);
    }
    return out;
  }

  // 対局で実際に指す(千日手の判定用に記録を残す)
  play(m) { this.make(m); this.keys.push(this.key()); this.checks.push(this.inCheck()); }

  // null=対局中 / {winner: 1|-1|0, reason}
  result() {
    if (!this.hasLegal()) return { winner: -this.side, reason: this.inCheck() ? '詰み' : '指す手がない' };
    const k = this.keys[this.keys.length - 1];
    const at = [];
    this.keys.forEach((x, i) => { if (x === k) at.push(i); });
    if (at.length >= 4) {
      // 繰り返しの間ずっと王手をしていた側は反則負け
      const from = at[0], last = this.keys.length - 1;
      for (const parity of [0, 1]) {
        let all = true, n = 0;
        for (let i = last - parity; i > from; i -= 2) { n++; if (!this.checks[i]) all = false; }
        if (all && n) {
          const checker = parity === 0 ? -this.side : this.side;
          return { winner: -checker, reason: '連続王手の千日手' };
        }
      }
      return { winner: 0, reason: '千日手' };
    }
    return null;
  }
}

/* ---- 詰みをさがす ---- */
// 王手だけを続けて n 手以内(奇数)で必ず詰むか。memo は覚え書き、left.n は調べる局面の数の残り(無くなったら「詰まない」とみなす)
const memoKey = g => (g.h1 >>> 0) * 2097152 + (g.h2 & 2097151);
function canMate(g, n, memo, left) {
  const key = memoKey(g), e = memo.get(key); // 正=その手数で詰む / 負=その手数では詰まない
  if (e !== undefined) { if (e > 0 && e <= n) return true; if (e < 0 && -e >= n) return false; if (e > n) return false; }
  if (left && --left.n < 0) return false;
  const y = (n > 2 && canMate(g, n - 2, memo, left)) || mateMoves(g, n, 1, memo, left).length > 0; // 短い詰みから調べる
  if (y ? !(memo.get(key) > 0) : !left || left.n >= 0) memo.set(key, y ? n : -n);
  return y;
}
// n 手以内で必ず詰む手。limit 個見つかったらやめる
function mateMoves(g, n, limit = Infinity, memo = new Map(), left = null) {
  const out = [];
  for (const m of g.checkMoves()) {
    g.make(m);
    const replies = g.evasions();
    // 歩を打って詰ますのは反則
    const ok = replies.length ? n > 1 && replies.every(r => { g.make(r); const y = canMate(g, n - 2, memo, left); g.unmake(); return y; }) : (m & 127) !== 82;
    g.unmake();
    if (ok && out.push(m) >= limit) break;
    if (left && left.n < 0) break;
  }
  return out;
}
// 短い詰みから順にさがす。{ move, n } か null
function findMate(g, max, nodes = Infinity, memo = new Map()) {
  const left = nodes < Infinity ? { n: nodes } : null;
  for (let n = 1; n <= max; n += 2) { const m = mateMoves(g, n, 1, memo, left)[0]; if (m) return { move: m, n }; if (left && left.n < 0) break; }
  return null;
}

/* ---- 思考 ---- */
const VAL = [0, 90, 315, 405, 495, 540, 855, 990, 0, 540, 530, 530, 520, 0, 1100, 1300];
const HANDVAL = [0, 105, 355, 455, 570, 640, 990, 1140];
const MATE = 1000000;

// 2つのマスの近さ(王様の歩数)
const DIST = new Uint8Array(81 * 81);
for (let a = 0; a < 81; a++) for (let b = 0; b < 81; b++) DIST[a * 81 + b] = Math.max(Math.abs((a / 9 | 0) - (b / 9 | 0)), Math.abs(a % 9 - b % 9));
function evaluate(g) {
  const b = g.board, k0 = g.king[0], k1 = g.king[1];
  let v = 0;
  for (let sq = 0; sq < 81; sq++) {
    const p = b[sq];
    if (!p) continue;
    const s = p > 0 ? 0 : 1, sign = p > 0 ? 1 : -1, t = p * sign;
    const r = sq / 9 | 0, c = sq % 9, adv = p > 0 ? 8 - r : r;
    let x = VAL[t];
    if (t === 8) {
      x += adv <= 1 ? 40 - Math.abs(c - 4) * -12 : -adv * 30; // 玉は下段の端寄り
    } else {
      const own = DIST[(s ? k1 : k0) * 81 + sq];
      const opp = DIST[(s ? k0 : k1) * 81 + sq];
      if ((t === 5 || t === 4 || (t >= 9 && t <= 12)) && own <= 2) x += own === 1 ? 45 : 25; // 守り
      if (opp <= 3) x += (4 - opp) * 14; // 敵玉に迫る
      if (t === 1 || t === 4 || t === 3) x += adv * 4;
      if (t === 7 || t === 6) x += (adv >= 6 ? 40 : 0);
    }
    v += sign * x;
  }
  for (let t = 1; t <= 7; t++) v += HANDVAL[t] * (g.hand[0][t] - g.hand[1][t]);
  return v * g.side + 15;
}

// 玉の近くの攻め駒をまとめて数える形勢判断(plus の時だけ)。攻め駒が2枚、3枚と集まるほど急に危なくなる
const FORCE = [0, 1, 1, 2, 3, 3, 2, 3, 0, 3, 3, 3, 3, 0, 4, 5]; // 玉のそばにいる時の攻めの力
function danger(g) {
  const b = g.board, k0 = g.king[0] * 81, k1 = g.king[1] * 81;
  let a0 = 0, a1 = 0; // 先手玉・後手玉への攻め
  for (let sq = 0; sq < 81; sq++) {
    const p = b[sq];
    if (p > 0) { const d = DIST[k1 + sq]; if (d <= 2) a1 += FORCE[p] * (d === 1 ? 3 : 2); }
    else if (p < 0) { const d = DIST[k0 + sq]; if (d <= 2) a0 += FORCE[-p] * (d === 1 ? 3 : 2); }
  }
  const h0 = g.hand[0], h1 = g.hand[1], hand = h => Math.min(8, h[3] + 2 * h[4] + 2 * h[5] + 2 * h[6] + 3 * h[7]);
  if (a1) a1 += hand(h0); if (a0) a0 += hand(h1);
  return (Math.min(a1 * a1, 900) - Math.min(a0 * a0, 900)) * g.side * .8;
}

// evaluate と danger の合計を、1回の見まわりで出す(答えは同じ)。駒とマス、駒と玉の近さごとの点を、先に表にしておく
const SPOT = new Int16Array(31 * 81), NEAR0 = new Int16Array(31 * 9), NEAR1 = new Int16Array(31 * 9), HIT0 = new Uint8Array(31 * 9), HIT1 = new Uint8Array(31 * 9);
for (let p = -15; p < 16; p++) {
  if (!p || !VAL[Math.abs(p)] && Math.abs(p) !== 8) continue;
  const t = Math.abs(p), sign = p > 0 ? 1 : -1, k = p + 15;
  for (let sq = 0; sq < 81; sq++) {
    const r = sq / 9 | 0, adv = p > 0 ? 8 - r : r;
    SPOT[k * 81 + sq] = sign * (VAL[t] + (t === 8 ? (adv <= 1 ? 40 + Math.abs(sq % 9 - 4) * 12 : -adv * 30) : (t === 1 || t === 4 || t === 3 ? adv * 4 : 0) + ((t === 7 || t === 6) && adv >= 6 ? 40 : 0)));
  }
  if (t === 8) continue;
  for (let d = 0; d < 9; d++) {
    const own = (t === 5 || t === 4 || (t >= 9 && t <= 12)) && d <= 2 ? (d === 1 ? 45 : 25) : 0, opp = d <= 3 ? (4 - d) * 14 : 0;
    NEAR0[k * 9 + d] = sign * (p > 0 ? own : opp); NEAR1[k * 9 + d] = sign * (p > 0 ? opp : own); // 先手玉・後手玉との近さ
    if (d <= 2) (p > 0 ? HIT1 : HIT0)[k * 9 + d] = FORCE[t] * (d === 1 ? 3 : 2);
  }
}
function evaluatePlus(g) {
  const b = g.board, k0 = g.king[0] * 81, k1 = g.king[1] * 81, h0 = g.hand[0], h1 = g.hand[1];
  let v = 0, a0 = 0, a1 = 0;
  for (let sq = 0; sq < 81; sq++) {
    const p = b[sq];
    if (!p) continue;
    const k = (p + 15) * 9, i = k + DIST[k0 + sq], j = k + DIST[k1 + sq];
    v += SPOT[k * 9 + sq] + NEAR0[i] + NEAR1[j]; a0 += HIT0[i]; a1 += HIT1[j];
  }
  for (let t = 1; t <= 7; t++) v += HANDVAL[t] * (h0[t] - h1[t]);
  if (a1) a1 += Math.min(8, h0[3] + 2 * (h0[4] + h0[5] + h0[6]) + 3 * h0[7]);
  if (a0) a0 += Math.min(8, h1[3] + 2 * (h1[4] + h1[5] + h1[6]) + 3 * h1[7]);
  return v * g.side + 15 + (Math.min(a1 * a1, 900) - Math.min(a0 * a0, 900)) * g.side * .8;
}

function think(g, { ms = 1000, maxDepth = 32, noise = 0, random = 0, shallow = 0, plus = false, pv = false, skip = null } = {}) {
  if (shallow && maxDepth > 1 && Math.random() < shallow) maxDepth--; // ときどき1手浅く読む(強さの段差をなめらかにする)
  if (random && Math.random() < random) {
    const all = g.legal();
    if (all.length) return { move: all[Math.random() * all.length | 0], depth: 0, score: 0 };
  }
  const tt = new Map(), killers = [], hist = new Int32Array(1 << 15);
  const deadline = Date.now() + ms;
  const seen = new Set(g.keys.slice(0, -1)), seenAt = new Set([...seen].map(k => +k.split(',')[0])); // 文字を作る前に、数字だけで大まかに調べる
  const again = () => seenAt.has(g.h1) && seen.has(g.key()), score_ = plus ? () => evaluatePlus(g) : () => evaluate(g);
  // 詰みを先にさがす(王手の連続だけを、決まった局面の数まで)
  const mateMemo = new Map();
  if (plus) { const x = findMate(g, 9, 4000, mateMemo); if (x && !(skip && skip.includes(x.move))) return { move: x.move, depth: x.n, score: MATE - x.n, ...(pv ? { pv: matePath(g, x.n) } : {}) }; }
  let nodes = 0, stop = false, limit = false;
  const timeUp = () => { if ((++nodes & 1023) === 0 && limit && Date.now() > deadline) stop = true; return stop; };

  function order(moves, first, ply) {
    const b = g.board, k = killers[ply] || [];
    // 点と番号を1つの数にまとめて並べる(同じ点なら元の順)。何十万回も通るので、配列の配列を作らない
    const len = moves.length, sc = new Float64Array(len), out = new Array(len);
    for (let i = 0; i < len; i++) {
      const m = moves[i], f = m & 127, cap = Math.abs(b[m >> 7 & 127]);
      let s = 0;
      if (m === first) s = 1e9;
      else {
        if (cap) s = 100000 + VAL[cap] * 10 - (f > 80 ? 0 : VAL[Math.abs(b[f])] / 10 | 0);
        if (m >> 14) s += 50000;
        if (!s) s = m === k[0] ? 40000 : m === k[1] ? 39000 : Math.min(hist[m & 32767], 30000);
      }
      sc[i] = s * 1024 + 1023 - i;
    }
    sc.sort();
    for (let i = 0; i < len; i++) out[i] = moves[1023 - sc[len - 1 - i] % 1024];
    return out;
  }

  function quiesce(alpha, beta, ply, depth) {
    if (timeUp()) return 0;
    const stand = score_();
    if (stand >= beta) return stand;
    if (stand > alpha) alpha = stand;
    if (depth <= 0) return alpha;
    const side = g.side;
    for (const m of order(g.pseudo(true), 0, ply)) {
      const cap = Math.abs(g.board[m >> 7 & 127]);
      if (stand + VAL[cap] * 2 + 250 < alpha) continue;
      if (plus && !(m >> 14) && VAL[Math.abs(g.board[m & 127])] > VAL[cap] + 150 && g.attacked(m >> 7 & 127, -side)) continue; // 高い駒で、守られている安い駒を取る手は読まない
      g.make(m);
      if (g.inCheck(side)) { g.unmake(); continue; }
      const v = -quiesce(-beta, -alpha, ply + 1, depth - 1);
      g.unmake();
      if (stop) return 0;
      if (v >= beta) return v;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }

  function search(depth, alpha, beta, ply, canNull) {
    if (timeUp()) return 0;
    const key = g.h1, check = g.inCheck();
    if (check && ply < 20) depth++;
    if (depth <= 0) return quiesce(alpha, beta, ply, 6);
    const e = tt.get(key);
    let first = 0;
    if (e && e.h2 === g.h2) {
      first = e.move;
      if (e.depth >= depth && (e.flag === 0 || (e.flag === 1 && e.v >= beta) || (e.flag === -1 && e.v <= alpha))) return e.v;
    }
    if (canNull && !check && depth >= 3 && score_() >= beta) {
      g.side = -g.side; g.h1 ^= Z[0].side; g.h2 ^= Z[1].side;
      const v = -search(depth - 3, -beta, -beta + 1, ply + 1, false);
      g.side = -g.side; g.h1 ^= Z[0].side; g.h2 ^= Z[1].side;
      if (stop) return 0;
      if (v >= beta) return beta;
    }
    const side = g.side, a0 = alpha;
    let best = -Infinity, bestMove = 0, n = 0;
    // 残りが浅く、形勢が大きく足りない時は、静かな手を読まない
    const dim = plus && !check && depth <= 2 && Math.abs(alpha) < MATE / 2 && score_() + (depth === 1 ? 350 : 700) <= alpha;
    for (const m of order(plus && check ? g.evasions() : g.pseudo(), first, ply)) {
      const quiet = !g.board[m >> 7 & 127] && !(m >> 14);
      g.make(m);
      if (g.inCheck(side)) { g.unmake(); continue; }
      if ((m & 127) === 82 && g.inCheck() && !g.hasLegal()) { g.unmake(); continue; } // 打ち歩詰め
      n++;
      if (dim && n > 1 && quiet && !g.inCheck()) { g.unmake(); if (best === -Infinity) best = alpha; continue; }
      let v;
      if (again()) v = 0;
      else {
        const red = depth >= 3 && n > (plus ? 4 : 6) && quiet && !check ? (plus ? Math.min(depth - 2, 1 + (n > 12) + (n > 40 && depth > 4)) : n > 20 ? 2 : 1) : 0;
        if (n === 1) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
        else {
          v = -search(depth - 1 - red, -alpha - 1, -alpha, ply + 1, true);
          if (v > alpha && (red || v < beta)) v = -search(depth - 1, -beta, -alpha, ply + 1, true);
        }
      }
      g.unmake();
      if (stop) return 0;
      if (v > best) { best = v; bestMove = m; }
      if (v > alpha) alpha = v;
      if (alpha >= beta) {
        if (quiet) { const k = killers[ply] || (killers[ply] = [0, 0]); if (k[0] !== m) { k[1] = k[0]; k[0] = m; } hist[m & 32767] += depth * depth; }
        break;
      }
    }
    if (!n) return -MATE + ply;
    if (tt.size > 400000) tt.clear();
    tt.set(key, { h2: g.h2, depth, v: best, move: bestMove, flag: best >= beta ? 1 : best <= a0 ? -1 : 0 });
    return best;
  }

  let moves = g.legal();
  if (skip) moves = moves.filter(m => !skip.includes(m)); // 候補の手: もう出した手を除いて、その次をさがす
  if (!moves.length) return { move: 0, depth: 0, score: -MATE };
  let best = moves[0], score = 0, reached = 0;
  let scored = [];
  const lost = new Map(), cleared = new Set(); // 指すと詰まされる手 / 調べて大丈夫だった手
  for (let depth = 1; depth <= maxDepth; depth++) {
    let alpha = -Infinity, iterBest = 0;
    const list = [];
    for (const m of order(moves, best, 0)) {
      if (lost.has(m)) { const v = lost.get(m); list.push([v, m]); if (v > alpha) { alpha = v; iterBest = m; } continue; }
      g.make(m);
      let v;
      if (again()) v = g.inCheck() ? -MATE / 2 : 0; // 連続王手の千日手は避ける
      else if (noise) v = -search(depth - 1, -Infinity, noise - alpha, 1, true); // 揺れを足しても選ばれない手は正確に読まない
      else if (!iterBest) v = -search(depth - 1, -Infinity, -alpha, 1, true);
      else {
        v = -search(depth - 1, -alpha - 1, -alpha, 1, true);
        if (v > alpha) v = -search(depth - 1, -Infinity, -alpha, 1, true);
      }
      g.unmake();
      if (stop) break;
      list.push([v, m]);
      if (v > alpha) { alpha = v; iterBest = m; }
    }
    // 選んだ手のあとに自分の玉が詰まされるなら、その手をやめて同じ深さを選び直す
    if (plus && iterBest && alpha > -MATE / 2 && alpha < MATE / 2 && !lost.has(iterBest)) {
      if (!cleared.has(iterBest)) { g.make(iterBest); const x = findMate(g, 7, 1500, mateMemo); g.unmake(); if (x) lost.set(iterBest, x.n - MATE); else cleared.add(iterBest); }
      if (lost.has(iterBest)) { if (stop) { if (best === iterBest) best = list.filter(x => !lost.has(x[1])).sort((a, b) => b[0] - a[0]).map(x => x[1])[0] || moves.find(m => !lost.has(m)) || iterBest; break; } depth--; continue; }
    }
    if (iterBest) { best = iterBest; score = alpha; }
    if (stop) break;
    reached = depth; scored = list;
    limit = true; // 1手読みは必ず終える
    if (Math.abs(score) > MATE - 100 || Date.now() > deadline) break;
  }
  if (noise && scored.length) {
    // 弱い設定: 評価値に揺れを足して選ぶ
    best = scored.map(([v, m]) => [v + Math.random() * noise, m]).sort((a, b) => b[0] - a[0])[0][1];
  }
  const out = { move: best, depth: reached, score };
  if (pv) { // 読んだ手順(覚え書きに残っている分だけ)
    out.pv = [];
    for (let m = best; m && out.pv.length < 7 && g.pseudo().includes(m) && g.isLegal(m);) { out.pv.push(m); g.make(m); const e = tt.get(g.h1); m = e && e.h2 === g.h2 ? e.move : 0; }
    out.pv.forEach(() => g.unmake());
  }
  return out;
}
// 詰みの手順: 玉方は、いちばん長く逃げる手を選ぶ
function matePath(g, n) {
  const memo = new Map(), out = [];
  for (; n > 0; n -= 2) {
    const m = mateMoves(g, n, 1, memo)[0]; if (!m) break;
    out.push(m); g.make(m);
    let best = 0, far = 0;
    for (const r of g.evasions()) { g.make(r); let k = 1; while (k < n && !canMate(g, k, memo)) k += 2; g.unmake(); if (k > far) { far = k; best = r; } }
    if (!best) break;
    out.push(best); g.make(best); n = far + 2;
  }
  out.forEach(() => g.unmake());
  return out;
}

// 強さ 1〜100 を思考の設定にする。低いほど浅く読み、評価に揺れを足し、ときどきでたらめに指す。
// 数字は自動対局で勝率を測って決めた(10上の強さが7〜9割台で勝つ。80より上は考える時間で差を付ける)。間の強さは前後の行から比例で求める
const LEVELS = [ // 強さ, 読む深さ, 評価の揺れ, でたらめの割合, 1手浅く読む割合
  [1, 1, 1300, .65, 0], [10, 1, 800, .3, 0], [20, 1, 450, .1, 0], [30, 2, 300, .02, .5],
  [40, 2, 120, 0, 0], [50, 3, 90, 0, .45], [60, 3, 10, 0, 0], [70, 4, 0, 0, 0], [80, 5, 0, 0, 0]
];
function levelParams(n) {
  if (n > 80) return { ms: Math.round(300 * Math.pow(40, (n - 81) / 19)), maxDepth: 32, noise: 0, random: 0, shallow: 0, plus: true }; // 0.3秒〜12秒
  const i = Math.max(1, LEVELS.findIndex(l => n <= l[0])), a = LEVELS[i - 1], b = LEVELS[i], x = (n - a[0]) / (b[0] - a[0]);
  const mix = k => a[k] + (b[k] - a[k]) * x;
  // 前の行のほうが浅い時は「浅く読む割合」を1から減らしていく
  const shallow = a[1] < b[1] ? 1 + (b[4] - 1) * x : mix(4);
  return { ms: n > 60 ? 2000 : 1500, maxDepth: b[1], noise: Math.round(mix(2)), random: mix(3), shallow };
}
// 振り返り用: 先手から見た形勢(点)と、おすすめの手順。短い時間だけ読むので目安。deep は「じっくり」
function rate(g, deep = false) {
  const res = g.result();
  if (res) return { v: res.winner * MATE, best: 0, pv: [] };
  const r = think(g, { ms: deep ? 400 : 80, maxDepth: deep ? 12 : 6, plus: true, pv: true });
  return { v: r.score * g.side, best: r.move, pv: r.pv };
}
// 候補の手を、いい順に n 個。{ move, score(指す側から見た点), pv }
function candidates(g, n = 3, ms = 400) {
  const out = [];
  while (out.length < n) { const r = think(g, { ms, plus: true, pv: true, skip: out.map(x => x.move) }); if (!r.move) break; out.push({ move: r.move, score: r.score, pv: r.pv }); }
  return out.sort((a, b) => b.score - a.score); // 時間で区切って読むので、あとの手のほうが良く見えたら入れかえる
}
const api = { candidates, matePath, mateMoves, canMate, findMate, STEP, SLIDE, rate, Game, think, evaluate, danger, evaluatePlus, levelParams, HANDICAPS };
if (typeof module !== 'undefined') module.exports = api;
else root.Shogi = api;

// Web Worker として動くとき: 指し手の列を受け取り、次の手を返す
if (typeof window === 'undefined' && typeof self !== 'undefined' && typeof module === 'undefined') {
  self.onmessage = e => {
    const { id, moves, level, handicap, params, review, deep, many } = e.data, g = new Game(handicap); // params はヒント用(強さの設定とは別)
    if (review) { // 振り返り: 開始の局面から1手ずつ形勢を返す
      for (let i = 0; i <= moves.length; i++) { if (i) g.play(moves[i - 1]); self.postMessage({ id, i, ...rate(g, deep) }); }
      return;
    }
    moves.forEach(m => g.play(m));
    if (many) { self.postMessage({ id, side: g.side, list: g.result() ? [] : candidates(g, many) }); return; }
    if (!params && !handicap && level > 30 && moves.length < 12) { // 序盤は見本の手順から選ぶ
      try { if (!self.Joseki) importScripts('joseki.js'); const m = self.Joseki.bookMove(moves); if (m) { self.postMessage({ id, move: m, depth: 0, score: 0 }); return; } } catch (err) {}
    }
    self.postMessage({ id, ...think(g, params || levelParams(level)) });
  };
}
})(this);
