// 我が家ダンジョン: 画面と操作
(function () {
'use strict';
const { MON, ITEM, ABN, CLS, SPELL, QUEST, EVENT, LAND, landAt, brewOf, MEAL, teamLv, palOf, GIFT, CHEER, cheerKind, whereOf, STAMP, stampsOf, TEAM, PERK, heartOf, HEART, PALSAY, scoreParts, seasonOf, QUIZ, COMBO, COMBO_K, combosOf, RULES, isFair, startOf, ruleOf, MEMO, SMITH, smithOf, ENGRAVE, LUCK, FISH, goalOf = () => null } = DungeonData, { Game, D } = Dungeon;
const Net = DungeonNet, Snd = DungeonSound;
const $ = id => document.getElementById(id);
const h = (tag, props, ...kids) => { const e = document.createElement(tag); Object.assign(e, props || {}); e.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false)); return e; };
const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v === null ? d : v; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { console.error(e); } }, del(k) { localStorage.removeItem(k); } };
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
const AV = ['👦','👧','👨','👩','👴','👵','👶','🧑','🐶','🐰','🐻','🦖'];
const MODE = { normal: 'ふつう', easy: 'やさしい', daily: '今日のダンジョン', ura: 'うらの冒険', week: '今週のとくべつ', month: '今月のとくべつ' };
const WORDS = ['むねん…', 'おなかすいた', 'あとはたのんだ！', 'ここは危ないよ', 'プリンたべたの だれ？', 'この装備をつかって'];
const view = new DungeonView($('cv'));
let pref = store.get('dg.pref', { av: '👦', cls: 'hero' });
if (!pref || typeof pref !== 'object') pref = { av: '👦', cls: 'hero' };
if (!AV.includes(pref.av)) pref.av = AV[0]; if (!CLS[pref.cls]) pref.cls = 'hero';
// 配置の版が古い端末は、一度だけ新しい既定(矢印は左)にもどす。そのあとメニューで選んだ向きは残る
if (pref.padV !== 2) { pref.padV = 2; pref.side = 'left'; store.set('dg.pref', pref); }
let game = null, run = null, aim = null, auto = 0, closeFn = null;

// ---- 小窓 ----
let typing = 0; const calm = matchMedia('(prefers-reduced-motion:reduce)');
const inert = v => { for (const id of ['title', 'play', 'village']) $(id).inert = v; }; // 窓が出ている間、後ろのボタンをキーボードで押せないようにする
// 会話を連打したとき、次に出たボタンまで押してしまわないように少しだけ待つ
let lock = 0; const guard = () => { lock = performance.now() + 400; };
document.addEventListener('click', e => { if (performance.now() < lock) { e.stopPropagation(); e.preventDefault(); } }, true);
function open(content, onClose) { inert(true);  stopAuto(); clearInterval(typing); $('box').className = ''; $('box').replaceChildren(...[content].flat().filter(Boolean)); $('box').scrollTop = 0; $('over').hidden = false; closeFn = onClose === undefined ? close : onClose; }
function close() { inert(false); clearInterval(typing); $('over').hidden = true; closeFn = null; }
// 窓を開いたタップの続きで、その窓が閉じないようにする(窓の外で押しはじめたときだけ閉じる)
let pressed = null; document.addEventListener('pointerdown', e => { pressed = e.target; }, true);
$('over').onclick = e => { if (e.target === $('over') && pressed === e.target && closeFn) closeFn(); };
const btn = (text, fn, cls) => h('button', { onclick: fn, className: cls || '' }, text);
// 絵文字にドット絵があれば差し替える(保存データやランキングは絵文字のまま)
const face = e => { const k = typeof DungeonSprites !== 'undefined' && Object.hasOwn(DungeonSprites.BY_EMOJI, e) && DungeonSprites.BY_EMOJI[e]; if (!k) return e; const cv = DungeonSprites.canvasOf(k); cv.className = 'dot'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', e); return cv; };
const row = (e, name, sub, right, fn) => h(fn ? 'button' : 'div', Object.assign({ className: fn ? '' : 'row' }, fn ? { onclick: fn } : {}), h('span', { className: 'e' }, face(e)), h('span', { className: 'm' }, name, sub ? h('small', {}, sub) : null), right !== undefined && right !== '' ? h('span', { className: 'r' }, right) : null);
const btns = (...b) => h('div', { className: 'btns' }, ...b.filter(Boolean));
const head = (e, text) => h('h2', {}, face(e), ' ' + text);
// 会話の窓。1ページずつ文字が流れ、タップで先へ進む。last があれば最後にえらぶボタンを出す
function talk(e, name, pages, then, last) {
  let i = -1, full = '', done = true;
  const t = h('p', { className: 'say' }), more = h('i', { className: 'more' }, '▼'), foot = h('div', {});
  const finish = () => { clearInterval(typing); done = true; t.textContent = full; more.hidden = false; if (i === pages.length - 1 && last) { guard(); more.hidden = true; foot.replaceChildren(btns(...last)); } };
  const next = () => {
    if (!done) return finish();
    if (i === pages.length - 1) { if (last) return; close(); if (then) { guard(); then(); } return; }
    full = pages[++i]; done = false; more.hidden = true; t.textContent = ''; let n = 0;
    if (calm.matches) return finish();
    clearInterval(typing); typing = setInterval(() => { t.textContent = full.slice(0, ++n); if (n % 3 === 1) Snd.play('pip'); if (n >= full.length) finish(); }, 30);
  };
  open([h('div', { className: 'talk', onclick: next }, h('span', { className: 'who' }, face(e)), h('div', { className: 'm' }, name ? h('b', {}, name) : null, t), more), foot], next);
  $('box').className = 'talking'; next();
}
const ask = (text, yes, fn) => open([h('p', {}, text), btns(btn(yes, () => { close(); fn(); }, 'go'), btn('やめる', close))]);

// ---- タイトル ----
const unlocked = c => { const m = Net.meta; return c === 'hero' || (c === 'ninja' && m.best >= 5) || (c === 'mage' && m.magic >= 20) || (c === 'tamer' && m.friends >= 3) || (c === 'cook' && Object.keys(m.got || {}).length >= 20); };
const buzz = p => { if (pref.vib !== false && navigator.vibrate) navigator.vibrate(p); }, pace = n => pref.quick ? Math.round(n * .55) : n; // 振動・歩く速さ(メニューで変えられる)
function progress(c) { const m = Net.meta; return c === 'ninja' ? `（最高${m.best || 0}階）` : c === 'mage' ? `（いま${m.magic || 0}回）` : c === 'cook' ? `（いま${Object.keys(m.got || {}).length}種類）` : `（いま${m.friends || 0}匹）`; }
const SLOTS = ['dg.save.adv', 'dg.save.daily', 'dg.save.sp'], slot = mode => mode === 'daily' ? SLOTS[1] : mode === 'week' || mode === 'month' ? SLOTS[2] : SLOTS[0]; // 特別ダンジョンは べつに保存する
const ruleNow = mode => RULES[ruleOf(mode, today())], md = d => `${+d.slice(5, 7)}/${+d.slice(8)}`;
function readSave(k) { const v = store.get(k); return v && v.s && v.s.v === 1 && v.s.p && CLS[v.s.cls] && !v.s.over ? v : null; }
// これまでの冒険でつく称号
const RANKS = [[m => m.clearCount >= 5, '伝説の床下王'], [m => m.best >= 20, 'うらの世界の旅人'], [m => m.cleared, '我が家の勇者'], [m => m.best >= 11, '屋根裏の探検家'], [m => m.friends >= 10, 'モンスターの親友'], [m => m.best >= 6, '台所の裏の冒険者'], [m => m.best >= 3, '床下の探検家'], [m => m.runs > 0, 'かけだし冒険者'], [() => true, '見ならい']];
const styled = () => RANKS.find(r => r[0](Net.meta))[1];
const stampN = () => stampsOf(Net.meta).filter(a => a.ok).length, mealOf = () => Object.hasOwn(MEAL, pref.meal || '') && stampN() >= MEAL[pref.meal].need ? pref.meal : '';
const heartsOf = id => heartOf((Net.meta.bond || {})[id]), palNow = () => { const k = pref.pal; return typeof k === 'string' && Object.hasOwn(MON, k) && !MON[k].boss && MON[k].ab !== 'flee' && heartsOf(k) >= 3 ? k : ''; }; // 牧場から いっしょに行く仲間
const treatNow = () => typeof pref.treat === 'string' && Object.hasOwn(ITEM, pref.treat) ? pref.treat : '';
const luckNow = () => pref.luck && !pref.luck.used && typeof pref.luck.id === 'string' && Object.hasOwn(LUCK, pref.luck.id) ? pref.luck.id : ''; // 占いのカード(つぎの冒険に1回だけ)
const uraOpen = () => !!Net.meta.cleared;
const gifts = () => GIFT.filter(g => (Net.meta.medals || 0) >= g[0]).map(g => g[1]);
function title() {
  if (!$('village').hidden) return village.meet(folk()); // 村にいる間に届いた家族の記録
  if (!$('play').hidden) return;
  const mt = Net.meta; $('stat').replaceChildren(h('b', {}, styled()), h('span', {}, `最高 ${mt.best || 0}階`), h('span', {}, `メダル ${mt.medals || 0}`));
  const gl = goalOf(today()), ge = $('goal'); if (ge) { ge.hidden = !gl; ge.textContent = gl ? `今日のお題：${gl.n}` : ''; }
  if (!unlocked(pref.cls)) pref.cls = 'hero';
  $('sound').textContent = Snd.on ? '🔊' : '🔇';
  $('avatars').replaceChildren(...AV.map(a => h('button', { className: a === pref.av ? 'sel' : '', onclick: () => { pref.av = a; store.set('dg.pref', pref); title(); } }, face(a))));
  $('classes').replaceChildren(...Object.keys(CLS).map(c => { const ok = unlocked(c), d = CLS[c]; return h('button', { className: c === pref.cls ? 'sel' : '', disabled: !ok, onclick: () => { pref.cls = c; store.set('dg.pref', pref); title(); } }, face(ok ? d.e : '🔒'), ` ${d.n}`, h('small', {}, ok ? d.d : `${d.un}と使える${progress(c)}`)); }));
  $('resume').replaceChildren(...SLOTS.map(k => { const v = readSave(k); return v && h('button', { className: 'go', onclick: () => resume(k) }, `つづきから　${v.s.floor}階 Lv${v.s.p.lv}`, h('small', {}, `${MODE[v.s.mode]}${v.practice ? '（練習）' : ''}・${CLS[v.s.cls].n}`)); }).filter(Boolean));
  const t = today(), done = Net.dailyDone(t), has = !!$('resume').children.length;
  $('modes').replaceChildren(
    h('button', { className: has ? '' : 'go', onclick: () => begin('normal') }, 'ふつうの冒険', h('small', {}, '15階の大魔王をたおそう。その先には、うらの世界')),
    h('button', { onclick: () => begin('easy') }, 'やさしい冒険', h('small', {}, '敵が弱めで、道具の名前がはじめからわかる')),
    h('button', { onclick: () => begin('daily') }, `今日のダンジョン${done ? '（練習）' : ''}`, h('small', {}, done ? '今日の記録はもうつきました。何度でも練習できます' : '家族みんな同じ地形で勝負。記録は1日1回')),
    ...['week', 'month'].map(k => { const r = ruleNow(k); return h('button', { className: 'sp', onclick: () => ruleBox(k) }, `${MODE[k]}：${r.n}`, h('small', {}, `${CLS[r.cls].n}で挑戦。${r.d}`)); }),
    uraOpen() ? h('button', { onclick: () => begin('ura') }, 'うらの冒険', h('small', {}, '強い装備とレベル25で、16階から出発。30階、そして40階の主をめざそう')) : '');
  const st = Net.status, n = $('net');
  if (st === 'signedout') n.replaceChildren(h('a', { href: '../../' }, '我が家'), 'でログインすると、家族ランキングに参加できます');
  else n.textContent = st === 'online' ? `${Net.me ? Net.me.name : ''}さんの記録を家族と共有中` : st === 'denied' ? 'このアカウントは家族に登録されていないため、記録は端末の中だけに残ります' : st === 'offline' ? '通信できないため、記録はあとで送ります' : '接続しています…';
}
// BGMと効果音は別々に切りかえる(タイトルの音の設定と、冒険中のメニューで使う)
const soundBtns = again => [btn(`BGM：${Snd.bgmOn ? 'オン' : 'オフ'}`, () => { Snd.bgmOn = !Snd.bgmOn; if (game) music(); else Snd.bgm('title'); again(); }),
  btn(`効果音：${Snd.seOn ? 'オン' : 'オフ'}`, () => { Snd.seOn = !Snd.seOn; Snd.play('item'); again(); }), btn(`音の大きさ：${['小さい', 'ふつう', '大きい'][Snd.vol]}`, () => { Snd.vol = (Snd.vol + 1) % 3; Snd.play('level'); again(); })];
function soundBox() { title(); open([h('h2', {}, '音の設定'), btns(...soundBtns(soundBox), btn('とじる', close, 'go'))]); }
$('sound').onclick = soundBox;
// 倒れたのに結果画面を閉じていない冒険があれば、記録だけつける
function settleFallen(k) { const v = store.get(k); if (v && v.s && v.s.over) { report(new Game({}, v.s), v, WORDS[0]); store.del(k); } }
const STORY0 = ['ある晩、我が家から 靴下がかたほうだけ消えた。', '次の日は プリンが。その次の日は リモコンが…。', '床下をのぞくと、見たことのない扉が 光っている。', '家のみんなの おとしものを取りもどす 冒険が、いま始まる！'];
function ruleBox(k) { // 特別ダンジョンの条件を見てから始める
  const r = ruleNow(k), from = startOf(k, today()), l = Net.ranking(k, from), best = l[0], mine = Net.me && l.find(e => e.uid === Net.me.uid), end = k === 'week' ? new Date(Date.parse(from) + 6 * 864e5).toISOString().slice(0, 10) : '';
  open([h('h2', {}, `${MODE[k]}：${r.n}`), h('p', {}, r.d), h('dl', { className: 'facts' }, h('dt', {}, '期間'), h('dd', {}, k === 'week' ? `${md(from)}〜${md(end)}（月曜に かわる）` : `${+from.slice(5, 7)}月のあいだ`), h('dt', {}, '職業'), h('dd', {}, `${CLS[r.cls].n}（まだ使えない職業でも遊べる）`), h('dt', {}, '目標'), h('dd', {}, `${r.goal}階の主をたおす`),
    ...(best ? [h('dt', {}, '1位'), h('dd', {}, `${best.name}　${best.score.toLocaleString()}点`)] : []), ...(mine ? [h('dt', {}, 'じぶん'), h('dd', {}, `${mine.score.toLocaleString()}点`)] : [])),
    h('p', { className: 'dim' }, '家族みんな同じ地形・同じ条件です。何度でも挑戦でき、いちばん良い記録が残ります。持ちこみはできません。'), btns(btn('挑戦する', () => { close(); begin(k); }, 'go'), btn('順位を見る', () => rank(k)), btn('とじる', close))]);
}
function begin(mode) {
  settleFallen(slot(mode)); // 上書きする前に
  const old = readSave(slot(mode));
  const go = () => {
    if (old) settle(old); // とちゅうの冒険は、そこまでの記録で終わらせる
    const t = today(), practice = mode === 'daily' && Net.dailyDone(t), id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    if (mode === 'daily' && !practice) Net.startDaily(t);
    const m = Net.meta, sp = mode === 'week' || mode === 'month', from = sp ? startOf(mode, t) : '', rule = sp ? ruleOf(mode, t) : '';
    run = { id, practice, av: pref.av };
    start(new Game({ mode, cls: sp ? RULES[rule].cls : mode === 'daily' ? 'hero' : pref.cls, seed: sp ? `${mode}-${from}` : mode === 'daily' ? 'daily-' + t : id, date: sp ? from : t, rule, memo: m.memo, coin: (m.tally || {}).coin, mark: pref.mark, luck: luckNow(), graves: f => Net.grave(f), gift: gifts().includes(pref.gift) ? pref.gift : '', meal: mealOf(), pal: palNow(), treat: treatNow(), lunch: pref.lunch ? 'fish' : '' }));
    if (!isFair(mode)) { pref.treat = ''; pref.lunch = 0; if (pref.luck) pref.luck.used = 1; store.set('dg.pref', pref); }
    const first = () => { if (!Net.meta.runs && !store.get('dg.helped')) { store.set('dg.helped', 1); help(); } };
    if (!isFair(mode) && !store.get('dg.story')) { store.set('dg.story', 1); talk(pref.av, '', STORY0, first); } else first();
  };
  if (old) ask(`とちゅうの冒険（${old.s.floor}階）があります。そこまでの記録で終わらせて、新しく始めますか？`, '新しく始める', go); else go();
}
function settle(v) { const g = new Game({}, v.s); g.act({ t: 'quit' }); report(g, v, ''); store.del(slot(v.s.mode)); }
function resume(k) { const v = readSave(k); if (!v) return title(); run = { id: v.id, practice: v.practice, av: v.av }; start(new Game({ graves: f => Net.grave(f) }, v.s)); }
// 倒れた瞬間も保存する(閉じて開き直しても、倒れる前には戻れない)
function save() { if (game && run) store.set(slot(game.s.mode), { id: run.id, practice: run.practice, av: run.av, s: game.s }); }

const side = () => $('pad').classList.toggle('left', pref.side !== 'right');
function start(g) {
  side();
  game = g; aim = null; Snd.unlock();
  leaveVillage(); $('title').hidden = true; $('play').hidden = false; window.scrollTo(0, 0);
  view.avatar = run.av; view.map = false; view.aim = false; $('aim').hidden = true; view.resize(); view.setGame(g);
  $('banner').hidden = true; noteMet(new Set()); g.ev = []; save(); hud(); music();
  if (g.s.pick && !g.s.over) perkBox(); // えらぶ前に閉じた冒険
}
function toTitle() { stopAuto(); if (game && game.s.over) settleFallen(slot(game.s.mode)); // 結果を見る前に出ても記録する
  game = null; run = null; $('play').hidden = true; $('title').hidden = false; close(); title(); Snd.bgm('title'); }
const zone = f => f > 30 ? 5 : f > 20 ? 4 : f > 15 ? 3 : f > 10 ? 2 : f > 5 ? 1 : 0, ZONE = ['床下', '台所の裏', '屋根裏', 'うらの我が家', 'ゆめの我が家', 'おもいでの我が家'];
const zoneNow = () => zone(game.s.ext > 3 ? game.s.floor : Math.min(30, game.s.floor)); // 前の版で始めた冒険は、30階から先も「ゆめの我が家」のまま
const music = () => Snd.bgm(game.s.mons.some(m => MON[m.id].boss && !m.ally) ? game.s.mons.some(m => m.mad && !m.ally) ? 'boss2' : 'boss' : ['area1', 'area2', 'area3', 'ura', 'dream', 'memory'][zoneNow()]);
// 階についたときに、場所の名前を少しだけ出す(操作はとめない)
function card() { const c = $('card'), f = game.s.floor; c.replaceChildren(h('small', {}, ZONE[zoneNow()]), h('b', {}, f + '階'), ...(f % 5 ? [] : [h('small', {}, '階の主が まちかまえている…')])); c.hidden = false; c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; clearTimeout(card.t); card.t = setTimeout(() => { c.hidden = true; }, 1100); }
// 大きなできごとを帯で知らせる(操作はとめない)
function banner(e) { const b = $('banner'); b.className = e.c || ''; b.replaceChildren(h('b', {}, e.t), ...(e.s ? [h('small', {}, e.s)] : [])); b.hidden = false; b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; clearTimeout(banner.t); banner.t = setTimeout(() => { b.hidden = true; }, 1900); }
function bossHud() {
  const s = game.s, m = s.mons.find(m => MON[m.id].boss && !m.ally), b = $('boss'); b.hidden = !m; if (!m) return;
  b.className = m.mad ? 'mad' : ''; $('bossName').textContent = m.n; $('bossBar').style.width = Math.max(0, m.hp / m.mhp * 100) + '%'; $('bossNote').textContent = s.danger ? '赤い床から出よう！' : m.mad ? '本気' : '';
  if (s.danger) $('banner').hidden = true; // よける場所をかくさない
}
// はじめて会った階を、この端末に覚えておく(図鑑の「はじめて会った階」)
const whoami = () => Net.me ? Net.me.uid : 'guest';
function firstMet(id) { const o = store.get('dg.first', {}) || {}; const v = (o[whoami()] || {})[id] || (o.guest || {})[id]; return Number.isInteger(v) ? v : 0; }
function noteMet(old) {
  const l = Object.keys(game.s.met).filter(id => !old.has(id) && !Net.meta.met[id]); if (!l.length) return;
  const o = store.get('dg.first', {}), all = o && typeof o === 'object' && !Array.isArray(o) ? o : {}, me = all[whoami()] || (all[whoami()] = {});
  for (const id of l) if (!me[id]) me[id] = game.s.floor; store.set('dg.first', all);
}
const BOSS = {
  b1: ['ぶわっはっは！ よくぞ ここまで来たな。', 'そうじ機から逃げて10年…。ためにためた ほこりの力、見せてやる！'],
  b2: ['グルル…。とびらを開けっぱなしにしたのは だれだ。', '賞味期限の切れたうらみ、冷たい息で 思い知れ！'],
  b3: ['ククク…。靴下も プリンも リモコンも、みんな わしのものだ。', 'かえしてほしければ、わしをたおしてみよ！'],
  b4: ['＃＆％…！', '（ことばは通じないが、怒っているのは よくわかった）'],
  b5: ['ふわぁ…。まだ 夜中の3時だぞ。', '朝なんか 来なければいいのだ。もういちど ねかしつけてやる！'],
  b6: ['おかえり…。ずっと 待っていたよ。', 'ここにいれば、だれも なくならない。だから、帰らないで！'],
  b7: ['とまれ！ ここから先は、おもちゃ箱である！', '「また あとで」と言われて 何年…。遊ぶ日まで、だれも通すわけには いかんのだ！'],
  b8: ['…だれ？ もう ずっと、だれも わたしを ひらかなかったのに。', 'どうせ また わすれるんでしょう。それなら いっそ、まっ白に してしまおう！'],
};
function bossTalk(then) { const m = game.s.rpg && game.s.mons.find(m => MON[m.id].boss && !m.ally); if (!m || !BOSS[m.id]) return then && then(); talk(MON[m.id].e, m.n, BOSS[m.id], then); }

// ---- 冒険中の表示 ----
function hud() {
  const s = game.s, p = s.p, st = [];
  $('hFloor').textContent = s.floor + '階'; $('hLv').textContent = 'Lv' + p.lv; $('hGold').textContent = p.gold + '円';
  $('mpBox').hidden = !s.rpg; $('mpBar').style.width = (p.mmp ? p.mp / p.mmp * 100 : 0) + '%'; $('mpText').textContent = `MP ${p.mp || 0} / ${p.mmp || 0}`; $('aLog').textContent = s.rpg ? 'じゅもん' : 'きろく'; $('aLog').disabled = !!s.rpg && !game.spells().length;
  document.querySelector('.hp').classList.toggle('low', p.hp <= p.mhp * .25);
  bossHud();
  if (p.bless) st.push('おまもり'); if (p.guard > 0) st.push('守りアップ'); if (p.cheer > 0) st.push('応援中'); if (p.zest > 0) st.push('もりもり'); if (p.veil > 0) st.push('かくれみの'); if (p.poison) st.push('毒'); if (p.conf) st.push('混乱'); if (p.fast) st.push('すばやい'); if (p.slow) st.push('のろのろ'); if (p.str < p.mstr) st.push('ちから低下'); const land = landAt(game.ground(p)); if (land) st.push(land.t);
  $('hState').textContent = st.join('・');
  $('hpBar').style.width = Math.max(0, p.hp / p.mhp * 100) + '%'; $('hpText').textContent = `HP ${p.hp} / ${p.mhp}`;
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
  const hp0 = game.s.p.hp, low = game.s.p.mhp * .25, floor = game.s.floor, old = new Set(Object.keys(game.s.met)), used = game.act(a), ev = game.ev; game.ev = [];
  const moved = game.s.floor !== floor; if (moved) { view.setGame(game); music(); card(); }
  view.push(ev); view.refresh();
  const heard = new Set(); noteMet(old);
  let dlg = null; const learn = [];
  for (const e of ev) {
    if (e.k === 'snd' && !heard.has(e.n)) { heard.add(e.n); Snd.play(e.n); }
    if (e.k === 'grave' && e.g.id) Net.takeGrave(e.g.id);
    if (e.k === 'dlg') dlg = e;
    if (e.k === 'banner') banner(e);
    if (e.k === 'learn') learn.push(`${SPELL[e.id].n}の じゅもんを おぼえた！　${SPELL[e.id].d}（MP${SPELL[e.id].mp}）`);
  }
  if (game.s.p.hp > 0 && hp0 > low && game.s.p.hp <= low) { Snd.play('low'); buzz([40, 60, 40]); } // 体力が少なくなった合図
  else if (heard.has('boom')) buzz([30, 30, 50]); else if (heard.has('ouch')) buzz(20); else if (heard.has('warn')) buzz([15, 40, 15]); else if (heard.has('level') || heard.has('friend')) buzz([12, 30, 12]); else if (heard.has('crit')) buzz(12);
  hud(); save();
  if (game.s.over) { stopAuto(); release(); Snd.play(game.s.over.alive ? 'win' : 'over'); Snd.bgm(null); setTimeout(ending, 700); return used; }
  const after = () => { if (dlg && game && !game.s.over) ({ shop, forge, clear: cleared, deep: deepEnd, last: lastEnd, goal: goalEnd, memo: id => memoTalk(id, perkTime), npc: quest, event })[dlg.w](dlg.f); else perkTime(); };
  if (learn.length) { release(); talk(run.av, `レベル${game.s.p.lv}！`, learn, after); }
  else if (moved && game.s.floor % 5 === 0 && game.s.rpg) { release(); bossTalk(after); }
  else if (dlg || game.s.pick) { release(); after(); }
  if (heard.has('win') || heard.has('roar')) music();
  if (heard.has('roar')) buzz([60, 40, 90]);
  return used;
}

// ---- 操作 ----
const KEY = [7, 0, 1, 6, -1, 2, 5, 4, 3], MARK = ['↖','↑','↗','←','●','→','↙','↓','↘'], LABEL = ['左上','上','右上','左','足ぶみ','右','左下','下','右下'];
let hold = 0, holdBtn = null, dirNow = 0;
function release() { clearTimeout(hold); hold = 0; if (holdBtn) holdBtn.classList.remove('on'); holdBtn = null; }
// 押しっぱなしで続けて歩く。敵が見えたり、けがをしたら止まる
function keep(d, el) {
  dirNow = d; if (!game || game.s.over || !$('over').hidden) return; holdBtn = el; el.classList.add('on');
  const rep = () => { if (!holdBtn || !game || game.s.over || !$('over').hidden) return release(); const p = game.s.p, hp = p.hp, x = p.x, y = p.y, d = dirNow, to = d >= 0 && [p.x + D[d][0], p.y + D[d][1]]; if (to && game.s.map[to[1] * Dungeon.W + to[0]] === 4 && game.ground(p) !== 4) return release(); // ようがんの前では止まる
    if (game.foes().some(m => !m.sleep)) return release(); act(d < 0 ? { t: 'wait' } : { t: 'move', d }); if (!game || p.hp < hp || onStairs() || (d >= 0 && p.x === x && p.y === y)) return release(); hold = setTimeout(rep, pace(95)); };
  hold = setTimeout(rep, 300);
}
function press(d) { stopAuto(); if (!$('over').hidden) return; if (aim) { if (d >= 0) aimed(d); return; } act(d < 0 ? { t: 'wait' } : { t: 'move', d }); }
KEY.forEach((d, i) => {
  const b = h('button', {}, MARK[i]); b.setAttribute('aria-label', LABEL[i]);
  b.dataset.d = d;
  b.addEventListener('pointerdown', e => { e.preventDefault(); release(); if (!game) return; const wasAim = !!aim; press(d); if (!wasAim) keep(d, b); });
  // 指を離さずに、となりの矢印へすべらせて向きを変えられる
  b.addEventListener('pointermove', e => { if (!hold || !holdBtn) return; const o = document.elementFromPoint(e.clientX, e.clientY); if (o && o !== holdBtn && o.parentNode === $('dpad')) { holdBtn.classList.remove('on'); holdBtn = o; o.classList.add('on'); dirNow = +o.dataset.d; } });
  b.addEventListener('click', e => { if (e.detail === 0) press(d); }); // キーボードや読み上げでの操作
  $('dpad').append(b);
});
for (const n of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(n, release);
document.addEventListener('contextmenu', e => { if (!$('play').hidden) e.preventDefault(); });
const KB = { ArrowUp: 0, ArrowRight: 2, ArrowDown: 4, ArrowLeft: 6, w: 0, e: 1, d: 2, c: 3, x: 4, z: 5, a: 6, q: 7, s: -1, ' ': -1 };
document.addEventListener('keydown', e => {
  if ((e.key === 'Enter' || e.key === ' ') && !$('over').hidden && $('box').className === 'talking' && document.activeElement === document.body) { e.preventDefault(); if (!e.repeat && closeFn) closeFn(); return; }
  if (e.key === 'Escape') { if (!$('over').hidden) { if (closeFn) closeFn(); } else if (aim) endAim(); return; }
  if (!game || !$('over').hidden || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key in KB) { e.preventDefault(); press(KB[e.key]); } else if (e.key === 'i') bag(); else if (e.key === 'f') $('aAuto').click(); else if (e.key === 'Enter' && document.activeElement === document.body) $('aStairs').click();
});
// 画面をタップ: となりなら1歩(敵なら攻撃)、遠くならそこまで歩く
// 指を置いてすべらせると、その向きに歩く(どこに置いてもよい)
let slide = null, peekT = 0;
// 長押しした場所にあるものの説明。見えていない敵や、道具のふりをした敵は教えない
function peek(t) {
  const s = game.s, k = t.y * Dungeon.W + t.x; if (!s.seen[k]) return false;
  const same = o => o.x === t.x && o.y === t.y, m = s.mons.find(same), see = game.visible(t.x, t.y), l = [];
  const add = (e, n, ...d) => l.push(head(e, n), ...d.filter(Boolean).map(x => h('p', {}, x)));
  if (same(s.p)) add(run.av, 'じぶん', `HP ${s.p.hp} / ${s.p.mhp}　攻撃 ${Math.round(game.atk())}　守備 ${Math.round(game.def())}`);
  else if (m && see && !m.hide) { const v = m.hp / m.mhp, w = [m.sleep > 0 && '眠っている', m.conf > 0 && '混乱', m.stop > 0 && '動けない', m.mad && '本気'].filter(Boolean); add(MON[m.id].e, (m.ally ? '仲間の' : '') + m.n + (m.ally ? `　Lv${m.lv}` : ''), MON[m.id].d, `体力は ${v > .99 ? '満タン' : v > .6 ? 'まだ多い' : v > .3 ? '半分くらい' : 'あと少し'}${w.length ? '・' + w.join('・') : ''}`); }
  const i = s.items.find(same), f = game.feat(t.x, t.y), tr = s.traps.find(o => same(o) && o.seen), g = landAt(s.map[k]);
  if (i && i.memo) add('かけら', 'おもいでのかけら', 'ひろうと、だれかの思い出が 1つ読める。');
  else if (i && !i.grave) add(i.medal ? '🏅' : i.gold ? '🪙' : ITEM[i.id].e, i.medal ? '我が家のメダル' : i.gold ? `${i.gold}円` : game.nameOf(i), i.id ? info(i) : '');
  if (f) add(f.k === 'npc' ? QUEST[f.q].e : EVENT[f.k] ? EVENT[f.k].e : { shop: '🐻', forge: '⚒️', spring: '⛲', chest: '🎁' }[f.k], f.k === 'npc' ? QUEST[f.q].n : EVENT[f.k] ? EVENT[f.k].n : { shop: 'クマの店', forge: 'かじや', spring: 'いやしのいずみ', chest: '宝箱' }[f.k], '体当たりで 話したり 使ったりできる。');
  if (tr) l.push(h('h3', {}, `ワナ：${DungeonData.TRAP[tr.k].n}`));
  if (g) l.push(h('h3', {}, g.t), h('p', {}, g.d));
  if (s.stairs && same(s.stairs)) l.push(h('h3', {}, '下りの階段'));
  if (!l.length) return false;
  open([...l, btns(btn('とじる', close, 'go'))]); return true;
}
$('cv').addEventListener('pointerdown', e => {
  if (!game || game.s.over) return; e.preventDefault(); release(); slide = null;
  if (auto) return stopAuto();
  if (view.map) { view.map = false; view.refresh(); return; }
  slide = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false };
  clearTimeout(peekT); peekT = setTimeout(() => { if (slide && !slide.on && !aim && game && !game.s.over && $('over').hidden) { const t = view.tileAt(slide.x, slide.y); if (t && peek(t)) { slide = null; buzz(12); } } }, 520);
});
$('cv').addEventListener('pointermove', e => {
  if (!slide || e.pointerId !== slide.id || !game) return;
  const dx = e.clientX - slide.x, dy = e.clientY - slide.y; if (Math.hypot(dx, dy) < 22) return;
  const d = (Math.round(Math.atan2(dx, -dy) / (Math.PI / 4)) + 8) % 8;
  if (slide.on) { if (hold) dirNow = d; return; }
  clearTimeout(peekT); slide.on = true; const wasAim = !!aim; press(d); if (!wasAim) keep(d, $('cv'));
});
$('cv').addEventListener('pointercancel', () => { clearTimeout(peekT); slide = null; });
$('cv').addEventListener('pointerup', e => {
  clearTimeout(peekT); const tapped = slide && e.pointerId === slide.id && !slide.on; slide = null;
  if (!tapped || !game || game.s.over || !$('over').hidden) return;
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
    const hp = p.hp, n = p.bag.length, x = p.x, y = p.y, fs = game.s.feats.length;
    act({ t: 'move', d, soft: 1 });
    if (!game || game.s.over || game.s.floor !== floor || !$('over').hidden || (p.x === x && p.y === y && game.s.feats.length === fs)) return stopAuto(); // 宝箱をあけたときは続ける
    if (p.hp < hp || p.bag.length < n || p.conf || game.foes().some(m => !seen.has(m.u) || (!m.sleep && Dungeon.far(m, p) <= 2))) return stopAuto();
    auto = setTimeout(step, pace(70));
  };
  step();
}
function say(t) { game.msg(t); game.ev = []; hud(); }
$('aAuto').onclick = () => {
  if (auto) return stopAuto(); if (!game || aim) return;
  if (game.foes().some(m => !m.sleep)) return say('敵が近くにいる！ たんけんは あとで。');
  walk(() => game.explore(), () => say(game.s.stairs && !game.foes().length ? (e => e ? `この階は だいたい見た。「${EVENT[e.k].n}」が まだあるよ。` : 'この階は だいたい見てまわった。')(game.s.feats.find(f => EVENT[f.k] && !f.used && !f.st && game.s.seen[f.y * Dungeon.W + f.x])) : 'これ以上 進める場所がない。'));
  if (auto) $('aAuto').className = 'go';
};
function goStairs() { act({ t: 'stairs' }); }
$('aStairs').onclick = () => {
  if (!game || aim) return; stopAuto(); if (onStairs()) return goStairs();
  const t = game.s.stairs; if (t) walk(() => onStairs() ? -1 : game.route((x, y) => x === t.x && y === t.y));
};
$('aMap').onclick = () => { if (!game) return; stopAuto(); view.map = !view.map; view.refresh(); };
$('aLog').onclick = () => { if (!game || aim) return; if (game.s.rpg) magic(); else logs(); };
$('log').onclick = () => { if (!aim) logs(); };
function logs() { if (game) open([h('h2', {}, 'きろく'), h('div', {}, ...game.s.log.slice(-40).reverse().map(t => h('p', {}, t))), btns(btn('とじる', close))]); }
function magic() {
  const p = game.s.p;
  open([h('h2', {}, 'じゅもん'), h('p', { className: 'dim' }, `MP ${p.mp} / ${p.mmp}　歩いていると少しずつ戻ります`), h('div', { className: 'list' }, ...game.spells().map(id => { const s = SPELL[id], r = row('✦', s.n, s.d + (s.aim ? '・方向をえらぶ' : ''), 'MP' + s.mp, () => { if (s.aim) return startAim({ t: 'cast', id }); close(); act({ t: 'cast', id }); }); r.disabled = p.mp < s.mp; return r; })), btns(btn('とじる', close))]);
}
function quest(n) {
  const f = game.s.feats[n], q = QUEST[f.q], food = q.t === 'food', bye = btn('またあとで', close);
  if (f.st === 2) return talk(q.e, q.n, ['気をつけてな。いい冒険を！']);
  const go = () => { close(); act({ t: 'quest', f: n }); };
  if (food) { const it = game.s.p.bag.find(i => ITEM[i.id].t === 'food'); return talk(q.e, q.n, [q.a], null, it ? [btn(`${game.nameOf(it)}をわける`, go, 'go'), bye] : [btn('いまは食べものがない', close)]); }
  if (f.st === 1 && f.got < f.need) return talk(q.e, q.n, [`あと${f.need - f.got}匹 たおしてくれたら安心だ。たのんだよ！`]);
  if (f.st === 1) return talk(q.e, q.n, ['ほんとうに やっつけてくれたんだね！'], go);
  talk(q.e, q.n, [`${q.a} ${f.need}匹、たおしてくれないかな？`], null, [btn('引きうける', go, 'go'), bye]);
}
function event(n) { // イベント部屋
  const f = game.s.feats[n], v = EVENT[f.k], v0 = game.fee(f), poor = game.s.p.gold < v0, no = btn('やめておく', close), go = o => () => { close(); act({ t: 'event', f: n, o }); };
  const pay = (text, o) => { const b = btn(`${text}（${v0}円）`, go(o), 'go'); b.disabled = poor; return b; };
  const money = `いまのお金は ${game.s.p.gold}円。${poor ? 'お金が たりないようだ。' : ''}`;
  if (f.k === 'seer') return talk(v.e, v.n, [v.a, money], null, [pay('この階を 見とおす', 'map'), pay('持ちものの正体を きく', 'bag'), no]);
  if (f.k === 'well') return talk(v.e, v.n, [v.a, `${money}あと${3 - (f.n || 0)}回 投げられる。`], null, [pay('お金を 投げる'), no]);
  if (f.k === 'pot') return talk(v.e, v.n, [v.a, `あと${2 - (f.n || 0)}回 使えそうだ。`], null, [btn('まぜてみる', () => brew(n), 'go'), no]);
  if (f.k === 'quiz') { const z = QUIZ[f.q]; return talk(v.e, v.n, [v.a, z.q], null, [...f.o.map(o => btn(z.a[o], go(o))), no]); }
  if (f.k === 'bell') return talk(v.e, v.n, [v.a], null, [btn('鐘を 鳴らす', go(), 'go'), no]);
  const it = game.s.p.bag.find(i => ITEM[i.id].t === 'food');
  talk(v.e, v.n, [v.a], null, it ? [btn(`${game.nameOf(it)}を おそなえする`, go(), 'go'), no] : [btn('いまは 食べものがない', close)]);
}
function brew(n, a) { // まぜまぜなべ: 1つめ → 2つめ の順にえらぶ
  const l = sorted().filter(i => ['herb', 'scroll', 'food'].includes(ITEM[i.id].t) && i !== a);
  const hint = i => { if (!a) return ''; if (!game.isKnown(i.id) || !game.isKnown(a.id)) return '→ ？'; const r = brewOf(a.id, i.id); return r ? `→ ${ITEM[r].n}` : '→ おたのしみ'; };
  open([head(EVENT.pot.e, EVENT.pot.n), h('p', {}, a ? `${game.nameOf(a)} と まぜるものは？ 2つともなくなって、新しい物が1つできる。` : '1つめに 入れるものをえらぼう。草・巻物・食べものが入る。'),
    l.length ? h('div', { className: 'list' }, ...l.map(i => row(ITEM[i.id].e, game.nameOf(i), a ? hint(i) : info(i), '', () => { if (!a) return brew(n, i); close(); act({ t: 'brew', f: n, u: a.u, m: i.u }); }))) : h('p', { className: 'dim' }, '入れられるものがない。'),
    btns(btn(a ? 'えらびなおす' : 'やめる', a ? () => brew(n) : close))]);
}
function giveTo(it) { // かざりを どの仲間にもたせるか
  const l = game.s.mons.filter(m => m.ally);
  open([head(ITEM[it.id].e, ITEM[it.id].n), h('p', {}, l.length ? 'だれに もたせる？ 1匹に1つまで。前のかざりは もどってくる。' : 'いまは仲間がいない。'), h('div', { className: 'list' }, ...l.map(m => row(MON[m.id].e, `${m.n}　Lv${m.lv}`, m.eq ? `いまは ${ITEM[m.eq].n}` : 'かざりなし', '', () => { close(); act({ t: 'give', u: it.u, m: m.u }); }))), btns(btn('もどる', bag))]);
}
function hearts(n) { return h('span', { className: 'hearts', role: 'img', ariaLabel: `なつき ${n} / 5` }, ...[0, 1, 2, 3, 4].map(i => h('i', { className: i < n ? 'on' : '' }))); }
const palWord = n => { const l = PALSAY[n]; return l[Math.floor(Math.random() * l.length)]; };
function petPal(m) { // なでると、いまの なつき具合で ひとこと
  const all = () => heartOf(((Net.meta.bond || {})[m.id] || 0) + (game.s.bond[m.id] || 0)), was = all();
  close(); if (!act({ t: 'pet', m: m.u })) return; const now = all();
  talk(MON[m.id].e, m.n, [palWord(now), ...(now > was ? [`なつきが ハート${now}つに なった！${now === 3 ? ' 冒険のあと、村の牧場から いっしょに出発できるよ。' : ''}`] : [])], () => { if (game && !game.s.over) pals(); });
}
// ---- ひらめき ----
function perkTime() { if (game && !game.s.over && game.s.pick && $('over').hidden) { release(); perkBox(); } }
function perkBox() { // かならず1つえらぶ(外をタップしても閉じない)
  open([h('h2', {}, 'ひらめき！'), h('p', {}, '主をたおして、なにかを つかんだ。1つえらぼう。この冒険のあいだ、ずっと きく。'),
    h('div', { className: 'list perks' }, ...game.s.pick.map(id => { const d = PERK[id], n = game.perk(id); return row(d.e, d.n + (n ? `（${n + 1}つめ）` : ''), d.d, d.cls ? CLS[d.cls].n : '', () => { close(); act({ t: 'perk', id }); }); }))], null); guard();
}
const perkText = o => Object.keys(o || {}).filter(k => PERK[k] && o[k]).map(k => PERK[k].n + (o[k] > 1 ? `×${o[k]}` : '')).join('・');
function pal(m) { // 仲間1匹のページ
  const k = game.s.ext && palOf(m.id), have = game.s.p.bag.filter(i => ITEM[i.id].t === 'charm'), v = [], add = (a, b) => v.push(h('dt', {}, a), h('dd', {}, b)), go = u => () => { close(); act({ t: 'give', u, m: m.u }); };
  add('体力', `${Math.ceil(m.hp)} / ${m.mhp}`); add('攻撃・守り', `${Math.round(game.might(m))}・${Math.round(m.df)}`); add('特技', k ? `「${k.n}」：${k.d}` : 'まっすぐ たたかう');
  if (game.s.ext > 1) { if (k) add('レベル3', m.lv >= 3 ? '特技が パワーアップした！' : '特技が パワーアップする'); add('レベル5', m.lv >= 5 ? '「ふんばり」：1つの階で1回、たおれずに こらえる' : '「ふんばり」を おぼえる'); add('かざり', m.eq ? `${ITEM[m.eq].n}（${ITEM[m.eq].d}）` : 'なし'); }
  if (game.s.bond) add('なつき', hearts(heartOf(((Net.meta.bond || {})[m.id] || 0) + (game.s.bond[m.id] || 0))));
  const pb = game.s.bond && btn(m.pet === game.s.floor ? 'この階では もう なでた' : 'なでる（体力も少し回復）', () => petPal(m)); if (pb) pb.disabled = m.pet === game.s.floor;
  open([h('div', { className: 'big' }, face(MON[m.id].e), h('h2', {}, `${m.n}　Lv${m.lv}`)), h('dl', { className: 'facts' }, ...v),
    btns(pb, ...have.map(i => btn(`${ITEM[i.id].n}を もたせる`, go(i.u))), m.eq && btn('かざりを はずす', go(0)), btn('もどる', pals, 'go'))], pals);
}
function pals() { // 仲間のようす
  const l = game.s.mons.filter(m => m.ally), cb = game.combos();
  open([h('h2', {}, `仲間のようす　${l.length}匹`), ...cb.map(c => h('p', { className: 'goal' }, `コンビ「${c.n}」：${COMBO_K[c.k]}`)), l.length ? h('div', { className: 'list' }, ...l.map(m => { const k = game.s.ext && palOf(m.id); return row(MON[m.id].e, `${m.n}　Lv${m.lv}`, k ? `特技「${k.n}」：${k.d}` : 'まっすぐ たたかう', `HP ${Math.ceil(m.hp)} / ${m.mhp}`, () => pal(m)); })) : h('p', {}, 'いまは仲間がいない。弱らせた敵に なかまクッキーを投げてみよう。'),
    h('p', { className: 'dim' }, '仲間は 敵を3匹たおすごとに強くなります。レベル3で特技がパワーアップ、レベル5で「ふんばり」をおぼえます。相性のいい2匹がそろうと「コンビ」になります。名前をタップすると くわしく見られます。'), btns(btn('とじる', close, 'go'))]);
}
$('aBag').onclick = () => bag();
$('aShoot').onclick = () => { const a = game && ammo(); if (a) startAim({ t: 'throw', u: a.u }); };
function startAim(a) { stopAuto(); close(); view.map = false; aim = a; view.aim = true; $('aim').hidden = false; view.refresh(); }
function endAim() { aim = null; view.aim = false; $('aim').hidden = true; view.refresh(); }
function aimed(d) { const a = aim; endAim(); act({ ...a, d }); }
$('aimNo').onclick = endAim;

// ---- もちもの ----
const TYPE = { weapon: '武器', shield: 'たて', ring: '指輪', herb: '草', scroll: '巻物', wand: '杖', food: '食べもの', ammo: '飛び道具', cookie: 'クッキー', charm: 'かざり' };
const ORDER = Object.keys(TYPE);
const worn = i => [game.s.p.w, game.s.p.sh, game.s.p.rn].includes(i.u);
function info(it) {
  const d = ITEM[it.id]; if (!game.isKnown(it.id)) return `${TYPE[d.t]}・使ってみるまで効果がわからない`;
  if (it.ab) return [`${d.t === 'weapon' ? '強さ' : '守り'} ${d.v + it.plus}`, ...it.ab.map(a => ABN[a])].join('・');
  return d.d || TYPE[d.t];
}
const sorted = () => game.s.p.bag.slice().sort((a, b) => worn(b) - worn(a) || ORDER.indexOf(ITEM[a.id].t) - ORDER.indexOf(ITEM[b.id].t) || (a.id < b.id ? -1 : a.id > b.id ? 1 : a.u - b.u));
// 体力が半分より少ないとき、もちものの一番上に回復の近道を出す
function quick() {
  const p = game.s.p; if (p.hp > p.mhp / 2) return null;
  const it = ['heal', 'heal2', 'pudd'].map(id => p.bag.find(i => i.id === id)).find(i => i && game.isKnown(i.id)); if (!it) return null;
  const b = btns(btn(`いそいで回復（${game.nameOf(it)}）`, () => { close(); act({ t: 'use', u: it.u }); }, 'go')); b.style.margin = '6px 0 8px'; return b;
}
function bag() {
  if (!game || game.s.over || aim) return;
  open([h('h2', {}, `もちもの ${game.s.p.bag.length} / ${game.cap()}`), h('p', { className: 'dim' }, `攻撃 ${Math.round(game.atk())}　守備 ${Math.round(game.def())}　ちから ${game.s.p.str}`), perkText(game.s.perks) ? h('p', { className: 'dim' }, `ひらめき：${perkText(game.s.perks)}`) : null,
    quick(), h('div', { className: 'list' }, ...sorted().map(i => row(ITEM[i.id].e, game.nameOf(i), info(i), worn(i) ? '装備中' : '', () => itemMenu(i)))), btns(btn('とじる', close))]);
}
function itemMenu(it) {
  const d = ITEM[it.id], t = d.t, b = [], go = a => () => { close(); act(a); };
  if (it.ab || t === 'ring') b.push(btn(worn(it) ? 'はずす' : 'そうびする', go({ t: 'equip', u: it.u }), 'go'));
  else if (t === 'wand') b.push(btn('ふる（方向をえらぶ）', () => startAim({ t: 'use', u: it.u }), 'go'));
  else if (t === 'charm') b.push(btn('仲間に もたせる', () => giveTo(it), 'go'));
  else if (t !== 'ammo' && t !== 'cookie') b.push(btn({ herb: 'のむ', scroll: 'よむ', food: '食べる' }[t], d.aim && game.isKnown(it.id) ? () => startAim({ t: 'use', u: it.u }) : go({ t: 'use', u: it.u }), 'go'));
  b.push(btn(t === 'ammo' ? 'うつ' : 'なげる', () => startAim({ t: 'throw', u: it.u }), t === 'ammo' || t === 'cookie' ? 'go' : ''));
  b.push(btn('足もとに置く', go({ t: 'drop', u: it.u })), btn('もどる', bag));
  open([head(d.e, game.nameOf(it)), h('p', {}, info(it)), btns(...b)], bag);
}
function shop(f, tab) {
  const sh = game.s.feats[f], p = game.s.p, sell = tab === 'sell';
  const l = sell ? sorted().filter(i => !worn(i)).map(i => row(ITEM[i.id].e, game.nameOf(i), info(i), game.price(i, 1) + '円', () => { act({ t: 'sell', u: i.u }); shop(f, 'sell'); }))
    : sh.stock.map((i, n) => row(ITEM[i.id].e, ITEM[i.id].n + (i.plus > 0 ? '+' + i.plus : i.plus < 0 ? i.plus : '') + (i.n ? `[${i.n}]` : ''), i.ab ? info(i) : ITEM[i.id].d, game.price(i) + '円', () => { act({ t: 'buy', f, i: n }); shop(f); }));
  open([head('🐻', `クマの店　${p.gold}円`), h('div', { className: 'tabs' }, btn('買う', () => shop(f), sell ? '' : 'sel'), btn('売る', () => shop(f, 'sell'), sell ? 'sel' : '')),
    h('p', { className: 'dim' }, game.s.log[game.s.log.length - 1]), l.length ? h('div', { className: 'list' }, ...l) : h('p', {}, sell ? '売れるものがない。' : '売り切れだよ。まいど！'), btns(btn('店を出る', close))]);
}
function forge(f, a) {
  const l = sorted().filter(i => i.ab && (!a || (i !== a && ITEM[i.id].t === ITEM[a.id].t)));
  open([head('⚒️', 'かじや'), h('p', {}, a ? `${game.nameOf(a)} に溶かしこむものは？ 溶かしたものはなくなり、強化と能力が移る。` : '同じ種類の装備を2つ合わせて強くする。のこすほうを選んで。1回だけだよ。'),
    l.length ? h('div', { className: 'list' }, ...l.map(i => row(ITEM[i.id].e, game.nameOf(i), info(i), worn(i) ? '装備中' : '', () => { if (!a) return forge(f, i); close(); act({ t: 'forge', f, u: a.u, m: i.u }); }))) : h('p', { className: 'dim' }, 'あわせられる装備がない。'),
    btns(btn(a ? 'えらびなおす' : 'やめる', a ? () => forge(f) : close))]);
}
function cleared() { talk(run.av, '', ['大魔王は けむりになって消えた。', '山のような靴下と、プリンの空き容器と、リモコン…。', 'なくしたものが 全部みつかった！'], home); }
function deepEnd() { talk(MON.b6.e, 'あべこべハウス', ['…そうか。みんな、ちゃんと 帰る家が あるんだね。', 'ぼくは、だれも住まなくなった 部屋の ゆめ。', 'たまには あそびに来てよ。とびらは いつも 開けておくから。'], home); }
function lastEnd() { talk(MON.b8.e, 'わすれんぼうアルバム', ['…めくってくれるの？ あ、これは はじめて歩いた日。これは みんなで笑った日。', 'わすれられたんじゃ なかった。いそがしくて、ちょっと お休みしていただけ なんだね。', 'さいごのページは、まだ まっ白。「ここは これからの分」って 書いてあるよ。', 'さあ、帰って つづきを つくっておいで。'], home); }
function goalEnd() { const r = RULES[game.s.rule], more = () => { close(); music(); perkTime(); }; Snd.play('win'); open([h('h2', {}, '目標たっせい！'), h('p', {}, `${MODE[r.kind]}「${r.n}」の 目標、${r.goal}階の主を たおした！ このまま帰ると 生還ボーナスがつきます。もっと先へ進んで、点をのばすこともできます。`), btns(btn('我が家に帰る', () => { close(); act({ t: 'home' }); }, 'go'), btn('まだまだ進む', more))], more); }
function memoTalk(id, then) { const m = MEMO.find(m => m.id === id); if (!m) return then && then(); talk('かけら', `おもいで「${m.n}」`, m.p, then); }
function home() { if (game.s.last && game.s.floor >= 40) { const more = () => { close(); music(); perkTime(); }; Snd.bgm('ending'); return open([h('h2', {}, 'おもいでの つづきへ'), h('p', {}, '40階の主と いっしょに、アルバムを さいごまで めくった。このまま我が家に帰る？ それとも、まだ先へ行ってみる？ 帰れば生還ボーナスがつきます。'), btns(btn('我が家に帰る', () => { close(); act({ t: 'home' }); }, 'go'), btn('まだまだ進む', more))], more); }
  const deep = game.s.deep && game.s.floor >= 30, more = () => { close(); music(); perkTime(); }; Snd.bgm('ending'); open([h('h2', {}, deep ? 'ゆめから さめた！' : '我が家に平和がもどった！'), h('p', {}, deep ? '30階の主と 友だちになった。このまま我が家に帰る？ それとも、まだ見ぬ ゆめの先へ行ってみる？ 帰れば生還ボーナスがつきます。' : '大魔王をたおした。このまま我が家に帰る？ それとも階段の先、うらの世界へ行ってみる？ 帰れば生還ボーナスがつきます。'), btns(btn('我が家に帰る', () => { close(); act({ t: 'home' }); }, 'go'), btn('まだまだ進む', more))], more); }

// ---- おわり ----
function report(g, r, word) {
  const s = g.s, q = s.rule ? null : goalOf(String(s.date || '')), t = s.tally && { ...s.tally, goal: q && s.over[q.k] >= q.v ? 1 : 0, coin: s.over.coin || 0 }; Net.finish({ tally: t, pals: s.pals, bond: s.bond, combo: s.combos, memo: s.memos, id: r.id, mode: s.mode, date: s.date, cls: s.cls, avatar: r.av, over: s.over, relic: fell(g) ? g.relic() : null, word, met: s.met, got: s.got, magic: s.magic, friends: s.friends, medals: s.medals || 0, practice: !!r.practice });
}
const fell = g => !g.s.over.alive && g.s.over.cause.endsWith('やられた');
function ending() {
  if (!game || !game.s.over) return;
  const g = game, o = g.s.over, r = run, grave = fell(g) && !isFair(g.s.mode), rl = RULES[g.s.rule], foe = fell(g) && Object.values(MON).find(m => o.cause === m.n + 'にやられた');
  let word = WORDS[0], sent = false;
  const done = then => () => { if (!sent) { sent = true; report(g, r, word); store.del(slot(g.s.mode)); } then(); };
  const words = h('div', { className: 'words' }), draw = () => words.replaceChildren(...WORDS.map(w => btn(w, () => { word = w; draw(); }, w === word ? 'sel' : '')));
  draw();
  // お題は、冒険を始めた日のもので見る。date のない古い保存では出さない
  const gd = String(g.s.date || ''), gl = rl ? null : goalOf(gd), gday = gd === today() ? '今日' : `${+gd.slice(5, 7)}/${+gd.slice(8)}`;
  const goal = gl && h('p', { className: 'goal' }, `${gday}のお題「${gl.n}」`, h('span', {}, o[gl.k] >= gl.v ? '　達成！' : `　${o[gl.k] || 0}/${gl.v}`));
  const cheers = CHEER[cheerKind(o)], cheer = h('p', { className: 'cheer' }, cheers[Math.floor(Math.random() * cheers.length)]);
  open([h('h2', {}, o.last ? 'おもいでの奥まで 制覇！' : o.deep ? 'ゆめの奥まで 制覇！' : o.clear ? 'ダンジョン制覇！' : o.goal ? '目標たっせい！' : o.alive ? 'おかえりなさい' : '冒険はここまで'), h('p', {}, `${o.floor}階で${o.cause}`), h('div', { className: 'score' }, o.score.toLocaleString() + '点'), goal, rl ? h('p', { className: 'goal' }, `${MODE[rl.kind]}「${rl.n}」`, h('span', {}, o.goal ? `　${rl.goal}階の主を たおした！` : `　目標は ${rl.goal}階の主`)) : null, cheer, foe ? h('p', { className: 'tip' }, h('b', {}, `${foe.n}の ひみつ：`), foe.d) : null,
    h('p', { className: 'dim' }, `Lv${o.lv}・${o.kills}匹たおした・${o.gold}円・${o.turn}ターン${g.s.medals ? `・メダル${g.s.medals}枚` : ''}${r.practice ? '（練習なので記録なし）' : ''}`), partsBox(o), o.coin ? h('p', { className: 'dim' }, `持ち帰ったお金 ${o.coin.toLocaleString()}円は、村の鍛冶屋の うでを上げます。`) : null,
    grave ? [h('h3', {}, 'お墓に残すひとこと'), h('p', { className: 'dim' }, '家族が同じ階に来ると、お墓が見つかることがあります。いちばん良い装備を形見に残します。'), words] : null,
    btns(btn('ランキングを見る', done(() => { const m = g.s.mode; toTitle(); rank(m, g.s.date); }), 'go'), btn('タイトルへ', done(toTitle)))].flat(), null);
}
$('menu').onclick = () => {
  if (!game || aim) return;
  open([h('h2', {}, 'メニュー'), btns(btn('冒険にもどる', close, 'go'), h('div', { className: 'btns two' }, ...soundBtns(() => $('menu').onclick()), btn(`振動：${pref.vib === false ? 'オフ' : 'オン'}`, () => { pref.vib = pref.vib === false; store.set('dg.pref', pref); buzz(30); $('menu').onclick(); }), btn(`歩く速さ：${pref.quick ? 'はやい' : 'ふつう'}`, () => { pref.quick = !pref.quick; store.set('dg.pref', pref); $('menu').onclick(); })), btn(`矢印の場所：${pref.side === 'right' ? '右' : '左'}`, () => { pref.side = pref.side === 'right' ? 'left' : 'right'; store.set('dg.pref', pref); side(); $('menu').onclick(); }), btn('仲間のようす', pals), btn('きろくを読む', logs), btn('図鑑', () => dex()), btn('遊び方', help), game.canHome() ? btn('我が家に帰る（生還ボーナス）', () => ask('ここで我が家に帰りますか？', '帰る', () => act({ t: 'home' }))) : '', btn('中断してタイトルへ', () => { save(); toTitle(); }), btn('あきらめる', () => ask('ここで冒険を終わりにしますか？ ここまでの記録はつきます。', 'あきらめる', () => act({ t: 'quit' }))))]);
};

// ---- ランキング・図鑑・遊び方 ----
function rank(kind, date) {
  kind = kind || 'daily'; date = date || today();
  const tabs = h('div', { className: 'tabs six' }, ...['daily', 'week', 'month', 'team', 'normal', 'easy', 'ura', 'sum7'].map(k => btn(k === 'daily' ? '今日' : k === 'week' ? '今週' : k === 'month' ? '今月' : k === 'team' ? 'みんな' : k === 'sum7' ? '7日間' : k === 'ura' ? 'うら' : MODE[k], () => rank(k), k === kind ? 'sel' : '')));
  if (kind === 'sum7') {
    const l = Net.week();
    return open([h('h2', {}, '7日間の合計'), tabs, h('p', { className: 'dim' }, '「今日のダンジョン」の、さいきん7日分の点を合わせた順位です。毎日ちょっとずつが強い！'),
      l.length ? h('div', { className: 'list' }, ...l.map((r, i) => row(['🥇', '🥈', '🥉'][i] || String(i + 1), [face(r.avatar), ` ${r.name}`], `${r.days}日さんか${r.win ? `・1位が${r.win}回` : ''}`, r.score.toLocaleString()))) : h('p', {}, 'まだ記録がありません。'), btns(btn('とじる', close))]);
  }
  if (kind === 'team') {
    const f = Net.family();
    return open([h('h2', {}, 'みんなで目標'), tabs, h('p', { className: 'dim' }, '家族みんなの これまでの冒険を ぜんぶ合わせた数です。達成するほど、冒険の村が にぎやかになります。'), f && h('p', { className: 'goal' }, `達成した目標　${teamLv(f)}こ`),
      f ? h('div', { className: 'list' }, ...TEAM.map(t => { const n = f[t.k] || 0, goal = t.steps.find(s => n < s), last = t.steps[t.steps.length - 1]; return row(t.e, t.n, goal ? `あと${(goal - n).toLocaleString()}${t.u}で 目標達成！` : 'さいごの目標まで 達成！', `${n.toLocaleString()} / ${(goal || last).toLocaleString()}`); })) : h('p', {}, '家族の記録が届くと、ここに出ます。（ログインが必要です）'),
      btns(btn('とじる', close))]);
  }
  const sp = kind === 'week' || kind === 'month'; if (sp) date = startOf(kind, date); const l = Net.ranking(kind, date), rl = RULES[ruleOf(kind, date)], prev = sp && startOf(kind, new Date(Date.parse(date) - 864e5).toISOString().slice(0, 10)), nextOk = sp && date < startOf(kind, today());
  open([h('h2', {}, '家族ランキング'), tabs,
    sp ? h('p', { className: 'dim' }, `${kind === 'week' ? md(date) + 'からの週' : +date.slice(5, 7) + '月'}「${rl.n}」${CLS[rl.cls].n}。${rl.goal}階の主が目標。`) : kind === 'daily' ? h('p', { className: 'dim' }, `${date} のダンジョン`) : kind === 'ura' ? h('p', { className: 'dim' }, '16階から始まる「うらの冒険」の順位です。ダンジョンを一度制覇すると 遊べます。') : null,
    l.length ? h('div', { className: 'list' }, ...l.map((r, i) => row(['🥇', '🥈', '🥉'][i] || String(i + 1), [face(r.avatar), ` ${r.name}`], `${r.floor}階で${r.cause}・Lv${r.lv} ${CLS[r.cls] ? CLS[r.cls].n : ''}`, r.score.toLocaleString()))) : h('p', {}, 'まだ記録がありません。一番乗りのチャンス！'),
    btns(sp && (nextOk ? btn('いまの順位にもどる', () => rank(kind)) : btn(kind === 'week' ? '先週の順位' : '先月の順位', () => rank(kind, prev))), btn('とじる', close))]);
}
// ---- 冒険の記録 ----
const partsBox = o => { const l = scoreParts(o); return h('details', { className: 'parts' }, h('summary', {}, '点の内訳を見る'), h('dl', { className: 'facts' }, ...l.flatMap(([a, n]) => [h('dt', {}, a), h('dd', {}, n.toLocaleString() + '点')]), h('dt', {}, '合計'), h('dd', {}, o.score.toLocaleString() + '点'))); };
const when = at => { const d = new Date(at).toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' }); return d === today() ? '今日' : `${+d.slice(5, 7)}/${+d.slice(8)}`; };
function histPage(r, back) {
  const v = [], add = (a, b) => v.push(h('dt', {}, a), h('dd', {}, b));
  add('冒険', `${MODE[r.mode]}${r.practice ? '（練習）' : ''}・${CLS[r.cls].n}`); add('けっか', `${r.floor}階で${r.cause}`); add('レベル', r.lv);
  if (Number.isInteger(r.kills)) { add('たおした数', r.kills + '匹'); add('ターン', r.turn.toLocaleString()); } if (r.perks && r.perks.length) add('ひらめき', r.perks.map(k => PERK[k].n).join('・'));
  const p = partsBox(r); p.open = true;
  open([h('div', { className: 'big' }, face(r.avatar), h('h2', {}, `${r.score.toLocaleString()}点`)), h('dl', { className: 'facts' }, ...v), p, btns(btn('もどる', back, 'go'))], back);
}
function records(tab) {
  const best = tab !== 'log', tabs = h('div', { className: 'tabs' }, btn('最高記録', () => records(), best ? 'sel' : ''), btn('冒険の履歴', () => records('log'), best ? '' : 'sel')), back = () => records(tab), m = Net.meta;
  const line = (e, n, r) => r ? row(e, n, `${r.floor}階・Lv${r.lv}・${r.cause}`, r.score.toLocaleString(), () => histPage(r, back)) : row(e, n, 'まだ記録がありません', '');
  if (!best) { const l = Net.history(); return open([h('h2', {}, '冒険の記録'), tabs, h('p', { className: 'dim' }, 'この端末で 2026年12月30日の更新のあとに遊んだ 冒険です。新しいものから60件まで。'), l.length ? h('div', { className: 'list' }, ...l.map(r => row(r.avatar, `${r.at ? when(r.at) + '　' : ''}${MODE[r.mode]}${r.practice ? '（練習）' : ''}`, `${CLS[r.cls].n}・${r.floor}階で${r.cause}`, r.score.toLocaleString(), () => histPage(r, back)))) : h('p', {}, 'まだありません。冒険をおえると、ここに残ります。'), btns(btn('とじる', close))]); }
  const b = Net.records(), kills = Object.values(m.met).reduce((a, n) => a + Math.max(0, n - 1), 0), v = [['冒険した回数', `${m.runs}回`], ['いちばん深い階', `${m.best}階`], ['制覇した回数', `${m.clearCount}回`], ['たおした数', `${kills.toLocaleString()}匹`], ['仲間にした数', `${m.friends}匹`]];
  open([h('h2', {}, '冒険の記録'), tabs, h('dl', { className: 'facts' }, ...v.flatMap(([a, x]) => [h('dt', {}, a), h('dd', {}, x)])),
    h('h3', {}, '冒険ごとの最高記録'), h('div', { className: 'list' }, ...['normal', 'easy', 'daily', 'week', 'month', 'ura'].map(k => line({ normal: '🏏', easy: '🍙', daily: '🌟', week: '🏅', month: 'かがみのたて', ura: '👾' }[k], MODE[k], b.mode[k]))),
    h('h3', {}, '職業ごとの最高記録'), h('div', { className: 'list' }, ...Object.keys(CLS).map(c => line(CLS[c].e, CLS[c].n, b.cls[c]))), btns(btn('とじる', close))]);
}
function dex(tab) {
  const m = Net.meta, s = game ? game.s : { met: {}, got: {} }, mon = tab !== 'item', now = (k, id) => !!((m[k] || {})[id] || (s[k + 's'] || {})[id]);
  const tabs = h('div', { className: 'tabs five' }, btn('モンスター', () => dex(), !tab ? 'sel' : ''), btn('道具', () => dex('item'), tab === 'item' ? 'sel' : ''), btn('スタンプ', () => dex('stamp'), tab === 'stamp' ? 'sel' : ''), btn('コンビ', () => dex('combo'), tab === 'combo' ? 'sel' : ''), btn('おもいで', () => dex('memo'), tab === 'memo' ? 'sel' : ''));
  if (tab === 'combo') { // 見つけたコンビ。まだのものは ヒントだけ
    const ok = COMBO.filter(c => now('combo', c.id));
    return open([h('h2', {}, `仲間のコンビ　${ok.length} / ${COMBO.length}`), tabs, h('p', { className: 'dim' }, 'つぎの なかまのうち、ちがう2匹が いっしょにいると コンビになります。'),
      h('div', { className: 'list' }, ...COMBO.map(c => { const got = now('combo', c.id), r = row(got ? MON[c.m[0]].e : '❔', got ? c.n : '？？？', got ? `${c.m.map(k => MON[k].n).join('・')}` : `ヒント：${c.h}`, ''); if (got) r.querySelector('.m').append(h('small', { className: 'where' }, COMBO_K[c.k])); else r.classList.add('yet'); return r; })), btns(btn('とじる', close))]);
  }
  if (tab === 'memo') { // おもいでのかけら
    const ok = MEMO.filter(c => now('memo', c.id));
    return open([h('h2', {}, `おもいでのかけら　${ok.length} / ${MEMO.length}`), tabs, h('p', { className: 'dim' }, 'ダンジョンの2階から先で 見つかります。ひろうたびに、つぎの話が読めます。'),
      h('div', { className: 'list' }, ...MEMO.map((c, i) => { const got = now('memo', c.id), r = row(got ? 'かけら' : '❔', `${i + 1}. ${got ? c.n : '？？？'}`, got ? 'タップして もう一度読む' : `${c.lo}階から先で見つかる`, '', got ? () => memoTalk(c.id, () => dex('memo')) : undefined); if (!got) r.classList.add('yet'); return r; })), btns(btn('とじる', close))]);
  }
  if (tab === 'stamp') {
    const l = stampsOf(m);
    return open([h('h2', {}, `スタンプ帳　${l.filter(a => a.ok).length} / ${STAMP.length}`), tabs, h('p', { className: 'dim' }, '冒険をおえると、これまでの分も合わせてスタンプが押されます。'),
      h('div', { className: 'list' }, ...l.map(a => { const r = row(a.ok ? a.e : '❔', a.n, a.d, a.ok ? '達成！' : `${a.now} / ${a.v}`); if (!a.ok) r.classList.add('yet'); return r; })), btns(btn('とじる', close))]);
  }
  const ids = mon ? Object.keys(MON) : Object.keys(ITEM), src = mon ? 'met' : 'got', has = id => (m[src][id] || 0) || s[src][id];
  const kills = id => Math.max(0, (m.met[id] || 0) - 1) + Math.max(0, (s.met[id] || 0) - 1);
  const page = id => { // くわしいページ。たおした数がふえると、わかることもふえる
    const d = MON[id], n = kills(id), k = palOf(id), f = firstMet(id), v = [], add = (a, b) => v.push(h('dt', {}, a), h('dd', {}, b));
    add('たおした数', n + '匹'); add('いる場所', whereOf(id)); if (f) add('はじめて', `${f}階で会った`);
    const q = (x, l) => l[l.findIndex(a => x < a[0])][1];
    if (id !== 'dog') { add('強さ', n >= 1 ? `体力 ${q(d.hp, [[20, '少ない'], [50, 'ふつう'], [100, '多い'], [1e9, 'とても多い']])}・攻撃 ${q(d.at, [[9, '弱い'], [20, 'ふつう'], [32, '強い'], [1e9, 'とても強い']])}・守り ${q(d.df, [[3, 'やわらかい'], [9, 'ふつう'], [1e9, 'かたい']])}` : '1匹たおすと わかる'); add('はやさ', d.sp > 1 ? '1ターンに2回うごく' : d.sp < 1 ? '2ターンに1回うごく' : 'ふつう'); }
    if (!d.boss) add('仲間になると', d.ab === 'flee' ? '仲間には ならない' : id !== 'dog' && n < 3 ? `あと${3 - n}匹たおすと わかる` : k ? `特技「${k.n}」：${k.d}` : 'まっすぐ たたかってくれる');
    open([h('div', { className: 'big' }, face(d.e), h('h2', {}, d.n)), h('p', {}, d.d), h('dl', { className: 'facts' }, ...v), btns(btn('図鑑にもどる', () => dex(), 'go'), btn('とじる', close))], () => dex());
  };
  const spot = ZONE.map((z, i) => { const l = ids.filter(id => mon && (MON[id].boss ? zone(id.slice(1) * 5) === i : MON[id].lo && zone(MON[id].lo) === i)); return `${z} ${l.filter(has).length}/${l.length}`; }).join('・');
  open([h('h2', {}, `図鑑　${ids.filter(has).length} / ${ids.length}`), tabs, mon ? h('p', { className: 'dim' }, `${spot}　名前をタップすると くわしく見られます。`) : null,
    h('div', { className: 'list' }, ...ids.map(id => { const d = mon ? MON[id] : ITEM[id]; if (!has(id)) return row('❔', '？？？', ''); const r = row(d.e, d.n, d.d || [`${TYPE[d.t]}・強さ ${d.v}`, ...(d.ab || []).map(a => ABN[a])].join('・'), mon && kills(id) ? kills(id) + '匹' : '', mon ? () => page(id) : undefined); if (mon) r.querySelector('.m').append(h('small', { className: 'where' }, `出る階：${whereOf(id)}`)); return r; })), btns(btn('とじる', close))]);
}
function help() {
  const p = t => h('p', {}, t), t = x => h('h3', {}, x);
  open([h('h2', {}, '遊び方'), p('自分が1回動くと、敵も1回動きます。止まっている間は誰も動かないので、ゆっくり考えて大丈夫。'),
    t('うごく・たたかう'), p('矢印ボタンか、地図をタップ。地図の上で指をすべらせても歩けます。矢印の場所はメニューで左右を選べます。敵のいる方向へ進むと攻撃します。遠くをタップするとそこまで歩きます。「たんけん」は自動で見てまわり、敵を見つけると止まります。'),
    t('困ったら'), p('囲まれたら通路に下がって1匹ずつ。まんなかの●は足ぶみで、体力が少しずつ回復します。あやしい草や杖は、ピンチの前に試しておくと安心です。'),
    t('じゅもん'), p('レベルが上がると覚えます。覚えるじゅもんは職業ごとにちがいます。MPは歩いていると少しずつ戻ります。'),
    t('宝箱と旅人'), p('宝箱は、体当たりであけます。頭に「！」が出ている旅人は、たのみごとを聞くとお礼をくれます。ダンジョンで見つけた「我が家のメダル」は、ためると冒険に持っていけるおくりものが増えます。'),
    t('ふしぎな部屋'), p('2階から先では、うらない師・ねがいの井戸・ためしの鐘・おじぞうさまに出会うことがあります。体当たりで話しかけて、どうするか選びましょう。'),
    t('水・ようがん・しげみ'), p('水の中では炎が弱く、かみなりが強くなります。ようがんは ふむと熱いので、よけて歩きましょう。しげみに入ると、遠くの敵にねらわれません。気になる場所や敵は、長押しすると説明が出ます。'),
    t('まぜまぜなべ'), p('草・巻物・食べものを2つまぜて、べつの物に変えられます。やくそうを2つで 大やくそう。ほかの組み合わせも ためしてみましょう。'),
    t('こおりの床'), p('矢印で のると、まっすぐ すべります。「たんけん」や、行きたい場所のタップで歩くと すべりません。炎で とかすこともできます。'),
    t('今週・今月のとくべつ'), p('週と月で 条件がかわるダンジョンです。家族みんな同じ地形・同じ職業で、何度でも挑戦できます。いちばん良い記録が 順位にのります。'),
    t('おもいでのかけら'), p('写真の形をした おとしもの。ひろうと、この家の思い出が 1話ずつ読めます。集めた話は 図鑑で読みかえせます。'),
    t('村の鍛冶屋・占い・つり'), p('冒険で持ち帰ったお金の合計がふえると、鍛冶屋が 出発のときの装備を強くしてくれます。占いの館では1日1回、つぎの冒険の運を占えます。池では つりが楽しめます。'),
    t('なかま'), p('弱らせた敵に、なかまクッキーを投げると仲間になることがあります。仲間は、敵だったときの特技で助けてくれます。メニューの「仲間のようす」で見られ、見つけた「かざり」をもたせられます。1つの階で1回 なでられ、なつきがハート3つになると、村の牧場から いっしょに出発できます。相性のいい2匹は「コンビ」になって、いいことが起きます。'),
    t('ボス'), p('5階ごとにボスがいます。床が赤くなったら大わざの合図。赤くない床へ逃げましょう。たおすと「ひらめき」を3つの中から1つえらべます。'),
    t('うらの冒険'), p('15階の大魔王をたおすと、16階から始まる「うらの冒険」で遊べます。21階から先は「ゆめの我が家」。31階から先は「おもいでの我が家」。5階ごとに 新しい主が まっています。'),
    t('たおれたら'), p('レベルも道具もなくなり、最初からです。図鑑と新しい職業は残ります。とちゅうでやめても、続きから遊べます。'), btns(btn('とじる', close, 'go'))]);
}
// ---- 冒険の村 ----
let village = null;
const TIPS = ['ほこり大王は 力をためると床が赤くなるの。赤くない床へ 逃げるのよ。', 'あやしい草は、元気なうちに飲んで たしかめておくと安心よ。', '囲まれたら 通路に下がりなさい。1匹ずつなら こわくないわ。', '店の人は、いらない装備も 買いとってくれるわよ。', '弱らせてから なかまクッキーを投げると、仲間になりやすいの。', 'かじやでは、のこしたい装備を さきに選ぶのよ。', 'おなかがすいたら 早めにおにぎりを食べなさいね。', 'じゅもんのMPは、歩いていると 少しずつ戻るのよ。', 'おじぞうさまに 食べものをおそなえすると、ピンチのとき まもってくれるわ。', 'ためしの鐘は、元気なときだけ 鳴らしなさいね。ほうびは いいものよ。', 'やくそうを2つ まぜまぜなべに入れると、大やくそうに なるのよ。', 'しげみに かくれると、遠くから ねらわれないの。', '水の中の敵には、かみなりが よく効くわ。', 'めざましガンガンが カチカチ言いだしたら、鳴る前に たおしなさいね。', '宿屋の ごちそうは、スタンプが増えると 種類も増えるのよ。', '仲間は 階ごとに なでてあげなさいね。なつくと、村から いっしょに出かけられるの。', '主をたおすと ひらめくことがあるの。いまの自分に 足りないものを えらぶのよ。', 'スリッパに けとばされたくなければ、かべを背にするの。', 'こおりの床で すべりたくないときは、行きたい場所を タップするのよ。', 'じしゃくまんに 矢は効かないわ。じゅもんか、直接たたくの。', '相性のいい仲間が2匹そろうと、コンビに なるそうよ。', '冒険で ひろったお金は むだにならないの。鍛冶屋さんの うでが上がるのよ。', '池で その日はじめて さかなをつると、やいて 持たせてくれるわ。'];
// 村に住んでいる人。立つ場所は決まっている
const LIVE = [{ e: '👨', n: 'つりびと', x: 8, y: 11, live: 'fish' }, { e: '👧', n: 'むらの子', x: 1, y: 4, live: 'kid' }, { e: '🧙', n: 'たびの本屋', x: 10, y: 8, live: 'sage' }];
function lines(k) { // いまの記録と季節で、話すことが変わる
  const m = Net.meta, md = today().slice(5), pick = a => a[Math.floor(Math.random() * a.length)];
  const sn = seasonOf(today()); if (md === '12-31') return ['今日は おおみそか。', 'ほこり大王を たおせば、これが ほんとうの大そうじだね。'];
  if (sn && (sn.id === 'newyear' || Math.random() < .35)) return pick(sn.say);
  if (k === 'fish') return pick([['つれないなあ…。', '水の中にいる敵には、かみなりが よく効くんだ。つりには使わないけどね。'], ['この池には、なくした長ぐつが すんでいるらしい。'], [`きみは 最高${m.best || 0}階まで行ったのか。`, m.best >= 10 ? 'もう りっぱな冒険者だね。' : '5階ごとに 主がいる。元気なうちに いどむんだよ。']]);
  if (k === 'kid') { const n = Object.keys(m.pals || {}).length; return pick([[n ? `牧場に ${n}種類も お友だちがいるんだね！ いいなあ。` : '仲間を見つけたら、なかま牧場に あそびに来るんだよ。'], ['大きくなったら、床下の勇者になるんだ！'], [m.medals ? `メダル ${m.medals}枚！ ぴかぴかだ！` : 'メダルって 見たことある？ ダンジョンに落ちてるんだって。']]); }
  const all = DungeonData.RECIPE, r = all[Math.floor(Math.random() * all.length)];
  return ['まぜまぜなべの本を 売り歩いているのさ。1つだけ 立ち読みさせてあげよう。', `「${ITEM[r[0]].n}」と「${ITEM[r[1]].n}」で…「${ITEM[r[2]].n}」！`];
}
// 家族ランキングにいる人が、村にも立っている
function folk() {
  const sn = seasonOf(today()), seen = new Set([Net.me && Net.me.uid]), fam = [...Net.ranking('normal'), ...Net.ranking('easy'), ...Net.ranking('daily', today())].filter(r => r.uid && !seen.has(r.uid) && seen.add(r.uid)).slice(0, 4);
  return [{ e: '👵', n: '物知りばあさん', tip: 1 }, { e: '🐶', n: 'ポチ', dog: 1 }, ...LIVE, ...(sn ? [{ e: sn.who[0], n: sn.who[1], x: 7, y: 6, season: sn }] : []), ...fam.map(r => ({ e: r.avatar, n: r.name, r }))];
}
function enterVillage() {
  Snd.unlock(); Snd.bgm('village'); if (!village) village = new DungeonVillage($('vcv'), { place, talk: chat });
  $('title').hidden = true; $('village').hidden = false; window.scrollTo(0, 0);
  const sn = seasonOf(today()); $('season').textContent = sn ? `いまの村：${sn.n}` : ''; village.start(pref.av, folk(), teamLv(Net.family()), sn ? sn.id : '');
}
function leaveVillage() { if (village) village.stop(); $('village').hidden = true; }
function chat(p) {
  if (p.live) return talk(p.e, p.n, lines(p.live));
  if (p.season) { // 季節の人。1日1回、つぎの冒険に持っていく おみやげをくれる
    const s = p.season, it = ITEM[s.gift], say = s.say[Math.floor(Math.random() * s.say.length)]; if (pref.treatDay === today()) return talk(p.e, p.n, [...say, treatNow() ? `「${ITEM[treatNow()].n}」は、つぎの冒険の もちものに 入れておいたよ。` : 'また あした おいで。']);
    pref.treatDay = today(); pref.treat = s.gift; store.set('dg.pref', pref); Snd.play('chest'); return talk(p.e, p.n, [...say, `これ、「${it.n}」。つぎの冒険に 持っておいき。（今日のダンジョンには持ちこめません）`]);
  }
  if (p.dog) return talk(p.e, p.n, [['ワン！', 'クゥーン…。（いっしょに行きたそうだ）', 'ワンワン！（床下の方を見てほえている）'][Math.floor(Math.random() * 3)]]);
  if (p.tip) return talk(p.e, p.n, [TIPS[Math.floor(Math.random() * TIPS.length)]]);
  const r = p.r; talk(p.e, p.n, [r.clear ? `大魔王を たおしたよ！ ${r.score.toLocaleString()}点だった。` : r.alive ? `${r.floor}階から 生きて帰ってきたよ。${r.score.toLocaleString()}点！` : `${r.floor}階で ${r.cause}…。きみなら もっと先へ行ける！`]);
}
function place(k) {
  if (k === 'medal') return medals(); if (k === 'book') return dex(); if (k === 'board') return rank(); if (k === 'inn') return inn(); if (k === 'ranch') return ranch(); if (k === 'smith') return smith(); if (k === 'luck') return fortune(); if (k === 'pond') return pond();
  if (k === 'spring') return talk(pref.av, '', ['すんだ水が わいている。', 'きっと いい冒険になる気がした。']);
  const go = palNow(), saved = SLOTS.map(s => [s, readSave(s)]).filter(s => s[1]);
  talk(pref.av, '我が家', [`床下の扉が 光っている…。${go ? `${MON[go].n}が となりで 待っている。` : ''}どうする？`], null, [...saved.map(([s, v]) => btn(`つづきから（${MODE[v.s.mode]} ${v.s.floor}階）`, () => { close(); resume(s); }, 'go')),
    ...['normal', 'easy', 'daily', 'week', 'month', ...(uraOpen() ? ['ura'] : [])].map(m => btn({ normal: 'ふつうの冒険', easy: 'やさしい冒険' }[m] || MODE[m], () => { close(); if (m === 'week' || m === 'month') ruleBox(m); else begin(m); })), btn('まだ行かない', close)]);
}
$('bVillage').onclick = enterVillage;
$('vBack').onclick = () => { leaveVillage(); $('title').hidden = false; title(); Snd.bgm('title'); };
$('vcv').addEventListener('pointerdown', e => { e.preventDefault(); if ($('over').hidden) village.tap(e.clientX, e.clientY); });
for (const b of $('vpad').children) b.onclick = () => village.move(b.dataset.d);
document.addEventListener('keydown', e => { const k = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key]; if (k && !$('village').hidden && $('over').hidden) { e.preventDefault(); village.move(k); } });
function inn() { // 宿屋: スタンプの数で えらべるごちそうが増える
  const n = stampN(), now = mealOf();
  open([head('🍱', '宿屋「ひだまり」'), h('p', {}, 'おかみさん「スタンプが増えるたびに、とくべつな ごちそうを作ってあげるよ。1つえらんでね」'), h('p', { className: 'dim' }, `スタンプ ${n}こ。えらんだものは、冒険に出るたびに食べられます。（今日のダンジョンでは食べられません）`),
    h('div', { className: 'list' }, ...Object.keys(MEAL).map(k => { const d = MEAL[k], ok = n >= d.need, r = row(ok ? d.e : '？', ok ? d.n : `スタンプ${d.need}こで 食べられる`, ok ? d.d : `あと${d.need - n}こ`, now === k ? '食べる' : '', () => { pref.meal = now === k ? '' : k; store.set('dg.pref', pref); inn(); }); r.disabled = !ok; return r; })), btns(btn('とじる', close))]);
}
function ranch() { // なかま牧場: 仲間にしたことのある種類と、いちばん高いレベル
  const o = Net.meta.pals || {}, all = Object.keys(MON).filter(id => !MON[id].boss && MON[id].ab !== 'flee'), l = all.filter(id => o[id]);
  open([head('🐶', `なかま牧場　${l.length} / ${all.length}`), h('p', {}, '冒険で仲間になった モンスターたちが あそんでいる。'), l.length ? h('div', { className: 'list' }, ...l.map(id => row(MON[id].e, MON[id].n, o[id] >= 5 ? 'いちばんの 相棒！' : palOf(id) ? `特技「${palOf(id).n}」` : 'まっすぐ たたかう', [`最高 Lv${o[id]}`, hearts(heartsOf(id)), palNow() === id ? h('small', {}, 'いっしょに行く') : ''], () => ranchPal(id)))) : h('p', { className: 'dim' }, 'まだ だれもいない。弱らせた敵に なかまクッキーを投げてみよう。冒険をおえると、ここに あそびに来る。'),
    h('p', { className: 'dim' }, 'これからの冒険で仲間にした種類から 記録されます。'), btns(btn('とじる', close))]);
}
function ranchPal(id) { // 牧場の1匹。なつきがハート3つになると、いっしょに出発できる
  const d = MON[id], n = heartsOf(id), pt = (Net.meta.bond || {})[id] || 0, k = palOf(id), now = palNow() === id, b = n >= 3 ? btn(now ? '牧場で まっていてもらう' : 'いっしょに 冒険へ行く', () => { pref.pal = now ? '' : id; store.set('dg.pref', pref); Snd.play(now ? 'item' : 'friend'); ranchPal(id); }, 'go') : null;
  open([h('div', { className: 'big' }, face(d.e), h('h2', {}, d.n)), h('p', {}, palWord(n)), h('dl', { className: 'facts' }, h('dt', {}, 'なつき'), h('dd', {}, hearts(n), n < 5 ? `　つぎのハートまで あと${HEART[n] - pt}` : '　いちばんの なかよし'), h('dt', {}, '特技'), h('dd', {}, k ? `「${k.n}」：${k.d}` : 'まっすぐ たたかう')),
    h('p', { className: 'dim' }, n >= 3 ? '出発のときは、どの仲間も レベル1から いっしょに強くなります。（今日のダンジョンには行けません）' : 'いっしょに階を進む・なでる・強くなる で なつきます。ハート3つで、ここから いっしょに出発できます。'), btns(b, btn('牧場にもどる', ranch))], ranch);
}
function smith() { // 鍛冶屋: 持ち帰ったお金の合計で うでが上がる(お金は減らない)
  const coin = (Net.meta.tally || {}).coin || 0, s = smithOf(coin), marks = Object.keys(ENGRAVE);
  open([head('⚒️', `鍛冶屋「トンカン」　うで ${s.lv}`), h('p', {}, s.lv ? `親方「出発のとき、武器を +${s.w}${s.s ? `、たてを +${s.s}` : ''} きたえておくよ」` : '親方「冒険で お金を持ち帰ってきてくれ。いい鉄が買えれば、出発の装備を きたえてやれるぞ」'),
    h('p', { className: 'goal' }, `これまでに持ち帰ったお金　${coin.toLocaleString()}円${s.next ? `（つぎは ${s.next.toLocaleString()}円）` : '（さいこうの うで！）'}`), h('p', { className: 'dim' }, 'お金は減りません。2026年12月30日の更新のあとの冒険から数えます。今日・今週・今月のダンジョンでは きたえられません。'),
    h('h3', {}, 'きざむ しるし（1つえらべる）'), h('div', { className: 'list' }, ...marks.map(k => { const [w, need] = ENGRAVE[k], ok = s.lv >= need, r = row(ok ? { weapon: '🔨', shield: '🛡️' }[w] : '？', ok ? `${TYPE[w]}に「${ABN[k]}」` : `うで ${need} で えらべる`, ok ? '出発のときの装備に つく' : '', ok && pref.mark === k ? 'きざむ' : '', () => { pref.mark = pref.mark === k ? '' : k; store.set('dg.pref', pref); Snd.play('smith'); smith(); }); r.disabled = !ok; return r; })), btns(btn('とじる', close))]);
}
function fortune() { // 占いの館: 1日1回、ふせた3枚から1枚
  const l = pref.luck, done = l && l.day === today() && Object.hasOwn(LUCK, l.id || '');
  if (done) { const c = LUCK[l.id]; return open([head('カード', '占いの館'), h('div', { className: 'big' }, face(c.e), h('h2', {}, c.n)), h('p', {}, `今日のカード。つぎの冒険で「${c.d}」。${l.used ? '（もう使ったよ）' : ''}`), h('p', { className: 'dim' }, 'カードは1日1回。つぎの冒険に1回だけ効きます。（今日・今週・今月のダンジョンでは使いません）'), btns(btn('とじる', close, 'go'))]); }
  const ids = Object.keys(LUCK).map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(a => a[1]);
  open([head('カード', '占いの館'), h('p', {}, '「1日1回、あなたの運を 見てあげる。気になるカードを 1枚えらんで」'), h('div', { className: 'cards' }, ...ids.map((k, i) => { const b = h('button', { onclick: () => { pref.luck = { day: today(), id: k, used: 0 }; store.set('dg.pref', pref); Snd.play('card'); fortune(); } }, face('カード')); b.setAttribute('aria-label', `${i + 1}枚目のカード`); return b; })), btns(btn('また あとで', close))]);
}
// ---- つりぼり ---- 記録は この端末の中だけ(dg.fish)
function fishLog(save) { const o = store.get('dg.fish', {}), all = o && typeof o === 'object' && !Array.isArray(o) ? o : {}, v = all[whoami()], me = v && typeof v === 'object' && !Array.isArray(v) ? v : {}; if (save) { all[whoami()] = save(me) || me; store.set('dg.fish', all); return all[whoami()]; } return me; }
const fishOf = (o, k) => { const v = o[k]; return v && Number.isFinite(v.n) && v.n > 0 ? { n: Math.floor(v.n), max: Number.isFinite(v.max) ? v.max : 0 } : null; };
let castN = 0;
function pond() {
  castN++; const o = fishLog(), l = Object.keys(FISH), got = l.filter(k => fishOf(o, k));
  open([head('やきざかな', 'つりぼり'), h('p', {}, 'うきが しずんだら、すばやく「ひく！」。その日 はじめてつれた さかなは、つぎの冒険の おべんとうになるよ。'), h('p', { className: 'goal' }, `つれた しゅるい　${got.length} / ${l.length}`), btns(btn('さおを なげる', cast, 'go')),
    h('div', { className: 'list' }, ...l.map(k => { const v = fishOf(o, k), r = row(v ? '魚' + k : '❔', v ? FISH[k].n : '？？？', v ? (FISH[k].boot ? 'さかなでは ない' : `いちばん大きいのは ${v.max}cm`) : '', v ? `${v.n}回` : ''); if (!v) r.classList.add('yet'); return r; })), h('p', { className: 'dim' }, 'つりの記録は、この端末の中だけに残ります。'), btns(btn('とじる', close))]);
}
function cast() {
  const me = ++castN, sea = h('div', { className: 'sea', role: 'status' }, h('i', { className: 'uki' }), h('span', {}, 'しずかに まつ…')), pull = btn('ひく！', () => end(sea.classList.contains('bite')), 'go'), live = () => me === castN && sea.isConnected && !$('over').hidden, say = t => { sea.querySelector('span').textContent = t; };
  let over = false; const end = hit => { if (over) return; over = true; sea.classList.remove('bite'); if (!hit) { say('にげられた…'); Snd.play('splash'); return again('もう一度'); } landed(); };
  const again = t => pull.replaceWith(btn(t, cast, 'go')), wait = (f, ms) => setTimeout(() => { if (live() && !over) f(); }, ms);
  function landed() {
    const l = Object.keys(FISH); let r = Math.random() * l.reduce((a, k) => a + FISH[k].w, 0), id = l.find(k => (r -= FISH[k].w) < 0) || l[0]; const f = FISH[id], cm = f.cm[0] + Math.floor(Math.random() * (f.cm[1] - f.cm[0] + 1)), old = fishOf(fishLog(), id);
    fishLog(o => { o[id] = { n: (old ? old.n : 0) + 1, max: Math.max(old ? old.max : 0, cm) }; });
    const gift = !f.boot && pref.fishDay !== today(); if (gift) { pref.fishDay = today(); pref.lunch = 1; store.set('dg.pref', pref); }
    Snd.play(f.boot ? 'trap' : 'chest'); buzz([20, 40, 30]);
    sea.classList.add('got'); sea.replaceChildren(face('魚' + id), h('span', {}, f.boot ? `${f.n}が つれた！ …さかなじゃない。` : `${f.n}　${cm}cm！${!old ? ' はじめて つれた！' : cm > old.max ? ' いちばん大きい！' : ''}`)); if (gift) sea.append(h('small', {}, 'やきざかなを1つ、つぎの冒険に 持っていける。')); again('もう一度 なげる');
  }
  const bite = () => { sea.classList.add('bite'); say('いまだ！'); Snd.play('bite'); buzz(40); wait(() => end(false), 900); }; // 0.9秒のうちに ひく
  const n = Math.floor(Math.random() * 3); let t = 900; for (let i = 0; i < n; i++) { t += 500 + Math.random() * 900; wait(() => { sea.classList.add('nibble'); say('ちょん…（まだ まだ）'); }, t); wait(() => { sea.classList.remove('nibble'); say('しずかに まつ…'); }, t + 320); t += 320; } wait(bite, t + 600 + Math.random() * 1600);
  Snd.play('well'); open([head('やきざかな', 'つりぼり'), sea, btns(pull, btn('つり手帳にもどる', pond))]);
}
function medals() {
  const n = Net.meta.medals || 0, ok = gifts();
  open([head('🏅', `メダルの小屋　${n}枚`), h('p', { className: 'dim' }, 'メダルは減りません。集めた枚数で、冒険に1つ持っていけるものが増えます。（今日のダンジョンには持ちこめません）'),
    h('div', { className: 'list' }, ...GIFT.map(([need, id]) => { const got = ok.includes(id), r = row(got ? ITEM[id].e : '？', got ? ITEM[id].n : `メダル${need}枚で もらえる`, got ? ITEM[id].d : `あと${need - n}枚`, got && pref.gift === id ? '持っていく' : '', () => { pref.gift = pref.gift === id ? '' : id; store.set('dg.pref', pref); medals(); }); r.disabled = !got; return r; })), btns(btn('とじる', close))]);
}
$('bMedal').onclick = medals; $('bRank').onclick = () => rank(); $('bRecord').onclick = () => records(); $('bDex').onclick = () => dex(); $('bHelp').onclick = help;

window.addEventListener('resize', () => { if (game) { view.resize(); view.refresh(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { stopAuto(); release(); save(); } else if (!game) title(); });
document.addEventListener('pointerdown', () => { Snd.unlock(); if (!game && Snd.on) Snd.bgm('title'); }, { once: true });
if (window.DungeonScene) DungeonScene.banner($('scene'));
Net.init(title);
// 結果の画面を閉じずに終わった冒険があれば、記録だけつける
for (const k of SLOTS) settleFallen(k);
title();
if (/[?&]debug\b/.test(location.search)) window.__dg = { get game() { return game; }, act, view };
})();
