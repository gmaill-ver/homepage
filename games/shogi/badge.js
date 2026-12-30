// 将棋の「続けた日数」とバッジ。対局・詰将棋・定跡をまとめて数える(この端末の中だけに保存)。index・tsume・joseki とテスト(node)で使う。
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined';
const { PROBLEMS, today } = isNode ? require('./tsume.js') : root.Tsume;
const KEY = 'shogi-log', GOOD = /^\d{4}-\d\d-\d\d$/;
const shift = (day, n) => { const [y, m, d] = day.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };

// 保存: { days: 遊んだ日, clean: 1回で解けた問題, tried: まちがえた・答えを見た問題, joseki: 最後まで見た手順, drill: 自分で指せた手順, seen: 知らせたバッジ }
function readLog(text) {
  let s = null;
  try { s = JSON.parse(text); } catch (e) {}
  const list = k => [...new Set(s && Array.isArray(s[k]) ? s[k].filter(x => typeof x === 'string') : [])];
  return { days: list('days').filter(d => GOOD.test(d)).slice(-800), clean: list('clean'), tried: list('tried'), joseki: list('joseki'), drill: list('drill'), seen: s && Array.isArray(s.seen) ? list('seen') : null };
}
// 遊んだ日: 記録を始める前の対局と「今日の1問」の日も足す
const played = (log, record, tsume) => new Set([...log.days, ...tsume.days, ...record.filter(x => x.t > 0).map(x => today(new Date(x.t)))]);
// 今つづいている日数(今日まだなら昨日まで)と、いちばん長かった日数
function runs(days, day) {
  let now = 0, best = 0, d = days.has(day) ? day : shift(day, -1);
  while (days.has(d)) { now++; d = shift(d, -1); }
  for (const x of days) { if (days.has(shift(x, -1))) continue; let n = 1; while (days.has(shift(x, n))) n++; best = Math.max(best, n); }
  return { now, best };
}
// バッジの一覧。have/need は進みぐあい
function badges({ record, tsume, log, lessons, day }) {
  const wins = record.filter(x => x.r > 0), flat = lv => wins.filter(x => x.h === 0 && x.lv >= lv).length, { best } = runs(played(log, record, tsume), day);
  let row = 0, top = 0; for (const x of record) { row = x.r > 0 ? row + 1 : 0; top = Math.max(top, row); }
  const solved = n => PROBLEMS.filter(p => (!n || p[0] === n) && tsume.solved.includes(p[1])).length, all = n => PROBLEMS.filter(p => p[0] === n).length;
  return [
    ['first', '初', 'はじめの一局', '対局を最後まで指す', record.length, 1], ['win', '勝', 'はじめての勝ち', 'コンピュータに勝つ', wins.length, 1],
    ['row3', '連', '3連勝', '続けて3回勝つ', top, 3], ['g30', '局', '30局', '対局を30回指す', record.length, 30],
    ['lv40', '四', '強さ40に勝つ', '平手で、強さ40以上に勝つ', flat(40), 1], ['lv60', '六', '強さ60に勝つ', '平手で、強さ60以上に勝つ', flat(60), 1], ['lv80', '八', '強さ80に勝つ', '平手で、強さ80以上に勝つ', flat(80), 1],
    ['t10', '詰', '詰将棋10問', '詰将棋を10問解く', solved(), 10], ['clean', '一', '一発正解20問', 'まちがえず、ヒントも見ずに20問解く', log.clean.length, 20],
    ...[1, 3, 5, 7].map(n => ['all' + n, String(n), `${n}手詰め全部`, `${n}手詰めを全部解く`, solved(n), all(n)]),
    ['d3', '三', '3日つづけて', '3日つづけて将棋をする', best, 3], ['d7', '週', '7日つづけて', '7日つづけて将棋をする', best, 7], ['d30', '月', '30日つづけて', '30日つづけて将棋をする', best, 30],
    ['book', '型', '定跡を見た', '囲いと戦法を全部、最後まで見る', log.joseki.length, lessons], ['drill', '手', '定跡を指せた', '囲いと戦法を3つ、自分で最後まで指す', log.drill.length, 3]
  ].map(([id, mark, name, how, have, need]) => ({ id, mark, name, how, need, have: Math.min(have, need), got: have >= need }));
}
const LESSONS = 9; // joseki.js の数(テストで合っているか確認)
if (isNode) { module.exports = { readLog, played, runs, badges, shift, LESSONS }; return; }

/* ---- 画面 ---- */
const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const { make } = root.ShogiUI;
const load = () => readLog(get(KEY)), put = log => { try { localStorage.setItem(KEY, JSON.stringify(log)); } catch (e) {} };
const state = log => ({ record: root.ShogiUI.loadRecord(), tsume: root.Tsume.readTsume(get('shogi-tsume')), log, lessons: LESSONS, day: today() });
// 何かした時に呼ぶ。add は { clean: 問題 } の形。新しいバッジがあれば知らせる
function note(add = {}) {
  const log = load(), day = today();
  if (!log.days.includes(day)) log.days.push(day);
  for (const k in add) if (!log[k].includes(add[k])) log[k].push(add[k]);
  const got = badges(state(log)).filter(b => b.got), fresh = got.filter(b => !(log.seen || []).includes(b.id));
  log.seen = [...new Set([...(log.seen || []), ...got.map(b => b.id)])]; put(log);
  if (fresh.length) toast(fresh.length > 2 ? `バッジを${fresh.length}個もらいました` : 'バッジ：' + fresh.map(b => b.name).join('・'));
}
// 問題をまちがえた・ヒントや答えを見た印(日数には数えない)
function miss(id) { const log = load(); if (!log.tried.includes(id) && !log.clean.includes(id)) { log.tried.push(id); put(log); } }
function toast(text) {
  const d = make('div', 'toast', text); d.setAttribute('role', 'status');
  document.body.append(d); setTimeout(() => d.remove(), 4500);
}
// 戦績の窓に足す中身
function panel() {
  const s = state(load()), days = played(s.log, s.record, s.tsume), r = runs(days, s.day), list = badges(s), cal = make('div', 'cal');
  for (let i = 27; i >= 0; i--) { const d = shift(s.day, -i), c = make('i', days.has(d) ? 'on' : '', String(+d.slice(8))); if (!i) c.classList.add('now'); cal.append(c); }
  cal.setAttribute('role', 'img'); cal.setAttribute('aria-label', `この4週間で将棋をした日は${Array.from({ length: 28 }, (_, i) => days.has(shift(s.day, -i))).filter(Boolean).length}日`);
  const grid = make('div', 'badges');
  list.forEach(b => {
    const d = make('div', b.got ? 'got' : ''), t = make('div'); t.append(make('b', '', b.name), make('span', '', b.got ? b.how : `${b.how}（${b.have}/${b.need}）`));
    d.append(make('i', '', b.mark), t); d.setAttribute('aria-label', `${b.name}、${b.got ? 'もらいました' : 'まだです'}。${b.how}`); d.setAttribute('role', 'group'); grid.append(d);
  });
  return [make('b', 'sub', `続けた日数：${r.now}日（いちばん長くて${r.best}日）`), cal, make('b', 'sub', `バッジ ${list.filter(b => b.got).length}/${list.length}`), grid];
}
root.ShogiBadge = { note, miss, panel, load };
})(this);
