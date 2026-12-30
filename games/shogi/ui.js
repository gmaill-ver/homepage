// 将棋の画面で共用する部品(棋譜・効果音・コピー・王手の表示)。index.html と online.html、テスト(node)で使う。
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined';
const { Game, HANDICAPS } = isNode ? require('./engine.js') : root.Shogi;

/* ---- 棋譜 ---- */
const FILES = '９８７６５４３２１', RANKS = '一二三四五六七八九';
const KNAME = ['', '歩', '香', '桂', '銀', '金', '角', '飛', '玉', 'と', '成香', '成桂', '成銀', '', '馬', '龍'];
const square = sq => FILES[sq % 9] + RANKS[sq / 9 | 0];

// 指し手の列を [{ side, text(画面用), kif(他の将棋アプリでも読める書き方) }] にする
function kifu(moves, handicap = 0) {
  const g = new Game(handicap);
  let prev = -1;
  return moves.map(m => {
    const f = m & 127, t = m >> 7 & 127, side = g.side;
    const type = f > 80 ? f - 81 : Math.abs(g.board[f]);
    const name = (t === prev ? '同　' : square(t)) + KNAME[type] + (m >> 14 ? '成' : '') + (f > 80 ? '打' : '');
    g.play(m); prev = t;
    return { side, text: (side > 0 ? '▲' : '△') + name, kif: name + (f > 80 ? '' : `(${9 - f % 9}${(f / 9 | 0) + 1})`) };
  });
}
// コピー用の文章(KIF形式)。names は [先手または下手, 後手または上手]、res は game.result() の形
function kifText(moves, handicap, names, res) {
  const [a, b] = handicap ? ['下手', '上手'] : ['先手', '後手'];
  const out = ['手合割：' + HANDICAPS[handicap].name, `${a}：${names[0]}`, `${b}：${names[1]}`, '手数----指手---------'];
  kifu(moves, handicap).forEach((k, i) => out.push(String(i + 1).padStart(4) + ' ' + k.kif));
  if (res) {
    if (['投了', '詰み', '千日手'].includes(res.reason)) out.push(String(moves.length + 1).padStart(4) + ' ' + res.reason);
    out.push(`まで${moves.length}手で` + (res.winner === 0 ? res.reason : (res.winner > 0 ? a : b) + 'の勝ち'));
  }
  return out.join('\n') + '\n';
}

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

if (isNode) { module.exports = { kifu, kifText, checkers, clock, square }; return; }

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
async function copyButton(el, text) {
  const ok = await copy(text), label = '棋譜をコピー';
  el.textContent = ok ? 'コピーしました' : 'コピーできませんでした';
  setTimeout(() => { el.textContent = label; }, 1800);
}
// 棋譜の一覧。at は選んでいる手(0は開始前)、onPick があれば押せる
function kifuList(el, moves, handicap, at, onPick) {
  const list = kifu(moves, handicap).map((k, i) => {
    const d = document.createElement(onPick ? 'button' : 'div');
    d.className = 'mv' + (i + 1 === at ? ' at' : '');
    const n = document.createElement('small'); n.textContent = i + 1;
    d.append(n, k.text);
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
root.ShogiUI = { kifu, kifText, checkers, clock, play, soundButton, flash, coords, copyButton, kifuList, askPromotion };
})(this);
