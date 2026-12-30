// 将棋の画面で共用する部品(棋譜・効果音・コピー・王手の表示)。index.html と online.html、テスト(node)で使う。
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined';
const { Game, HANDICAPS, STEP, SLIDE } = isNode ? require('./engine.js') : root.Shogi;

/* ---- 棋譜 ---- */
const FILES = '９８７６５４３２１', RANKS = '一二三四五六七八九';
const KNAME = ['', '歩', '香', '桂', '銀', '金', '角', '飛', '玉', 'と', '成香', '成桂', '成銀', '', '馬', '龍'];
const square = sq => FILES[sq % 9] + RANKS[sq / 9 | 0];

// 指し手の列を [{ side, text(画面用), kif(他の将棋アプリでも読める書き方) }] にする
// from を渡すと、その局面(先手・後手の番も)から数える
function kifu(moves, handicap = 0, from = null) {
  const g = from || new Game(handicap);
  let prev = -1;
  return moves.map(m => {
    const f = m & 127, t = m >> 7 & 127, side = g.side;
    const type = f > 80 ? f - 81 : Math.abs(g.board[f]);
    const name = (t === prev ? '同　' : square(t)) + KNAME[type] + (m >> 14 ? '成' : '') + (f > 80 ? '打' : '');
    g.play(m); prev = t;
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
const putGame = (list, x) => [x, ...list.filter(y => y.id !== x.id)].slice(0, GMAX);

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
// rates[i] = i手目のあとの { v: 先手から見た形勢, best: おすすめの手 }。勝ちやすさが大きく下がった手に印を付ける
function judge(moves, rates, handicap = 0) {
  let side = handicap ? -1 : 1;
  return moves.map((m, i) => {
    const a = rates[i], b = rates[i + 1], s = side;
    side = -side;
    if (!a || !b || !a.best || a.best === m) return null;
    const drop = chance(a.v * s) - chance(b.v * s);
    return drop < .15 ? null : { mark: drop < .3 ? '？' : '×', name: drop < .3 ? '疑問手' : '悪手', best: a.best, side: s };
  });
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
  return { all: count(list), rows, levels };
}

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

if (isNode) { module.exports = { kifu, kifText, checkers, clock, square, chance, judge, readRecord, putRecord, summary, GUIDE, shape, parseKif, readSave, readGames, putGame, LIMITS, remain, risky, captures, unsafe, legalMoves, AGREED }; return; }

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
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + len);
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
  piece: ['駒の見た目', [['plain', 'ふつう'], ['bold', 'はっきりした太字'], ['move', '動ける向きの印つき']]]
};
const opt = { board: 'wood', piece: 'plain', danger: false, take: false };
try {
  const o = JSON.parse(localStorage.getItem(LKEY)) || {};
  for (const k in CHOICES) if (CHOICES[k][1].some(c => c[0] === o[k])) opt[k] = o[k];
  opt.danger = o.danger === true; opt.take = o.take === true;
} catch (e) {}
const wear = () => { document.documentElement.dataset.board = opt.board; document.documentElement.dataset.piece = opt.piece; };
wear();
// 「動ける向きの印つき」の時だけ、駒のふちに印を足す(丸=1マス、棒=どこまでも)
function dress(el, t) {
  if (opt.piece !== 'move') return el;
  for (const d of STEP[t] || []) el.append(make('i', 'dir d' + d));
  for (const d of SLIDE[t] || []) el.append(make('i', 'dir far d' + d));
  if (t === 3) el.append(make('i', 'dir k0'), make('i', 'dir k1'));
  return el;
}
// assist: 補助の表示も選べるようにする(コンピュータとの対局だけ)
function lookButton(el, changed, assist) {
  el.onclick = () => {
    const set = (k, v) => { opt[k] = v; try { localStorage.setItem(LKEY, JSON.stringify(opt)); } catch (e) {} wear(); changed(); };
    const rows = Object.entries(CHOICES).map(([k, [name, list]]) => {
      const l = make('label', 'opt'), s = make('select');
      list.forEach(([v, text]) => s.add(new Option(text, v))); s.value = opt[k]; s.onchange = () => set(k, s.value);
      l.append(make('span', '', name), s);
      return l;
    });
    if (assist) for (const [k, name, text] of [
      ['danger', '危ない駒を知らせる', '取られると損になりそうな自分の駒に、オレンジの三角を付けます。動かすと取られそうな行き先は、オレンジの丸になります。'],
      ['take', '取れる駒を知らせる', '今すぐ取れる相手の駒に、緑の三角を付けます。取ると得になりそうな駒は、濃い緑です。']]) {
      const b = make('button'), show = () => { b.textContent = `${name}：${opt[k] ? 'オン' : 'オフ'}`; b.setAttribute('aria-pressed', opt[k]); };
      b.onclick = () => { set(k, !opt[k]); show(); }; show();
      rows.push(b, make('p', 'note', text));
    }
    if (assist) rows.push(make('p', 'note', '次の1回の取り合いだけを見た目安です。'));
    sheet(assist ? '盤と補助' : '盤と駒', ...rows);
  };
}
const GKEY = 'shogi-games';
const loadGames = () => { let t = null; try { t = localStorage.getItem(GKEY); } catch (e) {} return readGames(t); };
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
const loadRecord = () => { let t = null; try { t = localStorage.getItem(RKEY); } catch (e) {} return readRecord(t); };
function addRecord(x) { try { localStorage.setItem(RKEY, JSON.stringify(putRecord(loadRecord(), x))); } catch (e) {} }
function showRecord() {
  const list = loadRecord(), s = summary(list);
  if (!list.length) { sheet('戦績', make('p', 'note', 'まだ記録がありません。コンピュータとの対局が終わると、ここに残ります。')); return; }
  const table = (head, rows) => {
    const t = make('table', 'rec'), line = (tag, cells) => { const tr = make('tr'); cells.forEach(c => tr.append(make(tag, '', c))); t.append(tr); };
    line('th', [head, '勝', '負', '分']); rows.forEach(r => line('td', [r.name, r.win, r.lose, r.draw]));
    return t;
  };
  const day = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
  const recent = make('div', 'recent');
  list.slice(-10).reverse().forEach(x => recent.append(make('div', '', `${day(x.t)}　${x.r > 0 ? '勝ち' : x.r < 0 ? '負け' : '引き分け'}　強さ${x.lv}・${HANDICAPS[x.h].name}　${x.n}手（${x.why}）`)));
  sheet('戦績', make('p', 'total', `${s.all.win}勝 ${s.all.lose}敗` + (s.all.draw ? ` ${s.all.draw}分` : '')), table('駒落ち', s.rows), table('相手の強さ', s.levels),
    make('b', 'sub', '最近の対局'), recent, make('p', 'note', 'この端末の中だけに保存しています。'));
}
// 形勢のグラフ。上に行くほど me の側が有利。押すとその手の局面へ
function graph(el, rates, total, me, at, marks, onPick, who = 'あなた') {
  const W = 340, H = 96, NS = 'http://www.w3.org/2000/svg', x = i => 6 + (W - 12) * i / Math.max(1, total), y = v => 6 + (H - 12) * (1 - chance(v * me));
  const svg = document.createElementNS(NS, 'svg'), add = (tag, o) => { const e = document.createElementNS(NS, tag); for (const k in o) e.setAttribute(k, o[k]); svg.append(e); };
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', '形勢のグラフ。上に行くほど' + who + 'が有利');
  const pts = rates.map((r, i) => `${x(i).toFixed(1)},${y(r.v).toFixed(1)}`);
  if (pts.length > 1) add('polygon', { points: `${x(0)},${H / 2} ${pts.join(' ')} ${x(pts.length - 1)},${H / 2}`, class: 'ga' });
  add('line', { x1: 0, x2: W, y1: H / 2, y2: H / 2, class: 'gm' });
  add('line', { x1: x(at), x2: x(at), y1: 0, y2: H, class: 'gc' });
  add('polyline', { points: pts.join(' '), class: 'gl' });
  marks.forEach((m, i) => { if (m && m.side === me && rates[i + 1]) add('circle', { cx: x(i + 1), cy: y(rates[i + 1].v), r: 4, class: m.mark === '×' ? 'gx' : 'gq' }); });
  svg.onclick = e => { const b = svg.getBoundingClientRect(); onPick(Math.max(0, Math.min(total, Math.round(((e.clientX - b.left) / b.width * W - 6) / (W - 12) * total)))); };
  el.replaceChildren(svg);
}
root.ShogiUI = { opt, dress, lookButton, loadGames, keepGame, keepCpu, stash, sideOf, SAVE, parseKif, readSave, LIMITS, remain, risky, captures, unsafe, legalMoves, AGREED, twice, tapButton, guide, addRecord, showRecord, graph, judge, chance, FACE, kifu, kifText, checkers, clock, play, soundButton, flash, coords, copyButton, kifuList, askPromotion };
})(this);
