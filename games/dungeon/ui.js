// 我が家ダンジョン: 画面と操作
(function () {
'use strict';
const { MON, ITEM, ABN, CLS } = DungeonData, { Game, D, BAG } = Dungeon;
const Net = DungeonNet, Snd = DungeonSound;
const $ = id => document.getElementById(id);
const h = (tag, props, ...kids) => { const e = document.createElement(tag); Object.assign(e, props || {}); e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false)); return e; };
const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.error(e); } }, del(k) { localStorage.removeItem(k); } };
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
const AV = ['👦','👧','👨','👩','👴','👵','👶','🧑','🐶','🐰','🐻','🦖'];
const MODE = { normal: 'ふつう', easy: 'やさしい', daily: '今日のダンジョン' };
const WORDS = ['むねん…', 'おなかすいた', 'あとはたのんだ！', 'ここは危ないよ', 'プリンたべたの だれ？', 'この装備をつかって'];
const view = new DungeonView($('cv'));
let pref = store.get('dg.pref', { av: '👦', cls: 'hero' });
if (!AV.includes(pref.av)) pref.av = AV[0]; if (!CLS[pref.cls]) pref.cls = 'hero';
let game = null, run = null, aim = null, auto = 0, closeFn = null;

// ---- 小窓 ----
function open(content, onClose) { stopAuto(); $('box').replaceChildren(...[content].flat().filter(Boolean)); $('box').scrollTop = 0; $('over').hidden = false; closeFn = onClose === undefined ? close : onClose; }
function close() { $('over').hidden = true; closeFn = null; }
$('over').onclick = e => { if (e.target === $('over') && closeFn) closeFn(); };
const btn = (text, fn, cls) => h('button', { onclick: fn, className: cls || '' }, text);
// 絵文字にドット絵があれば差し替える(保存データやランキングは絵文字のまま)
const face = e => { const k = typeof DungeonSprites !== 'undefined' && DungeonSprites.BY_EMOJI[e]; if (!k) return e; const cv = DungeonSprites.canvasOf(k); cv.className = 'dot'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', e); return cv; };
const row = (e, name, sub, right, fn) => h(fn ? 'button' : 'div', Object.assign({ className: fn ? '' : 'row' }, fn ? { onclick: fn } : {}), h('span', { className: 'e' }, face(e)), h('span', { className: 'm' }, name, sub ? h('small', {}, sub) : null), right !== undefined && right !== '' ? h('span', { className: 'r' }, right) : null);
const btns = (...b) => h('div', { className: 'btns' }, ...b.filter(Boolean));
const ask = (text, yes, fn) => open([h('p', {}, text), btns(btn(yes, () => { close(); fn(); }, 'go'), btn('やめる', close))]);

// ---- タイトル ----
const unlocked = c => { const m = Net.meta; return c === 'hero' || (c === 'ninja' && m.best >= 5) || (c === 'mage' && m.magic >= 20) || (c === 'tamer' && m.friends >= 3); };
function progress(c) { const m = Net.meta; return c === 'ninja' ? `（最高${m.best || 0}階）` : c === 'mage' ? `（いま${m.magic || 0}回）` : `（いま${m.friends || 0}匹）`; }
const slot = mode => mode === 'daily' ? 'dg.save.daily' : 'dg.save.adv';
function readSave(k) { const v = store.get(k); return v && v.s && v.s.v === 1 && v.s.p && CLS[v.s.cls] && !v.s.over ? v : null; }
function title() {
  if (!$('play').hidden) return;
  if (!unlocked(pref.cls)) pref.cls = 'hero';
  $('sound').textContent = Snd.on ? '🔊' : '🔇';
  $('avatars').replaceChildren(...AV.map(a => h('button', { className: a === pref.av ? 'sel' : '', onclick: () => { pref.av = a; store.set('dg.pref', pref); title(); } }, face(a))));
  $('classes').replaceChildren(...Object.keys(CLS).map(c => { const ok = unlocked(c), d = CLS[c]; return h('button', { className: c === pref.cls ? 'sel' : '', disabled: !ok, onclick: () => { pref.cls = c; store.set('dg.pref', pref); title(); } }, face(ok ? d.e : '🔒'), ` ${d.n}`, h('small', {}, ok ? d.d : `${d.un}と使える${progress(c)}`)); }));
  $('resume').replaceChildren(...['dg.save.adv', 'dg.save.daily'].map(k => { const v = readSave(k); return v && h('button', { className: 'go', onclick: () => resume(k) }, `つづきから　${v.s.floor}階 Lv${v.s.p.lv}`, h('small', {}, `${MODE[v.s.mode]}${v.practice ? '（練習）' : ''}・${CLS[v.s.cls].n}`)); }).filter(Boolean));
  const t = today(), done = Net.dailyDone(t), has = !!$('resume').children.length;
  $('modes').replaceChildren(
    h('button', { className: has ? '' : 'go', onclick: () => begin('normal') }, 'ふつうの冒険', h('small', {}, '15階の大魔王をたおそう。その先には、うらの世界')),
    h('button', { onclick: () => begin('easy') }, 'やさしい冒険', h('small', {}, '敵が弱めで、道具の名前がはじめからわかる')),
    h('button', { onclick: () => begin('daily') }, `今日のダンジョン${done ? '（練習）' : ''}`, h('small', {}, done ? '今日の記録はもうつきました。何度でも練習できます' : '家族みんな同じ地形で勝負。記録は1日1回')));
  const st = Net.status, n = $('net');
  if (st === 'signedout') n.replaceChildren(h('a', { href: '../../' }, '我が家'), 'でログインすると、家族ランキングに参加できます');
  else n.textContent = st === 'online' ? `${Net.me ? Net.me.name : ''}さんの記録を家族と共有中` : st === 'denied' ? 'このアカウントは家族に登録されていないため、記録は端末の中だけに残ります' : st === 'offline' ? '通信できないため、記録はあとで送ります' : '接続しています…';
}
$('sound').onclick = () => { Snd.on = !Snd.on; Snd.unlock(); Snd.bgm(Snd.on ? 'title' : null); title(); };
// 倒れたのに結果画面を閉じていない冒険があれば、記録だけつける
function settleFallen(k) { const v = store.get(k); if (v && v.s && v.s.over) { report(new Game({}, v.s), v, WORDS[0]); store.del(k); } }
function begin(mode) {
  settleFallen(slot(mode)); // 上書きする前に
  const old = readSave(slot(mode));
  const go = () => {
    if (old) settle(old); // とちゅうの冒険は、そこまでの記録で終わらせる
    const t = today(), practice = mode === 'daily' && Net.dailyDone(t), id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    if (mode === 'daily' && !practice) Net.startDaily(t);
    run = { id, practice, av: pref.av };
    start(new Game({ mode, cls: mode === 'daily' ? 'hero' : pref.cls, seed: mode === 'daily' ? 'daily-' + t : id, date: t, graves: f => Net.grave(f) }));
    if (!Net.meta.runs && !store.get('dg.helped')) { store.set('dg.helped', 1); help(); }
  };
  if (old) ask(`とちゅうの冒険（${old.s.floor}階）があります。そこまでの記録で終わらせて、新しく始めますか？`, '新しく始める', go); else go();
}
function settle(v) { const g = new Game({}, v.s); g.act({ t: 'quit' }); report(g, v, ''); store.del(slot(v.s.mode)); }
function resume(k) { const v = readSave(k); if (!v) return title(); run = { id: v.id, practice: v.practice, av: v.av }; start(new Game({ graves: f => Net.grave(f) }, v.s)); }
// 倒れた瞬間も保存する(閉じて開き直しても、倒れる前には戻れない)
function save() { if (game && run) store.set(slot(game.s.mode), { id: run.id, practice: run.practice, av: run.av, s: game.s }); }

function start(g) {
  game = g; aim = null; Snd.unlock();
  $('title').hidden = true; $('play').hidden = false; window.scrollTo(0, 0);
  view.avatar = run.av; view.map = false; view.aim = false; $('aim').hidden = true; view.resize(); view.setGame(g);
  g.ev = []; save(); hud(); music();
}
function toTitle() { stopAuto(); game = null; run = null; $('play').hidden = true; $('title').hidden = false; close(); title(); Snd.bgm('title'); }
const music = () => Snd.bgm(game.s.mons.some(m => MON[m.id].boss && !m.ally) ? 'boss' : 'normal');

// ---- 冒険中の表示 ----
function hud() {
  const s = game.s, p = s.p, st = [];
  $('hFloor').textContent = s.floor + '階'; $('hLv').textContent = 'Lv' + p.lv; $('hGold').textContent = p.gold + '円';
  if (p.poison) st.push('毒'); if (p.conf) st.push('混乱'); if (p.fast) st.push('すばやい'); if (p.slow) st.push('のろのろ'); if (p.str < p.mstr) st.push('ちから低下');
  $('hState').textContent = st.join('・');
  $('hpBar').style.width = Math.max(0, p.hp / p.mhp * 100) + '%'; $('hpText').textContent = `体力 ${p.hp} / ${p.mhp}`;
  $('foodBar').style.width = p.food + '%'; $('foodText').textContent = `おなか ${p.food}`; document.querySelector('.food').classList.toggle('low', p.food <= 20);
  const on = onStairs(); $('stairsT').textContent = on ? 'おりる' : 'かいだん'; $('aStairs').className = on ? 'go' : '';
  $('aStairs').disabled = !on && !(s.stairs && (s.seen[s.stairs.y * Dungeon.W + s.stairs.x]));
  const a = ammo(); $('aShoot').disabled = !a; $('shootN').textContent = a ? `うつ ${a.n}` : 'うつ';
  const l = s.log.slice(-3); $('log').replaceChildren(...l.map((t, i) => h('p', { className: i === l.length - 1 ? 'new' : '' }, t)));
}
const onStairs = () => { const s = game.s; return !!s.stairs && s.p.x === s.stairs.x && s.p.y === s.stairs.y; };
const ammo = () => game.s.p.bag.filter(i => ITEM[i.id].t === 'ammo').sort((a, b) => ITEM[b.id].v - ITEM[a.id].v)[0];

// すべての行動はここを通る
function act(a) {
  if (!game || game.s.over) return false;
  const floor = game.s.floor, used = game.act(a), ev = game.ev; game.ev = [];
  if (game.s.floor !== floor) { view.setGame(game); music(); }
  view.push(ev); view.refresh();
  const heard = new Set();
  let dlg = null;
  for (const e of ev) {
    if (e.k === 'snd' && !heard.has(e.n)) { heard.add(e.n); Snd.play(e.n); }
    if (e.k === 'grave' && e.g.id) Net.takeGrave(e.g.id);
    if (e.k === 'dlg') dlg = e;
  }
  if (heard.has('ouch') && navigator.vibrate) navigator.vibrate(20);
  hud(); save();
  if (game.s.over) { stopAuto(); release(); Snd.play(game.s.over.alive ? 'win' : 'over'); Snd.bgm(null); setTimeout(ending, 700); return used; }
  if (dlg) { release(); ({ shop, forge, clear: cleared })[dlg.w](dlg.f); }
  if (heard.has('win')) music();
  return used;
}

// ---- 操作 ----
const KEY = [7, 0, 1, 6, -1, 2, 5, 4, 3], MARK = ['↖','↑','↗','←','●','→','↙','↓','↘'], LABEL = ['左上','上','右上','左','足ぶみ','右','左下','下','右下'];
let hold = 0, holdBtn = null;
function release() { clearTimeout(hold); hold = 0; if (holdBtn) holdBtn.classList.remove('on'); holdBtn = null; }
function press(d) { stopAuto(); if (!$('over').hidden) return; if (aim) { if (d >= 0) aimed(d); return; } act(d < 0 ? { t: 'wait' } : { t: 'move', d }); }
KEY.forEach((d, i) => {
  const b = h('button', {}, MARK[i]); b.setAttribute('aria-label', LABEL[i]);
  b.addEventListener('pointerdown', e => {
    e.preventDefault(); release(); if (!game) return; const wasAim = !!aim; press(d); if (wasAim) return;
    holdBtn = b; b.classList.add('on');
    // 押しっぱなしで続けて歩く。敵が見えたり、けがをしたら止まる
    const rep = () => { if (!holdBtn || !game || game.s.over || !$('over').hidden) return release(); const p = game.s.p, hp = p.hp, x = p.x, y = p.y; if (game.foes().some(m => !m.sleep)) return release(); act(d < 0 ? { t: 'wait' } : { t: 'move', d }); if (!game || p.hp < hp || onStairs() || (d >= 0 && p.x === x && p.y === y)) return release(); hold = setTimeout(rep, 95); };
    hold = setTimeout(rep, 300);
  });
  b.addEventListener('click', e => { if (e.detail === 0) press(d); }); // キーボードや読み上げでの操作
  $('dpad').append(b);
});
for (const n of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(n, release);
document.addEventListener('contextmenu', e => { if (!$('play').hidden) e.preventDefault(); });
const KB = { ArrowUp: 0, ArrowRight: 2, ArrowDown: 4, ArrowLeft: 6, w: 0, e: 1, d: 2, c: 3, x: 4, z: 5, a: 6, q: 7, s: -1, ' ': -1 };
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('over').hidden) { if (closeFn) closeFn(); } else if (aim) endAim(); return; }
  if (!game || !$('over').hidden || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key in KB) { e.preventDefault(); press(KB[e.key]); } else if (e.key === 'i') bag(); else if (e.key === 'f') $('aAuto').click(); else if (e.key === 'Enter' && document.activeElement === document.body) $('aStairs').click();
});
// 画面をタップ: となりなら1歩(敵なら攻撃)、遠くならそこまで歩く
$('cv').addEventListener('pointerdown', e => {
  if (!game || game.s.over) return; e.preventDefault();
  if (auto) return stopAuto();
  if (view.map) { view.map = false; view.refresh(); return; }
  const t = view.tileAt(e.clientX, e.clientY); if (!t) return;
  const p = game.s.p, dx = t.x - p.x, dy = t.y - p.y;
  if (!dx && !dy) { if (aim) return; return onStairs() ? goStairs() : press(-1); }
  const d8 = (Math.round(Math.atan2(dx, -dy) / (Math.PI / 4)) + 8) % 8;
  if (aim) return aimed(d8);
  if (Math.max(Math.abs(dx), Math.abs(dy)) === 1) return press(D.findIndex(v => v[0] === dx && v[1] === dy));
  if (game.foes().some(m => !m.sleep)) return press(d8);
  const near = game.feat(t.x, t.y) || game.mon(t.x, t.y);
  walk(() => game.route((x, y) => near ? Math.max(Math.abs(x - t.x), Math.abs(y - t.y)) <= 1 : x === t.x && y === t.y));
});
function stopAuto() { clearTimeout(auto); auto = 0; $('aAuto').className = ''; }
// 自動で歩く。next() が次の方向(-1で終わり)。何か起きたら止まる
function walk(next, onEnd) {
  stopAuto();
  const seen = new Set(game.foes().map(m => m.u)), floor = game.s.floor;
  const step = () => {
    auto = 0; if (!game || game.s.over || !$('over').hidden) return stopAuto();
    const p = game.s.p, d = next();
    if (d < 0) { stopAuto(); if (onEnd) onEnd(); return; }
    const hp = p.hp, n = p.bag.length, x = p.x, y = p.y;
    act({ t: 'move', d });
    if (!game || game.s.over || game.s.floor !== floor || !$('over').hidden || (p.x === x && p.y === y)) return stopAuto();
    if (p.hp < hp || p.bag.length < n || p.conf || game.foes().some(m => !seen.has(m.u) || (!m.sleep && Dungeon.far(m, p) <= 2))) return stopAuto();
    auto = setTimeout(step, 70);
  };
  step();
}
function say(t) { game.msg(t); game.ev = []; hud(); }
$('aAuto').onclick = () => {
  if (auto) return stopAuto(); if (!game || aim) return;
  if (game.foes().some(m => !m.sleep)) return say('敵が近くにいる！ たんけんは あとで。');
  walk(() => game.explore(), () => say(game.s.stairs && !game.foes().length ? 'この階は だいたい見てまわった。' : 'これ以上 進める場所がない。'));
  if (auto) $('aAuto').className = 'go';
};
function goStairs() { act({ t: 'stairs' }); }
$('aStairs').onclick = () => {
  if (!game || aim) return; stopAuto(); if (onStairs()) return goStairs();
  const t = game.s.stairs; if (t) walk(() => onStairs() ? -1 : game.route((x, y) => x === t.x && y === t.y));
};
$('aMap').onclick = () => { if (!game) return; stopAuto(); view.map = !view.map; view.refresh(); };
$('aLog').onclick = () => { if (game) open([h('h2', {}, 'きろく'), h('div', {}, ...game.s.log.slice(-40).reverse().map(t => h('p', {}, t))), btns(btn('とじる', close))]); };
$('aBag').onclick = () => bag();
$('aShoot').onclick = () => { const a = game && ammo(); if (a) startAim({ t: 'throw', u: a.u }); };
function startAim(a) { stopAuto(); close(); view.map = false; aim = a; view.aim = true; $('aim').hidden = false; view.refresh(); }
function endAim() { aim = null; view.aim = false; $('aim').hidden = true; view.refresh(); }
function aimed(d) { const a = aim; endAim(); act({ ...a, d }); }
$('aimNo').onclick = endAim;

// ---- もちもの ----
const TYPE = { weapon: '武器', shield: 'たて', ring: '指輪', herb: '草', scroll: '巻物', wand: '杖', food: '食べもの', ammo: '飛び道具', cookie: 'クッキー' };
const ORDER = Object.keys(TYPE);
const worn = i => [game.s.p.w, game.s.p.sh, game.s.p.rn].includes(i.u);
function info(it) {
  const d = ITEM[it.id]; if (!game.isKnown(it.id)) return `${TYPE[d.t]}・使ってみるまで効果がわからない`;
  if (it.ab) return [`${d.t === 'weapon' ? '強さ' : '守り'} ${d.v + it.plus}`, ...it.ab.map(a => ABN[a])].join('・');
  return d.d || TYPE[d.t];
}
const sorted = () => game.s.p.bag.slice().sort((a, b) => worn(b) - worn(a) || ORDER.indexOf(ITEM[a.id].t) - ORDER.indexOf(ITEM[b.id].t) || (a.id < b.id ? -1 : a.id > b.id ? 1 : a.u - b.u));
function bag() {
  if (!game || game.s.over || aim) return;
  open([h('h2', {}, `もちもの ${game.s.p.bag.length} / ${BAG}`), h('p', { className: 'dim' }, `攻撃 ${Math.round(game.atk())}　守備 ${Math.round(game.def())}　ちから ${game.s.p.str}`),
    h('div', { className: 'list' }, ...sorted().map(i => row(ITEM[i.id].e, game.nameOf(i), info(i), worn(i) ? '装備中' : '', () => itemMenu(i)))), btns(btn('とじる', close))]);
}
function itemMenu(it) {
  const d = ITEM[it.id], t = d.t, b = [], go = a => () => { close(); act(a); };
  if (it.ab || t === 'ring') b.push(btn(worn(it) ? 'はずす' : 'そうびする', go({ t: 'equip', u: it.u }), 'go'));
  else if (t === 'wand') b.push(btn('ふる（方向をえらぶ）', () => startAim({ t: 'use', u: it.u }), 'go'));
  else if (t !== 'ammo' && t !== 'cookie') b.push(btn({ herb: 'のむ', scroll: 'よむ', food: '食べる' }[t], d.aim && game.isKnown(it.id) ? () => startAim({ t: 'use', u: it.u }) : go({ t: 'use', u: it.u }), 'go'));
  b.push(btn(t === 'ammo' ? 'うつ' : 'なげる', () => startAim({ t: 'throw', u: it.u }), t === 'ammo' || t === 'cookie' ? 'go' : ''));
  b.push(btn('足もとに置く', go({ t: 'drop', u: it.u })), btn('もどる', bag));
  open([h('h2', {}, `${d.e} ${game.nameOf(it)}`), h('p', {}, info(it)), btns(...b)], bag);
}
function shop(f, tab) {
  const sh = game.s.feats[f], p = game.s.p, sell = tab === 'sell';
  const l = sell ? sorted().filter(i => !worn(i)).map(i => row(ITEM[i.id].e, game.nameOf(i), info(i), game.price(i, 1) + '円', () => { act({ t: 'sell', u: i.u }); shop(f, 'sell'); }))
    : sh.stock.map((i, n) => row(ITEM[i.id].e, ITEM[i.id].n + (i.plus > 0 ? '+' + i.plus : i.plus < 0 ? i.plus : '') + (i.n ? `[${i.n}]` : ''), i.ab ? info(i) : ITEM[i.id].d, game.price(i) + '円', () => { act({ t: 'buy', f, i: n }); shop(f); }));
  open([h('h2', {}, `🐻 クマの店　${p.gold}円`), h('div', { className: 'tabs' }, btn('買う', () => shop(f), sell ? '' : 'sel'), btn('売る', () => shop(f, 'sell'), sell ? 'sel' : '')),
    h('p', { className: 'dim' }, game.s.log[game.s.log.length - 1]), l.length ? h('div', { className: 'list' }, ...l) : h('p', {}, sell ? '売れるものがない。' : '売り切れだよ。まいど！'), btns(btn('店を出る', close))]);
}
function forge(f, a) {
  const l = sorted().filter(i => i.ab && (!a || (i !== a && ITEM[i.id].t === ITEM[a.id].t)));
  open([h('h2', {}, '⚒️ かじや'), h('p', {}, a ? `${game.nameOf(a)} に溶かしこむものは？ 溶かしたものはなくなり、強化と能力が移る。` : '同じ種類の装備を2つ合わせて強くする。のこすほうを選んで。1回だけだよ。'),
    l.length ? h('div', { className: 'list' }, ...l.map(i => row(ITEM[i.id].e, game.nameOf(i), info(i), worn(i) ? '装備中' : '', () => { if (!a) return forge(f, i); close(); act({ t: 'forge', f, u: a.u, m: i.u }); }))) : h('p', { className: 'dim' }, 'あわせられる装備がない。'),
    btns(btn(a ? 'えらびなおす' : 'やめる', a ? () => forge(f) : close))]);
}
function cleared() { open([h('h2', {}, '🎉 我が家に平和がもどった！'), h('p', {}, '大魔王をたおした。このまま我が家に帰る？ それとも階段の先、うらの世界へ行ってみる？ 帰れば生還ボーナスがつきます。'), btns(btn('我が家に帰る', () => { close(); act({ t: 'home' }); }, 'go'), btn('まだまだ進む', close))]); }

// ---- おわり ----
function report(g, r, word) {
  const s = g.s; Net.finish({ id: r.id, mode: s.mode, date: s.date, cls: s.cls, avatar: r.av, over: s.over, relic: fell(g) ? g.relic() : null, word, met: s.met, got: s.got, magic: s.magic, friends: s.friends, practice: !!r.practice });
}
const fell = g => !g.s.over.alive && g.s.over.cause.endsWith('やられた');
function ending() {
  if (!game || !game.s.over) return;
  const g = game, o = g.s.over, r = run, grave = fell(g) && g.s.mode !== 'daily';
  let word = WORDS[0], sent = false;
  const done = then => () => { if (!sent) { sent = true; report(g, r, word); store.del(slot(g.s.mode)); } then(); };
  const words = h('div', { className: 'words' }), draw = () => words.replaceChildren(...WORDS.map(w => btn(w, () => { word = w; draw(); }, w === word ? 'sel' : '')));
  draw();
  open([h('h2', {}, o.clear ? '🎉 ダンジョン制覇！' : o.alive ? '🏠 おかえりなさい' : fell(g) ? '🪦 冒険はここまで' : '🚪 冒険はここまで'), h('p', {}, `${o.floor}階で${o.cause}`), h('div', { className: 'score' }, o.score.toLocaleString() + '点'),
    h('p', { className: 'dim' }, `Lv${o.lv}・${o.kills}匹たおした・${o.gold}円・${o.turn}ターン${r.practice ? '（練習なので記録なし）' : ''}`),
    grave ? [h('h3', {}, 'お墓に残すひとこと'), h('p', { className: 'dim' }, '家族が同じ階に来ると、お墓が見つかることがあります。いちばん良い装備を形見に残します。'), words] : null,
    btns(btn('ランキングを見る', done(() => { const m = g.s.mode; toTitle(); rank(m, g.s.date); }), 'go'), btn('タイトルへ', done(toTitle)))].flat(), null);
}
$('menu').onclick = () => {
  if (!game || aim) return;
  open([h('h2', {}, 'メニュー'), btns(btn('冒険にもどる', close, 'go'), btn(`音：${Snd.on ? 'オン' : 'オフ'}`, () => { Snd.on = !Snd.on; if (Snd.on) music(); else Snd.bgm(null); $('menu').onclick(); }), btn('📖 図鑑', dex), btn('❓ 遊び方', help), game.s.cleared ? btn('🏠 我が家に帰る（生還ボーナス）', () => ask('ここで我が家に帰りますか？', '帰る', () => act({ t: 'home' }))) : '', btn('中断してタイトルへ', () => { save(); toTitle(); }), btn('あきらめる', () => ask('ここで冒険を終わりにしますか？ ここまでの記録はつきます。', 'あきらめる', () => act({ t: 'quit' }))))]);
};

// ---- ランキング・図鑑・遊び方 ----
function rank(kind, date) {
  kind = kind || 'daily'; date = date || today();
  const l = Net.ranking(kind, date);
  open([h('h2', {}, '🏆 家族ランキング'), h('div', { className: 'tabs' }, ...['daily', 'normal', 'easy'].map(k => btn(k === 'daily' ? '今日' : MODE[k], () => rank(k), k === kind ? 'sel' : ''))),
    kind === 'daily' ? h('p', { className: 'dim' }, `${date} のダンジョン`) : null,
    l.length ? h('div', { className: 'list' }, ...l.map((r, i) => row(['🥇', '🥈', '🥉'][i] || String(i + 1), [face(r.avatar), ` ${r.name}`], `${r.floor}階で${r.cause}・Lv${r.lv} ${CLS[r.cls] ? CLS[r.cls].n : ''}`, r.score.toLocaleString()))) : h('p', {}, 'まだ記録がありません。一番乗りのチャンス！'),
    btns(btn('とじる', close))]);
}
function dex(tab) {
  const m = Net.meta, s = game ? game.s : { met: {}, got: {} }, mon = tab !== 'item';
  const ids = mon ? Object.keys(MON) : Object.keys(ITEM), src = mon ? 'met' : 'got', has = id => (m[src][id] || 0) || s[src][id];
  const kills = id => Math.max(0, (m.met[id] || 0) - 1) + Math.max(0, (s.met[id] || 0) - 1);
  open([h('h2', {}, `📖 図鑑　${ids.filter(has).length} / ${ids.length}`), h('div', { className: 'tabs' }, btn('モンスター', () => dex(), mon ? 'sel' : ''), btn('道具', () => dex('item'), mon ? '' : 'sel')),
    h('div', { className: 'list' }, ...ids.map(id => { const d = mon ? MON[id] : ITEM[id]; return has(id) ? row(d.e, d.n, d.d || [`${TYPE[d.t]}・強さ ${d.v}`, ...(d.ab || []).map(a => ABN[a])].join('・'), mon && kills(id) ? kills(id) + '匹' : '') : row('❔', '？？？', ''); })), btns(btn('とじる', close))]);
}
function help() {
  const p = t => h('p', {}, t), t = x => h('h3', {}, x);
  open([h('h2', {}, '遊び方'), p('自分が1回動くと、敵も1回動きます。止まっている間は誰も動かないので、ゆっくり考えて大丈夫。'),
    t('うごく・たたかう'), p('矢印ボタンか、地図をタップ。敵のいる方向へ進むと攻撃します。遠くをタップするとそこまで歩きます。「たんけん」は自動で見てまわり、敵を見つけると止まります。'),
    t('困ったら'), p('囲まれたら通路に下がって1匹ずつ。まんなかの●は足ぶみで、体力が少しずつ回復します。あやしい草や杖は、ピンチの前に試しておくと安心です。'),
    t('なかま'), p('弱らせた敵に、なかまクッキーを投げると仲間になることがあります。'),
    t('ボス'), p('5階ごとにボスがいます。床が赤くなったら大わざの合図。赤くない床へ逃げましょう。'),
    t('たおれたら'), p('レベルも道具もなくなり、最初からです。図鑑と新しい職業は残ります。とちゅうでやめても、続きから遊べます。'), btns(btn('とじる', close, 'go'))]);
}
$('bRank').onclick = () => rank(); $('bDex').onclick = () => dex(); $('bHelp').onclick = help;

window.addEventListener('resize', () => { if (game) { view.resize(); view.refresh(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { stopAuto(); release(); save(); } else if (!game) title(); });
document.addEventListener('pointerdown', () => { Snd.unlock(); if (!game && Snd.on) Snd.bgm('title'); }, { once: true });
Net.init(title);
// 結果の画面を閉じずに終わった冒険があれば、記録だけつける
for (const k of ['dg.save.adv', 'dg.save.daily']) settleFallen(k);
title();
if (/[?&]debug\b/.test(location.search)) window.__dg = { get game() { return game; }, act, view };
})();
