// 我が家ダンジョン: 画面と操作
(function () {
'use strict';
const { MON, ITEM, ABN, CLS, SPELL, QUEST, EVENT, LAND, landAt, brewOf, MEAL, teamLv, palOf, GIFT, CHEER, cheerKind, whereOf, STAMP, stampsOf, TEAM, PERK, heartOf, HEART, PALSAY, scoreParts, seasonOf, QUIZ, COMBO, COMBO_K, combosOf, RULES, isFair, startOf, ruleOf, MEMO, SMITH, smithOf, ENGRAVE, LUCK, FISH, CROP, cropAge, JOB, jobLv, JOBGET, SEAITEM, seaKeys, SEASON, POST, PAY, postOf, FURN, ROOMW, ROOMF, CARD, DOJO, bossAt, EGG, SUGOD, SUGON, SHOT, SHOTN, CAPN, JANKEN, SHIRI, SHIRIN, tilePress, tileSolve, MOJI, MOJIN, goalOf = () => null } = DungeonData, { Game, D, puzzle, canDrill, drill, softBoss, solved, mini, miniDay, miniDoors, miniScore, MDOOR } = Dungeon;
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
let redo = null; // 記録が届いた時に かきなおす窓(タイトルの 選ぶ窓だけ)
let oruNow = null, oruQuiet = false, oruOwner = null; // オルゴールで 鳴らしている物・聞く/作る画面(ゲームの曲を 止めている)・画面を ひらいた人
let typing = 0; const calm = matchMedia('(prefers-reduced-motion:reduce)');
const inert = v => { for (const id of ['title', 'play', 'village']) $(id).inert = v; }; // 窓が出ている間、後ろのボタンをキーボードで押せないようにする
// 会話を連打したとき、次に出たボタンまで押してしまわないように少しだけ待つ
let lock = 0; const guard = () => { lock = performance.now() + 400; };
document.addEventListener('click', e => { if (performance.now() < lock) { e.stopPropagation(); e.preventDefault(); } }, true);
function open(content, onClose) { oruLeave(); redo = null; inert(true);  stopAuto(); clearInterval(typing); $('box').className = ''; $('box').replaceChildren(...[content].flat().filter(Boolean)); $('box').scrollTop = 0; $('over').hidden = false; closeFn = onClose === undefined ? close : onClose; }
function close() { oruLeave(); redo = null; inert(false); clearInterval(typing); $('over').hidden = true; closeFn = null; }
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
const unlocked = c => { const m = Net.meta; return c === 'hero' || (c === 'ninja' && m.best >= 5) || (c === 'mage' && m.magic >= 20) || (c === 'tamer' && m.friends >= 3) || (c === 'cook' && Object.keys(m.got || {}).length >= 20) || (c === 'bard' && m.runs >= 10) || (c === 'paint' && Object.keys(m.met || {}).length >= 25) || (c === 'trick' && ((m.tally || {}).event || 0) >= 10); };
const buzz = p => { if (pref.vib !== false && navigator.vibrate) navigator.vibrate(p); }, pace = n => pref.quick ? Math.round(n * .55) : n; // 振動・歩く速さ(メニューで変えられる)
function progress(c) { const m = Net.meta; return c === 'ninja' ? `（最高${m.best || 0}階）` : c === 'mage' ? `（いま${m.magic || 0}回）` : c === 'cook' ? `（いま${Object.keys(m.got || {}).length}種類）` : c === 'bard' ? `（いま${m.runs || 0}回）` : c === 'paint' ? `（いま${Object.keys(m.met || {}).length}種類）` : c === 'trick' ? `（いま${(m.tally || {}).event || 0}回）` : `（いま${m.friends || 0}匹）`; }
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
const jobPt = c => (Net.meta.job || {})[c] || 0;
function nextTip() { // つぎに何をするとよいか。いまの記録から1つだけ
  const m = Net.meta; if (!m.runs) return ['はじめての人へ', 'まずは「はじめての練習」。そのあとは「やさしい冒険」が おすすめです。'];
  if (m.best < 5) return ['つぎの目標', '5階の「ほこり大王」に会いにいこう。むずかしければ「やさしい冒険」で だいじょうぶ。'];
  const near = [['ninja', m.best / 5], ['mage', m.magic / 20], ['tamer', m.friends / 3], ['cook', Object.keys(m.got || {}).length / 20], ['bard', m.runs / 10], ['paint', Object.keys(m.met || {}).length / 25], ['trick', ((m.tally || {}).event || 0) / 10]].filter(a => !unlocked(a[0])).sort((a, b) => b[1] - a[1])[0];
  if (near) return ['つぎの目標', `${CLS[near[0]].un}と、「${CLS[near[0]].n}」で遊べます${progress(near[0])}`];
  if (!m.cleared) return ['つぎの目標', '15階の大魔王をたおそう。5階ごとの主をたおすと「ひらめき」で強くなれます。'];
  const a = stampsOf(m).filter(a => !a.ok).sort((a, b) => b.now / b.v - a.now / a.v)[0]; return a ? ['もうすぐスタンプ', `「${a.n}」：${a.d}（${a.now} / ${a.v}）`] : null;
}
function title() {
  if (!$('village').hidden) return village.meet(folk()); // 村にいる間に届いた家族の記録
  if (!$('play').hidden) return;
  const mt = Net.meta; $('stat').replaceChildren(h('b', {}, styled()), h('span', {}, `最高 ${mt.best || 0}階`), h('span', {}, `メダル ${mt.medals || 0}`));
  const gl = goalOf(today()), ge = $('goal'); if (ge) { ge.hidden = !gl; ge.textContent = gl ? `今日のお題：${gl.n}` : ''; }
  if (!unlocked(pref.cls)) pref.cls = 'hero';
  $('bLesson').hidden = mt.runs > 0; const tip = nextTip(); $('next').hidden = !tip; if (tip) $('next').replaceChildren(h('b', {}, tip[0] + '：'), tip[1]);
  $('sound').textContent = Snd.on ? '🔊' : '🔇';
  $('bAvatar').replaceChildren(face(pref.av), h('small', {}, 'かえる')); $('bAvatar').ariaLabel = 'だれで行くか かえる';
  const lv = jobLv(jobPt(pref.cls)); $('bClass').replaceChildren(h('span', {}, face(CLS[pref.cls].e), ` ${CLS[pref.cls].n}`, lv ? h('i', {}, `うでまえ ${lv}`) : ''), h('small', {}, '職業を かえる'));
  $('resume').replaceChildren(...SLOTS.map(k => { const v = readSave(k); return v && h('button', { className: 'go', onclick: () => resume(k) }, `つづきから　${v.s.floor}階 Lv${v.s.p.lv}`, h('small', {}, `${MODE[v.s.mode]}${v.practice ? '（練習）' : ''}・${CLS[v.s.cls].n}`)); }).filter(Boolean));
  const t = today(), done = Net.dailyDone(t), has = !!$('resume').children.length;
  $('modes').replaceChildren(
    h('button', { className: has ? '' : 'go', onclick: () => begin('normal') }, 'ふつうの冒険', h('small', {}, '15階の大魔王をたおそう')),
    h('button', { onclick: () => begin('easy') }, 'やさしい冒険', h('small', {}, '敵が弱め')),
    h('button', { onclick: () => begin('daily') }, '今日のダンジョン', h('small', {}, done ? '記録ずみ・練習できます' : '記録は1日1回')),
    h('button', { className: 'sp wide', onclick: specials }, 'とくべつな冒険', h('small', {}, `今週：${ruleNow('week').n}　今月：${ruleNow('month').n}${uraOpen() ? '　うらの冒険' : ''}`)));
  if (redo) { const f = redo, y = $('box').scrollTop; f(); $('box').scrollTop = y; } // ひらいている 選ぶ窓も、新しい記録に合わせる
  const st = Net.status, n = $('net');
  if (st === 'signedout') n.replaceChildren(h('a', { href: '../../' }, '我が家'), 'でログインすると、家族ランキングに参加できます');
  else n.textContent = st === 'online' ? `${Net.me ? Net.me.name : ''}さんの記録を家族と共有中` : st === 'denied' ? 'このアカウントは家族に登録されていないため、記録は端末の中だけに残ります' : st === 'offline' ? '通信できないため、記録はあとで送ります' : '接続しています…';
}
// タイトルにいつも出すのは「冒険に出る」ための物だけ。ほかは、選ぶ窓(だれで・職業・とくべつ・記録)に入れる
function avatars() {
  open([h('h2', {}, 'だれで行く？'), h('div', { className: 'chips' }, ...AV.map(a => h('button', { className: a === pref.av ? 'sel' : '', onclick: () => { pref.av = a; store.set('dg.pref', pref); close(); title(); } }, face(a)))), btns(btn('とじる', close))]);
}
function classes() {
  open([h('h2', {}, '職業'), h('div', { className: 'jobs' }, ...Object.keys(CLS).map(c => { const ok = unlocked(c), d = CLS[c]; return h('button', { className: c === pref.cls ? 'sel' : '', disabled: !ok, onclick: () => { pref.cls = c; store.set('dg.pref', pref); close(); title(); } }, face(ok ? d.e : '🔒'), ` ${d.n}`, h('small', {}, ok ? d.d : `${d.un}と使える${progress(c)}`), ok && jobLv(jobPt(c)) ? h('small', { className: 'job' }, `うでまえ ${jobLv(jobPt(c))}`) : ''); })), btns(btn('とじる', close))]); redo = classes;
}
function specials() {
  open([h('h2', {}, 'とくべつな冒険'), h('div', { className: 'btns modes' }, ...['week', 'month'].map(k => { const r = ruleNow(k); return h('button', { className: 'sp', onclick: () => ruleBox(k) }, `${MODE[k]}：${r.n}`, h('small', {}, `${CLS[r.cls].n}で挑戦。${r.d}`)); }),
    h('button', { onclick: miniBox }, 'ちょこっと冒険', h('small', {}, '3つの階だけ。5分くらい。冒険の記録には のこりません')),
    uraOpen() ? h('button', { onclick: () => { close(); begin('ura'); } }, 'うらの冒険', h('small', {}, '強い装備とレベル25で、16階から出発。30階、40階、そして50階の主をめざそう')) : h('p', { className: 'dim' }, '15階の大魔王をたおすと、ここに「うらの冒険」が ふえます。')), btns(btn('とじる', close))]); redo = specials;
}
function book() {
  open([h('h2', {}, '記録・図鑑'), h('div', { className: 'list' }, row('🏆', 'ランキング', '家族の順位を見る', '', () => rank()), row('📜', '冒険の記録', '最高記録・これまでの冒険・うでまえ', '', () => records()), row('🌟', '図鑑', 'モンスター・道具・スタンプ・おもいで', '', () => dex()), row('🏅', 'メダルの小屋', `いま ${Net.meta.medals || 0}枚。冒険に持っていく物をえらぶ`, '', medals)), btns(btn('とじる', close))]); redo = book;
}
// 設定は全部ここ(タイトルの右上と、冒険中のメニューの「設定」で使う)。back=とじた時に もどる所
function settings(back) {
  const again = () => settings(back), end = back || close, tgl = (text, f) => btn(text, () => { f(); store.set('dg.pref', pref); again(); }); title();
  open([h('h2', {}, '設定'), h('h3', {}, '音'), h('div', { className: 'btns two sets' }, ...soundBtns(again)), h('h3', {}, '画面と操作'),
    h('div', { className: 'btns two sets' }, tgl(`文字：${pref.big ? '大きい' : 'ふつう'}`, () => { pref.big = !pref.big; bigText(); }), tgl(`矢印の場所：${pref.side === 'right' ? '右' : '左'}`, () => { pref.side = pref.side === 'right' ? 'left' : 'right'; side(); }),
      tgl(`振動：${pref.vib === false ? 'オフ' : 'オン'}`, () => { pref.vib = pref.vib === false; buzz(30); }), tgl(`歩く速さ：${pref.quick ? 'はやい' : 'ふつう'}`, () => { pref.quick = !pref.quick; })), btns(btn(back ? 'メニューにもどる' : 'とじる', end, 'go'))], end);
}
// BGMと効果音は別々に切りかえる
const soundBtns = again => [btn(`BGM：${Snd.bgmOn ? 'オン' : 'オフ'}`, () => { Snd.bgmOn = !Snd.bgmOn; if (game) music(); else Snd.bgm('title'); again(); }),
  btn(`効果音：${Snd.seOn ? 'オン' : 'オフ'}`, () => { Snd.seOn = !Snd.seOn; Snd.play('item'); again(); }), btn(`音の大きさ：${['小さい', 'ふつう', '大きい'][Snd.vol]}`, () => { Snd.vol = (Snd.vol + 1) % 3; Snd.play('level'); again(); })];
const bigText = () => { document.documentElement.classList.toggle('bigtext', !!pref.big); if (game) { view.resize(); view.refresh(); } }; // 窓の中と、冒険のきろくの文字
$('sound').onclick = () => settings();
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
    start(new Game({ mode, cls: sp ? RULES[rule].cls : mode === 'daily' ? 'hero' : pref.cls, seed: sp ? `${mode}-${from}` : mode === 'daily' ? 'daily-' + t : id, date: sp ? from : t, rule, memo: m.memo, coin: (m.tally || {}).coin, mark: pref.mark, luck: luckNow(), graves: f => Net.grave(f), gift: gifts().includes(pref.gift) ? pref.gift : '', meal: mealOf(), pal: palNow(), treat: treatNow(), lunch: pref.lunch ? 'fish' : '',
      job: jobPt(pref.cls), crop: isFair(mode) ? '' : takeCrop(), prize: pref.prize ? 1 : 0, season: (seasonOf(t) || {}).id, sea: m.sea }));
    if (!isFair(mode)) { pref.treat = ''; pref.lunch = 0; pref.prize = 0; if (pref.luck) pref.luck.used = 1; store.set('dg.pref', pref); }
    const first = () => { if (!Net.meta.runs && !store.get('dg.helped')) { store.set('dg.helped', 1); help(); } };
    if (!isFair(mode) && !store.get('dg.story')) { store.set('dg.story', 1); talk(pref.av, '', STORY0, first); } else first();
  };
  if (old) ask(`とちゅうの冒険（${old.s.floor}階）があります。そこまでの記録で終わらせて、新しく始めますか？`, '新しく始める', go); else go();
}
function settle(v) { const g = new Game({}, v.s); g.act({ t: 'quit' }); report(g, v, ''); store.del(slot(v.s.mode)); }
function resume(k) { const v = readSave(k); if (!v) return title(); run = { id: v.id, practice: v.practice, av: v.av }; start(new Game({ graves: f => Net.grave(f) }, v.s)); }
// 倒れた瞬間も保存する(閉じて開き直しても、倒れる前には戻れない)
function save() { if (game && run && !run.lesson) store.set(slot(game.s.mode), { id: run.id, practice: run.practice, av: run.av, s: game.s }); }

const side = () => $('pad').classList.toggle('left', pref.side !== 'right');
function start(g) {
  side(); $('guide').hidden = !run.lesson; $('guide').className = ''; glow('');
  game = g; aim = null; Snd.unlock();
  leaveVillage(); $('title').hidden = true; $('play').hidden = false; window.scrollTo(0, 0);
  view.avatar = run.av; view.map = false; view.aim = false; $('aim').hidden = true; view.resize(); view.setGame(g);
  $('banner').hidden = true; noteMet(new Set()); g.ev = []; save(); hud(); music();
  if (g.s.pick && !g.s.over) perkBox(); // えらぶ前に閉じた冒険
}
// ---- はじめての練習 ---- 決まった部屋で、操作を1つずつ ためす。記録も保存もしない
const LESSON = [
  { t: '矢印ボタンで、右に見える お金まで 歩いてみよう。', hot: 'dpad', set: s => { s.items.push({ x: 9, y: 13, gold: 30 }); }, ok: s => !s.items.length },
  { t: '敵が いた！ 敵のいるほうへ 進むと、こうげきします。自分が うごくまで、敵も うごきません。', hot: 'dpad', set: (s, g) => { const c = [[2, 0], [-2, 0]].map(a => ({ x: s.p.x + a[0], y: s.p.y })).find(c => g.walk(c.x, c.y)); s.mons.push(g.spawn('dust', c.x, c.y, { stop: 99, hp: 9, mhp: 9 })); }, ok: s => !s.mons.length },
  { t: 'けがを してしまった。「もちもの」を ひらいて、「やくそう」で 回復しよう。', hot: 'aBag', set: s => { s.p.hp = 14; }, ok: s => !s.p.bag.some(i => i.id === 'heal') },
  { t: 'はなれた敵には 矢。「うつ」を おしてから、敵のいる むきを えらぼう。', hot: 'aShoot', set: (s, g) => { s.p.bag.push(g.make('arrow', 0, 20)); const d = [2, 6, 0, 4].find(d => [1, 2, 3].every(i => g.walk(s.p.x + D[d][0] * i, s.p.y + D[d][1] * i))); s.mons.push(g.spawn('mouse', s.p.x + D[d][0] * 3, s.p.y + D[d][1] * 3, { stop: 99, hp: 8, mhp: 8 })); }, ok: s => !s.mons.length },
  { t: '「たんけん」を おすと、自動で 見てまわって 道具も ひろいます。敵を見つけると 止まります。', hot: 'aAuto', set: (s, g) => { s.items.push(Object.assign(g.make('cookie'), { x: 21, y: 14 })); s.map[13 * 40 + 13] = 2; }, ok: s => s.p.bag.some(i => i.id === 'cookie') },
  { t: '「かいだん」を おすと 階段まで歩きます。ついたら もう一度おして おりよう。', hot: 'aStairs', set: () => {}, ok: () => false },
];
function glow(id) { for (const e of document.querySelectorAll('.hot')) e.classList.remove('hot'); if (id) $(id).classList.add('hot'); }
function lesson() {
  stopAuto(); const g = new Game({ mode: 'easy', cls: 'hero', seed: 'lesson' }), s = g.s; run = { lesson: 1, step: -1, av: pref.av };
  Object.assign(s, { map: Array(1200).fill(0), seen: Array(1200).fill(0), rooms: [{ x: 4, y: 10, w: 9, h: 7 }, { x: 18, y: 10, w: 8, h: 7 }], mons: [], items: [], traps: [], feats: [], stairs: { x: 23, y: 12 }, danger: null, twist: '', land: '', log: [] });
  for (const r of s.rooms) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) s.map[y * 40 + x] = 1; for (let x = 14; x < 18; x++) s.map[13 * 40 + x] = 2; // 13 の道は「たんけん」の番で つながる
  Object.assign(s.p, { x: 6, y: 13, face: 2 }); g.look(); start(g); lessonStep(); Snd.play('level');
}
function lessonStep() {
  const s = game.s; s.ft = 1; if (s.p.hp < 10) s.p.hp = 10; if (run.step >= 0 && !LESSON[run.step].ok(s)) return;
  const l = LESSON[++run.step]; l.set(s, game); game.look(); game.ev = []; if (run.step) Snd.play('level'); $('guide').replaceChildren(h('b', {}, `練習 ${run.step + 1}/${LESSON.length}`), h('span', {}, l.t)); glow(l.hot); view.resize(); view.refresh(); hud();
}
function lessonEnd() {
  stopAuto(); release(); store.set('dg.helped', 1); Snd.play('win'); $('guide').hidden = true; const out = f => () => { toTitle(); if (f) f(); };
  open([h('h2', {}, '練習おわり！'), h('p', {}, 'これで もう冒険に 出かけられます。5階ごとに主がいて、15階の大魔王をたおすと 我が家に平和がもどります。'), h('p', {}, 'わからない物は 長押しすると 説明が出ます。くわしくは「遊び方」で いつでも読めます。'), btns(btn('やさしい冒険に 出発する', out(() => begin('easy')), 'go'), btn('もう一度 練習する', out(lesson)), btn('タイトルへ', out()))], null); return true;
}
function toTitle() { stopAuto(); $('guide').hidden = true; glow(''); if (game && game.s.over) settleFallen(slot(game.s.mode)); // 結果を見る前に出ても記録する
  game = null; run = null; $('play').hidden = true; $('title').hidden = false; close(); title(); Snd.bgm('title'); }
const zone = f => f > 40 ? 6 : f > 30 ? 5 : f > 20 ? 4 : f > 15 ? 3 : f > 10 ? 2 : f > 5 ? 1 : 0, ZONE = ['床下', '台所の裏', '屋根裏', 'うらの我が家', 'ゆめの我が家', 'おもいでの我が家', 'これからの我が家'];
const zoneNow = () => zone(Math.min(game.s.ext > 4 ? 999 : game.s.ext > 3 ? 40 : 30, game.s.floor)); // 前の版で始めた冒険は、30階から先も「ゆめの我が家」のまま
const music = () => Snd.bgm(game.s.mons.some(m => MON[m.id].boss && !m.ally) ? game.s.mons.some(m => m.mad && !m.ally) ? 'boss2' : 'boss' : ['area1', 'area2', 'area3', 'ura', 'dream', 'memory', 'future'][zoneNow()]);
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
const whoami = () => Net.owner; // ログインの確認が終わる前は、前回の人(ランキングの記録と同じ決まり)
function firstMet(id) { const o = store.get('dg.first', {}) || {}; const v = (o[whoami()] || {})[id] || (o.guest || {})[id]; return Number.isInteger(v) ? v : 0; }
function dojoStep(used) { // ちえの道場: 1手ごとに、できたか・手数を使いきったかを見る
  const q = run.dojo, s = game.s; if (used) run.n++; dojoGuide();
  if (solved(q, game)) return dojoEnd(true); if (s.over || run.n >= q.max) dojoEnd(false);
}
function noteMet(old) {
  if (run && run.lesson) return;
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
  b9: ['ちがう、ちがう！ 窓は もっと大きく。いや、やっぱり 小さく…。', 'まだ 完成していないのに、だれも 入れるわけには いかない！'],
  b11: ['ゴウンゴウン…。くつした、もっと くつした！', 'かたほうだけ 食べるのが、いちばん おいしいのだ。おまえも ぐるぐる 回してやろう！'],
  b12: ['チーン！ …まだ あたためは 終わっていないぞ。', 'だれも とりに来ないから、中のコロッケは もう3年も 回っている。さびしさで アツアツだ！'],
  b13: ['まあ まあ、まぶしいでしょう？ わたくし、むかしは お客さまの 上で かがやいていたの。', 'いまは だれも 見上げてくれない…。さあ、目を そらさずに 見てちょうだい！'],
  b10: ['…はじめまして。わたしは、まだ だれも 見たことのない「明日」。', 'こわいでしょう？ だって、なにが おきるか わからないもの。それでも、ここを 通りたい？'],
};
function bossTalk(then) { const m = game.s.rpg && game.s.mons.find(m => MON[m.id].boss && !m.ally); if (!m || !BOSS[m.id]) return then && then(); talk(MON[m.id].e, m.n, BOSS[m.id], then); }

// ---- 冒険中の表示 ----
function hud() {
  const s = game.s, p = s.p, st = []; if (s.cls === 'bard') st.push(game.onBeat() ? '♪つぎは強い！' : '♪'.repeat((p.beat || 0) + 1)); if (game.card() >= 0) st.push(`つぎ「${CARD[game.card()].n}」`);
  $('hFloor').textContent = s.floor + '階'; $('hLv').textContent = 'Lv' + p.lv; $('hGold').textContent = p.gold + '円';
  $('mpBox').hidden = !s.rpg; $('mpBar').style.width = (p.mmp ? p.mp / p.mmp * 100 : 0) + '%'; $('mpText').textContent = `MP ${p.mp || 0} / ${p.mmp || 0}`; $('aLog').textContent = s.rpg ? 'じゅもん' : 'きろく'; $('aLog').disabled = !!s.rpg && !game.spells().length;
  document.querySelector('.hp').classList.toggle('low', p.hp <= p.mhp * .25);
  bossHud();
  if (s.egg) st.push(`たまご あと${s.egg.n}階`); if (s.tc) st.push(`カプセル あと${s.tc.n}階`); if (p.eko > 0) st.push(`やまびこ${p.eko}`); if (p.kin > 0) st.push(`きんぴか${p.kin}`); if (p.bub) st.push('シャボン'); if (game.full()) st.push('まんぷく'); if (p.fuwa > 0) st.push(`ふわふわ${p.fuwa}`); if (p.spicy > 0) st.push('からくち'); if (game.pinch()) st.push('ふんばり'); if (s.seek) st.push(`かくれんぼ あと${Math.max(0, s.seek.end - s.ft)}`); if (p.sure > 0) st.push(`会心×${p.sure}`); if (p.hype) st.push('のりのり'); if (p.bless) st.push('おまもり'); if (p.guard > 0) st.push('守りアップ'); if (p.cheer > 0) st.push('応援中'); if (p.hush > 0) st.push('じゅもん封じ'); if (p.root > 0) st.push('足どめ'); if (p.big > 0) st.push('でっかい'); if (game.colored() > 0) st.push('色の力'); if (p.zest > 0) st.push('もりもり'); if (p.regen > 0) st.push('ぽかぽか'); if (p.veil > 0) st.push('かくれみの'); if (p.poison) st.push('毒'); if (p.conf) st.push('混乱'); if (p.fast) st.push('すばやい'); if (p.slow) st.push('のろのろ'); if (p.str < p.mstr) st.push('ちから低下'); const land = landAt(game.ground(p)); if (land) st.push(land.t);
  $('hState').textContent = st.join('・');
  $('hpBar').style.width = Math.max(0, p.hp / p.mhp * 100) + '%'; $('hpText').textContent = `HP ${p.hp} / ${p.mhp}`;
  $('foodBar').style.width = p.food + '%'; $('foodText').textContent = `おなか ${p.food}`; document.querySelector('.food').classList.toggle('low', p.food <= 20);
  const on = onStairs(); $('stairsT').textContent = on ? 'おりる' : 'かいだん'; $('aStairs').classList.toggle('go', !!on);
  $('aStairs').disabled = !on && !(s.stairs && (s.seen[s.stairs.y * Dungeon.W + s.stairs.x]));
  const a = ammo(); $('aShoot').disabled = !a; $('shootN').textContent = a ? `うつ ${a.n}` : 'うつ';
  const l = s.log.slice(-3); $('log').replaceChildren(...l.map((t, i) => h('p', { className: i === l.length - 1 ? 'new' : '' }, t)));
}
const onStairs = () => { const s = game.s; return !!s.stairs && s.p.x === s.stairs.x && s.p.y === s.stairs.y; };
const ammo = () => game.s.p.bag.filter(i => ITEM[i.id].t === 'ammo' && !(i.seal > 0)).sort((a, b) => ITEM[b.id].v - ITEM[a.id].v)[0];

// すべての行動はここを通る
function act(a) {
  if (!game || game.s.over) return false;
  if (run.dojo && (run.n >= run.dojo.max || a.t === 'stairs')) return false;
  if (run.mini && a.t === 'stairs' && onStairs()) { doorBox(); return false; }
  if (run.drill && a.t === 'stairs' && onStairs()) return drillLeave();
  if (run.lesson && !run.dojo && a.t === 'stairs' && onStairs()) return lessonEnd();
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
  hud(); save(); if (run.dojo) { dojoStep(used); return used; } if (run.drill) { if (heard.has('roar')) { music(); buzz([60, 40, 90]); } drillStep(used, hp0); return used; } if (run.mini) { if (heard.has('roar')) { music(); buzz([60, 40, 90]); } miniStep(); return used; } if (run.lesson) { if (game.s.over) { toTitle(); return used; } lessonStep(); return used; }
  if (game.s.over) { stopAuto(); release(); Snd.play(game.s.over.alive ? 'win' : 'over'); Snd.bgm(null); setTimeout(ending, 700); return used; }
  const after = () => { if (dlg && game && !game.s.over) ({ shop, forge, clear: cleared, deep: deepEnd, last: lastEnd, next: nextEnd, goal: goalEnd, memo: id => memoTalk(id, perkTime), npc: quest, event })[dlg.w](dlg.f); else perkTime(); };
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
  const rep = () => { if (!holdBtn || !game || game.s.over || !$('over').hidden) return release(); const p = game.s.p, hp = p.hp, x = p.x, y = p.y, d = dirNow, to = d >= 0 && [p.x + D[d][0], p.y + D[d][1]]; if (to && game.s.map[to[1] * Dungeon.W + to[0]] === 4 && game.ground(p) !== 4 && !(p.fuwa > 0)) return release(); // ようがんの前では止まる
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
  if (e.key === 'Escape') { if (e.isComposing || e.keyCode === 229) return; /* 日本語変換の 取り消し */ if (!$('over').hidden) { if (closeFn) closeFn(); } else if (aim) endAim(); return; }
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
  else if (m && see && !m.hide) { const v = m.hp / m.mhp, w = [m.sleep > 0 && '眠っている', m.conf > 0 && '混乱', m.stop > 0 && '動けない', m.mad && '本気', m.down > 0 && !m.ally && 'ころんでいる', m.daze > 0 && '目をまわしている', m.big && 'くっついて 大きい', m.bait > 0 && 'おとり中', m.bx > 0 && !m.ally && (MON[m.id].ab === 'box' ? `ダンボール あと${m.bx}回` : 'シャボン玉に つつまれている'), m.mini && '小さくなっている', MON[m.id].ab === 'lull' && m.tm > 0 && !m.ally && `あと${5 - m.tm}回 聞くと ねむる`, MON[m.id].ab === 'wind' && !m.ally && m.tm === 4 && 'ゼンマイを まいている', m.te !== undefined && !m.ally && `いまの手は「${JANKEN[m.te]}」`, m.tm > 0 && !m.called && MON[m.id].ab === 'cook' && `ごはんが たきあがるまで あと${6 - m.tm}`, m.sad === 2 && '本気', m.calm > 0 && 'おとなしい', m.purse > 0 && `${m.purse}円 のみこんでいる`, m.turbo > 0 && !m.ally && 'はやおくり中', m.key && !m.ally && 'カギを持っている'].filter(Boolean); add(MON[m.id].e, (m.ally ? '仲間の' : '') + m.n + (m.ally ? `　Lv${m.lv}` : ''), MON[m.id].d, `体力は ${v > .99 ? '満タン' : v > .6 ? 'まだ多い' : v > .3 ? '半分くらい' : 'あと少し'}${w.length ? '・' + w.join('・') : ''}`); }
  const i = s.items.find(same), f = game.feat(t.x, t.y), tr = s.traps.find(o => same(o) && o.seen), g = landAt(s.map[k]);
  if (i && i.hid) { if (!see && s.lit !== s.floor) return false; add('かくれんぼ', 'かくれんぼの子', 'そこまで行けば「みいつけた！」。お礼が もらえる。'); }
  else if (i && i.memo) add('かけら', 'おもいでのかけら', 'ひろうと、だれかの思い出が 1つ読める。');
  else if (i && i.sea) add('きせつ', '季節の つつみ', 'ひろうと、いまの季節の「たからもの」が 見つかる。図鑑の「季節」に ならぶ。');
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
let toured = null; // 見てまわり終わった階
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
  const st = game.s.stairs, known = st && game.s.seen[st.y * Dungeon.W + st.x];
  if (known && toured && toured.g === game && toured.f === game.s.floor && game.explore() < 0) { toured = null; return onStairs() ? say('階段の上にいる。「おりる」で つぎの階へ。') : $('aStairs').click(); } // 見おわった階で もう一度おすと、階段まで歩く
  walk(() => game.explore(), () => (toured = { g: game, f: game.s.floor }) && say(game.s.stairs && !game.foes().length ? (e => e ? e.k === 'lock' && !e.key ? 'この階は だいたい見た。「カギの宝箱」のカギは、まだ だれかが 持っているよ。' : `この階は だいたい見た。「${EVENT[e.k].n}」が まだあるよ。` : 'この階は だいたい見てまわった。もう一度おすと 階段へ行くよ。')(game.s.feats.find(f => EVENT[f.k] && !f.used && !f.st && game.s.seen[f.y * Dungeon.W + f.x])) : 'これ以上 進める場所がない。'));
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
  open([h('h2', {}, 'じゅもん'), h('p', { className: 'dim' }, `MP ${p.mp} / ${p.mmp}　歩いていると少しずつ戻ります`), p.hush > 0 ? h('p', { className: 'goal' }, `ザーッという音で、あと${p.hush}ターン となえられない。`) : null, h('div', { className: 'list' }, ...game.spells().map(id => { const s = SPELL[id], r = row('✦', s.n, s.d + (s.aim ? '・方向をえらぶ' : ''), 'MP' + game.cost(id), () => { if (s.aim) return startAim({ t: 'cast', id }); close(); act({ t: 'cast', id }); }); r.disabled = p.mp < game.cost(id) || p.hush > 0; return r; })), btns(btn('とじる', close))]);
}
function quest(n) {
  const f = game.s.feats[n], q = QUEST[f.q], food = q.t !== 'kill', bye = btn('またあとで', close);
  if (f.st === 2) return talk(q.e, q.n, ['気をつけてな。いい冒険を！']);
  const go = () => { close(); act({ t: 'quest', f: n }); };
  if (food) { const it = game.spare(q.t); return talk(q.e, q.n, [q.a], null, it ? [btn(`${game.nameOf(it)}をわける`, go, 'go'), bye] : [btn(`いまは${TYPE[q.t]}がない`, close)]); }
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
  if (f.k === 'doors') return talk(v.e, v.n, [v.a], null, [...['赤い とびら', '青い とびら', '黄色い とびら'].map((t, i) => btn(t, go(i))), no]);
  if (f.k === 'scale') { const p = game.s.p, l = [['str', `体力をのせる：最大体力 -12、ちから +2`, p.mhp >= 30], ['hp', `ちからをのせる：ちから -1、最大体力 +18`, p.str >= 3], ['mp', `体力をのせる：最大体力 -7、最大MP +6`, p.mhp >= 25]]; return talk(v.e, v.n, [v.a, `いまの最大体力は ${p.mhp}、ちからは ${p.str}、最大MPは ${p.mmp || 0}。`], null, [...l.map(([o, t, ok]) => { const b = btn(t, go(o)); b.disabled = !ok; return b; }), no]); }
  if (f.k === 'lock') { const m = game.s.mons.find(m => m.key && !m.ally); return talk(v.e, v.n, f.key ? ['ちいさなカギが、ぴったり 合いそうだ！'] : [v.a, m ? `この階の「${m.n}」が あやしい。頭の上に カギが 見えたら、その子だ。` : 'カギは どこだろう？'], null, f.key ? [btn('カギで あける', go(), 'go'), no] : [btn('さがしにいく', close, 'go')]); }
  if (f.k === 'kakure') return talk(v.e, v.n, [v.a, '「150ターンのうちに 見つけたら、いいものを あげる！」'], null, [btn('いいよ！', go(), 'go'), btn('また あとで', close)]);
  if (f.k === 'shelf') return talk(v.e, v.n, [game.shelf(f).length ? v.a : '古い じゅもんの本が ならんでいる。どれも もう 知っている本だ。'], null, [...game.shelf(f).length ? [] : [btn('読みかえす', go('again'), 'go')], ...game.shelf(f).map(k => { const b = btn('', go(k)); b.append(h('b', {}, SPELL[k].n), `　${SPELL[k].d}（MP${game.cost(k)}）`); return b; }), no]);
  if (f.k === 'nest') { const e = game.s.egg; if (e) return talk(v.e, v.n, [`いまは ${EGG[e.k].n}を あたためている（あと${e.n}階）。わらの上で ひとやすみすれば、たまごも ぽかぽかに なりそうだ。`], null, [btn('ひとやすみする', go('warm'), 'go'), no]);
    return talk(v.e, v.n, [v.a, 'どの たまごを つれていく？ 階を 3つ おりると かえる。'], null, [...Object.keys(EGG).map(k => { const b = btn('', go(k)); b.append(face({ r:'たまご赤', b:'たまご青', y:'たまご黄' }[k]), h('b', {}, EGG[k].n), `　${EGG[k].d}`); return b; }), no]); }
  if (f.k === 'sugo') return sugoBoard(f, v, go);
  if (f.k === 'shateki') return stall(f, v, go);
  if (f.k === 'ishi') return talk(v.e, v.n, [`石を たてか よこから おすと、1マス うごく。光る もようまで はこぼう。いま ${f.n}回 おした。`], null, [...(f.x !== f.sx || f.y !== f.sy ? [btn('石を もとの場所に もどす', go('back'), 'go')] : []), btn('とじる', close)]);
  if (f.k === 'shiri') return shiri(f, v, go);
  if (f.k === 'tile') return tileBoard(f, v, go);
  if (f.k === 'moji') return mojiBoard(f, v, go);
  if (f.k === 'capsule') return bury(v, go, no);
  if (f.k === 'mikuji') return talk(v.e, v.n, [v.a, money], null, [pay('ふってみる'), no]);
  if (f.k === 'gacha') return talk(v.e, v.n, [v.a, `${money}あと${3 - (f.n || 0)}回 まわせる。`], null, [pay('まわす'), no]);
  if (f.k === 'baby') { const l = game.s.p.bag.filter(i => ITEM[i.id].t === 'food').filter((i, n, a) => a.findIndex(x => x.id === i.id) === n).slice(0, 4), full = game.allies().length >= (game.s.cls === 'tamer' ? 3 : 2); return talk(v.e, v.n, [v.a, full ? '食べものを わけてあげる？（いまは 仲間が いっぱいなので、いっしょには行けない）' : '食べものを わけてあげれば、仲間になってくれるかもしれない。'], null, l.length ? [...l.map((i, n) => btn(`${game.nameOf(i)}を あげる`, go(i.u), n ? '' : 'go')), no] : [btn('いまは 食べものがない', close)]); }
  if (f.k === 'wara') { const l = sorted().filter(i => ITEM[i.id].t === f.want), it = f.it; return talk(v.e, v.n, [v.a, `「きみの『${TYPE[f.want]}』を ひとつ くれたら、この『${ITEM[it.id].n}${it.plus > 0 ? '+' + it.plus : ''}』を あげよう」`], null, l.length ? [btn(`${TYPE[f.want]}を えらんで とりかえる`, () => open([head(v.e, 'なにを わたす？'), h('div', { className: 'list' }, ...l.map(i => row(ITEM[i.id].e, game.nameOf(i), info(i), '', go(i.u)))), btns(btn('やめる', close))]), 'go'), no] : [btn(`いまは ${TYPE[f.want]}を 持っていない`, close)]); }
  if (f.k === 'bell') return talk(v.e, v.n, [v.a], null, [btn('鐘を 鳴らす', go(), 'go'), no]);
  const it = game.s.p.bag.find(i => ITEM[i.id].t === 'food');
  talk(v.e, v.n, [v.a], null, it ? [btn(`${game.nameOf(it)}を おそなえする`, go(), 'go'), no] : [btn('いまは 食べものがない', close)]);
}
const SQ = { g: ['🪙', 'お金'], h: ['🌿', '体力'], m: ['🪄', 'MP'], i: ['🎁', '道具'], s: ['サイコロ', 'もう1回'], b: ['もどる', '2マス もどる'], '.': ['', 'なにもない'] };
function sugoBoard(f, v, go) { // すごろくの盤と、のこりの回数
  const end = f.b.length + 1, cell = (q, i) => { const n = i + 1, e = h('span', { className: [n === f.pos && 'on', n < f.pos && 'past', q === 'b' && 'back'].filter(Boolean).join(' ') }, n === f.pos ? face(run.av) : q === 'end' ? '上がり' : q === 'b' ? '↩2' : q === '.' ? '' : face(SQ[q][0])); e.setAttribute('role', 'img'); e.setAttribute('aria-label', `${n}マスめ：${n === f.pos ? 'いま ここ' : q === 'end' ? '上がり' : SQ[q][1]}`); return e; };
  const dice = (k, t) => { const b = btn(t, go(k), 'go'); b.append(h('br'), `${SUGOD[k][0]}〜${SUGOD[k][1]}`); return b; };
  open([head(v.e, v.n), h('p', { role: 'status' }, f.say || v.a), h('div', { className: 'sugo' }, ...[...f.b, 'end'].map(cell)), h('p', { className: 'goal' }, `上がりまで あと${end - f.pos}マス・サイコロは あと${SUGON - f.n}回`), h('div', { className: 'btns two' }, dice('a', '小さいサイコロ'), dice('b', '大きいサイコロ')), btns(btn('また あとで', close))]); guard();
}
function tileBoard(f, v, go) { // ひかるタイル: 窓の中で ふんで、ぜんぶ 光ったら 1回だけ 冒険に送る(ふんでいる間は 敵が動かない)
  let b = f.b, o = '', end = false; const born = Date.now(), g0 = game, fl = game.s.floor, info = h('p', { role: 'status', className: 'goal' }), grid = h('div', { className: 'tiles' });
  const cells = b.map((_, i) => h('button', { onclick: () => { if (end || Date.now() - born < 400) return; b = tilePress(b, i); o += i; Snd.play('tap'); show(); if (b.every(Boolean)) { end = true; setTimeout(() => { if (grid.isConnected && !$('over').hidden && game === g0 && game.s.floor === fl) go(o.length > 99 ? [...'012345678'].filter(k => o.split(k).length % 2 === 0).join('') + 'h' : o)(); }, 450); } } }));
  const back = btn('はじめから', () => { if (end) return; b = f.b; o = ''; show(); cells[0].focus({ preventScroll: true }); }), tip = btn('てがかり', () => { if (end) return; act({ t: 'event', f: game.s.feats.indexOf(f), o: 'hint' }); const k = tileSolve(b)[0]; show(); if (k !== undefined) { cells[k].classList.add('tip'); info.textContent = `${Math.floor(k / 3) + 1}だんめの ${['左', 'まん中', '右'][k % 3]}を ふんでみよう。`; } });
  const show = () => { cells.forEach((c, i) => { c.className = b[i] ? 'on' : ''; c.setAttribute('aria-label', `${Math.floor(i / 3) + 1}だんめの ${['左', 'まん中', '右'][i % 3]}：${b[i] ? '光っている' : '消えている'}`); }); info.textContent = b.every(Boolean) ? 'ぜんぶ 光った！' : `${o.length}回 ふんだ・光っているのは ${b.filter(Boolean).length} / 9まい`; back.disabled = !o; };
  grid.append(...cells); show(); open([head(v.e, v.n), h('p', {}, `ふむと、そこと 上下左右の 明かりが 入れかわる。ぜんぶ 光らせよう。いちばん少なくて ${f.best}回。${f.h ? 'てがかりを 見たので、お金は 出ない。' : `てがかりを 見ずに ${f.best}回で できると、お金も もらえる。`}`), h('div', { className: 'tbox' }, grid, h('div', {}, info, h('div', { className: 'btns two' }, back, tip), btns(btn('また あとで', close))))], null); guard();
}
function mojiBoard(f, v, go) { // もじならべ: 文字を 1つずつ えらんで 言葉にする
  const [t, hint] = MOJI[f.w]; let o = ''; const word = h('p', { className: 'mword', role: 'status' }), list = h('div', { className: 'mojis' }, ...f.o.map((k, i) => btn(t[k], () => { if (o.includes(i)) return; o += i; Snd.play('tap'); show(); if (o.length === t.length) { guard(); ok.focus({ preventScroll: true }); } else [...list.children].find(b => !b.disabled).focus({ preventScroll: true }); })));
  const ok = btn('これで どうだ！', () => { if (o.length === t.length) go(o)(); }, 'go'), del = btn('1つ けす', () => { const i = o.slice(-1); o = o.slice(0, -1); show(); list.children[i].focus({ preventScroll: true }); });
  const show = () => { const a = [...o].map(i => t[f.o[i]]); word.textContent = a.join('') + '＿'.repeat(t.length - a.length); word.setAttribute('aria-label', a.length ? `いまは「${a.join('')}」。あと${t.length - a.length}文字` : `${t.length}文字の 言葉`); [...list.children].forEach((b, i) => { b.disabled = o.includes(i); }); del.disabled = !o; ok.disabled = o.length < t.length; };
  show(); open([head(v.e, v.n), h('p', { role: 'status' }, f.say || v.a), h('p', { className: 'goal' }, `ヒント：${hint}（あと ${MOJIN - f.n}回 こたえられる）`), word, list, h('div', { className: 'btns two' }, del, ok), btns(btn('また あとで', close))], null); guard();
}
function shiri(f, v, go) { // しりとり ようせい: 3つの中から つづく言葉を えらぶ
  const w = SHIRI[f.q[f.i]]; open([head(v.e, v.n), h('p', { role: 'status' }, f.say || v.a), h('p', { className: 'goal' }, `「${w[0]}」の つぎは？（${f.i + 1} / ${SHIRIN}）`), btns(...f.o[f.i].map(k => btn(w[k + 1], go(k))), btn('また あとで', close))]); guard();
}
function stall(f, v, go) { // えんにちの しゃてき: まとを えらんで 3つ うつ
  const aims = Object.keys(SHOT).map((k, i) => { const b = btn('', go(k)); b.append(face('まと' + 'ABC'[i]), h('b', {}, SHOT[k].n), `　${SHOT[k].d}${k === 'c' && f.n && !f.it ? '（もう とった）' : ''}`); return b; });
  open([head(v.e, v.n), h('p', { role: 'status' }, f.say || v.a), h('p', { className: 'goal' }, `コルクは あと${SHOTN - f.n}つ`), btns(...aims, btn('また あとで', close))]); guard();
}
function bury(v, go, no) { // タイムカプセル: うめる道具を 1つ えらぶ
  const tc = game.s.tc; if (tc) return talk(v.e, v.n, [`前に うめた「${game.nameOf(tc.it)}」は、あと${tc.n}階で とどく。ここの土は やわらかくて あたたかい。`], null, [btn('ひとやすみする', go('rest'), 'go'), no]);
  const l = sorted().filter(i => game.buryable(i)), gift = { weapon: 'つよさ +3', shield: 'つよさ +3', wand: '使える回数 +4', ammo: '2倍（99こまで）', ring: 'おまけつき', charm: 'おまけつき' };
  talk(v.e, v.n, [v.a], null, l.length ? [btn('うめるものを えらぶ', () => open([head(v.e, 'なにを うめる？'), h('p', { className: 'dim' }, `${CAPN}つ 階を おりると とどきます。それまでは 使えません。とどく前に 冒険が終わると、もどりません。`), h('div', { className: 'list' }, ...l.map(i => row(ITEM[i.id].e, game.nameOf(i), info(i), gift[ITEM[i.id].t] || '2つに なる', go(i.u)))), btns(btn('やめる', close))]), 'go'), no] : [btn('いまは うめられるものがない', close)]);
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
  open([h('h2', {}, 'ひらめき！'), h('p', {}, `${game.s.pik ? '頭の中が ピカッと 光った。' : '主をたおして、なにかを つかんだ。'}1つえらぼう。この冒険のあいだ、ずっと きく。`),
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
  const d = ITEM[it.id]; if (it.seal > 0) return `「ダメ」の はんこ：あと${it.seal}ターン 使えない`; if (!game.isKnown(it.id)) return `${TYPE[d.t]}・使ってみるまで効果がわからない`;
  const c = it.ab && !worn(it) && game.item(d.t === 'weapon' ? game.s.p.w : game.s.p.sh), n = c && d.v + it.plus - ITEM[c.id].v - c.plus; // いまの装備とくらべる
  if (it.ab) return [`${d.t === 'weapon' ? '強さ' : '守り'} ${d.v + it.plus}${c ? `（いまより ${n > 0 ? '+' + n : n < 0 ? n : '±0'}）` : ''}`, ...it.ab.map(a => ABN[a])].join('・');
  return d.d || TYPE[d.t];
}
const sorted = () => game.s.p.bag.slice().sort((a, b) => worn(b) - worn(a) || ORDER.indexOf(ITEM[a.id].t) - ORDER.indexOf(ITEM[b.id].t) || (a.id < b.id ? -1 : a.id > b.id ? 1 : a.u - b.u));
// 体力が半分より少ないとき、もちものの一番上に回復の近道を出す
function quick() {
  const p = game.s.p, use = (t, i, c) => i && btn(`${t}（${game.nameOf(i)}）`, () => { close(); act({ t: 'use', u: i.u }); }, c);
  const it = p.hp <= p.mhp / 2 && ['heal', 'heal2', 'pudd'].map(id => p.bag.find(i => i.id === id && !(i.seal > 0))).find(i => i && game.isKnown(i.id)), food = p.food <= 30 && p.bag.filter(i => ITEM[i.id].t === 'food' && !(i.seal > 0)).sort((a, b) => ITEM[a.id].p - ITEM[b.id].p)[0]; if (!it && !food) return null;
  const b = btns(use('いそいで回復', it, 'go'), use('ごはんを食べる', food, it ? '' : 'go')); b.style.margin = '6px 0 8px'; return b;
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
function nextEnd() { talk(MON.b10.e, 'しらない明日', ['…まぶしい。きみたち、こわくないの？', '「わからない」って、「なんでも できる」って ことだったんだね。', 'じゃあ、わたしも 行ってみるよ。きみたちの ところへ。', 'また あした。かならず 会えるよ。'], home); }
function goalEnd() { const r = RULES[game.s.rule], more = () => { close(); music(); perkTime(); }; Snd.play('win'); open([h('h2', {}, '目標たっせい！'), h('p', {}, `${MODE[r.kind]}「${r.n}」の 目標、${r.goal}階の主を たおした！ このまま帰ると 生還ボーナスがつきます。もっと先へ進んで、点をのばすこともできます。`), btns(btn('我が家に帰る', () => { close(); act({ t: 'home' }); }, 'go'), btn('まだまだ進む', more))], more); }
function memoTalk(id, then) { const m = MEMO.find(m => m.id === id); if (!m) return then && then(); talk('かけら', `おもいで「${m.n}」`, m.p, then); }
function home() { if (game.s.next && game.s.floor >= 50) { const more = () => { close(); music(); perkTime(); }; Snd.bgm('ending'); return open([h('h2', {}, 'また あした！'), h('p', {}, '50階の主と いっしょに、朝を むかえた。ここまで来た冒険者は、ほんとうに すごい！ このまま我が家に帰れば、生還ボーナスがつきます。'), btns(btn('我が家に帰る', () => { close(); act({ t: 'home' }); }, 'go'), btn('まだまだ進む', more))], more); }
  if (game.s.last && game.s.floor >= 40) { const more = () => { close(); music(); perkTime(); }; Snd.bgm('ending'); return open([h('h2', {}, 'おもいでの つづきへ'), h('p', {}, '40階の主と いっしょに、アルバムを さいごまで めくった。このまま我が家に帰る？ それとも、まだ先へ行ってみる？ 帰れば生還ボーナスがつきます。'), btns(btn('我が家に帰る', () => { close(); act({ t: 'home' }); }, 'go'), btn('まだまだ進む', more))], more); }
  const deep = game.s.deep && game.s.floor >= 30, more = () => { close(); music(); perkTime(); }; Snd.bgm('ending'); open([h('h2', {}, deep ? 'ゆめから さめた！' : '我が家に平和がもどった！'), h('p', {}, deep ? '30階の主と 友だちになった。このまま我が家に帰る？ それとも、まだ見ぬ ゆめの先へ行ってみる？ 帰れば生還ボーナスがつきます。' : '大魔王をたおした。このまま我が家に帰る？ それとも階段の先、うらの世界へ行ってみる？ 帰れば生還ボーナスがつきます。'), btns(btn('我が家に帰る', () => { close(); act({ t: 'home' }); }, 'go'), btn('まだまだ進む', more))], more); }

// ---- おわり ----
function report(g, r, word) { postCount(g, r.id);
  const had = Net.history().some(x => x.id === r.id), seen = nikkiSeen(); // 絵日記の材料: 記録する前の 図鑑と くらべる
  const s = g.s, q = s.rule ? null : goalOf(String(s.date || '')), t = s.tally && { ...s.tally, goal: q && s.over[q.k] >= q.v ? 1 : 0, coin: s.over.coin || 0 }; Net.finish({ tally: t, pals: s.pals, bond: s.bond, combo: s.combos, memo: s.memos, more: s.more, sea: s.sea, shine: s.shine, id: r.id, mode: s.mode, date: s.date, cls: s.cls, avatar: r.av, over: s.over, relic: fell(g) ? g.relic() : null, word, met: s.met, got: s.got, magic: s.magic, friends: s.friends, medals: s.medals || 0, practice: !!r.practice });
  if (!had) nikkiKeep(s, r.id, seen);
}
// ---- ぼうけん 絵日記 ---- 文と 絵の材料は nikki.js。端末の中の dg.nikki に、人ごと・冒険の id ごとに のこす(家族へは 送らない)
const Nikki = typeof DungeonNikki === 'undefined' ? null : DungeonNikki; let nikkiMem = null; // nikkiMem: 保存できない端末では、開いている間だけ おぼえる
const plain = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
function nikkiSeen() { // 図鑑が そろっているか わからない時は null: 家族の記録を まだ受け取っていない・図鑑が空なのに 履歴がある
  const met = Net.meta.met; return whoami() !== 'guest' && !Net.family() || !Object.keys(met).length && Net.history().length ? null : met;
}
function nikkiBook() { // いまの人の分。ログインする前に 遊んだ分は、履歴と いっしょに ひきつぐ
  const all = { ...plain(nikkiMem || store.get('dg.nikki', {})) }, who = whoami(), list = Net.history().map(x => x.id), me = { ...plain(all[who]) };
  if (who !== 'guest') { const g = { ...plain(all.guest) }; for (const id of list) if (Object.hasOwn(g, id)) { if (!Object.hasOwn(me, id)) me[id] = g[id]; delete g[id]; } all.guest = g; }
  return { all, who, list, me };
}
function nikkiSet(id, f) { // 履歴に ある冒険だけ。のこせたら true
  const { all, who, list, me } = nikkiBook(); if (!list.includes(id)) return false;
  me[id] = f(Nikki.clean(me[id])); all[who] = Nikki.prune(me, who === 'guest' ? [...new Set([...list, ...Object.keys(me)])] : list); // guest の分は、ログインした人が まだ ひきついでいないことが あるので、新しい60件まで すてない
  try { localStorage.setItem('dg.nikki', JSON.stringify(all)); nikkiMem = null; return true; } catch (e) { nikkiMem = all; return false; }
}
function nikkiKeep(s, id, seen) { if (Nikki) try { nikkiSet(id, o => ({ ...o, ...Nikki.material(s, seen) })); } catch (e) { console.error(e); } } // 日記で こまっても、冒険の おわりは とめない
function nikkiBox(r) {
  if (!Nikki || !Net.history().some(x => x.id === r.id)) return null;
  const who = whoami(), get = () => Nikki.clean(nikkiBook().me[r.id]), pic = h('div', {}), said = h('p', { className: 'nsaid' }), say = h('p', { role: 'status', className: 'nmsg' }), input = h('input', { type: 'text', maxLength: Nikki.WORD * 2 /* 絵文字は 2文字と 数えるので。切りそろえは Nikki.word */, value: get().word || '', placeholder: '20文字まで', autocomplete: 'off' });
  const p = Nikki.picture(r, get()), span = (c, e) => h('span', { className: c }, face(e));
  pic.className = `npic nz${p.z}`; pic.setAttribute('role', 'img'); pic.setAttribute('aria-label', p.label);
  const stamps = h('div', { className: 'nstamps' }, ...Nikki.STAMP.map(x => { const b = btn('', () => write(o => { if (o.stamp === x.id) delete o.stamp; else o.stamp = x.id; return o; }, get().stamp === x.id ? 'はんこを とった。' : `${x.n}の はんこを おした！`)); b.append(face(x.e)); b.setAttribute('aria-label', `${x.n}の はんこ`); return b; }));
  const draw = () => { const o = get(), s = Nikki.STAMP.find(x => x.id === o.stamp);
    pic.replaceChildren(...[span('nme', p.me), ...p.pals.map(e => span('npal', e)), ...p.foes.map(e => span('nfoe', e)), s ? span('nhan', s.e) : null].filter(Boolean));
    said.textContent = o.word ? `ひとこと：${o.word}` : ''; said.hidden = !o.word; [...stamps.children].forEach((b, i) => b.setAttribute('aria-pressed', String(Nikki.STAMP[i].id === o.stamp))); };
  const write = (f, done) => { if (who !== whoami()) { say.textContent = '遊んでいる人が かわったので、書きこみませんでした。'; return; }
    const ok = nikkiSet(r.id, f); say.textContent = ok ? done : 'この端末では 保存できませんでした。とじるまでは のこります。'; draw(); };
  const keep = () => { const w = Nikki.word(input.value); input.value = w; write(o => { if (w) o.word = w; else delete o.word; return o; }, w ? 'ひとことを のこした！' : 'ひとことを けした。'); };
  input.setAttribute('aria-label', 'ひとこと（20文字まで）'); input.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) keep(); };
  draw();
  return h('section', { className: 'nikki' }, h('h3', {}, 'ぼうけん 絵日記'), pic, h('p', { className: 'ntext' }, Nikki.story(r, get()).join('')), said, h('label', {}, 'ひとこと', input),
    h('div', { className: 'nacts' }, btn('のこす', keep), btn('けす', () => { input.value = ''; write(o => { delete o.word; delete o.stamp; return o; }, 'ひとことと はんこを けした。'); })), h('p', { className: 'nhead' }, 'はんこを 1つ えらぼう'), stamps, say);
}
const fell = g => !g.s.over.alive && g.s.over.cause.endsWith('やられた');
function ending() {
  if (!game || !game.s.over) return;
  const g = game, o = g.s.over, r = run, grave = fell(g) && !isFair(g.s.mode), rl = RULES[g.s.rule], foe = fell(g) && Object.values(MON).find(m => o.cause.replace('きらきら', '') === m.n + 'にやられた');
  const jp = jobPt(g.s.cls), ju = jobLv(jp + Math.max(0, o.floor - (g.s.mode === 'ura' ? 15 : 0))), jobUp = ju > jobLv(jp) && h('p', { className: 'goal' }, `${CLS[g.s.cls].n}の うでまえが ${ju}に 上がった！`, h('span', {}, `　出発のとき：${JOBGET[ju - 1]}`)); // 記録をつける前の数で見る
  const treasure = Object.keys(g.s.sea || {}).map(k => SEAITEM[k.slice(0, -1)][k.slice(-1) - 1]);
  let word = WORDS[0], sent = false;
  const done = then => () => { if (!sent) { sent = true; report(g, r, word); store.del(slot(g.s.mode)); } then(); };
  const words = h('div', { className: 'words' }), draw = () => words.replaceChildren(...WORDS.map(w => btn(w, () => { word = w; draw(); }, w === word ? 'sel' : '')));
  draw();
  // お題は、冒険を始めた日のもので見る。date のない古い保存では出さない
  const gd = String(g.s.date || ''), gl = rl ? null : goalOf(gd), gday = gd === today() ? '今日' : `${+gd.slice(5, 7)}/${+gd.slice(8)}`;
  const goal = gl && h('p', { className: 'goal' }, `${gday}のお題「${gl.n}」`, h('span', {}, o[gl.k] >= gl.v ? '　達成！' : `　${o[gl.k] || 0}/${gl.v}`));
  const cheers = CHEER[cheerKind(o)], cheer = h('p', { className: 'cheer' }, cheers[Math.floor(Math.random() * cheers.length)]);
  open([h('h2', {}, o.next ? 'これからの奥まで 制覇！' : o.last ? 'おもいでの奥まで 制覇！' : o.deep ? 'ゆめの奥まで 制覇！' : o.clear ? 'ダンジョン制覇！' : o.goal ? '目標たっせい！' : o.alive ? 'おかえりなさい' : '冒険はここまで'), h('p', {}, `${o.floor}階で${o.cause}`), h('div', { className: 'score' }, o.score.toLocaleString() + '点'), goal, rl ? h('p', { className: 'goal' }, `${MODE[rl.kind]}「${rl.n}」`, h('span', {}, o.goal ? `　${rl.goal}階の主を たおした！` : `　目標は ${rl.goal}階の主`)) : null, cheer, foe ? h('p', { className: 'tip' }, h('b', {}, `${foe.n}の ひみつ：`), foe.d) : null,
    h('p', { className: 'dim' }, `Lv${o.lv}・${o.kills}匹たおした・${o.gold}円・${o.turn}ターン${g.s.medals ? `・メダル${g.s.medals}枚` : ''}${r.practice ? '（練習なので記録なし）' : ''}`), jobUp || null, treasure.length ? h('p', { className: 'goal' }, `見つけた季節のたからもの：${treasure.join('・')}`) : null, partsBox(o), o.coin ? h('p', { className: 'dim' }, `持ち帰ったお金 ${o.coin.toLocaleString()}円は、村の鍛冶屋の うでを上げます。`) : null,
    grave ? [h('h3', {}, 'お墓に残すひとこと'), h('p', { className: 'dim' }, '家族が同じ階に来ると、お墓が見つかることがあります。いちばん良い装備を形見に残します。'), words] : null,
    btns(btn('ランキングを見る', done(() => { const m = g.s.mode; toTitle(); rank(m, g.s.date); }), 'go'), btn('タイトルへ', done(toTitle)))].flat(), null);
}
$('menu').onclick = () => {
  if (!game || aim) return;
  if (run.dojo) return open([h('h2', {}, 'メニュー'), btns(btn('問題にもどる', close, 'go'), btn('はじめから やりなおす', () => run.craft ? craftPlay(run.craft.p, run.craft.from) : dojoPlay(run.dojo)), btn('設定', () => settings($('menu').onclick)), run.craft ? btn(CRAFT_BACK[run.craft.from], () => craftLeave(run.craft.from)) : btn('道場にもどる', dojoLeave))]);
  if (run.drill) return open([h('h2', {}, 'メニュー'), btns(btn('れんしゅうに もどる', close, 'go'), btn('はじめから やりなおす', () => { if (run.tour) { tourSave(run.tour.i, run.tour.t); tourStart(); } else drillPlay(run.drill); }), btn('設定', () => settings($('menu').onclick)), btn('図鑑にもどる', drillLeave))]);
  if (run.mini) return open([h('h2', {}, 'メニュー'), h('p', { className: 'dim' }, 'やめると、この回は おわりです。なにも なくなりません。'), btns(btn('冒険にもどる', close, 'go'), btn('設定', () => settings($('menu').onclick)), btn('この回を やめる', () => ask('この回を おわりにしますか？', 'おわりにする', drillQuit)))]);
  if (run.lesson) return open([h('h2', {}, 'メニュー'), btns(btn('練習にもどる', close, 'go'), btn('設定', () => settings($('menu').onclick)), btn('練習を やめる', toTitle))]);
  open([h('h2', {}, 'メニュー'), btns(btn('冒険にもどる', close, 'go')), h('div', { className: 'btns two' }, btn('仲間のようす', pals), btn('きろくを読む', logs), btn('図鑑', () => dex()), btn('遊び方', () => help())), btns(btn('設定', () => settings($('menu').onclick)), game.canHome() ? btn('我が家に帰る（生還ボーナス）', () => ask('ここで我が家に帰りますか？', '帰る', () => act({ t: 'home' }))) : '', btn('中断してタイトルへ', () => { save(); toTitle(); }), btn('あきらめる', () => ask('ここで冒険を終わりにしますか？ ここまでの記録はつきます。', 'あきらめる', () => act({ t: 'quit' }))))]);
};

// ---- ランキング・図鑑・遊び方 ----
const fold = (title, n, rows, on) => { const d = h('details', { className: 'parts fold', open: !!on }, h('summary', {}, h('span', {}, title), h('b', {}, n)), h('div', { className: 'list' }, ...rows)); return d; }; // 長い一覧は まとまりごとに たたむ
let dexOpen = {}; // 図鑑で ひらいていた まとまり(くわしいページから もどったとき用)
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
  open([h('div', { className: 'big' }, face(r.avatar), h('h2', {}, `${r.score.toLocaleString()}点`)), nikkiBox(r), h('dl', { className: 'facts' }, ...v), p, btns(btn('もどる', back, 'go'))], back);
}
// ふりかえり: 冒険の履歴(新しい順)から、さいきんの のび・よく やられる相手・あぶない階・職業ごとの平均を出す
const foeOf = cause => { const n = String(cause || '').replace('きらきら', ''); return Object.keys(MON).find(id => n === MON[id].n + 'にやられた') || null; };
function lookOf(list) { // 履歴60件のうち14件までは 古い最高記録かもしれないので、新しい46件だけ見る。職業の ひらめきは、えらばなくても 付くので数えない
  const l = list.slice(0, 46).filter(r => !r.practice), deep = l.filter(r => r.mode !== 'ura' && r.mode !== 'easy'), mean = a => a.length ? a.reduce((s, r) => s + r.floor, 0) / a.length : 0, count = a => { const o = {}; for (const k of a) if (k !== null) o[k] = (o[k] || 0) + 1; return Object.entries(o).sort((x, y) => y[1] - x[1]); };
  const lost = l.filter(r => !r.alive && r.cause.endsWith('やられた')), zone = count(lost.map(r => Math.floor((r.floor - 1) / 5)))[0];
  return { n: l.length, m: Math.min(10, deep.length), now: mean(deep.slice(0, 10)), old: deep.length >= 15 ? mean(deep.slice(10, 20)) : 0, foes: count(lost.map(r => foeOf(r.cause))).slice(0, 3), food: lost.filter(r => r.cause.startsWith('くうふく')).length, zone: zone && zone[1] > 1 ? [zone[0] * 5 + 1, zone[0] * 5 + 5, zone[1]] : null,
    cls: Object.keys(CLS).map(c => [c, deep.filter(r => r.cls === c)]).filter(a => a[1].length).map(([c, a]) => [c, a.length, mean(a)]).sort((a, b) => b[2] - a[2]), perks: count(l.flatMap(r => (r.perks || []).filter(k => !PERK[k].cls))).slice(0, 3) };
}
function lookBack(tabs) {
  const o = lookOf(Net.history()), v = [], add = (a, b) => v.push(h('dt', {}, a), h('dd', {}, b)), f1 = x => (Math.round(x * 10) / 10).toFixed(1), end = btns(btn('とじる', close));
  if (o.n < 3) return open([h('h2', {}, '冒険の記録'), tabs, h('p', {}, `冒険を 3回おえると、ここに 出ます。（いま ${o.n}回）`), end]);
  if (o.now) add('さいきん', `${o.m}回の平均 ${f1(o.now)}階${o.old ? `（その前は ${f1(o.old)}階${o.now - o.old >= .5 ? '。のびています！' : ''}）` : ''}`);
  if (o.zone) add('あぶない階', `${o.zone[0]}〜${o.zone[1]}階（${o.zone[2]}回 たおれた）`);
  if (o.food) add('くうふく', `${o.food}回。おにぎりを 1つ 残しておこう`);
  if (o.perks.length) add('ひらめき', `よく えらぶ：${o.perks.map(([k]) => PERK[k].n).join('・')}`);
  open([h('h2', {}, '冒険の記録'), tabs, h('p', { className: 'dim' }, `この端末に のこっている、さいきんの ${o.n}回から。練習は 入りません。`), v.length ? h('dl', { className: 'facts' }, ...v) : null,
    o.foes.length ? [h('h3', {}, 'よく やられる相手'), h('p', { className: 'dim' }, 'おすと、図鑑で とくちょうを見られます。れんしゅうできる相手も います。'), h('div', { className: 'list' }, ...o.foes.map(([id, n]) => row(MON[id].e, MON[id].n, MON[id].d, `${n}回`, Net.meta.met[id] ? () => dex(undefined, id) : undefined)))] : null,
    o.cls.length ? [h('h3', {}, '職業ごとの 平均'), h('p', { className: 'dim' }, '「やさしい」と「うら」は 入りません。'), h('div', { className: 'list' }, ...o.cls.map(([c, n, m]) => row(CLS[c].e, CLS[c].n, `${n}回`, `${f1(m)}階`)))] : null, end].flat());
}
function records(tab) {
  const best = !tab, tabs = h('div', { className: 'tabs' }, btn('最高記録', () => records(), best ? 'sel' : ''), btn('冒険の履歴', () => records('log'), tab === 'log' ? 'sel' : ''), btn('ふりかえり', () => records('look'), tab === 'look' ? 'sel' : '')), back = () => records(tab), m = Net.meta;
  const line = (e, n, r) => r ? row(e, n, `${r.floor}階・Lv${r.lv}・${r.cause}`, r.score.toLocaleString(), () => histPage(r, back)) : row(e, n, 'まだ記録がありません', '');
  if (tab === 'look') return lookBack(tabs);
  if (!best) { const l = Net.history(); return open([h('h2', {}, '冒険の記録'), tabs, h('p', { className: 'dim' }, 'この端末で 2026年12月30日の更新のあとに遊んだ 冒険です。新しいものから60件まで。'), l.length ? h('div', { className: 'list' }, ...l.map(r => row(r.avatar, `${r.at ? when(r.at) + '　' : ''}${MODE[r.mode]}${r.practice ? '（練習）' : ''}`, `${CLS[r.cls].n}・${r.floor}階で${r.cause}`, r.score.toLocaleString(), () => histPage(r, back)))) : h('p', {}, 'まだありません。冒険をおえると、ここに残ります。'), btns(btn('とじる', close))]); }
  const b = Net.records(), kills = Object.values(m.met).reduce((a, n) => a + Math.max(0, n - 1), 0), v = [['冒険した回数', `${m.runs}回`], ['いちばん深い階', `${m.best}階`], ['制覇した回数', `${m.clearCount}回`], ['たおした数', `${kills.toLocaleString()}匹`], ['仲間にした数', `${m.friends}匹`]];
  open([h('h2', {}, '冒険の記録'), tabs, h('dl', { className: 'facts' }, ...v.flatMap(([a, x]) => [h('dt', {}, a), h('dd', {}, x)])),
    h('h3', {}, '冒険ごとの最高記録'), h('div', { className: 'list' }, ...['normal', 'easy', 'daily', 'week', 'month', 'ura'].map(k => line({ normal: '🏏', easy: '🍙', daily: '🌟', week: '🏅', month: 'かがみのたて', ura: '👾' }[k], MODE[k], b.mode[k]))),
    h('h3', {}, '職業ごとの最高記録'), h('div', { className: 'list' }, ...Object.keys(CLS).map(c => line(CLS[c].e, CLS[c].n, b.cls[c]))), h('h3', {}, '職業の うでまえ'), h('p', { className: 'dim' }, 'その職業で進んだ階の合計で 上がります。今回の更新（2026年12月30日）のあとの冒険から数えます。出発のときの とくてんは、今日・今週・今月のダンジョンでは つきません。'),
    h('div', { className: 'list' }, ...Object.keys(CLS).map(c => { const n = jobPt(c), v = jobLv(n); return row(CLS[c].e, `${CLS[c].n}　うでまえ ${v}`, (v ? `出発のとき：${JOBGET.slice(0, v).join('・')}` : 'まだ これから') + (v < JOB.length ? `／つぎは「${JOBGET[v]}」` : ''), v < JOB.length ? `${n} / ${JOB[v]}階` : `${n}階`); })), btns(btn('とじる', close))]);
}
// ---- 敵と れんしゅう ---- 図鑑の敵1匹と、記録も保存もしない部屋で たたかう
function drillPlay(id, tour) {
  stopAuto(); release(); close(); run = { lesson: 1, drill: id, tour, n: 0, hurt: 0, av: pref.av }; start(drill(id, Date.now() % 1e6, tour && tour.drug));
  $('guide').className = 'dojo'; $('guide').replaceChildren(h('b', {}, tour ? `ボスめぐり ${tour.i + 1} / ${tour.l.length}　「${MON[id].n}」` : `「${MON[id].n}」と れんしゅう`), h('span', {}, MON[id].d + (softBoss(id) ? '（れんしゅうでは、力を おさえています）' : ''))); view.resize(); view.refresh();
}
function drillStep(used, hp0) {
  const s = game.s; s.ft = 1; if (used) { run.n++; run.hurt += Math.max(0, hp0 - s.p.hp); } // 45ターンごとに ふえる敵は出さない
  const win = !s.over && !s.mons.some(m => !m.ally); if (!s.over && !win) return;
  stopAuto(); release(); Snd.play(win ? 'win' : 'trap'); Snd.bgm(null); const id = run.drill, d = MON[id]; if (run.tour) return tourStep(win);
  open([h('div', { className: 'big' }, face(d.e), h('h2', {}, win ? 'れんしゅう できた！' : 'やられちゃった…')), h('p', {}, win ? `${run.n}ターンで たおした。けがは ${run.hurt}。` : `だいじょうぶ、れんしゅうだから なにも なくなりません。${d.d}`), btns(btn('もう一度', () => drillPlay(id), 'go'), btn('図鑑にもどる', drillLeave), btn('タイトルへ', drillQuit))], null);
}
// ボスめぐり: たおしたことのある主と、浅い階から順に つづけて たたかう。くすりは つぎへ もちこす。いちばんの記録だけ、この端末に のこす
const tourList = () => Object.keys(MON).filter(id => MON[id].boss && (Net.meta.met[id] || 0) > 1).sort((a, b) => bossAt(a) - bossAt(b) || a.slice(1) - b.slice(1));
const tourBest = () => { const o = ownLog('dg.boss'); return { n: whole(o.n), t: whole(o.t) }; };
function tourStart() { const l = tourList(); drillPlay(l[0], { l, i: 0, t: 0, drug: { heal: 3, heal2: 2 } }); }
function tourStep(win) {
  const t = run.tour, bag = game.s.p.bag, left = k => bag.filter(i => i.id === k).length, n = t.i + (win ? 1 : 0), next = win && t.l[t.i + 1], d = MON[run.drill]; if (win) t.t += run.n;
  if (next) { const heal2 = Math.min(16, left('heal2') + (softBoss(next) ? 2 : 1)), more = { l: t.l, i: t.i + 1, t: t.t, drug: { heal: Math.min(16 - heal2, left('heal') + 1), heal2 } }; // もちものは 装備と投げる道具の4つを入れて20こまで
    return open([h('div', { className: 'big' }, face(d.e), h('h2', {}, `${d.n}を たおした！`)), h('p', {}, `ここまで ${n}体・${t.t}ターン。体力は 全部もどり、くすりも 少し もらえます。のこった くすりは、合わせて16こまで もちこせます。`), h('p', { className: 'goal' }, `つぎは ${bossAt(next)}階の「${MON[next].n}」`), btns(btn('つぎの主へ', () => drillPlay(next, more), 'go'), btn('ここで おわる', () => tourEnd(n, t.t, t.l.length)))], null); }
  tourEnd(n, t.t, t.l.length);
}
function tourSave(n, turn) { const old = tourBest(), best = n > old.n || n > 0 && n === old.n && turn < old.t; if (best) ownLog('dg.boss', o => { o.n = n; o.t = turn; }); return best; } // 多く たおしたほうが上。同じ数なら、ターンが少ないほうが上
function tourEnd(n, turn, all) {
  const old = tourBest(), best = tourSave(n, turn);
  open([h('h2', {}, n === all ? 'ボスめぐり 全部 たおした！' : 'ボスめぐり おしまい'), h('div', { className: 'score' }, `${n} / ${all}体`), h('p', {}, n ? `${n}体を ${turn}ターンで たおしました。` : `だいじょうぶ、なにも なくなりません。${MON[run.drill].d}`), h('p', { className: 'goal' }, best ? 'いちばんの記録！' : old.n ? `いちばんの記録：${old.n}体・${old.t}ターン` : ''), btns(btn('もう一度', tourStart, 'go'), btn('図鑑にもどる', drillLeave), btn('タイトルへ', drillQuit))], null);
}
// ---- ちょこっと冒険 ---- 3つの階だけ。セーブも 家族ランキングも つかわない。のこすのは 職業ごとの 最高点と やりとげた回数、今日の回の 最高点、とびらの印だけ(端末の中。dg.mini)
const count = v => Number.isFinite(v) ? Math.max(0, Math.min(999999, Math.floor(v))) : 0;
const miniRec = c => { const o = ownLog('dg.mini')[c]; return { best: count(o && o.best), win: count(o && o.win), doors: Object.keys(MDOOR).filter(k => o && Array.isArray(o.doors) && o.doors.includes(k)) }; }; // doors: とおって やりとげた とびら
const miniToday = day => { const o = ownLog('dg.mini').day, ok = !!o && o.d === day; return { best: ok ? count(o.best) : 0, n: ok ? count(o.n) : 0 }; };
const doorCount = () => Object.keys(CLS).reduce((a, c) => a + miniRec(c).doors.length, 0), DOORS = () => Object.keys(CLS).length * Object.keys(MDOOR).length;
const stars = n => '★'.repeat(n);
function miniBox() {
  const c = CLS[pref.cls], r = miniRec(pref.cls);
  open([h('h2', {}, 'ちょこっと冒険'), h('p', {}, '3つの階だけの、5分くらいの冒険です。はじめから 少し強くて、装備と道具も そろっています。3階の奥の 主を たおせば「やりとげた」。'),
    h('p', {}, '1階と 2階の 階段では、2つの とびらから 1つ えらびます。むずかしい とびらほど、点が 高くなります。'),
    h('p', { className: 'goal' }, `${c.n}の きろく：${r.best ? `最高 ${r.best}点・やりとげた ${r.win}回` : 'まだ ありません'}`),
    h('p', { className: 'dim' }, 'たおれても なにも なくなりません。ふつうの冒険の 記録や ランキングにも のこりません。とちゅうで とじると、その回は おわりです（画面を うらにしただけなら、つづきから 遊べます）。'),
    h('div', { className: 'btns modes' }, h('button', { className: 'sp', onclick: dayBox }, '今日の ちょこっと冒険', h('small', {}, `${CLS[miniDay(today()).cls].n}で、みんな 同じ地形。${miniToday(today()).n ? `今日の最高 ${miniToday(today()).best}点` : 'まだ 遊んでいません'}`))),
    btns(btn(`${c.n}で 出発する`, () => miniPlay(), 'go'), btn(`とびら帳　${doorCount()} / ${DOORS()}`, doorBook), btn('もどる', specials), btn('とじる', close))]);
}
function dayBox() { // 同じ日なら だれが どの端末で 遊んでも 同じ職業・同じ地形
  const day = today(), d = miniDay(day), t = miniToday(day);
  open([h('h2', {}, '今日の ちょこっと冒険'), h('p', {}, `今日は ${CLS[d.cls].n}。職業も 地形も、今日は みんな 同じです。なんどでも 遊べて、あすは べつの冒険に かわります。`), h('p', { className: 'goal' }, t.n ? `今日の最高：${t.best}点（${t.n}回 遊んだ）` : '今日は まだ 遊んでいません'),
    h('p', { className: 'dim' }, '点は 今日の最高だけに のります。いちばんの記録や やりとげた回数には はいりません。とびら帳には はいります。おわった後の「挑戦状を 送る」で、家族と 点を くらべられます。'), btns(btn(`${CLS[d.cls].n}で 出発する`, () => day === today() ? miniPlay(d) : dayBox(), 'go'), btn('もどる', miniBox), btn('とじる', close))]);
}
function doorBook() { // 職業ごとに、とおって やりとげた とびら
  open([h('h2', {}, `とびら帳　${doorCount()} / ${DOORS()}`), h('p', { className: 'dim' }, 'とびらを とおって、3階の主を たおすと 印が つきます。1回の冒険で とおる とびらは 2つ。挑戦状と やりなおしの回では つきません。'),
    ...Object.keys(CLS).map(c => { const l = miniRec(c).doors, all = Object.keys(MDOOR); return h('div', { className: 'doors' }, h('b', {}, CLS[c].n, h('small', {}, l.length === all.length ? 'ぜんぶ！' : `${l.length} / ${all.length}`)), h('div', {}, ...all.map(k => { const on = l.includes(k), e = h('span', { className: on ? 'on' : '' }, `${on ? '★' : ''}${MDOOR[k].s}`); e.setAttribute('aria-label', `${MDOOR[k].n}：${on ? 'やりとげた' : 'まだ'}`); e.setAttribute('role', 'img'); return e; }))); }),
    btns(btn('もどる', miniBox, 'go'), btn('とじる', close))]);
}
function miniPlay(dare) { // dare: 挑戦状の { cls, seed, score, name }。同じ職業・同じ地形で はじめる
  const d = dare && dare.seed ? dare : null, cls = d ? d.cls : pref.cls, seed = d ? d.seed : Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  stopAuto(); release(); close(); run = { lesson: 1, mini: { who: whoami(), cls, seed, dare: d && !d.day ? d : null, day: d && d.day || '', doors: [] }, av: pref.av }; start(mini(cls, seed)); miniGuide(); view.resize(); view.refresh();
}
function miniGuide() { const s = game.s, d = MDOOR[s.mini.door]; $('guide').className = 'dojo'; $('guide').replaceChildren(h('b', {}, `${run.mini.dare ? (run.mini.dare.own ? 'やりなおし' : '挑戦状') : run.mini.day ? `${run.mini.day === today() ? '今日の' : 'まえの日の'} ちょこっと冒険` : 'ちょこっと冒険'}　${s.floor} / 3階${d ? `　${d.n}` : ''}`), h('span', {}, `${s.floor < 3 ? '階段を さがそう。' : 'この奥の 主を たおせば やりとげた！'}${run.mini.dare ? `　めざせ ${run.mini.dare.score}点` : ''}`)); }
function doorBox() { // かならず どちらかを えらぶか、この階に のこる
  stopAuto(); release();
  open([h('h2', {}, 'どちらの とびらに する？'), h('div', { className: 'btns modes' }, ...miniDoors(game).map(k => { const d = MDOOR[k]; return h('button', { className: 'sp', onclick: () => { close(); if (act({ t: 'door', id: k }) && run && run.mini) run.mini.doors.push(k); } }, d.n, h('small', {}, `${d.d}。むずかしさ ${stars(d.pt)}`)); })), btns(btn('まだ この階に いる', close))]); guard();
}
function miniStep() { miniGuide(); if (game.s.over) miniEnd(); }
function miniEnd() {
  stopAuto(); release(); const s = game.s, win = !!s.mini.win, sc = miniScore(s), { who, cls, seed, dare, day, doors } = run.mini, old = miniRec(cls), was = miniToday(day), mine = who === whoami(); Snd.play(win ? 'win' : 'over'); Snd.bgm(null);
  const got = win && !dare ? doors.filter((k, i) => !old.doors.includes(k) && doors.indexOf(k) === i) : []; // あたらしく 印が つく とびら
  const newer = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && d > day && d <= today(), late = !!day && newer((ownLog('dg.mini').day || {}).d), when = day === today() ? '今日' : 'その日'; // late: もう つぎの日の記録が ある
  if (mine && !dare) ownLog('dg.mini', o => {
    o[cls] = { best: day ? old.best : Math.max(old.best, sc.total), win: old.win + (win && !day ? 1 : 0), doors: old.doors.concat(got) };
    if (day && !late) o.day = { d: day, best: Math.max(was.best, sc.total), n: was.n + 1 }; // 日付を またいで おわった時も、はじめた日の分
  });
  open([h('h2', {}, win ? 'やりとげた！' : 'ここまで！'), h('div', { className: 'score' }, `${sc.total}点`),
    h('p', {}, win ? '3階の主を たおしました。' : `${s.floor}階で ${s.over.cause}。だいじょうぶ、なにも なくなりません。`),
    h('dl', { className: 'facts' }, ...sc.l.flatMap(([n, v, pt]) => [h('dt', {}, n), h('dd', {}, `${v === '' ? '' : n === 'とびらの むずかしさ' ? `${stars(v) || 'なし'}　` : `${v}　`}+${pt}点`)])),
    dare ? h('p', { className: 'goal' }, `${dareWho(dare)}の ${dare.score}点に ${sc.total > dare.score ? '勝った！' : sc.total === dare.score ? 'ならんだ！' : `あと ${dare.score - sc.total}点`}`, dare.own ? '　おなじ地形の やりなおしなので、いちばんの記録には はいりません。' : '') : h('p', { className: 'goal' }, !mine ? '遊んでいる人が かわったので、この回の記録は のこしません。' : late ? 'つぎの日の冒険を もう 遊んだので、この回の点は のこしません。' : day ? (sc.total > was.best ? `${when}の 最高点！` : `${when}の最高：${was.best}点`) : sc.total > old.best ? `${CLS[cls].n}の いちばんの記録！` : `${CLS[cls].n}の 最高：${old.best}点`, mine && !day ? `　やりとげた ${miniRec(cls).win}回` : ''),
    mine && got.length ? h('p', { className: 'goal' }, `とびら帳に ★：${got.map(k => MDOOR[k].n).join('・')}`) : null,
    btns(btn(day && day !== today() ? '今日の冒険へ' : 'もう一度', () => day ? day === today() ? miniPlay({ cls, seed, day }) : dayBox() : miniPlay(dare), 'go'), Craft ? btn(dare && !dare.own ? 'おかえしを 送る' : '挑戦状を 送る', () => { drillQuit(); dareSend({ cls, seed, score: sc.total }); }) : null, btn('タイトルへ', drillQuit))], null); guard();
}
// ---- 挑戦状 ---- さっき遊んだ「ちょこっと冒険」と 同じ地形・同じ職業の冒険を、リンクで 送る。送られた冒険の結果は、いちばんの記録には いれない(同じ地形を 何度も 遊べるため)
const dareWho = d => d.own ? 'さっき' : d.name ? `${d.name}さん` : 'あいて';
function dareSend(d) {
  const me = whoami(), note = h('p', { role: 'status', className: 'goal' }), box = h('textarea', { className: 'link', readOnly: true, rows: 4 }), old = ownLog('dg.mini').name; box.setAttribute('aria-label', '挑戦状のリンク');
  const name = h('input', { type: 'text', value: Craft.whoName(typeof old === 'string' ? old : ''), maxLength: Craft.WHO, placeholder: 'なくても 送れます', autocomplete: 'off', oninput: () => paint() });
  const url = () => `${location.origin}${location.pathname}#c=${Craft.dareCode({ ...d, name: name.value })}`, paint = () => { box.value = url(); note.textContent = ''; };
  const keep = () => { if (me === whoami()) ownLog('dg.mini', o => { o.name = Craft.whoName(name.value); }); }, copy = () => { keep(); const no = () => { box.focus(); box.select(); note.textContent = 'うえの文字を 長押しして コピーしてください。'; }; if (!navigator.clipboard) return no(); navigator.clipboard.writeText(url()).then(() => { note.textContent = 'コピーしました。'; }, no); };
  paint();
  open([head('てがみ', '挑戦状を 送る'), h('p', {}, `${CLS[d.cls].n}で ${d.score}点。うけとった人は、同じ地形・同じ職業の「ちょこっと冒険」で この点に いどみます。`), h('label', { className: 'craft-name' }, `あなたの名前（${Craft.WHO}文字まで）`, name), box, h('p', { className: 'dim' }, 'リンクに 入っているのは、職業・地形の番号・点・名前だけです。'), note,
    btns(btn('コピーする', copy, 'go'), navigator.share ? btn('共有する', () => { keep(); navigator.share({ title: '我が家ダンジョンの挑戦状', url: url() }).catch(() => {}); }) : null, btn('この冒険を もう一度', () => miniPlay({ ...d, name: '', own: 1 })), btn('とじる', close))], null); guard(); // 窓の外を さわっても 閉じない(閉じると もう 送れないため)
}
function dareGot(code) { // 送られてきたリンク
  const d = Craft.dareOpen(code);
  if (!d) return open([h('h2', {}, 'ひらけませんでした'), h('p', {}, '挑戦状のリンクが とちゅうで 切れているか、こわれています。もう一度 送ってもらってください。'), btns(btn('とじる', close))]);
  open([head('てがみ', '挑戦状が とどきました'), h('div', { className: 'score' }, `${d.score}点`), h('p', {}, `${d.name ? `${d.name}さんから。` : ''}${CLS[d.cls].n}の「ちょこっと冒険」です。3つの階だけ、5分くらい。同じ地形で この点に いどもう。`), h('p', { className: 'dim' }, 'なんどでも いどめます。たおれても なにも なくなりません。この冒険は、あなたの いちばんの記録や ランキングには のりません。'), btns(btn(`${CLS[d.cls].n}で いどむ`, () => miniPlay(d), 'go'), btn('とじる', close))]);
}
function drillQuit() { if (game) game.s.over = null; toTitle(); }
function drillLeave() { const id = run.drill; if (run.tour) tourSave(run.tour.i, run.tour.t); // とちゅうで やめても、たおした分は のこす
  drillQuit(); dex(undefined, id); return true; }
function dex(tab, at, back) { // at: ひらいた後に、この敵のページを出す。back: そのページから「さがした所へ」もどる
  const m = Net.meta, s = game ? game.s : { met: {}, got: {} }, mon = tab !== 'item', now = (k, id) => !!((m[k] || {})[id] || (s[k + 's'] || {})[id]);
  const end = () => [back ? btn('さがした所へ もどる', back, 'go') : null, btn('とじる', close)], to = t => () => dex(t, undefined, back);
  const tabs = h('div', { className: 'tabs five' }, btn('モンスター', to(), !tab ? 'sel' : ''), btn('道具', to('item'), tab === 'item' ? 'sel' : ''), btn('スタンプ', to('stamp'), tab === 'stamp' ? 'sel' : ''), btn('コンビ', to('combo'), tab === 'combo' ? 'sel' : ''), btn('おもいで', to('memo'), tab === 'memo' ? 'sel' : ''), btn('季節', to('sea'), tab === 'sea' ? 'sel' : ''));
  if (tab === 'sea') { // 季節のたからもの。いまの季節をいちばん上に
    const sn = seasonOf(today()), got = k => !!((m.sea || {})[k] || (s.sea || {})[k]), all = SEASON.flatMap(a => seaKeys(a.id)), l = SEASON.slice().sort((a, b) => (b === sn) - (a === sn));
    return open([h('h2', {}, `季節のたからもの　${all.filter(got).length} / ${all.length}`), tabs, h('p', { className: 'dim' }, 'その季節の間に「ふつう・やさしい・うら」の冒険をすると、ダンジョンの2階から先で つつみが見つかります。1つの季節に3つずつ。来年も また集められます。'),
      h('div', { className: 'list' }, ...l.map(a => { const ks = seaKeys(a.id), n = ks.filter(got).length, d = v => +v.slice(0, 2) + '/' + +v.slice(3), r = row(n ? 'きせつ' : '❔', a.n + (a === sn ? '（いま）' : ''), ks.map((k, i) => got(k) ? SEAITEM[a.id][i] : '？？？').join('・'), `${n} / 3`); r.querySelector('.m').append(h('small', { className: 'where' }, `${d(a.from)}〜${d(a.to)}`)); if (!n) r.classList.add('yet'); return r; })), btns(...end())], back);
  }
  if (tab === 'combo') { // 見つけたコンビ。まだのものは ヒントだけ
    const ok = COMBO.filter(c => now('combo', c.id));
    return open([h('h2', {}, `仲間のコンビ　${ok.length} / ${COMBO.length}`), tabs, h('p', { className: 'dim' }, 'つぎの なかまのうち、ちがう2匹が いっしょにいると コンビになります。'),
      h('div', { className: 'list' }, ...COMBO.map(c => { const got = now('combo', c.id), r = row(got ? MON[c.m[0]].e : '❔', got ? c.n : '？？？', got ? `${c.m.map(k => MON[k].n).join('・')}` : `ヒント：${c.h}`, ''); if (got) r.querySelector('.m').append(h('small', { className: 'where' }, COMBO_K[c.k])); else r.classList.add('yet'); return r; })), btns(...end())], back);
  }
  if (tab === 'memo') { // おもいでのかけら
    const ok = MEMO.filter(c => now('memo', c.id));
    return open([h('h2', {}, `おもいでのかけら　${ok.length} / ${MEMO.length}`), tabs, h('p', { className: 'dim' }, 'ダンジョンの2階から先で 見つかります。ひろうたびに、つぎの話が読めます。'),
      h('div', { className: 'list' }, ...MEMO.map((c, i) => { const got = now('memo', c.id), r = row(got ? 'かけら' : '❔', `${i + 1}. ${got ? c.n : '？？？'}`, got ? 'タップして もう一度読む' : `${c.lo}階から先で見つかる`, '', got ? () => memoTalk(c.id, to('memo')) : undefined); if (!got) r.classList.add('yet'); return r; })), btns(...end())], back);
  }
  if (tab === 'stamp') {
    const l = stampsOf(m);
    return open([h('h2', {}, `スタンプ帳　${l.filter(a => a.ok).length} / ${STAMP.length}`), tabs, h('p', { className: 'dim' }, '冒険をおえると、これまでの分も合わせてスタンプが押されます。'),
      ...(line => [fold('もうすこしの スタンプ', `${l.length - l.filter(a => a.ok).length}`, l.filter(a => !a.ok).sort((a, b) => b.now / b.v - a.now / a.v).map(line), true), fold('おされた スタンプ', `${l.filter(a => a.ok).length}`, l.filter(a => a.ok).map(line), !l.some(a => !a.ok))])(a => { const r = row(a.ok ? a.e : '❔', a.n, a.d, a.ok ? '達成！' : `${a.now} / ${a.v}`); if (!a.ok) r.classList.add('yet'); return r; }), btns(...end())], back);
  }
  const ids = mon ? Object.keys(MON) : Object.keys(ITEM), src = mon ? 'met' : 'got', has = id => (m[src][id] || 0) || s[src][id];
  const kills = id => Math.max(0, (m.met[id] || 0) - 1) + Math.max(0, (s.met[id] || 0) - 1);
  const page = (id, back) => { // くわしいページ。たおした数がふえると、わかることもふえる
    const d = MON[id], n = kills(id), k = palOf(id), f = firstMet(id), v = [], add = (a, b) => v.push(h('dt', {}, a), h('dd', {}, b));
    const lit = !!((m.shine || {})[id] || (s.shine || {})[id]); if (!d.egg) add('たおした数', n + '匹'); add('いる場所', whereOf(id)); if (f) add('はじめて', `${f}階で会った`);
    const q = (x, l) => l[l.findIndex(a => x < a[0])][1];
    if (id !== 'dog' && id !== 'doodle' && !d.egg) { add('強さ', n >= 1 ? `体力 ${q(d.hp, [[20, '少ない'], [50, 'ふつう'], [100, '多い'], [1e9, 'とても多い']])}・攻撃 ${q(d.at, [[9, '弱い'], [20, 'ふつう'], [32, '強い'], [1e9, 'とても強い']])}・守り ${q(d.df, [[3, 'やわらかい'], [9, 'ふつう'], [1e9, 'かたい']])}` : '1匹たおすと わかる'); add('はやさ', d.sp > 1 ? '1ターンに2回うごく' : d.sp < 1 ? '2ターンに1回うごく' : 'ふつう'); }
    if (!d.boss && !d.rare && d.lo) add('きらきら', lit ? '見つけた！' : 'まだ 会っていない');
    if (!d.boss && id !== 'doodle') add('仲間になると', d.ab === 'flee' ? '仲間には ならない' : id !== 'dog' && !d.egg && n < 3 ? `あと${3 - n}匹たおすと わかる` : k ? `特技「${k.n}」：${k.d}` : 'まっすぐ たたかってくれる');
    const boss = d.boss && !game, tour = boss && tourList().length > 1 && n; if (boss && !n) add('れんしゅう', '1回 たおすと できる'); if (tour && tourBest().n) add('ボスめぐり', `いちばんの記録 ${tourBest().n}体・${tourBest().t}ターン`);
    open([h('div', { className: 'big' }, face(d.e), lit ? face(DungeonSprites.shine(d.e)) : null, h('h2', {}, d.n)), h('p', {}, d.d), h('dl', { className: 'facts' }, ...v), btns(back ? btn('さがした所へ もどる', back, 'go') : btn('図鑑にもどる', () => dex(), 'go'), !game && canDrill(id) && (!d.boss || n) ? btn(d.boss ? 'この主と れんしゅうする' : 'この敵と れんしゅうする', () => drillPlay(id)) : null, tour ? btn(`ボスめぐり（${tourList().length}体と つづけて）`, tourStart) : null, btn('とじる', close))], back || (() => dex()));
  };
  if (at && Object.hasOwn(MON, at)) return page(at, back);
  const shines = Object.keys(MON).filter(id => (m.shine || {})[id] || (s.shine || {})[id]).length;
  const now0 = game ? zoneNow() : 0, groups = mon ? ZONE.map((z, i) => [z, ids.filter(id => (MON[id].boss ? zone(bossAt(id)) : zone(MON[id].lo || 1)) === i), i === now0]) : ORDER.map((t, i) => [TYPE[t], ids.filter(id => ITEM[id].t === t), !i]);
  open([h('h2', {}, `図鑑　${ids.filter(has).length} / ${ids.length}`), tabs, mon ? h('p', { className: 'dim' }, `きらきら ${shines}種類。場所を おすと ひらきます。名前を おすと くわしく見られます。`) : null,
    ...groups.map(([t, l, on]) => { const k = (mon ? 'm' : 'i') + t, d = fold(t, `${l.filter(has).length} / ${l.length}`, l.map(id => { const d = mon ? MON[id] : ITEM[id]; if (!has(id)) { const r = row('❔', '？？？', mon ? `出る階：${whereOf(id)}` : ''); if (mon) r.classList.add('yet'); return r; } const r = row(d.e, d.n, d.d || [`${TYPE[d.t]}・強さ ${d.v}`, ...(d.ab || []).map(a => ABN[a])].join('・'), mon && kills(id) ? kills(id) + '匹' : '', mon ? () => page(id, back) : undefined); if (mon) r.querySelector('.m').append(h('small', { className: 'where' }, `出る階：${whereOf(id)}${(m.shine || {})[id] || (s.shine || {})[id] ? '・きらきらも見つけた' : ''}`)); return r; }), k in dexOpen ? dexOpen[k] : on); d.querySelector('summary').onclick = () => { dexOpen[k] = !d.open; }; return d; }), btns(!game && Zukan && !back ? btn(`図鑑クイズ${toyBest('zukan') ? `（${Math.min(toyBest('zukan'), Zukan.LEN)} / ${Zukan.LEN}）` : ''}`, () => { zukan(tab); guard(); }) : null, ...end())], back);
}
// ---- 図鑑クイズ ---- 見つけた敵と道具だけから 出す。いちばん多く できた数を のこす(dg.toy の zukan)
const Zukan = typeof DungeonZukan === 'undefined' ? null : DungeonZukan;
function zukan(tab) {
  const me = ++toyN, me2 = whoami(), m = Net.meta, seen = o => Object.keys(o || {}).filter(k => o[k]), p = Zukan.pool(seen(m.met), seen(m.got), MON, ITEM), back = () => { toyN++; dex(tab); guard(); };
  if (p.length < Zukan.LEN) return open([h('h2', {}, '図鑑クイズ'), h('p', {}, '図鑑の説明を読んで、だれの ことか、なんの 道具か あてる クイズです。'), h('p', { className: 'goal' }, `図鑑が もう少し ふえると あそべます。（あと ${Zukan.LEN - p.length}しゅるいより 少し多く 見つけよう）`), btns(btn('図鑑にもどる', back, 'go'))], back);
  const l = Zukan.ask(p), name = (q, id) => (q.item ? ITEM : MON)[id].n; let at = 0, hit = 0, done = false;
  const info = h('p', { role: 'status', tabIndex: -1 }), text = h('p', { className: 'zq', id: 'zq', tabIndex: -1 }), list = h('div', { className: 'btns two names' }), foot = h('div', {});
  const show = () => { const q = l[at]; done = false; info.textContent = `${at + 1} / ${Zukan.LEN}問目　${q.item ? 'なんの 道具？' : 'これは だれ？'}　せいかい ${hit}`; text.replaceChildren(q.text); list.replaceChildren(...q.list.map((id, i) => btn(name(q, id), () => pick(i)))); foot.replaceChildren(h('div', { className: 'btns two' }, h('span', {}), btn('やめる', back))); $('box').scrollTop = 0; if (at) text.focus({ preventScroll: true }); }; // つぎの問題文へ うつる(読み上げで 問題が 読まれるように)
  const pick = i => { if (done || me !== toyN) return; const q = l[at], yes = i === q.ans; done = true; if (yes) hit++; at++; Snd.play(yes ? 'friend' : 'trap');
    [...list.children].forEach((b, k) => { b.disabled = true; if (k === q.ans) { b.className = 'yes'; b.setAttribute('aria-label', `${b.textContent}：せいかい`); } else if (k === i) { b.className = 'no'; b.setAttribute('aria-label', `${b.textContent}：ちがう`); } });
    info.textContent = `${yes ? 'せいかい！' : 'ざんねん。'} 「${name(q, q.id)}」でした。　せいかい ${hit} / ${at}`; text.replaceChildren(face((q.item ? ITEM : MON)[q.id].e), ' ', q.text);
    if (at < Zukan.LEN) foot.replaceChildren(h('p', { className: 'zr', ariaHidden: 'true' }, yes ? 'せいかい！' : `ざんねん。「${name(q, q.id)}」`), h('div', { className: 'btns two' }, btn('つぎの 問題', () => { show(); guard(); }, 'go'), btn('やめる', back)));
    else { const say = `おしまい！ ${hit}問 せいかい。${hit === Zukan.LEN ? '図鑑はかせだ！' : ''}`; foot.replaceChildren(me2 === whoami() ? toyDone('zukan', hit, (a, b) => a > b, say) : h('p', { className: 'goal', role: 'status' }, say, '　遊んでいる人が かわったので、記録は しませんでした。'), h('div', { className: 'btns two' }, btn('もう一度', () => zukan(tab), 'go'), btn('図鑑にもどる', back))); }
    foot.querySelector('button').focus({ preventScroll: true }); if (foot.scrollIntoView) foot.scrollIntoView({ block: 'nearest' }); guard(); };
  open([h('h2', {}, '図鑑クイズ'), info, text, list, foot], null); show(); guard();
}
// 遊び方は章に分けて、知りたいところだけ読めるようにする
const HELP = [
  ['🌂', 'はじめに', '5つだけ おぼえれば 遊べます', [
    ['順番にうごく', '自分が1回動くと、敵も1回動きます。止まっている間は誰も動かないので、ゆっくり考えて大丈夫。'],
    ['歩く・たたかう', '矢印ボタンか、地図をタップ。敵のいる方向へ進むと攻撃します。遠くをタップするとそこまで歩き、地図の上で指をすべらせても歩けます。'],
    ['たんけん', '自動で見てまわり、敵を見つけると止まります。見おわった階で もう一度おすと、階段まで歩きます。'],
    ['困ったら', '囲まれたら通路に下がって1匹ずつ。まんなかの●は足ぶみで、体力が少しずつ回復します。体力が半分より少ないと、「もちもの」の一番上に「いそいで回復」が出ます。知りたいことは、遊び方の もくじの「ことばで さがす」に 言葉を 入れると 見つけられます。'],
    ['たおれたら', 'レベルも道具もなくなり、最初からです。図鑑や新しい職業、村のものは残ります。とちゅうでやめても、続きから遊べます。']]],
  ['⚔️', 'たたかいと道具', 'じゅもん・草・杖・ボス', [
    ['じゅもん', 'レベルが上がると覚えます。覚えるじゅもんは職業ごとにちがいます。MPは歩いていると少しずつ戻ります。'],
    ['正体のわからない道具', 'あやしい草や杖は、元気なうちに試しておくと安心です。巻物は「しきべつの巻物」で全部わかります。'],
    ['装備', 'もちもので「いまより +3」のように、今の装備とくらべられます。'],
    ['「ダメ」の はんこ', 'ハンコまじんに はんこを おされた道具は、しばらく使えません。時間がたつと きえます。'],
    ['ボス', '5階ごとにボスがいます。5階・10階・20階では、ときどき ちがう主が まっています。床が赤くなったら大わざの合図。赤くない床へ逃げましょう。たおすと「ひらめき」を3つの中から1つえらべます。'],
    ['長押し', '気になる場所や敵を長押しすると、説明が出ます。'],
    ['敵と れんしゅう', 'タイトルの「図鑑」で、会ったことのある敵の名前を おすと、その敵1匹と れんしゅうできます。たおれても なにも なくならず、記録にも のこりません。5階ごとの主とは、1回 たおすと れんしゅうできます。'],
    ['ふりかえり', 'タイトルの「冒険の記録」にあります。よく やられる相手や あぶない階が わかります。相手の名前を おすと、図鑑の せつめいが 出ます。'],
    ['ぼうけん 絵日記', '冒険が おわると、その冒険の 絵日記が できます。「冒険の記録」の「冒険の履歴」で 1件を えらぶと 読めます。ひとこと（20文字まで）を 書いたり、はんこを 1つ おしたりできます。書いたものは この端末の中だけに のこり、家族には 送りません。'],
    ['ボスめぐり', 'たおした主が 2体になると、図鑑の 主のページに 出ます。浅い階の主から順に、つづけて たたかいます。体力は 1体ごとに 全部もどります。いちばんの記録だけ、この端末に のこります。']]],
  ['⚔️', '職業', '8つの職業と うでまえ', [
    ...Object.values(CLS).map(c => [c.n, c.d + '。' + (c.un ? `（${c.un}と使える）` : '')]),
    ['おんがくかの 4拍子', '1回うごくたびに 拍が進みます。画面の上に「♪つぎは強い！」と出たときに たたくと、大きなダメージ。足ぶみや移動でも 拍は進むので、タイミングを合わせましょう。'],
    ['えかきの 床ぬり', 'じゅもんで 床に お花・水・しげみなどを 描きます。色のついた床の上に いる間は「色の力」が はたらき、攻撃と守備が 上がります。もとからある 水たまりや お花でも だいじょうぶ。'],
    ['てじなしの トランプ', 'たたくたびに トランプが1枚めくれます。スペードは 大きなダメージ、ハートは 回復、ダイヤは お金、クラブは 敵が目をまわします。つぎのマークは 画面の上に いつも出ています。4枚で ひとまわり するので、順番を おぼえて つかいましょう。'],
    ['うでまえ', 'その職業で進んだ階の合計で上がり、出発のときに とくをします。「冒険の記録」で見られます。']]],
  ['🐶', 'なかま', '仲間にする・なでる・コンビ', [
    ['仲間にする', '弱らせた敵に、なかまクッキーを投げると仲間になることがあります。敵だったときの特技で助けてくれます。'],
    ['まいごの子', 'たまごのカラをかぶった子に 食べものをあげると、仲間になってくれます。'],
    ['なつき', 'メニューの「仲間のようす」で、1つの階で1回なでられます。ハート3つになると、村の牧場から いっしょに出発できます。ときどき、道具を ひろってきてくれます。'],
    ['きらきらモンスター', 'ときどき、色のちがう きらきらした子が います。強いけれど、たおすと お金と道具を かならず落とします。クッキーで 仲間にもできます。'],
    ['かざりとコンビ', '見つけた「かざり」をもたせると強くなります。相性のいい2匹は「コンビ」になって、いいことが起きます。'], ['なかま うでくらべ', '村の なかま牧場で、仲間が 3種類いると あそべます。「たたかう」は ためる相手に、「ちからをためる」は まもる相手に、「まもる」は たたかう相手に 強いです。「まもる」は つづけて 2回は 出せません（相手も 同じ）。「ひとやすみ」は 体力が 満タンの時は つかえません。相手の ようすを よく読んで えらびましょう。とくぎは 1匹 1回。負けても なにも なくなりません。']]],
  ['🎁', 'ダンジョンの中', '宝箱・ふしぎな部屋・地形', [
    ['宝箱と旅人', '宝箱は、体当たりであけます。頭に「！」が出ている旅人は、たのみごとを聞くとお礼をくれます。'],
    ['ふしぎな部屋', 'うらない師・ねがいの井戸・ためしの鐘・おじぞうさま・ものしり石像・ガチャガチャ・わらしべさん・3つのとびら・ふしぎなてんびん・カギの宝箱・おみくじ箱・かくれんぼの子・じゅもんの本だな・たまごの す・ひみつの すごろく・えんにちの しゃてき・タイムカプセル・いしおし・しりとり ようせい・ひかる タイル・もじならべの 石板。体当たりで話しかけて、どうするか選びましょう。'],
    ['カギの宝箱', '頭の上に カギが 見える敵を たおすと、あけられるようになります。いい道具と お金が 入っています。'],
    ['かくれんぼの子', '「もういいよー！」の声がした ほうを さがしましょう。150ターンのうちに 見つけると、いい道具が もらえます。まにあわなくても、わるいことは おきません。'],
    ['じゅもんの本だな', 'ほかの職業の じゅもんを 1つ おぼえられます。その冒険の間だけ 使えます。'],
    ['ふしぎな たまご', '3つの色から 1つえらんで つれていきます。階を 3つ おりると かえって、仲間になります。赤は たたかう子、青は なおしてくれる子、黄色は 道具を あつめる子。あたためている間に また「たまごの す」を見つけたら、わらで あたためると 1階ぶん はやく かえります（あと1階より へりません）。'],
    ['ひみつの すごろく', 'サイコロを 4回まで ふって、上がりを 目ざします。小さいサイコロは 1〜3、大きいサイコロは 2〜6。とまりたいマスを 見て えらびましょう。上がれば いい道具、とどかなくても 少し お金が もらえます。'],
    ['えんにちの しゃてき', 'コルクは 3つ。大きい まとは よく当たって お金、ふつうの まとは 半分くらい当たって おやつや草、小さい まとは なかなか当たらないけれど とっておきの道具。どれを ねらうか、1つずつ えらべます。'],
    ['タイムカプセル', '持ちものを 1つ うめると、4つ 階を おりたときに いいものに なって とどきます。装備は つよさ +3、杖は 使える回数 +4、矢などは 数が2倍（99こまで）、指輪と かざりは おまけつき、ほかは 2つに なります。とどくまでは 使えず、その前に 冒険が終わると もどりません。'],
    ['じゃんけんマン', '頭の上に いまの手が 出ます。じかに たたくのは グー、道具を 投げたり 使ったりは チョキ、じゅもんは パー。勝てば 大ダメージ、負けると 半分です。手は 3ターンごとに かわります。'],
    ['いしおしの 部屋', '大きな石に 体当たりすると、1マス うごきます。床に 光っている もようの上まで はこぶと ごほうび。少ない回数で できると、お金も もらえます。うごかせなくなったら、もとの場所に もどせます。'],
    ['ひかる タイルと もじならべ', 'ひかる タイルは、ふんだ所と 上下左右の 明かりが 入れかわります。9まい ぜんぶ 光らせると いいものが もらえます。もじならべの 石板は、ばらばらの 文字を ならべて 言葉に もどします。まちがえられるのは 2回までです。'],
    ['しりとり ようせい', 'お題の さいごの文字から はじまる 言葉を えらびます。3つ つづくと いいものが もらえます。「ん」で おわる言葉には 気をつけて。'],
    ['まぜまぜなべ', '草・巻物・食べものを2つまぜて、べつの物に変えられます。やくそうを2つで 大やくそう。'],
    ['水・ようがん・しげみ', '水の中では炎が弱く、かみなりが強くなります。ようがんは ふむと熱いので、よけて歩きましょう。しげみに入ると、遠くの敵にねらわれません。'],
    ['こおりの床', '矢印で のると、まっすぐ すべります。「たんけん」や、行きたい場所のタップで歩くと すべりません。'],
    ['砂ば', 'その場で 足ぶみ（●）すると ほれます。お金や道具が 出ることがあります。1つの砂で1回だけ。'],
    ['おもいでのかけら・季節のつつみ', 'かけらを ひろうと、この家の思い出が 1話ずつ読めます。つつみからは、その季節だけの たからものが 出ます。どちらも図鑑で見られます。']]],
  ['🏅', '冒険の種類と村', 'とくべつダンジョン・畑・あそび小屋', [
    ['ふつうの冒険・やさしい冒険', 'どちらも 15階の大魔王を たおすのが 目標です。その先には「うらの世界」が 続きます。やさしい冒険は、敵が弱めで、道具の名前が はじめからわかります。'],
    ['今日のダンジョン', '家族みんな同じ地形で勝負。記録は1日1回、そのあとは練習できます。'],
    ['今週・今月のとくべつ', '週と月で 条件がかわります。何度でも挑戦でき、いちばん良い記録が 順位にのります。'],
    ['うらの冒険', '15階の大魔王をたおすと、16階から始まる「うらの冒険」で遊べます。21階から「ゆめの我が家」、31階から「おもいでの我が家」、41階から「これからの我が家」。'],
    ['ちょこっと冒険', 'タイトルの「とくべつな冒険」にあります。3つの階だけで、5分くらい。階段で 2つの とびらから えらびながら、3階の奥の 主を めざします。たおれても なにも なくならず、家族ランキングにも のこりません。職業ごとの 最高点と やりとげた回数、今日の最高点、とびらの印だけが、この端末に のこります。とちゅうで とじると、その回は おわりです。おわった後の「挑戦状を 送る」で、同じ地形の冒険を 家族に リンクで 送れます。「今日の ちょこっと冒険」は、その日は みんな 同じ職業・同じ地形です。「とびら帳」には、とおって やりとげた とびらが 職業ごとに のこります。'],
    ['村の畑', 'たねをまくと、日がたつと みのります。水をやった日は 1日はやく育ちます。とれた作物は、冒険に1つ持っていけます。'],
    ['あそび小屋', '絵あわせ・ほこりたたき・おとまね・かげあて・まちがいさがし・おみせやさん・ならび あて・にもつはこびが遊べます。まちがいさがしは、左と右の絵で ちがう所を 3つずつ さがします（6組・時間の制限なし）。4組目からは、さかさまの子も います。1回も まちがえず、てがかりも 見ないで できた組の数が 記録に なります。おみせやさんは、お買い物の お金を ぴったり 出したり、おつりを わたしたりする 計算の遊びです（むずかしさ3つ・時間の制限なし）。ならび あては、かくれた なかまの ならびを 手がかりで 当てます。◎は 場所も ぴったり、△は いるけれど 場所が ちがう数です（むずかしさ3つ・当てるまでの 回数が 記録）。にもつはこびは、たるを おして 目じるしへ はこぶ パズルです（24問・時間の制限なし）。かげあては、まっ黒な かげを見て 4つの名前から えらびます（10問）。6問目からは 上はんぶんだけの かげです。1日1回、つぎの冒険の おこづかいが もらえます。'],
    ['めいろ工房', 'あそび小屋から 入れます。マスを おして かべを おき、じぶんの めいろを 作ります（大きさは 3つ。なぞっても おけます）。スタートと ゴールも うごかせます。「おまかせ」で 自動で 作ることも できます。遊ぶ時は ボタン・キーボード・盤を なぞって 歩きます。道が つながっている めいろは 6つまで のこせて、リンクで 家族に 送れます。のこした めいろは この端末の中だけです。おこづかいは ありません。'],
    ['なかまナンプレ', 'あそび小屋から 入れます。たて・よこ・太い わくの中に、同じ子が 1人ずつ 入るように うめる 数独（ナンプレ）です。大きさは 4×4・6×6・9×9の 3つで、問題は 毎回 新しく 作ります（答えは 1つ）。マスを えらんで 下の子を おします。数字に 切りかえることも できます。「メモ」「1つ もどす」「ヒント」が 使えて、「まちがい知らせ」は オフに できます。とちゅうは 大きさごとに のこります。解いた数と いちばん早い時間は この端末の中だけです（ヒントを 使った回の 時間は 記録に なりません）。おこづかいは ありません。'],
    ['なかま すごろく', 'あそび小屋から 入れます。1台を まわして 2〜4人で あそぶ すごろくです（コンピュータも 入れます。1人は 人が あそびます）。コマは なかまの 絵で、はじめの6ぴきと 会った なかまから えらびます。名前も つけられます。コースは みじかい・ながいの 2つ。分かれ道では ちかみちか まわりみちを えらびます。すすむ・もどる・1回休み・もう1回の マスのほか、お題マスでは お題を やってみましょう（できたら 1マス すすむ。パスしても だいじょうぶ）。ゴールは ぴったりで なくても 入れます。とちゅうは 自動で のこります。名前と とちゅうは この端末の中だけです。おこづかいは ありません。'],
    ['ぬりえ', 'あそび小屋から 入れます。会った敵と はじめの6ぴきの 絵に、12色で 色を ぬれます。おすと つながった場所が ぬれて、「1ドットずつ」にも 切りかえられます。キーボードは 矢印で うごいて Enter で ぬります。できた絵は 12まいまで のこせて、「しゃしんに のこす」で 画像に できます。作りかけは 1まい のこります。絵は この端末の中だけです。おこづかいは ありません。'],
    ['図鑑クイズ', 'タイトルの「記録・図鑑」から 図鑑を ひらいて、モンスターか 道具の ページの いちばん下に あります。説明を読んで、だれの ことか、なんの 道具か 4つの名前から えらびます（10問）。出るのは、見つけた敵と道具だけです（武器と たては 出ません）。図鑑が ふえるほど、いろいろな問題が 出ます。さいごまで 遊ぶと、あそび小屋と おなじ 1日1回の おこづかいが もらえます。'],
    ['オルゴール', 'あそび小屋から 入れます。「きく」では ゲームの曲を えらんで 聞けます（行ったことのない 場所の曲は、行くと 聞けます）。「つくる」では、16こま × 音8つの マスを おして じぶんの曲を 作ります（1こまに 音は 2つまで）。音色と はやさは 3つずつ。「おまかせ」で きれいな曲を 作ってもらうことも できます。題名を つけて 6曲まで のこせて、リンクで 家族に 送れます。のこした曲は この端末の中だけです。BGMが オフの時は 音が出ません。おこづかいは ありません。'],
    ['ちえの道場', 'あそび小屋から 入れます。決まった手数で とく問題です。くじ運は なし。はじめて とけると「おれい券」が 1まい もらえます。'],
    ['道場の問題を つくる', 'ちえの道場の 窓から つくれます。かべ・主人公・階段・敵・道具を 置いて、「ためす」で じぶんで とけたら、20問まで のこせて、リンクで 家族に 送れます。リンクに 入るのは 問題と 名前だけです。'],
    ['ゆうびんポスト', '毎日 3通の おねがいが とどきます。その日に おえた冒険の 合計で かなうと、「おれい券」が もらえます。'],
    ['じぶんの部屋', 'おれい券で 家具を もらって、すきな場所に かざれます。主をたおすと ぬいぐるみも ふえます。ポストか、村の我が家から 入れます。'],
    ['鍛冶屋・占い・つり・宿屋', '持ち帰ったお金の合計で、鍛冶屋が装備を強くしてくれます。占いは1日1回。つりは池で。宿屋のごちそうは スタンプの数で増えます。']]],
];
function help(n, q, back) { // back: さがした所から ページを ぜんぶ読んでいる時の もどり先
  const c = HELP[n], again = btn('はじめての練習をする', () => { close(); lesson(); });
  if (!c) { const intro = h('p', {}, '自分が1回動くと、敵も1回動きます。あわてなくて 大丈夫。知りたいところを えらんでください。'), toc = h('div', { className: 'list' }, ...HELP.map((a, i) => row(a[0], a[1], a[2], '', () => help(i)))), sg = Sagasu ? searchBox(q, [intro, toc]) : null;
    open([h('h2', {}, '遊び方'), intro, sg && sg.el, toc, btns(game ? null : again, btn('とじる', close, 'go'))]); if (sg) { sg.draw(); redo = sg.draw; } return sg && sg.focusOn; }
  open([head(c[0], c[1]), ...c[3].flatMap(([a, b]) => [h('h3', {}, a), h('p', {}, b)]), btns(back ? btn('さがした所へ もどる', back, 'go') : null, HELP[n + 1] ? btn(`つぎ：${HELP[n + 1][1]}`, () => help(n + 1, undefined, back)) : null, btn('遊び方の もくじ', () => help()), btn('とじる', close, back ? '' : 'go'))], back || (() => help()));
}
// ---- ことばで さがす ---- 遊び方の もくじの上。言葉は 保存しない
const Sagasu = typeof DungeonSagasu === 'undefined' ? null : DungeonSagasu;
function searchList() { // いま 見せてよいものだけ(見つけた敵と道具は 図鑑と、職業は 職業の窓と 同じ決まり)
  const m = Net.meta, s = game ? game.s : {}, seen = (a, b) => [a, b].flatMap(o => Object.keys(o || {}).filter(k => o[k])), spell = new Set(game && s.rpg ? game.spells() : []);
  for (const r of Net.history()) if (r.mode !== 'week' && r.mode !== 'month' && Object.hasOwn(CLS, r.cls)) for (const [lv, id] of CLS[r.cls].sp) if (lv <= r.lv) spell.add(id); // これまでの冒険で 覚えた じゅもん。今週・今月のとくべつは じゅもんが 使えない回が あるので 数えない
  return Sagasu.index({ HELP, MON, ITEM, SPELL, CLS, TYPE, ABN }, { met: seen(m.met, s.met), got: seen(m.got, s.got), spell, jobs: Object.keys(CLS).map(id => ({ id, ok: unlocked(id), note: unlocked(id) ? '' : `${CLS[id].un}と使える${progress(id)}` })) });
}
const marked = l => l.map(([t, on]) => on ? h('mark', {}, t) : t);
function searchBox(q, hide) {
  const input = h('input', { type: 'search', maxLength: 40, value: q || '', placeholder: 'れい：ボス、ごはん', autocomplete: 'off', enterKeyHint: 'search' }), say = h('p', { role: 'status', className: 'ssay' }), out = h('div', { className: 'shits' }), el = h('div', { className: 'sagasu' }, h('label', {}, 'ことばで さがす', input), say, out);
  let shown = '';
  const focusOn = k => { const b = [...out.querySelectorAll('button')].find(b => b.dataset.k === k); if (b) b.focus({ preventScroll: true }); };
  const draw = () => {
    const on = !!input.value.trim(); el.classList.toggle('on', on); for (const e of hide) e.hidden = on;
    if (!on) { say.textContent = shown = ''; return out.replaceChildren(); }
    const r = Sagasu.find(searchList(), input.value), more = r.total - r.list.length, sig = JSON.stringify([input.value, r.total, r.list.map(x => [x.kind, x.id, x.e, x.name, x.label, x.text])]);
    if (sig === shown) return; shown = sig; // 記録が 届いても 中身が 同じなら、作り直さない
    const at = out.contains(document.activeElement) ? document.activeElement.dataset.k : '', keyed = (b, k) => { b.dataset.k = k; return b; };
    const text = r.total ? `${r.total}件 みつかったよ。${more ? `上の ${r.list.length}件を 出しています（あと ${more}件）。` : ''}` : 'みつからなかったよ。みじかい ことばで ためしてね。'; if (say.textContent !== text) say.textContent = text;
    out.replaceChildren(...r.total ? r.list.map(it => keyed(row(it.e, marked(Sagasu.parts(it.name, r.words)), [h('b', {}, it.label), ' ', ...marked(Sagasu.parts(it.text, r.words, 46))], '', () => pick(it)), `${it.kind}:${it.id}`))
      : [h('div', { className: 'stry' }, ...Sagasu.SUGGEST.map(w => keyed(btn(w, () => { input.value = w; draw(); }), w)))]);
    if (at) focusOn(at);
  };
  const pick = it => { const now = searchList().find(x => x.kind === it.kind && x.id === it.id); if (!now) return draw(); /* 遊んでいる人が かわった */ const word = input.value, y = $('box').scrollTop; searchShow(now, () => { const again = help(undefined, word); $('box').scrollTop = y; if (again) again(`${now.kind}:${now.id}`); guard(); }); guard(); };
  input.oninput = draw;
  input.onkeydown = e => {
    const busy = e.isComposing || e.keyCode === 229; // 日本語変換中
    if (e.key === 'Escape') { if (!busy && input.value) { e.preventDefault(); e.stopPropagation(); input.value = ''; draw(); } return; } // 文字があれば 消すだけ。空なら 今までどおり 閉じる
    e.stopPropagation(); if (e.key === 'Enter' && !busy) { e.preventDefault(); const b = out.querySelector(':scope>button'); if (b) b.focus({ preventScroll: true }); }
  }; // 文字を 入れている間は、ゲームのキーを 動かさない
  return { el, draw, focusOn };
}
function searchShow(it, back) {
  if (it.kind === 'foe') return dex(undefined, it.id, back);
  const ret = btn('さがした所へ もどる', back, 'go'), show = (kids, ...more) => open([...kids, btns(ret, ...more, btn('とじる', close))], back);
  if (it.kind === 'help') { const [i, j] = it.id.split('-').map(Number), c = HELP[i], [a, b] = c[3][j]; return show([head(c[0], c[1]), h('h3', {}, a), h('p', {}, b)], btn('この ページを ぜんぶ読む', () => help(i, undefined, back))); }
  const s = it.kind === 'spell' && SPELL[it.id];
  show([head(it.e, it.name), h('p', { className: 'dim' }, it.label), h('p', {}, it.text), s ? h('p', { className: 'dim' }, `MP${s.mp}${s.aim ? '・方向をえらぶ' : ''}`) : null], it.kind === 'item' ? btn('図鑑の 道具を見る', () => dex('item', undefined, back)) : null);
}
// ---- 冒険の村 ----
let village = null;
const TIPS = ['ひかる タイルは、おなじ所を 2回 ふむと もとに もどるの。', 'もじならべの 石板は、まちがえると さいしょの文字を 教えてくれるのよ。', 'つみきタワーは、強さより 回数よ。強い こうげきでも、5回は 当てないと くずれないの。', 'ねむりオルゴールが 鳴ったら、にげるより 近づくほうが いいのよ。', '石を おすときは、もようの 反対がわに 立つの。', '「ぐぐっ」と 聞こえたら、1歩 下がりなさいね。', 'ほこり大王は 力をためると床が赤くなるの。赤くない床へ 逃げるのよ。', 'あやしい草は、元気なうちに飲んで たしかめておくと安心よ。', '囲まれたら 通路に下がりなさい。1匹ずつなら こわくないわ。', '店の人は、いらない装備も 買いとってくれるわよ。', '弱らせてから なかまクッキーを投げると、仲間になりやすいの。', 'かじやでは、のこしたい装備を さきに選ぶのよ。', 'おなかがすいたら 早めにおにぎりを食べなさいね。', 'じゅもんのMPは、歩いていると 少しずつ戻るのよ。', 'おじぞうさまに 食べものをおそなえすると、ピンチのとき まもってくれるわ。', 'ためしの鐘は、元気なときだけ 鳴らしなさいね。ほうびは いいものよ。', 'やくそうを2つ まぜまぜなべに入れると、大やくそうに なるのよ。', 'しげみに かくれると、遠くから ねらわれないの。', '水の中の敵には、かみなりが よく効くわ。', 'めざましガンガンが カチカチ言いだしたら、鳴る前に たおしなさいね。', '宿屋の ごちそうは、スタンプが増えると 種類も増えるのよ。', '仲間は 階ごとに なでてあげなさいね。なつくと、村から いっしょに出かけられるの。', '主をたおすと ひらめくことがあるの。いまの自分に 足りないものを えらぶのよ。', 'スリッパに けとばされたくなければ、かべを背にするの。', 'こおりの床で すべりたくないときは、行きたい場所を タップするのよ。', 'じしゃくまんに 矢は効かないわ。じゅもんか、直接たたくの。', '相性のいい仲間が2匹そろうと、コンビに なるそうよ。', '冒険で ひろったお金は むだにならないの。鍛冶屋さんの うでが上がるのよ。', '池で その日はじめて さかなをつると、やいて 持たせてくれるわ。', '砂の上で 足ぶみすると、いいものが 出てくることがあるの。', 'ゆきだるまんには 炎が よく効くのよ。', 'まねっこインコの前では、じゅもんを となえないこと。', '畑の作物は、冒険に1つ 持っていけるわ。水やりを わすれずにね。', 'ふくらみフーセンは、小さいうちに たたくのよ。', '同じ職業で たくさん歩くと、うでまえが上がるの。出発が 楽になるわ。', 'かさおばけは、かさを とじている時に ねらうのよ。', 'からまりアサガオには 近づかないこと。遠くから うてば へいきよ。', 'ポストを のぞいてごらん。みんなの おねがいが とどいているわ。', 'ビリビリクラゲを じかに さわると しびれるの。なべつかみのたてが あると安心ね。', 'きらきらした モンスターを見つけたら、体力を満タンにしてから いどむのよ。', '季節によって、出やすいモンスターも かわるの。', 'カギの宝箱を見つけたら、頭の上に カギが見える子を さがすのよ。', 'こたつむりは、自分からは 来ないわ。近づいたら いっきに たたくの。', 'はりやまネズミを じかに たたくと チクッとするの。矢が いちばんよ。', '洗たく機の うず巻きは、内か外へ 1歩うごけば だいじょうぶ。', 'あそび小屋の おくに、ちえの道場が できたそうよ。', 'まきもどし草は、ピンチのときまで とっておくといいわ。', 'だるまさんは、こちらが 止まっていれば うごかないの。矢で ねらうのよ。', 'おきあがりこぼしが ころんだら、おきる前に もう1回 たたくのよ。', 'じゅもんの本だなでは、自分の職業に ない じゅもんを えらべるわ。', 'はずみボールは、ほかの敵が ならんでいる ほうへ たたくのよ。', 'がまぐちガマに お金を のまれたら、にがさず たおすの。ふえて かえってくるわ。', 'ねんどくんは、くっつく前に 1匹 たおしなさいね。', 'カウントロケットの「1」が見えたら、たてか よこに 1歩よ。ななめは だめ。', 'たまごを あたためている間は、階段を どんどん おりるのも いいわね。', 'ふわふわ草を のむと、ようがんの上も へいきなのよ。', 'ダンボールくんには、まず 小石を 2つ 投げてごらんなさい。', 'てぶくろの敵は、2つとも 弱らせてから たおすのが こつよ。', 'ミラーボールが 回りだしたら、ななめに 立てば だいじょうぶ。', 'だいじな装備ほど、タイムカプセルに うめると うれしいのよ。'];
// 村に住んでいる人。立つ場所は決まっている
const LIVE = [{ e: '👨', n: 'つりびと', x: 8, y: 11, live: 'fish' }, { e: '👧', n: 'むらの子', x: 1, y: 4, live: 'kid' }, { e: '🧙', n: 'たびの本屋', x: 10, y: 8, live: 'sage' }, { e: '👨', n: 'はたけの人', x: 5, y: 15, live: 'farm' }];
function lines(k) { // いまの記録と季節で、話すことが変わる
  const m = Net.meta, md = today().slice(5), pick = a => a[Math.floor(Math.random() * a.length)];
  const sn = seasonOf(today()); if (md === '12-31') return ['今日は おおみそか。', 'ほこり大王を たおせば、これが ほんとうの大そうじだね。'];
  if (sn && (sn.id === 'newyear' || Math.random() < .35)) return pick(sn.say);
  if (k === 'farm') { const now = Object.keys(CROP).filter(c => CROP[c].m.includes(+today().slice(5, 7))); return pick([[`いまが旬なのは ${now.map(c => ITEM[c].n).join('と ')}だよ。`, '旬のものは、1度に2つ とれるんだ。'], ['水をやった日は、1日ぶん はやく育つ。', '毎日 少しずつが いちばんさ。'], ['たくさん収穫すると、新しいたねを わけてあげるよ。', 'メロンは とっておきだ。']]); }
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
  farmDraw(); mailDraw(); const sn = seasonOf(today()); $('season').textContent = sn ? `いまの村：${sn.n}` : ''; village.start(pref.av, folk(), teamLv(Net.family()), sn ? sn.id : '');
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
  if (k === 'medal') return medals(); if (k === 'book') return dex(); if (k === 'board') return rank(); if (k === 'inn') return inn(); if (k === 'ranch') return ranch(); if (k === 'smith') return smith(); if (k === 'luck') return fortune(); if (k === 'pond') return pond(); if (k === 'farm') return farm(); if (k === 'toy') return toyhouse(); if (k === 'post') return post();
  if (k === 'spring') return talk(pref.av, '', ['すんだ水が わいている。', 'きっと いい冒険になる気がした。']);
  const go = palNow(), saved = SLOTS.map(s => [s, readSave(s)]).filter(s => s[1]);
  talk(pref.av, '我が家', [`床下の扉が 光っている…。${go ? `${MON[go].n}が となりで 待っている。` : ''}どうする？`], null, [...saved.map(([s, v]) => btn(`つづきから（${MODE[v.s.mode]} ${v.s.floor}階）`, () => { close(); resume(s); }, 'go')),
    ...['normal', 'easy', 'daily', 'week', 'month', ...(uraOpen() ? ['ura'] : [])].map(m => btn({ normal: 'ふつうの冒険', easy: 'やさしい冒険' }[m] || MODE[m], () => { close(); if (m === 'week' || m === 'month') ruleBox(m); else begin(m); })), btn('じぶんの部屋へ', room), btn('まだ行かない', close)]);
}
$('bVillage').onclick = enterVillage;
$('vBack').onclick = () => { leaveVillage(); $('title').hidden = false; title(); Snd.bgm('title'); };
$('vcv').addEventListener('pointerdown', e => { e.preventDefault(); if ($('over').hidden) { village.tap(e.clientX, e.clientY); if (!$('over').hidden) guard(); } }); // すぐそばの建物を押したとき、同じタップで 開いた窓のボタンまで押さない
for (const b of $('vpad').children) b.onclick = () => village.move(b.dataset.d);
document.addEventListener('keydown', e => { const k = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key]; if (k && !$('village').hidden && $('over').hidden) { e.preventDefault(); village.move(k); } });
function inn() { // 宿屋: スタンプの数で えらべるごちそうが増える
  const n = stampN(), now = mealOf();
  open([head('🍱', '宿屋「ひだまり」'), h('p', {}, 'おかみさん「スタンプが増えるたびに、とくべつな ごちそうを作ってあげるよ。1つえらんでね」'), h('p', { className: 'dim' }, `スタンプ ${n}こ。えらんだものは、冒険に出るたびに食べられます。（今日のダンジョンでは食べられません）`),
    h('div', { className: 'list' }, ...Object.keys(MEAL).map(k => { const d = MEAL[k], ok = n >= d.need, r = row(ok ? d.e : '？', ok ? d.n : `スタンプ${d.need}こで 食べられる`, ok ? d.d : `あと${d.need - n}こ`, now === k ? '食べる' : '', () => { pref.meal = now === k ? '' : k; store.set('dg.pref', pref); inn(); }); r.disabled = !ok; return r; })), btns(btn('とじる', close))]);
}
function ranch() { // なかま牧場: 仲間にしたことのある種類と、いちばん高いレベル
  const o = Net.meta.pals || {}, all = Object.keys(MON).filter(id => !MON[id].boss && MON[id].ab !== 'flee' && id !== 'doodle'), l = all.filter(id => o[id]);
  open([head('🐶', `なかま牧場　${l.length} / ${all.length}`), h('p', {}, '冒険で仲間になった モンスターたちが あそんでいる。'), l.length >= 3 ? btns(btn('なかま うでくらべ', matchHome)) : h('p', { className: 'dim' }, `なかま うでくらべは、あと ${3 - l.length}種類 仲間が ふえると あそべます。`), l.length ? h('div', { className: 'list' }, ...l.map(id => row(MON[id].e, MON[id].n, o[id] >= 5 ? 'いちばんの 相棒！' : palOf(id) ? `特技「${palOf(id).n}」` : 'まっすぐ たたかう', [`最高 Lv${o[id]}`, hearts(heartsOf(id)), palNow() === id ? h('small', {}, 'いっしょに行く') : ''], () => ranchPal(id)))) : h('p', { className: 'dim' }, 'まだ だれもいない。弱らせた敵に なかまクッキーを投げてみよう。冒険をおえると、ここに あそびに来る。'),
    h('p', { className: 'dim' }, 'これからの冒険で仲間にした種類から 記録されます。'), btns(btn('とじる', close))]);
}
function ranchPal(id) { // 牧場の1匹。なつきがハート3つになると、いっしょに出発できる
  const d = MON[id], n = heartsOf(id), pt = (Net.meta.bond || {})[id] || 0, k = palOf(id), now = palNow() === id, b = n >= 3 ? btn(now ? '牧場で まっていてもらう' : 'いっしょに 冒険へ行く', () => { pref.pal = now ? '' : id; store.set('dg.pref', pref); Snd.play(now ? 'item' : 'friend'); ranchPal(id); }, 'go') : null;
  open([h('div', { className: 'big' }, face(d.e), h('h2', {}, d.n)), h('p', {}, palWord(n)), h('dl', { className: 'facts' }, h('dt', {}, 'なつき'), h('dd', {}, hearts(n), n < 5 ? `　つぎのハートまで あと${HEART[n] - pt}` : '　いちばんの なかよし'), h('dt', {}, '特技'), h('dd', {}, k ? `「${k.n}」：${k.d}` : 'まっすぐ たたかう')),
    h('p', { className: 'dim' }, n >= 3 ? '出発のときは、どの仲間も レベル1から いっしょに強くなります。（今日のダンジョンには行けません）' : 'いっしょに階を進む・なでる・強くなる で なつきます。ハート3つで、ここから いっしょに出発できます。'), btns(b, btn('牧場にもどる', ranch))], ranch);
}
// ---- なかま うでくらべ ---- 計算は match.js。記録は この端末の中だけ(dg.match)。冒険には 何も持ちこまない
const matchPals = () => Object.keys(MON).filter(id => !MON[id].boss && MON[id].ab !== 'flee' && id !== 'doodle' && (Net.meta.pals || {})[id]);
function matchRec() { const o = ownLog('dg.match'), l = matchPals(); return { clear: Math.min(DungeonMatch.STAGES.length, whole(o.clear)), day: typeof o.day === 'string' ? o.day : '', team: Array.isArray(o.team) ? [...new Set(o.team)].filter(id => l.includes(id)).slice(0, 3) : [] }; }
const matchSet = f => { const o = matchRec(); f(o); ownLog('dg.match', () => o); };
function matchHome() {
  const r = matchRec(), S = DungeonMatch.STAGES, day = today();
  const line = (s, i) => { if (i > r.clear) { const x = row('❔', `${i + 1}. ？？？`, `${i}組目に 勝つと ひらく`); x.classList.add('yet'); return x; } return row(MON[s.foes[0][0]].e, `${i + 1}. ${s.n}`, s.foes.map(f => MON[f[0]].n).join('・'), i < r.clear ? '勝ち' : '', () => matchPick(i)); };
  const d = DungeonMatch.daily(day);
  open([head('🐶', 'なかま うでくらべ'), h('p', {}, '仲間 3匹で、1匹ずつ 勝ちぬき戦。負けても なにも なくなりません。'), h('div', { className: 'list' }, row(MON[d.foes[0][0]].e, '今日の相手', d.foes.map(f => MON[f[0]].n).join('・'), r.day === day ? '勝ち' : '', () => matchPick(-1)), ...S.map(line)), r.clear >= S.length ? h('p', { className: 'goal' }, '全部の組に 勝ちました！') : null, btns(btn('牧場にもどる', ranch), btn('とじる', close))], ranch);
}
function matchPick(i, chosen, day = today()) { // 3匹を 出る順に えらぶ。day = この画面を 開いた日(今日の相手は この日の組・この日の記録)
  const foe = i < 0 ? DungeonMatch.daily(day) : DungeonMatch.STAGES[i], pals = Net.meta.pals || {}, l = matchPals(), pick = chosen || matchRec().team, y = $('box').scrollTop;
  const go = btn(pick.length === 3 ? 'この 3匹で はじめる' : `あと ${3 - pick.length}匹 えらぶ`, () => { if (pick.length !== 3) return; matchSet(o => { o.team = pick; }); guard(); matchFight(i, DungeonMatch.start(pick, pals, foe, `${Date.now()}-${Math.random()}`), { day, who: whoami() }); }, 'go'); go.disabled = pick.length !== 3;
  open([head('🐶', foe.n), ...foe.foes.map(([id, k]) => h('p', { className: 'dim' }, `${MON[id].n}：${DungeonMatch.KUSE[k].n}${DungeonMatch.KUSE[k].more || ''}`)), h('p', {}, '出る順に 3匹 タップしてね。'), h('div', { className: 'list' }, ...l.map(id => { const n = pick.indexOf(id), k = DungeonMatch.KIND[DungeonMatch.kindOf(id)], x = row(MON[id].e, MON[id].n, `とくぎ「${k.n}」：${k.d}`, n < 0 ? `Lv${whole(pals[id])}` : `${n + 1}番目`, () => matchPick(i, n < 0 ? (pick.length < 3 ? [...pick, id] : pick) : pick.filter(v => v !== id), day)); if (n >= 0) x.classList.add('sel'); return x; })), btns(go, btn('もどる', matchHome))], matchHome);
  if (chosen) $('box').scrollTop = y;
}
function matchFight(i, m, at) { // 戦いの画面。3つのボタンが スクロールなしで 見えるように みじかく。at = 始めた日と 始めた人
  if (m.over) return matchEnd(i, m, at);
  const p = m.me[m.i], f = m.foe[m.j];
  const unit = (u, label, left) => { const bar = h('i', {}); bar.style.width = u.hp / u.mhp * 100 + '%'; return h('div', { className: 'vs' }, face(MON[u.id].e), h('span', {}, h('b', {}, MON[u.id].n), h('small', {}, `${label} 体力 ${u.hp}/${u.mhp}・のこり${left}匹${u.ch ? '・力を ためている！' : ''}`), h('div', { className: 'meter' }, bar))); };
  const move = (x, ...label) => { const b = btn('', () => { if (!DungeonMatch.act(m, x)) return; guard(); Snd.play(m.over === 'win' ? 'win' : x === 's' ? 'friend' : 'pip'); matchFight(i, m, at); }); b.append(...label); b.disabled = !DungeonMatch.can(p, x); return b; };
  const k = DungeonMatch.KIND[DungeonMatch.kindOf(p.id)], c = move('c', h('span', {}, 'ちからを'), h('span', {}, 'ためる')), g = move('g', 'まもる', p.gd ? h('small', {}, 'つづけては だめ') : ''), s = move('s', p.used ? `とくぎ「${k.n}」は つかった` : DungeonMatch.can(p, 's') ? `とくぎ「${k.n}」：${k.d}` : `とくぎ「${k.n}」：体力が 満タンの 時は つかえない`), quit = btn('やめる', () => { if (quit.dataset.sure) return matchHome(); guard(); quit.dataset.sure = '1'; quit.textContent = 'もう一度おすと やめる'; });
  s.className = 'skill';
  open([unit(f, '相手', m.foe.length - m.j), h('div', { className: 'did', role: 'status' }, ...m.log.map(t => h('p', {}, t))), h('p', { className: 'clue' }, h('small', {}, `くせ：${DungeonMatch.KUSE[f.kuse].n}`), DungeonMatch.clue(m)), unit(p, 'こちら', m.me.length - m.i), h('div', { className: 'moves' }, move('a', 'たたかう'), c, g), s, h('p', { className: 'dim' }, 'たたかう＞ためる＞まもる＞たたかう。まもるは つづけて出せない（相手も）'), btns(quit)], null);
}
function matchEnd(i, m, at) {
  const won = m.over === 'win', S = DungeonMatch.STAGES, same = whoami() === at.who; // とちゅうで 人が かわったら 記録しない
  if (won && same) matchSet(o => { if (i < 0) o.day = o.day > at.day ? o.day : at.day; else o.clear = Math.max(o.clear, i + 1); });
  const next = won && same && i >= 0 && i + 1 < S.length ? i + 1 : -1;
  open([h('h2', {}, won ? '勝った！' : m.over === 'draw' ? 'ひきわけ' : 'おしかった！'), ...m.log.map(t => h('p', { className: 'dim' }, t)), h('p', {}, won ? (!same ? 'とちゅうで ログインの 人が かわったので、記録は しませんでした。' : i < 0 ? '今日の相手に 勝ちました。' : next < 0 ? '全部の組に 勝ちました！ おめでとう！' : `つぎの「${S[next].n}」が ひらきました。`) : 'だいじょうぶ、なにも なくなりません。手がかりを よく読んで、もう一度！'), btns(next < 0 ? null : btn('つぎの相手へ', () => matchPick(next), 'go'), won ? null : btn('もう一度', () => matchPick(i), 'go'), btn('相手を えらぶ', matchHome), btn('とじる', close))], matchHome);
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
const fishLog = save => ownLog('dg.fish', save);
function ownLog(key, save) { const o = store.get(key, {}), all = o && typeof o === 'object' && !Array.isArray(o) ? o : {}, v = all[whoami()], me = v && typeof v === 'object' && !Array.isArray(v) ? v : {}; if (save) { all[whoami()] = save(me) || me; store.set(key, all); return all[whoami()]; } return me; }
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
// ---- 畑 ---- 記録は この端末の中だけ(dg.farm)。p=うね3つ n=収穫した数 bag=とってある作物
const isCrop = c => typeof c === 'string' && Object.hasOwn(CROP, c), whole = v => Number.isFinite(v) ? Math.max(0, Math.min(9999, Math.floor(v))) : 0;
function farmNow() { const o = ownLog('dg.farm'), l = Array.isArray(o.p) ? o.p : [], bag = {}; for (const c in CROP) { const n = whole((o.bag || {})[c]); if (n) bag[c] = n; }
  return { p: [0, 1, 2].map(i => { const v = l[i]; return v && isCrop(v.c) && !Number.isNaN(Date.parse(v.day)) ? { c: v.c, day: v.day, w: whole(v.w), wd: v.wd } : null; }), n: whole(o.n), bag }; }
function farmSet(f) { const o = farmNow(); f(o); ownLog('dg.farm', () => o); farmDraw(); return o; }
const cropStage = v => { if (!v) return 0; const a = cropAge(v, today()), d = CROP[v.c].day; return a >= d ? 3 : a * 2 >= d ? 2 : 1; };
function farmDraw() { if (village) { village.crops(farmNow().p.map(v => [cropStage(v), v && ITEM[v.c].e])); village.draw(); } }
function takeCrop() { const c = pref.crop, o = farmNow(); if (!isCrop(c) || !o.bag[c]) return ''; const left = farmSet(o => { if (!--o.bag[c]) delete o.bag[c]; }).bag[c]; if (!left) pref.crop = ''; return c; } // 冒険に1つ持っていく
function farm() {
  const o = farmNow(), t = today(), again = () => farm();
  open([head('にんじん', '村の畑'), h('p', {}, 'たねを まくと、日がたつと みのります。水をやった日は、1日ぶん はやく育ちます。'), h('p', { className: 'goal' }, `これまでの収穫　${o.n}こ`),
    h('div', {}, ...o.p.map((v, i) => {
      if (!v) return h('div', { className: 'plot' }, h('span', {}, `${i + 1}ばんめの うね`, h('small', {}, 'なにも うえていない')), btn('たねを まく', () => seeds(i), 'go'));
      const d = ITEM[v.c], left = CROP[v.c].day - cropAge(v, t), wet = v.wd === t, st = cropStage(v), bar = h('i', {}); bar.style.width = Math.min(100, (CROP[v.c].day - left) / CROP[v.c].day * 100) + '%';
      const b = st === 3 ? btn('収穫する', () => { const n = CROP[v.c].m.includes(+t.slice(5, 7)) ? 2 : 1; farmSet(o => { o.p[i] = null; o.n += n; o.bag[v.c] = Math.min(99, (o.bag[v.c] || 0) + n); }); if (!pref.crop) { pref.crop = v.c; store.set('dg.pref', pref); } Snd.play('chest'); again(); }, 'go') : btn(wet ? 'きょうは もうやった' : '水をやる', () => { farmSet(o => { o.p[i].w++; o.p[i].wd = t; }); Snd.play('grow'); again(); }); if (st < 3 && wet) b.disabled = true;
      return h('div', { className: 'plot' }, face(st === 3 ? d.e : 'ふたば'), h('span', {}, d.n, h('small', {}, st === 3 ? 'みのった！' : `あと${left}日`), h('div', { className: 'meter' }, bar)), b); })),
    h('h3', {}, 'かご（冒険に1つ 持っていける）'), Object.keys(o.bag).length ? h('div', { className: 'list' }, ...Object.keys(o.bag).map(c => row(ITEM[c].e, `${ITEM[c].n}　${o.bag[c]}こ`, ITEM[c].d.replace('畑でとれる。', ''), pref.crop === c ? '持っていく' : '', () => { pref.crop = pref.crop === c ? '' : c; store.set('dg.pref', pref); farm(); }))) : h('p', { className: 'dim' }, 'まだ からっぽ。'),
    h('p', { className: 'dim' }, '畑の記録は、この端末の中だけに残ります。今日・今週・今月のダンジョンには 持っていけません。'), btns(btn('とじる', close))]);
}
function seeds(i) {
  const o = farmNow(), mon = +today().slice(5, 7);
  open([head('ふたば', 'どのたねを まく？'), h('div', { className: 'list' }, ...Object.keys(CROP).map(c => { const d = CROP[c], ok = o.n >= d.need, r = row(ok ? ITEM[c].e : '？', ok ? ITEM[c].n + (d.m.includes(mon) ? '（いまが旬：2つとれる）' : '') : `収穫${d.need}こで もらえる`, ok ? ITEM[c].d.replace('畑でとれる。', '') : `あと${d.need - o.n}こ`, ok ? `${d.day}日` : '', () => { farmSet(o => { o.p[i] = { c, day: today(), w: 0 }; }); Snd.play('dig'); farm(); }); r.disabled = !ok; return r; })), btns(btn('もどる', farm))], farm);
}
// ---- あそび小屋 ---- いちばん良い記録は この端末の中だけ(dg.toy)
let toyN = 0; const toyBest = k => whole(ownLog('dg.toy')[k]);
function toyhouse() {
  toyN++; const got = pref.toyDay === today(), a = toyBest('pair'), b = toyBest('tap'), c = toyBest('song');
  open([head('ふうせん', 'あそび小屋'), h('p', {}, 'ちいさな ゲームで ひと休み。1日1回、さいごまで遊ぶと、つぎの冒険の おこづかい150円が もらえます。'), h('p', { className: 'goal' }, got ? `きょうの おこづかいは もらったよ。${pref.prize ? '（つぎの冒険に 持っていく）' : ''}` : 'きょうの おこづかいが まだ もらえます！'),
    h('div', { className: 'list' }, row('カード', '絵あわせ', 'おなじ絵を 2枚ずつ見つける。めくる回数が 少ないほど すごい', a ? `${a}回` : '', pairs), row('🫧', 'ほこりたたき', '20びょうの間に、出てきた ほこりを たたく。ばくだんは たたかない', b ? `${b}点` : '', tapping), row('🐸', 'おとまね', 'なかまたちが 歌った順番を おぼえて、まねする。1回ごとに 1つずつ 長くなる', c ? `${c}回` : '', song), Kage ? row('👻', 'かげあて', `まっ黒な かげは だれ？ ぜんぶで ${Kage.LEN}問。会った敵が ふえると、出る敵も ふえる`, toyBest('kage') ? `${Math.min(toyBest('kage'), Kage.LEN)} / ${Kage.LEN}` : '', kage) : null, Spot ? row('🔍', 'まちがいさがし', '左と右の絵で、ちがう所を 3つ さがす。時間の制限は なし', toyBest('spot') ? `${Math.min(toyBest('spot'), Spot.LEN)} / ${Spot.LEN}` : '', spot) : null, Shop ? row('🍙', 'おみせやさん', 'お金を ぴったり 出したり、おつりを わたしたり。むずかしさは 3つ', `${Shop.LEVEL.filter(l => toyBest(l.id) >= Shop.LEN).length} / ${Shop.LEVEL.length}`, () => { shopHome(); guard(); }) : null, Narabi ? row('🐭', 'ならび あて', 'かくれた なかまの ならびを、手がかりで 当てる。むずかしさは 3つ', `${Narabi.LEVEL.filter(l => toyBest(l.id)).length} / ${Narabi.LEVEL.length}`, lineHome) : null, Push ? row('📦', 'にもつはこび', 'たるを おして、ぜんぶ 目じるしへ。ゆっくり 考える パズル', `${Push.PUSH.filter(q => pushBest(q)).length} / ${Push.PUSH.length}`, () => pushHome()) : null, row('ハンコ', 'ちえの道場', '決まった手数で とく問題。はじめて とけると、おれい券が 1まい', `${DOJO.filter(q => dojoDone(q.id)).length} / ${DOJO.length}`, dojo), Oru ? row('🎵', 'オルゴール', 'ゲームの曲を きく・じぶんの曲を つくる（おこづかいは ないよ）', '', () => oruHome()) : null, Nurie ? row('🎨', 'ぬりえ', '会った なかまの 絵に 色を ぬる（おこづかいは ないよ）', '', () => { nurieHome(); guard(); }) : null, Meiro ? row('🧱', 'めいろ工房', 'かべを おいて じぶんの めいろを 作り、歩いて 遊ぶ（おこづかいは ないよ）', '', () => meiroHome()) : null, Nanpure ? row('🔢', 'なかまナンプレ', 'なかまの 絵で あそぶ 数独。4×4から 9×9まで（おこづかいは ないよ）', '', () => nanpureHome()) : null, Sugoroku ? row('🎲', 'なかま すごろく', '1台を まわして 2〜4人で。コンピュータも 入れる（おこづかいは ないよ）', '', () => { sugorokuHome(); guard(); }) : null), h('p', { className: 'dim' }, 'おこづかいは、今日・今週・今月のダンジョンには 持っていけません。'), btns(btn('とじる', close))]);
}
function toyDone(key, v, better, text) { // 記録と1日1回のおこづかい
  const old = toyBest(key), best = !old || better(v, old), gift = pref.toyDay !== today(); if (best && v) ownLog('dg.toy', o => { o[key] = v; }); if (gift) { pref.toyDay = today(); pref.prize = 1; store.set('dg.pref', pref); }
  Snd.play('win'); buzz([20, 40, 30]); return h('p', { className: 'goal', role: 'status' }, text, h('span', {}, best && v && old ? '　新記録！' : ''), gift ? h('span', {}, '　おこづかい150円を もらった！') : '');
}
function pairs() { // 絵あわせ: 8組16枚
  const me = ++toyN, met = Object.keys(MON).filter(k => !MON[k].boss && Net.meta.met[k]), base = ['mouse', 'cat', 'frog', 'mush', 'bee', 'owl', 'dog', 'bat'], mix = l => l.map(a => [Math.random(), a]).sort((a, b) => a[0] - b[0]).map(a => a[1]);
  const ids = [...new Set([...mix(met), ...base])].slice(0, 8), cards = mix([...ids, ...ids]); let first = null, wait = false, n = 0, left = 8;
  const info = h('p', { role: 'status' }, 'カードを 2枚 めくろう。'), foot = btns(btn('やめる', toyhouse));
  const cells = cards.map((id, i) => { const b = h('button', {}, '？'); b.setAttribute('aria-label', `${i + 1}枚目`); const up = () => { b.replaceChildren(face(MON[id].e)); b.className = 'open'; b.setAttribute('aria-label', MON[id].n); }, down = () => { b.replaceChildren('？'); b.className = ''; b.setAttribute('aria-label', `${i + 1}枚目`); };
    b.onclick = () => { if (wait || b.className || me !== toyN) return; up(); Snd.play('card'); if (!first) { first = { id, b, down }; return; } n++; const f = first; first = null;
      if (f.id === id) { f.b.className = b.className = 'open done'; Snd.play('friend'); info.textContent = `「${MON[id].n}」が そろった！　${n}回め`; if (!--left) { info.replaceWith(toyDone('pair', n, (a, b) => a < b, `ぜんぶ そろった！ ${n}回で できたよ。`)); foot.replaceChildren(btn('もう一度', pairs, 'go'), btn('あそび小屋へ', toyhouse)); } }
      else { wait = true; info.textContent = `ざんねん。　${n}回め`; setTimeout(() => { wait = false; if (me === toyN) { f.down(); down(); } }, 750); } }; return b; });
  open([head('カード', '絵あわせ'), info, h('div', { className: 'cells' }, ...cells), foot], toyhouse);
}
function tapping() { // ほこりたたき: 20秒
  const me = ++toyN, info = h('p', { role: 'status' }, 'はじめ！'), bar = h('i', {}), foot = btns(btn('やめる', toyhouse)), t0 = performance.now(), LEN = 20000; let pt = 0, over = false; bar.style.width = '100%';
  const live = () => me === toyN && !$('over').hidden && info.isConnected;
  const holes = [...Array(9)].map((_, i) => { const b = h('button', {}); b.setAttribute('aria-label', `${i + 1}ばんめの あな`); b.addEventListener('pointerdown', e => { e.preventDefault(); hit(b); }); b.onclick = e => { if (e.detail === 0) hit(b); }; return b; });
  const hit = b => { if (over || !b.kind) return; const k = b.kind; b.kind = ''; pt = Math.max(0, pt + { dust: 1, gold: 3, bomb: -3 }[k]); Snd.play(k === 'bomb' ? 'trap' : k === 'gold' ? 'coin' : 'pop'); b.className = 'hit'; b.replaceChildren({ dust: '+1', gold: '+3', bomb: '−3' }[k]); info.textContent = `${pt}点`; setTimeout(() => { if (!b.kind) { b.className = ''; b.replaceChildren(); } }, 260); };
  const pop = () => { if (!live()) return; const t = performance.now() - t0; bar.style.width = Math.max(0, 100 - t / LEN * 100) + '%';
    if (t >= LEN) { over = true; for (const b of holes) { b.kind = ''; b.replaceChildren(); } info.replaceWith(toyDone('tap', pt, (a, b) => a > b, `おしまい！ ${pt}点`)); foot.replaceChildren(btn('もう一度', tapping, 'go'), btn('あそび小屋へ', toyhouse)); return; }
    const free = holes.filter(b => !b.kind && !b.className); if (free.length > 4) { const b = free[Math.floor(Math.random() * free.length)], r = Math.random(), k = r < .72 ? 'dust' : r < .84 ? 'gold' : 'bomb', stay = 1250 - t / LEN * 450; b.kind = k; const mine = b.tag = {}; b.replaceChildren(face(MON[k].e)); setTimeout(() => { if (b.kind && b.tag === mine) { b.kind = ''; b.replaceChildren(); } }, stay); }
    setTimeout(pop, 560 - t / LEN * 200); };
  open([head('🫧', 'ほこりたたき'), info, h('div', { className: 'meter' }, bar), h('div', { className: 'cells three' }, ...holes), foot], toyhouse); setTimeout(pop, 500);
}
function song() { // おとまね: 光った順に タップする
  const me = ++toyN, who = ['sheep', 'cat', 'frog', 'bee'], info = h('p', { role: 'status' }, 'よく きいてね。'), foot = btns(btn('やめる', toyhouse)), live = () => me === toyN && !$('over').hidden && info.isConnected; let seq = [], at = 0, mine = false;
  const flash = i => { const b = pads[i]; b.classList.add('lit'); Snd.play('note' + i); setTimeout(() => b.classList.remove('lit'), 300); };
  const pads = who.map((id, i) => { const b = h('button', {}, face(MON[id].e)); b.setAttribute('aria-label', MON[id].n); b.addEventListener('pointerdown', e => { e.preventDefault(); hit(i); }); b.onclick = e => { if (e.detail === 0) hit(i); }; return b; });
  const turn = () => { if (!live()) return; mine = false; seq.push(Math.floor(Math.random() * 4)); info.textContent = `${seq.length}回め：よく きいてね。`; const gap = Math.max(340, 620 - seq.length * 25); let i = 0; const next = () => { if (!live()) return; if (i < seq.length) { flash(seq[i++]); setTimeout(next, gap); } else { at = 0; mine = true; info.textContent = 'きみの ばん！ おなじ順番で タップ。'; } }; setTimeout(next, 700); };
  const hit = i => { if (!mine || !live()) return; flash(i); if (i !== seq[at]) return over(seq.length - 1, seq[at]); if (++at < seq.length) return; mine = false; if (seq.length >= 20) return over(20); info.textContent = 'せいかい！'; setTimeout(turn, 650); };
  const over = (n, right) => { mine = false; info.replaceWith(toyDone('song', n, (a, b) => a > b, n >= 20 ? 'ぜんぶ まねできた！ すごい耳！' : `おしまい！ ${n}回 まねできたよ。${right !== undefined ? `（つぎは「${MON[who[right]].n}」）` : ''}`)); foot.replaceChildren(btn('もう一度', song, 'go'), btn('あそび小屋へ', toyhouse)); };
  open([head('🐸', 'おとまね'), info, h('div', { className: 'cells two' }, ...pads), foot], toyhouse); setTimeout(turn, 500);
}
// ---- かげあて ---- 出るのは はじめの12匹と、会ったことのある敵だけ(まだ 会っていない敵を 見せない)
const Kage = typeof DungeonKage === 'undefined' || typeof DungeonSprites === 'undefined' ? null : DungeonKage;
function kage() {
  const me = ++toyN, px = id => { const k = MON[id] && Object.hasOwn(DungeonSprites.BY_EMOJI, MON[id].e) && DungeonSprites.BY_EMOJI[MON[id].e]; return k ? DungeonSprites.SPRITES[k].px : null; };
  const l = Kage.ask([...Kage.BASE, ...Object.keys(MON).filter(k => Net.meta.met[k])], px); let at = 0, hit = 0, open1 = false;
  const info = h('p', { role: 'status', tabIndex: -1 }), pic = h('div', { className: 'kage' }), list = h('div', { className: 'btns two names' }), foot = h('div', {});
  const show = () => { const q = l[at], f = face(MON[q.id].e); open1 = false; if (f.setAttribute) f.setAttribute('aria-label', 'だれかの かげ'); pic.className = `kage dark${q.half ? ' half' : ''}`; pic.replaceChildren(f); info.textContent = `${at + 1} / ${Kage.LEN}問目　この${q.half ? '上はんぶんの ' : ''}かげは だれ？　せいかい ${hit}`;
    list.replaceChildren(...q.list.map((id, i) => btn(MON[id].n, () => pick(i)))); foot.replaceChildren(h('div', { className: 'btns two' }, h('span', {}), btn('やめる', toyhouse))); $('box').scrollTop = 0; if (at) info.focus({ preventScroll: true }); };
  const pick = i => { if (open1 || me !== toyN) return; const q = l[at], yes = i === q.ans, f = face(MON[q.id].e); open1 = true; if (yes) hit++; Snd.play(yes ? 'friend' : 'trap'); if (f.setAttribute) f.setAttribute('aria-label', MON[q.id].n); pic.className = 'kage'; pic.replaceChildren(f);
    [...list.children].forEach((b, k) => { b.disabled = true; if (k === q.ans) { b.className = 'yes'; b.setAttribute('aria-label', `${b.textContent}：せいかい`); } else if (k === i) { b.className = 'no'; b.setAttribute('aria-label', `${b.textContent}：ちがう`); } }); info.textContent = `${yes ? 'せいかい！' : 'ざんねん。'} 「${MON[q.id].n}」でした。　せいかい ${hit} / ${at + 1}`; at++;
    if (at < Kage.LEN) foot.replaceChildren(h('div', { className: 'btns two' }, btn('つぎの かげ', () => { show(); guard(); }, 'go'), btn('やめる', toyhouse)));
    else { pic.className = 'kage end'; info.after(toyDone('kage', hit, (a, b) => a > b, `おしまい！ ${hit}問 せいかい。${hit === Kage.LEN ? 'かげ名人だ！' : ''}`)); foot.replaceChildren(h('div', { className: 'btns two' }, btn('もう一度', kage, 'go'), btn('あそび小屋へ', toyhouse))); } foot.querySelector('button').focus({ preventScroll: true }); if (foot.scrollIntoView) foot.scrollIntoView({ block: 'nearest' }); guard(); };
  open([head('❔', 'かげあて'), info, pic, list, foot], null); show(); guard();
}
// ---- まちがいさがし ---- まちがえず、てがかりも 見ないで できた組の数を のこす(dg.toy の spot)
const Spot = typeof DungeonSpot === 'undefined' || typeof DungeonKage === 'undefined' || typeof DungeonSprites === 'undefined' ? null : DungeonSpot;
function spot() {
  const me = ++toyN, me2 = whoami(), px = id => { const k = MON[id] && Object.hasOwn(DungeonSprites.BY_EMOJI, MON[id].e) && DungeonSprites.BY_EMOJI[MON[id].e]; return k ? DungeonSprites.SPRITES[k].px : null; };
  const l = Spot.ask([...DungeonKage.BASE, ...Object.keys(MON).filter(k => Net.meta.met[k])], px); let at = 0, hit = 0, found = [], clean = true;
  const info = h('p', { role: 'status', tabIndex: -1 }), pics = h('div', { className: 'spots' }), foot = h('div', {});
  const say = t => { info.textContent = `${Math.min(at + 1, Spot.LEN)} / ${Spot.LEN}組目　${t}`; };
  const cells = i => [...pics.children].map(g => g.children[i]), mark = i => { for (const b of cells(i)) { b.classList.add('got'); b.setAttribute('aria-label', `${b.getAttribute('aria-label')}、みつけた`); } };
  const quit = () => btn('やめる', () => { toyhouse(); guard(); });
  const show = () => { const q = l[at]; found = []; clean = true; 
    pics.replaceChildren(...[q.a, q.b].map((g, s) => h('div', { role: 'group', ariaLabel: s ? '右の絵' : '左の絵' }, ...g.map((x, i) => { const b = btn('', () => pick(i)); if (x) { const f = face(MON[x.id].e); if (x.flip && f.classList) f.classList.add('turn'); b.append(f); } b.setAttribute('aria-label', `${s ? '右' : '左'}の絵 上から${(i / Spot.W | 0) + 1}・左から${i % Spot.W + 1}：${x ? MON[x.id].n + (x.flip ? '（さかさま）' : '') : 'いない'}`); return b; }))));
    say(`ちがう所を ${Spot.DIFF}つ さがそう。見つけたら タップ！`); foot.replaceChildren(h('div', { className: 'btns two' }, btn('てがかり', clue), quit())); $('box').scrollTop = 0; if (at) info.focus({ preventScroll: true }); };
  const clue = () => { const q = l[at], i = q.diff.find(x => !found.includes(x)); if (i === undefined || me !== toyN) return; clean = false; for (const b of cells(i)) b.classList.add('clue'); Snd.play('tap'); say(`上から${(i / Spot.W | 0) + 1}・左から${i % Spot.W + 1}の、黄色い わくを くらべてみよう。`); };
  const pick = i => { const q = l[at]; if (me !== toyN || found.length >= Spot.DIFF || found.includes(i)) return;
    if (!q.diff.includes(i)) { clean = false; Snd.play('trap'); for (const b of cells(i)) { b.classList.add('same'); setTimeout(() => b.classList.remove('same'), 700); } say(`上から${(i / Spot.W | 0) + 1}・左から${i % Spot.W + 1}は おなじだよ。あと ${Spot.DIFF - found.length}つ！`); return; }
    found.push(i); mark(i); if (found.length < Spot.DIFF) { Snd.play('friend'); say(`みつけた！ あと ${Spot.DIFF - found.length}つ！`); return; }
    if (clean) hit++; Snd.play('friend'); say(`3つとも みつけた！${clean ? ' じぶんの力で できたね！' : ''}`); at++;
    if (at < Spot.LEN) foot.replaceChildren(h('div', { className: 'btns two' }, btn('つぎの 絵', () => { show(); guard(); }, 'go'), quit()));
    else { const text = `おしまい！　${hit ? `まちがえず、てがかりも なしで できたのは ${hit} / ${Spot.LEN}組。` : 'ぜんぶ みつけたね。'}${hit === Spot.LEN ? 'するどい目だ！' : ''}`;
      foot.replaceChildren(me2 === whoami() ? toyDone('spot', hit, (a, b) => a > b, text) : h('p', { className: 'goal', role: 'status' }, text, '　遊んでいる人が かわったので、記録は しませんでした。'), h('div', { className: 'btns two' }, btn('もう一度', spot, 'go'), btn('あそび小屋へ', () => { toyhouse(); guard(); }))); }
    foot.querySelector('button').focus({ preventScroll: true }); if (foot.scrollIntoView) foot.scrollIntoView({ block: 'nearest' }); guard(); };
  open([head('🔍', 'まちがいさがし'), h('div', { className: 'spotbox' }, info, pics, foot)], null); show(); guard();
}
// ---- おみせやさん ---- 1回で できた数だけ のこす(dg.toy の shop1〜3)。「ぴったり はらう」は 自分が お客さん、おつりの2つは 自分が お店の人
const Shop = typeof DungeonShop === 'undefined' ? null : DungeonShop;
function shopHome() {
  toyN++; open([head('🍙', 'おみせやさん'), h('p', {}, `お買い物は ${Shop.LEN}回。お金を 押して、ちょうどの分を 出そう。まちがえても、もう1回 できるよ。1回で できた数が 記録になります。「★」は、いちばん少ない 枚数で 出せた しるしです。`),
    h('div', { className: 'list' }, ...Shop.LEVEL.map((l, i) => row(toyBest(l.id) >= Shop.LEN ? '🌟' : ['🍬', '🍞', '🍰'][i], l.n, l.d, toyBest(l.id) ? `${Math.min(toyBest(l.id), Shop.LEN)} / ${Shop.LEN}` : '', () => shopPlay(i)))), btns(btn('あそび小屋へ', toyhouse))], toyhouse);
}
function shopPlay(level) { // 冒険中の店(shop)とは べつ
  const me = ++toyN, me2 = whoami(), L = Shop.LEVEL[level], l = Shop.ask(level), give = L.pay ? 'わたす' : 'はらう'; let at = 0, hit = 0, star = 0, tries = 0, wrong = 0, put = [], done = false, note = '';
  const info = h('p', { role: 'status', tabIndex: -1 }), wares = h('div', { className: 'wares' }), total = h('b', { role: 'status' }), kinds = h('span', {}), coins = h('div', { className: 'btns coins' }), foot = h('div', { className: 'sfoot' }), sum = () => put.reduce((a, c) => a + c, 0);
  const lay = () => { total.textContent = `${L.pay ? 'おつり' : 'はらう お金'}　${sum()}円`; kinds.textContent = note || L.coin.filter(c => put.includes(c)).map(c => `${c}円×${put.filter(x => x === c).length}`).join(' ') || 'お金を 押してね'; kinds.className = note ? 'ng' : ''; for (const b of foot.querySelectorAll('.need')) b.disabled = !put.length; for (const b of coins.children) b.disabled = done || put.length >= Shop.MOST; };
  const quit = () => btn('やめる', () => { shopHome(); guard(); });
  const ask = () => { const q = l[at], names = q.buy.map(w => w[1]).join('と '); put = []; tries = 0; done = false; note = ''; info.textContent = `${at + 1} / ${Shop.LEN}　${MON[q.who].n}「${L.pay ? `${names}を ください」　${L.pay}円 もらったよ。おつりは いくら？` : `いらっしゃい！」　${names}を 買うよ。ぜんぶで いくら？`}`;
    wares.replaceChildren(h('div', {}, face(MON[q.who].e), L.pay ? 'お客さん' : 'お店の人', L.pay ? h('b', {}, `${L.pay}円`) : null), ...q.buy.map(w => h('div', {}, h('i', {}, face(w[0])), w[1], h('b', {}, `${w[2]}円`))));
    coins.replaceChildren(...L.coin.map(c => btn(`${c}円`, () => { if (done || me !== toyN || put.length >= Shop.MOST) return; put.push(c); note = put.length >= Shop.MOST ? `お金は ${Shop.MOST}枚まで` : ''; Snd.play('coin'); lay(); if (note) info.textContent = `${note}だよ。「1つ もどす」か「${give}」を 押してね。`; if (put.length >= Shop.MOST) foot.querySelector('.need').focus({ preventScroll: true }); })));
    foot.replaceChildren(h('div', { className: 'btns three' }, quit(), btn('1つ もどす', () => { if (done) return; put.pop(); note = ''; lay(); if (!put.length) coins.querySelector('button').focus({ preventScroll: true }); }, 'need'), btn(give, hand, 'go need'))); lay(); $('box').scrollTop = 0; if (at) info.focus({ preventScroll: true }); };
  const hand = () => { if (done || me !== toyN || !put.length) return; const q = l[at], n = sum(), how = q.pay ? `${q.pay} − ${q.sum} ＝ ${q.want}円` : `${q.buy.map(w => w[2]).join(' ＋ ')} ＝ ${q.want}円`;
    if (tries && n === wrong) { info.textContent = note = 'さっきと おなじだよ。お金を かえてみよう'; Snd.play('trap'); lay(); return; }
    if (n !== q.want && !tries) { tries = 1; wrong = n; note = `${n < q.want ? 'たりないよ。' : 'おおいよ。'}もう1回！`; Snd.play('trap'); info.textContent = `${n < q.want ? 'たりないよ。' : 'おおいよ。'}もう1回 考えてみよう。${q.pay ? `（品物は ぜんぶで ${q.sum}円）` : ''}`; lay(); guard(); return; }
    done = true; note = ''; const yes = n === q.want, best = yes && put.length === Shop.few(q.want, L.coin); if (yes && !tries) hit++; if (best) star++; Snd.play(yes ? 'friend' : 'trap'); at++; lay();
    info.textContent = `${yes ? 'せいかい！' : 'ざんねん。'} ${how}。${best ? '★ いちばん少ない 枚数！' : ''}　1回で できた ${hit} / ${at}`;
    if (at < Shop.LEN) foot.replaceChildren(h('div', { className: 'btns two' }, btn(L.pay ? 'つぎの お客さん' : 'つぎの お店', () => { ask(); guard(); }, 'go'), quit()));
    else { const text = `おしまい！　${hit ? `1回で できたのは ${hit} / ${Shop.LEN}。` : 'ゆっくり 計算して、また やってみよう。'}${star ? `★は ${star}こ。` : ''}${hit === Shop.LEN ? 'お買い物の 名人だ！' : ''}`;
      foot.replaceChildren(me2 === whoami() ? toyDone(L.id, hit, (a, b) => a > b, text) : h('p', { className: 'goal', role: 'status' }, text, '　遊んでいる人が かわったので、記録は しませんでした。'), h('div', { className: 'btns two' }, btn('もう一度', () => shopPlay(level), 'go'), btn('ほかの むずかしさ', () => { shopHome(); guard(); }))); }
    foot.querySelector('button').focus({ preventScroll: true }); if (foot.scrollIntoView) foot.scrollIntoView({ block: 'nearest' }); guard(); };
  open([head('🍙', L.n), info, h('div', { className: 'shopbox' }, wares, h('div', { className: 'tray' }, total, kinds), coins, foot)], null); ask(); guard();
}
// ---- ならび あて ---- 当てるまでに 答えた回数の いちばん少ない数だけ のこす(dg.toy の line1〜3)
const Narabi = typeof DungeonNarabi === 'undefined' ? null : DungeonNarabi;
function lineHome() {
  toyN++; open([head('🐭', 'ならび あて'), h('p', {}, 'とびらの むこうに、なかまが ならんで かくれています。だれが どこに いるか、手がかりを 見ながら 当てよう。時間の制限は ありません。'),
    h('div', { className: 'list' }, ...Narabi.LEVEL.map((l, i) => row(toyBest(l.id) ? '🌟' : ['🐭', '🐸', '🐝'][i], l.n, `${l.d}（${l.max}回まで）`, toyBest(l.id) ? `${toyBest(l.id)}回` : '', () => linePlay(i)))), h('p', { className: 'dim' }, 'みぎの数は、いちばん少ない回数で 当てた記録です。'), btns(btn('あそび小屋へ', () => { toyhouse(); guard(); }))], toyhouse); guard();
}
function linePlay(level) {
  const me = ++toyN, me2 = whoami(), L = Narabi.LEVEL[level], want = Narabi.make(L), mon = k => MON[Narabi.WHO[k]]; let put = [], log = [], done = false;
  const info = h('p', { role: 'status', tabIndex: -1 }), slots = h('div', { className: 'lslot' }), pads = h('div', { className: 'btns lpad' }), foot = h('div', { className: 'lfoot' }), list = h('ol', { className: 'llog', ariaLabel: 'いままでの答え' }), say = h('span', { role: 'status', className: 'lsay' }); // say: 置いた なかまの 読み上げだけ
  pads.style.gridTemplateColumns = `repeat(${L.kinds},minmax(0,1fr))`;
  const toPad = k => { const l = [...pads.children], b = [...l.slice(k), ...l].find(b => !b.disabled); if (b) b.focus({ preventScroll: true }); }; // 押したボタンが 使えなくなっても、キーボードの 場所を なくさない
  const quit = () => btn('やめる', () => { lineHome(); }), tell = r => r.hit === L.size ? 'ぜんぶ ぴったり！' : `ぴったり ${r.hit}・ばしょちがい ${r.near}`, names = l => l.map(k => mon(k).n).join('、');
  const lay = () => { slots.replaceChildren(...Array.from({ length: L.size }, (_, i) => { const k = done ? want[i] : put[i], d = h('div', { className: k === undefined ? '' : 'in' }, k === undefined ? '？' : face(mon(k).e)); d.setAttribute('role', 'img'); d.setAttribute('aria-label', `左から${i + 1}：${k === undefined ? 'まだ' : mon(k).n}`); return d; }));
    [...pads.children].forEach((b, k) => { b.disabled = done || put.length >= L.size || !L.twin && put.includes(k); }); const [, back, ok] = foot.querySelectorAll('.three button'); if (back) { back.disabled = !put.length; ok.disabled = put.length < L.size; } };
  const add = k => { if (done || me !== toyN || put.length >= L.size || !L.twin && put.includes(k)) return; put.push(k); Snd.play('tap'); lay(); say.textContent = `左から${put.length}：${mon(k).n}`; if (put.length === L.size) foot.querySelector('.go').focus({ preventScroll: true }); else toPad(k); };
  const answer = () => { if (done || me !== toyN || put.length < L.size) return; if (log.some(g => g.put.join() === put.join())) { info.textContent = 'その ならびは、もう ためしたよ。1ぴき かえてみよう。'; Snd.play('trap'); return; }
    const r = Narabi.judge(want, put); log.push({ put, ...r }); const li = h('li', {}, h('b', {}, `${log.length}`), h('span', {}, ...put.map(k => face(mon(k).e))), h('i', {}, h('em', { className: 'hit' }, `◎${r.hit}`), h('em', { className: 'near' }, `△${r.near}`))); li.setAttribute('aria-label', `${log.length}回め：${names(put)}。${tell(r)}`); list.prepend(li);
    const win = r.hit === L.size, last = log.length >= L.max; put = []; if (!win && !last) { Snd.play(r.hit ? 'friend' : 'card'); info.textContent = `◎${tell(r).replace('・', '　△')}。　あと ${L.max - log.length}回！`; lay(); $('box').scrollTop = 0; info.focus({ preventScroll: true }); guard(); return; }
    done = true; lay(); info.textContent = win ? `せいかい！ ${names(want)}でした。` : `おしい！ こたえは ${names(want)}でした。`; const text = win ? `${log.length}回で 当てたよ。${log.length <= 4 ? 'めいたんていだ！' : ''}` : 'また ちょうせんしてね。';
    foot.replaceChildren(me2 === whoami() ? toyDone(L.id, win ? log.length : 0, (a, b) => a < b, text) : h('p', { className: 'goal', role: 'status' }, text, '　遊んでいる人が かわったので、記録は しませんでした。'), h('div', { className: 'btns two' }, btn('もう一度', () => linePlay(level), 'go'), btn('ほかの むずかしさ', lineHome)));
    foot.querySelector('button').focus({ preventScroll: true }); if (foot.scrollIntoView) foot.scrollIntoView({ block: 'nearest' }); guard(); };
  pads.append(...Array.from({ length: L.kinds }, (_, k) => { const b = btn('', () => add(k)); b.append(face(mon(k).e)); b.setAttribute('aria-label', mon(k).n); return b; }));
  foot.append(h('div', { className: 'btns three' }, quit(), btn('1つ もどす', () => { if (done || !put.length) return; const k = put.pop(); lay(); say.textContent = `${mon(k).n}を もどした`; if (!put.length) toPad(k); }), btn('こたえる', answer, 'go')));
  info.textContent = `だれが ならんでいるかな？ 下の なかまを、左から じゅんに ${L.size}ひき えらぼう。`;
  open([head('🐭', L.n), h('div', { className: 'linebox' }, info, say, slots, pads, foot, h('p', { className: 'dim lkey' }, '◎ 場所も ぴったり　△ いるけれど 場所が ちがう'), list)], null); lay(); guard();
}
// ---- にもつはこび ---- とけた問題の、おした回数の いちばん少ない数だけ のこす(dg.push)。とちゅうの盤は のこさない
const Push = typeof DungeonPush === 'undefined' ? null : DungeonPush, pushBest = q => whole(ownLog('dg.push')[q.id]);
function pushHome() {
  toyN++; const l = Push.PUSH, n = l.filter(q => pushBest(q)).length, star = l.filter(q => pushBest(q) && pushBest(q) <= q.best).length;
  open([head('📦', 'にもつはこび'), h('p', {}, 'たるを おして、ぜんぶの たるを 目じるしの上へ。たるは おすだけで、ひっぱれません。2つ いっぺんにも おせません。'), h('p', { className: 'goal' }, `とけた ${n} / ${l.length}　★ ${star}`),
    h('div', { className: 'cells pushes' }, ...l.map((q, i) => { const b = pushBest(q), s = b ? b <= q.best ? '★' : '✓' : '', e = h('button', { className: b ? 'ok' : '', onclick: () => pushPlay(i) }, h('b', {}, `${i + 1}`), h('small', {}, s || '　')); e.setAttribute('aria-label', `${i + 1}. ${q.n}：${b ? `とけた。おした回数 ${b}回${s === '★' ? '、いちばん少ない' : ''}` : 'まだ'}`); return e; })),
    h('p', { className: 'dim' }, '✓は とけた問題、★は いちばん少ない回数で とけた問題です。どの問題からでも 遊べます。'), btns(btn('あそび小屋へ', toyhouse))], toyhouse);
}
function pushPlay(i) {
  const me = ++toyN, q = Push.PUSH[i], first = Push.room(q), me2 = whoami(), back = []; let r = first, over = false, say = '';
  const info = h('p', { role: 'status', className: 'pinfo' }), grid = h('div', { className: 'push' }), foot = h('div', {}); grid.style.gridTemplateColumns = `repeat(${r.w},1fr)`; grid.style.maxWidth = `min(${r.w * 46}px,max(${r.w * 28}px,calc((88dvh - var(--rest)) * ${(r.w / r.h).toFixed(3)})))`; // 十字ボタンまで 1画面に 入るように
  const live = () => me === toyN && !$('over').hidden && grid.isConnected;
  const cells = [...Array(r.w * r.h)].map((_, c) => { const wall = r.wall.includes(c), b = h(wall ? 'i' : 'button', { className: wall ? 'wall' : '' }); if (!wall) { b.tabIndex = -1; b.onclick = () => tap(c); } return b; }); grid.replaceChildren(...cells);
  const undo = btn('1つ もどす', () => { if (over || !back.length) return; r = back.pop(); say = ''; Snd.play('card'); draw(); }), again = btn('はじめから', () => { if (over || !back.length || r === first) return; back.push(r); r = first; say = 'はじめに もどしたよ。「1つ もどす」で とりけせます。'; Snd.play('card'); draw(); });
  const pad = h('div', { className: 'ppad' }, ...[['up', '↑', 'うえ'], ['left', '←', 'ひだり'], ['right', '→', 'みぎ'], ['down', '↓', 'した']].map(([d, t, n]) => { const b = h('button', { className: d, onclick: () => go(d) }, t); b.setAttribute('aria-label', n); return b; }));
  const draw = () => {
    for (let c = 0; c < cells.length; c++) { const e = cells[c]; if (e.className === 'wall') { e.setAttribute('aria-hidden', 'true'); continue; } const box = r.box.includes(c), goal = r.goal.includes(c), man = r.p === c;
      const k = `${goal ? 'goal' : ''}${box ? ' tub' : ''}${man ? ' man' : ''}`.trim(); if (e.dataset.k === k) continue; e.dataset.k = k; e.className = k; e.replaceChildren(...(man ? [face(pref.av)] : [])); e.setAttribute('aria-label', `${Math.floor(c / r.w)}だん ${c % r.w}れつ：${[man ? 'じぶん' : '', box ? 'たる' : '', goal ? '目じるし' : ''].filter(Boolean).join('と ') || 'ゆか'}`); }
    info.textContent = `おした ${r.n}回（めざせ ${q.best}回） のこり ${r.box.filter(b => !r.goal.includes(b)).length}こ`; hint.textContent = say || (Push.stuck(r) ? 'すみに 入った たるは もう うごかせません。「1つ もどす」で もどれるよ。' : ''); undo.disabled = !back.length; again.disabled = r === first; walk.textContent = say ? '' : `${Math.floor(r.p / r.w)}だん ${r.p % r.w}れつ`; sure = false; quit.textContent = 'やめる';
  };
  const hint = h('p', { role: 'status', className: 'dim phint' }), walk = h('span', { role: 'status', className: 'pwalk' }); let sure = false;
  const quit = btn('やめる', () => { if (!over && r !== first && !sure) { sure = true; quit.textContent = 'ほんとうに？'; guard(); return; } pushHome(); });
  const set = n => { back.push(r); if (back.length > 2000) back.shift(); const push = n.n > r.n, on = push && n.box.some(b => n.goal.includes(b) && !r.box.includes(b)); r = n; say = ''; Snd.play(on ? 'friend' : push ? 'pop' : 'step'); draw(); if (Push.done(r)) finish(); };
  const go = d => { if (over || !live()) return; const n = Push.step(r, d); if (n) return set(n); say = r.box.includes(r.p + Push.DIR[d][0] + Push.DIR[d][1] * r.w) ? 'その たるは、そっちへは おせません。' : ''; draw(); };
  const tap = c => { if (over || !live() || c === r.p) return; const d = Object.keys(Push.DIR).find(k => r.p + Push.DIR[k][0] + Push.DIR[k][1] * r.w === c); if (d) return go(d); if (r.box.includes(c)) { say = 'となりに 立つと おせるよ。'; return draw(); } const p = Push.path(r, c); if (!p) { say = 'そこへは まだ 行けません。'; return draw(); } let n = r; for (const k of p) n = Push.step(n, k); set(n); };
  const finish = () => { // とけた
    over = true; walk.textContent = ''; const old = pushBest(q), mine = me2 === whoami(); if (mine && (!old || r.n < old)) ownLog('dg.push', o => { o[q.id] = r.n; });
    const text = `とけた！ ${r.n}回 おしたよ。${r.n <= q.best ? '★ いちばん少ない回数！' : `いちばん少ないのは ${q.best}回。`}`; info.replaceWith(mine ? toyDone('push', 0, () => false, text) : h('p', { className: 'goal', role: 'status' }, text)); hint.textContent = !mine ? '遊んでいる人が かわったので、記録は しませんでした。' : old && r.n < old ? `まえより ${old - r.n}回 少なくなった！` : ''; for (const e of cells) if (e.onclick) e.disabled = true;
    const next = Push.PUSH[i + 1]; foot.replaceChildren(btns(next ? btn('つぎの問題', () => pushPlay(i + 1), 'go') : null, btn('もう一度', () => pushPlay(i)), btn('問題の一覧へ', pushHome))); guard();
  };
  foot.replaceChildren(h('div', { className: 'pctl' }, pad, h('div', { className: 'pbtn' }, undo, again, quit)));
  open([head('📦', `${i + 1}. ${q.n}`), info, grid, hint, walk, foot], null); draw(); guard(); pushKey = d => { if (live() && !over) { go(d); return true; } return false; };
}
let pushKey = null;
document.addEventListener('keydown', e => { const k = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key]; if (k && pushKey && !e.metaKey && !e.ctrlKey && !e.altKey && !$('over').hidden && pushKey(k)) e.preventDefault(); });
// ---- ちえの道場 ---- 記録は この端末の中だけ(dg.dojo)
const dojoDone = id => (ownLog('dg.dojo')[id] === 1 ? 1 : 0);
function dojo() {
  toyN++; open([head('ハンコ', 'ちえの道場'), h('p', {}, '決まった手数で といてみよう。くじ運は なし。おなじことをすれば、いつも おなじ結果になるよ。'), h('p', { className: 'goal' }, `とけた問題　${DOJO.filter(q => dojoDone(q.id)).length} / ${DOJO.length}`),
    Craft ? h('div', { className: 'btns' }, btn('道場の問題を つくる', craftHome)) : null,
    h('div', { className: 'list' }, ...DOJO.map((q, i) => row(dojoDone(q.id) ? '🌟' : CLS[q.cls].e, `${i + 1}. ${q.n}`, `${dojoGoal(q)}・${CLS[q.cls].n}`, dojoDone(q.id) ? 'とけた！' : '', () => dojoPlay(q)))), h('p', { className: 'dim' }, 'はじめて とけると、じぶんの部屋で つかえる おれい券が 1まい もらえます。冒険の記録や図鑑には 入りません。'), btns(btn('あそび小屋へ', toyhouse))], toyhouse);
}
const dojoGoal = q => `${q.max}手で ${q.goal === 'stairs' ? '階段の上まで 行く' : '敵を ぜんぶ たおす'}`;
function dojoGuide() { const q = run.dojo; $('guide').hidden = false; $('guide').className = 'dojo'; $('guide').replaceChildren(h('b', {}, `「${q.n}」 あと${Math.max(0, q.max - run.n)}手`), h('span', {}, `${dojoGoal(q)}。${q.h}`)); }
function dojoPlay(q) { stopAuto(); close(); run = { lesson: 1, dojo: q, n: 0, av: pref.av }; start(puzzle(q)); dojoGuide(); view.resize(); view.refresh(); }
function dojoLeave() { toTitle(); enterVillage(); dojo(); }
const dojoWay = q => q.way.map(([t, id, d], i) => `${i + 1}. ${t === 'wait' ? '足ぶみ' : `${t === 'move' ? '' : `${t === 'cast' ? SPELL[id].n : ITEM[id].n}を `}${LABEL[KEY.indexOf(d)]}へ${t === 'move' ? ' うごく' : ''}`}`);
function dojoEnd(ok) {
  if (run.craft) return craftEnd(ok);
  stopAuto(); release(); const q = run.dojo, first = ok && !dojoDone(q.id), i = DOJO.indexOf(q), next = DOJO[i + 1]; if (first) { ownLog('dg.dojo', o => { o[q.id] = 1; }); roomSet(r => { r.t++; }); }
  Snd.play(ok ? 'win' : 'trap'); if (ok) buzz([20, 40, 30]); const menu = () => { toTitle(); enterVillage(); dojo(); };
  open([h('h2', {}, ok ? 'おみごと！' : 'ざんねん…'), h('p', {}, ok ? `「${q.n}」を ${run.n}手で といた！` : `${game.s.over ? 'たおれてしまった。' : '手数を 使いきった。'}なんどでも やりなおせるよ。`), first ? h('p', { className: 'goal' }, 'おれい券を 1まい もらった！') : null,
    btns(ok && next ? btn('つぎの問題', () => dojoPlay(next), 'go') : null, btn('もう一度', () => dojoPlay(q), ok ? '' : 'go'), ok ? null : btn('答えを見る', () => open([h('h2', {}, `「${q.n}」の 答え`), ...dojoWay(q).map(t => h('p', {}, t)), btns(btn('やってみる', () => dojoPlay(q), 'go'), btn('道場にもどる', menu))], null)), btn('道場にもどる', menu))], null);
}
// ---- 道場の問題を つくる ---- 記録は この端末の中だけ(dg.craft)。list=のこした問題(リンクの文字) done=とけた問題の印
const Craft = typeof DungeonCraft !== 'undefined' ? DungeonCraft : null; // craft.js が読めなくても、ほかは動く
const CRAFT_BACK = { edit: 'つくる画面に もどる', saved: 'のこした問題に もどる', link: 'タイトルへ' };
let draft = null, draftWho = null, tool = 'wall'; // draft=つくりかけ(solved は しまわない)。draftWho=その持ち主
function craftRec() {
  const o = ownLog('dg.craft'), list = [...new Set(Array.isArray(o.list) ? o.list : [])].filter(c => Craft.decode(c)).slice(0, Craft.KEEP);
  return { list, done: (Array.isArray(o.done) ? o.done : []).filter(k => typeof k === 'string').slice(-200), draft: Craft.draftOf(o.draft) };
}
const craftSet = f => { const o = craftRec(); f(o); ownLog('dg.craft', () => o); };
const keepDraft = () => craftSet(o => { o.draft = draft ? { ...draft.p, n: Craft.cleanName(draft.p.n) } : null; });
function syncDraft() { // 持ち主が かわったら(はじめて開く時も)、その人の つくりかけに 切りかえる。とけた印は つけない
  const who = whoami(); if (draftWho === who) return false;
  draftWho = who; const p = craftRec().draft; draft = p ? { p, solved: '' } : null; return true;
}
const craftStale = () => { if (!syncDraft()) return false; draft ? craftEdit() : craftHome(); return true; }; // 前の人の画面は 使わない
function craftWho() { // 記録の持ち主が わかった・かわった時。ひらいている 前の人の画面を かえる
  if (!Craft || !syncDraft() || $('over').hidden) return;
  if ($('box').querySelector('.craft-tools')) draft ? craftEdit() : craftHome(); else if ($('box').querySelector('.craft-own')) craftHome();
}
const craftDone = p => craftRec().done.includes(Craft.body(p));
const craftGoal = p => dojoGoal({ max: p.max, goal: p.g });
const craftName = id => (Object.hasOwn(Craft.MONS, id) ? MON[id].n : Object.hasOwn(Craft.ITEMS, id) ? ITEM[id].n : { '': 'ゆか', wall: 'かべ', hero: '主人公', stairs: '階段', erase: 'けす' }[id]);
function craftPic(id) { // 盤と えらぶ所の 絵
  if (id === 'hero') return [face(pref.av)]; if (id === 'stairs') return [h('b', {}, '段')]; if (id === 'erase') return [h('b', {}, '✕')];
  if (Object.hasOwn(Craft.MONS, id)) return [face(MON[id].e)]; if (Object.hasOwn(Craft.ITEMS, id)) return [face(ITEM[id].e), h('small', {}, Craft.ITEMS[id].s)]; return [];
}
const craftKind = id => (Object.hasOwn(Craft.ITEMS, id) ? 'item' : Object.hasOwn(Craft.MONS, id) ? 'mon' : id);
function craftCell(el, id, i) {
  el.className = craftKind(id); el.replaceChildren(...craftPic(id).map(x => { if (x.setAttribute) x.setAttribute('aria-hidden', 'true'); return x; }));
  el.setAttribute('aria-label', `上から${Math.floor(i / Craft.SIZE) + 1}・左から${i % Craft.SIZE + 1}：${craftName(id)}`);
}
const bagText = p => (p.bag.length ? p.bag.map(craftName).join('・') : 'なし');
const twice = (text, fn) => { const b = btn(text, () => { if (b.dataset.sure) return fn(); b.dataset.sure = 1; b.textContent = `もう一度おすと ${text}`; guard(); }); return b; }; // けす時は 2回押し
function craftHome() {
  syncDraft(); const o = craftRec();
  open([head('ハンコ', '問題を つくる'), h('p', { className: 'craft-own' }, 'じぶんで 道場の問題を つくれます。じぶんで とけたら、のこしたり、リンクで 家族に 送ったり できます。'),
    btns(btn(draft ? 'つくりかけを ひらく' : 'あたらしく つくる', () => { if (craftStale()) return; draft = draft || { p: Craft.blank(), solved: '' }; craftEdit(); }, 'go'), draft ? twice('つくりかけを けす', () => { if (!syncDraft()) { draft = null; keepDraft(); } craftHome(); }) : null),
    h('h3', {}, `のこした問題　${o.list.length} / ${Craft.KEEP}`),
    o.list.length ? h('div', { className: 'list' }, ...o.list.map(c => { const p = Craft.decode(c); return row('ハンコ', p.n, craftGoal(p), o.done.includes(Craft.body(p)) ? 'とけた！' : '', () => craftView(c)); })) : h('p', { className: 'dim' }, 'まだ ありません。'),
    h('p', { className: 'dim' }, '問題は この端末の中だけに のこります。おれい券や 冒険の記録は かわりません。'), btns(btn('道場にもどる', dojo))], dojo);
}
function craftView(c) { // のこした問題
  const p = Craft.decode(c); if (!p) return craftHome();
  syncDraft(); open([h('p', { className: 'craft-own dim' }, 'のこした問題'), ...craftInfo(p), btns(btn('この問題に いどむ', () => craftPlay(p, 'saved'), 'go'), btn('リンクを送る', () => craftSend(p, () => craftView(c))), (draft ? twice : btn)(draft ? 'つくりかけを けして これを もとに つくる' : 'これを もとに つくる', () => { if (syncDraft()) return craftHome(); draft = { p: Craft.decode(c), solved: Craft.body(p) }; craftEdit(); }), twice('けす', () => { craftSet(o => { o.list = o.list.filter(x => x !== c); }); craftHome(); }), btn('もどる', craftHome))], craftHome);
}
function craftInfo(p) { // 中身の確かめ。名前は 文字として出す
  const board = h('div', { className: 'craft view' }, ...p.b.map((v, i) => { const e = h('span', {}); craftCell(e, v, i); e.setAttribute('role', 'img'); return e; }));
  return [head('ハンコ', p.n), h('p', { className: 'goal' }, craftGoal(p), craftDone(p) ? h('span', {}, '　とけた！') : null), board, h('p', { className: 'dim' }, `体力 ${Craft.HPS[p.hp]}・はじめの もちもの：${bagText(p)}`)];
}
function craftOpen(code) { // 送られてきたリンク
  const p = code === null ? null : Craft.decode(code);
  if (!p) return open([h('h2', {}, 'ひらけませんでした'), h('p', {}, 'この問題のリンクは こわれているか、この版では 開けません。送ってくれた人に もう一度 送ってもらってください。'), btns(btn('とじる', close, 'go'))]);
  open([h('p', { className: 'dim' }, '道場の問題が とどきました。'), ...craftInfo(p), btns(btn('この問題に いどむ', () => craftPlay(p, 'link'), 'go'), btn('とじる', close))]);
}
function craftEdit() {
  const d = draft, p = d.p, N = Craft.SIZE, info = h('p', { role: 'status', className: 'goal' });
  const cells = p.b.map((v, i) => h('button', { onclick: () => put(i) })), board = h('div', { className: 'craft' }, ...cells);
  board.onkeydown = e => { const i = cells.indexOf(e.target), k = { ArrowLeft: i % N ? -1 : 0, ArrowRight: i % N < N - 1 ? 1 : 0, ArrowUp: -N, ArrowDown: N }[e.key]; if (i < 0 || k === undefined) return; e.preventDefault(); const c = cells[i + k]; if (c) c.focus(); };
  const tools = ['wall', 'hero', 'stairs', 'erase', ...Object.keys(Craft.MONS), ...Object.keys(Craft.ITEMS)].map(id => { const b = btn('', () => { tool = id; info.textContent = Object.hasOwn(Craft.MONS, id) ? `${craftName(id)}：${Craft.MONS[id].d}` : Object.hasOwn(Craft.ITEMS, id) ? `${craftName(id)}：${ITEM[id].d}` : id === 'erase' ? 'けすマスを タップ' : `${craftName(id)}を 置くマスを タップ`; paint(); }); b.replaceChildren(...craftPic(id)); b.dataset.tool = id; b.setAttribute('aria-label', craftName(id)); return b; });
  const goalB = btn('', () => { p.g = p.g === 'kill' ? 'stairs' : 'kill'; paint(); }), hpB = btn('', () => { p.hp = (p.hp + 1) % Craft.HPS.length; paint(); }), moves = h('b', {}), less = btn('−', () => { p.max = Math.max(1, p.max - 1); paint(); }), more = btn('＋', () => { p.max = Math.min(Craft.MOVES, p.max + 1); paint(); });
  less.setAttribute('aria-label', '手数を へらす'); more.setAttribute('aria-label', '手数を ふやす');
  const hold = btn('', () => { if (full()) return say(); p.bag.push(tool); paint(); }), bag = h('div', { className: 'craft-bag' });
  const name = h('input', { type: 'text', value: p.n, maxLength: Craft.NAME, placeholder: 'わたしの問題', autocomplete: 'off', oninput: () => { p.n = name.value; if (!craftStale()) keepDraft(); } }); name.setAttribute('aria-label', `問題の名前(${Craft.NAME}文字まで)`);
  const state = h('p', { className: 'dim', role: 'status' });
  const named = () => ({ ...p, n: Craft.cleanName(p.n) || 'わたしの問題' });
  const save = btn('のこす', () => { if (craftStale()) return; const c = Craft.encode(named()); if (!c || !ok()) return; const o = craftRec(); if (o.list.includes(c)) { state.textContent = 'もう のこして あります。'; return; } if (o.list.length >= Craft.KEEP) { state.textContent = `のこせるのは ${Craft.KEEP}問まで。いらない問題を けしてください。`; return; } craftSet(o => { o.list.unshift(c); }); if (!craftRec().list.includes(c)) { state.textContent = 'この端末には のこせませんでした。リンクを 送ってください'; return; } Snd.play('chest'); state.textContent = `のこしました。（${o.list.length + 1} / ${Craft.KEEP}）`; });
  const send = btn('リンクを送る', () => { if (!craftStale() && ok()) craftSend(named(), craftEdit); });
  const test = btn('ためす', () => { if (craftStale()) return; const f = Craft.fault(p); if (f) { info.textContent = f; return; } craftPlay(named(), 'edit'); }, 'go');
  const ok = () => !!d.solved && Craft.body(p) === d.solved; // じぶんで とけた形のままのときだけ
  const full = () => p.b.filter(v => Object.hasOwn(Craft.ITEMS, v)).length + p.bag.length >= Craft.MAXITEM, say = () => { info.textContent = `道具は ぜんぶで ${Craft.MAXITEM}こまでです`; };
  const put = i => {
    const old = p.b[i], v = tool === 'erase' || old === tool ? '' : tool;
    if (Object.hasOwn(Craft.MONS, v) && !Object.hasOwn(Craft.MONS, old) && p.b.filter(x => Object.hasOwn(Craft.MONS, x)).length >= Craft.MAXMON) { info.textContent = `敵は ${Craft.MAXMON}匹までです`; return; }
    if (Object.hasOwn(Craft.ITEMS, v) && !Object.hasOwn(Craft.ITEMS, old) && full()) return say();
    if (v === 'hero' || v === 'stairs') p.b.forEach((x, j) => { if (x === v) p.b[j] = ''; });
    p.b[i] = v; Snd.play('place'); info.textContent = v ? `${craftName(v)}を 置きました` : old ? `${craftName(old)}を どけました` : ''; paint();
  };
  const paint = () => {
    if (craftStale()) return; keepDraft();
    cells.forEach((c, i) => craftCell(c, p.b[i], i));
    for (const b of tools) { const on = b.dataset.tool === tool; b.className = on ? 'sel' : ''; b.setAttribute('aria-pressed', String(on)); }
    goalB.textContent = `目標：${p.g === 'kill' ? '敵を ぜんぶ たおす' : '階段の上まで 行く'}`; hpB.textContent = `体力：${Craft.HPS[p.hp]}`; moves.textContent = `${p.max}手`; less.disabled = p.max <= 1; more.disabled = p.max >= Craft.MOVES;
    hold.hidden = !Object.hasOwn(Craft.ITEMS, tool); hold.textContent = hold.hidden ? '' : `「${craftName(tool)}」を はじめから もつ`;
    bag.replaceChildren(h('span', {}, `はじめの もちもの：${p.bag.length ? '' : 'かさ だけ'}`), ...p.bag.map((id, k) => { const b = btn('', () => { p.bag.splice(k, 1); paint(); }); b.replaceChildren(...craftPic(id)); b.setAttribute('aria-label', `もちものの ${craftName(id)}を はずす`); return b; }));
    save.disabled = send.disabled = !ok(); state.textContent = ok() ? 'じぶんで とけました。のこしたり 送ったり できます。' : '「ためす」で じぶんで とけると、のこす・送るが できます。';
  };
  open([head('ハンコ', '問題を つくる'), h('p', { className: 'dim' }, '下から えらんで、マスを タップ。同じものを もう一度 置くと どきます。'), board, info, h('div', { className: 'craft-tools' }, ...tools), hold, bag,
    h('div', { className: 'btns' }, goalB), h('div', { className: 'craft-row' }, h('span', {}, '手数'), less, moves, more, hpB), h('label', { className: 'craft-name' }, `名前（${Craft.NAME}文字まで）`, name), state,
    h('div', { className: 'btns' }, test), h('div', { className: 'btns two' }, save, send), btns(twice('ぜんぶ けす', () => { if (craftStale()) return; draft = { p: Craft.blank(), solved: '' }; craftEdit(); }), btn('もどる', craftHome))], craftHome);
  paint();
}
function craftSend(p, back) {
  const code = Craft.encode(p); if (!code) return back();
  const url = `${location.origin}${location.pathname}#q=${code}`, note = h('p', { role: 'status', className: 'goal' }), box = h('textarea', { className: 'link', readOnly: true, rows: 4, value: url }); box.setAttribute('aria-label', '問題のリンク');
  const copy = () => { const no = () => { box.focus(); box.select(); note.textContent = 'うえの文字を 長押しして コピーしてください。'; }; if (!navigator.clipboard) return no(); navigator.clipboard.writeText(url).then(() => { note.textContent = 'コピーしました。'; }, no); };
  open([head('てがみ', 'リンクを送る'), h('p', { className: 'craft-own' }, `「${p.n}」のリンクです。入っているのは 問題と 名前だけです。`), box, note,
    btns(btn('コピーする', copy, 'go'), navigator.share ? btn('共有する', () => { navigator.share({ title: '我が家ダンジョンの問題', url }).catch(() => {}); }) : null, btn('もどる', back))], back);
}
function craftPlay(p, from) { const q = Craft.build(p); if (!q) return; stopAuto(); close(); run = { lesson: 1, dojo: q, n: 0, av: pref.av, craft: { p, from, who: whoami() } }; start(puzzle(q)); dojoGuide(); view.resize(); view.refresh(); }
function craftLeave(from) { toTitle(); if (from === 'link') return; enterVillage(); syncDraft(); if (from === 'edit' && draft) craftEdit(); else craftHome(); }
function craftEnd(ok) {
  stopAuto(); release(); const q = run.dojo, { p, from, who } = run.craft, n = run.n, key = Craft.body(p);
  syncDraft(); const mineNow = from === 'edit' && !!draft && who === whoami(); // 途中で 持ち主が かわったら、とけた印は つけない
  if (ok) { craftSet(o => { o.done = [...o.done.filter(k => k !== key), key]; }); if (mineNow) draft.solved = key; }
  Snd.play(ok ? 'win' : 'trap'); if (ok) buzz([20, 40, 30]);
  open([h('h2', {}, ok ? 'おみごと！' : 'ざんねん…'), h('p', {}, ok ? `「${q.n}」を ${n}手で といた！` : `${game.s.over ? 'たおれてしまった。' : '手数を 使いきった。'}なんどでも やりなおせるよ。`), ok && mineNow ? h('p', { className: 'goal' }, 'これで のこしたり 送ったり できます。') : null,
    btns(btn('もう一度', () => craftPlay(p, from), ok ? '' : 'go'), btn(CRAFT_BACK[from], () => craftLeave(from), ok ? 'go' : ''))], null);
}
function craftLink() { // URL の # の後ろの問題。読んだら # は消す(開き直すたびに 出ないように)
  const kind = (/^#([qcmr])=/.exec(location.hash) || [])[1]; if (!kind || !(kind === 'm' ? Oru : kind === 'r' ? Meiro : Craft)) return;
  const code = location.hash.slice(3); history.replaceState(history.state, '', location.pathname + location.search);
  if (!$('play').hidden) { save(); toTitle(); } // とちゅうの冒険は 保存してから
  if (!$('village').hidden) $('vBack').onclick(); // 村にいたら、もどるボタンと同じ片づけ(村の曲も止める)
  kind === 'r' ? meiroGot(code) : kind === 'm' ? oruGot(code) : kind === 'c' ? dareGot(code) : craftOpen(code);
}
window.addEventListener('hashchange', craftLink);
document.addEventListener('visibilitychange', () => { if (!document.hidden) craftWho(); });
// ---- オルゴール ---- 曲の形は orugoru.js。端末の中の dg.orugoru に 人ごと(list=のこした曲(リンクの文字) draft=つくりかけ by=作った人の名前)。おこづかいは ない
const Oru = typeof DungeonOrugoru !== 'undefined' ? DungeonOrugoru : null; // orugoru.js が読めなくても、ほかは動く
let oruMem = null; // 保存できない端末では、開いている間だけ おぼえる
function oruTake() { // ログインする前(guest)に 作った曲と つくりかけは、ログインした人が ひきつぐ。6曲を こえる分は guest に のこす
  const all = { ...plain(oruMem || store.get('dg.orugoru', {})) }, who = whoami(); if (who === 'guest' || !all.guest) return all;
  const songs = v => [...new Set(Array.isArray(v.list) ? v.list : [])].filter(c => Oru.decode(c)), g = { ...plain(all.guest) }, me = { ...plain(all[who]) }, mine = songs(me).slice(0, Oru.KEEP), rest = []; let moved = false;
  for (const c of songs(g)) { if (mine.includes(c)) moved = true; else if (mine.length < Oru.KEEP) { mine.push(c); moved = true; } else rest.push(c); }
  const has = d => { const s = Oru.clean(d); return !!s && Oru.count(s.cells) > 0; };
  if (has(g.draft) && !has(me.draft)) { me.draft = g.draft; delete g.draft; moved = true; }
  if (!me.by && g.by) { me.by = g.by; moved = true; }
  if (!moved) return all;
  all[who] = { ...me, list: mine }; all.guest = { ...g, list: rest };
  try { localStorage.setItem('dg.orugoru', JSON.stringify(all)); oruMem = null; } catch (e) { oruMem = all; }
  return all;
}
function oruBook() {
  const o = plain(oruTake()[whoami()]), list = [...new Set(Array.isArray(o.list) ? o.list : [])].filter(c => Oru.decode(c)).slice(0, Oru.KEEP), draft = Oru.clean(o.draft);
  return { list, draft, from: draft && list.includes(o.draft.from) ? o.draft.from : '', by: Oru.cleanBy(o.by) };
}
function oruSet(f) { // のこせたら true
  const o = oruBook(); f(o); const all = { ...oruTake(), [whoami()]: { list: o.list, draft: o.draft && { ...o.draft, from: o.from }, by: o.by } };
  try { localStorage.setItem('dg.orugoru', JSON.stringify(all)); oruMem = null; return true; } catch (e) { oruMem = all; return false; }
}
const ORU_NOSAVE = 'この端末では 保存できませんでした。とじるまでは のこります。';
// 鳴らすのは 1つだけ。聞く・作る画面では、とまっている間は 無音(タイトルや村の曲と おなじ曲でも とめられるように)。画面を出ると、いまの画面の曲に もどす
const oruBack = () => { if (!game) Snd.bgm($('village').hidden ? 'title' : 'village'); else if (game.s.over) Snd.bgm(null); else music(); };
function oruStop() { const p = oruNow; if (!p) return; oruNow = null; clearInterval(p.timer); p.off(); if (oruQuiet) Snd.bgm(null); else oruBack(); }
function oruLeave() { const q = oruQuiet; oruQuiet = false; if (oruNow) oruStop(); else if (q) oruBack(); }
function oruStart(key, el, go, off, tick) { // el が 画面から なくなる・窓が とじる・人が かわる と とまる
  oruStop(); Snd.unlock(); go(); const p = oruNow = { key, off, who: whoami() }, t0 = performance.now();
  p.timer = setInterval(() => { if (!el.isConnected || $('over').hidden || document.hidden || p.who !== whoami()) oruStop(); else if (tick) tick(t0); }, 40);
}
const oruMute = () => Snd.bgmOn ? '' : 'いまは 音が出ない設定です（BGMが オフ）。「設定」で BGMを オンに すると 聞こえます。';
function oruPlayer(key, song, say, lit) { // じぶんの曲の「きく / とめる」。lit(こま) = いま鳴っている こま(-1 = とまった)
  const b = btn('▶ きく', () => {
    if (oruNow && oruNow.key === key) return oruStop();
    const s = song(); if (!Oru.count(s.cells)) { say.textContent = 'まだ 音が ありません。マスを おしてね。'; return; }
    say.textContent = oruMute();
    oruStart(key, b, () => Snd.tune(Oru.music(s)), () => { b.textContent = '▶ きく'; if (lit) lit(-1); }, lit && (t0 => { const at = Snd.at; lit(at >= 0 ? at : Math.floor((performance.now() - t0) / 1000 / Oru.music(song()).b) % Oru.COLS); }));
    b.textContent = '■ とめる';
  }, 'go');
  return b;
}
const oruSay = () => h('p', { role: 'status', className: 'orusay' });
const oruKind = s => `${Oru.WAVES[s.w].n}・${Oru.SPEEDS[s.s].n}`;
function oruOpen(title, body, back, quiet) { const t = head('🎵', title); t.className = 'oru-h'; open([t, h('div', { className: 'oru' }, ...body)], back); oruOwner = whoami(); if (quiet) { oruQuiet = true; Snd.bgm(null); } guard(); }
function oruWho() { if (Oru && !$('over').hidden && $('box').querySelector('.oru') && oruOwner !== whoami()) oruHome(); } // 人が かわった時だけ、前の人の画面を かえる(記録は なんども とどく)
function oruHome() {
  const n = oruBook().list.length;
  oruOpen('オルゴール', [h('p', { className: 'oru-own' }, 'ゲームの曲を 聞いたり、じぶんの曲を 作ったり できます。'), h('div', { className: 'list' },
    row('🎧', 'きく', 'ゲームの曲を えらんで 聞く', '', oruListen), row('🎹', 'つくる', 'マスを おして、じぶんの曲を 作る', '', oruMake), row('📒', 'のこした曲', '聞く・なおす・送る', `${n} / ${Oru.KEEP}`, oruSaved)), btns(btn('あそび小屋へ', () => { toyhouse(); guard(); }))], toyhouse);
}
function oruListen() {
  const say = oruSay(); say.textContent = oruMute();
  const list = Oru.tracks(Net.meta).map(t => {
    if (!t.open) { const r = row('❔', t.n, t.d); r.classList.add('yet'); return r; }
    const b = row('🎵', t.n, t.d, '▶ きく', () => {
      if (oruNow && oruNow.key === t.k) return oruStop();
      say.textContent = oruMute();
      oruStart(t.k, b, () => Snd.bgm(t.k), () => { b.classList.remove('sel'); b.setAttribute('aria-pressed', 'false'); b.querySelector('.r').textContent = '▶ きく'; });
      b.classList.add('sel'); b.setAttribute('aria-pressed', 'true'); b.querySelector('.r').textContent = '■ とめる';
    });
    b.setAttribute('aria-pressed', 'false'); return b;
  });
  oruOpen('曲を きく', [h('p', { className: 'oru-own' }, 'おすと 鳴ります。もう一度 おすと とまります。'), say, h('div', { className: 'list' }, ...list), btns(btn('もどる', oruHome))], oruHome, true);
}
function oruMake() {
  const who = whoami(), o = oruBook(), song = o.draft || Oru.blank(), HALF = Oru.COLS / 2, undo = [], say = oruSay(), info = h('p', { className: 'oru-from' });
  let from = o.from, page = 0, cur = { c: 0, r: 0 }, now = -1, follow = true;
  const stale = () => { if (who === whoami()) return false; oruHome(); return true; };
  const keep = () => { if (!oruSet(x => { x.draft = { ...song, n: Oru.cleanName(song.n) }; x.from = from; })) say.textContent = ORU_NOSAVE; };
  const playing = () => !!oruNow && oruNow.key === 'make', leaveFollow = () => { if (playing()) follow = false; }, // 鳴っている間に 手で うごかしたら、ページは 追いかけない
     retune = () => { if (playing()) Snd.tune(Oru.music(song), true); };
  const note = r => r === Oru.ROWS - 1 ? 'たかいド' : Oru.NOTES[r];
  const nums = Array.from({ length: HALF }, () => h('b', {})), cells = [];
  const grid = h('div', { className: 'oru-grid' }, h('i', {}), ...nums);
  for (let r = Oru.ROWS - 1; r >= 0; r--) {
    grid.append(h('i', {}, r === Oru.ROWS - 1 ? 'ド↑' : Oru.NOTES[r])); cells[r] = [];
    for (let i = 0; i < HALF; i++) { const b = btn('', () => tap(page * HALF + i, r)); b.onfocus = () => { cur = { c: page * HALF + i, r }; roving(); }; cells[r][i] = b; grid.append(b); }
  }
  for (const n of nums) n.setAttribute('aria-hidden', 'true');
  for (const e of grid.querySelectorAll('i')) e.setAttribute('aria-hidden', 'true');
  grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', '音の マス。矢印キーで うごけます');
  const pages = [0, 1].map(p => btn(`${p * HALF + 1}〜${(p + 1) * HALF}こま`, () => { leaveFollow(); page = p; cur = { c: p * HALF + cur.c % HALF, r: cur.r }; paint(); }));
  const roving = () => cells.forEach((l, r) => l.forEach((b, i) => { b.tabIndex = r === cur.r && page * HALF + i === cur.c ? 0 : -1; }));
  const paint = () => {
    if (Math.floor(cur.c / HALF) !== page) cur = { c: page * HALF + cur.c % HALF, r: cur.r };
    cells.forEach((l, r) => l.forEach((b, i) => { const c = page * HALF + i, on = song.cells[c] >> r & 1; b.className = `${on ? 'on' : ''}${c === now ? ' now' : ''}`; b.textContent = on ? '♪' : ''; b.setAttribute('aria-label', `${c + 1}こまめ、${note(r)}、${on ? 'あり' : 'なし'}`); }));
    nums.forEach((n, i) => { const c = page * HALF + i; n.textContent = c + 1; n.className = c === now ? 'now' : ''; });
    pages.forEach((b, p) => { b.setAttribute('aria-pressed', String(p === page)); b.classList.toggle('now', now >= 0 && Math.floor(now / HALF) === p); });
    const saved = from && Oru.decode(from); info.textContent = saved ? `「${saved.n}」を なおしています。「のこす」で 上書きします。` : 'あたらしい曲です。';
    wave.textContent = `音色：${Oru.WAVES[song.w].n}`; speed.textContent = `はやさ：${Oru.SPEEDS[song.s].n}`; back1.disabled = !undo.length; roving();
  };
  const lit = at => { if (at === now) return; now = at; if (at >= 0 && follow) page = Math.floor(at / HALF); if (at < 0) follow = true; paint(); };
  const change = f => { const u = { cells: song.cells.slice(), by: song.by, from, n: song.n }; f(); if (u.n === song.n) delete u.n; /* 題名は、この操作で 消した時だけ もどす */ undo.push(u); if (undo.length > 100) undo.shift(); say.textContent = ''; keep(); retune(); paint(); };
  const tap = (c, r) => { if (stale()) return; leaveFollow(); const next = Oru.toggle(song.cells, c, r);
    if (!next) { say.textContent = '1こまに 音は 2つまでです。どれかを もう一度おして けしてね。'; return; }
    change(() => { song.cells = next; });
    if (next[c] >> r & 1) { say.textContent ||= oruMute(); if (!playing()) { Snd.unlock(); Snd.note(Oru.MIDI[r], Oru.WAVES[song.w].w); } } };
  grid.onkeydown = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!d || e.altKey || e.ctrlKey || e.metaKey) return; e.preventDefault();
    leaveFollow(); cur = { c: Math.max(0, Math.min(Oru.COLS - 1, cur.c + d[0])), r: Math.max(0, Math.min(Oru.ROWS - 1, cur.r + d[1])) }; page = Math.floor(cur.c / HALF); paint(); cells[cur.r][cur.c % HALF].focus(); };
  const play = oruPlayer('make', () => song, say, lit);
  const back1 = btn('1つ もどす', () => { if (stale() || !undo.length) return; const u = undo.pop(); song.cells = u.cells; song.by = u.by; from = u.from; if ('n' in u) song.n = name.value = u.n; say.textContent = '1つ もどしました。'; keep(); retune(); paint(); });
  const wave = btn('', () => { if (stale()) return; song.w = (song.w + 1) % Oru.WAVES.length; keep(); retune(); paint(); if (!playing()) { Snd.unlock(); Snd.note(Oru.MIDI[0], Oru.WAVES[song.w].w); } });
  const speed = btn('', () => { if (stale()) return; song.s = (song.s + 1) % Oru.SPEEDS.length; keep(); if (playing()) Snd.tune(Oru.music(song)); paint(); });
  const fresh = (next, text) => { if (stale()) return; const old = from && Oru.decode(from); change(() => { song.cells = next; song.by = ''; if (old) { from = ''; song.n = ''; name.value = ''; } }); say.textContent ||= old ? `${text}「${old.n}」は そのまま のこっています。` : text; };
  const omakase = btn('おまかせ', () => fresh(Oru.auto(), 'おまかせで 作りました。「きく」で 聞いてね。'));
  const wipe = btn('ぜんぶ けす', () => { if (!wipe.dataset.sure) { wipe.dataset.sure = 1; wipe.textContent = 'もう一度おすと ぜんぶ けす'; guard(); return; } delete wipe.dataset.sure; wipe.textContent = 'ぜんぶ けす'; fresh(Oru.empty(), 'ぜんぶ けしました。'); });
  wipe.onblur = () => { delete wipe.dataset.sure; wipe.textContent = 'ぜんぶ けす'; };
  const name = h('input', { type: 'text', value: song.n, maxLength: Oru.NAME * 2 /* 絵文字は 2文字と 数えるので。切りそろえは Oru.cleanName */, placeholder: Oru.DEFNAME, autocomplete: 'off' });
  name.oninput = () => { if (who !== whoami()) return; song.n = name.value; keep(); };
  const save = btn('のこす', () => { if (stale()) return;
    const code = Oru.encode({ ...song, n: Oru.cleanName(song.n) || Oru.DEFNAME }); if (!code) { say.textContent = 'まだ 音が ありません。マスを おしてね。'; return; }
    if (!Oru.decode(code)) { say.textContent = 'この題名では のこせませんでした。題名を かえてみてね。'; return; }
    const l = oruBook().list, i = l.indexOf(from); if (i < 0 && !l.includes(code) && l.length >= Oru.KEEP) { say.textContent = `のこせるのは ${Oru.KEEP}曲までです。「のこした曲」で どれかを けしてね。`; return; }
    if (i >= 0) l[i] = code; else if (!l.includes(code)) l.push(code);
    song.n = name.value = Oru.decode(code).n; from = code; undo.length = 0;
    const ok = oruSet(x => { x.list = [...new Set(l)]; x.draft = { ...song }; x.from = code; }); say.textContent = ok ? `「${song.n}」を のこしました！` : ORU_NOSAVE; paint(); }, 'go');
  const send = btn('リンクで 送る', () => { if (stale()) return; if (!Oru.count(song.cells)) { say.textContent = 'まだ 音が ありません。マスを おしてね。'; return; } oruSend({ ...song, n: Oru.cleanName(song.n) || Oru.DEFNAME }, oruMake); });
  oruOpen('曲を つくる', [h('div', { className: 'oru-own oru-make' }, h('div', { className: 'oru-pages' }, ...pages), grid,
    h('div', { className: 'oru-right' }, say, h('div', { className: 'oru-two' }, play, back1, wave, speed, omakase, wipe), info, h('label', { className: 'oru-name' }, `題名（${Oru.NAME}文字まで）`, name), h('div', { className: 'oru-two' }, save, send), btns(btn('もどる', oruHome))))], oruHome, true);
  say.textContent = oruMute(); paint();
}
function oruSaved() {
  const who = whoami(), say = oruSay(), o = oruBook(), stale = () => { if (who === whoami()) return false; oruHome(); return true; };
  const items = o.list.map(code => {
    const s = Oru.decode(code), play = oruPlayer(code, () => s, say);
    const edit = btn('なおす', () => { if (stale()) return; const b = oruBook(), lose = b.draft && Oru.count(b.draft.cells) && !b.from && !b.list.includes(Oru.encode({ ...b.draft, n: b.draft.n || Oru.DEFNAME }));
      const changed = b.from && b.from !== code && Oru.encode({ ...b.draft, n: b.draft.n || Oru.DEFNAME }) !== b.from;
      if ((lose || changed) && !edit.dataset.sure) { edit.dataset.sure = 1; edit.textContent = 'もう一度'; say.textContent = 'まだ のこしていない つくりかけが 消えます。よければ「もう一度」を おしてね。'; guard(); return; }
      if (b.from !== code) oruSet(x => { x.draft = { ...s }; x.from = code; }); oruMake(); });
    const del = twice('けす', () => { if (stale()) return; oruSet(x => { x.list = x.list.filter(c => c !== code); if (x.from === code) x.from = ''; }); oruSaved(); });
    return h('section', { className: 'oru-item' }, h('b', {}, s.n || Oru.DEFNAME), h('small', {}, `${oruKind(s)}${s.by ? `・作った人 ${s.by}` : ''}`), h('div', { className: 'oru-acts' }, play, edit, btn('リンク', () => { if (!stale()) oruSend(s, oruSaved); }), del));
  });
  oruOpen('のこした曲', [h('p', { className: 'oru-own' }, items.length ? `${items.length} / ${Oru.KEEP}曲` : 'まだ ありません。「つくる」で 作って、のこしてね。'), say, ...items, btns(btn('もどる', oruHome))], oruHome, true);
  say.textContent = oruMute();
}
function oruSend(song, back) {
  const who = whoami(), name = h('input', { type: 'text', value: song.by || oruBook().by, maxLength: 20, autocomplete: 'off' }), box = h('textarea', { className: 'link', readOnly: true, rows: 4 }), say = oruSay(); box.setAttribute('aria-label', '曲のリンク');
  const url = () => `${location.origin}${location.pathname}#m=${Oru.encode({ ...song, by: name.value })}`;
  name.oninput = () => { box.value = url(); say.textContent = ''; }; box.value = url();
  const remember = () => { if (who === whoami()) oruSet(x => { x.by = Oru.cleanBy(name.value); }); };
  const copy = () => { remember(); const no = () => { box.focus(); box.select(); say.textContent = 'うえの文字を 長押しして コピーしてください。'; }; if (!navigator.clipboard) return no(); navigator.clipboard.writeText(box.value).then(() => { say.textContent = 'コピーしました。'; }, no); };
  oruOpen('曲を 送る', [h('p', { className: 'oru-own' }, `「${song.n}」のリンクです。入っているのは 曲と 題名と、書いた時の 作った人の名前だけです。`), h('label', { className: 'oru-name' }, '作った人の名前（書かなくても いい）', name), box, say,
    btns(btn('コピーする', copy, 'go'), navigator.share ? btn('共有する', () => { remember(); navigator.share({ title: '我が家ダンジョンの曲', url: box.value }).catch(() => {}); }) : null, btn('もどる', back))], back);
}
function oruGot(code) { // リンクで とどいた曲
  const s = Oru.decode(code);
  if (!s) return oruOpen('オルゴール', [h('p', { role: 'alert' }, code.length > Oru.LINK ? 'このリンクは 長すぎるので、ひらけませんでした。' : 'このリンクの曲は ひらけませんでした。とちゅうで 切れたり、書きかわったり しているかも しれません。もういちど 送ってもらってね。'), btns(btn('とじる', close))], close);
  const say = oruSay(), keep = btn('じぶんの曲に のこす', () => {
    const l = oruBook().list; if (l.includes(code)) { say.textContent = 'もう のこしてあります。'; return; }
    if (l.length >= Oru.KEEP) { say.textContent = `のこせるのは ${Oru.KEEP}曲までです。あそび小屋の オルゴールで どれかを けしてから、リンクを もういちど ひらいてね。`; return; }
    const ok = oruSet(x => { x.list = [...l, code]; }); say.textContent = ok ? 'のこしました！ あそび小屋の オルゴールで 聞けます。' : ORU_NOSAVE; });
  oruOpen('曲が とどいたよ', [h('p', { className: 'oru-title' }, `「${s.n || Oru.DEFNAME}」`), h('p', {}, `${s.by ? `作った人：${s.by}　` : ''}${oruKind(s)}`), say, h('div', { className: 'oru-two' }, oruPlayer('got', () => s, say), keep), btns(btn('とじる', close))], close, true);
  say.textContent = oruMute();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) oruStop(); });
window.addEventListener('pagehide', oruStop);
// ---- ぬりえ ---- 作る遊び(おこづかいは ない)。保存は この端末の中だけ(dg.nurie。人ごと)
const Nurie = typeof DungeonNurie === 'undefined' || typeof DungeonSprites === 'undefined' ? null : DungeonNurie;
let nurieMem = null, nurieColor = 1, nurieDot = false, nurieModel = true; // nurieMem: 保存できない端末では、開いている間だけ おぼえる
const nurieBook = () => Nurie.clean(plain(nurieMem || store.get('dg.nurie', {}))[whoami()], MON);
function nuriePut(book) { // いまの人の分を 書く。端末に のこせたら true
  const all = { ...plain(nurieMem || store.get('dg.nurie', {})), [whoami()]: book };
  try { localStorage.setItem('dg.nurie', JSON.stringify(all)); nurieMem = null; return true; } catch (e) { nurieMem = all; return false; }
}
const nurieSprite = id => { const k = Object.hasOwn(DungeonSprites.BY_EMOJI, MON[id].e) && DungeonSprites.BY_EMOJI[MON[id].e]; return k ? DungeonSprites.SPRITES[k] : null; };
const nurieArt = id => { const s = nurieSprite(id); return s && Nurie.art(s.px, s.pal); };
const nuriePool = () => Nurie.pool(Net.meta.met, MON).filter(nurieSprite);
const nurieName = id => nuriePool().includes(id) ? MON[id].n : 'ともだち'; // 会っていない敵の 名前は 出さない
function nuriePaintOn(cv, a, c, o) { const g = cv.getContext && cv.getContext('2d'); if (g) Nurie.draw(g, a, c, cv.width / Nurie.N, o); }
function nurieCanvas(a, c, size, label) { const cv = h('canvas', { width: size, height: size }); if (label) { cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', label); } else cv.setAttribute('aria-hidden', 'true'); nuriePaintOn(cv, a, c); return cv; }
function nurieOpen(parts, back) { open([h('div', { className: 'nurie' }, ...parts.filter(Boolean))], back); guard(); }
// 作りかけを けして ほかの絵を ひらく前に たずねる(のこした絵と 同じままなら、たずねない)
function nurieSwitch(next, go) {
  const o = nurieBook(), w = o.wip, who = whoami(), start = () => { if (who !== whoami()) return nurieHome(); const b = nurieBook(); if (next) b.wip = next; else delete b.wip; nuriePut(b); go(); };
  const same = w && w.u && o.list.some(x => x.u === w.u && x.c === w.c);
  if (!w || same || !Nurie.painted(w.c) && !w.u) return start();
  nurieOpen([head('🎨', 'ぬりえ'), h('p', {}, `作りかけの「${nurieName(w.i)}」が あります。けして、べつの絵を ひらきますか？`), btns(btn('作りかけを ぬる', () => nurieEdit(), 'go'), btn('けして ひらく', start), btn('やめる', nurieHome))], nurieHome);
}
function nurieHome() {
  toyN++; const o = nurieBook(), w = o.wip;
  const pic = (id, c, text, label, fn) => { const b = btn('', fn), a = nurieArt(id); b.append(nurieCanvas(a, Nurie.fit(a, c), 64), h('span', {}, text)); b.setAttribute('aria-label', label); return b; };
  nurieOpen([head('🎨', 'ぬりえ'), h('p', {}, '会った なかまの 絵に、すきな色を ぬろう。できた絵は のこして かざれるよ。'),
    w ? btn(`つづきから ぬる（${nurieName(w.i)}）`, () => nurieEdit(), 'go nurie-wide') : null,
    o.list.length ? h('h3', {}, `のこした絵　${o.list.length} / ${Nurie.KEEP}`) : null,
    o.list.length ? h('div', { className: 'nurie-list nurie-saved' }, ...o.list.map((x, n) => pic(x.i, x.c, nurieName(x.i), `のこした絵 ${n + 1}まいめ：${nurieName(x.i)}`, () => nurieView(x.u)))) : null,
    h('h3', {}, 'あたらしく ぬる'), h('div', { className: 'nurie-list nurie-new' }, ...nuriePool().map(id => pic(id, Nurie.EMPTY, MON[id].n, `${MON[id].n}を ぬる`, () => nurieSwitch({ i: id, c: Nurie.EMPTY }, nurieEdit)))),
    h('p', { className: 'nurie-note' }, '会った敵が ふえると、ぬれる絵も ふえます。絵は この端末の中だけに のこります。おこづかいは ありません。'),
    btns(btn('あそび小屋へ', () => { toyhouse(); guard(); }))], toyhouse);
}
function nurieEdit() {
  const w = nurieBook().wip; if (!w) return nurieHome();
  const me = ++toyN, who = whoami(), id = w.i, u = w.u, a = nurieArt(id), name = nurieName(id), past = []; let c = Nurie.fit(a, w.c), cursor = -1, armed = false, finger = null, stroke = null; // finger: いま なぞっている指の pointerId
  const cv = h('canvas', { width: 320, height: 320, tabIndex: 0, className: 'nurie-cv' }), count = h('p', { className: 'nurie-count' }), now = h('p', { className: 'nurie-now' }), say = h('p', { role: 'status', className: 'nurie-say' });
  cv.setAttribute('role', 'application'); cv.setAttribute('aria-label', `${name}の ぬりえ。矢印で 場所を うごかし、Enter か スペースで ぬる`);
  const colorName = n => n ? Nurie.COLORS[n - 1].n : 'けしゴム';
  const show = () => { nuriePaintOn(cv, a, c, { grid: nurieDot, cursor }); count.textContent = `ぬった場所 ${Nurie.done(a, c)} / ${a.n}`; now.textContent = `いまの色：${colorName(nurieColor)}`;
    undo.disabled = !past.length; clear.textContent = armed ? 'もういちど おすと ぜんぶ けす' : 'ぜんぶ けす'; [...pal.children].forEach((b, i) => b.setAttribute('aria-pressed', String((i + 1) % pal.children.length === nurieColor)));
    mode.textContent = nurieDot ? 'いま：1ドットずつ' : 'いま：ばしょで ぬる'; model.textContent = nurieModel ? 'おてほんを かくす' : 'おてほんを 見る'; tehon.hidden = !nurieModel; };
  const live = () => { if (me !== toyN || !cv.isConnected) return false; if (who !== whoami()) { say.textContent = '遊んでいる人が かわったので、書きこみませんでした。'; return false; } return true; };
  const keepWip = () => { const b = nurieBook(); if (Nurie.painted(c) || u) b.wip = { i: id, c, ...(u ? { u } : {}) }; else delete b.wip; if (!nuriePut(b)) say.textContent += '（この端末には 保存できません。とじるまでは おぼえています）'; };
  const change = (next, text) => { armed = false; if (next === c) { show(); return false; } past.push(c); if (past.length > Nurie.UNDO) past.shift(); c = next; say.textContent = text; keepWip(); show(); return true; };
  const put = i => { if (!live()) return; if (i < 0 || !a.lab[i]) { say.textContent = 'そこは せんだよ。'; return; } const next = Nurie.paint(a, c, i, nurieColor, nurieDot), text = nurieColor ? `${colorName(nurieColor)}で ぬった` : 'けした';
    if (!stroke) { if (change(next, text)) Snd.play('tap'); return; } // なぞって ぬる時は、ひとなぞりで 1回ぶん
    if (next === c) return; if (!stroke.saved) { past.push(c); if (past.length > Nurie.UNDO) past.shift(); stroke.saved = true; Snd.play('tap'); } armed = false; c = next; say.textContent = text; keepWip(); show(); };
  const point = e => { const r = cv.getBoundingClientRect(), s = r.width || 320; return [(e.clientX - r.left) / s * Nurie.N, (e.clientY - r.top) / (r.height || s) * Nurie.N]; };
  const at = e => Nurie.pick(a, ...point(e), nurieDot), cell = e => point(e).map(v => v === Nurie.N ? v - 1 : Math.floor(v));
  cv.addEventListener('pointerdown', e => { e.preventDefault(); if (performance.now() < lock || e.button > 0 || finger !== null && finger !== e.pointerId) return; finger = e.pointerId; cursor = -1; stroke = nurieDot ? { at: cell(e) } : null; const i = at(e); show(); put(i); if (cv.setPointerCapture && e.pointerId !== undefined) try { cv.setPointerCapture(e.pointerId); } catch (x) {} });
  cv.addEventListener('pointermove', e => { if (e.pointerId !== finger || !stroke) return; // 速く なぞっても ぬけないように、前の場所との 間も ぬる
    const [x0, y0] = stroke.at, [x1, y1] = stroke.at = cell(e), n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 1; k <= n; k++) { const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n), i = y * Nurie.N + x; if (x >= 0 && y >= 0 && x < Nurie.N && y < Nurie.N && a.lab[i]) put(i); } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, e => { if (e.pointerId !== finger) return; finger = null; stroke = null; });
  cv.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d && e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); e.stopPropagation();
    if (cursor < 0) { cursor = a.lab.findIndex(Boolean); if (d) { show(); tell(); return; } }
    if (d) { const x = Math.max(0, Math.min(Nurie.N - 1, cursor % Nurie.N + d[0])), y = Math.max(0, Math.min(Nurie.N - 1, (cursor / Nurie.N | 0) + d[1])); cursor = y * Nurie.N + x; show(); tell(); }
    else if (!e.repeat && performance.now() >= lock) put(cursor);
  });
  const tell = () => { say.textContent = !a.lab[cursor] ? 'せんの上' : c[cursor] === '0' ? 'まだ ぬっていない' : colorName(parseInt(c[cursor], 36)); };
  const pal = h('div', { className: 'nurie-pal', role: 'group', ariaLabel: '色を えらぶ' }, ...[...Nurie.COLORS.map((x, i) => [i + 1, x.n, x.c]), [0, 'けしゴム', '']].map(([n, t, col]) => { const b = btn('', () => { nurieColor = n; armed = false; say.textContent = n ? `${t}を えらんだ` : 'けしゴムを えらんだ'; show(); }), sw = h('i', { className: col ? '' : 'nurie-rubber' }); if (col) sw.style.background = col; b.append(sw, h('span', {}, t)); return b; }));
  const undo = btn('1つ もどす', () => { if (!live() || !past.length) return; armed = false; c = past.pop(); say.textContent = '1つ もどした'; keepWip(); show(); });
  const clear = btn('', () => { if (!live()) return; if (!Nurie.painted(c)) { say.textContent = 'まだ ぬっていないよ。'; return; } if (!armed) { armed = true; say.textContent = 'ぜんぶ けすなら、もういちど おしてね。'; show(); return; } change(Nurie.EMPTY, 'ぜんぶ けした'); });
  const mode = btn('', () => { nurieDot = !nurieDot; armed = false; say.textContent = nurieDot ? '1ドットずつ ぬるよ。なぞっても ぬれる。' : 'つながった ばしょを ぬるよ。'; show(); });
  const model = btn('', () => { nurieModel = !nurieModel; armed = false; show(); });
  const sample = face(MON[id].e); if (sample.setAttribute) sample.setAttribute('aria-label', `おてほん：${name}`);
  const tehon = h('div', { className: 'nurie-model' }, h('span', {}, 'おてほん'), sample);
  const save = btn('のこす', () => { if (!live()) return; armed = false; if (!Nurie.painted(c)) { say.textContent = 'まだ ぬっていないよ。'; show(); return; }
    const b = nurieBook(); b.wip = { i: id, c, ...(u ? { u } : {}) }; const r = Nurie.keep(b, MON);
    if (!r) { say.textContent = `のこせるのは ${Nurie.KEEP}まいまで。どれかを けしてから のこしてね（この絵は 作りかけに のこるよ）。`; show(); return; }
    const ok = nuriePut(r.book); Snd.play('chest'); nurieView(r.u, ok ? 'のこしました！' : 'この端末には 保存できません。とじるまでは おぼえています。'); }, 'go');
  nurieOpen([head('🎨', `${name}の ぬりえ`), h('div', { className: 'nurie-edit' }, h('div', {}, h('div', { className: 'nurie-pic' }, cv), h('div', { className: 'nurie-info' }, h('div', {}, count, now), tehon), say),
    h('div', {}, pal, h('div', { className: 'nurie-tools' }, undo, clear, mode, model), h('div', { className: 'nurie-tools' }, save, btn('やめる', () => { nurieHome(); }))))], nurieHome);
  show();
}
function nurieView(u, note) {
  const item = nurieBook().list.find(x => x.u === u); if (!item) return nurieHome();
  const me = ++toyN, who = whoami(), a = nurieArt(item.i), c = Nurie.fit(a, item.c), name = nurieName(item.i), say = h('p', { role: 'status', className: 'nurie-say' }, note || ''), out = h('div', { className: 'nurie-out' }); let armed = false;
  const live = () => { if (me !== toyN) return false; if (who !== whoami()) { say.textContent = '遊んでいる人が かわったので、なにも かえませんでした。'; return false; } return true; };
  const del = btn('けす', () => { if (!live()) return; if (!armed) { armed = true; del.textContent = 'もういちど おすと けす'; return; } const b = nurieBook(), old = b.list.find(x => x.u === u), w = b.wip; b.list = b.list.filter(x => x.u !== u); b.n = Math.max(b.n || 0, u); // けした番号は 二度と 使わない
    if (w && w.u === u) { if (Nurie.painted(w.c) && old && w.c !== old.c) delete w.u; else delete b.wip; } // 塗り足した 作りかけは のこす
    nuriePut(b); Snd.play('tap'); nurieHome(); });
  const fix = () => { if (!live()) return; const w = nurieBook().wip; if (w && w.u === u) return nurieEdit(); nurieSwitch({ i: item.i, c: item.c, u }, nurieEdit); };
  nurieOpen([head('🎨', `${name}の ぬりえ`), h('div', { className: 'nurie-frame' }, nurieCanvas(a, c, 320, `ぬった ${name}の 絵`)), say,
    btn('しゃしんに のこす', () => nuriePhoto(a, c, say, out), 'go nurie-wide'), out, h('div', { className: 'nurie-tools' }, btn('なおす', fix), del), btns(btn('もどる', nurieHome))], nurieHome);
}
// 絵だけの PNG を 作る(名前などは 入れない)。共有できなければ 画面に 出して、長押しで 保存してもらう
function nuriePhoto(a, c, say, out) {
  const cv = h('canvas', { width: 640, height: 640 }); let url = '';
  try { nuriePaintOn(cv, a, c); url = cv.toDataURL('image/png'); } catch (e) { console.error(e); }
  if (!/^data:image\/png[;,]/.test(url || '')) { say.textContent = 'この端末では 画像を 作れません。画面の 写真（スクリーンショット）で のこしてね。'; return; }
  const show = () => { out.replaceChildren(h('img', { src: url, alt: 'ぬりえの 絵' })); say.textContent = '下の絵を 長押しすると、保存できます。'; if (out.scrollIntoView) out.scrollIntoView({ block: 'nearest' }); };
  try { // 共有は ボタンを おした すぐ後でないと 使えないので、待たずに ファイルを 作る
    const file = new File([Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), x => x.charCodeAt(0))], 'nurie.png', { type: 'image/png' });
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file] }).catch(e => { if (!e || e.name !== 'AbortError') show(); });
  } catch (e) { console.error(e); }
  show();
}
// ---- めいろ工房 ---- 形は meiro.js。端末の中の dg.meiro に 人ごと(list=のこしためいろ(リンクの文字) draft=つくりかけ by=作った人の名前)。おこづかいは ない
const Meiro = typeof DungeonMeiro !== 'undefined' ? DungeonMeiro : null; // meiro.js が読めなくても、ほかは動く
let meiroMem = null, meiroOwner = null, meiroAgain = null; // meiroMem: 保存できない端末では、開いている間だけ おぼえる。meiroAgain: 人が かわった時に 開く画面
function meiroTake() { // ログインする前(guest)に 作った分は、ログインした人が ひきつぐ。こえる分は guest に のこす
  const all = { ...plain(meiroMem || store.get('dg.meiro', {})) }, who = whoami(); if (who === 'guest' || !all.guest) return all;
  const codes = v => [...new Set(Array.isArray(v.list) ? v.list : [])].filter(c => Meiro.decode(c)), g = { ...plain(all.guest) }, me = { ...plain(all[who]) }, mine = codes(me).slice(0, Meiro.KEEP), rest = []; let moved = false;
  for (const c of codes(g)) { if (mine.includes(c)) moved = true; else if (mine.length < Meiro.KEEP) { mine.push(c); moved = true; } else rest.push(c); }
  if (Meiro.clean(g.draft) && !Meiro.clean(me.draft)) { me.draft = g.draft; delete g.draft; moved = true; }
  if (!me.by && g.by) { me.by = g.by; moved = true; }
  if (!moved) return all;
  all[who] = { ...me, list: mine }; all.guest = { ...g, list: rest };
  try { localStorage.setItem('dg.meiro', JSON.stringify(all)); meiroMem = null; } catch (e) { meiroMem = all; }
  return all;
}
function meiroBook() {
  const o = plain(meiroTake()[whoami()]), list = [...new Set(Array.isArray(o.list) ? o.list : [])].filter(c => Meiro.decode(c)).slice(0, Meiro.KEEP), draft = Meiro.clean(o.draft);
  return { list, draft, from: draft && list.includes(o.draft.from) ? o.draft.from : '', by: Meiro.cleanBy(o.by) };
}
function meiroSet(f) { // のこせたら true
  const o = meiroBook(); f(o); const all = { ...meiroTake(), [whoami()]: { list: o.list, draft: o.draft && { ...o.draft, from: o.from }, by: o.by } };
  try { localStorage.setItem('dg.meiro', JSON.stringify(all)); meiroMem = null; return true; } catch (e) { meiroMem = all; return false; }
}
const MEIRO_NOSAVE = 'この端末では 保存できませんでした。とじるまでは のこります。', MEIRO_CUT = '道が つながっていません。スタートから ゴールまで 行けるように してね。';
const meiroSay = () => h('p', { role: 'status', className: 'meiro-say' });
const meiroKind = m => { const s = Meiro.SIZES.find(v => v.size === m.size); return `${s.n}（${m.size}×${m.size}）・いちばん短くて ${Meiro.shortest(m)}歩`; };
function meiroOpen(title, body, back, again = meiroHome) { toyN++; const t = head('🧱', title); t.className = 'meiro-h'; open([t, h('div', { className: 'meiro' }, ...body)], back); meiroOwner = whoami(); meiroAgain = again; guard(); }
function meiroWho() { if (Meiro && !$('over').hidden && $('box').querySelector('.meiro') && meiroOwner !== whoami()) meiroAgain(); } // 人が かわった時だけ、前の人の画面を かえる
const meiroStale = who => { if (who === whoami()) return false; meiroHome(); return true; };
function meiroHome() {
  const n = meiroBook().list.length;
  meiroOpen('めいろ工房', [h('p', {}, 'かべを おいて じぶんの めいろを 作り、歩いて 遊べます。家族に 送ることも できます。'), h('div', { className: 'list' },
    row('🧱', 'つくる', 'かべを おく。おまかせも できる', '', () => meiroMake()), row('📒', 'のこしためいろ', '遊ぶ・なおす・送る', `${n} / ${Meiro.KEEP}`, meiroSaved)), btns(btn('あそび小屋へ', () => { toyhouse(); guard(); }))], toyhouse);
}
// 盤。マスは <i> か <button>。指の場所は 盤の 大きさから 計算する
function meiroBoard(size, tag) {
  const grid = h('div', { className: 'meiro-grid' }), cells = Array.from({ length: size * size }, () => h(tag, {}));
  grid.style.gridTemplateColumns = `repeat(${size},1fr)`; grid.append(...cells);
  const point = e => { const r = grid.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * size), Math.floor((e.clientY - r.top) / r.height * size)]; };
  const at = ([x, y]) => { return x >= 0 && y >= 0 && x < size && y < size ? y * size + x : -1; };
  const drag = (down, move) => { let finger = null; // 2本目の指は 見ない
    grid.addEventListener('pointerdown', e => { if (performance.now() < lock || e.button > 0 || finger !== null && finger !== e.pointerId) return; e.preventDefault(); finger = e.pointerId; const xy = point(e); down(at(xy), xy); if (grid.setPointerCapture) try { grid.setPointerCapture(e.pointerId); } catch (x) {} });
    grid.addEventListener('pointermove', e => { if (e.pointerId === finger) { const xy = point(e); move(at(xy), xy); } });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) grid.addEventListener(n, e => { if (e.pointerId === finger) finger = null; }); };
  return { grid, cells, drag };
}
const meiroPaint = (cells, m) => cells.forEach((e, i) => { const k = i === m.s ? 'st' : i === m.g ? 'go-at' : m.w[i] === '1' ? 'wall' : ''; e.className = k; e.textContent = k === 'st' ? 'ス' : k === 'go-at' ? 'ゴ' : ''; });
const meiroWhat = (m, i) => (i === m.s ? 'スタート' : i === m.g ? 'ゴール' : m.w[i] === '1' ? 'かべ' : '道');
function meiroMake(kept) { // kept: 歩く・送る から もどった時の 「1つ もどす」
  const who = whoami(), o = meiroBook(), undo = kept && kept.who === who ? kept.undo : [], again = () => meiroMake({ who, undo }), say = meiroSay(), far = h('p', { className: 'meiro-far' }), info = h('p', { className: 'meiro-from' });
  let m = o.draft || Meiro.blank(), from = o.from, tool = 'wall', cur = 0, brush = null, stroke = false, last = null, board;
  const keep = () => { if (!meiroSet(x => { x.draft = { ...m, n: Meiro.cleanName(m.n) }; x.from = from; })) say.textContent = MEIRO_NOSAVE; };
  const holder = h('div', { className: 'meiro-holder' });
  const remember = extra => { undo.push({ size: m.size, w: m.w, s: m.s, g: m.g, by: m.by, from, ...extra }); if (undo.length > 100) undo.shift(); };
  const apply = next => { if (!next) { say.textContent = tool === 'wall' ? 'スタートと ゴールの マスには かべを おけません。' : 'スタートと ゴールは べつの マスに おいてね。'; return; }
    if (next.w === m.w && next.s === m.s && next.g === m.g) return; if (!stroke) remember(); stroke = brush !== null; m = { ...next, by: '' }; say.textContent = ''; keep(); paint(); };
  const tap = i => { if (i < 0 || meiroStale(who)) return; cur = i; apply(tool === 'wall' ? Meiro.wall(m, i, m.w[i] !== '1') : Meiro.mark(m, tool, i)); };
  const build = () => {
    board = meiroBoard(m.size, 'button'); cur = Math.min(cur, m.size * m.size - 1);
    board.cells.forEach((b, i) => { b.onclick = e => { if (e.detail === 0) { brush = null; stroke = false; tap(i); } }; b.onfocus = () => { cur = i; roving(); }; }); // キーボードと 読み上げ
    board.drag((i, xy) => { brush = null; stroke = false; last = xy; if (i < 0) return; if (tool === 'wall' && i !== m.s && i !== m.g) brush = m.w[i] !== '1'; tap(i); },
      (_, xy) => { if (brush === null || meiroStale(who)) return; const from = last; last = xy; for (const i of Meiro.between(m.size, from, xy)) if (i !== m.s && i !== m.g) apply(Meiro.wall(m, i, brush)); }); // はじめの マスと おなじ ぬり方で つづける
    board.grid.setAttribute('role', 'group'); board.grid.setAttribute('aria-label', 'めいろの マス。矢印キーで うごけます');
    board.grid.onkeydown = e => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d || e.altKey || e.ctrlKey || e.metaKey) return; e.preventDefault();
      const x = Math.max(0, Math.min(m.size - 1, cur % m.size + d[0])), y = Math.max(0, Math.min(m.size - 1, Math.floor(cur / m.size) + d[1])); cur = y * m.size + x; roving(); board.cells[cur].focus(); };
    holder.replaceChildren(board.grid);
  };
  const roving = () => board.cells.forEach((b, i) => { b.tabIndex = i === cur ? 0 : -1; });
  const paint = () => {
    if (board.cells.length !== m.size * m.size) build();
    meiroPaint(board.cells, m); board.cells.forEach((b, i) => b.setAttribute('aria-label', `上から${Math.floor(i / m.size) + 1}・左から${i % m.size + 1}：${meiroWhat(m, i)}`)); roving();
    const n = Meiro.shortest(m); far.textContent = n === null ? MEIRO_CUT : `ゴールまで いちばん短くて ${n}歩`; walk.disabled = save.disabled = send.disabled = n === null;
    const saved = from && Meiro.decode(from); info.textContent = saved ? `「${saved.n}」を なおしています。「のこす」で 上書きします。` : 'あたらしい めいろです。';
    sizes.forEach((b, i) => b.setAttribute('aria-pressed', String(Meiro.SIZES[i].size === m.size))); tools.forEach(([k, b]) => b.setAttribute('aria-pressed', String(k === tool))); back1.disabled = !undo.length;
  };
  // まるごと かえる時は、のこした めいろを 上書きしないように はなす
  const fresh = (next, text) => { if (meiroStale(who)) return; const old = from && Meiro.decode(from); remember(old ? { n: m.n } : {}); m = { ...next, n: old ? '' : m.n, by: '' }; if (old) { from = ''; name.value = ''; } say.textContent = old ? `${text}「${old.n}」は そのまま のこっています。` : text; keep(); paint(); };
  const sizes = Meiro.SIZES.map(v => btn(v.n, () => { if (v.size !== m.size) fresh(Meiro.blank(v.size), `${v.n} 大きさに しました。「1つ もどす」で もどせます。`); }));
  const tools = [['wall', 'かべ'], ['s', 'スタート'], ['g', 'ゴール']].map(([k, t]) => [k, btn(t, () => { tool = k; say.textContent = k === 'wall' ? 'マスを おすと かべを おく・けす。なぞっても できます。' : `${t}に したい マスを おしてね。`; paint(); })]);
  const back1 = btn('1つ もどす', () => { if (meiroStale(who) || !undo.length) return; const u = undo.pop(); from = u.from; if (u.n !== undefined) m.n = name.value = u.n; m = { ...m, size: u.size, w: u.w, s: u.s, g: u.g, by: u.by }; say.textContent = '1つ もどしました。'; keep(); paint(); });
  const omakase = btn('おまかせ', () => fresh(Meiro.auto(m.size), 'おまかせで 作りました。'));
  const wipe = btn('ぜんぶ けす', () => { if (!wipe.dataset.sure) { wipe.dataset.sure = 1; wipe.textContent = 'もう一度おすと ぜんぶ けす'; guard(); return; } delete wipe.dataset.sure; wipe.textContent = 'ぜんぶ けす'; fresh(Meiro.blank(m.size), 'ぜんぶ けしました。'); });
  wipe.onblur = () => { delete wipe.dataset.sure; wipe.textContent = 'ぜんぶ けす'; };
  const name = h('input', { type: 'text', value: m.n, maxLength: Meiro.NAME * 2, placeholder: Meiro.DEFNAME, autocomplete: 'off' });
  name.oninput = () => { if (who !== whoami()) return; m.n = name.value; keep(); };
  const titled = () => ({ ...m, n: Meiro.cleanName(m.n) || Meiro.DEFNAME });
  const walk = btn('歩いて みる', () => { if (!meiroStale(who)) meiroPlay(titled(), again); }, 'go');
  const save = btn('のこす', () => { if (meiroStale(who)) return;
    const code = Meiro.encode(titled()); if (!code) { say.textContent = MEIRO_CUT; return; }
    const l = meiroBook().list, i = l.indexOf(from); if (i < 0 && !l.includes(code) && l.length >= Meiro.KEEP) { say.textContent = `のこせるのは ${Meiro.KEEP}つまでです。「のこしためいろ」で どれかを けしてね。`; return; }
    const merged = i >= 0 && code !== from && l.includes(code);
    if (i >= 0) l[i] = code; else if (!l.includes(code)) l.push(code);
    m.n = name.value = Meiro.decode(code).n; from = code; undo.length = 0;
    const ok = meiroSet(x => { x.list = [...new Set(l)]; x.draft = { ...m }; x.from = code; }); say.textContent = (ok ? `「${m.n}」を のこしました！` : MEIRO_NOSAVE) + (merged ? `おなじ めいろが もう あったので、1つに まとめました（のこしためいろは ${new Set(l).size}つ）。` : ''); paint(); }, 'go');
  const send = btn('リンクで 送る', () => { if (!meiroStale(who) && Meiro.encode(titled())) meiroSend(titled(), again); });
  build();
  meiroOpen('めいろを つくる', [h('div', { className: 'meiro-make' }, h('div', {}, holder, far),
    h('div', {}, h('div', { className: 'meiro-three' }, ...tools.map(x => x[1])), say, h('div', { className: 'meiro-two' }, back1, omakase, wipe, walk), h('p', {}, '大きさ（かえると まっさらに なります）'), h('div', { className: 'meiro-three' }, ...sizes),
      info, h('label', { className: 'meiro-name' }, `題名（${Meiro.NAME}文字まで）`, name), h('div', { className: 'meiro-two' }, save, send), btns(btn('もどる', meiroHome))))], meiroHome);
  paint();
}
function meiroPlay(maze, back) {
  const who = whoami(), board = meiroBoard(maze.size, 'i'), info = h('p', { role: 'status', className: 'meiro-far' }), say = meiroSay(), where = h('span', { role: 'status', className: 'meiro-sr' }), best = Meiro.shortest(maze), me = face(pref.av);
  let p = maze.s, n = 0, over = false;
  const live = () => board.grid.isConnected && !$('over').hidden;
  const draw = () => {
    meiroPaint(board.cells, maze); const e = board.cells[p]; e.className += ' man'; e.replaceChildren(me);
    info.textContent = `歩いた ${n}歩（いちばん短くて ${best}歩）`;
    where.textContent = `上から${Math.floor(p / maze.size) + 1}・左から${p % maze.size + 1}。すすめる向き：${[['up', 'うえ'], ['left', 'ひだり'], ['right', 'みぎ'], ['down', 'した']].filter(([d]) => Meiro.step(maze, p, d) !== null).map(x => x[1]).join('・')}`;
  };
  const go = d => {
    if (over || !live() || meiroStale(who)) return false; const q = Meiro.step(maze, p, d); if (q === null) { say.textContent = 'そっちは 行けません。'; return false; }
    p = q; n++; say.textContent = ''; Snd.play('step'); draw();
    if (p === maze.g) { over = true; say.textContent = `ゴール！ ${n}歩で つきました。${n <= best ? 'いちばん短い 道です！' : ''}`; Snd.play('win'); buzz([20, 40, 30]); }
    return true;
  };
  const trace = i => { if (i < 0 || over || !live()) return; const l = Meiro.straight(maze, p, i); if (l) for (const d of l) if (!go(d)) break; };
  board.drag(trace, trace);
  board.grid.setAttribute('role', 'application'); board.grid.setAttribute('aria-label', 'めいろ。矢印キーか ボタンで 歩きます');
  const pad = h('div', { className: 'ppad' }, ...[['up', '↑', 'うえ'], ['left', '←', 'ひだり'], ['right', '→', 'みぎ'], ['down', '↓', 'した']].map(([d, t, label]) => { const b = h('button', { className: d, onclick: () => go(d) }, t); b.setAttribute('aria-label', label); return b; }));
  meiroOpen(maze.n || Meiro.DEFNAME, [h('div', { className: 'meiro-walk' }, h('div', {}, board.grid, info), h('div', {}, say, where,
    h('div', { className: 'pctl' }, pad, h('div', { className: 'pbtn' }, btn('はじめから', () => { if (!live() || meiroStale(who)) return; p = maze.s; n = 0; over = false; say.textContent = 'スタートに もどりました。'; draw(); }), btn('やめる', () => back())))))], back);
  draw(); say.textContent = 'スから ゴまで 歩こう。盤を なぞっても 歩けます。';
  pushKey = d => { if (live() && !over) { go(d); return true; } return false; };
}
function meiroSaved() {
  const who = whoami(), say = meiroSay(), o = meiroBook();
  const items = o.list.map(code => {
    const m = Meiro.decode(code);
    const edit = btn('なおす', () => { if (meiroStale(who)) return; const b = meiroBook(), now = b.draft && Meiro.encode({ ...b.draft, n: b.draft.n || Meiro.DEFNAME });
      const lose = b.draft && (b.from ? b.from !== code && now !== b.from : b.draft.w.includes('1') && !b.list.includes(now));
      if (lose && !edit.dataset.sure) { edit.dataset.sure = 1; edit.textContent = 'もう一度'; say.textContent = 'まだ のこしていない つくりかけが 消えます。よければ「もう一度」を おしてね。'; guard(); return; }
      if (b.from !== code) meiroSet(x => { x.draft = { ...m }; x.from = code; }); meiroMake(); });
    const del = twice('けす', () => { if (meiroStale(who)) return; meiroSet(x => { x.list = x.list.filter(c => c !== code); if (x.from === code) x.from = ''; }); meiroSaved(); });
    return h('section', { className: 'meiro-item' }, h('b', {}, m.n || Meiro.DEFNAME), h('small', {}, `${meiroKind(m)}${m.by ? `・作った人 ${m.by}` : ''}`), h('div', { className: 'meiro-acts' },
      btn('あそぶ', () => { if (!meiroStale(who)) meiroPlay(m, meiroSaved); }), edit, btn('リンク', () => { if (!meiroStale(who)) meiroSend(m, meiroSaved); }), del));
  });
  meiroOpen('のこしためいろ', [h('p', {}, items.length ? `${items.length} / ${Meiro.KEEP}` : 'まだ ありません。「つくる」で 作って、のこしてね。'), say, ...items, btns(btn('もどる', meiroHome))], meiroHome);
}
function meiroSend(maze, back) {
  const who = whoami(), name = h('input', { type: 'text', value: maze.by || meiroBook().by, maxLength: 20, autocomplete: 'off' }), box = h('textarea', { className: 'link', readOnly: true, rows: 4 }), say = meiroSay(); box.setAttribute('aria-label', 'めいろのリンク');
  const url = () => `${location.origin}${location.pathname}#r=${Meiro.encode({ ...maze, by: name.value })}`;
  name.oninput = () => { box.value = url(); say.textContent = ''; }; box.value = url();
  const remember = () => { if (who === whoami()) meiroSet(x => { x.by = Meiro.cleanBy(name.value); }); };
  const copy = () => { remember(); const no = () => { box.focus(); box.select(); say.textContent = 'うえの文字を 長押しして コピーしてください。'; }; if (!navigator.clipboard) return no(); navigator.clipboard.writeText(box.value).then(() => { say.textContent = 'コピーしました。'; }, no); };
  meiroOpen('めいろを 送る', [h('p', {}, `「${maze.n}」のリンクです。入っているのは めいろと 題名と、書いた時の 作った人の名前だけです。`), h('label', { className: 'meiro-name' }, '作った人の名前（書かなくても いい）', name), box, say,
    btns(btn('コピーする', copy, 'go'), navigator.share ? btn('共有する', () => { remember(); navigator.share({ title: '我が家ダンジョンの めいろ', url: box.value }).catch(() => {}); }) : null, btn('もどる', () => back()))], () => back());
}
function meiroGot(code) { // リンクで とどいた めいろ
  const m = Meiro.decode(code);
  if (!m) return meiroOpen('めいろ工房', [h('p', { role: 'alert' }, code.length > Meiro.LINK ? 'このリンクは 長すぎるので、ひらけませんでした。' : 'このリンクの めいろは ひらけませんでした。とちゅうで 切れたり、書きかわったり しているかも しれません。もういちど 送ってもらってね。'), btns(btn('とじる', close))], close);
  const say = meiroSay(), again = () => meiroGot(code), keep = btn('じぶんの めいろに のこす', () => {
    if (meiroOwner !== whoami()) return again();
    const l = meiroBook().list; if (l.includes(code)) { say.textContent = 'もう のこしてあります。'; return; }
    if (l.length >= Meiro.KEEP) { say.textContent = `のこせるのは ${Meiro.KEEP}つまでです。あそび小屋の めいろ工房で どれかを けしてから、リンクを もういちど ひらいてね。`; return; }
    const ok = meiroSet(x => { x.list = [...l, code]; }); say.textContent = ok ? 'のこしました！ あそび小屋の めいろ工房で 遊べます。' : MEIRO_NOSAVE; });
  meiroOpen('めいろが とどいたよ', [h('p', { className: 'meiro-title' }, `「${m.n || Meiro.DEFNAME}」`), h('p', {}, `${m.by ? `作った人：${m.by}　` : ''}${meiroKind(m)}`), say, h('div', { className: 'meiro-two' }, btn('歩いて 遊ぶ', () => meiroPlay(m, again), 'go'), keep), btns(btn('とじる', close))], close, again);
}
// ---- なかまナンプレ ---- 作り方は nanpure.js。端末の中の dg.nanpure に 人ごと(g=大きさごとの とちゅう r=解いた数と 最短の秒 num=数字で見る quiet=まちがい知らせ オフ)。おこづかいは ない
const Nanpure = typeof DungeonNanpure !== 'undefined' ? DungeonNanpure : null; // nanpure.js が読めなくても、ほかは動く
let nanpureMem = null, nanpureOwner = null; // nanpureMem: 保存できない端末では、開いている間だけ おぼえる
const nanpureUndo = new Map(); // 「1つ もどす」(開いている間だけ)
let nanpureSeen = null; // いまの 盤の、画面が かくれた・もどった時の 処理
document.addEventListener('visibilitychange', () => { if (nanpureSeen) nanpureSeen(); });
function nanpureBook() {
  const o = plain(plain(nanpureMem || store.get('dg.nanpure', {}))[whoami()]), g = {}, r = {};
  for (const { size } of Nanpure.SIZES) { g[size] = plain(o.g)[size]; const x = plain(plain(o.r)[size]); r[size] = { n: whole(x.n), b: whole(x.b) }; }
  return { g, r, num: o.num === true, quiet: o.quiet === true };
}
function nanpureSet(f) { // のこせたら true
  const o = nanpureBook(); f(o); const all = { ...plain(nanpureMem || store.get('dg.nanpure', {})), [whoami()]: o };
  try { localStorage.setItem('dg.nanpure', JSON.stringify(all)); nanpureMem = null; return true; } catch (e) { nanpureMem = all; return false; }
}
const nanpureTime = sec => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
function nanpureOpen(title, body, back) { toyN++; open([head('🔢', title), h('div', { className: 'nanpure' }, ...body)], back); nanpureOwner = whoami(); guard(); }
function nanpureWho() { if (Nanpure && !$('over').hidden && $('box').querySelector('.nanpure') && nanpureOwner !== whoami()) nanpureHome(); }
function nanpureHome() {
  const o = nanpureBook();
  nanpureOpen('なかまナンプレ', [h('p', {}, 'たて・よこ・太い わくの中に、同じ子が 1人ずつ 入るように マスを うめよう。数字にも 切りかえられます。'),
    h('div', { className: 'list' }, ...Nanpure.SIZES.map(L => { const r = o.r[L.size];
      return row('🔢', `${L.n}　${L.d}`, `解いた数 ${r.n}${r.b ? `・いちばん早い ${nanpureTime(r.b)}` : ''}`, Nanpure.clean(o.g[L.size], L.size) ? 'つづき' : '', () => nanpurePlay(L.size)); })),
    h('p', { className: 'nanpure-note' }, 'ヒントを 使った回は、解いた数には 入りますが、いちばん早い時間には なりません。記録は この端末の中だけです。おこづかいは ありません。'),
    btns(btn('あそび小屋へ', () => { toyhouse(); guard(); }))], toyhouse);
}
function nanpurePlay(size, renew) {
  const who = whoami(), L = Nanpure.level(size), book = nanpureBook();
  let g = !renew && Nanpure.clean(book.g[size], size) || Nanpure.fresh(Nanpure.make(size)), num = book.num, quiet = book.quiet, memoing = false, sel = g.v.indexOf('0'), over = false, unsaved = false;
  const answer = Nanpure.solve(size, g.q), key = `${who} ${g.q}`, undo = nanpureUndo.get(key) || []; nanpureUndo.set(key, undo);
  const name = d => num ? String(d) : MON[Nanpure.WHO[d - 1]].n;
  const mark = d => { if (num) return h('b', {}, String(d)); const e = face(MON[Nanpure.WHO[d - 1]].e); if (e.setAttribute) { e.setAttribute('aria-hidden', 'true'); return e; } return h('b', {}, String(d)); };
  const say = h('p', { role: 'status', className: 'nanpure-say' }), clock = h('p', { className: 'nanpure-time' }), foot = h('div', {});
  const grid = h('div', { className: 'nanpure-grid' }), cells = [...g.v].map(() => h('button', {})), pal = h('div', { className: 'nanpure-pal', role: 'group', ariaLabel: '入れる子を えらぶ' });
  grid.style.gridTemplateColumns = `repeat(${size},minmax(0,1fr))`; grid.setAttribute('role', 'group'); grid.setAttribute('aria-label', 'ナンプレの マス。矢印で うごき、数字キーで 入れる'); grid.append(...cells);
  const keep = () => { unsaved = !nanpureSet(x => { x.g[size] = g; x.num = num; x.quiet = quiet; }); if (unsaved) say.textContent += '（この端末には 保存できません。とじるまでは おぼえています）'; };
  const stale = () => { if (who === whoami()) return false; nanpureHome(); return true; };
  const paint = () => {
    const bad = quiet ? [] : Nanpure.wrong(g, answer), chosen = g.v[sel];
    cells.forEach((b, i) => {
      const d = Number(g.v[i]), given = g.q[i] !== '0', notes = [...Array(size).keys()].map(k => k + 1).filter(k => g.m[i] >> k & 1), x = i % size, y = Math.floor(i / size);
      const cls = [given ? 'given' : '', i === sel ? 'sel' : chosen !== '0' && g.v[i] === chosen ? 'same' : '', bad.includes(i) ? 'bad' : '', x % L.bw === L.bw - 1 && x < size - 1 ? 'br' : '', y % L.bh === L.bh - 1 && y < size - 1 ? 'bb' : ''].filter(Boolean).join(' ');
      if (b.className !== cls) b.className = cls;
      const look = `${num} ${d} ${notes}`; if (b.dataset.look !== look) { b.dataset.look = look; b.replaceChildren(...d ? [mark(d)] : notes.length ? [h('span', { className: size === 4 ? 'nanpure-memo two' : 'nanpure-memo' }, ...notes.map(k => h('small', {}, String(k))))] : []); }
      b.setAttribute('aria-label', `上から${y + 1}・左から${x + 1}：${d ? `${name(d)}${given ? '（はじめから）' : ''}${bad.includes(i) ? '（まちがい）' : ''}` : notes.length ? `メモ ${notes.map(name).join('・')}` : '空き'}`);
      b.setAttribute('aria-pressed', String(i === sel)); b.tabIndex = i === Math.max(0, sel) ? 0 : -1;
    });
    back1.disabled = over || !undo.length; memoKey.textContent = memoing ? 'メモ：オン' : 'メモ：オフ'; memoKey.setAttribute('aria-pressed', String(memoing));
    warn.textContent = quiet ? 'まちがい知らせ：オフ' : 'まちがい知らせ：オン'; look.textContent = num ? '絵で 見る' : '数字で 見る';
  };
  const keys = () => pal.replaceChildren(...[...Array(size).keys()].map(k => { const d = k + 1, b = btn('', () => enter(d)); b.append(mark(d), num ? '' : h('small', {}, String(d))); b.setAttribute('aria-label', name(d)); return b; }), btn('けす', () => enter(0)));
  const change = (next, text) => { if (next === g) return false; undo.push({ v: g.v, m: g.m }); if (undo.length > 200) undo.shift(); g = next; say.textContent = text; return true; };
  const finish = () => {
    tick(); over = true; clearInterval(timer); nanpureUndo.delete(key); const sec = Math.max(1, Math.round(g.t / 1000)); let best = false, count = 0;
    const ok = nanpureSet(x => { const r = x.r[size]; r.n++; if (!g.h && (!r.b || sec < r.b)) { r.b = sec; best = true; } count = r.n; delete x.g[size]; x.num = num; x.quiet = quiet; });
    say.textContent = `とけた！ ${nanpureTime(sec)}。${L.n}を 解いた数は ${count}。${best && ok ? 'いちばん早い 記録です！' : ''}${ok ? '' : '（この端末には 保存できません）'}`; Snd.play('win'); buzz([20, 40, 30]);
    pal.hidden = tools.hidden = true; foot.replaceChildren(h('div', { className: 'btns two' }, btn('もう一問', () => { if (!stale()) nanpurePlay(size, true); }, 'go'), btn('ほかの 大きさ', nanpureHome))); foot.querySelector('button').focus({ preventScroll: true }); guard();
  };
  const settle = () => { keep(); if (g.v === answer) finish(); else if (!g.v.includes('0') && quiet) say.textContent = 'ぜんぶ うまったけれど、どこかが ちがうみたい。'; paint(); };
  function enter(d) {
    if (over || stale()) return;
    if (sel < 0) { say.textContent = 'さきに マスを おしてね。'; return; }
    if (g.q[sel] !== '0') { say.textContent = 'そこは はじめから 入っています。'; return; }
    if (memoing && d) { if (!change(Nanpure.memo(g, sel, d), `メモ：${name(d)}`)) { say.textContent = 'メモは 空いている マスに 書けます。'; return; } }
    else { if (g.v[sel] === String(d) && (d || !g.m[sel])) return; const next = Nanpure.put(size, g, sel, d); change(next, !d ? 'けしました。' : !quiet && String(d) !== answer[sel] ? `${name(d)}は そこでは ないみたい。` : `${name(d)}を 入れました。`); }
    Snd.play('tap'); settle();
  }
  const pick = i => { sel = i; say.textContent = ''; paint(); };
  cells.forEach((b, i) => { b.onclick = () => { if (!stale()) pick(i); }; b.onfocus = () => { if (sel !== i) pick(i); }; });
  const onKey = e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], n = /^[1-9]$/.test(e.key) && Number(e.key) <= size ? Number(e.key) : ['0', 'Backspace', 'Delete'].includes(e.key) ? 0 : null;
    if (d) { e.preventDefault(); e.stopPropagation(); const at = Math.max(0, sel), x = Math.max(0, Math.min(size - 1, at % size + d[0])), y = Math.max(0, Math.min(size - 1, Math.floor(at / size) + d[1])); pick(y * size + x); cells[sel].focus(); }
    else if (n !== null) { e.preventDefault(); enter(n); }
    else if (e.key === 'm') { e.preventDefault(); memoing = !memoing; paint(); }
  };
  const back1 = btn('1つ もどす', () => { if (over || stale() || !undo.length) return; g = { ...g, ...undo.pop() }; say.textContent = '1つ もどしました。'; settle(); if (back1.disabled && !over) { sel = Math.max(0, sel); paint(); cells[sel].focus({ preventScroll: true }); } });
  const memoKey = btn('', () => { memoing = !memoing; say.textContent = memoing ? 'メモを 書きます。もういちど おすと もどります。' : ''; paint(); });
  const help1 = btn('ヒント', () => { if (over || stale()) return; const t = Nanpure.hint(size, g, answer, sel); if (!t) return; sel = t.i; change({ ...Nanpure.put(size, g, t.i, t.d), h: g.h + 1 }, `ヒント：上から${Math.floor(t.i / size) + 1}・左から${t.i % size + 1}は ${name(t.d)}。`); settle(); });
  const warn = btn('', () => { if (over || stale()) return; quiet = !quiet; say.textContent = quiet ? 'まちがいは 知らせません。' : 'まちがった マスに ×が つきます。'; keep(); paint(); });
  const look = btn('', () => { if (stale()) return; num = !num; keys(); if (!over) keep(); else nanpureSet(x => { x.num = num; }); paint(); });
  const again = twice('新しい問題', () => { if (!stale()) { nanpureUndo.delete(key); nanpurePlay(size, true); } });
  // 2度押しの 1回目は、ほかの 操作をするか、少し たつと 取り消す
  let sure = 0; const calm = () => { clearTimeout(sure); delete again.dataset.sure; again.textContent = '新しい問題'; };
  again.addEventListener('click', () => { clearTimeout(sure); sure = setTimeout(calm, 4000); });
  const tools = h('div', { className: 'nanpure-tools' }, back1, memoKey, help1, warn);
  keys();
  nanpureOpen(`${L.n} ナンプレ`, [h('div', { className: 'nanpure-play' }, h('div', {}, grid, clock), h('div', {}, say, pal, tools, foot, h('div', { className: 'nanpure-tools' }, look, again), btns(btn('もどる', () => { save(); nanpureHome(); }))))], () => { save(); nanpureHome(); });
  const area = $('box').querySelector('.nanpure-play'), other = e => { if (e.target !== again) calm(); };
  area.addEventListener('keydown', onKey); area.addEventListener('keydown', other); area.addEventListener('click', other, true);
  // 時間は この画面が 見えている間だけ 数える
  let last = Date.now(), saved = g.t;
  const tick = (seen = !document.hidden) => { const now = Date.now(); if (!over && seen) g.t += Math.max(0, Math.min(2000, now - last)); last = now; clock.textContent = `時間 ${nanpureTime(Math.floor(g.t / 1000))}`; };
  const save = () => { if (over || who !== whoami()) return; tick(); const now = nanpureBook().g[size]; if (now && now.q === g.q) { saved = g.t; nanpureSet(x => { x.g[size] = g; }); } };
  const timer = setInterval(() => { if (!grid.isConnected || $('over').hidden) { clearInterval(timer); if (who === whoami() && !over) { const now = nanpureBook().g[size]; if (now && now.q === g.q) nanpureSet(x => { x.g[size] = g; }); } return; } tick(); if (g.t - saved >= 5000) save(); }, 500);
  nanpureSeen = () => { if (!grid.isConnected || $('over').hidden) return; if (document.hidden) { tick(true); save(); } else last = Date.now(); };
  keep(); tick(); paint();
}
// ---- なかま すごろく ---- 進め方は sugoroku.js。端末の中の dg.sugoroku に 人ごと(set=前回の メンバー game=とちゅう)。おこづかいは ない
const Sugoroku = typeof DungeonSugoroku !== 'undefined' && typeof DungeonSprites !== 'undefined' ? DungeonSugoroku : null; // 読めなくても、ほかは動く
let sugorokuMem = null, sugorokuOwner = null; // sugorokuMem: 保存できない端末では、開いている間だけ おぼえる
const sugorokuSprite = id => { const d = Object.hasOwn(MON, id) && MON[id]; return !!d && Object.hasOwn(DungeonSprites.BY_EMOJI, d.e); };
const sugorokuPool = () => Object.keys(MON).filter(k => (Sugoroku.BASE.includes(k) || Object.hasOwn(Net.meta.met || {}, k) && Net.meta.met[k]) && sugorokuSprite(k));
function sugorokuBook() {
  const o = plain(plain(sugorokuMem || store.get('dg.sugoroku', {}))[whoami()]), set = plain(o.set), pool = sugorokuPool(), used = new Set();
  const list = (Array.isArray(set.list) ? set.list : []).slice(0, Sugoroku.MAX).map(plain);
  while (list.length < Sugoroku.MIN) list.push({ cpu: list.length > 0 });
  const members = list.map(x => { const who = pool.includes(x.who) && !used.has(x.who) ? x.who : pool.find(k => !used.has(k) && !list.some(y => y.who === k)) || pool.find(k => !used.has(k)); used.add(who); return { who, name: Sugoroku.cleanName(x.name), cpu: x.cpu === true }; });
  if (members.every(x => x.cpu)) members[0].cpu = false;
  return { set: { len: Object.hasOwn(Sugoroku.LEN, set.len) ? set.len : 'short', list: members }, game: Sugoroku.clean(o.game, sugorokuSprite) };
}
function sugorokuSet(f) { // のこせたら true
  const o = sugorokuBook(); f(o); const all = { ...plain(sugorokuMem || store.get('dg.sugoroku', {})), [whoami()]: o };
  try { localStorage.setItem('dg.sugoroku', JSON.stringify(all)); sugorokuMem = null; return true; } catch (e) { sugorokuMem = all; return false; }
}
function sugorokuPiece(id, label) { const e = face(MON[id].e); if (e.setAttribute) { if (label) e.setAttribute('aria-label', label); else e.setAttribute('aria-hidden', 'true'); } return e; }
function sugorokuOpen(parts, back) { toyN++; open([head('🎲', 'なかま すごろく'), h('div', { className: 'sgrk' }, ...parts.filter(Boolean))], back); sugorokuOwner = whoami(); }
function sugorokuWho() { if (Sugoroku && !$('over').hidden && $('box').querySelector('.sgrk') && sugorokuOwner !== whoami()) sugorokuHome(); }
function sugorokuFocus(...keys) { // かきなおした後、焦点が どこにも なくならないように。keys の はじめに 見つかった所、なければ 先頭の操作
  const b = [...keys.map(k => `.sgrk ${k}`), '.sgrk button:not(:disabled)'].map(q => $('box').querySelector(q)).find(Boolean); if (b) b.focus({ preventScroll: true });
}
function sugorokuHome(...focus) {
  const o = sugorokuBook(), who = whoami(), { len, list } = o.set, g = o.game, y = $('box').querySelector('.sgrk-setup') ? $('box').scrollTop : 0;
  const stale = () => { if (who === whoami()) return false; sugorokuHome(); return true; };
  const edit = (f, ...keys) => { if (stale()) return; sugorokuSet(x => f(x.set)); sugorokuHome(...keys.map(k => `[data-k="${k}"]`)); guard(); };
  const keyed = (b, k) => { b.dataset.k = k; return b; };
  const member = (m, i) => {
    const pic = btn('', () => { if (!stale()) { sugorokuPick(i); guard(); } }, 'sgrk-pic'); pic.append(sugorokuPiece(m.who), h('small', {}, 'かえる')); pic.setAttribute('aria-label', `${i + 1}ばんの コマ：${MON[m.who].n}。おすと かえる`);
    const name = h('input', { type: 'text', value: m.name, maxLength: Sugoroku.NAME * 2, placeholder: m.cpu ? 'コンピュータ' : `${i + 1}ばんさん`, autocomplete: 'off', oninput: () => { if (who === whoami()) sugorokuSet(x => { x.set.list[i].name = name.value; }); } }); name.setAttribute('aria-label', `${i + 1}ばんの 名前`);
    const kind = btn(m.cpu ? 'コンピュータ' : '人', () => { if (!m.cpu && list.filter(x => !x.cpu).length < 2) { say.textContent = '1人は 人が あそんでね。'; return; } edit(s => { s.list[i].cpu = !m.cpu; }, `kind${i}`); }); kind.setAttribute('aria-label', `${i + 1}ばんは ${m.cpu ? 'コンピュータ' : '人'}。おすと かえる`);
    return h('div', { className: 'sgrk-member' }, keyed(pic, `pic${i}`), name, keyed(kind, `kind${i}`));
  };
  const say = h('p', { role: 'status', className: 'sgrk-note' });
  const begin = () => { if (stale()) return; sugorokuSet(x => { x.game = Sugoroku.make(x.set.len, x.set.list); }); sugorokuPlay(); guard(); };
  sugorokuOpen([h('div', { className: 'sgrk-setup' },
    h('p', {}, '1台を まわして、じゅんばんに サイコロを ふろう。'),
    g ? btn(`つづきから（${Sugoroku.LEN[g.len].n}・${g.p[g.turn].name}の番）`, () => { if (!stale()) { sugorokuPlay(); guard(); } }, 'go sgrk-wide') : null,
    g ? h('p', { className: 'sgrk-note' }, 'コースや メンバーを かえても、つづきは 前のままです。「はじめから あそぶ」で かわります。') : null,
    h('h3', {}, 'コース'), h('div', { className: 'sgrk-two' }, ...Object.entries(Sugoroku.LEN).map(([k, L]) => { const b = keyed(btn('', () => edit(s => { s.len = k; }, `len-${k}`), k === len ? 'on' : ''), `len-${k}`); b.append(L.n, h('small', {}, L.d)); b.setAttribute('aria-pressed', String(k === len)); return b; })),
    h('h3', {}, `あそぶ人　${list.length}人`), ...list.map(member),
    h('div', { className: 'sgrk-two' }, list.length < Sugoroku.MAX ? keyed(btn('人を ふやす', () => edit(s => { s.list.push({ cpu: false }); }, 'add', 'del')), 'add') : null, list.length > Sugoroku.MIN ? keyed(btn('1人 へらす', () => edit(s => { s.list.pop(); }, 'del', 'add')), 'del') : null),
    say, g ? twice('はじめから あそぶ', begin) : btn('はじめる', begin, 'go sgrk-wide'),
    h('p', { className: 'sgrk-note' }, '名前と とちゅうは この端末の中だけに のこります。おこづかいは ありません。'),
    btns(btn('あそび小屋へ', () => { toyhouse(); guard(); })))], toyhouse);
  $('box').scrollTop = y; sugorokuFocus(...focus);
}
function sugorokuPick(i) {
  const o = sugorokuBook(), who = whoami(), used = o.set.list.map(x => x.who);
  sugorokuOpen([h('p', {}, `${i + 1}ばんの コマを えらぼう。会った なかまが ふえると、ふえます。`),
    h('div', { className: 'sgrk-pool' }, ...sugorokuPool().map(id => { const other = used.indexOf(id), b = btn('', () => { if (who !== whoami()) return sugorokuHome(); sugorokuSet(x => { x.set.list[i].who = id; }); sugorokuHome(`[data-k="pic${i}"]`); guard(); }, used[i] === id ? 'on' : ''); b.disabled = other >= 0 && other !== i; b.append(sugorokuPiece(id), h('small', {}, MON[id].n)); return b; })),
    btns(btn('もどる', () => { sugorokuHome(`[data-k="pic${i}"]`); guard(); }))], () => sugorokuHome(`[data-k="pic${i}"]`));
  sugorokuFocus('button.on');
}
function sugorokuPlay() {
  const who = whoami(); let g = sugorokuBook().game, lost = false;
  if (!g) return sugorokuHome();
  const len = g.len, B = Sugoroku.board(len), turn = h('p', { className: 'sgrk-turn' }), die = h('p', { className: 'sgrk-die' }), say = h('div', { role: 'status', className: 'sgrk-say' }), act = h('div', { className: 'sgrk-act' }), map = h('div', { className: 'sgrk-map' });
  const cells = B.cells.map(c => h('div', { className: `sgrk-cell t-${c.t === '.' ? 'none' : c.t}` }));
  const grid = ids => h('div', { className: 'sgrk-road' }, ...ids.map(i => cells[i]));
  map.append(...B.parts.map(p => Array.isArray(p[0]) ? h('div', { className: 'sgrk-fork' }, h('b', {}, `ちかみち（${p[0].length}マス）`), grid(p[0]), h('b', {}, `まわりみち（${p[1].length}マス）`), grid(p[1])) : grid(p)));
  map.tabIndex = 0; map.setAttribute('role', 'group'); map.setAttribute('aria-label', 'すごろくの 盤');
  const act1 = f => () => {
    if (who !== whoami()) return sugorokuHome();
    const next = f(g); if (next === g) return; g = next;
    lost = !sugorokuSet(x => { x.game = g.over ? null : g; }); Snd.play(g.over ? 'win' : 'tap'); buzz(20); paint(); guard();
    const b = act.querySelector('button'); if (b) b.focus({ preventScroll: true });
  };
  const label = i => B.forks.some(f => f.from === i) ? `分かれ道${Sugoroku.CELL[B.cells[i].t] ? '・' + Sugoroku.CELL[B.cells[i].t] : ''}` : Sugoroku.CELL[B.cells[i].t];
  const paint = () => {
    const p = g.p[g.turn], w = g.wait;
    cells.forEach((el, i) => {
      const here = g.p.map((x, n) => [x, n]).filter(([x]) => x.at === i);
      el.replaceChildren(h('span', { className: 'sgrk-label' }, label(i)), h('span', { className: 'sgrk-pieces' }, ...here.map(([x, n]) => h('i', { className: `c${n}${!g.over && n === g.turn ? ' now' : ''}` }, sugorokuPiece(x.who, x.name)))));
      el.setAttribute('aria-label', `${i + 1}マスめ ${label(i)}${here.length ? ` ${here.map(([x]) => x.name).join('・')}` : ''}`);
    });
    turn.replaceChildren(...g.over ? ['おしまい！'] : [sugorokuPiece(p.who), h('span', {}, `${p.name}の番${p.cpu ? '（コンピュータ）' : ''}`), h('small', {}, `ゴールまで ${Sugoroku.far(len, p)}マス`)]);
    die.textContent = g.die ? `${w ? '' : 'まえの '}サイコロ ${g.die}` : 'サイコロを ふろう'; // 番が かわった後は、前に ふった目
    say.replaceChildren(...g.say.map(t => h('p', {}, t)), ...lost ? [h('p', {}, 'この端末には 保存できません。とじるまでは おぼえています。')] : []);
    if (g.over) act.replaceChildren(h('ol', { className: 'sgrk-rank' }, ...[...g.p].sort((a, b) => a.rank - b.rank).map(x => h('li', {}, sugorokuPiece(x.who), `${x.rank}ばん　${x.name}`))), btn('もう一度 あそぶ', () => { if (who !== whoami()) return sugorokuHome(); sugorokuSet(x => { x.game = Sugoroku.make(x.set.len, x.set.list); }); sugorokuPlay(); guard(); }, 'go sgrk-wide'));
    else if (p.cpu) act.replaceChildren(...w && w.k === 'odai' ? [h('p', { className: 'sgrk-odai' }, Sugoroku.ODAI[w.i])] : [], btn('コンピュータを すすめる', act1(s => Sugoroku.cpu(s)), 'go sgrk-wide'));
    else if (!w) act.replaceChildren(btn('サイコロを ふる', act1(s => Sugoroku.roll(s)), 'go sgrk-wide'));
    else if (w.k === 'fork') act.replaceChildren(h('div', { className: 'sgrk-two' }, btn('ちかみち', act1(s => Sugoroku.choose(s, 0))), btn('まわりみち', act1(s => Sugoroku.choose(s, 1)))));
    else act.replaceChildren(h('p', { className: 'sgrk-odai' }, Sugoroku.ODAI[w.i]), h('div', { className: 'sgrk-two' }, btn('できた！', act1(s => Sugoroku.answer(s, true)), 'go'), btn('パス', act1(s => Sugoroku.answer(s, false)))));
    const at = cells[g.over ? B.goal : p.at]; if (at.offsetParent) map.scrollTop += at.getBoundingClientRect().top - map.getBoundingClientRect().top - map.clientHeight / 3;
  };
  sugorokuOpen([h('div', { className: 'sgrk-play' }, h('div', {}, turn, die, say, act), h('div', {}, map, btns(btn('やめる（とちゅうは のこる）', () => { sugorokuHome(); guard(); }))))], () => sugorokuHome());
  paint(); sugorokuFocus('.sgrk-act button');
}

// ---- ゆうびんポスト ---- 記録は この端末の中だけ(dg.post)。毎日3通。その日におえた冒険の合計で かなう
const LETTERS = Object.freeze(['kills', 'floor', 'event', 'chest', 'medals', 'magic', 'friends', 'boss', 'coin', 'lv']);
function postNow() { const o = ownLog('dg.post'), ok = o.day === today(), n = {}; for (const k of LETTERS) n[k] = ok ? Math.max(0, Math.min(1e6, Math.floor(Number((o.n || {})[k]) || 0))) : 0; return { day: today(), n, got: [0, 1, 2].map(i => ok && Array.isArray(o.got) && o.got[i] ? 1 : 0), last: typeof o.last === 'string' ? o.last : '' }; }
function postCount(g, id) { // おえた冒険を 手紙の数に足す(同じ冒険は1回だけ)
  const o = postNow(), v = g.s.over, ura = g.s.mode === 'ura'; if (!v || !id || o.last === id) return; o.last = id;
  const now = { kills: v.kills, floor: v.floor - (ura ? 15 : 0), event: v.event, chest: v.chest, medals: g.s.medals, magic: g.s.magic, friends: g.s.friends, boss: Object.keys(g.s.met || {}).filter(k => MON[k] && MON[k].boss).reduce((a, k) => a + Math.max(0, g.s.met[k] - 1), 0), coin: v.coin, lv: ura ? 0 : v.lv };
  for (const k of LETTERS) { const x = Math.max(0, Math.floor(now[k] || 0)); o.n[k] = k === 'floor' || k === 'lv' ? Math.max(o.n[k], x) : o.n[k] + x; } ownLog('dg.post', () => o);
}
const mailReady = () => { const o = postNow(); return postOf(o.day).some((l, i) => !o.got[i] && o.n[l.k] >= l.v); }, mailDraw = () => { if (village) { village.mail(mailReady()); village.draw(); } };
function post() {
  const o = postNow(), l = postOf(o.day), r = roomNow();
  open([head('てがみ', 'ゆうびんポスト'), h('p', {}, '毎日 3通の おねがいが とどきます。今日 おえた冒険の 合計で かなえると、「おれい券」が もらえます。'), h('p', { className: 'goal' }, `おれい券　${r.t}まい`),
    ...l.map((a, i) => { const n = Math.min(a.v, o.n[a.k]), ok = n >= a.v, got = o.got[i], bar = h('i', {}); bar.style.width = n / a.v * 100 + '%';
      const b = btn(got ? 'うけとった' : ok ? `券${PAY[i]}まい もらう` : `お礼 ${PAY[i]}まい`, () => { const o = postNow(); if (o.got[i] || o.n[a.k] < a.v) return post(); o.got[i] = 1; const all = o.got.every(Boolean); ownLog('dg.post', () => o); roomSet(r => { r.t += PAY[i] + (all ? 1 : 0); }); Snd.play(all ? 'win' : 'letter'); buzz([20, 40, 30]); mailDraw(); post(); }, ok && !got ? 'go' : ''); b.disabled = got || !ok;
      return h('div', { className: 'mail' + (got ? ' yet' : '') }, h('div', { className: 'top' }, face(a.w), h('p', {}, `「${a.a}」`)), h('div', { className: 'plot' }, h('span', {}, a.n, h('small', {}, `${n.toLocaleString()} / ${a.v.toLocaleString()}`), h('div', { className: 'meter' }, bar)), b)); }),
    h('p', { className: 'dim' }, o.got.every(Boolean) ? '今日の手紙は ぜんぶ かなえました！ おまけの券も 1まい。また あした。' : '3通ぜんぶ かなえると、おまけで もう1まい。手紙は 毎日0時に かわります。'), h('p', { className: 'dim' }, '手紙・券・部屋の記録は、この端末の中だけに 残ります。'), btns(btn('じぶんの部屋へ', room), btn('とじる', close))]);
}
// ---- じぶんの部屋 ---- 記録は この端末の中だけ(dg.room)。t=おれい券 own=持っている家具 put=置いた場所(0〜6はかべ、7〜41は床)
const RW = 7, RN = 42, bossDone = b => (Net.meta.met[b] || 0) > 1;
function roomNow() {
  const o = ownLog('dg.room'), own = {}, put = {}, used = new Set(); for (const k in FURN) if (FURN[k].boss ? bossDone(FURN[k].boss) : (o.own || {})[k]) own[k] = 1;
  for (const k in own) { const v = (o.put || {})[k]; if (Number.isInteger(v) && v >= 0 && v < RN && (v < RW) === !!FURN[k].wall && !used.has(v)) { put[k] = v; used.add(v); } }
  return { t: whole(o.t), own, put, w: ROOMW[o.w] ? o.w : 0, f: ROOMF[o.f] ? o.f : 0 };
}
function roomSet(f) { const o = roomNow(); f(o); ownLog('dg.room', () => o); return o; }
let roomT = 0;
function room(sel) {
  clearInterval(roomT); sel = typeof sel === 'string' && roomNow().own[sel] ? sel : ''; const o = roomNow(), ids = Object.keys(FURN), at = {}; for (const k in o.put) at[o.put[k]] = k;
  const W = ROOMW[o.w], F = ROOMF[o.f], pals = Object.keys(Net.meta.pals || {}).filter(k => MON[k] && k !== 'doodle').sort((a, b) => heartsOf(b) - heartsOf(a)).slice(0, 2), live = [{ e: pref.av, n: 'じぶん' }, ...pals.map(k => ({ e: MON[k].e, n: MON[k].n, id: k }))];
  const floor = [...Array(RN).keys()].filter(i => i >= RW), free = i => i >= RW && i < RN && (!at[i] || FURN[at[i]].flat) && !live.some(a => a.i === i); for (const a of live) { const l = floor.filter(free); a.i = l.length ? l[Math.floor(Math.random() * l.length)] : -1; }
  const cells = [...Array(RN).keys()].map(i => h('button', { className: i < RW ? 'wall' : '', onclick: () => tap(i) })), paint = () => cells.forEach((c, i) => {
    const k = at[i], a = live.find(a => a.i === i); c.style.background = i < RW ? `linear-gradient(90deg,${W[1]} 0 50%,${W[2]} 50% 100%)` : (i + Math.floor(i / RW)) % 2 ? F[1] : F[2]; c.classList.toggle('on', !!sel && k === sel); c.classList.toggle('can', !!sel && !k && (i < RW) === !!FURN[sel].wall);
    c.replaceChildren(...[k && face(FURN[k].e), a && h('span', { className: 'who' }, face(a.e))].filter(Boolean)); c.setAttribute('aria-label', `${i < RW ? 'かべ' : 'ゆか'}${i + 1}：${[k && FURN[k].n, a && a.n].filter(Boolean).join('と') || 'なにもない'}`); });
  const tap = i => { const k = at[i], a = live.find(a => a.i === i);
    if (sel && !k) { if ((i < RW) !== !!FURN[sel].wall) { info.textContent = FURN[sel].wall ? 'これは かべに かざるものだよ。' : 'これは ゆかに おくものだよ。'; return; } roomSet(o => { o.put[sel] = i; }); Snd.play('place'); return room(); }
    if (k) return room(k === sel ? '' : k); if (a) { Snd.play(a.id ? 'pet' : 'item'); info.textContent = a.id ? `${a.n}「${palWord(heartsOf(a.id))}」` : 'ここは おちつくなあ。'; } };
  const info = h('p', { role: 'status', className: 'goal' }, sel ? `「${FURN[sel].n}」を おく場所を タップ。` : '家具を えらんで、すきな場所に おこう。'), scroll = $('box').querySelector('.room') ? $('box').scrollTop : 0;
  const pickW = (t, l, k) => btn(`${t}：${l[o[k]][0]}`, () => { roomSet(o => { o[k] = (o[k] + 1) % l.length; }); Snd.play('paint'); room(sel); });
  open([head('家ソファ', 'じぶんの部屋'), h('div', { className: 'room' }, ...cells), info, sel && o.put[sel] !== undefined ? btns(btn('かたづける', () => { roomSet(o => { delete o.put[sel]; }); Snd.play('item'); room(); })) : null, h('div', { className: 'btns two' }, pickW('かべ', ROOMW, 'w'), pickW('ゆか', ROOMF, 'f')),
    h('h3', {}, `家具　${ids.filter(k => o.own[k]).length} / ${ids.length}（おれい券 ${o.t}まい）`),
    h('div', { className: 'list' }, ...ids.map(k => { const d = FURN[k], own = o.own[k]; if (d.boss && !own) { const r = row('❔', 'だれかの かざり', `${bossAt(d.boss)}階の${MON[d.boss].fl ? 'もうひとりの' : ''}主を たおすと もらえる`); r.classList.add('yet'); return r; }
      const r = row(d.e, d.n, own ? (o.put[k] === undefined ? 'しまってある' : 'かざっている') : d.wall ? 'かべに かざる' : 'ゆかに おく', own ? sel === k ? 'えらび中' : 'おく' : `券${d.c}まい`, () => { if (own) { room(sel === k ? '' : k); $('box').scrollTop = 0; return; } roomSet(o => { if (o.t >= d.c && !o.own[k]) { o.t -= d.c; o.own[k] = 1; } }); Snd.play('chest'); room(k); $('box').scrollTop = 0; }); if (!own && o.t < d.c) r.disabled = true; return r; })),
    h('p', { className: 'dim' }, 'おれい券は、村の ゆうびんポストで もらえます。部屋は この端末の中だけに 残ります。'), btns(btn('ポストを見る', post), btn('とじる', close, 'go'))]);
  $('box').scrollTop = scroll; paint();
  if (!calm.matches) roomT = setInterval(() => { if (!cells[0].isConnected || $('over').hidden) return clearInterval(roomT); const a = live[Math.floor(Math.random() * live.length)], l = [-1, 1, -RW, RW].filter(d => Math.abs(d) > 1 || Math.floor((a.i + d) / RW) === Math.floor(a.i / RW)).map(d => a.i + d).filter(free); if (a.i >= 0 && l.length) { a.i = l[Math.floor(Math.random() * l.length)]; paint(); } }, 1300);
}
function medals() {
  const n = Net.meta.medals || 0, ok = gifts();
  open([head('🏅', `メダルの小屋　${n}枚`), h('p', { className: 'dim' }, 'メダルは減りません。集めた枚数で、冒険に1つ持っていけるものが増えます。（今日のダンジョンには持ちこめません）'),
    h('div', { className: 'list' }, ...GIFT.map(([need, id]) => { const got = ok.includes(id), r = row(got ? ITEM[id].e : '？', got ? ITEM[id].n : `メダル${need}枚で もらえる`, got ? ITEM[id].d : `あと${need - n}枚`, got && pref.gift === id ? '持っていく' : '', () => { pref.gift = pref.gift === id ? '' : id; store.set('dg.pref', pref); medals(); }); r.disabled = !got; return r; })), btns(btn('とじる', close))]);
}
$('bAvatar').onclick = avatars; $('bClass').onclick = classes; $('bBook').onclick = book; $('bHelp').onclick = () => help(); $('bLesson').onclick = lesson;

window.addEventListener('resize', () => { if (game) { view.resize(); view.refresh(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { stopAuto(); release(); save(); } else if (!game) title(); });
document.addEventListener('pointerdown', () => { Snd.unlock(); if (!game && Snd.on && !oruQuiet) Snd.bgm('title'); }, { once: true });
if (window.DungeonScene) DungeonScene.banner($('scene'));
bigText(); Net.init(() => { craftWho(); oruWho(); meiroWho(); nanpureWho(); sugorokuWho(); title(); });
// 結果の画面を閉じずに終わった冒険があれば、記録だけつける
for (const k of SLOTS) settleFallen(k);
title();
craftLink();
if (/[?&]debug\b/.test(location.search)) window.__dg = { get game() { return game; }, act, view, redraw: () => redo && redo() };
})();
