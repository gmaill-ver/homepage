// 我が家ダンジョン: 家族ランキング・お墓・積み重ねの保存
// クラウドは settings/dungeonOnline の1件だけを使う。端末内は「持ち主(uid または guest)」ごとに分けて持つ
(function (root) {
'use strict';
const { MON, ITEM, ABN, CLS, TALLY, PERK } = root.DungeonData || require('./data.js');
const CFG = {
  apiKey: 'AIzaSyC8Syu7eWzv3MyNEjToHI26YYjO7F3tAKM', projectId: 'homepage-1d0de',
  storageBucket: 'homepage-1d0de.firebasestorage.app', messagingSenderId: '463980799643',
  appId: '1:463980799643:web:c8d65d86c1f24f409d883e', measurementId: 'G-YM3BTEE4N9',
};
const PER = 3, TOP = 30, DAYS = 7, GRAVES = 40, PER_GRAVE = 8, IDS = 300, QUEUE = 200, HIST = 60;
let ref = null, user = null, resolved = false, stop = null, cloud = null, busy = false, again = false, started = false, notify = () => {};

// ---- 値の検査 ----
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const arr = v => Array.isArray(v) ? v : [];
const num = (v, max) => Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0;
const str = (v, n) => typeof v === 'string' ? [...v].slice(0, n).join('') : '';
const day = v => /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
const okKey = k => /^[A-Za-z0-9]{1,20}$/.test(k);
function relic(v) {
  v = obj(v);
  if (typeof v.id !== 'string' || !has(ITEM, v.id) || !['weapon', 'shield'].includes(ITEM[v.id].t)) return null;
  return { id: v.id, plus: Number.isFinite(v.plus) ? Math.max(-1, Math.min(8, Math.floor(v.plus))) : 0,
    ab: [...new Set(arr(v.ab).filter(a => typeof a === 'string' && has(ABN, a)))].slice(0, 3) };
}
function entry(v) { // ランキングの1行
  v = obj(v);
  return { id: str(v.id, 60), uid: str(v.uid, 128), name: str(v.name, 20) || '家族', avatar: str(v.avatar, 12), cls: typeof v.cls === 'string' && has(CLS, v.cls) ? v.cls : 'hero',
    score: num(v.score, 9999999), floor: num(v.floor, 999), lv: num(v.lv, 999), cause: str(v.cause, 40), clear: v.clear === true, alive: v.alive === true, date: day(v.date) };
}
const tallyOf = (v, max) => { const o = {}; v = obj(v); for (const k of TALLY) if (num(v[k], max)) o[k] = num(v[k], max); return o; };
function palsOf(v, max = 999) { const o = {}; v = obj(v); for (const k of Object.keys(v).slice(0, 300)) if (okKey(k) && num(v[k], max)) o[k] = num(v[k], max); return o; } // 仲間にした種類: いちばん高いレベル
const MODES = ['normal', 'easy', 'daily', 'ura', 'week', 'month'], KEEP = { week: 5, month: 3 }; // KEEP=特別ダンジョンの順位を何回分のこすか
function histOf(v) { // 冒険の履歴の1行(端末の中だけに残す)
  v = obj(v); const id = str(v.id, 60); if (!id) return null;
  return { id, at: num(v.at, 1e14), mode: MODES.includes(v.mode) ? v.mode : 'normal', cls: typeof v.cls === 'string' && has(CLS, v.cls) ? v.cls : 'hero', avatar: str(v.avatar, 12), score: num(v.score, 9999999), floor: num(v.floor, 999), lv: num(v.lv, 999),
    kills: num(v.kills, 99999), gold: num(v.gold, 9999999), turn: num(v.turn, 1e7), cause: str(v.cause, 40), clear: v.clear === true, alive: v.alive === true, deep: v.deep ? 1 : 0, practice: v.practice === true, perks: arr(v.perks).filter(k => typeof k === 'string' && has(PERK, k)).slice(0, 12) };
}
const histList = who => arr(mine('dg.hist', who)).map(histOf).filter(Boolean);
const bestOf = (l, key) => { const o = {}; for (const r of l) if (!o[r[key]] || r.score > o[r[key]].score) o[r[key]] = r; return o; };
function trimHist(l) { // 新しい順に60件。冒険の種類ごと・職業ごとの最高記録は、古くても残す
  l = l.slice().sort((a, b) => b.at - a.at); const keep = new Set([...Object.values(bestOf(l, 'mode')), ...Object.values(bestOf(l, 'cls'))].map(r => r.id));
  for (let i = l.length - 1; i >= 0 && l.length > HIST; i--) if (!keep.has(l[i].id)) l.splice(i, 1);
  return l;
}
function cleanRun(v) { // 送信待ちの1件
  v = obj(v); const o = obj(v.over), id = str(v.id, 60);
  if (!id || !has(obj(v), 'over')) return null;
  const met = {}, got = {};
  for (const k in obj(v.met)) if (has(MON, k)) met[k] = Math.max(1, num(v.met[k], 99999));
  for (const k in obj(v.got)) if (has(ITEM, k)) got[k] = 1;
  return { id, mode: MODES.includes(v.mode) ? v.mode : 'normal', date: day(v.date), cls: v.cls, avatar: str(v.avatar, 12), word: str(v.word, 40), relic: relic(v.relic),
    over: { score: num(o.score, 9999999), floor: num(o.floor, 999), lv: num(o.lv, 999), cause: str(o.cause, 40), clear: o.clear === true, alive: o.alive === true },
    met, got, magic: num(v.magic, 99999), friends: num(v.friends, 99999), medals: num(v.medals, 9999), tally: tallyOf(v.tally, 999999), pals: palsOf(v.pals), bond: palsOf(v.bond), combo: palsOf(v.combo, 1), memo: palsOf(v.memo, 1), more: palsOf(v.more, 99999), sea: palsOf(v.sea, 1), shine: palsOf(v.shine, 1), practice: v.practice === true, at: num(v.at, 1e14) || Date.now() };
}
function cleanMeta(v) {
  v = obj(v); const m = { met: {}, got: {}, best: num(v.best, 999), runs: num(v.runs, 1e6), magic: num(v.magic, 1e7), friends: num(v.friends, 1e7), medals: num(v.medals, 1e6), cleared: v.cleared === true, clearCount: num(v.clearCount, 1e6), tally: tallyOf(v.tally, 1e8), pals: palsOf(v.pals), bond: palsOf(v.bond, 1e6), combo: palsOf(v.combo, 1), memo: palsOf(v.memo, 1), more: palsOf(v.more, 1e8), sea: palsOf(v.sea, 1), shine: palsOf(v.shine, 1), job: palsOf(v.job, 1e6) };
  // 新しい版で増えた id も消さずに残す
  for (const k of Object.keys(obj(v.met)).slice(0, 300)) if (okKey(k) && num(v.met[k], 1e7)) m.met[k] = num(v.met[k], 1e7);
  for (const k of Object.keys(obj(v.got)).slice(0, 300)) if (okKey(k)) m.got[k] = 1;
  return m;
}
function addRun(m, r) { // met は「1 + たおした数」。合わせるときは、たおした数だけを足す
  for (const k in r.met) m.met[k] = (m.met[k] || 1) + r.met[k] - 1;
  Object.assign(m.got, r.got);
  if (r.mode !== 'ura' || r.over.floor > 16) m.best = Math.max(m.best, r.over.floor); // うらの冒険は16階から始まるので、1階は進んだときだけ
  m.runs++; m.magic += r.magic; m.friends += r.friends; m.medals += r.medals || 0;
  for (const k in r.tally) m.tally[k] = (m.tally[k] || 0) + r.tally[k];
  for (const k in r.pals) m.pals[k] = Math.max(m.pals[k] || 0, r.pals[k]);
  for (const k in r.bond) m.bond[k] = (m.bond[k] || 0) + r.bond[k];
  Object.assign(m.combo, r.combo); Object.assign(m.memo, r.memo); Object.assign(m.sea, r.sea); Object.assign(m.shine, r.shine);
  for (const k in r.more) m.more[k] = (m.more[k] || 0) + r.more[k];
  const up = r.over.floor - (r.mode === 'ura' ? 15 : 0); if (typeof r.cls === 'string' && has(CLS, r.cls) && up > 0) m.job[r.cls] = (m.job[r.cls] || 0) + up; // うでまえ: その職業で進んだ階の合計
  if (r.over.clear) { m.cleared = true; m.clearCount++; }
  return m;
}

// ---- 端末内の保存 ---- 1つのキーに { 持ち主: 値 } で入れる
const mem = {};
function load(key) { try { const t = root.localStorage.getItem(key); return obj(t === null ? mem[key] : JSON.parse(t)); } catch (e) { return obj(mem[key]); } }
function save(key, o) { mem[key] = o; try { root.localStorage.setItem(key, JSON.stringify(o)); } catch (e) { /* 保存できない端末では、開いている間だけ覚えておく */ } }
const mine = (key, who) => { const o = load(key); return has(o, who) ? o[who] : undefined; };
const put = (key, who, v) => { const o = load(key); if (v === undefined) delete o[who]; else o[who] = v; save(key, o); };
const queueOf = who => arr(mine('dg.queue', who)).map(cleanRun).filter(Boolean);
function owner() { // ログインの確認が終わるまでは、前回の人として扱う
  if (user) return user.uid;
  return resolved ? 'guest' : str(load('dg.last').uid, 128) || 'guest';
}
function adopt(uid) { // 未ログインで遊んだ分を引き継ぐ
  const q = queueOf('guest'), have = queueOf(uid), ids = new Set(have.map(r => r.id));
  if (q.length) { put('dg.queue', uid, trim(have.concat(q.filter(r => !ids.has(r.id))))); put('dg.queue', 'guest', undefined); }
  const gh = histList('guest'); if (gh.length) { const h = histList(uid), had = new Set(h.map(r => r.id)); put('dg.hist', uid, trimHist(h.concat(gh.filter(r => !had.has(r.id))))); put('dg.hist', 'guest', undefined); }
  for (const key of ['dg.daily', 'dg.taken']) {
    const g = arr(mine(key, 'guest'));
    if (g.length) { put(key, uid, [...new Set(arr(mine(key, uid)).concat(g))].slice(-200)); put(key, 'guest', undefined); }
  }
}
function trim(q) { // 多すぎるときは練習の古いものから減らす
  while (q.length > QUEUE) { const i = q.findIndex(r => r.practice); q.splice(i < 0 ? 0 : i, 1); }
  return q;
}

// ---- クラウドの内容を組み立てる ---- 他の人の記録は、整形せず元のまま残す
function merge(cur, uid, name, runs) {
  cur = obj(cur);
  const next = { ...cur, v: 1, runs: { ...obj(cur.runs) }, daily: { ...obj(cur.daily) }, graves: arr(cur.graves).slice(), players: { ...obj(cur.players) } };
  const old = has(next.players, uid) ? obj(next.players[uid]) : {}, ids = arr(old.ids).filter(i => typeof i === 'string'), meta = cleanMeta(old);
  let changed = false;
  for (const r of runs) {
    if (ids.includes(r.id)) continue;
    ids.push(r.id); addRun(meta, r); changed = true;
    if (r.practice) continue;
    const e = entry({ ...r.over, id: r.id, uid, name, avatar: r.avatar, cls: r.cls, date: r.date });
    if (KEEP[r.mode]) { // 週替わり・月替わり: その回の、いちばん良い記録だけ。前の版の端末は special に触らないので、まざらない
      if (!r.date) continue;
      const all = { ...obj(obj(next.special)[r.mode]) }, d = obj(all[r.date]);
      if (!has(d, uid) || num(obj(d[uid]).score, 1e7) < e.score) all[r.date] = { ...d, [uid]: e };
      for (const k of Object.keys(all).sort().slice(0, -KEEP[r.mode])) delete all[k];
      next.special = { ...obj(next.special), [r.mode]: all };
    } else if (r.mode === 'daily') {
      if (!r.date) continue;
      const d = obj(next.daily[r.date]);
      if (!has(d, uid)) next.daily[r.date] = { ...d, [uid]: e }; // 最初の1回だけが記録になる
    } else {
      const count = {};
      next.runs[r.mode] = arr(next.runs[r.mode]).concat(e).filter(x => x && typeof x === 'object').sort((a, b) => num(b.score, 1e7) - num(a.score, 1e7))
        .filter(x => (count[x.uid] = (count[x.uid] || 0) + 1) <= PER).slice(0, TOP);
      if (!r.over.alive && r.over.floor && r.over.cause.endsWith('やられた')) next.graves.push({ id: r.id, uid, name: e.name, avatar: e.avatar, word: r.word, floor: r.over.floor, item: r.relic, at: r.at });
    }
  }
  if (!changed) return null;
  for (const d of Object.keys(next.daily).sort().slice(0, -DAYS)) delete next.daily[d];
  const n = {};
  next.graves = next.graves.filter(g => g && typeof g === 'object').sort((a, b) => num(b.at, 1e14) - num(a.at, 1e14)).filter(g => (n[g.uid] = (n[g.uid] || 0) + 1) <= PER_GRAVE).slice(0, GRAVES);
  next.players[uid] = { ...old, ...meta, name: str(name, 20), ids: ids.slice(-IDS) };
  next.rev = Math.max(Date.now(), num(cur.rev, 1e14) + 1);
  return JSON.parse(JSON.stringify(next)); // undefined を取りのぞく
}

// ---- 通信 ----
function setStatus(v) { api.status = v; }
function tell() { try { notify(); } catch (e) { console.error(e); } }
function apply(d) {
  d = obj(d);
  if (cloud && num(d.rev, 1e14) < num(cloud.rev, 1e14)) return; // 遅れて届いた古い内容
  cloud = d;
  if (!user) return;
  const me = has(obj(d.players), user.uid) ? obj(d.players[user.uid]) : null;
  if (!me) return;
  put('dg.meta', user.uid, cleanMeta(me));
  const ids = new Set(arr(me.ids)), q = queueOf(user.uid), rest = q.filter(r => !ids.has(r.id));
  if (rest.length < q.length) put('dg.queue', user.uid, rest);
}
function fail(e) { console.warn('dungeon net', e); setStatus(e && e.code === 'permission-denied' ? 'denied' : 'offline'); tell(); }
async function flush() {
  if (!ref || !user) return;
  if (busy) { again = true; return; }
  const who = user, runs = queueOf(who.uid);
  if (!runs.length) return;
  busy = true;
  let now = null, ok = false;
  try {
    await root.firebase.firestore().runTransaction(async t => {
      const snap = await t.get(ref), cur = snap.exists ? snap.data() : {}, next = merge(cur, who.uid, nameOf(who), runs);
      if (next) t.set(ref, next);
      now = next || cur;
    });
    ok = true;
    const sent = new Set(runs.map(r => r.id));
    put('dg.meta', who.uid, cleanMeta(obj(now.players)[who.uid]));
    put('dg.queue', who.uid, queueOf(who.uid).filter(r => !sent.has(r.id)));
    if (user === who) { apply(now); setStatus('online'); }
  } catch (e) { if (user === who) fail(e); }
  busy = false;
  if (ok) tell();
  if (again) { again = false; if (ok || user !== who) flush(); }
}
function listen() {
  if (stop) { stop(); stop = null; }
  if (!user) return;
  const who = user;
  stop = ref.onSnapshot({ includeMetadataChanges: true }, snap => {
    if (user !== who) return;
    const cached = snap.metadata && snap.metadata.fromCache;
    if (snap.exists) apply(snap.data()); else if (!cached) cloud = {};
    setStatus(cached ? 'offline' : 'online'); tell();
    if (!cached) flush();
  }, e => { if (user !== who) return; stop = null; fail(e); });
}
async function check() { // 通信が切れたまま、または送り残しがあるときに確かめ直す
  if (!ref || !user || (root.document && root.document.hidden)) return;
  const who = user;
  if (!stop) listen();
  try { const snap = await ref.get({ source: 'server' }); if (user !== who) return; if (snap.exists) apply(snap.data()); setStatus('online'); tell(); flush(); } catch (e) { if (user === who) fail(e); }
}
const out7 = v => Object.values(obj(v)).map(entry).filter(e => e.uid).sort((a, b) => b.score - a.score);
const nameOf = u => str((u.displayName || '家族').split(' ')[0], 20) || '家族';

const api = {
  status: 'connecting',
  get owner() { return owner(); }, // いまの記録の持ち主
  get me() { return user ? { uid: user.uid, name: nameOf(user) } : null; },
  get meta() { const who = owner(); return queueOf(who).reduce(addRun, cleanMeta(mine('dg.meta', who))); },
  init(onChange) {
    if (onChange) notify = onChange;
    if (started) return;
    started = true;
    try {
      const fb = root.firebase, host = root.location ? root.location.hostname : '';
      const authDomain = host === 'homepage-1d0de.web.app' || host === 'homepage-1d0de.firebaseapp.com' ? host : 'homepage-1d0de.firebaseapp.com';
      if (!fb.apps || !fb.apps.length) fb.initializeApp({ ...CFG, authDomain });
      // 通信が詰まる回線では、自動で別の方式に切り替える
      fb.firestore().settings({ experimentalAutoDetectLongPolling: true, merge: true });
      ref = fb.firestore().collection('settings').doc('dungeonOnline');
      fb.auth().onAuthStateChanged(u => {
        user = u || null; resolved = true; cloud = null;
        save('dg.last', u ? { uid: u.uid } : {});
        if (u) { adopt(u.uid); setStatus('connecting'); } else setStatus('signedout');
        listen(); tell();
      });
    } catch (e) { ref = null; console.warn('dungeon net', e); setStatus('offline'); tell(); return; }
    root.setTimeout(() => { if (api.status === 'connecting') { setStatus('offline'); tell(); } }, 12000);
    root.setInterval(() => { if (user && (api.status !== 'online' || queueOf(user.uid).length)) check(); }, 30000);
    if (root.document) root.document.addEventListener('visibilitychange', check);
    if (root.addEventListener) root.addEventListener('online', check);
  },
  finish(run) {
    const r = cleanRun({ ...run, id: (run && run.id) || Date.now().toString(36) + Math.random().toString(36).slice(2, 8), at: Date.now() });
    if (!r) return;
    const who = owner(), q = queueOf(who);
    if (q.some(x => x.id === r.id) || (cloud && user && arr(obj(obj(cloud.players)[who]).ids).includes(r.id))) return;
    q.push(r); put('dg.queue', who, trim(q));
    const h = histOf({ ...obj(run.over), id: r.id, at: r.at, mode: r.mode, cls: r.cls, avatar: r.avatar, practice: r.practice }); put('dg.hist', who, trimHist(histList(who).filter(x => x.id !== r.id).concat(h)));
    tell(); flush();
  },
  ranking(kind, date) {
    const c = obj(cloud), out = l => l.map(entry).filter(e => e.uid).sort((a, b) => b.score - a.score);
    if (kind === 'daily') { const d = obj(c.daily); return has(d, date) ? out(Object.values(obj(d[date]))) : []; }
    if (KEEP[kind]) { const d = obj(obj(c.special)[kind]); return typeof date === 'string' && has(d, date) ? out(Object.values(obj(d[date]))) : []; }
    const n = {}; return out(arr(obj(c.runs)[kind])).filter(e => (n[e.uid] = (n[e.uid] || 0) + 1) <= PER).slice(0, TOP);
  },
  history() { return histList(owner()).sort((a, b) => b.at - a.at); },
  records() { // 冒険の種類ごと・職業ごとの最高記録。履歴を付ける前の分は、家族ランキングに残っている自分の記録から
    const who = owner(), l = histList(who).filter(r => !r.practice), old = user ? MODES.filter(k => k !== 'daily').flatMap(mode => api.ranking(mode).filter(e => e.uid === who).map(e => ({ ...e, mode }))) : [], ids = new Set(l.map(r => r.id)), all = l.concat(old.filter(r => !ids.has(r.id)));
    return { mode: bestOf(all, 'mode'), cls: bestOf(all, 'cls') };
  },
  week() { // 残っている「今日のダンジョン」の記録(さいごの7日分)を人ごとに合わせる。win=その日の1位の回数
    const by = {}, d = obj(obj(cloud).daily);
    for (const date of Object.keys(d).filter(day).sort().slice(-DAYS)) out7(d[date]).forEach((e, i, l) => { const o = by[e.uid] || (by[e.uid] = { uid: e.uid, score: 0, days: 0, win: 0 }); Object.assign(o, { name: e.name, avatar: e.avatar }); o.score += e.score; o.days++; if (e.score === l[0].score) o.win++; });
    return Object.values(by).sort((a, b) => b.score - a.score);
  },
  family() { // みんなで目標の合計。読むだけ。自分の分は、送信待ちも入った meta を使う(二重には数えない)
    if (!user || !cloud) return null;
    const all = obj(cloud.players), list = Object.keys(all).filter(uid => uid !== user.uid).map(uid => cleanMeta(all[uid])).concat(api.meta), kinds = new Set(), t = { kills: 0, kinds: 0, medals: 0, runs: 0, friends: 0, clears: 0 };
    for (const m of list) { for (const k in m.met) if (has(MON, k)) { kinds.add(k); t.kills += Math.max(0, m.met[k] - 1); } t.medals += m.medals; t.runs += m.runs; t.friends += m.friends; t.clears += m.clearCount; }
    t.kinds = kinds.size; return t;
  },
  dailyDone(date) {
    const who = owner(), d = obj(obj(cloud).daily);
    return arr(mine('dg.daily', who)).includes(date) || (has(d, date) && has(obj(d[date]), who));
  },
  startDaily(date) { const who = owner(), l = arr(mine('dg.daily', who)); if (day(date) && !l.includes(date)) put('dg.daily', who, l.concat(date).slice(-30)); },
  grave(floor) {
    const who = owner(), taken = arr(mine('dg.taken', who));
    const l = arr(obj(cloud).graves).map(obj).filter(g => g.floor === floor && typeof g.id === 'string' && g.id && g.uid && g.uid !== who && !taken.includes(g.id));
    if (!l.length) return null;
    const g = l[Math.floor(Math.random() * l.length)];
    return { id: g.id, name: str(g.name, 20) || '家族', avatar: str(g.avatar, 12), word: str(g.word, 40), item: relic(g.item) };
  },
  takeGrave(id) { const who = owner(), l = arr(mine('dg.taken', who)); if (typeof id === 'string' && !l.includes(id)) put('dg.taken', who, l.concat(id).slice(-200)); },
};
root.DungeonNet = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
