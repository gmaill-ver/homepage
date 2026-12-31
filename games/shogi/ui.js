// 将棋の画面で共用する部品(棋譜・効果音・コピー・王手の表示)。index.html と online.html、テスト(node)で使う。
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined';
const { Game, HANDICAPS, STEP, SLIDE } = isNode ? require('./engine.js') : root.Shogi;

/* ---- 棋譜 ---- */
const FILES = '９８７６５４３２１', RANKS = '一二三四五六七八九';
const KNAME = ['', '歩', '香', '桂', '銀', '金', '角', '飛', '玉', 'と', '成香', '成桂', '成銀', '', '馬', '龍'];
const square = sq => FILES[sq % 9] + RANKS[sq / 9 | 0];

// g の局面で指す手 m の名前。prev は直前の手の行き先
function moveName(g, m, prev = -1) {
  const f = m & 127, t = m >> 7 & 127, type = f > 80 ? f - 81 : Math.abs(g.board[f]);
  return (t === prev ? '同　' : square(t)) + KNAME[type] + (m >> 14 ? '成' : '') + (f > 80 ? '打' : '');
}
// 読み上げ用のひらがな
const YOMI = { '１': 'いち', '２': 'にー', '３': 'さん', '４': 'よん', '５': 'ごー', '６': 'ろく', '７': 'なな', '８': 'はち', '９': 'きゅう', 一: 'いち', 二: 'に', 三: 'さん', 四: 'よん', 五: 'ご', 六: 'ろく', 七: 'なな', 八: 'はち', 九: 'きゅう',
  歩: 'ふ', 香: 'きょう', 桂: 'けい', 銀: 'ぎん', 金: 'きん', 角: 'かく', 飛: 'ひしゃ', 玉: 'ぎょく', と: 'と', 馬: 'うま', 龍: 'りゅう', 同: 'どう、', 成: 'なり', 打: 'うち', '　': '' };
const yomi = name => [...name].map(c => YOMI[c] ?? c).join('');
// 駒落ちの種類を、落とす枚数の少ない順に並べた番号
const HORDER = HANDICAPS.map((h, i) => i).sort((a, b) => HANDICAPS[a].off.length - HANDICAPS[b].off.length || a - b);

// 指し手の列を [{ side, text(画面用), kif(他の将棋アプリでも読める書き方) }] にする
// from を渡すと、その局面(先手・後手の番も)から数える
function kifu(moves, handicap = 0, from = null) {
  const g = from || new Game(handicap);
  let prev = -1;
  return moves.map(m => {
    const f = m & 127, side = g.side, name = moveName(g, m, prev);
    g.play(m); prev = m >> 7 & 127;
    return { side, text: (side > 0 ? '▲' : '△') + name, kif: name + (f > 80 ? '' : `(${9 - f % 9}${(f / 9 | 0) + 1})`) };
  });
}
const ENDS = ['投了', '詰み', '千日手', '切れ負け', '持将棋'];
// コピー用の文章(KIF形式)。names は [先手または下手, 後手または上手]、res は game.result() の形
function kifText(moves, handicap, names, res) {
  const [a, b] = handicap ? ['下手', '上手'] : ['先手', '後手'];
  const out = ['手合割：' + HANDICAPS[handicap].name, `${a}：${names[0]}`, `${b}：${names[1]}`, '手数----指手---------'];
  kifu(moves, handicap).forEach((k, i) => out.push(String(i + 1).padStart(4) + ' ' + k.kif));
  if (res) {
    const word = res.reason === '時間切れ' ? '切れ負け' : res.reason;
    if (ENDS.includes(word)) out.push(String(moves.length + 1).padStart(4) + ' ' + word);
    out.push(`まで${moves.length}手で` + (res.winner === 0 ? res.reason : (res.winner > 0 ? a : b) + 'の勝ち'));
  }
  return out.join('\n') + '\n';
}

// KIF形式の文章を読む。読めない手や反則の手があれば error に理由を入れ、そこまでの手を返す
const KIND = { 歩: 1, 香: 2, 桂: 3, 銀: 4, 金: 5, 角: 6, 飛: 7, 玉: 8, 王: 8, と: 9, 成香: 10, 杏: 10, 成桂: 11, 圭: 11, 成銀: 12, 全: 12, 馬: 14, 龍: 15, 竜: 15 };
const digit = ch => '123456789'.indexOf(ch) + 1 || '１２３４５６７８９'.indexOf(ch) + 1 || RANKS.indexOf(ch) + 1;
const MOVE = /^[▲△☗☖]?(同[\s　]*|[1-9１-９][一二三四五六七八九1-9１-９])(成香|成桂|成銀|[歩香桂銀金角飛玉王と杏圭全馬龍竜])(不成|成)?(打)?[\s　]*(?:[(（]([1-9])([1-9])[)）])?/;
function parseKif(text) {
  const out = { moves: [], handicap: 0, names: ['', ''], res: null, error: '' };
  let g = null, prev = -1, word = '', tail = '';
  for (const raw of String(text).split(/\r\n|\r|\n/)) {
    const line = raw.trim();
    if (!line || /^[*#&]/.test(line)) continue;
    if (/^変化/.test(line)) break; // 枝分かれの手順は読まない
    if (/^まで/.test(line)) { tail = line; continue; }
    const num = line.match(/^(\d+)[\s　]+(.+)$/);
    if (!num) {
      const head = line.match(/^([^：:]+)[：:](.*)$/);
      if (/^[|｜]/.test(line)) { out.error = '途中の局面から始まる棋譜は読めません'; break; }
      if (!head || g) continue;
      const key = head[1].trim(), v = head[2].trim();
      if (key === '手合割') {
        const h = HANDICAPS.findIndex(x => x.name === v);
        if (h < 0) { out.error = `「${v.slice(0, 12)}」の棋譜は読めません`; break; }
        out.handicap = h;
      }
      if (key === '先手' || key === '下手') out.names[0] = v.slice(0, 20);
      if (key === '後手' || key === '上手') out.names[1] = v.slice(0, 20);
      continue;
    }
    if (word) continue;
    g = g || new Game(out.handicap);
    const body = num[2].trim(), end = [...ENDS, '中断'].find(w => body.startsWith(w)), m = body.match(MOVE);
    if (end) { word = end; continue; }
    const to = !m ? -1 : m[1][0] === '同' ? prev : (digit(m[1][1]) - 1) * 9 + 9 - digit(m[1][0]);
    const from = m && m[5] ? (m[6] - 1) * 9 + 9 - m[5] : -1;
    const list = !m || to < 0 ? [] : g.legal().filter(x => {
      const f = x & 127, type = f > 80 ? f - 81 : Math.abs(g.board[f]);
      return (x >> 7 & 127) === to && type === KIND[m[2]] && !!(x >> 14) === (m[3] === '成') && (from >= 0 ? f === from : m[4] ? f > 80 : true);
    });
    if (list.length !== 1) { out.error = `${out.moves.length + 1}手目「${body.slice(0, 12)}」が読めませんでした`; break; }
    g.play(list[0]); out.moves.push(list[0]); prev = to;
  }
  if (!out.moves.length && !out.error) out.error = '指し手が見つかりませんでした。KIF形式の棋譜を貼り付けてください';
  if (out.error || !g) return out;
  // 勝ち負け: 盤の上で決まっていればそれを、無ければ「まで○手で…」、終わりの言葉の順に見る
  const won = /(先手|下手)の(反則)?勝ち/.test(tail) ? 1 : /(後手|上手)の(反則)?勝ち/.test(tail) ? -1 : /千日手|引き分け|持将棋/.test(tail) ? 0 : null;
  const winner = won !== null ? won : word === '千日手' || word === '持将棋' ? 0 : word && word !== '中断' ? -g.side : null;
  out.res = g.result() || (winner === null ? null : { winner, reason: word === '切れ負け' ? '時間切れ' : word && word !== '中断' ? word : /合意/.test(tail) ? AGREED : '終局' });
  return out;
}
const AGREED = '合意の引き分け';

/* ---- 対局の保存(この端末の中だけ) ---- */
// 正しく指せる所までの手を返す(保存がこわれていても、読める所まで続きから指せる)
function legalMoves(moves, handicap) {
  const g = new Game(handicap), out = [];
  for (const m of Array.isArray(moves) ? moves : []) { if (!g.legal().includes(m)) break; g.play(m); out.push(m); }
  return out;
}
// 途中の対局の保存を読む。無い・古い・こわれている時は、足りない所をふつうの設定で補う
function readSave(text) {
  let s = null;
  try { s = JSON.parse(text); } catch (e) {}
  s = s && typeof s === 'object' ? s : {};
  const c = s.cfg && typeof s.cfg === 'object' ? s.cfg : { v: 2 }, num = x => Number.isFinite(x) && x > 0 ? x : 0;
  const level = c.v ? c.level : [10, 50, 80, 100][c.level] || c.level; // 以前の4段階の保存を1〜100へ
  const cfg = {
    v: 2, level: level >= 1 && level <= 100 ? Math.round(level) : 40, me: c.me === -1 ? -1 : 1, handicap: HANDICAPS[c.handicap] ? +c.handicap : 0,
    who: c.who === 'me' ? 'me' : 'cpu', limit: LIMITS[c.limit] ? +c.limit : 0, part: !!c.part
  };
  const moves = legalMoves(s.moves, cfg.handicap), whole = Array.isArray(s.moves) && moves.length === s.moves.length;
  return {
    cfg, moves, resigned: whole && (s.resigned === 1 || s.resigned === -1) ? s.resigned : 0, why: s.why === '時間切れ' ? s.why : '',
    time: Array.isArray(s.time) ? [num(s.time[0]), num(s.time[1])] : [0, 0], used: num(s.used), turn: num(s.turn), gid: num(s.gid)
  };
}
// 棋譜の再生ページに並ぶ対局。r が null なら途中。me は自分の側、cfg はコンピュータ戦の設定
const GMAX = 20;
function readGames(text) {
  try {
    const a = JSON.parse(text);
    return Array.isArray(a) ? a.filter(x => x && Array.isArray(x.moves) && x.moves.length && HANDICAPS[x.h] && Array.isArray(x.names) && x.names.length === 2 && (!x.r || [1, 0, -1].includes(x.r.winner))) : [];
  } catch (e) { return []; }
}
// 印(pin)を付けた対局は、新しい対局が増えても消さない(20局まで)
function putGame(list, x) {
  const old = list.find(y => y.id === x.id), all = [{ ...(old && old.pin ? { pin: true } : {}), ...(old && old.memo ? { memo: old.memo } : {}), ...x }, ...list.filter(y => y.id !== x.id)];
  let pins = 0, rest = 0;
  return all.filter(y => y.pin ? ++pins <= GMAX : ++rest <= GMAX);
}
const memoGame = (list, id, text) => list.map(y => y.id === id ? { ...y, memo: String(text).trim().slice(0, 60) } : y);
const pinGame = (list, id) => list.map(y => y.id === id ? { ...y, pin: !y.pin } : y);

/* ---- 持ち時間(人の側だけ。コンピュータには時間切れが無い) ---- */
const LIMITS = [
  { name: 'なし' }, { name: '15分＋秒読み60秒', main: 900000, byo: 60000 }, { name: '10分＋秒読み30秒', main: 600000, byo: 30000 }, { name: '5分＋秒読み30秒', main: 300000, byo: 30000 },
  { name: '1手60秒', main: 0, byo: 60000 }, { name: '1手30秒', main: 0, byo: 30000 }, { name: '1手10秒', main: 0, byo: 10000 }, { name: '10分切れ負け', main: 600000, byo: 0 }
];
// used: 前の手までに使った持ち時間 / turn: 今の手で使った時間
function remain(limit, used, turn) {
  const main = limit.main - used - turn;
  if (main > 0) return { left: main, byo: false, out: false };
  const left = Math.max(0, limit.byo + main);
  return { left, byo: limit.byo > 0, out: left <= 0 };
}

/* ---- 初心者向けの補助 ---- */
const PRICE = [0, 1, 3, 4, 5, 6, 8, 10, 0, 6, 6, 6, 6, 0, 11, 13];
// by の側が今すぐ取れる手
function captures(g, by) {
  const side = g.side;
  g.side = by;
  const list = g.pseudo(true).filter(m => Math.abs(g.board[m >> 7 & 127]) !== 8 && g.isLegal(m));
  g.side = side;
  return list;
}
// side の駒のうち、取られると損になるもの(ただで取られる、または安い駒と交換になる)。1回の取り合いだけ見る目安
function risky(g, side) {
  const out = new Set(), now = g.side;
  for (const m of captures(g, -side)) {
    const t = m >> 7 & 127, gain = PRICE[Math.abs(g.board[t])], cost = PRICE[Math.abs(g.board[m & 127])];
    if (out.has(t)) continue;
    g.side = -side; g.make(m);
    const back = gain <= cost && captures(g, side).some(x => (x >> 7 & 127) === t);
    g.unmake(); g.side = now;
    if (!back) out.add(t);
  }
  return [...out];
}
// 指した駒が、行き先で取られて損になる手(同じ価値以上の駒を取る手は除く)
const price = p => PRICE[Math.abs(p)];
const unsafe = (g, moves) => moves.filter(m => { const side = g.side, f = m & 127; if (f < 81 && price(g.board[m >> 7 & 127]) >= price(g.board[f])) return false; g.make(m); const bad = risky(g, side).includes(m >> 7 & 127); g.unmake(); return bad; });

// 王手をかけている駒のマス
function checkers(g) {
  if (!g.inCheck()) return [];
  const side = g.side, king = g.king[side > 0 ? 0 : 1];
  g.side = -side;
  const from = g.pseudo(true).filter(m => (m >> 7 & 127) === king).map(m => m & 127);
  g.side = side;
  return [...new Set(from)];
}

const clock = ms => {
  const s = Math.floor(ms / 1000), h = s / 3600 | 0, m = (s / 60 | 0) % 60, two = n => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
};

/* ---- 振り返り ---- */
// 形勢(点)を、その側の勝ちやすさ 0〜1 に直す
const chance = v => 1 / (1 + Math.exp(-v / 600));
// 印の付いた手の、どこが悪かったか。g は指す前の局面、a と b は指す前と後の { v, best }。短く読んだ結果から分かることだけを言う
const WON = 900000; // これより大きい点は、詰みが見えている
const full = t => ({ 2: '香車', 3: '桂馬', 7: '飛車', 8: '玉' })[t] || KNAME[t];
function reason(g, m, a, b) {
  if (!g || !g.pseudo().includes(m)) return '';
  const s = g.side, was = a.v * s, now = b.v * s, bestOk = a.best && g.pseudo().includes(a.best), bestName = bestOk ? moveName(g, a.best) : '';
  if (was > WON && now <= WON) return `${bestName}からの詰みがありました`;
  const loose = risky(g, s), at = m & 127, to = m >> 7 & 127, gain = PRICE[Math.abs(g.board[to])];
  g.make(m);
  let out = '';
  if (b.best && g.pseudo().includes(b.best)) {
    const r = b.best, t = r >> 7 & 127, hit = Math.abs(g.board[t]), from = r & 127, mover = from > 80 ? from - 81 : Math.abs(g.board[from]), name = moveName(g, r, to).replace('　', ''); // すぐ取り返す手は「同角」のように言う
    g.make(r);
    if (now < -WON) out = `このあと${name}から、玉が詰まされそうです`;
    else {
      const back = captures(g, s).some(x => (x >> 7 & 127) === t), lost = PRICE[hit] - (back ? PRICE[mover] : 0);
      const aim = [...new Set(captures(g, -s).filter(x => (x & 127) === t).map(x => x >> 7 & 127))].filter(x => PRICE[Math.abs(g.board[x])] >= 5).map(x => full(Math.abs(g.board[x])));
      if (hit && lost > 0 && lost > gain) out = `このあと${name}で、${full(hit)}を${back ? '' : 'ただで'}取られてしまいます` + (loose.includes(t) && t !== to ? '。前から取られそうだった駒です' : '');
      else if (!back && g.inCheck() && aim.length) out = `このあと${name}が、王手と${aim[0]}取りになります`;
      else if (!back && aim.length > 1) out = `このあと${name}で、${aim[0]}と${aim[1]}を同時にねらわれます`;
      else if (r >> 14 && (mover === 6 || mover === 7)) out = `このあと${name}で、${mover === 7 ? '飛車' : '角'}に成りこまれます`;
    }
    g.unmake();
  } else if (now < -WON) out = '玉が詰んでしまいました';
  g.unmake();
  if (out) return out;
  if (bestOk) {
    const f = a.best & 127, hit = Math.abs(g.board[a.best >> 7 & 127]), type = f > 80 ? 0 : Math.abs(g.board[f]);
    if (PRICE[hit] >= 3 && a.best >> 7 !== m >> 7) return `${bestName}で、${full(hit)}を取る手がありました`;
    if (a.best >> 14 && (type === 6 || type === 7)) return `${bestName}で、${type === 7 ? '龍' : '馬'}を作る手がありました`;
    if (loose.includes(f) && f !== at) return `取られそうな${full(type)}を、先に動かすところでした`;
  }
  return '駒をすぐに損する手ではありませんが、形勢が相手にかたむきました';
}
const last = g => g.stack.length ? g.stack[g.stack.length - 1][0] >> 7 & 127 : -1;
// 1局のまとめ。match = おすすめと同じ手の数、total = 調べた手の数、turning = 形勢がいちばん動いた手(手数の順)
function digest(moves, rates, marks, handicap, me) {
  let match = 0, total = 0;
  const big = [], loss = [[], [], []];
  moves.forEach((m, i) => {
    const side = (handicap ? -1 : 1) * (i % 2 ? -1 : 1);
    if (side === me && rates[i] && rates[i].best) { total++; if (rates[i].best === m) match++; if (rates[i + 1]) loss[i < 30 ? 0 : i < 80 ? 1 : 2].push(rates[i].best === m ? 0 : Math.max(0, chance(rates[i].v * me) - chance(rates[i + 1].v * me))); }
    if (marks[i]) big.push({ n: i + 1, drop: marks[i].drop, side: marks[i].side, mark: marks[i].mark });
  });
  // 時期ごとの点: 1手あたり、勝ちやすさをどれだけ落としたか。落とさなければ100点(3手より少ない時期は出さない)
  const phases = ['序盤', '中盤', '終盤'].map((name, i) => ({ name, n: loss[i].length, score: Math.max(0, Math.round(100 - 500 * loss[i].reduce((a, b) => a + b, 0) / (loss[i].length || 1))) })).filter(x => x.n >= 3);
  return { match, total, phases, turning: big.sort((a, b) => b.drop - a.drop).slice(0, 4).sort((a, b) => a.n - b.n) };
}

// よかった手: 相手の悪手・疑問手のすぐあとに、おすすめどおりの手でとがめた手と、詰みを見つけた手。すぐ取り返しただけの手は入れない。3つまで
function goods(moves, rates, marks, me, handicap = 0) {
  const out = [];
  moves.forEach((m, i) => {
    if ((handicap ? -1 : 1) * (i % 2 ? -1 : 1) !== me || !rates[i] || !rates[i + 1] || rates[i].best !== m) return;
    const v = rates[i].v * me, before = i > 1 ? rates[i - 2].v * me : 0, back = i > 0 && (m >> 7 & 127) === (moves[i - 1] >> 7 & 127), bad = marks[i - 1];
    if (v > WON && before <= WON && rates[i + 1].v * me > WON) out.push({ n: i + 1, size: 2, why: '玉の詰みを見つけました' });
    else if (bad && bad.side === -me && !back && rates[i + 1].v * me > -WON) out.push({ n: i + 1, size: bad.drop, why: `相手の${bad.name}を見のがさず、いい手で返しました` });
  });
  return out.sort((a, b) => b.size - a.size).slice(0, 3).sort((a, b) => a.n - b.n);
}

// この対局のまとめ: 序盤の形勢・いちばん大きな分かれ目・逆転・次に気をつけること を、短い文で。res は勝ち負け(無ければ null)
function story(moves, rates, marks, me, handicap = 0, res = null, who = 'あなた') {
  if (moves.length < 20 || rates.length <= moves.length) return []; // 短い対局は、まとめるほどのことがない
  const pct = i => Math.round(chance(rates[i].v * me) * 100), out = [], n = moves.length, won = res ? res.winner * me : 0;
  if (n >= 40) { const c = pct(30); out.push(`30手目の形勢は、${c >= 62 ? who + 'が有利' : c <= 38 ? '相手が有利' : 'ほぼ互角'}でした`); }
  // 分かれ目: 負けた側(引き分けや途中なら両方)の、いちばん大きく落とした手
  const key = marks.map((m, i) => m ? { ...m, n: i + 1 } : null).filter(m => m && (!won || (m.side === me) === (won < 0))).sort((a, b) => b.drop - a.drop)[0];
  if (key) out.push(`大きな分かれ目は、${key.n}手目の${kifu(moves.slice(0, key.n), handicap).pop().text}（${key.side === me ? who : '相手'}の${key.name}）。${who}の勝ちやすさが、約${pct(key.n - 1)}%から${pct(key.n)}%に変わりました`);
  else if (won && !marks.some(Boolean) && pct(n) * won >= (won > 0 ? 62 : -38)) out.push('大きな悪手はなく、少しずつ差がつきました'); // 互角のままの時間切れや投了では言わない
  const mid = rates.slice(30, n).map((r, i) => i + 30);
  if (won && mid.length) {
    const k = mid.reduce((a, i) => (won < 0 ? pct(i) > pct(a) : pct(i) < pct(a)) ? i : a, mid[0]), c = pct(k);
    if (won < 0 && c >= 75) out.push(`${k}手目のあとは約${c}%で、勝てそうな所もありました`);
    if (won > 0 && c <= 25) out.push(`${k}手目のあとは約${c}%。苦しい所から逆転しました`);
  }
  const k = Object.entries(countHabits(marks, me)).filter(x => x[0] !== 'other').sort((a, b) => b[1] - a[1])[0], h = k && HABITS.find(x => x[0] === k[0]);
  if (h) out.push(`次に気をつけること：${h[1]}（この対局で${k[1]}回）。${h[3].replace(/。$/, '')}`);
  return out;
}

// rates[i] = i手目のあとの { v: 先手から見た形勢, best: おすすめの手 }。勝ちやすさが大きく下がった手に印を付ける
function judge(moves, rates, handicap = 0) {
  let side = handicap ? -1 : 1;
  const g0 = i => { const g = new Game(handicap); try { for (const x of moves.slice(0, i)) { if (!g.pseudo().includes(x)) return null; g.play(x); } } catch (e) { return null; } return g; };
  return moves.map((m, i) => {
    const a = rates[i], b = rates[i + 1], s = side;
    side = -side;
    if (!a || !b || !a.best || a.best === m) return null;
    const drop = chance(a.v * s) - chance(b.v * s);
    return drop < .15 ? null : { mark: drop < .3 ? '？' : '×', name: drop < .3 ? '疑問手' : '悪手', best: a.best, pv: a.pv || [], side: s, drop, why: reason(g0(i), m, a, b) };
  });
}

/* ---- あぶない手を知らせる(指す前の確認) ---- */
// g は指す前の局面、a と b は指す前と後の { v: 先手から見た形勢, best }。駒を取られる・詰まされるなど、理由をはっきり言える時だけ文を返す(おすすめの手は言わない)
function slipText(g, m, a, b) {
  if (chance(a.v * g.side) - chance(b.v * g.side) < .15) return '';
  const why = reason(g, m, a, b);
  return why.startsWith('このあと') ? why : '';
}

/* ---- 復習ノート: 振り返りで印の付いた自分の手を、問題にして残す(この端末の中だけ) ---- */
// 1件 { id: 対局の番号-手数, t, h: 駒落ち, moves: その局面までの手, me, best: おすすめ, pv: その先の読み, bad: 自分が指した手, why, drop, ok: 続けて正解した回数, at: 最後に解いた時刻 }
const NMAX = 40, DONE = 3; // 残す数 / 続けて何回正解したら「覚えた」にするか
function readNotes(text) {
  let a = null;
  try { a = JSON.parse(text); } catch (e) {}
  return (Array.isArray(a) ? a : []).filter(x => x && typeof x.id === 'string' && HANDICAPS[x.h] && (x.me === 1 || x.me === -1) && Array.isArray(x.moves) && x.best > 0 && x.bad > 0).map(x => ({ ...x, pv: Array.isArray(x.pv) ? x.pv : [], why: String(x.why || ''), ok: x.ok > 0 ? x.ok : 0, at: x.at > 0 ? x.at : 0, t: x.t > 0 ? x.t : 0 }));
}
// 1局から、形勢を大きく落とした自分の手を3つまで足す。前からある問題は、正解の回数を残す
function addNotes(list, { gid, moves, marks, handicap, me, t }) {
  const now = marks.map((m, i) => m && m.side === me ? { id: `${gid}-${i}`, t, h: handicap, moves: moves.slice(0, i), me, best: m.best, pv: m.pv, bad: moves[i], why: m.why, drop: m.drop, ok: 0, at: 0 } : null)
    .filter(Boolean).sort((a, b) => b.drop - a.drop).slice(0, 3).map(x => { const o = list.find(y => y.id === x.id); return o ? { ...x, ok: o.ok, at: o.at, t: o.t } : x; });
  const all = [...now, ...list.filter(y => !y.id.startsWith(gid + '-') || !now.length)];
  // いっぱいになったら、覚えた問題、古い問題の順に消す
  while (all.length > NMAX) { const done = all.map((x, i) => x.ok >= DONE ? i : -1).filter(i => i >= 0); all.splice(done.length ? done.pop() : all.length - 1, 1); }
  return all;
}
const markNote = (list, id, right, t) => list.map(x => x.id === id ? { ...x, ok: right ? x.ok + 1 : 0, at: t } : x);
// 次に出す問題: 覚えていないもののうち、しばらく解いていないものから
const nextNote = (list, not = '') => { const a = list.filter(x => x.ok < DONE), b = a.filter(x => x.id !== not); return (b.length ? b : a).sort((x, y) => x.at - y.at || y.t - x.t)[0] || null; };
// 復習の間隔: 正解するたびに、次に出す日をのばす。日付が変われば出せる(時刻は見ない)
const GAPS = [0, 1, 3, 14, 30]; // 続けて正解した回数 → 次まで何日あけるか。5回つづけて正解したら、もう出さない
const dayOf = t => { const d = new Date(t); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
// あと何日で復習の日か。0=今日できる / Infinity=もう出さない
const wait = (x, now) => !x.at || !x.ok ? 0 : x.ok >= GAPS.length ? Infinity : Math.max(0, dayOf(x.at) + GAPS[x.ok] - dayOf(now));
const dueNotes = (list, now) => list.filter(x => wait(x, now) === 0);
// 次に出す問題: 今日の分のうち、覚えていないもの・しばらく解いていないものから
const nextDue = (list, now, not = '') => { const a = dueNotes(list, now), b = a.filter(x => x.id !== not); return (b.length ? b : a).sort((x, y) => (x.ok >= DONE) - (y.ok >= DONE) || x.at - y.at || y.t - x.t)[0] || null; };
// 悪手の種類。印の付いた手の説明(reason の文)から分ける。[番号, 名前, 言葉, 練習のすすめ, 行き先]
const HABITS = [
  ['mate', '詰みの見のがし', /からの詰みがありました/, '詰将棋で、詰みの形にたくさんふれるのがおすすめです。', 'tsume.html', '詰将棋へ'],
  ['mated', '自分の玉の詰み', /詰まされそう|詰んでしまい/, '「次の一手」の受けの問題で、詰まされる形に慣れておきましょう。', 'next.html?k=3', '受けの問題へ'],
  ['fork', '両取り', /取りになります|同時にねらわれ/, '「戦法と手筋」の中盤の手筋で、両取りの形を覚えるのがおすすめです。', 'joseki.html?id=fundoshi', '中盤の手筋へ'],
  ['hang', '駒を損する手', /取られてしまいます|先に動かすところ/, '指す前に「その駒は取られないか」を見ましょう。メニューの「設定」で、あぶない手を指す前に知らせるようにもできます。', './', '対局へ'],
  ['promo', '飛車や角の成りこみ', /成りこまれます/, '「戦法と手筋」の受け方で、飛車先の守りをたしかめておきましょう。', 'joseki.html?id=uhisha', '受け方へ'],
  ['miss', '駒を取る手の見のがし', /取る手がありました|作る手がありました/, '相手が指したら、まず「取れる駒はないか」を見ましょう。「次の一手」のやさしい問題が、いい練習になります。', 'next.html?k=0', 'やさしい次の一手へ'],
  ['other', '形勢をそこねた手', /./, 'おすすめの手を、盤で1手ずつ見てみましょう。', 'kifu.html', '棋譜の再生へ']
];
const habitOf = why => (HABITS.find(h => h[2].test(why || '')) || HABITS[HABITS.length - 1])[0];
// 1局の、自分の悪手の種類と数 { hang: 2, ... }
const countHabits = (marks, me) => { const k = {}; for (const m of marks) if (m && m.side === me) { const h = habitOf(m.why); k[h] = (k[h] || 0) + 1; } return k; };
// 最近10局とその前の10局で、1局あたり何回あったか(多い順)。種類を数え始める前の対局は入れない
function habits(scores) {
  const a = scores.filter(x => x.k && typeof x.k === 'object'), near = a.slice(-10), old = a.slice(-20, -10);
  const mean = (l, id) => l.length ? l.reduce((s, x) => s + (x.k[id] > 0 ? x.k[id] : 0), 0) / l.length : null;
  return { n: near.length, rows: HABITS.map(([id, name, , tip, href, go]) => ({ id, name, tip, href, go, now: mean(near, id), old: mean(old, id) })).filter(x => x.now || x.old).sort((x, y) => y.now - x.now) };
}
// 振り返りの点を1局ずつ残す。同じ対局を調べ直した時は置きかえる
const PMAX = 100;
function addScore(list, id, t, d, k) { // k: 悪手の種類と数
  const p = ['序盤', '中盤', '終盤'].map(n => { const x = d.phases.find(y => y.name === n); return x ? x.score : null; });
  return p.every(x => x === null) ? list : [...list.filter(x => x.id !== id), { id, t, p, ...(k ? { k } : {}) }].sort((a, b) => a.t - b.t).slice(-PMAX);
}
function readScores(text) {
  let a = null;
  try { a = JSON.parse(text); } catch (e) {}
  return (Array.isArray(a) ? a : []).filter(x => x && x.t > 0 && Array.isArray(x.p) && x.p.length === 3 && x.p.every(v => v === null || (v >= 0 && v <= 100)));
}
// 最近10局と、その前の10局の平均。いちばん低い時期を weak に(3局より少ない時や、差が小さい時は決めない)
function growth(list) {
  const mean = (a, i) => { const v = a.map(x => x.p[i]).filter(x => x !== null); return v.length ? Math.round(v.reduce((x, y) => x + y, 0) / v.length) : null; };
  const near = list.slice(-10), old = list.slice(-20, -10), rows = ['序盤', '中盤', '終盤'].map((name, i) => ({ name, now: mean(near, i), old: mean(old, i) }));
  const v = rows.filter(x => x.now !== null).sort((a, b) => a.now - b.now);
  return { n: near.length, rows, weak: list.length >= 3 && v.length > 1 && v[1].now - v[0].now >= 3 ? v[0].name : '' };
}
// 月ごとの成績(新しい順に6か月)
function months(list) {
  const by = {};
  for (const x of list) { if (!(x.t > 0)) continue; const d = new Date(x.t), k = d.getFullYear() * 12 + d.getMonth(), m = by[k] = by[k] || { k, win: 0, lose: 0, draw: 0, level: 0 }; m[x.r > 0 ? 'win' : x.r < 0 ? 'lose' : 'draw']++; if (x.r > 0 && !x.h) m.level = Math.max(m.level, x.lv); }
  return Object.values(by).sort((a, b) => b.k - a.k).slice(0, 6).map(m => ({ ...m, name: `${m.k / 12 | 0}年${m.k % 12 + 1}月` }));
}

/* ---- 戦績(この端末の中だけに保存) ---- */
const RKEY = 'shogi-record', RMAX = 1000;
// 保存が無い・壊れている時は空から始める
function readRecord(text) {
  try {
    const a = JSON.parse(text);
    return Array.isArray(a) ? a.filter(x => x && typeof x === 'object' && [1, 0, -1].includes(x.r) && HANDICAPS[x.h] && x.lv > 0) : [];
  } catch (e) { return []; }
}
// 同じ対局(id)は1件だけ。「待った」で終局から戻して指し直した時は、新しい結果に置きかえる
const putRecord = (list, x) => [...list.filter(y => y.id !== x.id), x].slice(-RMAX);
const BANDS = [[1, 20], [21, 40], [41, 60], [61, 80], [81, 100]];
function summary(list) {
  const count = a => ({ win: a.filter(x => x.r > 0).length, lose: a.filter(x => x.r < 0).length, draw: a.filter(x => !x.r).length });
  const rows = [];
  // 駒落ちは、どちらの駒を落としたかで意味が逆になるので分ける
  HANDICAPS.forEach((h, i) => (i ? ['cpu', 'me'] : [null]).forEach(who => {
    const a = list.filter(x => x.h === i && (!i || (x.who === 'me' ? 'me' : 'cpu') === who));
    if (a.length) rows.push({ name: h.name + (who ? (who === 'cpu' ? '（相手が落とす）' : '（自分が落とす）') : ''), ...count(a) });
  }));
  const levels = BANDS.map(([a, b]) => ({ name: `強さ${a}〜${b}`, ...count(list.filter(x => x.lv >= a && x.lv <= b)) })).filter(x => x.win + x.lose + x.draw);
  // 戦い方ごとの成績と、自己ベスト
  const styles = [...new Set(list.map(x => x.st).filter(x => typeof x === 'string' && x))].map(name => ({ name, ...count(list.filter(x => x.st === name)) }));
  const wins = list.filter(x => x.r > 0), flat = wins.filter(x => !x.h);
  let now = 0, row = 0; for (const x of list) { now = x.r > 0 ? now + 1 : 0; row = Math.max(row, now); }
  const best = { level: flat.reduce((a, x) => Math.max(a, x.lv), 0), short: wins.reduce((a, x) => x.n > 0 ? Math.min(a, x.n) : a, Infinity), long: list.reduce((a, x) => Math.max(a, x.n || 0), 0), now, row };
  return { all: count(list), rows, levels, styles, best };
}
// 次の対局におすすめの強さ: 最近の平手10局の成績と、その相手の強さから決める。3局より少なければ null
function advise(list) {
  const a = list.filter(x => !x.h).slice(-10);
  if (a.length < 3) return null;
  const rate = a.reduce((s, x) => s + (x.r > 0 ? 1 : x.r ? 0 : .5), 0) / a.length, lv = a.reduce((s, x) => s + x.lv, 0) / a.length;
  return { level: Math.max(1, Math.min(100, Math.round(lv + (rate - .5) * 24))), win: a.filter(x => x.r > 0).length, n: a.length };
}

/* ---- 級と段(このアプリの中だけの目安) ---- */
// [名前, 平手で勝つ相手の強さ]。その強さ以上に2回勝つと上がる。戦績から毎回計算するので、前からの対局も数え、別の保存は持たない
const STEPS = [['10級', 1], ['9級', 5], ['8級', 10], ['7級', 15], ['6級', 20], ['5級', 25], ['4級', 30], ['3級', 35], ['2級', 40], ['1級', 45], ['初段', 50], ['二段', 60], ['三段', 70], ['四段', 80], ['五段', 90], ['六段', 100]], NEED = 2;
// { at: 段の番号(0=まだ), name, next: 次の名前, how: 次に上がる方法, level: 次にねらう強さ }
function grade(list) {
  const flat = list.filter(x => x.r > 0 && !x.h), over = lv => flat.filter(x => x.lv >= lv).length;
  // 駒落ちでも上がれる、はじめの2つ
  if (!list.length) return { at: 0, name: '', next: '12級', how: '対局を最後まで1回指す', level: 0 };
  if (!list.some(x => x.r > 0)) return { at: 1, name: '12級', next: '11級', how: '1回勝つ（駒落ちでもよい）', level: 0 };
  let i = STEPS.length; while (i > 0 && over(STEPS[i - 1][1]) < NEED) i--;
  const up = STEPS[i];
  return { at: i + 2, name: i ? STEPS[i - 1][0] : '11級', next: up ? up[0] : '', how: up ? `平手で、強さ${up[1]}以上にあと${NEED - over(up[1])}回勝つ` : '', level: up ? up[1] : 0 };
}
const DAN = STEPS.findIndex(x => x[0] === '初段') + 3; // 初段の番号

/* ---- 駒の動き ---- */
// [駒, 読み, 説明]
const GUIDE = [
  [8, '玉（ぎょく）', 'まわり8マスに1つ動ける。取られたら負け'], [7, '飛車（ひしゃ）', 'たてと横に、どこまでも動ける'], [6, '角（かく）', 'ななめに、どこまでも動ける'],
  [5, '金（きん）', 'ななめ後ろの2つ以外に1マス動ける。成れない'], [4, '銀（ぎん）', '前の3つと、ななめ後ろに1マス動ける'],
  [3, '桂馬（けいま）', '2つ前の左右へ、駒をとびこえて動ける'], [2, '香車（きょうしゃ）', '前にだけ、どこまでも動ける'], [1, '歩（ふ）', '前に1マスだけ動ける。同じたての列に2枚は打てない'],
  [15, '龍（りゅう）', '飛車が成った駒。ななめにも1マス動ける'], [14, '馬（うま）', '角が成った駒。たてと横にも1マス動ける'],
  [9, 'と金', '歩が成った駒。金と同じ動き'], [10, '成香（杏）', '香車が成った駒。金と同じ動き'], [11, '成桂（圭）', '桂馬が成った駒。金と同じ動き'], [12, '成銀（全）', '銀が成った駒。金と同じ動き']
];
// 5×5マスの真ん中に置いた時の動き。1=1マス(桂はとびこえ) 2=どこまでも
function shape(type) {
  const a = Array(25).fill(0), D = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
  for (const d of STEP[type] || []) a[12 + D[d][0] * 5 + D[d][1]] = 1;
  for (const d of SLIDE[type] || []) for (const n of [1, 2]) a[12 + (D[d][0] * 5 + D[d][1]) * n] = 2;
  if (type === 3) a[1] = a[3] = 1;
  return a;
}

if (isNode) { module.exports = { slipText, story, grade, DAN, goods, GAPS, wait, dueNotes, nextDue, HABITS, habitOf, countHabits, habits, memoGame, readNotes, addNotes, markNote, nextNote, NMAX, DONE, addScore, readScores, growth, months, advise, pinGame, reason, digest, moveName, yomi, HORDER, kifu, kifText, checkers, clock, square, chance, judge, readRecord, putRecord, summary, GUIDE, shape, parseKif, readSave, readGames, putGame, LIMITS, remain, risky, captures, unsafe, legalMoves, AGREED }; return; }

/* ---- 効果音(その場で作るので音のファイルは無い) ---- */
const SKEY = 'shogi-sound';
let on = true, ctx = null;
try { on = localStorage.getItem(SKEY) !== 'off'; } catch (e) {}
// スマホは、画面を触った時にしか音を使い始められない
function unlock() {
  if (!on) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!ctx && AC) ctx = new AC();
    if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch (e) {}
}
document.addEventListener('pointerdown', unlock, true);
document.addEventListener('click', unlock, true);
function tone(from, to, at, len, vol, type) {
  const o = ctx.createOscillator(), v = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  vol *= { low: .4, high: 2 }[opt.vol] || 1; v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(v); v.connect(ctx.destination); o.start(t); o.stop(t + len + .02);
}
const SOUNDS = {
  move: [[950, 260, 0, .07, .3, 'triangle']],
  take: [[950, 260, 0, .07, .3, 'triangle'], [700, 180, .07, .09, .3, 'triangle']],
  check: [[950, 260, 0, .07, .3, 'triangle'], [660, 660, .1, .14, .14, 'sine'], [880, 880, .22, .22, .14, 'sine']],
  win: [[523, 523, .1, .2, .14, 'sine'], [659, 659, .26, .2, .14, 'sine'], [784, 784, .42, .45, .14, 'sine']],
  tick: [[1200, 1200, 0, .05, .1, 'sine']],
  lose: [[440, 440, .1, .25, .13, 'sine'], [349, 349, .32, .45, .13, 'sine']]
};
function play(name) {
  if (!on || !ctx || ctx.state !== 'running') return;
  try { SOUNDS[name].forEach(a => tone(...a)); } catch (e) {}
}
function soundButton(el) {
  const show = () => { el.textContent = '音：' + (on ? 'オン' : 'オフ'); el.setAttribute('aria-pressed', on); };
  el.onclick = () => {
    on = !on; show();
    try { localStorage.setItem(SKEY, on ? 'on' : 'off'); } catch (e) {}
    unlock(); play('move');
  };
  show();
}

/* ---- 画面 ---- */
// 盤の上に「王手」などを短く出す
function flash(text) {
  const el = document.getElementById('flash');
  el.textContent = text; el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
}
// 筋と段の数字。flip は後手から見た向き
function coords(flip) {
  for (const [id, chars] of [['files', FILES], ['ranks', RANKS]]) {
    const el = document.getElementById(id), a = [...chars];
    if (flip) a.reverse();
    el.replaceChildren(...a.map(c => { const s = document.createElement('span'); s.textContent = c; return s; }));
  }
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch (e) {}
  const a = document.createElement('textarea');
  a.value = text; a.readOnly = true; a.style.cssText = 'position:fixed;top:0;opacity:0;user-select:text;-webkit-user-select:text';
  document.body.appendChild(a); a.select(); a.setSelectionRange(0, text.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) {}
  a.remove();
  return ok;
}
async function copyButton(el, text, label = '棋譜をコピー') {
  const ok = await copy(text);
  el.textContent = ok ? 'コピーしました' : 'コピーできませんでした';
  setTimeout(() => { el.textContent = label; }, 1800);
}
// 棋譜の一覧。at は選んでいる手(0は開始前)、onPick があれば押せる。marks は judge の結果
function kifuList(el, moves, handicap, at, onPick, marks = []) {
  const list = kifu(moves, handicap).map((k, i) => {
    const d = document.createElement(onPick ? 'button' : 'div');
    d.className = 'mv' + (i + 1 === at ? ' at' : '');
    const n = document.createElement('small'); n.textContent = i + 1;
    d.append(n, k.text);
    if (marks[i]) { const b = document.createElement('b'); b.className = 'mk'; b.textContent = marks[i].mark; b.title = marks[i].name; d.append(b); }
    if (onPick) d.onclick = () => onPick(i + 1);
    return d;
  });
  if (!list.length) { el.textContent = 'まだ指していません'; return; }
  el.replaceChildren(...list);
  const cur = el.querySelector('.at');
  if (cur) el.scrollTop = cur.offsetTop - el.offsetTop - el.clientHeight / 2 + cur.offsetHeight / 2;
}
// 成るか選ぶ窓。駒の絵を並べて見せ、外側を押すと取り消せる
function askPromotion(plain, promoted, choose) {
  const box = document.getElementById('promo'), shut = () => { box.hidden = true; };
  for (const [id, pc, v] of [['yes', promoted, true], ['no', plain, false]]) {
    const b = document.getElementById(id), s = document.createElement('span');
    s.textContent = v ? '成る' : '成らない';
    pc.classList.remove('gote');
    b.replaceChildren(pc, s);
    b.onclick = () => { shut(); choose(v); };
  }
  document.getElementById('pcancel').onclick = shut;
  box.onclick = e => { if (e.target === box) shut(); };
  box.hidden = false;
}
// 2度押し: 同じマスをもう一度押した時だけ指す(押しまちがい防止)。最初はオフ
const TKEY = 'shogi-tap2';
let tap2 = false;
try { tap2 = localStorage.getItem(TKEY) === 'on'; } catch (e) {}
const twice = () => tap2;
function tapButton(el, changed) {
  const show = () => { el.textContent = '2度押しで指す：' + (tap2 ? 'オン' : 'オフ'); el.setAttribute('aria-pressed', tap2); };
  el.onclick = () => { tap2 = !tap2; show(); try { localStorage.setItem(TKEY, tap2 ? 'on' : 'off'); } catch (e) {} changed(); };
  show();
}
const make = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text !== undefined) d.textContent = text; return d; };
// 画面いっぱいの窓(外側か「閉じる」で消える)
function sheet(title, ...body) {
  const over = make('div', 'over'), box = make('div', 'box sheet'), x = make('button', 'go', '閉じる'), inner = make('div', 'scroll');
  over.setAttribute('role', 'dialog'); over.setAttribute('aria-label', title);
  inner.append(...body); box.append(make('b', '', title), inner, x); over.append(box);
  x.onclick = () => over.remove();
  over.onclick = e => { if (e.target === over) over.remove(); };
  document.body.append(over); x.focus({ preventScroll: true });
  return over;
}
const FACE = ['','歩','香','桂','銀','金','角','飛','玉','と','杏','圭','全','','馬','龍'];
function guide() {
  sheet('駒の動き', make('p', 'note', '●は1マス、○はその向きにどこまでも動けます（上が前）。盤の駒を押しても、動ける所が出ます。'), ...GUIDE.map(([t, name, text]) => {
    const row = make('div', 'gd'), grid = make('div', 'gg'), txt = make('div');
    grid.setAttribute('aria-hidden', 'true');
    shape(t).forEach((v, i) => grid.append(i === 12 ? make('i', 'me' + (t > 8 ? ' pro' : ''), FACE[t]) : make('i', v ? 'm' + v : '')));
    txt.append(make('b', '', name), make('span', '', text)); row.append(grid, txt);
    return row;
  }));
}
/* ---- 盤と駒の見た目・補助の設定 ---- */
const LKEY = 'shogi-look';
const CHOICES = {
  board: ['盤の色', [['wood', '木（標準）'], ['cream', 'クリーム'], ['sky', '空色'], ['sakura', 'さくら色']]],
  piece: ['駒の見た目', [['plain', 'ふつう'], ['bold', 'はっきりした太字'], ['move', '動ける向きの印つき'], ['big', '大きい文字']]],
  text: ['文字の大きさ', [['mid', 'ふつう'], ['large', '大きい']]],
  vol: ['音の大きさ', [['low', '小さい'], ['mid', 'ふつう'], ['high', '大きい']]]
};
const opt = { board: 'wood', piece: 'plain', text: 'mid', vol: 'mid', danger: false, take: false, slip: false, voice: false };
try {
  const o = JSON.parse(localStorage.getItem(LKEY)) || {};
  for (const k in CHOICES) if (CHOICES[k][1].some(c => c[0] === o[k])) opt[k] = o[k];
  opt.danger = o.danger === true; opt.take = o.take === true; opt.slip = o.slip === true; opt.voice = o.voice === true;
} catch (e) {}
const wear = () => { document.documentElement.dataset.board = opt.board; document.documentElement.dataset.piece = opt.piece; document.documentElement.dataset.text = opt.text; };
wear();
// 「動ける向きの印つき」の時だけ、駒のふちに印を足す(丸=1マス、棒=どこまでも)
function dress(el, t) {
  if (opt.piece !== 'move') return el;
  for (const d of STEP[t] || []) el.append(make('i', 'dir d' + d));
  for (const d of SLIDE[t] || []) el.append(make('i', 'dir far d' + d));
  if (t === 3) el.append(make('i', 'dir k0'), make('i', 'dir k1'));
  return el;
}
// 設定の中身: 音・2度押し・盤と駒・文字の大きさ・読み上げ。assist: 補助の表示(コンピュータとの対局だけ)、tap: 2度押し(観戦では出さない)
function settingRows(changed, { assist = false, tap = true, voice = true } = {}) {
  const set = (k, v) => { opt[k] = v; try { localStorage.setItem(LKEY, JSON.stringify(opt)); } catch (e) {} wear(); changed(); };
  const picks = Object.entries(CHOICES).map(([k, [name, list]]) => {
    const l = make('label', 'opt'), s = make('select');
    list.forEach(([v, text]) => s.add(new Option(text, v))); s.value = opt[k]; s.onchange = () => { set(k, s.value); if (k === 'vol') play('move'); };
    l.append(make('span', '', name), s);
    return l;
  }), rows = [], sound = make('button');
  soundButton(sound); rows.push(sound);
  if (tap) { const b = make('button'); tapButton(b, changed); rows.push(b, make('p', 'note', 'オンにすると、行き先のマスをもう一度押した時だけ指します。押しまちがいを防げます。')); }
  rows.push(...picks);
  for (const [k, name, text, extra] of [['voice', '指した手を読み上げる', '「ななろく ふ」のように声で知らせます。声が出ない端末もあります。'],
    ['slip', '指す前にあぶない手を知らせる', '駒をただで取られる手や、詰まされる手を指そうとした時に、一度たずねます。指すまでに少し時間がかかります。', 1],
    ['danger', '危ない駒を知らせる', '取られると損になりそうな自分の駒に、オレンジの三角を付けます。動かすと取られそうな行き先は、オレンジの丸になります。', 1],
    ['take', '取れる駒を知らせる', '今すぐ取れる相手の駒に、緑の三角を付けます。取ると得になりそうな駒は、濃い緑です。', 1]]) {
    if (extra && !assist || k === 'voice' && !voice) continue;
    const b = make('button'), show = () => { b.textContent = `${name}：${opt[k] ? 'オン' : 'オフ'}`; b.setAttribute('aria-pressed', opt[k]); };
    b.onclick = () => { set(k, !opt[k]); show(); if (k === 'voice') { if (opt.voice) speak('読み上げます'); else hush(); } }; show();
    rows.push(b, make('p', 'note', text));
  }
  if (assist) rows.push(make('p', 'note', '危ない駒と取れる駒は、次の1回の取り合いだけを見た目安です。'));
  return rows;
}
function settingButton(el, changed, o) { el.onclick = () => sheet('設定', ...settingRows(changed, o)); }
// メニュー: ふだん使わない操作を、種類ごとのタブにまとめて出す
// get() は [{ name, note(印の数), items: [{ label, text(説明), href か run }], rows: 項目のかわりに出す中身を作る関数 }] を返す
function menuButton(el, get) {
  let at = 0; // 前に開いていたタブ
  el.setAttribute('aria-haspopup', 'dialog');
  el.onclick = () => {
    const tabs = get().filter(t => t.rows || t.items.length), bar = make('div', 'tabs'), pane = make('div', 'mpane'), win = sheet('メニュー', pane);
    bar.setAttribute('role', 'tablist'); pane.setAttribute('role', 'tabpanel');
    const open = i => {
      at = i;
      [...bar.children].forEach((b, k) => { b.setAttribute('aria-selected', k === i); b.tabIndex = k === i ? 0 : -1; });
      pane.setAttribute('aria-label', tabs[i].name); pane.parentNode.scrollTop = 0;
      pane.replaceChildren(...(tabs[i].rows ? tabs[i].rows() : tabs[i].items.map(x => {
        const b = make(x.href ? 'a' : 'button', x.href ? 'btn item' : 'item', x.label);
        if (x.text) b.append(make('small', '', x.text));
        if (x.href) { b.href = x.href; b.onclick = () => setTimeout(() => win.remove()); } else b.onclick = () => { win.remove(); x.run(); };
        return b;
      })));
    };
    tabs.forEach((t, i) => { const b = make('button', t.note ? 'dot' : '', t.name); b.setAttribute('role', 'tab'); if (t.note) b.setAttribute('aria-label', `${t.name}。お知らせ${t.note}件`); b.onclick = () => open(i); bar.append(b); });
    bar.onkeydown = e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { open((at + d + tabs.length) % tabs.length); bar.children[at].focus(); } };
    pane.parentNode.before(bar); open(Math.min(at, tabs.length - 1));
  };
}
const GKEY = 'shogi-games';
const loadGames = () => { let t = null; try { t = localStorage.getItem(GKEY); } catch (e) {} return readGames(t); };
function togglePin(id) { try { localStorage.setItem(GKEY, JSON.stringify(pinGame(loadGames(), id))); } catch (e) {} }
function setMemo(id, text) { try { localStorage.setItem(GKEY, JSON.stringify(memoGame(loadGames(), id, text))); return true; } catch (e) { return false; } }
function keepGame(x) { try { localStorage.setItem(GKEY, JSON.stringify(putGame(loadGames(), x))); } catch (e) {} }
const SAVE = 'shogi-v1', sideOf = cfg => cfg.handicap ? (cfg.who === 'cpu' ? 1 : -1) : cfg.me;
function keepCpu(s, r) {
  const me = sideOf(s.cfg), cpu = `コンピュータ（強さ${s.cfg.level}）`;
  keepGame({ id: s.gid, t: Date.now(), h: s.cfg.handicap, moves: s.moves, names: me > 0 ? ['あなた', cpu] : [cpu, 'あなた'], r, me, cfg: s.cfg });
}
// 新しい対局を始める前に、指しかけの対局があれば棋譜の一覧に残す
function stash() {
  let t = null;
  try { t = localStorage.getItem(SAVE); } catch (e) {}
  const s = readSave(t), g = new Game(s.cfg.handicap);
  s.moves.forEach(m => g.play(m));
  if (s.gid && s.moves.length > 1 && !s.resigned && !g.result()) keepCpu(s, null);
}
const NKEY = 'shogi-notes', PKEY = 'shogi-scores', read = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const loadNotes = () => readNotes(read(NKEY)), saveNotes = a => write(NKEY, a), loadScores = () => readScores(read(PKEY));
// 振り返りが終わった時: 自分の悪手を復習ノートへ、時期ごとの点を記録へ。足した問題の数を返す
function learnFrom({ gid, moves, rates, marks, handicap, me }) {
  const old = loadNotes(), t = Date.now(), all = addNotes(old, { gid, moves, marks, handicap, me, t }), n = all.filter(x => !old.some(y => y.id === x.id)).length;
  saveNotes(all); write(PKEY, addScore(loadScores(), gid, (loadRecord().find(x => x.id === gid) || { t }).t, digest(moves, rates, marks, handicap, me), countHabits(marks, me)));
  return n;
}
// 悪手の種類の表(戦績と復習ノートで使う)
function habitPanel() {
  const h = habits(loadScores()), top = h.rows[0];
  if (!h.n || !top) return [];
  const box = make('div', 'habits'), max = Math.max(...h.rows.map(x => Math.max(x.now || 0, x.old || 0)));
  h.rows.forEach(x => {
    const row = make('div'), bar = make('i'), was = x.old === null ? '' : x.now < x.old - .05 ? '（へりました）' : x.now > x.old + .05 ? '（ふえました）' : '（同じくらい）';
    bar.style.width = Math.max(2, (x.now || 0) / max * 100) + '%'; bar.setAttribute('aria-hidden', 'true');
    row.append(make('span', '', x.name), make('b', '', `1局に${(x.now || 0).toFixed(1)}回${was}`), bar); box.append(row);
  });
  const out = [make('b', 'sub', `悪手の種類（最近${h.n}局）`), box];
  if (top.now) { const a = make('a', 'btn tip', top.go); a.href = top.href; out.push(make('p', 'aim', `いちばん多いのは「${top.name}」です。${top.tip}`), a); }
  return out;
}
const loadRecord = () => { let t = null; try { t = localStorage.getItem(RKEY); } catch (e) {} return readRecord(t); };
function addRecord(x) { try { localStorage.setItem(RKEY, JSON.stringify(putRecord(loadRecord(), x))); } catch (e) {} }
// extra: 続けた日数やバッジなど、下に足して見せるもの
function showRecord(extra = []) {
  const list = loadRecord(), s = summary(list);
  if (!list.length) { sheet('戦績', make('p', 'note', 'まだ対局の記録がありません。コンピュータとの対局が終わると、ここに残ります。'), ...extra); return; }
  const table = (head, rows) => {
    const t = make('table', 'rec'), line = (tag, cells) => { const tr = make('tr'); cells.forEach(c => tr.append(make(tag, '', c))); t.append(tr); };
    line('th', [head, '勝', '負', '分']); rows.forEach(r => line('td', [r.name, r.win, r.lose, r.draw]));
    return t;
  };
  const day = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
  const ways = [make('p', 'bests', [s.best.now > 1 && `いま${s.best.now}連勝中`, s.best.row > 1 && `いちばん長い連勝 ${s.best.row}`, s.best.level && `平手で勝った強さ ${s.best.level}まで`, s.best.short < Infinity && `いちばん早い勝ち ${s.best.short}手`, `いちばん長い対局 ${s.best.long}手`].filter(Boolean).join('　／　'))];
  const rk = grade(list), rank = make('div', 'rank'); rank.append(make('b', '', rk.name), make('span', '', rk.next ? `つぎは${rk.next}：${rk.how}` : 'いちばん上の段です'));
  const by = months(list), g = growth(loadScores()), more = [];
  if (by.length > 1) more.push(table('月ごと', by));
  if (g.n) {
    const t = make('table', 'rec'), line = (tag, cells) => { const tr = make('tr'); cells.forEach(c => tr.append(make(tag, '', c))); t.append(tr); };
    line('th', ['振り返りの点', `最近${g.n}局`, 'その前']); g.rows.forEach(x => line('td', [x.name, x.now === null ? '—' : x.now + '点', x.old === null ? '—' : x.old + '点'])); more.push(t);
    if (g.weak) more.push(make('p', 'note', `いまは${g.weak}の点が低めです。` + { 序盤: '「戦法と手筋」の囲いと戦法を、自分で指してみるのがおすすめです。', 中盤: '「戦法と手筋」の中盤の手筋と、「復習ノート」がおすすめです。', 終盤: '「詰将棋」と、終盤の手筋がおすすめです。' }[g.weak]));
  }
  more.push(...habitPanel());
  const recent = make('div', 'recent');
  list.slice(-10).reverse().forEach(x => recent.append(make('div', '', `${day(x.t)}　${x.r > 0 ? '勝ち' : x.r < 0 ? '負け' : '引き分け'}　強さ${x.lv}・${HANDICAPS[x.h].name}　${x.n}手（${x.why}）${x.st ? '　' + x.st : ''}${x.ca ? '・' + x.ca : ''}`)));
  sheet('戦績', rank, make('p', 'total', `${s.all.win}勝 ${s.all.lose}敗` + (s.all.draw ? ` ${s.all.draw}分` : '')), ...ways, table('駒落ち', s.rows), table('相手の強さ', s.levels), ...(s.styles.length ? [table('自分の戦い方', s.styles)] : []), ...more,
    make('b', 'sub', '最近の対局'), recent, ...extra, make('p', 'note', '級と段は、このアプリの中だけの目安です。この端末の中だけに保存しています。'));
}
// 形勢のグラフ。上に行くほど me の側が有利。押すとその手の局面へ
function graph(el, rates, total, me, at, marks, onPick, who = 'あなた') {
  const W = 340, H = 120, NS = 'http://www.w3.org/2000/svg', x = i => 6 + (W - 12) * i / Math.max(1, total), y = v => 6 + (H - 12) * (1 - chance(v * me));
  const svg = document.createElementNS(NS, 'svg'), add = (tag, o) => { const e = document.createElementNS(NS, tag); for (const k in o) e.setAttribute(k, o[k]); svg.append(e); };
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', '形勢のグラフ。上に行くほど' + who + 'が有利');
  const pts = rates.map((r, i) => `${x(i).toFixed(1)},${y(r.v).toFixed(1)}`);
  if (pts.length > 1) add('polygon', { points: `${x(0)},${H / 2} ${pts.join(' ')} ${x(pts.length - 1)},${H / 2}`, class: 'ga' });
  for (const q of [.25, .75]) add('line', { x1: 0, x2: W, y1: 6 + (H - 12) * q, y2: 6 + (H - 12) * q, class: 'gm gh' });
  add('line', { x1: 0, x2: W, y1: H / 2, y2: H / 2, class: 'gm' });
  add('line', { x1: x(at), x2: x(at), y1: 0, y2: H, class: 'gc' });
  add('polyline', { points: pts.join(' '), class: 'gl' });
  marks.forEach((m, i) => { if (m && rates[i + 1]) add('circle', { cx: x(i + 1), cy: y(rates[i + 1].v), r: m.side === me ? 4 : 3, class: (m.mark === '×' ? 'gx' : 'gq') + (m.side === me ? '' : ' op') }); });
  if (rates[at]) add('circle', { cx: x(at), cy: y(rates[at].v), r: 5, class: 'gn' });
  svg.onclick = e => { const b = svg.getBoundingClientRect(); onPick(Math.max(0, Math.min(total, Math.round(((e.clientX - b.left) / b.width * W - 6) / (W - 12) * total)))); };
  el.replaceChildren(svg);
}
// グラフの下のくわしい説明。押すと onPick(手数) へ。redo を渡すと「この手の前から指し直す」を出す
function details(el, { moves, rates, marks, handicap, me, at, who = 'あなた', onPick, redo, onLine, res = null }) {
  const out = [], sum = at === moves.length ? story(moves, rates, marks, me, handicap, res, who) : [], m = marks[at - 1], fine = goods(moves, rates, marks, me, handicap), hit = fine.find(x => x.n === at), d = digest(moves, rates, marks, handicap, me), pct = v => Math.round(chance(v * me) * 100);
  if (sum.length) { const box = make('div', 'why sum'); box.append(make('b', '', 'この対局のまとめ'), ...sum.map(t => make('span', '', t + '。'))); out.push(box); }
  if (rates[at]) out.push(make('p', 'pct', `${at ? at + '手目のあと' : '開始の局面'}：${who}の勝ちやすさ 約${pct(rates[at].v)}%` + (at && rates[at - 1] ? `（前の局面は ${pct(rates[at - 1].v)}%）` : '')));
  if (m) {
    const g = new Game(handicap); moves.slice(0, at - 1).forEach(x => g.play(x));
    const box = make('div', 'why');
    box.append(make('b', '', `${m.mark} ${at}手目 ${m.side > 0 ? '▲' : '△'}${moveName(g, moves[at - 1], last(g))}：${m.name}かもしれません`));
    if (m.why) box.append(make('span', '', m.why + '。'));
    box.append(make('span', '', `おすすめは ${moveName(g, m.best, last(g))}`));
    if (m.pv.length > 1) {
      const h = new Game(handicap); moves.slice(0, at - 1).forEach(x => h.play(x));
      box.append(make('span', '', 'そのあとの読み：' + kifu(m.pv, handicap, h).map(k => k.text).join(' ')));
      if (onLine) { const b = make('button', '', 'おすすめの手順を盤で見る'); b.onclick = () => onLine(at - 1, m.pv); box.append(b); }
    }
    if (redo && m.side === me) { const b = make('button', '', 'この手の前から指し直す'); b.onclick = () => redo(at - 1); box.append(b); }
    out.push(box);
  }
  if (hit) {
    const g = new Game(handicap); moves.slice(0, at - 1).forEach(x => g.play(x));
    const box = make('div', 'why nice'); box.append(make('b', '', `◎ ${at}手目 ${me > 0 ? '▲' : '△'}${moveName(g, moves[at - 1], last(g))}：よかった手`), make('span', '', hit.why + '。')); out.push(box);
  }
  if (fine.length) {
    const row = make('div', 'turns nice'); row.append(make('span', '', `${who}のよかった手`));
    fine.forEach(x => { const b = make('button', x.n === at ? 'now' : '', `${x.n}手目 ◎`); b.setAttribute('aria-label', `${x.n}手目、よかった手`); b.onclick = () => onPick(x.n); row.append(b); });
    out.push(row);
  }
  if (d.turning.length) {
    const row = make('div', 'turns'); row.append(make('span', '', '形勢が動いた手'));
    d.turning.forEach(t => { const b = make('button', t.n === at ? 'now' : '', `${t.n}手目 ${t.mark}`); b.setAttribute('aria-label', `${t.n}手目、${t.side === me ? who : '相手'}の${t.mark === '×' ? '悪手' : '疑問手'}`); b.onclick = () => onPick(t.n); row.append(b); });
    out.push(row);
  }
  if (d.phases.length) {
    const box = make('div', 'phases');
    d.phases.forEach(p => { const c = make('div'); c.append(make('span', '', p.name), make('b', '', p.score + '点')); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${p.name} ${p.score}点`); box.append(c); });
    out.push(make('span', 'pcap', `${who}の指し手の点（形勢を落とさないほど高い）`), box);
  }
  if (d.total) out.push(make('p', 'note', `${who}の手がコンピュータのおすすめと同じだった数：${d.match}/${d.total}手。短く読んだ目安です。`));
  el.replaceChildren(...out);
}

// 盤を横になぞって前後の手へ。左へなぞると次の手
function swipe(el, step) {
  let x = 0, y = 0, on = false;
  el.addEventListener('touchstart', e => { on = e.touches.length === 1; if (on) { x = e.touches[0].clientX; y = e.touches[0].clientY; } }, { passive: true });
  el.addEventListener('touchend', e => {
    if (!on) return;
    on = false;
    const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
  }, { passive: true });
}

/* ---- 読み上げ ---- */
const hush = () => { try { speechSynthesis.cancel(); } catch (e) {} };
function speak(text) {
  if (!opt.voice) return;
  try { if (speechSynthesis.pending) hush(); const u = new SpeechSynthesisUtterance(text); u.lang = 'ja-JP'; speechSynthesis.speak(u); } catch (e) {}
}
// 最後の手を読む
function sayMove(moves, handicap = 0, more = '') {
  if (!opt.voice || !moves.length) return;
  const k = kifu(moves, handicap).pop();
  speak((handicap ? ['したて', 'うわて'] : ['せんて', 'ごて'])[k.side > 0 ? 0 : 1] + '、' + yomi(k.text.slice(1)) + (more ? '。' + more : ''));
}

/* ---- キーボードと画面読み上げ(VoiceOver など) ---- */
// 盤を描いたあとに呼ぶ。マスに名前を付け、矢印キーで動けるようにする。names は [手前の側, 向こうの側] の呼び方
let cell = 40, byKey = false;
document.addEventListener('pointerdown', () => { byKey = false; }, true);
function label(board, g, view, names = ['自分の', '相手の']) {
  board.setAttribute('role', 'group'); board.setAttribute('aria-label', '将棋盤。矢印キーで動けます');
  [...board.children].forEach((d, i) => {
    const sq = view > 0 ? i : 80 - i, p = g.board[sq], has = c => d.classList.contains(c);
    d.setAttribute('role', 'button'); d.tabIndex = i === cell ? 0 : -1;
    d.setAttribute('aria-label', square(sq) + ' ' + (p ? names[p * view > 0 ? 0 : 1] + KNAME[Math.abs(p)] : '空き') + (has('sel') ? '、選択中' : '') + (has('can') ? '、ここに動かせます' : '') + (has('chk') ? '、王手' : '') + (has('last') ? '、いま動いた所' : ''));
  });
  document.querySelectorAll('.stand .h').forEach(h => {
    const n = h.querySelector('b'), pc = h.querySelector('.pc');
    h.setAttribute('role', 'button'); h.tabIndex = 0;
    h.setAttribute('aria-label', `持ち駒 ${KNAME[FACE.indexOf(pc.firstChild.textContent)] || ''} ${n ? n.textContent : 1}枚` + (h.classList.contains('sel') ? '、選択中' : ''));
  });
  if (!board.dataset.keys) {
    board.dataset.keys = '1';
    board.addEventListener('keydown', e => {
      const step = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (!step) return;
      e.preventDefault(); byKey = true;
      if (Math.abs(step) === 1 ? cell % 9 + step < 0 || cell % 9 + step > 8 : cell + step < 0 || cell + step > 80) return;
      board.children[cell].tabIndex = -1; cell += step; board.children[cell].tabIndex = 0; board.children[cell].focus();
    });
    board.addEventListener('focusin', e => { const i = [...board.children].indexOf(e.target); if (i >= 0) cell = i; });
  }
  // 描き直しで消えた目印を、キーで操作している時だけ元のマスへ戻す
  if (byKey && (!document.activeElement || document.activeElement === document.body)) board.children[cell].focus({ preventScroll: true });
}
document.addEventListener('keydown', e => {
  const t = e.target;
  if ((e.key === 'Enter' || e.key === ' ') && t.matches && t.matches('.sq,.stand .h')) { e.preventDefault(); byKey = true; t.click(); }
  if (e.key === 'Escape') { // いちばん上の窓を「やめる・閉じる」
    const w = [...document.querySelectorAll('.over')].filter(x => !x.hidden).pop();
    const b = w && w.querySelector('#pcancel,#rn,#slback,#close,.sheet>.go');
    if (b) b.click();
  }
});

/* ---- 盤の描画(定跡・2人対戦で共用) ---- */
// o: { g, view, last, sel, pend, list, tip, handicap, names:[先手,後手], turn, onSq, onHand }
function draw(o) {
  const { g, view, last = null, sel = null, pend = null, list = [], tip = null, handicap = 0 } = o;
  const face = p => {
    const t = Math.abs(p), d = make('div', 'pc' + (t > 8 ? ' pro' : '') + (p * view > 0 ? '' : ' gote'), t === 8 ? ((handicap ? p < 0 : p > 0) ? '王' : '玉') : FACE[t]);
    return dress(d, t);
  };
  const check = g.inCheck() ? g.king[g.side > 0 ? 0 : 1] : -1, attackers = checkers(g), on = (m, sq) => m !== null && ((m >> 7 & 127) === sq || (m & 127) === sq), board = document.getElementById('board');
  board.replaceChildren(...Array.from({ length: 81 }, (_, i) => {
    const sq = view > 0 ? i : 80 - i, p = g.board[sq], can = list.some(m => (m >> 7 & 127) === sq);
    const d = make('div', ['sq', on(last, sq) && 'last', on(tip, sq) && 'hint', sel === sq && 'sel', check === sq && 'chk', attackers.includes(sq) && 'atk', can && 'can', can && p && 'cap', pend === sq && 'pend'].filter(Boolean).join(' '));
    if (p) d.append(face(p));
    d.onclick = () => o.onSq(sq);
    return d;
  }));
  coords(view < 0);
  for (const [id, side] of [['st-top', -view], ['st-bot', view]]) {
    const el = document.getElementById(id), w = make('span', 'who', o.names[side > 0 ? 0 : 1]), c = make('time');
    c.id = id + '-t'; w.append(c); el.replaceChildren(w); el.classList.toggle('turn', o.turn === side);
    for (let t = 7; t >= 1; t--) {
      const n = g.hand[side > 0 ? 0 : 1][t];
      if (!n) continue;
      const mine = side === g.side, h = make('div', 'h' + (mine && sel === 81 + t ? ' sel' : '') + (mine && tip !== null && (tip & 127) === 81 + t ? ' hint' : ''));
      h.append(face(t * side)); if (n > 1) h.append(make('b', '', n));
      h.onclick = () => { if (mine) o.onHand(81 + t); };
      el.append(h);
    }
  }
  const s = handicap ? ['下手の', '上手の'] : ['先手の', '後手の'];
  label(board, g, view, view > 0 ? s : s.reverse());
  return face;
}
root.ShogiUI = { slipText, story, grade, DAN, goods, HABITS, wait, dueNotes, nextDue, loadScores, habits, habitOf, habitPanel, DONE, markNote, nextNote, loadNotes, saveNotes, learnFrom, setMemo, chance, advise, pinGame, putRecord, readRecord, swipe, loadRecord, details, digest, reason, moveName, HORDER, speak, sayMove, label, draw, sheet, make, opt, dress, settingRows, settingButton, menuButton, yomi, togglePin, loadGames, keepGame, keepCpu, stash, sideOf, SAVE, parseKif, readSave, LIMITS, remain, risky, captures, unsafe, legalMoves, AGREED, twice, guide, addRecord, showRecord, graph, judge, FACE, kifu, kifText, checkers, clock, play, flash, coords, copyButton, kifuList, askPromotion };
})(this);
