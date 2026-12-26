// リーチ麻雀(4人)のルール・点数計算・コンピュータの打ち方。画面とテストで共用する。
// 牌は種類の番号: 0-8 萬子, 9-17 筒子, 18-26 索子, 27東 28南 29西 30北 31白 32發 33中
(function (root) {
'use strict';
const YAOCHU = [0,8,9,17,18,26,27,28,29,30,31,32,33];
const isYao = t => t >= 27 || t % 9 === 0 || t % 9 === 8;
const counts = tiles => { const c = new Array(34).fill(0); for (const t of tiles) c[t]++; return c; };

/* ---- 向聴数 ---- */
const cache = new Map();
// 1色ぶん: 取れる (面子数, 塔子数, 雀頭の有無) の組み合わせ
function suitForms(a, seq) {
  const key = (seq ? 's' : 'h') + a.join('');
  let r = cache.get(key);
  if (r) return r;
  const found = new Set(), c = a.slice();
  (function dfs(i, m, t, p) {
    while (i < c.length && !c[i]) i++;
    if (i >= c.length) { found.add(m * 100 + t * 10 + p); return; }
    const s1 = seq && i + 1 < c.length && c[i + 1], s2 = seq && i + 2 < c.length && c[i + 2];
    if (c[i] >= 3) { c[i] -= 3; dfs(i, m + 1, t, p); c[i] += 3; }
    if (s1 && s2) { c[i]--; c[i+1]--; c[i+2]--; dfs(i, m + 1, t, p); c[i]++; c[i+1]++; c[i+2]++; }
    if (c[i] >= 2) { c[i] -= 2; if (!p) dfs(i, m, t, 1); dfs(i, m, t + 1, p); c[i] += 2; }
    if (s1) { c[i]--; c[i+1]--; dfs(i, m, t + 1, p); c[i]++; c[i+1]++; }
    if (s2) { c[i]--; c[i+2]--; dfs(i, m, t + 1, p); c[i]++; c[i+2]++; }
    const n = c[i]; c[i] = 0; dfs(i + 1, m, t, p); c[i] = n;
  })(0, 0, 0, 0);
  r = [...found].map(v => [v / 100 | 0, (v / 10 | 0) % 10, v % 10]);
  cache.set(key, r);
  return r;
}
// -1=和了, 0=テンパイ。open は鳴いた面子の数
function shanten(c, open = 0) {
  let acc = [[open, 0, 0]];
  for (const [from, len, seq] of [[0,9,1],[9,9,1],[18,9,1],[27,7,0]]) {
    const forms = suitForms(c.slice(from, from + len), seq), next = new Map();
    for (const [m, t, p] of acc) for (const [m2, t2, p2] of forms) {
      if (p && p2) continue;
      const v = [m + m2, t + t2, p + p2];
      next.set(v[0] * 100 + v[1] * 10 + v[2], v);
    }
    acc = [...next.values()];
  }
  let best = 8;
  for (const [m, t, p] of acc) best = Math.min(best, 8 - 2 * m - Math.min(t, 4 - m) - p);
  if (!open) {
    let pairs = 0, kinds = 0, yk = 0, yp = 0;
    for (let i = 0; i < 34; i++) { if (c[i]) kinds++; if (c[i] >= 2) pairs++; }
    for (const i of YAOCHU) { if (c[i]) yk++; if (c[i] >= 2) yp = 1; }
    best = Math.min(best, 6 - pairs + Math.max(0, 7 - kinds), 13 - yk - yp);
  }
  return best;
}
// テンパイしている13枚(鳴きぶんは除く)の待ち
function waits(c, open = 0) {
  const out = [];
  if (shanten(c, open) !== 0) return out;
  for (let t = 0; t < 34; t++) {
    if (c[t] >= 4) continue;
    c[t]++; if (shanten(c, open) === -1) out.push(t); c[t]--;
  }
  return out;
}

/* ---- 役と点数 ---- */
// 手を「雀頭 + 面子」に分ける全パターン
function splits(c) {
  const out = [];
  for (let p = 0; p < 34; p++) {
    if (c[p] < 2) continue;
    const a = c.slice(); a[p] -= 2;
    (function rec(i, sets) {
      while (i < 34 && !a[i]) i++;
      if (i === 34) { out.push({ pair: p, sets: sets.slice() }); return; }
      if (a[i] >= 3) { a[i] -= 3; sets.push({ k: 'pon', t: i }); rec(i, sets); sets.pop(); a[i] += 3; }
      if (i < 27 && i % 9 <= 6 && a[i+1] && a[i+2]) {
        a[i]--; a[i+1]--; a[i+2]--; sets.push({ k: 'chi', t: i }); rec(i, sets); sets.pop(); a[i]++; a[i+1]++; a[i+2]++;
      }
    })(0, []);
  }
  return out;
}
const doraOf = i => i < 27 ? i - i % 9 + (i % 9 + 1) % 9 : i < 31 ? 27 + (i - 26) % 4 : 31 + (i - 30) % 3;
const ceil100 = n => Math.ceil(n / 100) * 100;

/* x = { hand: 鳴き以外の牌(和了牌を含む), melds: [{k:'chi'|'pon'|'kan'|'ankan', t}], win, tsumo,
         riichi: 0|1|2, ippatsu, haitei, rinshan, chankan, first, seat, round, dora: [表示牌], ura: [表示牌] } */
function evaluate(x) {
  const c = counts(x.hand), melds = x.melds || [], closed = melds.every(m => m.k === 'ankan');
  const all = x.hand.concat(...melds.map(m => m.k === 'chi' ? [m.t, m.t+1, m.t+2] : new Array(m.k === 'pon' ? 3 : 4).fill(m.t)));
  if (shanten(c, melds.length) !== -1) return null;
  let dora = 0, ura = 0;
  for (const i of x.dora || []) dora += all.filter(t => t === doraOf(i)).length;
  if (x.riichi) for (const i of x.ura || []) ura += all.filter(t => t === doraOf(i)).length;

  const suits = new Set(all.filter(t => t < 27).map(t => t / 9 | 0)), honors = all.some(t => t >= 27);
  const common = [];
  if (x.riichi === 2) common.push(['ダブル立直', 2]); else if (x.riichi) common.push(['立直', 1]);
  if (x.ippatsu) common.push(['一発', 1]);
  if (x.tsumo && closed) common.push(['門前清自摸和', 1]);
  if (x.haitei && !x.rinshan) common.push(x.tsumo ? ['海底摸月', 1] : ['河底撈魚', 1]);
  if (x.rinshan) common.push(['嶺上開花', 1]);
  if (x.chankan) common.push(['槍槓', 1]);
  if (all.every(t => !isYao(t))) common.push(['断幺九', 1]);
  if (suits.size === 1) common.push(honors ? ['混一色', closed ? 3 : 2] : ['清一色', closed ? 6 : 5]);
  const allYao = all.every(isYao);

  const commonMan = [];
  if (x.first) commonMan.push([x.seat === 27 ? '天和' : '地和', 1]);
  if (all.every(t => t >= 27)) commonMan.push(['字一色', 1]);
  if (all.every(t => t < 27 && isYao(t))) commonMan.push(['清老頭', 1]);
  if (all.every(t => [19,20,21,23,25,32].includes(t))) commonMan.push(['緑一色', 1]);

  const forms = [];
  if (!melds.length) {
    if (YAOCHU.every(t => c[t]) && YAOCHU.reduce((n, t) => n + c[t], 0) === 14) forms.push({ type: 'kokushi' });
    if (c.filter(n => n === 2).length === 7) forms.push({ type: 'chiitoi' });
  }
  for (const s of splits(c)) {
    // 和了牌がどこを完成させたか
    if (s.pair === x.win) forms.push({ type: 'std', ...s, wait: 'tanki', at: -1 });
    s.sets.forEach((m, i) => {
      if (m.k === 'pon' && m.t === x.win) forms.push({ type: 'std', ...s, wait: 'shanpon', at: i });
      if (m.k === 'chi' && x.win >= m.t && x.win <= m.t + 2) {
        const pos = x.win - m.t;
        const wait = pos === 1 ? 'kanchan' : (pos === 2 && m.t % 9 === 0) || (pos === 0 && m.t % 9 === 6) ? 'penchan' : 'ryanmen';
        forms.push({ type: 'std', ...s, wait, at: i });
      }
    });
  }

  let best = null;
  for (const f of forms) {
    const yaku = common.slice(), man = commonMan.slice();
    let fu = 0;
    if (f.type === 'kokushi') man.push(['国士無双', 1]);
    else if (f.type === 'chiitoi') {
      yaku.push(['七対子', 2]); if (allYao) yaku.push(['混老頭', 2]); fu = 25;
    } else {
      const sets = f.sets.map((m, i) => ({ ...m, open: false, byRon: !x.tsumo && i === f.at }))
        .concat(melds.map(m => ({ k: m.k === 'chi' ? 'chi' : 'pon', t: m.t, kan: m.k === 'kan' || m.k === 'ankan', open: m.k !== 'ankan' })));
      const chis = sets.filter(m => m.k === 'chi').map(m => m.t), pons = sets.filter(m => m.k === 'pon');
      const yakuhai = t => (t >= 31 ? 1 : 0) + (t === x.seat ? 1 : 0) + (t === x.round ? 1 : 0);
      for (const m of pons) {
        if (m.t >= 31) yaku.push([['白','發','中'][m.t - 31], 1]);
        if (m.t === x.round) yaku.push(['場風牌', 1]);
        if (m.t === x.seat) yaku.push(['自風牌', 1]);
      }
      const pinfu = closed && chis.length === 4 && f.wait === 'ryanmen' && !yakuhai(f.pair);
      if (pinfu) yaku.push(['平和', 1]);
      if (closed) {
        const dup = Object.values(counts(chis)).reduce((n, v) => n + (v >> 1), 0);
        if (dup === 2) yaku.push(['二盃口', 3]); else if (dup === 1) yaku.push(['一盃口', 1]);
      }
      if ([0,1,2,3,4,5,6].some(n => [0,9,18].every(s => chis.includes(s + n)))) yaku.push(['三色同順', closed ? 2 : 1]);
      if ([0,9,18].some(s => [0,3,6].every(n => chis.includes(s + n)))) yaku.push(['一気通貫', closed ? 2 : 1]);
      if ([0,1,2,3,4,5,6,7,8].some(n => [0,9,18].every(s => pons.some(m => m.t === s + n)))) yaku.push(['三色同刻', 2]);
      const outside = sets.every(m => m.k === 'chi' ? (m.t % 9 === 0 || m.t % 9 === 6) : isYao(m.t)) && isYao(f.pair);
      if (outside && chis.length) yaku.push(honors ? ['混全帯幺九', closed ? 2 : 1] : ['純全帯幺九', closed ? 3 : 2]);
      if (allYao && !chis.length) yaku.push(['混老頭', 2]);
      if (pons.length === 4) yaku.push(['対々和', 2]);
      const ankou = pons.filter(m => !m.open && !m.byRon).length;
      const kans = pons.filter(m => m.kan).length;
      if (ankou === 3) yaku.push(['三暗刻', 2]);
      if (kans === 3) yaku.push(['三槓子', 2]);
      const dragons = pons.filter(m => m.t >= 31).length, winds = pons.filter(m => m.t >= 27 && m.t <= 30).length;
      if (dragons === 2 && f.pair >= 31) yaku.push(['小三元', 2]);
      if (dragons === 3) man.push(['大三元', 1]);
      if (winds === 4) man.push(['大四喜', 2]); else if (winds === 3 && f.pair >= 27 && f.pair <= 30) man.push(['小四喜', 1]);
      if (ankou === 4) man.push(['四暗刻', 1]);
      if (kans === 4) man.push(['四槓子', 1]);
      if (!melds.length && suits.size === 1 && !honors) {
        const s = [...suits][0] * 9;
        if (c[s] >= 3 && c[s+8] >= 3 && [1,2,3,4,5,6,7].every(n => c[s+n] >= 1)) man.push(['九蓮宝燈', 1]);
      }
      // 符
      if (pinfu) fu = x.tsumo ? 20 : 30;
      else {
        fu = 20 + (closed && !x.tsumo ? 10 : 0) + (x.tsumo ? 2 : 0);
        for (const m of pons) fu += (m.kan ? 8 : 2) * (isYao(m.t) ? 2 : 1) * (m.open || m.byRon ? 1 : 2);
        fu += yakuhai(f.pair) * 2;
        if (f.wait === 'tanki' || f.wait === 'kanchan' || f.wait === 'penchan') fu += 2;
        fu = Math.max(30, Math.ceil(fu / 10) * 10);
      }
    }
    const times = man.reduce((n, y) => n + y[1], 0);
    let han = 0, base, label = '', list;
    if (times) { base = 8000 * times; list = man; label = times > 1 ? times + '倍役満' : '役満'; }
    else {
      if (!yaku.length) continue;
      list = yaku.slice();
      if (dora) list.push(['ドラ', dora]);
      if (ura) list.push(['裏ドラ', ura]);
      han = list.reduce((n, y) => n + y[1], 0);
      base = fu * Math.pow(2, han + 2);
      if (han >= 13) { base = 8000; label = '数え役満'; }
      else if (han >= 11) { base = 6000; label = '三倍満'; }
      else if (han >= 8) { base = 4000; label = '倍満'; }
      else if (han >= 6) { base = 3000; label = '跳満'; }
      else if (han >= 5 || base >= 2000) { base = 2000; label = '満貫'; }
    }
    if (!best || base > best.base || (base === best.base && han * 1000 + fu > best.han * 1000 + best.fu)) best = { yaku: list, han, fu, base, label, yakuman: times };
  }
  return best;
}
// 支払い: ロンは放銃者が全額。ツモは {dealer: 親の支払い, other: 子の支払い}
function payment(base, dealer, tsumo) {
  if (!tsumo) return { total: ceil100(base * (dealer ? 6 : 4)) };
  const d = ceil100(base * 2), o = ceil100(base * (dealer ? 2 : 1));
  return { dealer: d, other: o, total: dealer ? o * 3 : d + o * 2 };
}

/* ---- 進行 ---- */
const WIN_NAME = ['東','南','西','北'];
function newMatch(rounds = 1) { return { scores: [25000,25000,25000,25000], dealer: 0, round: 0, honba: 0, sticks: 0, rounds, over: false }; }
function shuffled() {
  const a = [];
  for (let t = 0; t < 34; t++) a.push(t, t, t, t);
  for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function newHand(match, deck) {
  deck = deck || shuffled();
  const g = { match, dealer: match.dealer, round: match.round, honba: match.honba, dead: deck.slice(0, 14), wall: deck.slice(14), hands: [[],[],[],[]], melds: [[],[],[],[]],
    ponds: [[],[],[],[]], riichi: [0,0,0,0], ippatsu: [false,false,false,false], temp: [false,false,false,false], riichiFuriten: [false,false,false,false],
    kans: 0, turn: match.dealer, drawn: null, phase: 'turn', last: null, pendingRiichi: -1, rinshan: false, noCalls: true, banned: [], result: null, log: '' };
  for (let n = 0; n < 13; n++) for (let p = 0; p < 4; p++) g.hands[p].push(g.wall.pop());
  g.hands.forEach(h => h.sort((a, b) => a - b));
  draw(g);
  return g;
}
// 局の情報は配った時点のものを使う(結果画面の後ろが次の局の表示にならないように)
const seatWind = (g, p) => 27 + (p - g.dealer + 4) % 4;
const roundWind = g => 27 + (g.round / 4 | 0);
const doraIndicators = g => g.dead.slice(0, 1 + g.kans);
const uraIndicators = g => g.dead.slice(5, 6 + g.kans);
function draw(g) {
  g.drawn = g.wall.pop(); g.hands[g.turn].push(g.drawn); g.phase = 'turn';
}
const without = (hand, tiles) => { const h = hand.slice(); for (const t of tiles) h.splice(h.indexOf(t), 1); return h; };
const openCount = (g, p) => g.melds[p].length;

function score(g, p, win, tsumo, extra = {}) {
  const hand = tsumo ? g.hands[p] : g.hands[p].concat(win);
  return evaluate({ hand, melds: g.melds[p], win, tsumo, riichi: g.riichi[p], ippatsu: g.ippatsu[p],
    haitei: !g.wall.length, seat: seatWind(g, p), round: roundWind(g), dora: doraIndicators(g), ura: uraIndicators(g), ...extra });
}
const firstTurn = (g, p) => g.noCalls && g.ponds[p].length === 0;
const winOnDraw = (g, p) => score(g, p, g.drawn, true, { rinshan: g.rinshan, first: firstTurn(g, p) });

// 手番の人ができること
function actions(g) {
  const p = g.turn, hand = g.hands[p], c = counts(hand), a = { tsumo: false, riichi: [], ankan: [], kakan: [], discard: [] };
  if (g.phase !== 'turn') return a;
  if (g.drawn !== null) {
    a.tsumo = !!winOnDraw(g, p);
    if (g.kans < 4 && g.wall.length) {
      for (let t = 0; t < 34; t++) {
        if (c[t] !== 4) continue;
        if (!g.riichi[p]) a.ankan.push(t);
        else if (t === g.drawn) {
          // リーチ後の暗槓は待ちが変わらないときだけ
          const before = waits(counts(without(hand, [t])), openCount(g, p)).join();
          const after = waits(counts(hand.filter(x => x !== t)), openCount(g, p) + 1).join();
          if (before === after) a.ankan.push(t);
        }
      }
      for (const m of g.melds[p]) if (m.k === 'pon' && c[m.t] && !g.riichi[p]) a.kakan.push(m.t);
    }
  }
  a.discard = g.riichi[p] ? [g.drawn] : [...new Set(hand)].filter(t => !g.banned.includes(t));
  if (!a.discard.length) a.discard = [...new Set(hand)];
  if (!g.riichi[p] && g.melds[p].every(m => m.k === 'ankan') && g.match.scores[p] >= 1000 && g.wall.length >= 4)
    a.riichi = a.discard.filter(t => shanten(counts(without(hand, [t])), openCount(g, p)) === 0);
  return a;
}

function act(g, x) {
  const p = g.turn, a = actions(g);
  if (x.type === 'tsumo') { if (!a.tsumo) return false; return finishWin(g, p, winOnDraw(g, p), null), true; }
  if (x.type === 'ankan') {
    if (!a.ankan.includes(x.t)) return false;
    g.hands[p] = g.hands[p].filter(t => t !== x.t); g.melds[p].push({ k: 'ankan', t: x.t });
    afterKan(g); return true;
  }
  if (x.type === 'kakan') {
    if (!a.kakan.includes(x.t)) return false;
    g.hands[p] = without(g.hands[p], [x.t]).sort((m, n) => m - n);
    g.last = { t: x.t, from: p, kakan: true }; g.phase = 'react'; g.drawn = null;
    return true;
  }
  const t = x.tile;
  if (x.riichi ? !a.riichi.includes(t) : !a.discard.includes(t)) return false;
  g.hands[p] = without(g.hands[p], [t]).sort((m, n) => m - n);
  if (x.riichi) { g.riichi[p] = firstTurn(g, p) ? 2 : 1; g.pendingRiichi = p; }
  g.ippatsu[p] = !!x.riichi;
  g.ponds[p].push({ t, riichi: !!x.riichi, called: false });
  g.temp[p] = false; g.rinshan = false; g.banned = []; g.drawn = null;
  g.last = { t, from: p }; g.phase = 'react';
  return true;
}
function afterKan(g) {
  const p = g.turn;
  g.kans++; g.noCalls = false; g.ippatsu.fill(false);
  g.drawn = g.dead[13 - (g.kans - 1)]; g.wall.shift(); // 嶺上牌を引き、山の最後の1枚は王牌に回る
  g.hands[p].push(g.drawn); g.rinshan = true; g.phase = 'turn';
}
const furiten = (g, p, w) => g.temp[p] || g.riichiFuriten[p] || g.ponds[p].some(d => w.includes(d.t));

// 捨て牌(または加槓)に対して p ができること
function reactions(g, p) {
  const r = { ron: false, pon: false, kan: false, chi: [] };
  if (g.phase !== 'react' || p === g.last.from) return r;
  const { t, from, kakan } = g.last, hand = g.hands[p], c = counts(hand);
  const w = waits(counts(hand), openCount(g, p));
  if (w.includes(t) && !furiten(g, p, w)) r.ron = !!score(g, p, t, false, { chankan: !!kakan });
  if (kakan || g.riichi[p] || !g.wall.length) return r;
  r.pon = c[t] >= 2;
  r.kan = c[t] >= 3 && g.kans < 4;
  if (p === (from + 1) % 4 && t < 27) {
    for (let s = t - 2; s <= t; s++) {
      if (s < 0 || (s / 9 | 0) !== (t / 9 | 0) || s % 9 > 6) continue;
      const need = [s, s+1, s+2].filter(v => v !== t);
      if (!need.every(v => c[v])) continue;
      // 喰い替えで捨てる牌がなくなる鳴きはできない
      if (without(hand, need).some(v => !kuikae('chi', s, t).includes(v))) r.chi.push(s);
    }
  }
  return r;
}
function kuikae(k, s, t) {
  if (k !== 'chi') return [t];
  const out = [t];
  if (t === s && s % 9 < 6) out.push(s + 3);
  if (t === s + 2 && s % 9 > 0) out.push(s - 1);
  return out;
}
// choices[p] = null | {type:'ron'|'pon'|'kan'|'chi', s}
function resolve(g, choices) {
  const { t, from, kakan } = g.last, order = [1,2,3].map(i => (from + i) % 4);
  const can = order.map(p => reactions(g, p));
  // ロン(同時なら放銃者に近い人)
  for (let i = 0; i < 3; i++) {
    const p = order[i];
    if (choices[p] && choices[p].type === 'ron' && can[i].ron) {
      if (g.pendingRiichi === from) g.pendingRiichi = -1;
      return finishWin(g, p, score(g, p, t, false, { chankan: !!kakan }), from);
    }
  }
  // 見逃し
  order.forEach(p => {
    if (waits(counts(g.hands[p]), openCount(g, p)).includes(t)) { g.temp[p] = true; if (g.riichi[p]) g.riichiFuriten[p] = true; }
  });
  if (kakan) {
    g.melds[from].find(m => m.k === 'pon' && m.t === t).k = 'kan';
    g.turn = from; return afterKan(g);
  }
  if (g.pendingRiichi >= 0) { g.match.scores[g.pendingRiichi] -= 1000; g.match.sticks++; g.pendingRiichi = -1; }
  const call = order.find((p, i) => choices[p] && ((choices[p].type === 'pon' && can[i].pon) || (choices[p].type === 'kan' && can[i].kan)))
    ?? order.find((p, i) => choices[p] && choices[p].type === 'chi' && can[i].chi.includes(choices[p].s));
  if (call !== undefined) {
    const k = choices[call].type, s = choices[call].s;
    g.ponds[from][g.ponds[from].length - 1].called = true;
    g.noCalls = false; g.ippatsu.fill(false); g.turn = call;
    if (k === 'chi') { g.hands[call] = without(g.hands[call], [s, s+1, s+2].filter(v => v !== t)); g.melds[call].push({ k, t: s, got: t, from }); }
    else { g.hands[call] = without(g.hands[call], new Array(k === 'pon' ? 2 : 3).fill(t)); g.melds[call].push({ k, t, got: t, from }); }
    if (k === 'kan') return afterKan(g);
    g.banned = kuikae(k, s, t); g.drawn = null; g.phase = 'turn';
    return;
  }
  if (!g.wall.length) return finishDraw(g);
  g.turn = (from + 1) % 4; draw(g);
}

function finishWin(g, p, win, from) {
  const m = g.match, dealer = p === m.dealer, pay = payment(win.base, dealer, from === null), delta = [0,0,0,0];
  if (from === null) {
    for (let q = 0; q < 4; q++) if (q !== p) delta[q] = -((q === m.dealer ? pay.dealer : pay.other) + m.honba * 100);
  } else delta[from] = -(pay.total + m.honba * 300);
  delta[p] = -delta.reduce((a, b) => a + b, 0) + m.sticks * 1000;
  m.sticks = 0;
  for (let q = 0; q < 4; q++) m.scores[q] += delta[q];
  g.phase = 'end';
  g.result = { type: 'win', winner: p, from, win, delta, points: pay.total, tile: from === null ? g.drawn : g.last.t };
  advance(g, dealer, dealer);
}
function finishDraw(g) {
  const m = g.match, tenpai = [0,1,2,3].map(p => shanten(counts(g.hands[p]), openCount(g, p)) === 0), n = tenpai.filter(Boolean).length;
  const delta = tenpai.map(t => n === 0 || n === 4 ? 0 : t ? 3000 / n : -3000 / (4 - n));
  for (let q = 0; q < 4; q++) m.scores[q] += delta[q];
  g.phase = 'end'; g.result = { type: 'draw', tenpai, delta };
  advance(g, tenpai[m.dealer], true);
}
function advance(g, keepDealer, addHonba) {
  const m = g.match;
  m.honba = addHonba ? m.honba + 1 : 0;
  if (!keepDealer) { m.dealer = (m.dealer + 1) % 4; m.round++; }
  // 飛び、または最後の局が終わった(最終局の親がトップなら終了)
  const lastRound = m.rounds * 4 - 1;
  const dealerTop = keepDealer && m.round === lastRound && m.scores[m.dealer] === Math.max(...m.scores) && m.scores[m.dealer] >= 30000;
  if (m.scores.some(s => s < 0) || m.round > lastRound || dealerTop) {
    m.over = true;
    if (m.sticks) { m.scores[m.scores.indexOf(Math.max(...m.scores))] += m.sticks * 1000; m.sticks = 0; }
  }
}

/* ---- コンピュータ ---- */
// level 0=よわい 1=ふつう 2=つよい
function visible(g, p) {
  const v = counts(g.hands[p]);
  for (let q = 0; q < 4; q++) {
    for (const d of g.ponds[q]) if (!d.called) v[d.t]++;
    for (const m of g.melds[q]) if (m.k === 'chi') { v[m.t]++; v[m.t+1]++; v[m.t+2]++; } else v[m.t] += m.k === 'pon' ? 3 : 4;
  }
  for (const i of doraIndicators(g)) v[i]++;
  return v;
}
// 危険度(小さいほど安全)
function danger(g, p, t, seen) {
  let worst = 0;
  for (let q = 0; q < 4; q++) {
    if (q === p || !g.riichi[q]) continue;
    const thrown = new Set(g.ponds[q].map(d => d.t));
    let d;
    if (thrown.has(t)) d = 0;
    else if (t >= 27) d = seen[t] >= 3 ? 1 : seen[t] === 2 ? 3 : 5;
    else {
      const n = t % 9, lo = n < 3 || thrown.has(t - 3), hi = n > 5 || thrown.has(t + 3);
      d = lo && hi ? (n === 0 || n === 8 ? 3 : 4) : (n === 0 || n === 8) ? 6 : (n === 1 || n === 7) ? 7 : 10;
    }
    worst = Math.max(worst, d);
  }
  return worst;
}
function ukeire(c, open, seen, base) {
  let n = 0;
  for (let t = 0; t < 34; t++) {
    const left = 4 - seen[t];
    if (left <= 0) continue;
    c[t]++; if (shanten(c, open) < base) n += left; c[t]--;
  }
  return n;
}
function aiAct(g, level) {
  const p = g.turn, a = actions(g), hand = g.hands[p], open = openCount(g, p);
  if (a.tsumo) return { type: 'tsumo' };
  if (a.ankan.length && shanten(counts(hand.filter(t => t !== a.ankan[0])), open + 1) <= shanten(counts(without(hand, [a.ankan[0]])), open)) return { type: 'ankan', t: a.ankan[0] };
  if (a.kakan.length && level < 2) return { type: 'kakan', t: a.kakan[0] };
  if (a.kakan.length && !g.riichi.some((r, q) => r && q !== p)) return { type: 'kakan', t: a.kakan[0] };
  if (a.discard.length === 1) return { type: 'discard', tile: a.discard[0] };
  if (level === 0 && Math.random() < 0.3) return { type: 'discard', tile: a.discard[Math.random() * a.discard.length | 0] };
  const seen = visible(g, p), threat = g.riichi.some((r, q) => r && q !== p);
  const c = counts(hand), dora = doraIndicators(g).map(doraOf);
  const list = a.discard.map(t => {
    c[t]--; const s = shanten(c, open); c[t]++;
    return { t, s };
  });
  const min = Math.min(...list.map(x => x.s));
  for (const x of list) {
    c[x.t]--;
    x.u = x.s === min ? ukeire(c, open, seen, x.s) : 0;
    c[x.t]++;
    // 受け入れが同じなら、字牌・端の牌から切る。ドラは残す
    x.keep = (dora.includes(x.t) ? 3 : 0) + (x.t >= 27 ? 0 : Math.min(x.t % 9, 8 - x.t % 9) * 0.3);
    x.d = level === 2 && threat ? danger(g, p, x.t, seen) : 0;
  }
  const fold = level === 2 && threat && min >= 1 + (g.wall.length > 40 ? 1 : 0);
  list.sort((m, n) => fold ? m.d - n.d || m.s - n.s : m.s - n.s || (n.u - m.u - (n.d - m.d) * 1.5) || m.keep - n.keep);
  const best = list[0];
  if (level > 0 && a.riichi.length) {
    const r = list.find(x => a.riichi.includes(x.t));
    if (r && r.u > 0 && !fold) return { type: 'discard', tile: r.t, riichi: true };
  }
  return { type: 'discard', tile: best.t };
}
function aiReact(g, p, level) {
  const r = reactions(g, p);
  if (r.ron) return { type: 'ron' };
  if (level === 0 || (!r.pon && !r.chi.length)) return null;
  if (level === 2 && g.riichi.some((x, q) => x && q !== p)) return null;
  const t = g.last.t, hand = g.hands[p], open = openCount(g, p), now = shanten(counts(hand), open);
  const seat = seatWind(g, p), rw = roundWind(g);
  const yakuhai = v => v >= 31 || v === seat || v === rw;
  const hasYakuhai = g.melds[p].some(m => m.k !== 'chi' && yakuhai(m.t));
  // 鳴いても役が残る見込み: 役牌がある、または断幺九
  const tanyao = tiles => hand.filter(isYao).length <= 1 && tiles.every(v => !isYao(v)) && g.melds[p].every(m => m.k === 'chi' ? m.t % 9 > 0 && m.t % 9 < 6 : !isYao(m.t));
  const good = (rest, tiles) => (hasYakuhai || (tiles[0] === tiles[1] && yakuhai(tiles[0])) || tanyao(tiles)) && shanten(counts(rest), open + 1) < now;
  if (r.pon && good(without(hand, [t, t]), [t, t, t])) return { type: 'pon' };
  for (const s of r.chi) if (good(without(hand, [s, s+1, s+2].filter(v => v !== t)), [s, s+1, s+2])) return { type: 'chi', s };
  return null;
}

const api = { shanten, waits, counts, evaluate, payment, doraOf, newMatch, newHand, actions, act, reactions, resolve, aiAct, aiReact,
  seatWind, roundWind, doraIndicators, WIN_NAME };
if (typeof module !== 'undefined') module.exports = api; else root.Mahjong = api;
})(this);
