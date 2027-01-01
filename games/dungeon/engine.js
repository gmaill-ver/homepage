// 我が家ダンジョン: ルール(画面には触らない)。状態は this.s に全部入り、JSONでそのまま保存できる
(function (root) {
'use strict';
const { MON, ITEM, ABN, CLS, TRAP, COLOR, WORD, WOOD, STORY, TWIST, SPELL, QUEST, EVENT, extOf, brewOf, LAND, MEAL, palOf, PERK, PAINT2, COMBO_K, QUIZ, combosOf, RULES, isFair, MEMO, smithOf, ENGRAVE, LUCK, QUIZ4, BABY, WARA, jobLv, JOBITEM, seaKeys, SEAITEM, QUIZ5, QUEST5, PAINT, SEAFAV, QUIZ6, QUEST6, CARD, SHELF, QUIZ7, QUEST7, QUIZ8, EGG, EGGN, SUGO, SUGOD, SUGON, SHOT, SHOTN, CAPN, JANKEN, QUIZ9, QUIZ10, SHIRI, SHIRIN, tilePress, MOJI, MOJIN, bossAt } = root.DungeonData || require('./data.js');
const W = 40, H = 30, BAG = 20;
// じゅもんのある冒険(s.rpg)だけの敵の強さ。[体力, 攻撃] (bot.js で合わせた値)
const HARD = { normal: [1.1, 1.1], easy: [1.15, 1.29], easy3: [1.12, 1.2], boss: [1.2, 1.15] };
const URA = .76; // うらの冒険の敵の強さ(bot.js で合わせた値)
const WORDS5 = [['あさひいろの','ゆうやけの','すきとおる'], ['キョロキョロ','トントン','ルンルン'], ['やなぎの','いちょうの']]; // ext 5 で道具が増えた分の、正体がわからないときの名前
const WORDS7 = [['にじいろの'], ['コロコロ','サラサラ'], ['かえでの']]; // ext 7 で増えた分
const WORDS8 = [['さくらいろの'], ['スヤスヤ'], ['ひいらぎの']]; // ext 8 で増えた分
const WORDS9 = [['レモンいろの'], ['ワクワク'], ['ざくろの']]; // ext 9 で増えた分
const WORDS10 = [['はちみついろの'], ['ヒソヒソ'], ['かりんの']]; // ext 10 で増えた分
const WORDS11 = [['ミントいろの'], ['パタパタ'], ['くりの']]; // ext 11 で増えた分
const D = [[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1]];
const at = (x, y) => y * W + x;
const far = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

function next(o) { // 乱数(状態は o.rs)
  if (o.still) return .5; // ちえの道場: くじ運なし
  o.rs = (o.rs + 0x6D2B79F5) >>> 0;
  let t = o.rs; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61);
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
function hash(str) { let h = 2166136261; for (const c of String(str)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return (h ^ h >>> 13) >>> 0; }
const ri = (o, a, b) => a + Math.floor(next(o) * (b - a + 1));
const pick = (o, arr) => arr[Math.floor(next(o) * arr.length)];
function weighted(o, list, w) { let t = 0; for (const x of list) t += w(x); let r = next(o) * t; for (const x of list) if ((r -= w(x)) < 0) return x; return list[list.length - 1]; }
function shuffled(o, arr) { arr = arr.slice(); for (let i = arr.length - 1; i > 0; i--) { const j = ri(o, 0, i); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }

class Game {
  // opt: { mode:'normal'|'easy'|'daily'|'ura'(16階から), pal:牧場から いっしょに行く仲間, treat:季節のおみやげ, lunch:つりの おべんとう, cls, seed, date, graves:(階)=>墓|null, gift:持っていく道具id, meal:宿屋のごちそう, rpg:falseなら じゅもん・宝箱などなし,
  //        rule:週替わり・月替わりの条件(RULES の名前), memo:読んだことのある「おもいでのかけら」, coin:持ち帰ったお金の合計(鍛冶屋), mark:鍛冶屋のしるし, luck:占いのカード,
  //        job:その職業のうでまえの点, crop:畑でとれた作物, prize:あそび小屋のごほうび, season:季節の名前, sea:見つけた季節のたからもの }
  constructor(opt, saved) {
    this.ev = []; this.graves = opt.graves || (() => null);
    if (saved) { this.s = saved; return; }
    const c = CLS[opt.cls], fair = isFair(opt.mode), r = { rs: hash(opt.seed + ':names') };
    const names = {}, ext = opt.rpg === false ? 0 : Math.min(opt.ext || 99, extOf(opt.mode, opt.date)); // opt.ext: 前の版の中身で作る(ちょこっと冒険)
    [['herb', COLOR, '草'], ['scroll', WORD, 'の巻物'], ['wand', WOOD, '杖']].forEach(([t, words, tail], n) => { // 前の版の冒険では、名前のつき方も変えない
      const w = shuffled(r, ext > 4 ? words.concat(WORDS5[n], ext > 6 ? WORDS7[n] : [], ext > 7 ? WORDS8[n] : [], ext > 8 ? WORDS9[n] : [], ext > 9 ? WORDS10[n] : [], ext > 10 ? WORDS11[n] : []) : words); let i = 0;
      for (const id in ITEM) if (ITEM[id].t === t && (ITEM[id].ext || 0) <= Math.max(4, ext)) names[id] = w[i++] + tail;
    });
    this.s = { v: 1, mode: opt.mode, cls: opt.cls, seed: String(opt.seed), date: opt.date || '', rs: hash(opt.seed + ':play'), floor: 0, turn: 0, uid: 1, names, known: {},
      met: {}, got: {}, magic: 0, friends: 0, kills: 0, over: null, cleared: false, log: [],
      p: { x: 0, y: 0, hp: c.hp, mhp: c.hp, str: c.str, mstr: c.str, lv: 1, ex: 0, food: 100, fc: 0, rg: 0, gold: 0, bag: [], w: 0, sh: 0, rn: 0, face: 4, sleep: 0, conf: 0, poison: 0, fast: 0, slow: 0, mp: 0, mmp: 0, mg: 0, guard: 0, cheer: 0 },
      rpg: opt.rpg === false ? 0 : 1, ext, medals: 0, mons: [], items: [] };
    if (this.s.ext > 1) { this.s.tally = {}; this.s.pals = {}; this.s.land = ''; }
    if (this.s.ext > 2) { this.s.perks = {}; this.s.bond = {}; this.s.pick = null; }
    if (this.s.ext > 3) { this.s.combos = {}; this.s.memos = {}; this.s.have = {}; for (const m of MEMO) if (Object.hasOwn(opt.memo || {}, m.id)) this.s.have[m.id] = 1; if (Object.hasOwn(RULES, opt.rule || '')) this.s.rule = opt.rule; }
    if (this.s.ext > 4) { this.s.more = {}; this.s.sea = {}; if (!fair && Object.hasOwn(SEAITEM, opt.season || '')) { this.s.season = opt.season; this.s.seaHave = {}; for (const k of seaKeys(opt.season)) if (Object.hasOwn(opt.sea || {}, k)) this.s.seaHave[k] = 1; } }
    if (this.s.ext > 5) this.s.shine = {}; if (this.s.ext > 8) this.s.egg = null; if (this.s.ext > 9) this.s.tc = null;
    if (opt.cls === 'trick') { this.s.p.deck = shuffled({ rs: hash(opt.seed + ':cards') }, [0, 1, 2, 3]); this.s.p.ci = 0; }
    if (opt.mode === 'easy') { this.s.p.mhp += 20; this.s.p.hp += 20; }
    for (const [id, plus, n] of c.bag) { const it = this.make(id, plus || 0, n); this.s.p.bag.push(it); this.learn(id); }
    const b = this.s.p.bag, w = b.find(i => ITEM[i.id].t === 'weapon'), sh = b.find(i => ITEM[i.id].t === 'shield');
    if (w) this.s.p.w = w.u; if (sh) this.s.p.sh = sh.u;
    if (opt.gift && ITEM[opt.gift] && !fair) { this.s.p.bag.push(this.make(opt.gift)); this.learn(opt.gift); }
    if (opt.treat && ITEM[opt.treat] && !fair) { this.s.p.bag.push(this.make(opt.treat, 0, 10)); this.learn(opt.treat); }
    if (opt.lunch && ITEM[opt.lunch] && !fair && this.s.ext > 3) { this.s.p.bag.push(this.make(opt.lunch)); this.learn(opt.lunch); }
    if (this.s.rpg) { this.s.p.mp = this.s.p.mmp = c.mp[0]; if (opt.cls === 'ninja') { this.s.p.hp += 5; this.s.p.mhp += 5; } }
    if (this.s.ext > 1 && !fair && Object.hasOwn(MEAL, opt.meal || '')) { // 宿屋のごちそう
      const p = this.s.p, k = opt.meal; if (k === 'egg') { p.hp += 6; p.mhp += 6; } else if (k === 'tea') { p.mp += 5; p.mmp += 5; } else if (k === 'curry') { p.str++; p.mstr++; } else p.bless = 1;
    }
    if (opt.mode === 'ura') this.kitUp();
    if (this.s.ext > 3 && !fair) this.blessing(opt);
    if (this.s.ext > 4 && !fair) this.career(opt);
    if (this.s.rule) this.outfit();
    if (this.s.ext > 3) this.s.g0 = this.s.p.gold; // はじめから持っていたお金(持ち帰った分には数えない)
    if (opt.cls === 'tamer') this.palUp('dog', 1);
    if (opt.cls === 'tamer') this.s.mons.push(this.spawn('dog', 0, 0, this.s.ext > 3 ? { ally: 1, hp: 52, mhp: 52, at: 13, df: 3 } : this.s.rpg ? { ally: 1, hp: 40, mhp: 40, at: 10 } : { ally: 1 }));
    const pal = Object.hasOwn(MON, opt.pal || '') && MON[opt.pal];
    if (pal && this.s.ext > 2 && !fair && !pal.boss && pal.ab !== 'flee' && !(opt.cls === 'tamer' && opt.pal === 'dog')) { this.palUp(opt.pal, 1); this.s.mons.push(this.spawn(opt.pal, 0, 0, { ally: 1, hide: 0, hp: 26, mhp: 26, at: 7, df: 1, sp: 1 })); } // どの種類でも、はじめの強さは同じ
    if (opt.mode === 'ura') { for (const m of this.s.mons) { m.hp = m.mhp = 160; m.at = 42; m.df = 10; m.lv = 3; this.palUp(m.id, 3); } this.s.floor = 15; }
    this.descend();
  }
  kitUp() { // うらの冒険: 16階から始めるための 強さと持ちもの
    const s = this.s, p = s.p, c = CLS[s.cls]; p.lv = 25; p.ex = this.need(24); p.mhp += 150; p.hp = p.mhp; p.str += 4; p.mstr += 4; p.mmp = p.mp = Math.floor(c.mp[0] + c.mp[1] * 24); p.gold = 500;
    const add = (id, plus, n) => { const i = this.make(id, plus, n); p.bag.push(i); this.learn(id); return i; };
    p.bag = p.bag.filter(i => !i.ab); p.w = add(s.cls === 'cook' ? 'ladle' : 'hammer', s.cls === 'cook' ? 9 : 8).u; p.sh = add('iron', 8).u; add('heal2'); add('heal2'); add('rice2'); add('revive');
  }
  blessing(opt) { // 村の鍛冶屋と占い
    const p = this.s.p, m = smithOf(opt.coin), w = this.item(p.w), sh = this.item(p.sh), e = Object.hasOwn(ENGRAVE, opt.mark || '') && m.lv >= ENGRAVE[opt.mark][1] ? opt.mark : '';
    if (w) w.plus += m.w; if (sh) sh.plus += m.s;
    const o = e && (ENGRAVE[e][0] === 'weapon' ? w : sh); if (o && !o.ab.includes(e)) o.ab.push(e);
    const k = Object.hasOwn(LUCK, opt.luck || '') ? opt.luck : ''; if (!k) return; this.s.luck = k;
    if (k === 'sun') { p.hp += 8; p.mhp += 8; } else if (k === 'moon') { p.mp += 4; p.mmp += 4; } else if (k === 'coin') p.gold += 300; else if (p.bag.length < BAG) { const id = k === 'heart' ? 'cookie' : 'heal2'; p.bag.push(this.make(id)); this.learn(id); }
  }
  career(opt) { // 職業のうでまえ・畑の作物・あそび小屋のごほうび
    const p = this.s.p, lv = jobLv(opt.job), add = (id, n) => { if (p.bag.length < BAG) { p.bag.push(this.make(id, 0, n)); this.learn(id); } };
    if (lv > 0) { p.hp += 4; p.mhp += 4; } if (lv > 1) { p.mp += 3; p.mmp += 3; } if (lv > 2) add(...JOBITEM[this.s.cls]); if (lv > 3) { p.str++; p.mstr++; }
    if (lv > 4) this.s.perks[Object.keys(PERK).find(k => PERK[k].cls === this.s.cls)] = 1;
    if (typeof opt.crop === 'string' && Object.hasOwn(ITEM, opt.crop) && ITEM[opt.crop].t === 'food') add(opt.crop); if (opt.prize) p.gold += 150;
  }
  outfit() { // 週替わり・月替わりの条件で 出発のしたくをする
    const s = this.s, p = s.p, r = RULES[s.rule], m = r.mod;
    for (const [id, plus, n] of r.bag || []) if (p.bag.length < this.cap()) { p.bag.push(this.make(id, plus || 0, n)); this.learn(id); }
    if (m.lv) { p.lv = m.lv; p.ex = this.need(m.lv - 1); p.mhp += (m.lv - 1) * 5; const c = CLS[s.cls], n = Math.floor(c.mp[0] + c.mp[1] * (m.lv - 1)); p.mmp = p.mp = Math.max(p.mmp, n); }
    if (m.hp) p.mhp += m.hp; p.hp = p.mhp; if (m.mpmax) { p.mmp += m.mpmax; p.mp = p.mmp; } if (m.purse) p.gold += m.purse;
    if (m.ally) { this.palUp(m.ally, 1); s.mons.push(this.spawn(m.ally, 0, 0, { ally: 1, hide: 0, hp: 60, mhp: 60, at: 12, df: 4, sp: 1 })); }
  }
  // ---- 小道具 ----
  mod(k, d) { const r = this.s.rule && RULES[this.s.rule], v = r && r.mod[k]; return v === undefined || v === '' ? d : v; } // 特別ダンジョンの条件。なければ d
  cap() { return this.mod('bag', BAG); } // 持てる数
  allies() { return this.s.mons.filter(m => m.ally); }
  combos() { if (!(this.s.ext > 3)) return []; const l = this.allies(); return l.length > 1 ? combosOf(l.map(m => m.id)).filter(c => (c.ext || 0) <= this.s.ext) : []; }
  combo(k) { return this.combos().some(c => c.k === k); }
  perk(k) { const o = this.s.perks; return o && o[k] || 0; }
  bondUp(id, n) { const o = this.s.bond; if (o) o[id] = (o[id] || 0) + n; }
  canHome() { return !!(this.s.cleared || this.s.gate); }
  count(k) { const t = this.s.tally; if (t) t[k] = (t[k] || 0) + 1; }
  colored() { return this.ground(this.s.p) > 2 ? (this.s.cls === 'paint' ? this.perk('palette') ? 2 : 1 : 0) + (this.ring('rland') ? .6 : 0) : 0; } // 色のついた床の上での強さ(えかき・けしきの指輪)
  tint() { return this.s.ext > 7 && this.s.cls === 'paint' ? PAINT2 : PAINT; } // 色の力の強さ。ext 8 から えかきだけ 少し強い
  cost(id) { return Math.max(1, Math.ceil((SPELL[id].mp - (this.ring('rcast') ? 1 : 0)) * (this.s.p.eko > 0 ? .5 : 1))); } // じゅもんの MP
  tick(k) { const t = this.s.more; if (t) t[k] = (t[k] || 0) + 1; } // ext 5 から数えるもの
  bar() { return this.perk('encore') ? 3 : 4; } // おんがくかの 拍子
  onBeat() { return this.s.cls === 'bard' && (this.s.p.beat || 0) === this.bar() - 1; }
  card() { const p = this.s.p; return p.deck ? p.deck[p.ci % 4] : -1; } // てじなしの、つぎに めくれるマーク(CARD の番号)。ほかの職業は -1
  flip(m, c) { // トランプを1枚めくる。スペードの強さは、たたく側で先に足してある
    if (c < 0 || this.s.over) return; const s = this.s, p = s.p, k = this.perk('sleeve') ? 1.5 : 1; p.ci = (p.ci + 1) % 4; this.tick('card'); this.fx('snd', { n: 'card' });
    if (c === 1) { const v = Math.min(p.mhp - p.hp, Math.round((3 + p.mhp * .05) * k)); if (v > 0) { p.hp += v; this.fx('num', { x: p.x, y: p.y, v: '+' + v, c: '#8df08a' }); } }
    else if (c === 2) { const v = this.purse(Math.round((4 + s.floor * 2) * k)); p.gold += v; this.fx('num', { x: p.x, y: p.y, v: v + '円', c: '#ffe27a' }); }
    else if (c === 3 && s.mons.includes(m) && !MON[m.id].boss) { m.conf = Math.max(m.conf, Math.round(3 * k)); this.msg(`クラブ！ ${m.n}は 目をまわした。`); }
  }
  purse(v) { return this.ring('rgold') ? Math.round(v * 1.5) : v; } // ひろうお金(こばんの指輪)
  spare(t) { return this.s.p.bag.find(i => ITEM[i.id].t === t && i.id !== 'revive' && i.id !== 'home'); } // 旅人に わたすもの
  palUp(id, lv) { const o = this.s.pals; if (o) o[id] = Math.max(o[id] || 0, lv); } // 仲間にした種類と、いちばん高いレベル
  ground(o) { return this.s.map[at(o.x, o.y)]; }
  elem(k, o) { return (k === 'fire' && o.id && MON[o.id].ab === 'freeze' ? 2 : 1) * (this.ground(o) !== 3 ? 1 : k === 'fire' ? .5 : 1.5); } // 水の中: 炎は半分、かみなりは1.5倍
  hidden(m) { return (this.ground(this.s.p) === 5 && far(m, this.s.p) > 2) || (this.s.p.veil > 0 && far(m, this.s.p) > 1 && !MON[m.id].boss); } // しげみに かくれている
  r() { return next(this.s); }
  ri(a, b) { return ri(this.s, a, b); }
  msg(t) { this.s.log.push(t); if (this.s.log.length > 60) this.s.log.shift(); this.ev.push({ k: 'msg', t }); }
  fx(k, o) { this.ev.push(Object.assign({ k }, o)); }
  make(id, plus, n) {
    const d = ITEM[id], it = { u: this.s.uid++, id };
    if (d.t === 'weapon' || d.t === 'shield') { it.plus = plus || 0; it.ab = (d.ab || []).slice(); }
    if (d.t === 'wand' || d.t === 'ammo') it.n = n || 5;
    return it;
  }
  isKnown(id) {
    const t = ITEM[id].t;
    return !this.s.names[id] || !!this.s.known[id] || !!this.s.mini || this.s.mode === 'easy' || (this.s.cls === 'mage' && (t === 'scroll' || t === 'wand'));
  }
  learn(id) { this.s.known[id] = 1; this.s.got[id] = 1; }
  nameOf(it) {
    const d = ITEM[it.id];
    if (!this.isKnown(it.id)) return this.s.names[it.id];
    if (d.t === 'weapon' || d.t === 'shield') return d.n + (it.plus > 0 ? '+' + it.plus : it.plus < 0 ? it.plus : '');
    if (d.t === 'wand') return d.n + '[' + it.n + ']';
    if (d.t === 'ammo') return d.n + ' ' + it.n + 'こ';
    return d.n;
  }
  item(u) { return this.s.p.bag.find(i => i.u === u); }
  has(ab) { const p = this.s.p; return [p.w, p.sh].some(u => { const i = this.item(u); return i && i.ab.includes(ab); }); }
  ring(id) { const i = this.item(this.s.p.rn); return !!i && i.id === id; }
  pinch() { return this.ring('rbrave') && this.s.p.hp <= this.s.p.mhp * .3; } // ふんばりの指輪
  atk() { const p = this.s.p, w = this.item(p.w); return (p.str + p.lv * 1.35 + (w ? ITEM[w.id].v + w.plus : 0) + (this.ring('rpow') ? 4 : 0)) * (p.zest > 0 ? this.zest() : 1) * (1 + (this.tint().atk - 1) * this.colored()) * (p.big > 0 ? 1.35 : 1) * (this.pinch() ? 1.4 : 1) * (this.full() ? 1.2 : 1) * (this.perk('dash') && this.s.ft < 20 ? 1.25 : 1) * (this.perk('circle') ? 1 + .08 * this.allies().length : 1) * this.mod('atk', 1); }
  full() { return this.ring('rfull') && this.s.p.food > 80; } // まんぷくの指輪
  zest() { return this.s.ext > 3 && this.s.cls === 'cook' ? 1.15 : 1.2; }
  def() { const p = this.s.p, w = this.item(p.sh); return (w ? ITEM[w.id].v + w.plus : 0) + p.lv * .15 + (p.guard > 0 ? 6 + p.lv * .3 : 0) + (this.ring('rdef') ? 4 : 0) + this.perk('wall') * 2 + (this.combo('def') ? 3 : 0) + (this.pinch() ? 5 : 0) + (this.perk('circle') ? 1.5 * this.allies().length : 0) + (this.s.ext > 10 && this.allies().some(m => m.eq === 'cfurin' && far(m, p) <= 2) ? 3 : 0) + this.tint().def * this.colored(); }
  spells() { const s = this.s; return s.rpg && !this.mod('nospell') ? CLS[s.cls].sp.filter(a => a[0] <= s.p.lv).map(a => a[1]).concat(s.p.book || []) : []; }
  shelf(f) { const s = this.s, own = CLS[s.cls].sp.map(a => a[1]).concat(s.p.book || []); return f.o.filter(k => !own.includes(k)).slice(0, 3); } // 本だなに ならぶ3つ。自分の職業のじゅもんは のぞく
  need(l) { return Math.floor(9 * Math.pow(l, 1.83)); }
  walk(x, y) { return x > 0 && y > 0 && x < W - 1 && y < H - 1 && this.s.map[at(x, y)] > 0; }
  mon(x, y) { return this.s.mons.find(m => m.x === x && m.y === y); }
  feat(x, y) { return this.s.feats.find(f => f.x === x && f.y === y); }
  room(x, y) { return this.s.rooms.findIndex(r => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h); }
  canStep(x, y, d) { // 角はななめに通れない
    const [dx, dy] = D[d], nx = x + dx, ny = y + dy;
    return this.walk(nx, ny) && !this.feat(nx, ny) && (!dx || !dy || (this.walk(x + dx, y) && this.walk(x, y + dy)));
  }
  sees(a, b) { // a から b が見えるか(同じ部屋、またはとなり)
    if (far(a, b) <= 1) return true; if (this.s.rule && this.mod('dark')) return far(a, b) <= 2; // 停電の夜
    const r = this.s.rooms[this.room(a.x, a.y)];
    return !!r && b.x >= r.x - 1 && b.y >= r.y - 1 && b.x <= r.x + r.w && b.y <= r.y + r.h;
  }
  visible(x, y) { return this.sees(this.s.p, { x, y }); }
  look() {
    const s = this.s, p = s.p, r = s.rooms[this.room(p.x, p.y)];
    const mark = (x0, y0, x1, y1) => { for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++) for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) s.seen[at(x, y)] = 1; };
    mark(p.x - 1, p.y - 1, p.x + 1, p.y + 1);
    if (r && !this.mod('dark')) mark(r.x - 1, r.y - 1, r.x + r.w, r.y + r.h);
    for (const m of s.mons) if (!m.hide && this.visible(m.x, m.y)) s.met[m.id] = s.met[m.id] || 1;
    if (s.ext > 3) for (const c of this.combos()) if (!s.combos[c.id]) { s.combos[c.id] = 1; this.msg(`仲間のコンビ「${c.n}」！ ${COMBO_K[c.k]}。`); this.fx('banner', { t: `コンビ「${c.n}」`, s: COMBO_K[c.k], c: 'win' }); this.fx('snd', { n: 'combo' }); }
    if (s.cls === 'ninja' || this.ring('rtrap')) for (const t of s.traps) if (this.visible(t.x, t.y)) t.seen = 1;
    if (r && r.house && !r.woke) {
      r.woke = 1; this.msg('モンスターハウスだ！'); this.fx('shake'); this.fx('snd', { n: 'boss' });
      for (const m of s.mons) if (!m.ally && this.room(m.x, m.y) === s.rooms.indexOf(r) && this.r() < .75) m.sleep = 0;
    }
  }
  // ---- 階をつくる ----
  descend(fall) {
    const s = this.s, p = s.p, allies = s.mons.filter(m => m.ally);
    s.floor++; if (p.root) p.root = 0; if (s.floor > 1 && this.perk('step')) { p.mhp += 3; p.hp += 3; }
    if (s.ext > 7) s.seek = null;
    const g = { rs: hash(s.seed + ':floor:' + s.floor) }; // 地形は種だけで決まる(今日のダンジョンは全員同じ)
    Object.assign(s, { map: Array(W * H).fill(0), seen: Array(W * H).fill(0), rooms: [], mons: [], items: [], traps: [], feats: [], stairs: null, danger: null, ft: 0, twist: '' });
    if (s.ext > 1) s.land = '';
    p.x = p.y = -1; // 前の階での位置が配置に影響しないように
    if (s.floor % 5 === 0) this.bossFloor(g); else this.normalFloor(g);
    if (s.floor > 1) allies.forEach(a => this.bondUp(a.id, 1));
    allies.forEach(a => { const c = this.near(p.x, p.y); if (c) { Object.assign(a, c, { sleep: 0, conf: 0, stop: 0 }); a.hp = Math.min(a.mhp, a.hp + Math.ceil(a.mhp / 3)); s.mons.push(a); } });
    if (s.ext > 4 && s.floor > 1) for (const a of allies) if (this.r() < .1 && p.bag.length < this.cap()) { this.msg(`仲間の${a.n}が なにか ひろってきた！`); this.gain(this.randItem(s, s.floor), ''); this.bondUp(a.id, 1); break; } // 仲間のおみやげ
    if (s.cls === 'mage' && s.floor > 1) p.bag.forEach(i => { if (ITEM[i.id].t === 'wand') i.n++; });
    if (!isFair(s.mode) && s.floor % 5) {
      const gv = this.graves(s.floor), c = gv && this.free(s);
      if (c) s.items.push({ x: c.x, y: c.y, grave: gv });
    }
    this.msg(fall ? `${s.floor}階に落ちた！` : `${s.floor}階についた。`);
    const lord = s.mons.find(m => MON[m.id].boss && !m.ally);
    if (lord && MON[lord.id].story) this.msg(MON[lord.id].story);
    else if (STORY[s.floor] && (s.floor < 21 || s.ext > (s.floor > 40 ? 4 : s.floor > 30 ? 3 : 2))) this.msg(STORY[s.floor]);
    if (s.twist) this.msg(TWIST[s.twist]);
    if (s.land) this.msg(LAND[s.land].a);
    if (s.floor % 5 === 0) this.msg(`${s.mons.find(m => MON[m.id].boss).n}があらわれた！`);
    if (s.egg && s.floor > 1) { if (--s.egg.n <= 0) this.hatch(); else this.msg(`たまごが コトコト 動いた。あと${s.egg.n}階で かえりそうだ。`); }
    if (s.tc && s.floor > 1) { if (--s.tc.n <= 0) this.unearth(); else this.msg(`うめたカプセルが とどくまで、あと${s.tc.n}階。`); }
    if (s.floor > 1 && this.perk('nose')) { const l = s.items.filter(i => !i.hid && !i.grave); for (const i of l) s.seen[at(i.x, i.y)] = 1; if (l.length) this.msg(`くんくん…。おとしものの においが ${l.length}か所から する。`); }
    if (s.floor > 1 && this.ring('rmorn')) { p.hp = Math.min(p.mhp, p.hp + Math.ceil(p.mhp * .12)); p.mp = Math.min(p.mmp, p.mp + 2 + Math.floor(p.mmp * .08)); this.msg('はやおきの指輪が 光った。すっきり いい気分だ！'); }
    if (s.ext > 6) s.mark = { x: p.x, y: p.y, hp: p.hp, mp: p.mp, food: p.food }; // まきもどし草で もどる所
    this.fx('floor'); this.look();
  }
  hatch() { // たまごが かえる。仲間が いっぱいなら、お礼だけ おいて 飛んでいく
    const s = this.s, p = s.p, e = s.egg, id = EGG[e.k].id, n = MON[id].n, c = this.near(p.x, p.y); s.egg = null; this.tick('egg'); this.palUp(id, 1); s.met[id] = s.met[id] || 1; this.fx('snd', { n: 'friend' });
    if (!c || this.allies().length >= (s.cls === 'tamer' ? 3 : 2)) { this.msg(`${EGG[e.k].n}から ${n}が うまれた！ 仲間が いっぱいなので、お礼を おいて 飛んでいった。`); this.fx('banner', { t: `${n}が うまれた！`, s: 'お礼を おいて 飛んでいった', c: 'win' }); this.gain(e.it, 'お礼に '); return; }
    const hp = 36 + s.floor * 5; s.mons.push(this.spawn(id, c.x, c.y, { ally: 1, hide: 0, hp, mhp: hp, at: 9 + s.floor * 1.5, df: 2 + Math.floor(s.floor / 4) })); s.friends++; this.bondUp(id, 6);
    this.msg(`${EGG[e.k].n}が パカッと われて、${n}が うまれた！ 仲間になった！`); this.fx('fx', { x: c.x, y: c.y, e: '💕' }); this.fx('banner', { t: `${n}が うまれた！`, s: '新しい 仲間だ', c: 'win' });
  }
  unearth() { // タイムカプセルが とどく。装備は +3、杖は +4回、矢などは 2倍、指輪と かざりは おまけつき、ほかは 2つに なる
    const s = this.s, it = s.tc.it, t = ITEM[it.id].t; s.tc = null; this.tick('capsule'); this.msg('うめておいた タイムカプセルが、足もとに とどいた！'); this.fx('fx', { x: s.p.x, y: s.p.y, e: '✨', big: 1 }); this.fx('snd', { n: 'win' });
    if (t === 'weapon' || t === 'shield') it.plus += 3; else if (t === 'wand') it.n += 4; else if (t === 'ammo') it.n = Math.min(99, it.n * 2);
    this.fx('banner', { t: 'タイムカプセル！', s: `${this.nameOf(it)}が とどいた`, c: 'win' });
    this.gain(it, 'カプセルから '); if (t === 'ring' || t === 'charm') this.gain(this.randItem(s, s.floor + 4), 'おまけに '); else if (['herb', 'scroll', 'food', 'cookie'].includes(t)) this.gain(this.make(it.id), 'もう1つ ');
  }
  normalFloor(g) {
    const s = this.s, f = s.floor, cells = [], use = shuffled(g, [0,1,2,3,4,5,6,7,8]).slice(0, ri(g, 5, 8));
    for (let i = 0; i < 9; i++) {
      const cx = i % 3 * 13, cy = Math.floor(i / 3) * 10;
      if (use.includes(i)) {
        const w = ri(g, 4, 10), h = ri(g, 3, 7), r = { x: cx + ri(g, 2, 12 - w), y: cy + ri(g, 2, 9 - h), w, h };
        for (let y = r.y; y < r.y + h; y++) for (let x = r.x; x < r.x + w; x++) s.map[at(x, y)] = 1;
        s.rooms.push(r); cells.push(r);
      } else { const r = { x: cx + ri(g, 4, 9), y: cy + ri(g, 3, 6), w: 1, h: 1 }; s.map[at(r.x, r.y)] = 2; cells.push(r); }
    }
    const dig = (x, y) => { if (!s.map[at(x, y)]) s.map[at(x, y)] = 2; };
    const line = (x0, y0, x1, y1) => { for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) dig(x, y); };
    const edges = [], set = [0,1,2,3,4,5,6,7,8], root = i => set[i] === i ? i : root(set[i]);
    for (let i = 0; i < 9; i++) { if (i % 3 < 2) edges.push([i, i + 1]); if (i < 6) edges.push([i, i + 3]); }
    for (const [a, b] of shuffled(g, edges)) {
      const joined = root(a) === root(b);
      if (joined && next(g) > .35) continue;
      set[root(a)] = root(b);
      const A = cells[a], B = cells[b];
      if (b === a + 1) { const m = b % 3 * 13, y0 = ri(g, A.y, A.y + A.h - 1), y1 = ri(g, B.y, B.y + B.h - 1); line(A.x + A.w, y0, m, y0); line(m, y0, m, y1); line(m, y1, B.x - 1, y1); }
      else { const m = Math.floor(b / 3) * 10, x0 = ri(g, A.x, A.x + A.w - 1), x1 = ri(g, B.x, B.x + B.w - 1); line(x0, A.y + A.h, x0, m); line(x0, m, x1, m); line(x1, m, x1, B.y - 1); }
    }
    const order = shuffled(g, s.rooms.map((_, i) => i)), start = order[0], a = this.free(g, start);
    s.p.x = a.x; s.p.y = a.y;
    s.stairs = this.free(g, order[1]);
    if (f > 15) s.twist = pick(g, Object.keys(TWIST).filter(k => k === 'shine' ? s.ext > 5 : k === 'snack' ? s.ext > 4 : !['doze', 'bloom'].includes(k) || (s.ext > 2 && f > 20))); // うらの世界は階ごとに変わったことが起きる
    const tw = s.twist;
    // 設備(部屋の内側にだけ置くので道はふさがらない)
    const put = (k, room, extra) => {
      const r = s.rooms[room], x = ri(g, r.x + 1, r.x + r.w - 2), y = ri(g, r.y + 1, r.y + r.h - 2);
      if ((x === s.p.x && y === s.p.y) || (x === s.stairs.x && y === s.stairs.y) || this.feat(x, y)) return;
      s.feats.push(Object.assign({ k, x, y }, extra));
    };
    if (f >= 2 && (next(g) < .3 || this.mod('shop'))) { const stock = []; for (let i = 0; i < 6; i++) stock.push(this.randItem(g, f + 2)); put('shop', pick(g, order), { stock }); }
    if (f >= 2 && next(g) < .3) put('forge', pick(g, order));
    if (next(g) < (tw === 'calm' ? 1 : .25)) put('spring', pick(g, order));
    if (f >= 3 && next(g) < .16 && order.length > 3) {
      const h = order[2], r = s.rooms[h], n = Math.min(9, Math.floor(r.w * r.h / 3)); r.house = 1;
      for (let i = 0; i < n; i++) { const c = this.free(g, h); if (c) s.mons.push(this.spawn(this.kind(g, f), c.x, c.y, { sleep: 999 })); }
      for (let i = 0; i < 5; i++) { const c = this.free(g, h); if (c) s.items.push(Object.assign(this.randItem(g, f + 1), c)); }
    }
    for (let i = ri(g, 3, 5) + Math.min(4, Math.floor(f / 3)) - (tw === 'calm' ? 4 : 0) + (tw === 'treasure' ? 3 : 0) + this.mod('foes', 0); i > 0; i--) {
      const c = this.free(g, pick(g, order.slice(1)));
      if (c) s.mons.push(this.spawn(this.kind(g, f), c.x, c.y, { sleep: next(g) < .5 ? 999 : 0 }));
    }
    for (let i = ri(g, 5, 7) + (tw === 'treasure' ? 6 : 0) + this.mod('items', 0); i > 0; i--) { const c = this.free(g); if (c) s.items.push(Object.assign(this.randItem(g, f), c)); }
    if (f % 2 === 0 || tw === 'trap') { const c = this.free(g); if (c) s.items.push(Object.assign(this.make('rice'), c)); } // 食べものは必ず定期的に出す
    for (let i = this.mod('rice', 0) + (tw === 'snack' ? 3 : 0); i > 0; i--) { const c = this.free(g); if (c) s.items.push(Object.assign(this.make(pick(g, ['rice', 'fish', 'mochi'])), c)); }
    for (let i = ri(g, 2, 3); i > 0; i--) { const c = this.free(g); if (c) s.items.push({ x: c.x, y: c.y, gold: (ri(g, 20, 60) + f * ri(g, 10, 30)) * this.mod('gold', 1) }); }
    for (let i = ri(g, 1, 3) + Math.min(5, Math.floor(f / 3)) + (tw === 'trap' ? 9 : 0); i > 0; i--) {
      const c = this.free(g); if (c && !(c.x === s.stairs.x && c.y === s.stairs.y)) {
        const tr = { x: c.x, y: c.y, k: pick(g, Object.keys(TRAP)) }; s.traps.push(tr);
        if (this.blocked()) s.traps.pop(); // 通り道をふさぐワナは置かない
      }
    }
    if (tw === 'doze') for (const m of s.mons) if (!m.ally) m.sleep = 999;
    if (!s.rpg) return;
    const place = (k, extra) => { const n = s.feats.length; put(k, pick(g, order), extra); const o = s.feats[n]; // 道具やワナ、敵の上には置かない
      if (o && (s.items.some(i => i.x === o.x && i.y === o.y) || s.traps.some(i => i.x === o.x && i.y === o.y) || this.mon(o.x, o.y) || this.blocked())) s.feats.pop(); };
    if (next(g) < .5) place('chest', { it: this.randItem(g, f + 3), bad: f >= 4 && next(g) < .14 ? 1 : 0 });
    if (next(g) < .3) { const q = ri(g, 0, (s.ext > 7 ? QUEST.length : s.ext > 6 ? QUEST7 : s.ext > 5 ? QUEST6 : QUEST5) - 1); place('npc', { q, need: 2 + Math.min(2, Math.floor(f / 5)), got: 0, st: 0, it: this.randItem(g, f + 5) }); }
    if (next(g) < .4) { const c = this.free(g); if (c) s.items.push({ x: c.x, y: c.y, medal: 1 }); }
    if (s.ext > 1 && f >= 2) this.landscape({ rs: hash(s.seed + ':land:' + f) }, f); // イベント部屋より先(地形はイベントの有無で変わらない)
    if (s.ext && f >= 2) this.eventRoom({ rs: hash(s.seed + ':event:' + f) }, f);
    if (s.ext > 3 && f >= 2) { const h = { rs: hash(s.seed + ':memo:' + f) }; if (next(h) < .34) { const c = this.free(h); if (c) s.items.push({ x: c.x, y: c.y, memo: 1 }); } }
    if (s.ext > 5 && f >= 2) this.sparkle({ rs: hash(s.seed + ':shine:' + f) });
    if (s.season && f >= 2) { const h = { rs: hash(s.seed + ':season:' + f) }; if (next(h) < .25) { const c = this.free(h); if (c) s.items.push({ x: c.x, y: c.y, sea: 1 }); } }
  }
  sparkle(g) { // きらきらモンスター: ときどき まざっている、色ちがいの強い子
    const s = this.s, l = s.mons.filter(m => !m.ally && this.canShine(m)), k = .022 * this.mod('shiny', 1); let n = 0;
    for (const m of l) if (next(g) < k * (this.perk('shade') ? 2 : 1)) { this.polish(m); n++; }
    if (s.twist === 'shine' && !n && l.length) this.polish(pick(g, l));
  }
  canShine(m) { const d = MON[m.id]; return !d.boss && !d.rare && !m.shine; }
  polish(m) { m.shine = 1; m.n = 'きらきら' + m.n; m.hp = m.mhp = Math.round(m.mhp * 1.5); m.at *= 1.12; return m; }
  landscape(g, f) { // 水・ようがん・しげみ。どれも歩けるので道はふさがらない。ようがんは、よけて全部の床に行けるときだけ置く
    const s = this.s, must = this.mod('land'); if (next(g) >= .5 && s.twist !== 'bloom' && !must) return;
    const k = must || (s.twist === 'bloom' ? 'bloom' : pick(g, s.ext > 4 ? f > 40 ? ['sand', 'bloom', 'ice', 'water', 'grove'] : f > 30 ? ['bloom', 'ice', 'water', 'grove', 'sand'] : f > 20 ? ['bloom', 'bloom', 'water', 'lava', 'grove', 'ice', 'sand'] : f > 15 ? ['water', 'lava', 'grove', 'bloom', 'ice', 'sand'] : f > 10 ? ['lava', 'lava', 'grove', 'bloom', 'ice', 'sand'] : f > 5 ? ['water', 'ice', 'sand', 'grove', 'lava', 'bloom'] : ['grove', 'water', 'bloom', 'sand', 'sand'] : s.ext > 3 ? f > 30 ? ['bloom', 'ice', 'water', 'grove'] : f > 20 ? ['bloom', 'bloom', 'water', 'lava', 'grove', 'ice'] : f > 15 ? ['water', 'lava', 'grove', 'bloom', 'ice'] : f > 10 ? ['lava', 'lava', 'grove', 'bloom', 'ice'] : f > 5 ? ['water', 'ice', 'ice', 'grove', 'lava', 'bloom'] : ['grove', 'water', 'bloom'] : s.ext > 2 ? f > 20 ? ['bloom', 'bloom', 'water', 'lava', 'grove'] : f > 15 ? ['water', 'lava', 'grove', 'bloom'] : f > 10 ? ['lava', 'lava', 'grove', 'bloom'] : f > 5 ? ['water', 'water', 'grove', 'lava', 'bloom'] : ['grove', 'water', 'bloom'] : f > 15 ? ['water', 'lava', 'grove'] : f > 10 ? ['lava', 'lava', 'grove'] : f > 5 ? ['water', 'water', 'grove', 'lava'] : ['grove', 'water'])), v = LAND[k].v; let put = 0;
    for (const r of s.rooms) {
      if (r.house || next(g) >= .75) continue;
      const done = [], todo = [{ x: ri(g, r.x, r.x + r.w - 1), y: ri(g, r.y, r.y + r.h - 1) }], n = Math.max(3, Math.floor(r.w * r.h * (k === 'lava' ? .22 : k === 'bloom' ? s.twist === 'bloom' ? .3 : .14 : .4)));
      for (let t = 0; t < 150 && todo.length && done.length < n; t++) {
        const c = todo.splice(ri(g, 0, todo.length - 1), 1)[0], on = o => o.x === c.x && o.y === c.y;
        if (c.x < r.x || c.y < r.y || c.x >= r.x + r.w || c.y >= r.y + r.h || s.map[at(c.x, c.y)] !== 1) continue;
        if (v === 4 && (far(c, s.p) <= 1 || far(c, s.stairs) <= 1 || this.feat(c.x, c.y) || this.mon(c.x, c.y) || s.items.some(on) || s.traps.some(on))) continue;
        s.map[at(c.x, c.y)] = v; done.push(c); for (const d of [0, 2, 4, 6]) todo.push({ x: c.x + D[d][0], y: c.y + D[d][1] });
      }
      if (v === 4) { const f = this.field(s.p.x, s.p.y, s.traps.concat(s.map.flatMap((c, i) => c === 4 ? [{ x: i % W, y: Math.floor(i / W) }] : []))); // ほかの部屋のようがんも あわせて見る
        if (s.map.some((c, i) => c && c !== 4 && f[i] === -1 && !this.feat(i % W, Math.floor(i / W)))) { for (const c of done) s.map[at(c.x, c.y)] = 1; continue; } }
      put += done.length;
    }
    if (put) s.land = k;
  }
  eventRoom(g, f) { // イベント部屋。地形とは別の乱数を使うので、ほかの配置は変わらない
    const s = this.s; if (next(g) >= .5 && !this.mod('event')) return;
    const any = pick(g, Object.keys(EVENT).filter(k => (EVENT[k].ext || 0) <= s.ext && !(k === 'shelf' && this.mod('nospell')))), k = this.mod('evk', any);
    for (let t = 0; t < 12; t++) {
      const r = pick(g, s.rooms), x = ri(g, r.x + 1, r.x + r.w - 2), y = ri(g, r.y + 1, r.y + r.h - 2), on = o => o.x === x && o.y === y;
      if (r.house || s.map[at(x, y)] === 4 || on(s.p) || on(s.stairs) || this.feat(x, y) || this.mon(x, y) || s.items.some(on) || s.traps.some(on)) continue;
      const plan = k === 'ishi' ? this.stonePlan(g, r, x, y) : {}; if (!plan) continue;
      s.feats.push(Object.assign({ k, x, y, ev: 1 }, k === 'ishi' ? { ...plan, it: this.randItem(g, f + 5) } : k === 'tile' ? { ...this.tilePlan(g, f), it: this.randItem(g, f + 5) } : k === 'moji' ? { ...this.mojiPlan(g, f), n: 0, it: this.randItem(g, f + 5) } : k === 'shiri' ? { i: 0, q: shuffled(g, SHIRI.map((_, i) => i)).slice(0, SHIRIN), o: Array.from({ length: SHIRIN }, () => shuffled(g, [0, 1, 2])), it: this.randItem(g, f + 5) } : k === 'bell' ? { st: 0, it: this.randItem(g, f + 4) } : k === 'well' || k === 'pot' ? { n: 0 } : k === 'quiz' ? { q: ri(g, 0, (s.ext > 10 ? QUIZ.length : s.ext > 9 ? QUIZ10 : s.ext > 8 ? QUIZ9 : s.ext > 7 ? QUIZ8 : s.ext > 6 ? QUIZ7 : s.ext > 5 ? QUIZ6 : s.ext > 4 ? QUIZ5 : QUIZ4) - 1), o: shuffled(g, [0, 1, 2]), it: this.randItem(g, f + 4) }
        : k === 'lock' ? { it: this.randItem(g, f + 6) } : k === 'kakure' || k === 'nest' ? { it: this.randItem(g, f + 5) } : k === 'shateki' ? { n: 0, it: this.randItem(g, f + 6) } : k === 'sugo' ? { b: shuffled(g, SUGO), pos: 0, n: 0, it: this.randItem(g, f + 6) } : k === 'shelf' ? { o: shuffled(g, SHELF) } : k === 'gacha' ? { n: 0 } : k === 'doors' ? { o: shuffled(g, [0, 1, 2]), it: this.randItem(g, f + 5) } : k === 'baby' ? { m: pick(g, BABY.filter(id => MON[id].lo <= f + 1)), it: this.randItem(g, f + 3) } : k === 'wara' ? { want: pick(g, WARA), it: this.randItem(g, f + 6) } : {}));
      if (!this.blocked()) { if (k === 'lock') this.hideKey(g, f); return; } s.feats.pop();
    }
  }
  hideKey(g, f) { // カギの宝箱のカギを、この階の敵1匹に もたせる
    const s = this.s, ok = m => !m.ally && !m.hide && !MON[m.id].rare && !MON[m.id].boss && MON[m.id].ab !== 'flee'; let l = s.mons.filter(ok);
    if (!l.length) { const c = this.free(g); if (c) { let k = this.kind(g, f); for (let t = 0; t < 20 && MON[k].rare; t++) k = this.kind(g, f); s.mons.push(this.spawn(MON[k].rare ? 'dust' : k, c.x, c.y, {})); l = s.mons.filter(ok); } }
    if (l.length) pick(g, l).key = 1;
  }
  keys() { // カギを持つ敵が いなくなったら(たおす・仲間にする など)、カギが手に入る
    const s = this.s, f = s.feats.find(f => f.k === 'lock' && !f.key && !f.used); if (!f) return; for (const m of s.mons) if (m.ally && m.key) m.key = 0;
    if (s.mons.some(m => m.key)) return; f.key = 1; this.msg('ちいさな カギを 手に入れた！ カギの宝箱を あけにいこう。'); this.fx('snd', { n: 'chest' }); this.fx('banner', { t: 'カギを 手に入れた！', s: 'カギの宝箱が あけられる', c: 'win' });
  }
  blocked() { // ワナをよけて全部の床に行けるか
    const s = this.s, f = this.field(s.p.x, s.p.y, s.traps);
    return s.map.some((v, i) => v && f[i] < 0 && !this.feat(i % W, Math.floor(i / W)) && !s.traps.some(t => at(t.x, t.y) === i));
  }
  bossFloor(g) {
    const s = this.s, r = { x: 12, y: 7, w: 15, h: 15 }, k = s.floor / 5;
    s.rooms.push(r);
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) s.map[at(x, y)] = 1;
    for (const [x, y] of [[15,10],[23,10],[15,18],[23,18]]) s.map[at(x, y)] = 0;
    s.p.x = 19; s.p.y = 17;
    const alt = s.ext > 6 && next({ rs: hash(s.seed + ':lord:' + s.floor) }) < .4 && Object.keys(MON).find(id => MON[id].fl === s.floor && (MON[id].ext || 0) <= s.ext); // もうひとりの主。種と階だけで決まる
    s.mons.push(this.spawn(alt || 'b' + (k < 4 ? k : s.ext > 4 ? 4 + (k - 4) % 7 : s.ext > 3 ? 4 + (k - 4) % 5 : s.ext > 2 ? 4 + (k - 4) % 3 : 4), 19, 11, {}));
    for (let i = 0; i < 4; i++) { const c = this.free(g); if (c) s.items.push(Object.assign(this.make(pick(g, ['heal','heal2','rice','boom','haste','flame'])), c)); }
  }
  free(g, room) { // 何も置かれていない部屋の中の1マス
    const s = this.s;
    for (let t = 0; t < 60; t++) {
      const r = s.rooms[room === undefined ? ri(g, 0, s.rooms.length - 1) : room], x = ri(g, r.x, r.x + r.w - 1), y = ri(g, r.y, r.y + r.h - 1);
      if (s.map[at(x, y)] && s.map[at(x, y)] !== 4 && !(s.p.x === x && s.p.y === y) && !this.mon(x, y) && !this.feat(x, y) && !s.items.some(i => i.x === x && i.y === y)
        && !s.traps.some(i => i.x === x && i.y === y) && !(s.stairs && s.stairs.x === x && s.stairs.y === y)) return { x, y };
    }
    return null;
  }
  near(x, y, forItem) { // (x,y)に近い空きマス
    const s = this.s;
    for (let d = forItem ? 0 : 1; d < 5; d++) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== d) continue;
      const nx = x + dx, ny = y + dy;
      if (!this.walk(nx, ny) || this.feat(nx, ny) || s.map[at(nx, ny)] === 4) continue;
      if (forItem ? !s.items.some(i => i.x === nx && i.y === ny) && !(s.stairs && s.stairs.x === nx && s.stairs.y === ny) : !this.mon(nx, ny) && !(s.p.x === nx && s.p.y === ny)) return { x: nx, y: ny };
    }
    return null;
  }
  kind(g, f) { const l = Object.keys(MON).filter(k => MON[k].lo && (!MON[k].rpg || this.s.rpg) && (MON[k].ext || 0) <= (this.s.ext || 0) && MON[k].lo <= f && (MON[k].hi >= f || (f > 18 && MON[k].hi >= 16))); const sea = this.s.ext > 5 && this.s.season && SEAFAV[this.s.season], fav = this.mod('fav') || sea, up = this.mod('fav') ? 4 : 2.5; return weighted(g, l, k => (MON[k].rare ? .25 : 1) * (fav && fav.includes(k) ? up : 1)); }
  spawn(id, x, y, o) {
    const d = MON[id], s = this.s, ura = s.mode === 'ura' && !(o && o.ally), k = (s.floor > 15 ? 1 + (s.ext > 2 ? Math.min(5, s.floor - 15) * .07 + Math.max(0, s.floor - 20) * .025 : (s.floor - 15) * .07) : 1) * (s.twist === 'strong' ? 1.2 : 1), easy = s.mode === 'easy',
      deep = d.lo || d.boss ? Math.min(6, s.floor - 1) + Math.max(0, s.floor - 7) * .25 : 0, // 深いほど強い(bot.js で難易度を合わせた値)
      hard = s.rpg && s.floor > 2 && !(o && o.ally) ? HARD[d.boss ? 'boss' : easy ? s.ext > 2 ? 'easy3' : 'easy' : 'normal'] : [1, 1];
    let e = (easy && !(o && o.ally) ? .55 : ura ? URA : 1) * (1 + deep * .08) * hard[1], hp = Math.round(d.hp * k * hard[0] * (1 + deep * .06) * (easy && d.boss ? .7 : ura ? URA : 1));
    const foe = !(o && o.ally) && this.mod('foe'); if (foe) { hp = Math.round(hp * foe[0]); e *= foe[1]; }
    return Object.assign({ u: s.uid++, id, n: d.n, x, y, hp, mhp: hp, at: d.at * k * e, df: d.df, sp: d.sp || 1, en: 0, sleep: 0, conf: 0, stop: 0, lv: 1, kc: 0, hide: d.ab === 'mimic' ? 1 : 0, ...(d.ab === 'janken' ? { te: s.uid % 3 } : d.ab === 'box' ? { bx: 2 } : {}) }, o);
  }
  randItem(g, f) {
    const l = Object.keys(ITEM).filter(k => ITEM[k].w && ITEM[k].lo <= f && (ITEM[k].ext || 0) <= (this.s.ext || 0));
    // 種類ごとに出やすさを決めてから、その中で選ぶ
    const t = weighted(g, [['weapon',10],['shield',10],['ring',3],['herb',26],['scroll',22],['wand',9],['food',13],['ammo',9],['cookie',5],['charm',3]].filter(a => l.some(k => ITEM[k].t === a[0])), a => a[1])[0];
    const id = weighted(g, l.filter(k => ITEM[k].t === t), k => ITEM[k].w), d = ITEM[id];
    const it = this.make(id, 0, t === 'ammo' ? id === 'boomer' ? ri(g, 1, 2) : ri(g, 6, 14) : ri(g, 4, 7));
    if (t === 'weapon' || t === 'shield') {
      it.plus = next(g) < .55 ? 0 : next(g) < .15 ? -1 : ri(g, 1, 2 + Math.floor(f / 5));
      if (next(g) < .15) { const a = pick(g, t === 'weapon' ? ['stun','crit','drain','dragon','fan'] : ['diet','pure','thorn','fireproof','guard']); if (!it.ab.includes(a)) it.ab.push(a); }
    }
    return it;
  }
  // ---- 行動 ---- 戻り値: ターンを使ったら true
  act(a) {
    const s = this.s, p = s.p;
    if (s.over) return false;
    let used = false; this.way = a.t; // じゃんけんマンの手くらべに使う
    if (s.ext > 6 && !['drop', 'sell', 'event'].includes(a.t)) { const i = [a.u, a.m].map(u => u && this.item(u)).find(i => i && i.seal > 0); if (i) { this.msg(`${this.nameOf(i)}には「ダメ」の はんこが おしてある。あと${i.seal}ターン つかえない。`); return false; } }
    if (a.t === 'move') used = this.move(a.d, a.soft);
    else if (a.t === 'wait') { used = true; if (this.has('brace')) p.brace = 1; if (this.ground(p) === 8) this.dig(); if (this.has('rest') && p.food > 0 && !(p.poison > 0)) p.hp = Math.min(p.mhp, p.hp + 1 + Math.floor(p.mhp / 40)); }
    else if (a.t === 'door') { if (!s.mini || s.floor >= 3 || !s.stairs || p.x !== s.stairs.x || p.y !== s.stairs.y || !miniDoors(this).includes(a.id)) return false; this.fx('snd', { n: 'stairs' }); miniFloor(this, s.floor + 1, a.id); return true; }
    else if (a.t === 'stairs') { if (!s.mini && s.stairs && p.x === s.stairs.x && p.y === s.stairs.y) { this.fx('snd', { n: 'stairs' }); this.descend(); return true; } return false; }
    else if (a.t === 'quit') { this.end('あきらめて帰った', false); return true; }
    else if (a.t === 'home') { if (!this.canHome()) return false; this.end('生きて帰った', true); return true; }
    else if (a.t === 'cast') { used = this.cast(a.id, a.d); if (used && !s.over) this.endTurn(); return used; }
    else if (a.t === 'quest') return this.quest(s.feats[a.f]);
    else if (a.t === 'event') return this.event(s.feats[a.f], a.o);
    else if (a.t === 'perk') return this.gainPerk(a.id);
    else if (a.t === 'pet') return this.pet(s.mons.find(m => m.u === a.m && m.ally));
    else if (a.t === 'brew') return this.brew(s.feats[a.f], this.item(a.u), this.item(a.m));
    else if (a.t === 'give') used = a.u && !this.item(a.u) ? false : this.give(s.mons.find(m => m.u === a.m && m.ally), a.u ? this.item(a.u) : null);
    else if (a.t === 'buy') return this.buy(a.f, a.i);
    else if (a.t === 'sell') return this.sell(a.u);
    else {
      const it = this.item(a.u);
      if (a.t === 'forge') used = this.forge(a.f, it, this.item(a.m));
      else if (!it) return false;
      else if (a.t === 'use') used = this.use(it, a.d);
      else if (a.t === 'throw') used = this.toss(it, a.d);
      else if (a.t === 'equip') used = this.equip(it);
      else if (a.t === 'drop') used = this.drop(it);
    }
    if (used && !s.over) this.endTurn();
    return used;
  }
  move(d, soft) { // soft=自動で歩くとき。氷の上でも すべらない
    const s = this.s, p = s.p;
    p.face = d;
    if (p.conf && this.r() < .6) d = this.ri(0, 7);
    const x = p.x + D[d][0], y = p.y + D[d][1], f = this.feat(x, y), m = this.mon(x, y);
    if (m && !m.ally) {
      if (D[d][0] && D[d][1] && !(this.walk(p.x + D[d][0], p.y) && this.walk(p.x, p.y + D[d][1]))) return !!p.conf;
      if (m.hide) { m.hide = 0; this.msg('道具のふりをしたミミックだった！'); this.fx('snd', { n: 'boss' }); return true; }
      this.strike(m); if (this.has('twice') && !s.over && s.mons.includes(m) && far(m, p) <= 1 && this.clear(p, m) && this.r() < .25) { this.msg('ぴょん ぴょん！ つづけて もう1回！'); this.strike(m, .7, 1); }
      if (this.has('pierce')) { const o = this.mon(p.x + D[d][0] * 2, p.y + D[d][1] * 2); if (o && o !== m && !o.ally && !o.hide && this.canStep(p.x, p.y, d) && this.canStep(x, y, d)) this.strike(o, .7, 1); }
      if (this.has('fan')) for (const e of [d + 1, d + 7]) { const o = this.mon(p.x + D[e % 8][0], p.y + D[e % 8][1]); if (o && !o.ally && !o.hide && this.canStep(p.x, p.y, e % 8)) this.strike(o, .7, 1); }
      if (this.has('slam')) for (const o of s.mons.slice()) if (!s.over && o !== m && !o.ally && !o.hide && s.mons.includes(o) && far(o, p) <= 1 && this.clear(p, o)) this.strike(o, .45, 1); // きね
      return true;
    }
    if (!m && !f && !soft && !p.conf && this.has('reach') && this.canStep(p.x, p.y, d) && this.canStep(x, y, d)) { const o = this.mon(x + D[d][0], y + D[d][1]); if (o && !o.ally && !o.hide) { this.fx('shot', { x0: p.x, y0: p.y, x1: o.x, y1: o.y, e: 'ヨーヨー' }); this.strike(o, .85); return true; } } // ヨーヨーは2マス先まで とどく
    if (f && f.k === 'ishi' && !f.used && !p.conf) return this.push(f, d);
    if (f && !p.conf) { this.visit(f); return false; }
    if (!this.canStep(p.x, p.y, d)) return !!p.conf;
    if (p.root > 0) { this.msg('ツルが からまって うごけない！'); this.fx('snd', { n: 'rustle' }); return true; }
    if (m) { m.x = p.x; m.y = p.y; }
    p.x = x; p.y = y; if (this.ground(p) > 2) this.fx('snd', { n: { 3: 'splash', 4: 'sizzle', 5: 'rustle', 6: 'rustle', 7: 'skate', 8: 'sand' }[this.ground(p)] });
    if (this.ground(p) === 7 && !soft && !p.conf && !(p.fuwa > 0)) this.slide(d);
    if (this.ground(p) === 6 && p.hp < p.mhp) { const v = Math.min(p.mhp - p.hp, 2 + Math.floor(s.floor / 5)); p.hp += v; s.map[at(x, y)] = 1; this.fx('num', { x, y, v: '+' + v, c: '#8df08a' }); }
    this.arrive();
    return true;
  }
  // ---- いしおし: 石は、部屋の かべから1マス はなれた所だけを うごく(通り道を ふさがない) ----
  stonePlan(g, r, x, y) { // もようの場所。石を おしていける所を 近い順に しらべ、2回以上で とどく所から えらぶ
    const s = this.s, f = { k: 'ishi', x, y }, out = [], seen = new Set([at(x, y)]), bad = (a, b) => { const on = o => o.x === a && o.y === b; return !this.walk(a, b) || s.map[at(a, b)] === 4 || on(s.stairs) || s.feats.some(o => o !== f && on(o)) || s.traps.some(on); };
    s.feats.push(f);
    for (const Q = [[x, y, 0]]; Q.length;) {
      const [a, b, n] = Q.shift(); if (n > 1) out.push([a, b, n]);
      for (const [c, e] of D) {
        const u = a + c, v = b + e; if (c && e || u <= r.x || v <= r.y || u >= r.x + r.w - 1 || v >= r.y + r.h - 1 || seen.has(at(u, v)) || bad(u, v) || bad(a - c, b - e)) continue;
        f.x = u; f.y = v; if (this.blocked()) continue; seen.add(at(u, v)); Q.push([u, v, n + 1]);
      }
    }
    s.feats.pop(); if (!out.length) return null; const [gx, gy, best] = pick(g, out); return { gx, gy, sx: x, sy: y, n: 0, best, rm: [r.x, r.y, r.w, r.h] };
  }
  push(f, d) { // 石を おす。おせたら 1歩すすむ
    const s = this.s, p = s.p; if (D[d][0] && D[d][1]) { this.msg('ななめには おせない。たてか よこから おそう。'); return false; }
    const x = f.x + D[d][0], y = f.y + D[d][1], [rx, ry, rw, rh] = f.rm, on = o => o.x === x && o.y === y, m = this.mon(x, y), no = t => { this.msg(t); this.fx('dlg', { w: 'event', f: s.feats.indexOf(f) }); return false; };
    if (p.root > 0) { this.msg('ツルが からまって おせない！'); return true; }
    if (x <= rx || y <= ry || x >= rx + rw - 1 || y >= ry + rh - 1 || !this.walk(x, y)) return no('かべぎわへは おせない。');
    if (m && !m.ally) { this.msg(`${m.hide ? 'なにか' : m.n}が じゃまで おせない。`); return false; }
    if (s.items.some(on)) return no('道具が おちていて おせない。先に ひろおう。');
    if (s.map[at(x, y)] === 4 || on(s.stairs) || this.feat(x, y) || s.traps.some(o => on(o) && o.seen)) return no('じゃまなものがあって、そちらへは おせない。');
    const a = f.x, b = f.y; f.x = x; f.y = y; if (this.blocked()) { f.x = a; f.y = b; return no('そこに おくと、通れなくなってしまう。'); }
    s.traps = s.traps.filter(o => !on(o)); if (!f.on) { f.on = 1; this.count('event'); } f.n++; if (m) { m.x = p.x; m.y = p.y; this.msg(`${m.n}は ひょいと よけてくれた。`); } p.x = a; p.y = b; this.fx('snd', { n: 'dig' }); this.arrive(); if (s.over) return true;
    if (x === f.gx && y === f.gy) {
      f.used = 1; this.tick('ishi'); const good = f.n <= f.best + 1, v = good ? this.purse(40 + s.floor * 8) : 0; this.msg(`ゴトン！ 石が ぴったり のった。${f.n}回で できた！`); this.fx('fx', { x, y, e: '✨', big: 1 }); this.fx('snd', { n: 'win' }); this.fx('banner', { t: 'いしおし 成功！', s: good ? 'むだのない おしかた！ お金も もらえた' : 'ごほうびが 出てきた', c: 'win' });
      if (v) { p.gold += v; this.msg(`むだのない おしかたの ごほうびに ${v}円 もらった。`); } this.gain(f.it, '床の下から ');
    }
    return true;
  }
  tilePlan(g, f) { // ぜんぶ光った形から いくつか ふんで作るので、かならず解ける。best=いちばん少ない回数
    const n = f < 8 ? 2 : f < 16 ? 3 : 4; return { b: shuffled(g, [0, 1, 2, 3, 4, 5, 6, 7, 8]).slice(0, n).reduce(tilePress, Array(9).fill(1)), best: n };
  }
  mojiPlan(g, f) { // 浅い階は 3〜4文字、深い階は 4〜5文字
    const w = pick(g, MOJI.map((_, i) => i).filter(i => f < 10 ? MOJI[i][0].length < 5 : MOJI[i][0].length > 3)), t = MOJI[w][0], id = [...t].map((_, i) => i); let o = id;
    for (let i = 0; i < 9 && o.map(k => t[k]).join('') === t; i++) o = shuffled(g, id); if (o.map(k => t[k]).join('') === t) o = [...id].reverse(); return { w, o };
  }
  tiles(f, o) { // ひかるタイル。o は ふんだ順番('0413')。てがかりを 見たら 'hint' が来て f.h が のこる(ターンは進まない)。さいごの h は お金なしの印
    const s = this.s, p = s.p; if (o === 'hint') { f.h = 1; return false; } if (typeof o !== 'string' || !/^[0-8]{1,99}h?$/.test(o)) return false; const l = [...o.replace('h', '')].map(Number); if (!l.reduce(tilePress, f.b).every(Boolean)) return false;
    f.used = 1; f.b = Array(9).fill(1); this.count('event'); this.tick('tile'); const good = l.length <= f.best && !f.h && !o.endsWith('h'), v = good ? this.purse(40 + s.floor * 8) : 0; p.gold += v;
    this.msg(`パッ！ 9まいの タイルが ぜんぶ 光った。${l.length}回で できた！`); this.fx('fx', { x: f.x, y: f.y, e: '✨', big: 1 }); this.fx('snd', { n: 'win' }); if (good) this.msg(`むだのない ふみかただ！ ${v}円も 出てきた。`); this.gain(f.it, '光の中から '); return true;
  }
  mojis(f, o) { // もじならべ。o は 石板の文字を えらんだ順番('2014')
    const s = this.s, p = s.p, t = MOJI[f.w][0]; if (typeof o !== 'string' || o.length !== t.length || [...o].sort().join('') !== [...t].map((_, i) => i).join('')) return false;
    const a = [...o].map(k => t[f.o[k]]).join(''); if (!f.on) { f.on = 1; this.count('event'); }
    if (a === t) { f.used = 1; this.tick('moji'); this.msg(`「${t}」！ 石板の文字が 光りだした。`); this.fx('fx', { x: f.x, y: f.y, e: '✨', big: 1 }); this.fx('snd', { n: 'win' }); if (!f.n) { const v = this.purse(30 + s.floor * 6); p.gold += v; this.msg(`1回で できた！ ${v}円も 出てきた。`); } this.gain(f.it, '石板の うらから '); return true; }
    f.n++; this.fx('snd', { n: 'trap' }); if (f.n < MOJIN) { f.say = `「${a}」では ないようだ。さいしょの ${f.n}文字は「${t.slice(0, f.n)}」。`; this.msg(f.say); this.fx('dlg', { w: 'event', f: s.feats.indexOf(f) }); return true; }
    f.used = 1; const v = this.purse(12 + s.floor * 4); p.gold += v; this.msg(`答えは「${t}」だった。石板は ねむってしまった。足もとに ${v}円 落ちていた。`); return true;
  }
  shiritori(f, o) { // しりとり ようせい。o: 0=正しい 1=「ん」で おわる 2=つながらない
    const s = this.s, p = s.p; if (![0, 1, 2].includes(o)) return false; const w = SHIRI[f.q[f.i]], a = w[o + 1]; if (!f.on) { f.on = 1; this.count('event'); }
    if (o === 0) { f.i++; this.fx('snd', { n: 'chest' }); f.say = `「${w[0]}」→「${a}」！ つながった。`; this.msg(f.say);
      if (f.i < SHIRIN) { this.fx('dlg', { w: 'event', f: s.feats.indexOf(f) }); return true; }
      f.used = 1; this.tick('shiri'); this.fx('banner', { t: 'しりとり 名人！', s: `${SHIRIN}つ つづいた`, c: 'win' }); this.fx('snd', { n: 'win' }); this.msg('「すごーい！ やくそくの いいもの、あげるね」'); this.gain(f.it, 'ようせいから ');
    } else { f.used = 1; const v = this.purse((12 + s.floor * 4) * (f.i + 1)); p.gold += v; this.msg(o === 1 ? `「${a}」は「ん」で おわるから、ここまで！ 「${w[1]}」なら つづいたね。` : `「${a}」は つながらないよ。「${w[0]}」の つぎは「${w[1]}」だね。`); this.msg(`「たのしかった！ また あそぼう」 ${v}円 もらった。`); this.fx('snd', { n: 'coin' }); }
    return true;
  }
  dig() { // 砂を ほる。1マス1回
    const s = this.s, p = s.p, r = this.r() / this.mod('dig', 1); s.map[at(p.x, p.y)] = 1; this.fx('snd', { n: 'dig' });
    if (r < .07) { this.tick('dig'); this.gain(this.randItem(s, s.floor + 1), '砂の中から '); this.fx('fx', { x: p.x, y: p.y, e: '✨' }); }
    else if (r < .24) { const v = this.purse(this.ri(8, 20) + s.floor * 4); this.tick('dig'); p.gold += v; this.msg(`砂の中から ${v}円 見つけた！`); this.fx('snd', { n: 'coin' }); }
    else if (r < .29) { this.tick('dig'); this.gain(this.make('stone', 0, 3), ''); }
    else this.msg('ざくざく…。なにも なかった。');
  }
  slide(d) { // 氷の上を まっすぐ すべる。物・ワナ・階段・相手・ようがんの手前で止まる
    const s = this.s, p = s.p, on = o => o.x === p.x && o.y === p.y;
    for (let i = 0; i < 8 && this.ground(p) === 7 && !s.items.some(on) && !s.traps.some(on) && !(s.stairs && on(s.stairs)); i++) {
      const x = p.x + D[d][0], y = p.y + D[d][1]; if (!this.canStep(p.x, p.y, d) || this.mon(x, y) || s.map[at(x, y)] === 4) return;
      p.x = x; p.y = y;
    }
  }
  visit(f) {
    const s = this.s, p = s.p;
    if (f.k === 'spring') {
      if (f.used) return this.msg('いずみは枯れている。');
      f.used = 1; p.hp = p.mhp; p.poison = 0; p.str = Math.max(p.str, p.mstr); p.mp = p.mmp || 0; this.msg(s.rpg ? 'いやしのいずみ！ 体力とMPが全回復した。' : 'いやしのいずみ！ 体力が全回復した。'); this.fx('snd', { n: 'heal' });
    } else if (f.k === 'chest') {
      s.feats.splice(s.feats.indexOf(f), 1);
      if (f.bad) { this.msg('宝箱は ミミックだった！'); this.fx('snd', { n: 'boss' }); this.fx('shake'); s.mons.push(this.spawn('mimic', f.x, f.y, { hide: 0, hunt: 12 })); this.look(); return; }
      this.fx('fx', { x: f.x, y: f.y, e: '✨' }); this.fx('snd', { n: 'chest' }); this.msg('宝箱をあけた！'); this.count('chest'); this.gain(Object.assign({}, f.it), 'なんと ');
    } else if (EVENT[f.k]) {
      if (f.used) this.msg(`${EVENT[f.k].n}は しずかに たたずんでいる。`);
      else if (f.k === 'bell' && f.st) this.msg(`試練の とちゅうだ。あと${this.trials().length}匹！`);
      else this.fx('dlg', { w: 'event', f: s.feats.indexOf(f) });
    } else if (f.k === 'forge' && f.used) this.msg('かじやは もう店じまいだ。');
    else this.fx('dlg', { w: f.k, f: s.feats.indexOf(f) });
  }
  arrive() {
    const s = this.s, p = s.p, i = s.items.findIndex(o => o.x === p.x && o.y === p.y);
    if (i >= 0) {
      const o = s.items[i];
      if (o.hid) this.foundKid(i); else if (o.memo) this.recall(i); else if (o.sea) this.keepsake(i);
      else if (o.medal) { s.medals++; s.items.splice(i, 1); this.msg('我が家のメダルを見つけた！'); this.fx('snd', { n: 'chest' }); }
      else if (o.gold) { const v = this.purse(o.gold); p.gold += v; s.items.splice(i, 1); this.msg(`${v}円ひろった。`); this.fx('snd', { n: 'coin' }); }
      else if (o.grave) {
        s.items.splice(i, 1); const v = o.grave;
        this.msg(`${v.name}のお墓だ。「${v.word}」`); this.fx('grave', { g: v });
        if (v.item && ITEM[v.item.id]) { const it = this.make(v.item.id, Math.max(-1, Math.min(8, v.item.plus | 0))); if (it.ab && Array.isArray(v.item.ab)) it.ab = v.item.ab.filter(a => ABN[a]).slice(0, 4); this.gain(it, '形見の'); }
      } else { s.items.splice(i, 1); const { x, y, left, ...it } = o; this.gain(it, ''); }
    }
    const t = s.traps.find(o => o.x === p.x && o.y === p.y);
    if (t && !(p.fuwa > 0)) {
      if (t.seen && this.r() < .3) this.msg(`${TRAP[t.k].n}をうまくよけた。`);
      else { t.seen = 1; this.trap(t); }
    }
  }
  foundKid(i) { // かくれんぼの子を 見つけた
    const s = this.s, k = s.seek; s.items.splice(i, 1); s.seek = null; if (!k) return; const v = this.purse(30 + s.floor * 12); s.p.gold += v; this.tick('seek');
    this.msg(`みいつけた！ 「えへへ、見つかっちゃった」 ${v}円 もらった。`); this.fx('fx', { x: s.p.x, y: s.p.y, e: '✨', big: 1 }); this.fx('banner', { t: 'みいつけた！', s: 'かくれんぼの子を 見つけた', c: 'win' }); this.fx('snd', { n: 'win' }); this.gain(k.it, 'お礼に ');
  }
  seekTick() { // かくれんぼの 時間ぎれ
    const s = this.s, k = s.seek; if (!k || s.ft < k.end) return; const i = s.items.findIndex(o => o.hid); if (i >= 0) s.items.splice(i, 1); s.seek = null;
    const v = this.purse(20 + s.floor * 4); s.p.gold += v; this.msg(`「ぼくの かちー！ でも、楽しかった」 かくれんぼの子は ${v}円くれて 帰っていった。`); this.fx('snd', { n: 'pet' });
  }
  recall(i) { // おもいでのかけら: まだ読んでいない話を、上から順に1つ
    const s = this.s, m = MEMO.find(m => !s.have[m.id] && m.lo <= s.floor && (m.ext || 0) <= s.ext); s.items.splice(i, 1); this.fx('snd', { n: 'memo' });
    if (!m) { this.msg('おもいでのかけらが きらりと光って 消えた。もう知っている おもいでだった。'); return; }
    s.have[m.id] = 1; s.memos[m.id] = 1; this.msg(`おもいでのかけら「${m.n}」を 見つけた！`); this.fx('dlg', { w: 'memo', f: m.id });
  }
  keepsake(i) { // 季節のたからもの: まだ持っていないものを 1つ
    const s = this.s, k = seaKeys(s.season).find(k => !s.seaHave[k]); s.items.splice(i, 1); this.fx('snd', { n: 'memo' });
    if (!k) { const v = 60 + s.floor * 10; s.p.gold += v; this.msg(`季節の つつみだ。中から ${v}円 出てきた。`); return; }
    s.seaHave[k] = 1; s.sea[k] = 1; const n = SEAITEM[s.season][k.slice(-1) - 1]; this.msg(`季節のたからもの「${n}」を 見つけた！`); this.fx('banner', { t: `「${n}」`, s: '季節のたからものを 見つけた', c: 'win' });
  }
  spill(m) { // おそうじロボが すいこんだ物や、がまぐちガマが のみこんだお金を出す
    for (const it of m.sack || []) this.lay(it, m.x, m.y); m.sack = null;
    if (m.purse > 0) { const v = Math.round(m.purse * 1.5), c = this.near(m.x, m.y, 1); m.purse = 0; if (c) this.s.items.push(Object.assign({ gold: v }, c)); else this.s.p.gold += v; this.msg(`${m.n}の 口から ${v}円 とび出した！`); this.fx('snd', { n: 'coin' }); }
  }
  gain(it, pre) {
    const s = this.s, p = s.p, d = ITEM[it.id];
    if (d.t === 'ammo') {
      const o = p.bag.find(i => i.id === it.id);
      if (o) {
        const k = Math.min(99 - o.n, it.n);
        if (k > 0) { o.n += k; if (it.seal > 0) o.seal = Math.max(o.seal || 0, it.seal); this.msg(`${d.n}を${k}こひろった。`); this.fx('snd', { n: 'item' }); }
        if (k < it.n) { it.n -= k; const c = this.near(p.x, p.y, 1); if (c) s.items.push(Object.assign(it, c, { left: 1 })); this.msg(`${d.n}は これ以上もてない。`); } // あふれた分は足もとに残す
        return true;
      }
    }
    if (p.bag.length >= this.cap()) { const c = this.near(p.x, p.y, 1); if (c) s.items.push(Object.assign(it, c)); this.msg(`持ちものがいっぱいで ${this.nameOf(it)} をひろえない。`); return false; }
    p.bag.push(it); if (this.isKnown(it.id)) s.got[it.id] = 1;
    this.msg(`${pre}${this.nameOf(it)}をひろった。`); this.fx('snd', { n: 'item' }); return true;
  }
  trap(t) {
    const s = this.s, p = s.p, f = s.floor;
    this.msg(`${TRAP[t.k].n}だ！`); this.fx('snd', { n: 'trap' }); this.fx('fx', { x: t.x, y: t.y, e: TRAP[t.k].e });
    if (t.k === 'pit') { this.hurt(4 + f, '落とし穴'); if (!s.over) { this.descend(true); } }
    else if (t.k === 'mine') { this.way = ''; this.fx('shake'); this.hurt(Math.ceil(p.hp * .35), 'びっくり箱'); for (const m of s.mons.slice()) if (far(m, t) <= 1) this.dmgMon(m, 25 + f, !m.ally); }
    else if (t.k === 'gas') { if (this.ring('rawake')) this.msg('指輪のおかげで眠らなかった。'); else { p.sleep = 4; this.msg('眠ってしまった…'); } }
    else if (t.k === 'dart') { this.hurt(3 + f, '毒のトゲ'); this.poison(); }
    else if (t.k === 'warp') this.warpP();
    else if (t.k === 'hungry') { p.food = Math.max(0, p.food - 20); this.msg('急におなかがすいた。'); }
    else if (t.k === 'call') this.callMons(3);
  }
  callMons(n) {
    const s = this.s; for (let i = 0; i < n && s.mons.length < 24; i++) { const c = this.near(s.p.x, s.p.y); if (c) s.mons.push(this.spawn(this.kind(s, s.floor), c.x, c.y, { hide: 0 })); }
    this.msg('モンスターが集まってきた！');
  }
  poison() { if (this.has('pure')) this.msg('たてが毒を防いだ。'); else { this.s.p.poison = 12; this.msg('毒をうけた！'); } }
  warpP() { const c = this.free(this.s); if (c) { this.s.p.x = c.x; this.s.p.y = c.y; this.fx('warp'); this.msg('ワープした。'); } }
  // ---- 攻撃 ----
  roll(a, df) { return Math.max(1, Math.round(a * (.87 + this.r() * .26) * 16 / (16 + Math.max(0, df)))); }
  strike(m, k, side) { // side=ついでに当たった敵(トランプは めくらない)
    const w = this.s.ext > 1 && this.s.mons.find(o => o !== m && !o.ally && !o.hide && MON[o.id].ab === 'cover' && MON[m.id].ab !== 'cover' && !(o.sleep > 0) && !(o.stop > 0) && far(o, m) <= 1 && far(o, this.s.p) <= 2);
    if (w && this.r() < .55) { this.msg(`${w.n}が ${m.n}を かばった！`); m = w; }
    const p = this.s.p, d = MON[m.id];
    this.fx('bump', { u: 0, x: m.x, y: m.y });
    if (!m.sleep && !m.stop && this.r() < .06) { this.msg('攻撃がはずれた。'); this.fx('num', { x: m.x, y: m.y, v: 'ミス', c: '#ccc' }); return; }
    let a = this.atk() * (k || 1), crit = this.r() < (this.has('crit') ? .22 : .06) + (this.perk('comeback') && p.hp <= p.mhp / 2 ? .25 : 0);
    if (!side && this.has('third') && (p.kn = (p.kn || 0) + 1) >= 3) { p.kn = 0; crit = true; }
    if (!side) { if (p.sure > 0) { p.sure--; crit = true; } if (p.hype) { p.hype = 0; a *= 1.5; } if (this.has('rhythm')) { p.rh = { u: m.u, n: p.rh && p.rh.u === m.u ? Math.min(3, p.rh.n + 1) : 0 }; a *= 1 + .15 * p.rh.n; } if (this.perk('first') && m.hp >= m.mhp) a *= 1.4; } // みつば草・のりのり・たいこのバチ
    if (m.sleep) a *= this.perk('sneak') ? 2.1 : 1.4; const beat = this.onBeat(); if (beat) { a *= 1.5; this.fx('snd', { n: 'beat' }); this.fx('num', { x: p.x, y: p.y, v: '♪', c: '#ffe27a' }); } if (crit) a *= 1.8; const card = side ? -1 : this.card(); if (card === 0) a *= 1 + .5 * (this.perk('sleeve') ? 1.5 : 1); if (d.dr && this.has('dragon')) a *= 2;
    let v = this.roll(a, m.df); if (p.spicy > 0 && !side) { v += Math.max(1, Math.round((4 + p.lv * .7) * this.elem('fire', m))); this.fx('fx', { x: m.x, y: m.y, e: '🔥' }); }
    this.fx('snd', { n: crit ? 'crit' : 'hit' }); if (crit) this.msg('かいしんの一撃！');
    if (this.has('drain') && this.r() < .5) p.hp = Math.min(p.mhp, p.hp + Math.ceil(v * .2));
    if (this.has('stun') && !d.boss && this.r() < .2 && v < m.hp) { m.stop = 0; m.conf = 4; this.msg(`${m.n}は目をまわした。`); }
    this.dmgMon(m, v, true, true); this.flip(m, card);
    if (d.ab === 'spiny' && !m.ally && this.r() < .5) { const n = Math.min(p.hp - 1, 1 + Math.floor(this.s.floor / 3) + Math.round(m.at * .12)); if (n > 0 && !(p.kin > 0)) { p.hp -= n; this.fx('num', { x: p.x, y: p.y, v: n, c: '#ff6b57' }); this.fx('snd', { n: 'ouch' }); this.msg(`チクッ！ ${m.n}の はりが ささった。`); } }
    if (d.ab === 'numb' && !m.ally && !this.has('warm') && this.r() < .25) { p.sleep = Math.max(p.sleep, 2); this.msg('ビリビリッ！ しびれて 動けない！'); this.fx('fx', { x: p.x, y: p.y, e: '⚡' }); this.fx('snd', { n: 'zap' }); }
    if (this.has('gust') && !d.boss && this.s.mons.includes(m) && this.r() < .3) { const k = this.lineDir(p, m); if (k >= 0 && this.shove(m, k, 2)) { this.msg(`${m.n}を あおいで 押しかえした。`); this.fx('snd', { n: 'kick' }); } }
  }
  dmgMon(m, v, mine, melee) { // mine: 主人公側の攻撃か
    const s = this.s, d = MON[m.id];
    if (!s.mons.includes(m)) return;
    if (m.fake && !m.ally) return this.poof(m);
    this.dud = 0; m.hide = 0; m.sleep = 0; if (melee) m.stop = 0; if (m.calm) m.calm = 0;
    if (m.bx > 0 && !m.ally && mine) { m.bx--; m.hunt = 12; this.dud = 1; this.fx('num', { x: m.x, y: m.y, v: 'ガード', c: '#e8c48a' }); this.fx('snd', { n: 'rustle' }); this.msg(d.ab !== 'box' ? `パチン！ シャボンが われた。${m.n}は むきずだ。` : m.bx ? `ボコッ！ ダンボールが へこんだ。${m.n}は むきずだ。` : `バリッ！ ${m.n}の ダンボールが やぶれた！`); return; }
    if (d.ab === 'janken' && !m.ally && mine && !this.hand && this.way) { // たたく=グー、投げる・道具=チョキ、じゅもん=パー
      const t = melee || this.way === 'move' ? 0 : this.way === 'cast' ? 2 : 1, w = (m.te - t + 3) % 3; if (w === 1) { v = Math.round(v * 1.7); this.tick('janken'); this.msg(`${JANKEN[t]}で ${JANKEN[m.te]}に 勝った！ 大ダメージ！`); this.fx('snd', { n: 'crit' }); } else if (w === 2) { v = Math.max(1, Math.round(v * .5)); this.msg(`${JANKEN[t]}は ${JANKEN[m.te]}に まけた…。ダメージは 半分。`); } }
    if (d.ab === 'shut' && m.open && mine && !melee && !this.hand && !m.ally) { v = Math.max(1, Math.round(v * .2)); if (v < m.hp) this.dud = 1; this.msg(`${m.n}は かさで はじいた！`); this.fx('snd', { n: 'rustle' }); }
    if (d.ab === 'curl' && !m.ally && melee) { if (m.curl > 0) { v = Math.max(1, Math.round(v * .25)); this.msg(`${m.n}は 丸まっている！`); } else if (v < m.hp) { m.curl = 2; this.msg(`${m.n}は くるりと丸まった！`); } }
    if (d.ab === 'block' && !m.ally) { const u = Math.ceil(m.mhp / 5), n = h => Math.ceil(h / u); v = Math.min(v, u); if (v < m.hp) { this.dud = 1; if (n(m.hp - v) < n(m.hp)) { m.at *= .92; this.fx('fx', { x: m.x, y: m.y, e: '💨' }); this.msg(`ガラッ！ つみきが くずれた。のこり${n(m.hp - v)}つ。`); } } }
    if (!m.ally) m.hunt = 12; else if (m.eq === 'cbell') v = Math.max(1, Math.round(v * .7));
    if (m.puff > 0) { if (m.puff > 2 && !m.ally) this.msg(`${m.n}は しぼんだ。`); m.puff = 0; }
    if (d.ab === 'row' && !m.ally && mine && s.mons.some(o => o !== m && !o.ally && o.id === m.id && !(o.sleep > 0) && far(o, m) <= 1)) { v = Math.max(1, Math.round(v * .5)); if (v < m.hp) this.dud = 1; this.msg(`ならんだ ${m.n}は かたい！`); }
    m.hp -= v; this.fx('num', { x: m.x, y: m.y, v, c: m.ally ? '#ff9a8a' : '#fff' });
    if (m.hp > 0) {
      if (d.ab === 'rewind' && !m.ally && !m.rw && m.hp < m.mhp * .45) { m.rw = 1; m.hp = Math.round(m.mhp * .8); this.msg(`${m.n}が 時間を まきもどした！ 元気に なってしまった。`); this.fx('fx', { x: m.x, y: m.y, e: '💫' }); this.fx('snd', { n: 'magic' }); }
      if (d.ab === 'split' && !m.ally && m.hp > 4 && s.mons.length < 22 && this.r() < .4) { const c = this.near(m.x, m.y); if (c) { const h = Math.ceil(m.hp / 2); m.hp = h; s.mons.push(Object.assign(this.spawn(m.id, c.x, c.y, {}), { hp: h, hunt: 12, half: 1 })); this.msg(`${m.n}が分裂した！`); } }
      if (d.ab === 'bomb' && !m.ally && m.hp < m.mhp * .35) this.explode(m);
      if (d.ab === 'slippy' && !m.ally && melee && this.r() < .55) this.slip(m);
      if (d.ab === 'count' && !m.ally && mine && m.cnt < 4 && !m.rst) { m.rst = 1; m.cnt = 4; m.zap = null; this.msg(`${m.n}は びっくりして 数えなおした。`); }
      if (d.ab === 'bound' && !m.ally && melee) this.carom(m);
      return;
    }
    if (d.ab === 'getup' && !m.ally && !m.up && v < m.mhp) { m.up = 1; m.hp = 1; m.down = 4; m.conf = m.stop = 0; this.dud = 1; this.msg(`${m.n}が ころんと たおれた。おきあがる前に、もう1回！`); this.fx('num', { x: m.x, y: m.y, v: 'ころん', c: '#ffe27a' }); this.fx('snd', { n: 'kick' }); return; }
    const gut = m.ally && s.ext > 1 ? m.lv >= 5 && m.gut !== s.floor ? 'gut' : m.eq === 'cband' && m.band !== s.floor ? 'band' : '' : ''; // ハチマキの分は、もともとの ふんばりと べつに 1回
    if (gut) { m[gut] = s.floor; m.hp = 1; this.msg(`仲間の${m.n}は ふんばった！`); return; }
    this.fx('die', { x: m.x, y: m.y, e: d.e });
    if (d.ab === 'bomb' && !m.ally && melee) { this.explode(m); return; }
    s.mons.splice(s.mons.indexOf(m), 1);
    if (m.ally) { this.msg(`仲間の${m.n}がたおれた…`); if (m.eq) this.lay(this.make(m.eq), m.x, m.y); return; }
    if (m.loot) this.lay(m.loot, m.x, m.y); this.spill(m);
    if (d.ab === 'turbo' && s.mons.some(o => o.turbo > 0)) { for (const o of s.mons) o.turbo = 0; this.msg('「はやおくり」が とまった。'); }
    if (d.ab === 'decoy' && !m.ally) for (const o of s.mons.slice()) if (o.fake && o.from === m.u) this.poof(o, 1); // ほんものを たおすと、にせものも消える
    if (!mine) return;
    if (this.perk('rally')) s.p.hype = 1; if (this.has('rich')) { const n = this.purse(3 + s.floor * 2); s.p.gold += n; this.fx('num', { x: s.p.x, y: s.p.y, v: n + '円', c: '#ffe27a' }); }
    if (this.has('soul') || this.perk('sip')) s.p.mp = Math.min(s.p.mmp, s.p.mp + (this.has('soul') ? 1 : 0) + this.perk('sip') * 2);
    if (this.perk('stock') && this.r() < .05) this.lay(this.make(this.r() < .75 ? 'rice' : 'pudd'), m.x, m.y);
    if (this.has('bloomy') && [1, 2].includes(s.map[at(m.x, m.y)])) s.map[at(m.x, m.y)] = 6;
    s.kills++; s.met[m.id] = (s.met[m.id] || 1) + 1;
    this.msg(`${m.n}をたおした。`);
    for (const f of s.feats) if (f.k === 'npc' && f.st === 1 && QUEST[f.q].t === 'kill' && f.got < f.need && ++f.got === f.need) { this.msg(`${QUEST[f.q].n}のたのみごとを はたした！ 話しにいこう。`); this.fx('snd', { n: 'chest' }); }
    this.exp(Math.round(d.ex * (m.half ? .5 : 1) * (m.big ? 1.8 : 1) * (s.twist === 'strong' ? 1.6 : 1) * (m.shine ? 2.5 : 1)));
    if (m.shine) this.glitter(m);
    if (d.ab === 'cook' && m.tm > 0 && !m.called) { this.msg('たきかけの ごはんが、おにぎりに なった！'); this.lay(this.make('rice'), m.x, m.y); }
    if (d.ab === 'pair') { const o = s.mons.find(o => o.id === m.id && !o.ally && !o.sad && far(o, m) <= 12); if (o) { o.sleep = 0; o.sad = 1;
      if (o.hp <= o.mhp * .4) { o.calm = 60; o.hunt = 0; this.msg(`のこった ${o.n}は、しょんぼりして おとなしくなった。`); this.fx('fx', { x: o.x, y: o.y, e: '💧' }); } else { o.sad = 2; o.at *= 1.35; o.hp = Math.min(o.mhp, o.hp + Math.ceil(o.mhp * .4)); o.hunt = 14; this.msg(`のこった ${o.n}が 本気に なった！`); this.fx('fx', { x: o.x, y: o.y, e: '💢' }); this.fx('snd', { n: 'warn' }); } } }
    if (d.coin) { const c = this.near(m.x, m.y, 1); if (c) s.items.push(Object.assign({ gold: 100 + s.floor * 25 }, c)); this.msg('へそくりが ジャラジャラとび出した！'); this.fx('snd', { n: 'coin' }); }
    if (d.ab === 'nest' && (m.nest || 0) < 2) { // 中から小さいのが出てくる
      const n = (m.nest || 0) + 1;
      if (this.walk(m.x, m.y) && !this.mon(m.x, m.y) && !(s.p.x === m.x && s.p.y === m.y)) { const o = this.spawn(m.id, m.x, m.y, { nest: n, half: 1, hunt: 12 }); o.hp = o.mhp = Math.max(1, Math.round(o.mhp * [1, .6, .35][n])); o.at *= [1, .85, .7][n]; s.mons.push(o); this.msg('中から 小さい人形が出てきた！'); }
      return;
    }
    if (d.boss) this.bossDown(m);
    else if (d.ab === 'mimic' || d.ab === 'trick' || this.r() < .1 + this.perk('lucky') * .08 + (this.ring('rluck') ? .07 : 0) + (this.combo('luck') ? .06 : 0) + this.mod('drop', 0)) this.lay(this.randItem(s, s.floor), m.x, m.y);
  }
  carom(m) { // はずみボール: たたいた向きに とんでいき、敵に当たると どちらにも ダメージ
    const s = this.s, k = this.lineDir(s.p, m); if (k < 0) return; const n = this.shove(m, k, 6), o = this.mon(m.x + D[k][0], m.y + D[k][1]);
    if (o && !o.ally && !o.hide && this.canStep(m.x, m.y, k)) { const v = this.roll(m.at * 1.2 + 6 + s.p.lv, o.df); this.msg(`ガツン！ ${m.n}が ${o.n}に ぶつかった！`); this.fx('snd', { n: 'kick' }); this.fx('fx', { x: o.x, y: o.y, e: '💢' }); this.dmgMon(o, v, true); if (!s.over) this.dmgMon(m, Math.ceil(v * .6), true); }
    else if (n) { this.msg(`${m.n}は ポーンと とんでいった。`); this.fx('snd', { n: 'jump' }); }
  }
  knead(m, see) { // ねんどくん: 仲間をよんで、くっついて 大きくなる
    const s = this.s; if (!m.called) {
      if (!see) return false; m.called = 1; if (s.mons.length >= 20) return false; const l = [], r = this.room(m.x, m.y);
      for (let y = m.y - 5; y <= m.y + 5; y++) for (let x = m.x - 5; x <= m.x + 5; x++) if (far({ x, y }, m) > 2 && this.walk(x, y) && r >= 0 && this.room(x, y) === r && s.map[at(x, y)] !== 4 && !this.mon(x, y) && !this.feat(x, y) && !(s.p.x === x && s.p.y === y)) l.push({ x, y });
      const c = l.length ? pick(s, l) : this.near(m.x, m.y); if (!c) return false; s.mons.push(this.spawn(m.id, c.x, c.y, { called: 1, hunt: 12, half: 1 })); this.msg(`${m.n}が 仲間をよんだ！ くっつく前に 1匹 たおそう。`); this.fx('snd', { n: 'warn' }); return true;
    }
    const o = s.mons.find(o => o !== m && !o.ally && !o.big && o.id === m.id && !(o.sleep > 0) && !(o.stop > 0) && far(o, m) <= 8); if (!o) return false;
    if (far(o, m) > 1 || !this.clear(m, o)) return this.r() < .8 && this.stepField(m, this.field(o.x, o.y), 1);
    if (o.loot) this.lay(o.loot, o.x, o.y); this.spill(o); s.mons.splice(s.mons.indexOf(o), 1); if (o.shine && !m.shine) { m.shine = 1; m.n = o.n; } if (o.key) m.key = 1; if (o.trial) m.trial = 1; m.half = m.half && o.half ? 1 : 0;
    Object.assign(m, { big: 1, hp: m.hp + o.hp, mhp: m.mhp + o.mhp, at: m.at * 1.35, df: m.df + 2, hunt: 12 }); this.msg(`ぺたん！ ${m.n}が くっついて 大きくなった！`); this.fx('fx', { x: m.x, y: m.y, e: '✨', big: 1 }); this.fx('snd', { n: 'grow' }); return true;
  }
  countdown(m, see) { // カウントロケット: 3・2・1。「1」で 床が光り、つぎの番に そこへ とんでくる
    const s = this.s, p = s.p;
    if (m.zap) {
      if (m.zt === s.turn) return true; // のろのろで 敵が2回動くときも、よける番を 1回のこす
      const l = m.zap, t = { x: l[0] % W, y: Math.floor(l[0] / W) }, hit = l.includes(at(p.x, p.y)), open = this.walk(t.x, t.y) && !this.feat(t.x, t.y) && !this.mon(t.x, t.y) && !(p.x === t.x && p.y === t.y) && s.map[l[0]] !== 4, c = open ? t : this.near(t.x, t.y);
      m.zap = null; m.cnt = 4; m.rst = 0; m.stop = 2; this.fx('shot', { x0: m.x, y0: m.y, x1: t.x, y1: t.y, e: MON[m.id].e }); if (c) { m.x = c.x; m.y = c.y; } this.fx('blast', { l }); this.fx('snd', { n: 'boom' }); this.fx('shake');
      if (hit) { this.msg(`ドーン！ ${m.n}が とんできた！`); this.hurt(this.roll(m.at * 1.6, this.def()), m.n); } else this.msg(`ドーン！ うまく よけた！ ${m.n}は 目をまわしている。`);
      if (!s.over) for (const a of s.mons.slice()) if (a.ally && l.includes(at(a.x, a.y))) this.dmgMon(a, Math.round(m.at * .7), false);
      return true;
    }
    if (!(s.floor % 5) || !see || far(m, p) > 7 || this.hidden(m) || p.sleep > 0) return false;
    m.cnt = (m.cnt > 1 ? m.cnt : 4) - 1; this.fx('num', { x: m.x, y: m.y, v: String(m.cnt), c: '#ffe27a' }); this.fx('snd', { n: m.cnt > 1 ? 'tick' : 'warn' });
    if (m.cnt === 3) this.msg(`${m.n}が 数えはじめた！ 3…`);
    else if (m.cnt < 2) { m.zap = [at(p.x, p.y)]; m.zt = s.turn; for (const k of [1, 3, 5, 7]) { const x = p.x + D[k][0], y = p.y + D[k][1]; if (this.walk(x, y)) m.zap.push(at(x, y)); } this.msg('…1！ 赤い床から、たてか よこに にげて！'); }
    return true;
  }
  cooking(m, see) { // たきたてジャー: 見つけてから 6ターンで たきあがる
    const s = this.s; if (m.called || !see) return false; m.tm = (m.tm || 0) + 1; this.fx('num', { x: m.x, y: m.y, v: m.tm < 6 ? 'あと' + (6 - m.tm) : 'ピーッ', c: '#ffe27a' });
    if (m.tm === 1) this.msg(`${m.n}が ごはんを たきはじめた！ たきあがる前に たおそう。`); if (m.tm < 6) return far(m, s.p) > 1;
    m.called = 1; const l = s.mons.filter(o => !o.ally && !o.hide && far(o, m) <= 6); for (const o of l) { o.hp = Math.min(o.mhp, o.hp + Math.ceil(o.mhp * .5)); o.at *= 1.2; this.fx('fx', { x: o.x, y: o.y, e: '💪' }); } this.msg(`ピーッ！ ごはんが たきあがった。${l.length > 1 ? '近くの敵が みんな' : m.n + 'が'} 元気に なった！`); this.fx('snd', { n: 'alarm' }); return true;
  }
  smash(m, see) { // どろだんご番長: となりで 力をためて、つぎの番に まわり8マスを ドカン
    const s = this.s, p = s.p;
    if (m.zap) {
      if (m.zt === s.turn) return true; const l = m.zap; m.zap = null; m.cd = 3; this.fx('blast', { l }); this.fx('snd', { n: 'boom' }); this.fx('shake');
      if (l.includes(at(p.x, p.y))) { this.msg(`${m.n}の ドカン！ まともに 当たった！`); this.hurt(this.roll(m.at * 1.9, this.def()), m.n); } else this.msg('ドカン！ …うまく はなれた！');
      if (!s.over) for (const a of s.mons.slice()) if (a.ally && l.includes(at(a.x, a.y))) this.dmgMon(a, Math.round(m.at * .8), false);
      return true;
    }
    if (m.cd > 0) { m.cd--; return false; }
    if (!(s.floor % 5) || !see || far(m, p) > 1 || !this.clear(m, p) || p.sleep > 0 || p.root > 0 || this.r() < .4) return false;
    const z = []; for (const [a, b] of D) if (this.walk(m.x + a, m.y + b)) z.push(at(m.x + a, m.y + b)); if (!this.dodge(z, 1)) return false;
    m.zap = z; m.zt = s.turn; this.msg(`${m.n}が ぐぐっと 力をためた！ 1歩 はなれて！`); this.fx('snd', { n: 'warn' }); return true;
  }
  beaming(m, see) { // ミラーボール: 自分から たてよこに まっすぐ光る。予告してから、つぎの番に うつ
    const s = this.s, p = s.p;
    if (m.zap) {
      if (m.zt === s.turn) return true; const l = m.zap; m.zap = null; m.cd = 3; this.fx('blast', { l }); this.fx('snd', { n: 'zap' });
      if (l.includes(at(p.x, p.y))) { this.msg(`${m.n}の ビームが 当たった！`); this.hurt(this.roll(m.at * 1.5, this.def()), m.n); } else this.msg('ビームを うまくよけた！');
      if (!s.over) for (const a of s.mons.slice()) if (a.ally && l.includes(at(a.x, a.y))) this.dmgMon(a, Math.round(m.at * .7), false);
      return true;
    }
    if (m.cd > 0) { m.cd--; return false; }
    if (!(s.floor % 5) || !see || far(m, p) > 7 || this.hidden(m) || p.sleep > 0 || this.r() < .3) return false;
    const z = []; for (const k of [0, 2, 4, 6]) for (let i = 1, x = m.x, y = m.y; i < 8; i++) { x += D[k][0]; y += D[k][1]; if (!this.walk(x, y)) break; z.push(at(x, y)); }
    if (!z.includes(at(p.x, p.y)) || !this.dodge(z, 1)) return false; m.zap = z; m.zt = s.turn; this.msg(`${m.n}が くるくる 回りだした！ たてと よこの 赤い床から それて！`); this.fx('snd', { n: 'warn' }); return true;
  }
  poof(m, quiet) { // かげえの にせものが けむりになる
    const s = this.s; if (!s.mons.includes(m)) return; s.mons.splice(s.mons.indexOf(m), 1); this.fx('fx', { x: m.x, y: m.y, e: '✨' }); if (!quiet) { this.dud = 1; this.msg(`${m.n}は けむりになった！ にせものだ。`); this.fx('snd', { n: 'rustle' }); }
  }
  glitter(m) { // たおした ごほうび: 記録と、お金と、道具1つ
    const s = this.s; this.caught(m); const v = (40 + s.floor * 8) * (this.perk('shade') ? 2 : 1); s.p.gold += v; this.msg(`きらきらの かけらが ${v}円に なった！`); this.lay(this.randItem(s, s.floor + 4), m.x, m.y);
  }
  caught(m) { // きらきらモンスターを たおした・仲間にした
    const s = this.s, id = m.id; if (!s.shine) return; const first = !s.shine[id]; s.shine[id] = 1; this.fx('snd', { n: 'shine' }); this.fx('fx', { x: m.x, y: m.y, e: '✨', big: 1 }); if (first) this.fx('banner', { t: m.n, s: 'きらきら図鑑に のった！', c: 'win' });
  }
  slip(m) { // たたかれた せっけんが、つるんと すべって にげる。通ったあとは こおりのようになる
    const s = this.s, k = this.lineDir(s.p, m); if (k < 0) return; const x = m.x, y = m.y, n = this.shove(m, k, 3); if (!n) return;
    for (let i = 0; i < n; i++) { const c = at(x + D[k][0] * i, y + D[k][1] * i); if (s.map[c] === 1) s.map[c] = 7; } this.msg(`${m.n}は つるんと すべった！`); this.fx('snd', { n: 'skate' });
  }
  explode(m) {
    const s = this.s; if (!s.mons.includes(m)) return;
    s.mons.splice(s.mons.indexOf(m), 1);
    if (m.loot) this.lay(m.loot, m.x, m.y); this.spill(m); if (m.shine && !m.ally) this.glitter(m);
    this.msg(`${m.n}が爆発した！`); this.fx('shake'); this.fx('snd', { n: 'boom' }); this.fx('fx', { x: m.x, y: m.y, e: '💥', big: 1 });
    if (far(m, s.p) <= 1) this.hurt(Math.ceil(m.at * 1.4 * 16 / (16 + this.def())), m.n);
    for (const o of s.mons.slice()) if (far(o, m) <= 1) this.dmgMon(o, Math.round(m.at * 1.5), !o.ally);
  }
  bossDown(m) {
    const s = this.s;
    s.danger = null; s.stairs = this.near(19, 11) || { x: 19, y: 11 };
    this.fx('snd', { n: 'bosswin' }); this.fx('snd', { n: 'win' }); this.fx('shake'); this.fx('banner', { t: `${m.n}を たおした！`, s: '階段があらわれた', c: 'win' }); this.msg('階段があらわれた！');
    for (const [x, y] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) this.fx('fx', { x: m.x + x, y: m.y + y, e: '✨', big: x || y ? 0 : 1 });
    for (const o of s.mons.filter(o => !o.ally)) { if (o.loot) this.lay(o.loot, o.x, o.y); this.spill(o); s.mons.splice(s.mons.indexOf(o), 1); }
    for (let i = 0; i < 3; i++) this.lay(this.randItem(s, s.floor + 3), m.x, m.y);
    if (s.floor === 15 && !s.cleared) { s.cleared = true; this.msg('我が家に平和がもどった！'); this.fx('dlg', { w: 'clear' }); }
    if (s.ext > 2) {
      s.pick = this.offer(); if (s.floor >= 20) s.gate = 1;
      if (m.id === 'b6' && !s.deep) { s.deep = 1; this.msg('家が ゆっくり 目をさました。'); this.fx('dlg', { w: 'deep' }); }
      if (m.id === 'b8' && !s.last) { s.last = 1; this.msg('アルバムが ひとりでに ひらいた。'); this.fx('dlg', { w: 'last' }); }
      if (m.id === 'b10' && !s.next) { s.next = 1; this.msg('まどの外が 明るくなった。'); this.fx('dlg', { w: 'next' }); }
      const r = s.rule && RULES[s.rule]; if (r && s.floor === r.goal && !s.goal) { s.goal = 1; s.gate = 1; this.count(r.kind); if (s.floor !== 15) this.fx('dlg', { w: 'goal' }); }
    }
  }
  offer() { // ひらめきの3つ。種と階だけで決まる(今日のダンジョンは、同じ職業なら同じ3つから始まる)
    const s = this.s, own = Object.keys(PERK).find(k => PERK[k].cls === s.cls && !this.perk(k)), l = shuffled({ rs: hash(s.seed + ':perk:' + s.floor) }, Object.keys(PERK).filter(k => !PERK[k].cls && (PERK[k].ext || 0) <= s.ext && (PERK[k].re || !this.perk(k))));
    return (own ? [own] : []).concat(l).slice(0, 3);
  }
  gainPerk(id) {
    const s = this.s, p = s.p; if (!s.pick || !s.pick.includes(id)) return false;
    s.pick = null; if (s.pik) delete s.pik; s.perks[id] = this.perk(id) + 1; this.count('perk');
    if (id === 'tough') { p.mhp += 15; p.hp = p.mhp; } else if (id === 'power') { p.str += 2; p.mstr += 2; } else if (id === 'calm') { p.mmp += 5; p.mp += 5; }
    this.msg(`ひらめいた！ 「${PERK[id].n}」`); this.fx('fx', { x: p.x, y: p.y, e: '✨', big: 1 }); this.fx('snd', { n: 'perk' }); return true;
  }
  pet(m) { // なでる。1匹につき、1つの階で1回。ターンは進まない
    const s = this.s; if (!m || !s.bond || m.pet === s.floor) return false;
    m.pet = s.floor; m.hp = Math.min(m.mhp, m.hp + Math.ceil(m.mhp * .2)); this.bondUp(m.id, 2); this.count('pet');
    this.msg(`${m.n}を なでた。うれしそうだ！`); this.fx('fx', { x: m.x, y: m.y, e: '💕' }); this.fx('snd', { n: 'pet' }); return true;
  }
  shove(o, d, n) { // o を d の向きに、じゃまがあるところまで押す。動いた歩数を返す
    let k = 0; while (k < n && this.canStep(o.x, o.y, d)) { const x = o.x + D[d][0], y = o.y + D[d][1]; if (this.mon(x, y) || (this.s.p.x === x && this.s.p.y === y)) break; o.x = x; o.y = y; k++; }
    return k;
  }
  lay(it, x, y) { const c = this.near(x, y, 1); if (c) this.s.items.push(Object.assign({}, it, c)); }
  exp(v) {
    const p = this.s.p; p.ex += Math.round(v * (this.ring('rexp') ? 1.3 : 1) * (this.combo('exp') ? 1.15 : 1));
    while (p.ex >= this.need(p.lv)) this.levelUp();
  }
  levelUp() {
    const p = this.s.p; p.ex = Math.max(p.ex, this.need(p.lv)); p.lv++; const h = this.ri(4, 7); p.mhp += h; p.hp = Math.min(p.mhp, p.hp + h);
    this.msg(`レベル${p.lv}に上がった！ 最大体力が${h}ふえた。`);
    if (this.s.rpg) {
      const c = CLS[this.s.cls], n = Math.floor(c.mp[0] + c.mp[1] * (p.lv - 1)) + (p.mpx || 0), up = Math.max(0, n - p.mmp); p.mmp += up; p.mp += up;
      if (!this.mod('nospell')) for (const [l, id] of c.sp) if (l === p.lv) { this.msg(`${SPELL[id].n}の じゅもんを おぼえた！`); this.fx('learn', { id }); }
    }
    this.fx('snd', { n: 'level' }); this.fx('num', { x: p.x, y: p.y, v: 'レベルアップ', c: '#ffe27a' });
  }
  guarded() { const s = this.s, p = s.p; return p.kin > 0 || !!p.bub || this.has('cushion') && s.cush !== s.floor; } // つぎの1回を ふせげるか
  hurt(v, by) {
    const s = this.s, p = s.p; if (s.over) return;
    const safe = by === 'くうふく' && !(p.kin > 0) ? '' : p.kin > 0 ? 'きんぴかの からだは びくともしない！' : p.bub ? 'シャボン玉が われて、まもってくれた！' : this.has('cushion') && s.cush !== s.floor ? 'ざぶとんが ふわっと うけとめた！' : ''; if (safe) { if (!(p.kin > 0)) { if (p.bub) p.bub = 0; else s.cush = s.floor; } this.msg(safe); this.fx('num', { x: p.x, y: p.y, v: 'ガード', c: '#ffe27a' }); this.fx('snd', { n: 'bless' }); return; }
    if (v > p.mhp * .2 && this.has('soft')) v = Math.ceil(v * .7); if (p.big > 0) v = Math.ceil(v * .75); if (p.brace) v = Math.ceil(v * .6);
    p.hp -= v; this.fx('num', { x: p.x, y: p.y, v, c: '#ff6b57' }); this.fx('snd', { n: 'ouch' });
    if (p.hp > 0) return;
    if (p.bless) { p.bless = 0; p.hp = Math.ceil(p.mhp * .3); this.msg('おじぞうさまが まもってくれた！'); this.fx('fx', { x: p.x, y: p.y, e: '✨', big: 1 }); this.fx('snd', { n: 'bless' }); return; }
    if (this.perk('guts') && s.gut !== s.floor && p.hp + v > p.mhp / 2) { s.gut = s.floor; p.hp = 1; this.msg('こんじょうで こらえた！'); this.fx('snd', { n: 'bless' }); return; }
    const i = p.bag.findIndex(o => o.id === 'revive');
    if (i >= 0) { p.bag.splice(i, 1); this.learn('revive'); p.hp = p.mhp; p.poison = 0; p.food = Math.max(p.food, 50); this.msg('ふっかつの草で生きかえった！'); this.fx('snd', { n: 'win' }); return; }
    p.hp = 0; this.end(by + 'にやられた', false);
  }
  end(cause, alive) {
    const s = this.s, p = s.p;
    s.over = { cause, alive, floor: s.floor, lv: p.lv, gold: p.gold, kills: s.kills, turn: s.turn, clear: s.cleared,
      score: s.floor * 1000 + p.lv * 100 + s.kills * 10 + p.gold + (s.cleared ? 10000 : 0) + (alive && s.floor >= 3 ? s.floor * 200 : 0) };
    if (s.ext > 1) Object.assign(s.over, { friends: s.friends, medals: s.medals, magic: s.magic, chest: s.tally.chest || 0, event: s.tally.event || 0, quest: s.tally.quest || 0 }); // お題で見る数
    if (s.ext > 2) { s.pick = null; Object.assign(s.over, { deep: s.deep || 0, perks: Object.keys(s.perks) }); }
    if (s.ext > 3) Object.assign(s.over, s.ext > 4 ? { next: s.next || 0 } : {}, { goal: s.goal || 0, last: s.last || 0, coin: Math.max(0, p.gold - (s.g0 || 0)) });
    this.msg(alive ? '我が家に帰ってきた！' : cause.endsWith('やられた') ? `${cause}…` : cause); this.fx('over');
  }
  relic() { // お墓に残す装備
    const p = this.s.p, l = p.bag.filter(i => i.ab).sort((a, b) => (ITEM[b.id].v + b.plus) - (ITEM[a.id].v + a.plus));
    const i = l[0]; return i ? { id: i.id, plus: Math.max(-1, Math.min(8, i.plus)), ab: i.ab.slice(0, 3) } : null;
  }
  // ---- 道具 ----
  take(it) { const p = this.s.p; p.bag.splice(p.bag.indexOf(it), 1); for (const k of ['w', 'sh', 'rn']) if (p[k] === it.u) p[k] = 0; }
  equip(it) {
    const p = this.s.p, k = { weapon: 'w', shield: 'sh', ring: 'rn' }[ITEM[it.id].t]; if (!k) return false;
    if (p[k] === it.u) { p[k] = 0; this.msg(`${this.nameOf(it)}をはずした。`); } else { p[k] = it.u; this.msg(`${this.nameOf(it)}をそうびした。`); }
    this.fx('snd', { n: 'item' }); this.s.got[it.id] = 1; return true;
  }
  drop(it) { const p = this.s.p, c = this.near(p.x, p.y, 1); if (!c) return false; this.take(it); this.s.items.push(Object.assign(it, c, { left: 1 })); this.msg(`${this.nameOf(it)}を置いた。`); return true; }
  use(it, d) {
    const s = this.s, p = s.p, id = it.id, t = ITEM[id].t;
    if (t === 'weapon' || t === 'shield' || t === 'ring') return this.equip(it);
    if (t === 'ammo' || t === 'cookie') return this.toss(it, d);
    if (t === 'charm') return this.give(s.mons.filter(m => m.ally).sort((a, b) => far(a, p) - far(b, p))[0], it);
    if (t === 'wand') return this.zap(it, d);
    const was = this.nameOf(it); if (this.perk('thrift') && !['revive', 'home'].includes(id) && this.r() < .2) this.msg(`ものもち！ ${ITEM[id].n}は なくならなかった。`); else this.take(it); this.learn(id);
    if (was !== ITEM[id].n) this.msg(`${was}は ${ITEM[id].n} だった！`);
    const seen = s.mons.filter(m => !m.ally && this.visible(m.x, m.y));
    const heal = (n, up) => { if (p.hp >= p.mhp) { p.mhp += up; p.hp = p.mhp; this.msg(`最大体力が${up}上がった。`); } else { p.hp = Math.min(p.mhp, p.hp + n); this.msg('体力が回復した。'); } this.fx('snd', { n: 'heal' }); };
    if (t === 'food') {
      p.food = id === 'rice2' ? 100 : Math.min(100, p.food + ({ rice: 60, mochi: 50, fish: 40, dango: 40, potato: 80, berry: 20, tomato: 20, pumpkin: 40, melon: 40, cake: 50, mikan: 25, osechi: 70, nabe: 60, curry: 70, pancake: 50, bento: 60 }[id] || 30)); this.msg(`${ITEM[id].n}を食べた。おいしい！`); this.fx('snd', { n: 'heal' });
      if (id === 'bento') { for (const m of this.allies()) { m.hp = m.mhp; this.fx('fx', { x: m.x, y: m.y, e: '💚' }); } this.msg(this.allies().length ? 'みんなで 分けて 食べた。仲間も 元気いっぱい！' : 'いろどりが きれいだ。つぎは だれかと 食べたいな。'); }
      if (id === 'pancake') { p.mmp += 2; p.mp = Math.min(p.mmp, p.mp + 2); p.mpx = (p.mpx || 0) + 2; this.msg('ふわふわで あまい！ 最大MPが2上がった。'); }
      if (id === 'curry') { p.spicy = 26; this.msg('ヒー！ からくて 口から 火が出そう！'); }
      if (id === 'cake') { p.hp = Math.min(p.mhp, p.hp + Math.ceil(p.mhp / 2)); p.mp = Math.min(p.mmp, p.mp + Math.ceil(p.mmp / 2)); }
      if (id === 'nabe') { p.hp = Math.min(p.mhp, p.hp + Math.ceil(p.mhp / 2)); p.guard = Math.max(p.guard || 0, 21); for (const m of this.allies()) { m.hp = Math.min(m.mhp, m.hp + Math.ceil(m.mhp / 2)); this.fx('fx', { x: m.x, y: m.y, e: '💚' }); } this.msg('からだの しんまで あったまった。守りが 上がった！'); }
      if (id === 'mikan') { p.poison = p.conf = p.slow = 0; p.mp = Math.min(p.mmp, p.mp + 5); this.msg('さっぱり！ からだが すっきりした。'); } if (id === 'osechi') { p.hp = p.mhp; p.zest = 25; this.msg('おめでたい味！ 力が わいてきた！'); }
      if (id === 'pudd') p.hp = p.mhp; if (id === 'fish') p.hp = Math.min(p.mhp, p.hp + 30);
      if (id === 'carrot') { p.fast = 14; p.slow = 0; this.msg('からだが軽い！'); } if (id === 'berry' || id === 'melon') { p.mp = p.mmp; this.msg('MPが全回復した。'); } if (id === 'tomato') { p.regen = 30; this.msg('ぽかぽか 元気が わいてくる。'); }
      if (id === 'pumpkin') { p.mhp += 6; p.hp += 6; this.msg('最大体力が6上がった。'); } if (id === 'melon') p.hp = p.mhp;
      if (id === 'dango' || id === 'melon') for (const m of this.allies()) { m.hp = m.mhp; this.fx('fx', { x: m.x, y: m.y, e: '💚' }); }
      if (s.cls === 'cook') p.hp = Math.min(p.mhp, p.hp + 10 + Math.ceil(p.mhp * (s.ext > 3 ? .15 : .2)));
      if (id === 'mochi' || s.cls === 'cook') { p.zest = s.ext > 6 ? Math.max(p.zest || 0, 20) : 20; this.msg('力が わいてきた！'); }
      if (this.perk('nibble')) p.hp = Math.min(p.mhp, p.hp + Math.ceil(p.mhp * .2));
      return true;
    }
    if (t === 'herb') p.food = Math.min(100, p.food + 3);
    if (t === 'scroll') { s.magic++; this.fx('snd', { n: 'magic' }); }
    switch (id) {
      case 'heal': heal(40, 1); p.poison = 0; break;
      case 'heal2': heal(120, 3); p.poison = 0; break;
      case 'cure': p.poison = 0; p.conf = 0; p.str = Math.max(p.str, p.mstr); this.msg('すっきりした！'); break;
      case 'str': p.str++; p.mstr = Math.max(p.mstr, p.str); this.msg('ちからが1上がった。'); break;
      case 'life': p.mhp += 8; p.hp += 8; this.msg('最大体力が8上がった。'); break;
      case 'lvup': this.levelUp(); break;
      case 'revive': heal(999, 5); break;
      case 'haste': p.fast = 20; p.slow = 0; this.msg('からだが軽い！ 2回行動できる。'); break;
      case 'flame': { const h = this.ray(p.x, p.y, d === undefined ? p.face : d, 12); this.fx('shot', { x0: p.x, y0: p.y, x1: h.x, y1: h.y, e: '🔥' }); this.burn(d === undefined ? p.face : d, h); if (h.m) this.dmgMon(h.m, Math.round((30 + p.lv * 3) * this.elem('fire', h.m)), true); break; }
      case 'warp': this.warpP(); break;
      case 'sleep': if (this.ring('rawake')) this.msg('指輪のおかげで眠らなかった。'); else { p.sleep = 5; this.msg('眠ってしまった…'); } break;
      case 'confu': if (!this.ring('rawake')) { p.conf = 8; this.msg('目がまわる…'); } break;
      case 'poison': this.poison(); break;
      case 'ident': p.bag.forEach(i => this.learn(i.id)); this.msg('持ちものの正体がわかった。'); break;
      case 'wup': case 'sup': { const e = this.item(id === 'wup' ? p.w : p.sh); if (!e) { this.msg('みがくものを装備していない…'); break; } const n = this.r() < .12 ? 3 : 1; e.plus += n; this.msg(`${this.nameOf(e)}になった！`); break; }
      case 'map': s.seen.fill(1); s.traps.forEach(o => { o.seen = 1; }); s.lit = s.floor; this.msg('この階がすべて見えた。'); break;
      case 'boom': this.fx('shake'); this.fx('snd', { n: 'boom' }); seen.forEach(m => { this.fx('fx', { x: m.x, y: m.y, e: '⚡' }); this.dmgMon(m, Math.round((this.ri(24, 32) + p.lv * 2) * this.elem('bolt', m)), true); }); if (!seen.length) this.msg('しかし 誰もいない。'); break;
      case 'lull': seen.forEach(m => { if (!MON[m.id].boss) m.sleep = 12; }); this.msg('まわりの敵が眠りについた。'); break;
      case 'panic': seen.forEach(m => { if (!MON[m.id].boss) m.conf = 12; }); this.msg('まわりの敵が混乱した。'); break;
      case 'call': this.callMons(4); break;
      case 'mpup': if (p.mp >= p.mmp) { p.mmp = (p.mmp || 0) + 2; this.msg('最大MPが2上がった。'); } else this.msg('MPが全回復した。'); p.mp = p.mmp; this.fx('snd', { n: 'spell' }); break;
      case 'bond': { const l = s.mons.filter(m => m.ally); if (!l.length) { this.gain(this.make('cookie'), ''); break; } for (const m of l) { this.grow(m); this.fx('fx', { x: m.x, y: m.y, e: '💕' }); } this.fx('snd', { n: 'friend' }); break; }
      case 'veil': p.veil = 26; this.msg('すがたが すうっと うすくなった。はなれた敵から 見えない！'); break;
      case 'tidy': { const n = s.traps.length, v = n * (15 + s.floor * 3); s.traps = []; p.gold += v; this.msg(n ? `ワナを${n}こ 片づけた！ おだちん${v}円。` : 'この階に ワナは なかった。'); if (n) this.fx('snd', { n: 'coin' }); break; }
      case 'bread': this.gain(this.make('rice2'), ''); break;
      case 'giant': p.big = 21; this.msg('むくむくっ！ からだが 大きくなった！'); this.fx('snd', { n: 'grow' }); break;
      case 'garden': { const r = s.rooms[this.room(p.x, p.y)]; this.daub(p, r ? 40 : 2, 6, r); p.regen = Math.max(p.regen || 0, 12); this.msg('ふわっと お花が さきみだれた！ いい香りだ。'); this.fx('snd', { n: 'paint' }); break; }
      case 'sunny': p.regen = 30; this.msg('ぽかぽか あたたかい。体力が どんどん もどっていく。'); this.fx('snd', { n: 'heal' }); break;
      case 'twin': { const l = p.bag.filter(i => ['herb', 'scroll', 'food'].includes(ITEM[i.id].t) && i.id !== 'twin' && i.id !== 'revive'); if (!l.length) { this.msg('ふやせるものを 持っていなかった。'); break; } this.gain(this.make(pick(s, l).id), 'そっくりな '); break; }
      case 'guide': { const t = s.stairs, c = t && this.near(t.x, t.y); if (!c) { this.msg('この階には まだ 階段がない。'); break; } p.x = c.x; p.y = c.y; this.fx('warp'); s.seen[at(t.x, t.y)] = 1; this.msg('足もとに 光の道が のびた。階段の そばに 出た！'); break; }
      case 'back': { const k = s.mark; if (!k) { this.msg('なにも おこらなかった。'); break; } const c = this.walk(k.x, k.y) && s.map[at(k.x, k.y)] !== 4 && !this.mon(k.x, k.y) && !this.feat(k.x, k.y) ? k : p.x === k.x && p.y === k.y ? p : this.near(k.x, k.y); if (c) { p.x = c.x; p.y = c.y; } p.hp = Math.max(p.hp, Math.min(p.mhp, k.hp)); p.mp = Math.max(p.mp, Math.min(p.mmp, k.mp)); p.food = Math.max(p.food, k.food); p.root = 0; this.pf = null; this.fx('warp'); this.fx('snd', { n: 'magic' }); this.msg('くるくるっ！ この階に ついたときに もどった。'); break; }
      case 'lucky': for (let i = 0; i < 3; i++) this.lay(this.randItem(s, s.floor + 1), p.x, p.y); this.msg('福袋が ひらいた！ 道具が 3つ 出てきた。'); this.fx('fx', { x: p.x, y: p.y, e: '✨', big: 1 }); this.fx('snd', { n: 'chest' }); break;
      case 'mitsuba': p.sure = 3; this.msg('ピンときた！ つぎの3回は かならず 会心の一撃だ。'); this.fx('snd', { n: 'spell' }); break;
      case 'yasumi': for (const m of s.mons) if (!m.ally && !m.hide && !MON[m.id].boss) { m.sleep = 25; m.zap = null; if (this.visible(m.x, m.y)) this.fx('fx', { x: m.x, y: m.y, e: '💤' }); } this.msg('「おやすみなさい」 この階の敵が みんな 眠りについた。'); break;
      case 'fuwa': p.fuwa = 51; p.root = 0; this.msg('ふわっ…！ 足が 床から うきあがった。ワナも ようがんも へいきだ！'); this.fx('snd', { n: 'jump' }); break;
      case 'gather': { const l = s.items.filter(i => !i.hid && !i.grave && far(i, p) > 1).sort((a, b) => far(a, p) - far(b, p)); let n = 0; for (const i of l) { const c = this.near(p.x, p.y, 1); if (!c || far(c, p) >= far(i, p)) continue; i.x = c.x; i.y = c.y; n++; } this.msg(n ? `「あつまれー！」 おちているものが ${n}こ あつまってきた！` : 'しかし なにも あつまってこなかった。'); if (n) { this.fx('fx', { x: p.x, y: p.y, e: '✨', big: 1 }); this.fx('snd', { n: 'chest' }); } break; }
      case 'kinpika': p.kin = 6; this.msg('ピカーン！ からだが きんぴかに 光りだした。いまは なにも いたくない！'); this.fx('snd', { n: 'bless' }); break;
      case 'pikan': { const l = s.perks && !s.pick ? this.offer() : []; if (l.length) { s.pick = l; s.pik = 1; this.msg('頭の中が ピカッと 光った！ 新しい ひらめきを えらぼう。'); this.fx('fx', { x: p.x, y: p.y, e: '✨', big: 1 }); this.fx('snd', { n: 'magic' }); } else this.msg('なにか ひらめきそうだったけど、なにも うかばなかった。'); break; }
      case 'yamabi': p.eko = 31; this.msg('ヤッホー！ じゅもんが こだまして、MPが 半分で となえられる。'); this.fx('snd', { n: 'spell' }); break;
      case 'sekigae': { let n = 0; for (const m of seen) { if (MON[m.id].boss || m.hide) continue; const c = this.free(s); if (!c) continue; this.fx('fx', { x: m.x, y: m.y, e: '💨' }); m.x = c.x; m.y = c.y; m.hunt = 0; m.zap = null; n++; } this.msg(n ? `「せきがえ しまーす！」 敵が ${n}匹 ひっこしていった。` : 'しかし なにも おこらなかった。'); break; }
      case 'home': this.end('生きて帰った', true); break;
    }
    return true;
  }
  cast(id, d) { // じゅもん
    const s = this.s, p = s.p, sp = SPELL[id];
    if (!sp || !this.spells().includes(id)) return false;
    const mp = this.cost(id); if (p.mp < mp) { this.msg('MPがたりない！'); return false; }
    if (p.hush > 0) { this.msg('ザーッという音で じゅもんが となえられない！'); return false; }
    const seen = s.mons.filter(m => !m.ally && !m.hide && this.visible(m.x, m.y)), allies = s.mons.filter(m => m.ally);
    if (['boom', 'storm', 'sleep', 'magma', 'dove'].includes(id) && !seen.length) { this.msg('ここで となえても 意味がない。'); return false; }
    if (['care', 'cheer'].includes(id) && !allies.length) { this.msg('いまは 仲間がいない。'); return false; }
    if (id === 'doodle' && allies.length >= 2) { this.msg('これ以上は 仲間をよべない。'); return false; }
    if (id === 'friend' && allies.length >= 3) { this.msg('これ以上は仲間をよべない。'); return false; }
    if (id === 'echo' && !seen.some(m => far(m, p) <= 2)) { this.msg('近くに 敵が いない。'); return false; }
    if (id === 'spice' && !seen.some(m => far(m, p) <= 2 && !MON[m.id].boss)) { this.msg('近くに ききそうな敵が いない。'); return false; }
    if (id === 'onigi' && p.bag.length >= this.cap()) { this.msg('持ちものがいっぱいだ。'); return false; }
    if (id === 'heal' && p.hp >= p.mhp) { this.msg('体力は満タンだ。'); return false; }
    p.mp -= mp; if (this.ring('rcure') && p.hp < p.mhp) { const v = Math.min(p.mhp - p.hp, mp * 2); p.hp += v; this.fx('num', { x: p.x, y: p.y, v: '+' + v, c: '#8df08a' }); } if (d === undefined) d = p.face; p.face = d;
    this.msg(`${sp.n}を となえた！`); this.fx('snd', { n: 'spell' });
    const heal = n => { p.hp = Math.min(p.mhp, p.hp + n); this.fx('num', { x: p.x, y: p.y, v: '+' + n, c: '#8df08a' }); this.fx('snd', { n: 'heal' }); };
    const line = (e, v, y) => { const h = this.ray(p.x, p.y, d, 12); this.fx('shot', { x0: p.x, y0: p.y, x1: h.x, y1: h.y, e }); if (id === 'fire') this.burn(d, h); if (!h.m) { this.msg('誰にも当たらなかった。'); return; } if (!this.bounce(h.m, v)) y(h.m, v); };
    const hitAll = (e, v) => { this.fx('snd', { n: 'boom' }); for (const m of seen) { this.fx('fx', { x: m.x, y: m.y, e }); this.dmgMon(m, this.roll(v, m.df * .5), true); if (s.over) return; } };
    switch (id) {
      case 'heal': heal(26 + p.lv * 3); break;
      case 'full': p.poison = 0; heal(80 + p.lv * 5); break;
      case 'fire': line('🔥', 15 + p.lv * 2, (m, v) => this.dmgMon(m, this.roll(v * this.elem('fire', m), m.df * .5), !m.ally)); break;
      case 'bolt': line('⚡', 28 + p.lv * 3, (m, v) => this.dmgMon(m, this.roll(v * this.elem('bolt', m), m.df * .5), !m.ally)); break;
      case 'bind': line('🌑', 0, m => { m.hide = 0; if (MON[m.id].boss) this.msg(`${m.n}には きかない！`); else { m.stop = 40; this.msg(`${m.n}の影をぬいとめた。`); } }); break;
      case 'boom': this.fx('shake'); hitAll('💥', 18 + p.lv * 2); break;
      case 'storm': hitAll('💢', this.atk() * .75 + p.lv); break;
      case 'sleep': for (const m of seen) if (!MON[m.id].boss) { m.sleep = 10; this.fx('fx', { x: m.x, y: m.y, e: '💤' }); } this.msg('まわりの敵が眠りについた。'); break;
      case 'warp': this.warpP(); break;
      case 'guard': p.guard = 21; this.msg('からだが かたくなった！'); break;
      case 'haste': p.fast = 14; p.slow = 0; this.msg('からだが軽い！ 2回行動できる。'); break;
      case 'care': for (const m of allies) { m.hp = Math.min(m.mhp, m.hp + 30 + p.lv * 4); this.fx('fx', { x: m.x, y: m.y, e: '💚' }); } this.msg('仲間が元気になった。'); break;
      case 'spice': for (const m of seen) if (far(m, p) <= 2 && !MON[m.id].boss) { m.conf = 9; m.sleep = 0; this.fx('fx', { x: m.x, y: m.y, e: '💫' }); } this.msg('ハックション！ 近くの敵が 混乱した。'); break;
      case 'onigi': this.gain(this.make('rice'), 'できたての '); break;
      case 'feast': heal(30 + p.lv * 4); p.zest = 25; for (const m of allies) { m.hp = Math.min(m.mhp, m.hp + 30 + p.lv * 4); this.fx('fx', { x: m.x, y: m.y, e: '💚' }); } this.msg('ごちそうを ふるまった！ 力が わいてきた。'); break;
      case 'march': p.zest = Math.max(p.zest || 0, 17); p.cheer = Math.max(p.cheer || 0, 17); for (const m of allies) this.fx('fx', { x: m.x, y: m.y, e: '💪' }); this.msg('ズンタッタ！ 力が わいてきた！'); break;
      case 'echo': this.fx('snd', { n: 'echo' }); for (const m of seen.filter(m => far(m, p) <= 2)) { this.fx('fx', { x: m.x, y: m.y, e: '💫' }); this.dmgMon(m, this.roll(this.atk() * .55 + 6 + p.lv, m.df * .5), true); if (s.over) return true; if (s.mons.includes(m) && !MON[m.id].boss) { const k = D.findIndex(v => v[0] === Math.sign(m.x - p.x) && v[1] === Math.sign(m.y - p.y)); this.shove(m, k, 2); } } break;
      case 'flower': heal(18 + Math.round(p.lv * 2.2)); this.daub(p, 1, 6); this.tick('paint'); this.fx('snd', { n: 'paint' }); this.msg('まわりに お花が さいた。'); break;
      case 'ink': this.tick('paint'); line('💧', 13 + p.lv * 2, (m, v) => { this.daub(m, 0, 3); if (!MON[m.id].boss) m.conf = Math.max(m.conf, 4); this.dmgMon(m, this.roll(v, m.df * .5), !m.ally); }); break;
      case 'thicket': this.daub(p, 2, 5); this.tick('paint'); this.fx('snd', { n: 'paint' }); this.msg('まわりに しげみが のびた。遠くの敵から 見えにくい。'); break;
      case 'magma': this.tick('paint'); this.fx('snd', { n: 'sizzle' }); for (const m of seen) { if (!MON[m.id].boss) this.daub(m, 0, 4); this.fx('fx', { x: m.x, y: m.y, e: '🔥' }); this.dmgMon(m, this.roll(12 + p.lv * 1.6, m.df * .5), true); if (s.over) return true; } break;
      case 'doodle': { const c = this.near(p.x, p.y); if (!c) { this.msg('描く場所が なかった。'); break; } this.tick('paint'); const m = this.spawn('doodle', c.x, c.y, { ally: 1, hide: 0, tmp: 41, hp: 28 + p.lv * 6, mhp: 28 + p.lv * 6, at: 7 + p.lv * 1.7, df: 2 + Math.floor(p.lv / 4) }); s.mons.push(m); this.fx('fx', { x: c.x, y: c.y, e: '✨' }); this.fx('snd', { n: 'friend' }); this.msg('らくがきんが 紙から とびだした！'); break; }
      case 'card': line('カード', 11 + p.lv * 2, (m, v) => { const c = this.card(); this.dmgMon(m, this.roll(v * (c === 0 ? 1 + .5 * (this.perk('sleeve') ? 1.5 : 1) : 1), m.df * .5), !m.ally); this.flip(m, c); }); break;
      case 'swap': line('✨', 0, m => { m.hide = 0; if (MON[m.id].boss) { this.msg(`${m.n}には きかない！`); return; } [p.x, m.x] = [m.x, p.x]; [p.y, m.y] = [m.y, p.y]; p.root = 0; this.pf = null; if (!m.ally) { m.sleep = 0; m.stop = Math.max(m.stop, 5); m.hunt = 12; } this.fx('warp'); this.msg(`パッ！ ${m.n}と 場所が 入れかわった。`); }); break;
      case 'vanish': p.veil = Math.max(p.veil || 0, 17); this.msg('ドロン！ はなれた敵から 見えなくなった。'); break;
      case 'dove': hitAll('ハト', 11 + p.lv * 1.7); if (s.over) return true; heal(Math.round(seen.length * (3 + p.lv * .4))); this.msg('ポッポー！ ハトが いっせいに とびたった。'); break;
      case 'waltz': p.regen = 16; this.msg('やさしい ワルツが ひびく。体力が どんどん もどっていく。'); for (const m of allies) this.fx('fx', { x: m.x, y: m.y, e: '💚' }); break;
      case 'cheer': p.cheer = 21; for (const m of allies) this.fx('fx', { x: m.x, y: m.y, e: '💪' }); this.msg('仲間がはりきっている！'); break;
      case 'friend': { const c = this.near(p.x, p.y), l = ['wolf', 'owl', 'frog', 'golem'].filter(k => MON[k].lo <= s.floor + 3); if (c) { const m = this.spawn(pick(s, l), c.x, c.y, { ally: 1, hide: 0 }); s.mons.push(m); this.msg(`${m.n}が かけつけた！`); } break; }
    }
    if (s.ext > 4 && !s.over) this.mimicry(id);
    return true;
  }
  daub(o, r, v, room) { // o のまわりの床を ぬる。v は地形。ようがんは、道具や設備・階段・自分の足もとには ぬらない
    const s = this.s; for (let y = Math.max(1, o.y - r); y <= Math.min(H - 2, o.y + r); y++) for (let x = Math.max(1, o.x - r); x <= Math.min(W - 2, o.x + r); x++) {
      const on = q => q.x === x && q.y === y; if (!s.map[at(x, y)] || this.feat(x, y) || (s.stairs && on(s.stairs)) || (room && !(x >= room.x && y >= room.y && x < room.x + room.w && y < room.y + room.h))) continue;
      if (v === 4 && (on(s.p) || s.items.some(on) || s.traps.some(on))) continue; s.map[at(x, y)] = v;
    }
  }
  mimicry(id) { // まねっこインコが じゅもんを まねる
    const s = this.s, p = s.p, hit = ['fire', 'bolt', 'boom', 'storm', 'echo', 'ink', 'magma', 'card', 'dove'].includes(id), cure = ['heal', 'full', 'care', 'feast', 'waltz', 'flower'].includes(id); if (!hit && !cure) return;
    for (const m of s.mons.slice()) {
      if (m.ally || m.hide || m.sleep > 0 || m.stop > 0 || m.conf > 0 || MON[m.id].ab !== 'copy' || !this.sees(m, p) || this.r() >= .6) continue;
      this.msg(`${m.n}が「${SPELL[id].n}」を まねした！`); this.fx('snd', { n: 'chick' });
      if (cure) { m.hp = Math.min(m.mhp, m.hp + Math.ceil(m.mhp * .35)); this.fx('fx', { x: m.x, y: m.y, e: '💚' }); } else { this.fx('shot', { x0: m.x, y0: m.y, x1: p.x, y1: p.y, e: '✨' }); this.hurt(this.roll(m.at * .8, this.def()), m.n); if (s.over) return; }
    }
  }
  burn(d, h) { // 炎の通り道の しげみは もえて なくなる
    let x = this.s.p.x, y = this.s.p.y; while (x !== h.x || y !== h.y) { x += D[d][0]; y += D[d][1]; const v = this.s.map[at(x, y)]; if (v > 4 && v !== 8) this.s.map[at(x, y)] = 1; }
  }
  give(m, it) { // 仲間に かざりをもたせる。it が null なら はずす
    if (!m) { this.msg('いまは 仲間がいない。'); return false; }
    const p = this.s.p, old = m.eq; if (it ? ITEM[it.id].t !== 'charm' : !old) return false;
    if (!it && p.bag.length >= this.cap()) { this.msg('持ちものがいっぱいだ。'); return false; }
    if (it) { this.take(it); this.s.got[it.id] = 1; m.eq = it.id; this.msg(`${m.n}に ${ITEM[it.id].n}を もたせた。`); this.fx('fx', { x: m.x, y: m.y, e: '💕' }); } else { m.eq = ''; this.msg(`${m.n}から ${ITEM[old].n}を はずした。`); }
    if (old) p.bag.push(this.make(old)); this.fx('snd', { n: 'charm' }); return true;
  }
  brew(f, a, b) { // まぜまぜなべ。2回まで使える。ターンは進まない
    const ok = i => i && ['herb', 'scroll', 'food'].includes(ITEM[i.id].t); if (!f || f.k !== 'pot' || f.used || a === b || !ok(a) || !ok(b)) return false;
    const s = this.s, t = ITEM[a.id].t, id = brewOf(a.id, b.id) || pick(s, Object.keys(ITEM).filter(k => ITEM[k].t === t && ITEM[k].lo <= s.floor + 3 && ITEM[k].w && (ITEM[k].ext || 0) <= s.ext && k !== a.id && k !== b.id && !['call', 'poison', 'revive', 'lvup', 'pikan'].includes(k)));
    this.take(a); this.take(b); f.n = (f.n || 0) + 1; if (f.n >= 2) f.used = 1; this.learn(id); this.count('brew'); if (f.n === 1) this.count('event');
    this.msg('グツグツ…。いいにおいが してきた！'); this.fx('snd', { n: 'brew' }); this.fx('fx', { x: f.x, y: f.y, e: '✨' }); this.gain(this.make(id), 'できあがり！ '); return true;
  }
  bounce(m, v) { // かがみの敵は まっすぐ飛ぶ魔法をはねかえす
    if (MON[m.id].ab !== 'mirror' || m.ally) return false;
    m.sleep = 0; m.hunt = 12; this.msg(`${m.n}が 魔法をはねかえした！`); this.fx('shot', { x0: m.x, y0: m.y, x1: this.s.p.x, y1: this.s.p.y, e: '✨' });
    if (v) this.hurt(Math.ceil(v * .35), 'はねかえった魔法'); return true;
  }
  quest(f) { // 旅人と話す: 0=まだ 1=引きうけた 2=おわり
    const s = this.s, p = s.p; if (!f || f.k !== 'npc' || f.st === 2) return false;
    const q = QUEST[f.q], done = () => { f.st = 2; f.used = 1; this.count('quest'); this.msg(`${q.n}「${q.b}」`); this.fx('snd', { n: 'win' }); this.gain(Object.assign({}, f.it), 'お礼に '); return true; };
    if (q.t !== 'kill') { const i = this.spare(q.t); if (!i) { this.msg(`わけられる${{ food: '食べもの', herb: '草', scroll: '巻物', wand: '杖' }[q.t]}がない。`); return false; } this.take(i); return done(); }
    if (f.st === 0) { f.st = 1; this.msg('たのみごとを 引きうけた！'); return true; }
    return f.got >= f.need ? done() : false;
  }
  // ---- イベント部屋 ----
  trials() { return this.s.mons.filter(m => m.trial && !m.ally); }
  fee(f) { return f.k === 'seer' ? 60 + this.s.floor * 10 : f.k === 'well' ? 20 + this.s.floor * 5 : f.k === 'gacha' ? 30 + this.s.floor * 7 : f.k === 'mikuji' ? 20 + this.s.floor * 4 : 0; }
  event(f, o) { // o はうらないの内容('map'=この階 / 'bag'=持ちもの)、わらしべさんに わたす道具の番号 など
    const s = this.s, p = s.p; if (!f || !EVENT[f.k] || f.used || f.k === 'pot') return false;
    const v = this.fee(f); if (p.gold < v) { this.msg('お金がたりない。'); return false; }
    if (f.k === 'seer') {
      if (o === 'bag' && p.bag.every(i => this.isKnown(i.id))) { this.msg('持ちものの正体は もう全部わかっている。'); return false; }
      if (o !== 'bag' && o !== 'map') return false;
      p.gold -= v; f.used = 1; this.fx('snd', { n: 'spell' });
      if (o === 'bag') { p.bag.forEach(i => this.learn(i.id)); this.msg('うらない師が 持ちものの正体を 教えてくれた。'); }
      else { s.seen.fill(1); s.traps.forEach(t => { t.seen = 1; }); s.lit = s.floor; this.msg('水晶玉に この階のすべてが うつった！'); }
    } else if (f.k === 'well') { // 3回まで投げられる
      p.gold -= v; f.n = (f.n || 0) + 1; if (f.n >= 3) f.used = 1; this.fx('snd', { n: 'well' }); const r = this.r();
      if (r < .3) { p.hp = p.mhp; p.mp = p.mmp || 0; p.poison = 0; this.msg('井戸が光った！ 体力とMPが全回復した。'); }
      else if (r < .55) { p.mhp += 5; p.hp += 5; this.msg('井戸が光った！ 最大体力が5上がった。'); }
      else if (r < .68) { p.str++; p.mstr = Math.max(p.mstr, p.str); this.msg('井戸が光った！ ちからが1上がった。'); }
      else if (r < .88) this.gain(this.randItem(s, s.floor + 2), '井戸から とび出した！ ');
      else this.msg('ぽちゃん…。何も おきなかった。');
    } else if (f.k === 'jizo') {
      const i = p.bag.find(i => ITEM[i.id].t === 'food'); if (!i) { this.msg('おそなえできる食べものがない。'); return false; }
      this.take(i); f.used = 1; p.bless = 1; p.poison = 0; this.msg('おじぞうさまが にっこり ほほえんだ。おまもりを さずかった！'); this.fx('snd', { n: 'bless' });
    } else if (f.k === 'quiz') { // o は えらんだ答え(0が正解)
      if (![0, 1, 2].includes(o)) return false; f.used = 1; const z = QUIZ[f.q];
      if (o === 0) { this.count('quiz'); this.msg('石像「せいかいじゃ！ みごと みごと」'); this.fx('snd', { n: 'win' }); this.gain(Object.assign({}, f.it), 'ほうびに '); } else { this.msg(`石像「ざんねん。正解は『${z.a[0]}』じゃ。おぼえて おくのじゃぞ」`); this.fx('snd', { n: 'trap' }); }
    } else if (f.k === 'gacha') { // 3回まで まわせる
      p.gold -= v; f.n = (f.n || 0) + 1; if (f.n >= 3) f.used = 1; this.tick('gacha'); this.fx('snd', { n: 'gacha' }); const r = this.r(), got = i => this.gain(i, 'カプセルの中から ');
      if (r < .5) got(this.randItem(s, s.floor + 3)); else if (r < .64) got(this.make(pick(s, ['crib', 'cbell', 'cscarf', 'cboot', 'cstar']))); else if (r < .76) got(this.make('cookie'));
      else if (r < .88) { p.gold += v * 3; this.msg(`大あたり！ ${v * 3}円 出てきた！`); this.fx('snd', { n: 'coin' }); } else { p.food = Math.min(100, p.food + 15); this.msg('あめ玉が 出てきた。おなかが 少し ふくれた。'); }
    } else if (f.k === 'baby') { // 食べものをあげると 仲間になる。いっぱいなら お礼だけ
      const i = p.bag.find(i => i.u === o && ITEM[i.id].t === 'food'); if (!i) return false;
      const c = this.near(f.x, f.y); if (!c) return false; this.take(i); this.tick('baby'); s.feats.splice(s.feats.indexOf(f), 1); this.fx('fx', { x: f.x, y: f.y, e: '💕' });
      if (this.allies().length >= (s.cls === 'tamer' ? 3 : 2)) { this.msg('おいしそうに食べて、元気に おうちへ帰っていった。'); this.gain(Object.assign({}, f.it), 'お礼に '); }
      else { const m = this.spawn(f.m, f.x, f.y, { ally: 1, hide: 0 }); s.mons.push(m); s.friends++; this.palUp(m.id, 1); this.bondUp(m.id, 6); this.msg(`まいごの子は ${m.n}だった！ すっかり なついて、仲間になった！`); }
      this.fx('snd', { n: 'friend' }); this.count('event'); return true;
    } else if (f.k === 'wara') { // ほしがる種類の道具と とりかえる
      const i = this.item(o); if (!i || ITEM[i.id].t !== f.want) return false; this.take(i); f.used = 1; this.tick('wara'); this.msg('わらしべさん「いい とりかえっこだ！ 大事にしておくれ」'); this.fx('snd', { n: 'win' }); this.gain(Object.assign({}, f.it), 'とりかえっこで ');
    } else if (f.k === 'lock') { // カギの宝箱
      if (!f.key) { this.msg('カギが かかっている。カギを持つ敵を さがそう。'); return false; } f.used = 1; this.tick('lock'); const g = 40 + s.floor * 15; p.gold += g; this.msg(`ガチャリ！ カギの宝箱が あいた！ ${g}円も 入っていた。`); this.fx('fx', { x: f.x, y: f.y, e: '✨', big: 1 }); this.fx('snd', { n: 'chest' }); this.gain(Object.assign({}, f.it), 'なんと ');
    } else if (f.k === 'kakure') { // かくれんぼ。はなれた場所に かくれて、時間内に見つけると お礼がもらえる
      let c = null; for (let t = 0; t < 40; t++) { const q = this.free(s); if (q && (!c || (far(q, p) > far(c, p) && far(c, p) < 12))) c = q; if (c && far(c, p) >= 12) break; } if (!c) return false;
      s.feats.splice(s.feats.indexOf(f), 1); s.items.push({ x: c.x, y: c.y, hid: 1 }); s.seek = { end: s.ft + 150, it: Object.assign({}, f.it) }; const h = (c.y < p.y - 3 ? '上' : c.y > p.y + 3 ? '下' : ''), w = c.x < p.x - 3 ? '左' : c.x > p.x + 3 ? '右' : '';
      this.msg(`「もういいよー！」 声は、${h || w ? (w + h) + 'のほう' : 'すぐ近く'}から 聞こえた。150ターンのうちに 見つけよう！`); this.fx('banner', { t: 'もういいよー！', s: `${h || w ? (w + h) + 'のほう' : 'すぐ近く'}から 聞こえた`, c: 'win' }); this.fx('snd', { n: 'bell' }); this.count('event'); return true;
    } else if (f.k === 'shelf') { // じゅもんの本だな。o は えらんだ じゅもん
      const l = this.shelf(f); if (!l.length) { const v = this.purse(20 + s.floor * 6); f.used = 1; s.p.gold += v; p.mp = p.mmp; this.msg(`ぜんぶ 知っている本だ。読みかえすと MPが もどり、しおりの ${v}円も 見つかった。`); this.fx('snd', { n: 'coin' }); this.count('event'); return true; }
      if (!l.includes(o)) return false; f.used = 1; p.book = (p.book || []).concat(o); p.mp = Math.min(p.mmp, p.mp + SPELL[o].mp); this.tick('shelf'); this.msg(`本を 読んだ。「${SPELL[o].n}」の じゅもんを おぼえた！`); this.fx('fx', { x: p.x, y: p.y, e: '✨', big: 1 }); this.fx('snd', { n: 'perk' });
    } else if (f.k === 'nest') { // たまごの す。もう持っていれば、わらで あたためる
      if (s.egg) { if (o !== 'warm') return false; f.used = 1; s.egg.n = Math.max(1, s.egg.n - 1); p.hp = Math.min(p.mhp, p.hp + Math.ceil(p.mhp * .3)); this.msg(`わらの上で ひとやすみ。たまごも ぽかぽかだ。あと${s.egg.n}階で かえりそう。`); this.fx('snd', { n: 'heal' }); this.count('event'); return true; }
      if (!Object.hasOwn(EGG, o || '')) return false; f.used = 1; s.egg = { k: o, n: EGGN, it: Object.assign({}, f.it) }; this.msg(`${EGG[o].n}を だいじに だきかかえた。${EGGN}つ 階を おりると かえりそうだ。`); this.fx('fx', { x: p.x, y: p.y, e: '💕' }); this.fx('snd', { n: 'pet' });
    } else if (f.k === 'ishi') { // 石を もとの場所に もどす(何度でも)
      const on = q => q.x === f.sx && q.y === f.sy; if (o !== 'back') return false; if (f.x === f.sx && f.y === f.sy) return false; if (on(p) || this.mon(f.sx, f.sy) || s.items.some(on)) { this.msg('もとの場所に なにかあって もどせない。'); return false; }
      f.x = f.sx; f.y = f.sy; f.n = 0; this.msg('石を もとの場所に もどした。'); this.fx('snd', { n: 'dig' }); return true;
    } else if (f.k === 'shiri') return this.shiritori(f, o);
    else if (f.k === 'tile') return this.tiles(f, o);
    else if (f.k === 'moji') return this.mojis(f, o);
    else if (f.k === 'shateki') return this.shoot(f, o);
    else if (f.k === 'capsule') { // タイムカプセル。もう うめてあれば、日なたで ひとやすみ
      if (s.tc) { if (o !== 'rest') return false; f.used = 1; p.hp = Math.min(p.mhp, p.hp + Math.ceil(p.mhp * .3)); p.mp = Math.min(p.mmp, p.mp + Math.ceil(p.mmp * .3)); this.msg('やわらかい土の上で ひとやすみ。体力とMPが 少し もどった。'); this.fx('snd', { n: 'heal' }); this.count('event'); return true; }
      const i = this.item(o); if (!i || !this.buryable(i)) return false; const n = this.nameOf(i); this.take(i); f.used = 1; s.tc = { n: CAPN, it: i }; this.msg(`${n}を カプセルに 入れて うめた。${CAPN}つ 階を おりると とどくらしい。`); this.fx('snd', { n: 'dig' });
    } else if (f.k === 'sugo') return this.sugoroku(f, o);
    else if (f.k === 'mikuji') { // おみくじ。1回だけ。わるい結果でも、わるいことは おきない
      p.gold -= v; f.used = 1; this.tick('mikuji'); this.fx('snd', { n: 'gacha' }); const r = this.r(), say = t => { this.msg(`おみくじは「${t[0]}」！ ${t[1]}`); this.fx('banner', { t: `「${t[0]}」`, s: t[1], c: 'win' }); };
      if (r < .16) { p.bless = 1; p.hp = p.mhp; p.mp = p.mmp; p.poison = 0; say(['大吉', '体力とMPが全回復。おまもりも さずかった。']); }
      else if (r < .42) { p.zest = Math.max(p.zest || 0, 40); p.regen = Math.max(p.regen || 0, 30); say(['中吉', '力が わいて、からだも ぽかぽか。']); }
      else if (r < .68) { say(['吉', 'うれしい おとしものが 見つかる。']); this.gain(this.randItem(s, s.floor + 3), 'おみくじ箱の下から '); }
      else if (r < .9) { const n = v * 2; p.gold += n; say(['小吉', `ちいさな もうけもの。${n}円 もらった。`]); }
      else { p.mhp += 4; p.hp += 4; say(['凶', '枝に むすんだら、気もちが すっきり。最大体力が4上がった。']); }
    } else if (f.k === 'doors') { // 3つの とびら。o は えらんだ番号
      if (![0, 1, 2].includes(o)) return false; f.used = 1; this.tick('doors'); this.fx('snd', { n: 'chest' }); const k = f.o[o];
      if (k === 0) { this.msg('とびらのむこうに たからばこ！'); this.gain(Object.assign({}, f.it), 'なんと '); }
      else if (k === 1) { p.hp = p.mhp; p.mp = p.mmp; p.poison = 0; p.food = Math.min(100, p.food + 20); this.msg('あたたかい おふとんと おやつ！ 体力とMPが 全回復した。'); this.fx('snd', { n: 'heal' }); }
      else { let n = 0; for (let i = 0; i < 2; i++) { const c = this.near(f.x, f.y); let k = this.kind(s, s.floor); for (let t = 0; t < 20 && MON[k].rare; t++) k = this.kind(s, s.floor); if (c && !MON[k].rare) { s.mons.push(this.spawn(k, c.x, c.y, { hide: 0, hunt: 8, half: 1 })); n++; } } const v = 30 + s.floor * 12; p.gold += v; this.msg(`モンスターの お昼寝部屋だった！ あわてて ${v}円 おとしていった。`); this.fx('snd', { n: 'boss' }); if (n) this.look(); }
    } else if (f.k === 'scale') { // ふしぎな てんびん
      if (o === 'str') { if (p.mhp < 30) { this.msg('体力が たりないようだ。'); return false; } p.mhp -= 12; p.hp = Math.min(p.hp, p.mhp); p.str += 2; p.mstr += 2; this.msg('最大体力が12へって、ちからが2上がった。'); }
      else if (o === 'hp') { if (p.str < 3) { this.msg('ちからが たりないようだ。'); return false; } p.str--; p.mstr = Math.max(1, p.mstr - 1); p.mhp += 18; p.hp += 18; this.msg('ちからが1へって、最大体力が18上がった。'); }
      else if (o === 'mp') { if (p.mhp < 25) { this.msg('体力が たりないようだ。'); return false; } p.mhp -= 7; p.hp = Math.min(p.hp, p.mhp); p.mmp += 6; p.mp += 6; p.mpx = (p.mpx || 0) + 6; this.msg('最大体力が7へって、最大MPが6上がった。'); }
      else return false; f.used = 1; this.fx('snd', { n: 'bless' }); this.fx('fx', { x: f.x, y: f.y, e: '✨' });
    } else { // ためしの鐘
      if (f.st) return false; let n = 0;
      for (let i = 2 + Math.min(2, Math.floor(s.floor / 6)); i > 0; i--) {
        const c = this.near(f.x, f.y); let k = this.kind(s, s.floor); for (let t = 0; t < 20 && MON[k].rare; t++) k = this.kind(s, s.floor);
        if (c && !MON[k].rare) { s.mons.push(this.spawn(k, c.x, c.y, { hide: 0, hunt: 12, trial: 1 })); n++; }
      }
      this.fx('snd', { n: 'bell' }); if (!n) return false; f.st = 1; this.fx('shake'); this.fx('banner', { t: '試練のはじまり！', s: `${n}匹 ぜんぶ たおそう` }); this.msg('ゴーン…！ 試練の敵が あらわれた！'); this.look();
    }
    if ((f.k !== 'well' && f.k !== 'gacha') || f.n === 1) this.count('event');
    return true;
  }
  buryable(i) { const p = this.s.p; return ![p.w, p.sh, p.rn].includes(i.u) && !(i.seal > 0) && !['revive', 'home'].includes(i.id); } // カプセルに 入れられるもの
  aimAt(k) { return SHOT[k].p + (this.s.cls === 'ninja' ? .1 : 0); } // しゃてきの 当たりやすさ
  shoot(f, o) { // えんにちの しゃてき。o='a'(大きい) / 'b'(ふつう) / 'c'(小さい)。3つ うつまで続く
    const s = this.s, p = s.p; if (!Object.hasOwn(SHOT, o || '')) return false; if (!f.n) this.count('event'); f.n++; this.fx('snd', { n: 'shoot' }); const hit = this.r() < this.aimAt(o), say = t => { f.say = t; this.msg(t); };
    if (!hit) say(`${SHOT[o].n}は…はずれ！ コルクは ころころ ころがっていった。`);
    else { f.hit = (f.hit || 0) + 1; this.fx('snd', { n: 'chest' });
      if (o === 'a') { const v = this.purse(12 + s.floor * 5); p.gold += v; say(`大きい まとに 当たり！ ${v}円 もらった。`); }
      else if (o === 'b') { say('ふつうの まとに 当たり！'); this.gain(this.make(pick(s, ['heal', 'rice', 'cookie', 'mpup', 'haste'])), 'けいひんの '); }
      else { this.tick('shoot'); say('小さい まとに 当たり！ おみごと！'); this.fx('banner', { t: '大当たり！', s: 'いちばん小さい まとに 当てた', c: 'win' }); if (f.it) { const i = f.it; f.it = null; this.gain(i, 'とっておきの '); } else { const v = this.purse(60 + s.floor * 12); p.gold += v; this.msg(`とっておきは もう ないので、${v}円 もらった。`); } } }
    if (f.n >= SHOTN) { f.used = 1; if (!f.hit) { const v = this.purse(15 + s.floor * 4); p.gold += v; this.msg(`「また おいで！」 ざんねん賞の ${v}円を もらった。`); this.fx('snd', { n: 'coin' }); } } else this.fx('dlg', { w: 'event', f: s.feats.indexOf(f) });
    return true;
  }
  sugoroku(f, o) { // ひみつの すごろく。o='a'(1〜3) / 'b'(2〜6) の サイコロを ふる。上がるか、ふりきるまで続く
    const s = this.s, p = s.p; if (!Object.hasOwn(SUGOD, o || '')) return false; const v = this.ri(...SUGOD[o]), end = f.b.length + 1; if (!f.on) { f.on = 1; this.count('event'); }
    f.n++; f.pos += v; this.fx('snd', { n: 'dice' }); const say = t => { f.say = `「${v}」が 出た！ ${t}`; this.msg(f.say); };
    if (f.pos >= end) { f.pos = end; f.used = 1; this.tick('sugo'); say('みごとに 上がり！'); this.fx('banner', { t: '上がり！', s: 'ひみつの すごろくを 上がった', c: 'win' }); this.fx('snd', { n: 'win' }); this.gain(Object.assign({}, f.it), 'ごほうびに '); return true; }
    const q = f.b[f.pos - 1];
    if (q === 'g') { const n = this.purse(10 + s.floor * 6); p.gold += n; say(`お金のマス。${n}円 もらった。`); } else if (q === 'h') { p.hp = Math.min(p.mhp, p.hp + Math.ceil(p.mhp * .35)); say('おやすみのマス。体力が もどった。'); }
    else if (q === 'm') { p.mp = Math.min(p.mmp, p.mp + 8); say('まほうのマス。MPが もどった。'); } else if (q === 'i') { say('道具のマス。'); this.gain(this.randItem(s, s.floor + 1), 'マスの上の '); f.b[f.pos - 1] = '.'; }
    else if (q === 's') { f.n--; f.b[f.pos - 1] = '.'; say('もう1回 ふれる！'); } else if (q === 'b') { f.pos = Math.max(0, f.pos - 2); say('おっとっと。2マス もどる。'); } else say('なにもないマス。');
    if (f.n >= SUGON) { const n = this.purse(20 + s.floor * 5); f.used = 1; p.gold += n; this.msg(`サイコロは ここまで。ざんねん賞の ${n}円を もらった。`); this.fx('snd', { n: 'coin' }); } else this.fx('dlg', { w: 'event', f: s.feats.indexOf(f) });
    return true;
  }
  trial() { // 試練の敵がいなくなったら、ほうびを出す
    const f = this.s.feats.find(f => f.k === 'bell' && f.st === 1); if (!f || this.trials().length) return;
    f.st = 2; f.used = 1; this.msg('試練を のりこえた！'); this.fx('banner', { t: '試練を のりこえた！', s: 'ほうびを 手に入れた', c: 'win' }); this.fx('snd', { n: 'win' }); this.gain(Object.assign({}, f.it), 'ほうびに ');
  }
  ray(x, y, d, n) { // まっすぐ飛ばして最初に当たるもの
    for (let i = 0; i < n; i++) {
      const nx = x + D[d][0], ny = y + D[d][1];
      if (!this.walk(nx, ny) || this.feat(nx, ny)) break;
      x = nx; y = ny;
      if (x === this.s.p.x && y === this.s.p.y) return { x, y, p: 1 };
      const m = this.mon(x, y); if (m) return { x, y, m };
    }
    return { x, y };
  }
  spin(o, d, v) { // コマ: 敵を つきぬけて すすむ。当たると、半分くらいの かくりつで こわれる
    const s = this.s, p = s.p, l = []; let x = p.x, y = p.y; for (let i = 0; i < 10; i++) { const nx = x + D[d][0], ny = y + D[d][1]; if (!this.walk(nx, ny) || this.feat(nx, ny)) break; x = nx; y = ny; const m = this.mon(x, y); if (m && !m.ally) { l.push(m); if (MON[m.id].ab === 'magnet') break; } }
    this.fx('shot', { x0: p.x, y0: p.y, x1: x, y1: y, e: ITEM.koma.e }); this.fx('snd', { n: 'shoot' }); let hit = 0;
    for (const m of l) { if (!s.mons.includes(m)) continue; if (MON[m.id].ab === 'magnet') { m.sleep = 0; m.hunt = 12; this.msg(`${m.n}に すいよせられて、コマは 効かなかった！`); break; } if (this.r() < .1) { this.msg('はずれた。'); continue; } hit++; this.fx('snd', { n: 'hit' }); this.dmgMon(m, this.roll(v, m.df), true); if (s.over) return true; }
    if (!hit || this.r() < .5) this.lay(o, x, y); return true;
  }
  toss(it, d) {
    const s = this.s, p = s.p, t = ITEM[it.id].t; if (d === undefined) d = p.face; p.face = d;
    let o = it;
    if (t === 'ammo' && it.id !== 'boomer' && this.perk('quiver') && this.r() < .4) o = this.make(it.id, 0, 1);
    else if (t === 'ammo' && it.n > 1) { it.n--; o = this.make(it.id, 0, 1); } else this.take(it);
    if (it.id === 'koma') return this.spin(o, d, ITEM.koma.v + p.str + p.lv * (s.cls === 'ninja' ? 1.45 : 1.1));
    const h = this.ray(p.x, p.y, d, 10), m = h.m;
    this.fx('shot', { x0: p.x, y0: p.y, x1: h.x, y1: h.y, e: ITEM[it.id].e }); this.fx('snd', { n: 'shoot' });
    const back = it.id === 'boomer' && this.r() < .88, home = () => { if (!back) return false; const b = p.bag.find(i => i.id === 'boomer'); if (b) b.n++; else p.bag.push(o); this.tick('catch'); this.fx('shot', { x0: h.x, y0: h.y, x1: p.x, y1: p.y, e: ITEM.boomer.e }); return true; }; // ブーメランは もどってくる
    if (!m && home()) return true;
    if (!m) { if (t !== 'ammo') o.left = 1; this.lay(o, h.x, h.y); return true; }
    const boss = MON[m.id].boss;
    if (m.ally && t === 'charm') { this.give(m, this.s.p.bag[this.s.p.bag.push(o) - 1]); return true; }
    if (m.ally && t !== 'herb') { this.lay(o, h.x, h.y); return true; }
    if (m.fake && t !== 'ammo') { this.poof(m); this.lay(o, h.x, h.y); return true; } // にせものには 効かないが、正体は わかる
    if (t === 'cookie') {
      const n = s.mons.filter(a => a.ally).length, cap = s.cls === 'tamer' ? 3 : 2;
      m.hide = 0; // クッキーが当たったら、ミミックは正体を現す
      if (boss || MON[m.id].ab === 'flee') this.msg(`${m.n}は クッキーを食べただけだった。`);
      else if (n >= cap) { this.msg('これ以上は仲間にできない。'); this.lay(o, h.x, h.y); }
      else if (this.r() < .35 + .6 * (1 - m.hp / m.mhp) + (s.cls === 'tamer' ? .2 : 0) + (this.perk('smile') ? .25 : 0)) {
        if (m.loot) { this.lay(m.loot, m.x, m.y); m.loot = null; } this.spill(m); if (m.shine) this.caught(m); m.calm = 0;
        Object.assign(m, { ally: 1, ...(m.bait ? { bait: 0 } : {}), hp: m.mhp, sleep: 0, conf: 0, stop: 0, hide: 0 }); if (m.down) m.down = 0; if (MON[m.id].ab === 'decoy') for (const o of s.mons.slice()) if (o.fake && o.from === m.u) this.poof(o, 1); s.friends++; this.palUp(m.id, m.lv); this.bondUp(m.id, 3); this.learn('cookie');
        if (s.mode === 'easy') m.at /= .55; // 敵のときの弱めを戻す(どく草で弱めた分は残る)
        this.msg(`${m.n}が仲間になった！`); this.fx('fx', { x: m.x, y: m.y, e: '💕' }); this.fx('snd', { n: 'friend' });
      } else { m.sleep = 0; m.hunt = 12; this.msg(`${m.n}は クッキーを食べた。でも仲間にならない。`); }
      return true;
    }
    if (t === 'herb') {
      const id = it.id; this.learn(id); m.hide = 0; m.sleep = 0; m.hunt = 12;
      if (id === 'heal' || id === 'heal2') { m.hp = Math.min(m.mhp, m.hp + 100); this.msg(`${m.n}が回復した。`); }
      else if (boss && ['warp', 'sleep', 'confu'].includes(id)) this.msg(`${m.n}には きかない！`);
      else if (id === 'warp') { const c = this.free(s); if (c) { m.x = c.x; m.y = c.y; } m.hunt = 0; this.msg(`${m.n}はどこかへ飛んだ。`); }
      else if (id === 'sleep') { m.sleep = 14; this.msg(`${m.n}は眠った。`); }
      else if (id === 'confu') { m.conf = 14; this.msg(`${m.n}は混乱した。`); }
      else if (id === 'poison') { m.at *= .6; m.df *= .5; this.msg(`${m.n}が弱った。`); }
      else if (id === 'flame') this.dmgMon(m, Math.round((30 + p.lv * 3) * this.elem('fire', m)), !m.ally);
      else this.dmgMon(m, 2, !m.ally);
      return true;
    }
    if (MON[m.id].ab === 'magnet' && !m.ally && (t === 'ammo' || t === 'weapon')) { m.sleep = 0; m.hunt = 12; m.hide = 0; this.msg(`${m.n}に すいよせられて、${ITEM[it.id].n}は 効かなかった！`); this.lay(o, h.x, h.y); return true; }
    if (this.r() < .1) { this.msg('はずれた。'); if (!home()) this.lay(o, h.x, h.y); return true; }
    this.fx('snd', { n: 'hit' });
    const pow = it.id === 'bubble' ? ITEM.bubble.v + (p.str + p.lv) * .5 : t === 'ammo' ? ITEM[it.id].v + p.str + p.lv * (s.cls === 'ninja' ? 1.45 : 1.1) : t === 'weapon' ? this.atk() * .6 + ITEM[it.id].v + it.plus : 3;
    this.dmgMon(m, this.roll(pow * (it.id === 'beans' && m.id === 'oni' ? 2 : 1), m.df), true);
    if (it.id === 'bubble' && s.mons.includes(m) && !boss) { m.stop = Math.max(m.stop, 5); m.zap = null; this.msg(`${m.n}は しゃぼん玉に つつまれて 動けない！`); }
    if (it.id === 'fukiya' && s.mons.includes(m) && !boss && !(m.bx > 0) && !this.dud && this.r() < .35) { m.sleep = 8; m.zap = null; this.msg(`${m.n}は うとうと 眠ってしまった。`); }
    if (it.id === 'otedama' && !s.over) { const q = s.mons.filter(q => q !== m && !q.ally && !q.hide && far(q, h) <= 3 && this.sees(h, q)).sort((a, b) => far(a, h) - far(b, h) || a.u - b.u)[0]; if (q) { this.fx('shot', { x0: h.x, y0: h.y, x1: q.x, y1: q.y, e: 'おてだま' }); this.msg(`おてだまが はねて、${q.n}にも 当たった！`); this.dmgMon(q, this.roll(pow * .7, q.df), true); } }
    if (it.id === 'hanabi') { this.fx('fx', { x: h.x, y: h.y, e: '💥', big: 1 }); this.fx('snd', { n: 'boom' }); for (const q of s.mons.slice()) if (!s.over && q !== m && !q.ally && !q.hide && far(q, h) <= 1) this.dmgMon(q, this.roll(pow * .6, q.df), true); }
    if (it.id === 'boomer' && !s.over && !home()) this.lay(o, h.x, h.y);
    return true;
  }
  zap(it, d) {
    const s = this.s, p = s.p, id = it.id; if (d === undefined) d = p.face; p.face = d;
    if (it.n <= 0) { this.msg('杖の力がのこっていない。'); return false; }
    it.n--; s.magic++; const h = this.ray(p.x, p.y, d, 12), m = h.m;
    this.fx('shot', { x0: p.x, y0: p.y, x1: h.x, y1: h.y, e: '✨' }); this.fx('snd', { n: 'magic' });
    if (!m) { this.msg('誰にも当たらなかった。'); return true; }
    if (!this.isKnown(id)) this.msg(`${ITEM[id].n}だった！`); this.learn(id);
    if (this.bounce(m, id === 'bolt' ? 16 + p.lv * 2 : id === 'drain' ? 12 + p.lv : 0)) return true;
    const boss = MON[m.id].boss; m.hide = 0; if (!m.ally) m.hunt = 12;
    if (id === 'bolt') { this.dmgMon(m, Math.round((this.ri(16, 22) + p.lv * 2) * this.elem('bolt', m)), !m.ally); return true; }
    if (id === 'drain') { const v = Math.min(m.hp, Math.round(this.ri(12, 16) + p.lv * 1.5)), n = Math.min(p.mhp - p.hp, Math.ceil(v / 2)); this.dmgMon(m, v, !m.ally); if (n > 0) { p.hp += n; this.fx('num', { x: p.x, y: p.y, v: '+' + n, c: '#8df08a' }); } this.msg('体力を すいとった！'); return true; }
    if (id === 'snow') { this.dmgMon(m, Math.round(this.ri(12, 16) + p.lv * 1.5), !m.ally); if (s.mons.includes(m) && !boss) { m.sp = Math.max(.5, m.sp / 2); this.msg(`${m.n}の動きが おそくなった。`); } return true; }
    if (id === 'swap') { [p.x, m.x] = [m.x, p.x]; [p.y, m.y] = [m.y, p.y]; m.sleep = 0; this.msg(`${m.n}と入れかわった。`); return true; }
    if (boss) { this.msg(`${m.n}には きかない！`); return true; }
    if (m.fake) { this.poof(m); return true; }
    if (id === 'bait') { if (m.ally) { this.msg(`${m.n}には やめておいた。`); return true; } m.bait = 20; m.sleep = 0; this.msg(`${m.n}が おいしそうな においに つつまれた。ほかの敵に ねらわれるぞ！`); this.fx('fx', { x: m.x, y: m.y, e: '💫' }); return true; }
    if (id === 'seesaw') { if (m.ally) { this.msg(`${m.n}には やめておいた。`); return true; } const k = (p.hp / p.mhp + m.hp / m.mhp) / 2, a = p.hp, b = m.hp; p.hp = Math.max(1, Math.round(p.mhp * k)); m.hp = Math.max(1, Math.round(m.mhp * k)); m.sleep = 0; for (const [o, n] of [[p, p.hp - a], [m, m.hp - b]]) if (n) this.fx('num', { x: o.x, y: o.y, v: n > 0 ? '+' + n : -n, c: n > 0 ? '#8df08a' : '#cdb6f5' }); this.msg(`ギッコン バッタン！ ${m.n}と 体力の割合が 同じになった。`); return true; }
    if (id === 'chijimu') { if (m.ally) { this.msg(`${m.n}には やめておいた。`); return true; } if (m.mini) { this.msg(`${m.n}は もう これ以上 小さくならない。`); return true; } m.mini = 1; m.sleep = 0; m.at *= .5; m.df = Math.floor(m.df / 2); this.fx('fx', { x: m.x, y: m.y, e: '✨' }); this.msg(`${m.n}は しゅるしゅると 小さくなった！`); return true; }
    if (id === 'half') { if (m.ally) { this.msg(`${m.n}には やめておいた。`); return true; } const v = Math.floor(m.hp / 2); m.sleep = 0; m.hp -= v; this.fx('num', { x: m.x, y: m.y, v, c: '#cdb6f5' }); this.msg(`${m.n}の体力が 半分になった！`); return true; }
    if (id === 'otoshi') {
      if (m.ally) { this.msg(`${m.n}は なにも 持っていない。`); return true; } m.sleep = 0; if (m.robbed || m.half) { this.msg(`${m.n}は もう なにも 持っていない。`); return true; }
      m.robbed = 1; this.lay(this.randItem(s, s.floor), m.x, m.y); this.msg(`${m.n}が 道具を 落とした！`); this.fx('snd', { n: 'item' }); return true;
    }
    if (id === 'blow') {
      let n = 0; while (n < 10) { const x = m.x + D[d][0], y = m.y + D[d][1]; if (!this.walk(x, y) || this.feat(x, y) || this.mon(x, y)) break; m.x = x; m.y = y; n++; }
      this.msg(`${m.n}を吹きとばした。`); this.dmgMon(m, 5, !m.ally);
    } else if (id === 'peace' && m.ally) this.msg(`${m.n}は もう なかよしだ。`);
    else if (id === 'peace') { m.zap = null; m.calm = 40; m.hunt = 0; m.sleep = 0; m.conf = 0; this.msg(`${m.n}は おだやかな気持ちになった。`); this.fx('fx', { x: m.x, y: m.y, e: '💕' }); }
    else if (id === 'stop') { m.stop = 50; this.msg(`${m.n}の動きが止まった。`); }
    else if (id === 'pull') { if (far(m, p) > 1) { m.x = p.x + D[d][0]; m.y = p.y + D[d][1]; } m.sleep = 0; this.msg(`${m.n}を 目の前に引きよせた。`); }
    else if (id === 'slow') { m.sp = Math.max(.5, m.sp / 2); this.msg(`${m.n}の動きがおそくなった。`); }
    else if (id === 'morph') { this.spill(m); const o = m.n, k = this.kind(s, s.floor); s.mons[s.mons.indexOf(m)] = this.spawn(k, m.x, m.y, { hide: 0, ally: m.ally, hunt: 12, loot: m.loot, eq: m.eq, ...(m.tmp ? { tmp: m.tmp } : {}) }); if (m.ally && !m.tmp) this.palUp(k, 1); this.msg(`${o}は${MON[k].n}に変わった。`); }
    return true;
  }
  price(it, sell) { const d = ITEM[it.id]; let v = d.p; if (d.t === 'ammo') v *= it.n; if (it.ab) v += it.plus * 100; return Math.max(5, Math.round(v * (sell ? .4 : this.ring('rshop') ? .7 : 1))); }
  buy(f, i) {
    const p = this.s.p, sh = this.s.feats[f], it = sh && sh.stock[i]; if (!it) return false;
    const v = this.price(it);
    if (p.gold < v) { this.msg('お金がたりない。'); return false; }
    const have = ITEM[it.id].t === 'ammo' && p.bag.find(o => o.id === it.id);
    if (have && have.n + it.n > 99) { this.msg('これ以上もてない。'); return false; }
    if (p.bag.length >= this.cap() && !have) { this.msg('持ちものがいっぱいだ。'); return false; }
    p.gold -= v; sh.stock.splice(i, 1); this.learn(it.id); this.gain(it, 'お買い上げ！ '); return true;
  }
  sell(u) { const it = this.item(u); if (!it) return false; const v = this.price(it, 1); this.take(it); this.s.p.gold += v; this.msg(`${this.nameOf(it)}を${v}円で売った。`); this.fx('snd', { n: 'coin' }); return true; }
  forge(f, a, b) { // b を溶かして a を強くする
    const F = this.s.feats[f]; if (!F || F.used || !a || !b || a === b || !a.ab || ITEM[a.id].t !== ITEM[b.id].t) return false;
    this.take(b); a.plus += Math.max(0, b.plus) + 1; for (const x of b.ab) if (a.ab.length < 4 && !a.ab.includes(x)) a.ab.push(x);
    F.used = 1; this.msg(`${this.nameOf(a)}に生まれかわった！`); this.fx('snd', { n: 'win' }); return true;
  }
  // ---- 敵と時間 ----
  endTurn() {
    const s = this.s, p = s.p; let guard = 0; this.way = '';
    do {
      s.turn++; s.ft++;
      if (p.sleep > 0) p.sleep--;
      const skip = p.fast > 0 && p.fast-- % 2 === 0;
      if (!skip) { this.monsters(); if (p.slow > 0 && !s.over) { p.slow--; this.monsters(); } }
      if (s.over) return; if (p.brace) p.brace = 0;
      if (p.conf > 0) p.conf--;
      if (p.guard > 0 && !--p.guard) this.msg('からだの かたさが元にもどった。');
      if (p.cheer > 0) p.cheer--;
      if (s.cls === 'bard') p.beat = ((p.beat || 0) + 1) % this.bar();
      if (p.regen > 0) { p.regen--; p.hp = Math.min(p.mhp, p.hp + 1 + Math.floor(p.mhp / 50)); for (const m of this.allies()) m.hp = Math.min(m.mhp, m.hp + 1 + Math.floor(m.mhp / 50)); if (!p.regen) this.msg('ぽかぽかが おさまった。'); }
      if (p.veil > 0 && !--p.veil) this.msg('すがたが 元にもどった。');
      if (p.big > 0 && !--p.big) this.msg('からだが 元の大きさに もどった。');
      if (p.fuwa > 0 && !--p.fuwa) this.msg('ふわっと 床に おりた。');
      if (p.kin > 0 && !--p.kin) this.msg('きんぴかの 光が きえた。');
      if (p.eko > 0 && !--p.eko) this.msg('こだまが 聞こえなくなった。');
      if (p.spicy > 0 && !--p.spicy) this.msg('口の からさが おさまった。');
      if (p.hush > 0 && !--p.hush) this.msg('ザーッという音が やんだ。');
      if (p.root > 0) p.root = s.mons.some(m => MON[m.id].ab === 'root' && !m.ally && !(m.sleep > 0) && far(m, p) <= 1) ? p.root - 1 : 0;
      if (p.zest > 0 && !--p.zest) this.msg('わいていた力が おさまった。');
      if (p.mp < p.mmp && ++p.mg >= Math.max(3, (s.cls === 'mage' ? 9 : 14) * (this.ring('rmp') ? .5 : 1) - this.perk('calm') * 2) / (this.combo('mp') ? 1.4 : 1) / this.mod('mp', 1)) { p.mg = 0; p.mp++; }
      if (p.poison > 0) { p.poison--; if (p.hp > 1) this.hurtQuiet(Math.min(p.hp - 1, 1 + Math.floor(p.mhp / 60))); if (!p.poison) this.msg('毒が消えた。'); }
      if (this.ground(p) === 4 && !this.has('fireproof') && !(p.fuwa > 0) && !(p.kin > 0)) { const v = Math.min(p.hp - 1, 2 + Math.floor(s.floor / 4)); if (v > 0) this.hurtQuiet(v); this.msg('あちち！ ようがんを ふんでいる！'); }
      p.fc += (this.has('diet') ? .5 : 1) * (this.perk('belly') ? .7 : 1) * (this.combo('food') ? .8 : 1) * this.mod('food', 1);
      if (p.fc >= (s.mode === 'easy' ? 16 : 11)) { p.fc = 0; if (p.food > 0) { p.food--; if (p.food === 20) this.msg('おなかがすいてきた。'); if (!p.food) this.msg('おなかがペコペコだ！ 何か食べないと！'); } }
      if (!p.food) this.hurt(1, 'くうふく');
      else if (!p.poison) { p.rg += p.mhp / 130 * (this.ring('rheal') ? 2 : 1) * (this.combo('heal') ? 1.6 : 1) * (s.ext > 3 && s.cls === 'hero' ? 1.25 : 1); const n = Math.floor(p.rg); if (n) { p.rg -= n; p.hp = Math.min(p.mhp, p.hp + n); } }
      if (s.over) return;
      if (s.ext) this.trial();
      if (s.seek) this.seekTick();
      if (s.ext > 6) { this.keys(); for (const i of p.bag) if (i.seal > 0 && !--i.seal) { delete i.seal; this.msg(`${this.nameOf(i)}の はんこが きえた。`); } }
      if (s.floor % 5 && s.ft % 45 === 0 && !s.mini && s.mons.filter(m => !m.ally).length < 13) { const c = this.free(s); if (c && !this.visible(c.x, c.y)) { const m = this.spawn(this.kind(s, s.floor), c.x, c.y, { hide: 0 }); s.mons.push(m); if (s.ext > 5 && this.canShine(m) && this.r() < .022 * this.mod('shiny', 1) * (this.perk('shade') ? 2 : 1)) this.polish(m); } }
      this.look();
    } while (p.sleep > 0 && guard++ < 20);
  }
  hurtQuiet(v) { if (this.s.p.kin > 0) return; this.s.p.hp -= v; this.fx('num', { x: this.s.p.x, y: this.s.p.y, v, c: '#c58bff' }); }
  field(tx, ty, avoid) { // 目的地までの歩数
    const f = new Int16Array(W * H).fill(-1), q = [at(tx, ty)]; f[q[0]] = 0;
    if (avoid) for (const t of avoid) f[at(t.x, t.y)] = -2;
    for (let i = 0; i < q.length; i++) { const c = q[i], x = c % W, y = (c - x) / W; for (let d = 0; d < 8; d++) { const n = at(x + D[d][0], y + D[d][1]); if (f[n] === -1 && this.canStep(x, y, d)) { f[n] = f[c] + 1; q.push(n); } } }
    return f;
  }
  monsters() {
    const s = this.s, p = s.p; this.pf = null;
    for (const m of s.mons.slice()) {
      if (this.ground(m) === 4 && !['fire', 'wall'].includes(MON[m.id].ab) && s.mons.includes(m)) { this.dmgMon(m, 5 + s.floor, !m.ally); if (!s.mons.includes(m)) continue; }
      m.en = Math.min(2, m.en + m.sp * (m.turbo > 0 && !m.ally ? 2 : 1)); if (m.turbo > 0) m.turbo--;
      while (m.en >= 1 && !s.over && s.mons.includes(m)) { m.en--; this.turnOf(m); }
      if (s.over) return;
    }
    if (s.ext > 4 && s.floor % 5 && !(s.mini && s.floor === 3)) { // かみなりの落ちる床。撃つ敵が いなくなったら消える
      const z = []; for (const m of s.mons) if (m.zap) { if (m.ally || m.sleep > 0 || m.stop > 0) m.zap = null; else z.push(...m.zap); } s.danger = z.length ? z : null;
    }
  }
  spark(m, see) { // 予告してから、つぎの自分の番に かみなりを落とす
    const s = this.s, p = s.p;
    if (m.zap) {
      const l = m.zap; m.zap = null; m.cd = 3; this.fx('blast', { l }); this.fx('snd', { n: 'zap' });
      if (l.includes(at(p.x, p.y))) { this.msg(`${m.n}の かみなりが 落ちた！`); this.hurt(this.roll(m.at * 1.4 * (this.ground(p) === 3 ? 1.3 : 1), this.def()), m.n); } else this.msg('かみなりを うまくよけた！');
      if (!s.over) for (const a of s.mons.slice()) if (a.ally && l.includes(at(a.x, a.y))) this.dmgMon(a, Math.round(m.at * .7), false);
      return true;
    }
    if (m.cd > 0) { m.cd--; return false; }
    if (!(s.floor % 5) || !see || far(m, p) > 6 || this.hidden(m) || p.sleep > 0 || this.r() < .45) return false;
    m.zap = [at(p.x, p.y)]; for (let i = 0; i < 2; i++) { const k = this.ri(0, 7), x = p.x + D[k][0] * 2, y = p.y + D[k][1] * 2; if (this.walk(x, y) && !m.zap.includes(at(x, y))) m.zap.push(at(x, y)); }
    this.msg(`${m.n}が バチバチ 光っている！ 赤い床から はなれて！`); this.fx('snd', { n: 'warn' }); return true;
  }
  rush(m, o, k) { // まっすぐ つっこんで、o の1歩手前まで進む
    const x = o.x - D[k][0], y = o.y - D[k][1]; if (this.s.map[at(x, y)] === 4 && this.ground(m) !== 4) return false; m.x = x; m.y = y; return true;
  }
  turnOf(m) {
    const s = this.s, p = s.p, d = MON[m.id];
    if (m.hide) return;
    const go = d.ab === 'statue' && m.lx !== undefined && (m.lx !== p.x || m.ly !== p.y); if (d.ab === 'statue') { m.lx = p.x; m.ly = p.y; } // だるまさん: 主人公が 歩いたか
    if (m.down > 0 && !m.ally) { if (!--m.down) { m.hp = Math.ceil(m.mhp * .6); m.hunt = 12; this.msg(`${m.n}が むくっと おきあがった！`); this.fx('num', { x: m.x, y: m.y, v: 'むくっ', c: '#ffe27a' }); } return; }
    if (m.sleep > 0) { if (m.sleep < 900) m.sleep--; else if (this.sees(m, p) && !this.hidden(m) && this.r() < (s.cls === 'ninja' ? .04 : .09) * (this.perk('sneak') ? .35 : 1)) { m.sleep = 0; m.hunt = 12; } return; }
    if (m.stop > 0) { m.stop--; return; }
    if (m.conf > 0) { m.conf--; if (this.r() < .7) { this.stepDir(m, this.ri(0, 7)); return; } }
    if (m.ally) return this.allyTurn(m);
    if (m.calm > 0) { m.calm--; if (MON[m.id].ab !== 'root') this.wander(m); return; }
    const see = (this.sees(m, p) || this.sees(p, m)) && !(p.veil > 0 && this.hidden(m)); if (p.veil > 0 && !see) m.hunt = 0; if (see) m.hunt = 10; else if (m.hunt > 0) m.hunt--;
    if (d.boss && this.bossTurn(m)) return;
    if (m.bait > 0) m.bait--; else if (!d.boss && d.ab !== 'flee') { // おとりの杖: ほかの敵は、おとりの敵に むかっていく
      const b = s.mons.find(o => o.bait > 0 && o !== m && !o.ally && far(o, m) <= 8 && this.sees(m, o));
      if (b) { m.zap = null; if (far(b, m) <= 1 && this.clear(m, b)) { this.duel(m, b); if (!s.mons.includes(b)) this.msg(`${b.n}は 仲間われで たおれた。`); } else if (!['root', 'cozy', 'statue'].includes(d.ab)) this.stepField(m, this.field(b.x, b.y), 1); return; }
    }
    if (m.curl > 0) { m.curl--; return; }
    if (d.ab === 'steam' && this.steam(m)) return;
    if (d.ab === 'spark' && this.spark(m, see)) return;
    if (d.ab === 'count' && this.countdown(m, see)) return;
    if (d.ab === 'cook' && this.cooking(m, see)) return;
    if (d.ab === 'beam' && this.beaming(m, see)) return;
    if (d.ab === 'smash' && this.smash(m, see)) return;
    if (d.ab === 'lull') { // ねむりオルゴール: はなれた所で 5回 つづけて聞くと ねむる
      if (!see || this.hidden(m) || far(m, p) <= 1) m.tm = 0; else if (m.cd > 0) m.cd--; else if (!(p.sleep > 0)) {
        m.tm = (m.tm || 0) + 1; this.fx('num', { x: m.x, y: m.y, v: '♪' + m.tm, c: '#cdb6f5' }); if (m.tm === 1) this.msg(`${m.n}が 鳴りだした。5回 聞くと ねむってしまう！ となりへ 行くか、かくれよう。`); if (m.tm < 5) return;
        m.tm = 0; m.cd = 8; if (this.ring('rawake')) this.msg('やさしい音色だ。指輪のおかげで 眠らなかった。'); else { p.sleep = 3; this.msg('ポロロン…。うとうと 眠ってしまった…'); } return; } }
    if (d.ab === 'wind' && see) { // ゼンマイねずみ: 3ターン すばやく走り、2ターン まく
      m.tm = ((m.tm || 0) + 1) % 5; if (m.tm === 4 || m.tm === 0) { if (m.tm === 4 && !m.called) { m.called = 1; this.msg(`${m.n}が 止まって ゼンマイを まいている。いまの うちだ！`); } this.fx('num', { x: m.x, y: m.y, v: 'ジーコ', c: '#ffe27a' }); return; }
      if (far(m, p) > 2) this.stepField(m, this.chase(m), 1); }
    if (d.ab === 'janken' && see) { m.tm = (m.tm || 0) + 1; if (m.tm % 3 === 0) { m.te = (m.te + 1) % 3; this.fx('num', { x: m.x, y: m.y, v: JANKEN[m.te], c: '#ffe27a' }); } }
    if (d.ab === 'merge' && !m.big && m.hunt > 0 && this.knead(m, see)) return;
    if (d.ab === 'puff') { if (!see) m.puff = Math.max(0, (m.puff || 0) - 1); else if ((m.puff || 0) < 6) { m.puff = (m.puff || 0) + 1; if (m.puff === 3) this.msg(`${m.n}が どんどん ふくらんでいく！`); } }
    if (d.ab === 'shut' && see) { m.tm = (m.tm || 0) + 1; if (m.tm % 3 === 0) { m.open = m.open ? 0 : 1; this.fx('num', { x: m.x, y: m.y, v: m.open ? 'パッ' : 'パタン', c: '#cdb6f5' }); } }
    if (d.ab === 'root') { // その場から うごかない。となりなら ツルをからめる
      if (far(m, p) > 1 || !this.clear(m, p)) { const a = s.mons.find(a => a.ally && far(a, m) <= 1 && this.clear(m, a)); if (a) this.duel(m, a); return; }
      if (!p.root && this.r() < .4) { p.root = 4; this.msg(`${m.n}の ツルが 足に からまった！`); this.fx('snd', { n: 'trap' }); return; } return this.hitP(m);
    }
    if (d.ab === 'lurk' && m.hunt > 0 && far(m, p) > 1 && far(m, p) < 9 && this.r() < .35 && this.lurk(m)) return;
    const near = far(m, p) <= 1 && this.clear(m, p);
    if (d.ab === 'statue') { // だるまさんが ころんだ: 主人公が歩いたターンだけ、2歩ぶん せまってくる
      if (!near) { if (see && !m.called) { m.called = 1; this.msg(`${m.n}が じっと こちらを 見ている。歩くと せまってきそうだ。`); } if (!go) return; if (see && this.stepField(m, this.chase(m), 1) && far(m, p) <= 1) return; }
    }
    if (d.ab === 'retreat') { // 弱ると一度だけ逃げて休む
      if (!m.rt && m.hp < m.mhp * .45) { m.rt = 9; this.msg(`${m.n}は 泣きながら 逃げだした！`); }
      if (m.rt > 1) { m.rt--; m.hp = Math.min(m.mhp, m.hp + Math.ceil(m.mhp * .07)); if (see) this.flee(m); return; }
    }
    if (d.ab === 'alarm' && !m.called) { // 見つけてから3ターンで鳴る。見失うと やりなおし
      if (!see) m.tick = 0; else {
        m.tick = (m.tick || 0) + 1; this.fx('num', { x: m.x, y: m.y, v: 'カチッ', c: '#ffe27a' }); this.fx('snd', { n: 'tick' });
        if (m.tick === 1) this.msg(`${m.n}が カチカチ鳴りだした！ 早く止めよう！`);
        if (m.tick < 4) return; m.called = 1; this.msg(`ジリリリ！ ${m.n}が 敵を起こした！`); this.fx('snd', { n: 'alarm' }); this.fx('shake');
        for (const o of s.mons) if (!o.ally && !o.hide) { o.sleep = 0; o.hunt = 14; }
        for (let i = 0; i < 2 && s.mons.length < 20; i++) { const c = this.near(m.x, m.y); let k = this.kind(s, s.floor); if (MON[k].ab === 'alarm' || MON[k].rare) k = 'mouse'; if (c) s.mons.push(this.spawn(k, c.x, c.y, { hide: 0, hunt: 14 })); }
        return;
      }
    }
    if (d.ab === 'sweep' && (m.sack || []).length < 5) { const i = s.items.findIndex(i => i.id && !i.grave && far(i, m) <= 1 && this.clear(m, i)); if (i >= 0) { const { x, y, ...it } = s.items.splice(i, 1)[0]; (m.sack = m.sack || []).push(it); if (this.visible(m.x, m.y)) this.msg(`${m.n}が 道具を すいこんだ！ たおせば 出てくる。`); return; } }
    if (d.ab === 'kite' && see && far(m, p) <= 2 && this.r() < .5 && this.stepField(m, this.pf || (this.pf = this.field(p.x, p.y)), 0)) return; // 下がって間合いをとる
    if (d.ab === 'flee') { if (see) this.flee(m); else this.wander(m); return; }
    if (m.loot) { if (see) this.flee(m); else this.wander(m); return; }
    if (d.ab === 'erratic' && this.r() < .4) { this.stepDir(m, this.ri(0, 7)); return; }
    if (d.ab === 'turbo' && see) { if (m.cd > 0) m.cd--; else { const l = s.mons.filter(o => o !== m && !o.ally && !o.hide && !(o.sleep > 0) && !(o.turbo > 0) && far(o, m) <= 5); if (l.length) { m.cd = 12; for (const o of l) { o.turbo = 6; this.fx('fx', { x: o.x, y: o.y, e: '💨' }); } this.msg(`${m.n}の「はやおくり」！ 近くの敵が すばやくなった！`); this.fx('snd', { n: 'warn' }); return; } } }
    if (d.ab === 'cozy' && !near) { const a = s.mons.find(a => a.ally && far(a, m) <= 1 && this.clear(m, a)); if (a) this.duel(m, a); else if (m.hp < m.mhp) { m.hp = Math.min(m.mhp, m.hp + Math.ceil(m.mhp * .04)); if (this.visible(m.x, m.y) && !m.called) { m.called = 1; this.msg(`${m.n}は こたつで ぬくぬく 元気になっていく…。`); } } return; } // こたつから 出ない
    if (near) {
      if (d.ab === 'seal' && this.r() < .35 && this.seal(m)) return;
      if (d.ab === 'sleep' && this.r() < .28 && !p.sleep) { this.msg(`${m.n}のこもり歌！`); if (this.ring('rawake')) this.msg('指輪のおかげで眠らなかった。'); else { p.sleep = 3; this.msg('眠ってしまった…'); } return; }
      if (d.ab === 'steal' && this.r() < .45) return this.steal(m);
      if (d.ab === 'trick' && !m.called && this.r() < .4 && this.trick(m)) return;
      return this.hitP(m);
    }
    if (see && this.special(m, d)) return;
    const al = s.mons.find(a => a.ally && far(a, m) <= 1 && this.clear(m, a));
    if (al) return this.duel(m, al);
    if (m.hunt > 0) { if (d.ab === 'wall') this.drift(m); else this.stepField(m, this.chase(m), 1); } else this.wander(m);
  }
  chase(m) { // 主人公までの道。新しい冒険では、ようがんを回りこむ(ほかに道がなければ そのまま)
    const s = this.s, p = s.p, f = this.pf || (this.pf = this.field(p.x, p.y)); if (!(s.ext > 2) || s.land !== 'lava' || this.ground(m) === 4 || MON[m.id].ab === 'fire') return f;
    const g = this.field(p.x, p.y, s.map.flatMap((v, i) => v === 4 && i !== at(p.x, p.y) ? [{ x: i % W, y: Math.floor(i / W) }] : [])); return g[at(m.x, m.y)] >= 0 ? g : f;
  }
  clear(a, b) { // となり同士で、角にじゃまされていないか
    const dx = b.x - a.x, dy = b.y - a.y; return !dx || !dy || (this.walk(a.x + dx, a.y) && this.walk(a.x, a.y + dy));
  }
  lineDir(a, b) { const dx = b.x - a.x, dy = b.y - a.y; if (dx && dy && Math.abs(dx) !== Math.abs(dy)) return -1; return D.findIndex(v => v[0] === Math.sign(dx) && v[1] === Math.sign(dy)); }
  // ---- じゅもんのある冒険だけの敵の特技 ----
  landing(m, o) { // o のとなりで、m から まっすぐ見える部屋の中のマス(とびかかる先)
    const r = this.room(m.x, m.y); if (r < 0 || r !== this.room(o.x, o.y)) return null; let b = null;
    for (const [a, c] of D) { const q = { x: o.x + a, y: o.y + c }; if (this.walk(q.x, q.y) && this.s.map[at(q.x, q.y)] !== 4 && !this.mon(q.x, q.y) && !this.feat(q.x, q.y) && !(q.x === this.s.p.x && q.y === this.s.p.y) && this.clear(q, o) && (!b || far(q, m) < far(b, m))) b = q; }
    return b;
  }
  reflect(m, v) { // かがみのたて: 飛び道具を はねかえす
    if (!this.has('reflect') || this.r() >= .5) return false; const w = this.item(this.s.p.w); this.msg(`${w && w.ab.includes('reflect') ? ITEM[w.id].n : 'かがみのたて'}が はねかえした！`); this.fx('shot', { x0: this.s.p.x, y0: this.s.p.y, x1: m.x, y1: m.y, e: '✨' }); this.fx('snd', { n: 'skill' }); this.dmgMon(m, v, true); return true;
  }
  steam(m) { // 3ターンそばにいると、予告のあと湯気をふく
    const s = this.s, p = s.p, close = far(m, p) <= 1;
    if ((m.heat || 0) < 3) { if (!close) return false; m.heat = (m.heat || 0) + 1; if (m.heat < 3) return false; this.msg(`${m.n}が シュンシュン鳴っている！ はなれて！`); this.fx('fx', { x: m.x, y: m.y, e: '💢' }); this.fx('snd', { n: 'warn' }); return true; }
    m.heat = 0; const l = []; for (let y = m.y - 1; y <= m.y + 1; y++) for (let x = m.x - 1; x <= m.x + 1; x++) if (this.walk(x, y)) l.push(at(x, y));
    this.fx('blast', { l }); this.fx('snd', { n: 'boom' }); this.msg(`${m.n}が 熱い湯気をふいた！`);
    if (close) this.hurt(this.roll(m.at * 1.7, this.def()), m.n); else this.msg('うまくよけた！');
    for (const a of s.mons.slice()) if (a.ally && far(a, m) <= 1) this.dmgMon(a, Math.round(m.at * .8), false);
    return true;
  }
  lurk(m) { // 主人公のそば(できれば背後)へ出る。出たターンは攻撃しない
    const p = this.s.p, d = [4, 3, 5, 2, 6, 1, 7, 0].map(k => (p.face + k) % 8).find(k => this.canStep(p.x, p.y, k) && !this.mon(p.x + D[k][0], p.y + D[k][1]));
    if (d === undefined) return false;
    this.fx('fx', { x: m.x, y: m.y, e: '🌑' }); m.x = p.x + D[d][0]; m.y = p.y + D[d][1]; this.fx('fx', { x: m.x, y: m.y, e: '🌑' }); this.msg(`${m.n}が 足もとの影から出てきた！`); return true;
  }
  trick(m) { // 装備していない道具を1つ、同じ種類の別の物に変える(1匹につき1回)
    if (this.has('keep')) return false;
    const s = this.s, p = s.p, l = p.bag.filter(i => ![p.w, p.sh, p.rn].includes(i.u) && !['ammo', 'cookie'].includes(ITEM[i.id].t) && i.id !== 'revive'); if (!l.length) return false;
    const o = pick(s, l), ids = Object.keys(ITEM).filter(k => ITEM[k].t === ITEM[o.id].t && k !== o.id && ITEM[k].lo <= s.floor && (ITEM[k].ext || 0) <= (s.ext || 0)), was = this.nameOf(o); if (!ids.length) return false;
    m.called = 1; const n = this.make(weighted(s, ids, k => ITEM[k].w), o.plus, o.n); p.bag[p.bag.indexOf(o)] = n;
    this.fx('fx', { x: p.x, y: p.y, e: '💫' }); this.fx('snd', { n: 'trap' }); this.msg(`${m.n}に ${was}を化かされた！ ${this.nameOf(n)}になってしまった。`); return true;
  }
  seal(m) { // 装備していない道具に はんこをおす。しばらく使えない
    if (this.has('keep')) return false;
    const p = this.s.p, l = p.bag.filter(i => ![p.w, p.sh, p.rn].includes(i.u) && i.id !== 'revive' && !(i.seal > 0)); if (!l.length) return false;
    const i = pick(this.s, l); i.seal = 14; this.msg(`${m.n}が ${this.nameOf(i)}に「ダメ」の はんこを おした！ しばらく 使えない。`); this.fx('fx', { x: p.x, y: p.y, e: 'ハンコ' }); this.fx('snd', { n: 'trap' }); return true;
  }
  rub(m) { // 見てきた地図を けす(いま見えている所は のこる)
    const s = this.s, p = s.p; let n = 0; for (let y = Math.max(0, p.y - 7); y <= Math.min(H - 1, p.y + 7); y++) for (let x = Math.max(0, p.x - 9); x <= Math.min(W - 1, p.x + 9); x++) if (s.seen[at(x, y)] && !this.visible(x, y)) { s.seen[at(x, y)] = 0; if (s.map[at(x, y)]) n++; }
    if (n) { this.msg(`ゴシゴシ！ ${m.n}に 地図を けされた！`); this.fx('snd', { n: 'rustle' }); }
  }
  fired(m) { return m.at * (m.puff > 0 ? 1 + m.puff * .13 : 1) * (this.s.mons.some(o => o !== m && !o.ally && MON[o.id].ab === 'cheer' && !(o.sleep > 0) && !(o.stop > 0) && far(o, m) <= 6) ? 1.3 : 1); } // たいこの近くは攻撃が強い
  special(m, d) {
    const s = this.s, p = s.p;
    if (d.ab === 'stretch') { const k = far(m, p) === 2 && !this.hidden(m) ? this.lineDir(m, p) : -1; if (k < 0 || !this.ray(m.x, m.y, k, 2).p || this.r() < .35) return false; this.fx('shot', { x0: m.x, y0: m.y, x1: p.x, y1: p.y, e: 'おもち' }); this.fx('snd', { n: 'jump' }); this.msg(`${m.n}が びよーんと のびた！`); this.hurt(this.roll(m.at * .85, this.def()), m.n); return true; }
    if (d.ab === 'gale') { const k = far(m, p) <= 6 && !this.hidden(m) ? this.lineDir(m, p) : -1; if (k < 0 || k % 2 || !this.ray(m.x, m.y, k, 6).p || this.r() < .5) return false; const n = this.shove(p, k, 3); if (n) { this.pf = null; p.root = 0; } this.fx('shot', { x0: m.x, y0: m.y, x1: p.x, y1: p.y, e: '💨' }); this.fx('snd', { n: 'rustle' }); this.msg(`${m.n}の つよい風！ ${n === 3 ? '後ろへ 押しもどされた。' : 'ドンと ぶつかった！'}`); this.hurt(this.roll(m.at * (n === 3 ? .35 : .65), this.def()), m.n); return true; }
    if (d.ab === 'hush' && !p.hush && this.spells().length && far(m, p) <= 6 && this.r() < .3) { p.hush = 7; this.msg(`${m.n}が ザーッと 鳴りだした！ じゅもんが となえられない！`); this.fx('snd', { n: 'static' }); return true; }
    if (d.ab === 'dome') { if (m.cd > 0) { m.cd--; return false; } if (far(m, p) > 5) return false; m.cd = 9; const v = [3, 5, 6, 7, 8][this.ri(0, 4)]; this.daub(m, 2, v); this.msg(`${m.n}が まわりの けしきを かえた！`); this.fx('snd', { n: 'paint' }); return true; }
    if (d.ab === 'switch') { if (m.cd > 0) { m.cd--; return false; } if (far(m, p) > 6 || this.ground(m) === 4 || this.hidden(m) || p.root > 0 || this.r() < .6) return false; m.cd = 5; [p.x, m.x] = [m.x, p.x]; [p.y, m.y] = [m.y, p.y]; this.pf = null; this.msg(`${m.n}「もしもし、かわって！」 場所が いれかわった！`); this.fx('warp'); this.fx('snd', { n: 'magic' }); return true; }
    if (d.ab === 'sprinkle') { if (m.cd > 0) { m.cd--; return false; } if (far(m, p) > 4 || this.hidden(m) || this.r() < .4) return false; m.cd = 6; this.fx('shot', { x0: m.x, y0: m.y, x1: p.x, y1: p.y, e: '💧' }); this.fx('snd', { n: 'splash' }); this.msg(`${m.n}が 水を ザバーッと まいた！`); for (const c of [0, 1, 2, 3, 4, 5, 6, 7, 8]) { const x = p.x + c % 3 - 1, y = p.y + Math.floor(c / 3) - 1; if ([1, 2].includes(s.map[at(x, y)]) && !this.feat(x, y) && !(s.stairs && s.stairs.x === x && s.stairs.y === y)) s.map[at(x, y)] = 3; } this.hurt(this.roll(m.at * .6, this.def()), m.n); return true; }
    if (d.ab === 'decoy') { // にせものを つくって、どれかと 入れかわる
      if (m.called) return false; m.called = 1; const l = [m]; for (let i = 0; i < 2 && s.mons.length < 22; i++) { const c = this.near(m.x, m.y); if (!c) break; const o = this.spawn(m.id, c.x, c.y, { fake: 1, from: m.u, called: 1, hunt: 12, half: 1, hp: m.hp, mhp: m.mhp, at: m.at * .4, n: m.n, ...(m.shine ? { shine: 1 } : {}) }); s.mons.push(o); l.push(o); }
      if (l.length < 2) return false; const o = pick(s, l); [m.x, o.x] = [o.x, m.x]; [m.y, o.y] = [o.y, m.y]; for (const q of l) this.fx('fx', { x: q.x, y: q.y, e: '🌑' }); this.msg(`${m.n}が ドロンと ふえた！ ほんものは 1匹だけ。`); this.fx('snd', { n: 'magic' }); return true;
    }
    if (d.ab === 'row') { if (m.called) return false; m.called = 1; if (s.mons.length >= 20 || s.mons.some(o => o !== m && !o.ally && o.id === m.id && far(o, m) <= 3)) return false; const c = this.near(m.x, m.y); if (!c) return false; s.mons.push(this.spawn(m.id, c.x, c.y, { called: 1, hunt: 12, half: 1 })); this.msg(`${m.n}が 仲間をよんで ならんだ！`); this.fx('snd', { n: 'warn' }); return true; }
    if (d.ab === 'bub') { if (m.cd > 0) { m.cd--; return false; } const o = s.mons.filter(o => o !== m && !o.ally && !o.hide && !(o.bx > 0) && !MON[o.id].boss && MON[o.id].ab !== 'box' && far(o, m) <= 5 && this.sees(m, o)).sort((a, b) => far(a, p) - far(b, p) || a.u - b.u)[0]; if (!o) return false; m.cd = 5; o.bx = 1; this.fx('shot', { x0: m.x, y0: m.y, x1: o.x, y1: o.y, e: 'シャボン' }); this.fx('snd', { n: 'magic' }); this.msg(`${m.n}が、${o.n}を シャボン玉で つつんだ！`); return true; }
    if (d.ab === 'pair') { if (m.called) return false; m.called = 1; if (s.mons.length >= 20 || s.mons.some(o => o !== m && !o.ally && o.id === m.id && far(o, m) <= 5)) return false; const c = this.near(m.x, m.y); if (!c) return false; s.mons.push(this.spawn(m.id, c.x, c.y, { called: 1, hunt: 12, half: 1 })); this.msg(`${m.n}の もう かたほうが やってきた！`); this.fx('snd', { n: 'warn' }); return true; }
    if (d.ab === 'cheer' && !m.called) { const l = s.mons.filter(o => o !== m && !o.ally && !o.hide && far(o, m) <= 6); if (l.length) { m.called = 1; this.msg(`${m.n}が鳴りだした！ ドンドコ！ 敵がいきおいづいた！`); this.fx('snd', { n: 'warn' }); for (const o of l) this.fx('fx', { x: o.x, y: o.y, e: '💪' }); return true; } }
    if (d.ab === 'pull' || d.ab === 'toss') {
      if ((d.ab === 'toss' && m.th >= 5) || this.hidden(m) || this.r() < .5) return false;
      const k = this.lineDir(m, p); if (k < 0) return false; const h = this.ray(m.x, m.y, k, 7); if (!h.p) return false;
      this.fx('shot', { x0: m.x, y0: m.y, x1: p.x, y1: p.y, e: d.ab === 'pull' ? '⛓️' : '🪨' });
      if (d.ab === 'pull') { p.x = m.x + D[k][0]; p.y = m.y + D[k][1]; this.fx('snd', { n: 'trap' }); this.msg(`${m.n}に ぐいっと引きよせられた！`); return true; }
      m.th = (m.th || 0) + 1; this.msg(`${m.n}が 小石を投げた！`); this.fx('snd', { n: 'shoot' });
      this.lay(this.make('stone', 0, 1), p.x, p.y); if (this.reflect(m, Math.round(m.at * .7))) return true; this.hurt(this.roll(m.at * .7, this.def()), m.n); return true;
    }
    if (d.ab === 'flock') { if (m.called) return false; m.called = 1; let n = 0; for (let i = 0; i < 2 && s.mons.length < 20; i++) { const c = this.near(m.x, m.y); if (c) { s.mons.push(this.spawn(m.id, c.x, c.y, { called: 1, hunt: 12, half: 1 })); n++; } } if (n) { this.msg(`${m.n}が ピヨッと鳴いた！ 子分が ${n}匹 やって来た。`); this.fx('snd', { n: 'chick' }); } return n > 0; }
    if (d.ab === 'glow' && !m.called) { const l = s.mons.filter(o => o !== m && !o.ally && !o.hide && o.sleep > 0 && far(o, m) <= 7); if (!l.length) return false; m.called = 1; for (const o of l) { o.sleep = 0; o.hunt = 12; this.fx('fx', { x: o.x, y: o.y, e: '✨' }); } this.msg(`${m.n}が あたりを照らした！ 眠っていた敵が 目をさました。`); this.fx('snd', { n: 'warn' }); return true; }
    if (d.ab === 'jump') { const k = far(m, p) > 1 && far(m, p) < 5 && this.r() < .4 ? this.landing(m, p) : null; if (!k) return false; m.x = k.x; m.y = k.y; this.msg(`${m.n}が ぴょーんと とびかかってきた！`); this.fx('snd', { n: 'jump' }); this.hurt(this.roll(m.at * .8, this.def()), m.n); return true; }
    if (d.ab === 'heal') { const o = s.mons.find(o => !o.ally && o !== m && o.hp < o.mhp && far(o, m) <= 6); if (o) { o.hp = Math.min(o.mhp, o.hp + 25); this.msg(`${m.n}が${o.n}を回復した。`); this.fx('fx', { x: o.x, y: o.y, e: '💚' }); return true; } }
    if (d.ab === 'pack' && !m.called && this.r() < .3) { m.called = 1; const c = this.near(m.x, m.y); if (c && s.mons.length < 20) { s.mons.push(this.spawn('wolf', c.x, c.y, { called: 1, hunt: 12 })); this.msg(`${m.n}の遠ぼえ！ 仲間が来た。`); return true; } }
    if (d.ab === 'dash') { if (far(m, p) < 2 || this.hidden(m) || this.r() < .5) return false; const k = this.lineDir(m, p); if (k < 0 || !this.ray(m.x, m.y, k, 6).p || !this.rush(m, p, k)) return false; this.msg(`${m.n}が いきおいよく つっこんできた！`); this.fx('snd', { n: 'kick' }); this.hurt(this.roll(m.at * 1.05, this.def()), m.n); return true; }
    if (!['shoot', 'fire', 'magic', 'kite', 'freeze'].includes(d.ab) || this.hidden(m) || this.r() < .45) return false;
    const k = this.lineDir(m, p); if (k < 0) return false;
    const h = this.ray(m.x, m.y, k, 8); if (!h.p) return false;
    this.fx('shot', { x0: m.x, y0: m.y, x1: p.x, y1: p.y, e: d.ab === 'fire' ? '🔥' : d.ab === 'magic' ? '✨' : d.ab === 'kite' ? '🏹' : m.id === 'star' ? '✨' : d.ab === 'freeze' ? '⚪' : '💧' });
    if (d.ab === 'magic') {
      const t = this.ri(0, 2); this.msg(`${m.n}が杖をふった！`); this.fx('snd', { n: 'magic' });
      if (t === 0) this.warpP(); else if (t === 1) { if (this.ring('rawake')) this.msg('指輪が混乱を防いだ。'); else { p.conf = 6; this.msg('目がまわる…'); } } else if (this.has('warm')) this.msg('ぽかぽかの なべつかみが 防いでくれた。'); else { p.slow = 6; p.fast = 0; this.msg('からだが重くなった。'); }
      return true;
    }
    this.msg(d.ab === 'fire' ? `${m.n}が炎をはいた！` : d.ab === 'kite' ? `${m.n}が 矢をうった！` : m.id === 'star' ? `${m.n}が 星のかけらを とばした！` : d.ab === 'freeze' ? `${m.n}が 雪だまを 投げた！` : `${m.n}の水でっぽう！`);
    if (this.reflect(m, Math.round(m.at * .7))) return true;
    if (d.ab === 'freeze' && !p.slow && !this.has('warm')) { p.slow = 3; p.fast = 0; this.msg('ひんやり…！ からだが 重くなった。'); }
    this.hurt(Math.ceil(this.roll(m.at * (d.ab === 'fire' ? .95 : d.ab === 'freeze' ? .6 : .75), this.def()) * (d.ab === 'fire' && this.has('fireproof') ? .5 : 1) * (d.ab === 'fire' ? this.elem('fire', p) : 1)), m.n);
    return true;
  }
  bossTurn(m) {
    const s = this.s, p = s.p, d = MON[m.id], r = s.rooms[0];
    if (m.daze > 0) { m.daze--; return true; }
    if (m.charge) {
      if (--m.charge) return true;
      const hit = s.danger || []; s.danger = null; this.fx('shake'); this.fx('snd', { n: 'boom' }); this.fx('blast', { l: hit });
      this.msg(`${m.n}の大わざ！`);
      if (hit.includes(at(p.x, p.y))) { this.hurt(Math.ceil(this.roll(m.at * 1.9, this.def()) * (d.dr && this.has('fireproof') ? .5 : 1)), m.n); } else if (hit.some(i => far(p, { x: i % W, y: Math.floor(i / W) }) <= 2)) { this.msg('うまくよけた！'); if (d.snack && (m.baked || 0) < 3 && this.r() < .45) { m.baked = (m.baked || 0) + 1; this.lay(this.make(pick(s, ['rice', 'mochi', 'fish', 'pudd'])), m.x, m.y); this.msg('チーン！ おいしそうなものが できあがった。'); this.fx('snd', { n: 'chest' }); } }
      if (d.dizzy && !s.over && !hit.includes(at(p.x, p.y)) && this.r() < .5) { m.daze = 2; m.chain = 0; this.msg(`${m.n}は 自分の光で 目をまわした！ いまが チャンス！`); this.fx('fx', { x: m.x, y: m.y, e: '💫' }); }
      if (d.wet) { let n = 0; for (const i of hit) if (s.map[i] === 1) { s.map[i] = 3; n++; } if (n) this.msg('床が 水びたしになった！'); }
      for (const a of s.mons.slice()) if (a.ally && hit.includes(at(a.x, a.y))) this.dmgMon(a, Math.round(m.at * .8), false);
      return true;
    }
    if (s.rpg && !m.mad && m.hp < m.mhp / 2) { m.mad = 1; m.cd = 2; this.msg(`${m.n}が 本気になった！ わざの出かたが変わるぞ！`); this.fx('shake'); this.fx('snd', { n: 'roar' }); this.fx('banner', { t: `${m.n}が 本気になった！`, s: '赤い床に 気をつけて' }); this.fx('fx', { x: m.x, y: m.y, e: '💢', big: 1 }); return true; }
    if (m.mad) return this.madTurn(m, d, r);
    m.cd = (m.cd === undefined ? 4 : m.cd) - 1;
    if (m.cd > 0 || far(m, p) > 6) return false; // 画面の外で大わざを始めない
    const ring = d.pat === 'ring' && far(m, p) > 4;
    if (ring && this.r() < .7) return false;
    m.cd = 6;
    if ((ring || this.r() < .3) && s.mons.length < 6) {
      for (let i = 0; i < 2; i++) { const c = this.near(m.x, m.y); if (c) s.mons.push(this.spawn(d.sum, c.x, c.y, { hunt: 12, half: 1 })); }
      this.msg(`${m.n}が手下をよんだ！`); return true;
    }
    if (ring) return false;
    const z = this.zone(m, d.pat, r); if (d.dizzy && !this.dodge(z, p.slow ? 0 : 1)) { m.cd = 1; return false; }
    this.aim(m, d.pat, z); return true;
  }
  aim(m, pat, z) { m.charge = pat === 'ring' ? 2 : 1; this.s.danger = z; this.msg(`${m.n}が力をためている！ 赤い床からはなれて！`); this.fx('snd', { n: 'warn' }); }
  zone(m, pat, r) { // 大わざの赤い床。今いる列(段)が必ず危険になる = 1歩よければ助かる
    const p = this.s.p, z = [];
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      if (!this.walk(x, y)) continue; const dx = Math.abs(x - m.x), dy = Math.abs(y - m.y);
      if (pat === 'ring' ? Math.max(dx, dy) <= 2 : pat === 'cross' ? !dx || !dy || dx === dy : pat === 'row' ? y % 2 === p.y % 2 : pat === 'swirl' ? Math.max(dx, dy) % 2 === far(m, p) % 2 : pat === 'block' ? ((x >> 1) + (y >> 1)) % 2 === ((p.x >> 1) + (p.y >> 1)) % 2 : pat === 'check' ? (x + y) % 2 === (p.x + p.y) % 2 : x % 2 === p.x % 2) z.push(at(x, y));
    }
    return z;
  }
  dodge(z, n) { // n歩以内に赤い床から出られるか(敵がじゃまなら出られない)
    let l = [this.s.p]; const p = this.s.p, done = new Set([at(p.x, p.y)]); if (!z.includes(at(p.x, p.y))) return true;
    for (; n > 0; n--) { const o = []; for (const c of l) for (let d = 0; d < 8; d++) { const x = c.x + D[d][0], y = c.y + D[d][1], k = at(x, y), m = this.mon(x, y); if (done.has(k) || !this.canStep(c.x, c.y, d) || (m && !m.ally)) continue; if (!z.includes(k)) return true; done.add(k); o.push({ x, y }); } l = o; }
    return false;
  }
  madTurn(m, d, r) { // 本気: わざの間隔が短く、型が順番に変わる。屋根裏からの主は2連続。よけられないときは撃たない
    const p = this.s.p, again = m.chain; m.chain = 0; if (!again && --m.cd > 0) return false;
    if (far(m, p) > 6 || p.sleep || p.conf) return false;
    const l = d.mad || { ring: ['ring', 'cross'], cross: ['cross', 'row'], stripe: ['stripe', 'row', 'check'] }[d.pat]; m.pt = ((m.pt === undefined ? -1 : m.pt) + 1) % l.length;
    let pat = l[m.pt]; if (pat === 'ring' && far(m, p) > 3) pat = d.mad ? 'swirl' : 'cross';
    const z = this.zone(m, pat, r), n = pat === 'ring' ? 2 : 1; if (!this.dodge(z, p.slow ? n >> 1 : n)) return false;
    m.cd = d.pat === 'ring' || d.pat === 'swirl' ? 5 : 4; if (d.pat === 'stripe' && !again) m.chain = 1;
    this.aim(m, pat, z); return true;
  }
  hitP(m) {
    const s = this.s, p = s.p, d = MON[m.id];
    this.fx('bump', { u: m.u, x: p.x, y: p.y });
    if (this.r() < .08 + (s.cls === 'ninja' ? .1 : 0) + (this.has('guard') ? .12 : 0) + this.perk('dodge') * .08) { this.msg(`${m.n}の攻撃をかわした。`); this.fx('num', { x: p.x, y: p.y, v: 'ミス', c: '#ccc' }); return; }
    const die = d.ab === 'dice' ? this.ri(1, 6) : 0; if (die) { this.fx('num', { x: m.x, y: m.y, v: '目は' + die, c: '#ffe27a' }); this.fx('snd', { n: 'dice' }); }
    const v = this.roll(this.fired(m) * (die ? [.4, .65, .85, 1.05, 1.3, 1.7][die - 1] : 1), this.def()), w = s.ext > 1 && s.mons.find(a => a.ally && MON[a.id].ab === 'cover' && !(a.sk > 0) && !(a.sleep > 0) && !(a.stop > 0) && far(a, p) <= 1);
    if (w) { w.sk = palOf(w.id).cd; this.msg(`仲間の${w.n}の「みがわり」！`); this.fx('snd', { n: 'skill' }); this.dmgMon(w, this.roll(this.fired(m), w.df), false); return; }
    this.msg(this.guarded() ? `${m.n}の こうげき！` : `${m.n}から${v}のダメージ。`); this.hurt(v, m.n);
    if (s.over) return;
    if (d.ab === 'poison' && this.r() < .35 && !p.poison) this.poison();
    if (d.ab === 'weaken' && this.r() < .35) { if (this.has('pure')) this.msg('たてが毒針を防いだ。'); else if (p.str > 1) { p.str--; this.msg('ちからが1下がった。'); } }
    if (d.ab === 'kick' && this.r() < .35) { const k = this.lineDir(m, p); if (k >= 0 && this.shove(p, k, 3)) { this.pf = null; this.msg(`${m.n}に けとばされた！`); this.fx('snd', { n: 'kick' }); } }
    if (d.ab === 'hunger' && this.r() < .4) { p.food = Math.max(0, p.food - 5); m.hp = Math.min(m.mhp, m.hp + 10); this.msg(`${m.n}に ゆめを食べられた！ おなかがへった。`); }
    if (d.ab === 'pinch' && !p.slow && !this.has('warm') && this.r() < .3) { p.slow = 4; p.fast = 0; this.msg('はさまれて からだが重くなった。'); }
    if (d.ab === 'erase' && this.r() < .35) this.rub(m);
    if (d.ab === 'purse' && p.gold > 0) { const k = Math.min(p.gold, 8 + s.floor * 4); p.gold -= k; m.purse = (m.purse || 0) + k; this.msg(`${m.n}が お金を ${k}円 のみこんだ！ たおせば ふえて もどる。`); this.fx('snd', { n: 'coin' }); }
    if (d.ab === 'mpeat' && p.mp > 0 && this.r() < .5) { const k = Math.min(p.mp, 2 + Math.floor(s.floor / 5)); p.mp -= k; this.msg(`MPを${k} すいとられた！`); }
    if (this.has('dazzle') && !d.boss && s.mons.includes(m) && this.r() < .25) { m.conf = Math.max(m.conf, 3); this.msg(`おぼんが ピカッ！ ${m.n}は 目が くらんだ。`); this.fx('fx', { x: m.x, y: m.y, e: '✨' }); }
    if (this.has('thorn')) this.dmgMon(m, Math.max(1, Math.round(v * .35)), true);
  }
  steal(m) {
    if (this.has('keep')) { this.msg(`ランドセルのたてが、${m.n}から もちものを まもった！`); return; }
    const p = this.s.p, l = p.bag.filter(i => ![p.w, p.sh, p.rn].includes(i.u)); if (!l.length) return this.hitP(m);
    const it = l[this.ri(0, l.length - 1)]; this.take(it); m.loot = it; this.msg(`${m.n}に${this.nameOf(it)}を盗まれた！`); this.fx('snd', { n: 'trap' });
    const c = this.free(this.s); if (c) { m.x = c.x; m.y = c.y; } m.hunt = 0;
  }
  might(a) { return a.at * (a.eq === 'crib' ? 1.3 : 1) * (this.perk('pack') ? 1.25 : 1) * (this.ring('rpal') ? 1.25 : 1) * (this.combo('atk') ? 1.2 : 1) * this.mod('pal', 1); }
  duel(a, b) { this.fx('bump', { u: a.u, x: b.x, y: b.y }); const k = b.hp, crit = a.ally && a.eq === 'cglass' && this.r() < .22, v = this.roll(this.might(a) * (a.ally && this.s.p.cheer > 0 ? 1.6 : 1) * (crit ? 1.8 : 1), b.df); if (crit) { this.msg(`${a.n}の かいしんの一撃！`); this.fx('snd', { n: 'crit' }); } this.hand = 1; this.dmgMon(b, v, !!a.ally); this.hand = 0; if (a.ally && k <= v) this.credit(a); }
  credit(a) { if (this.dud) return; a.kc++; if (a.eq === 'cbro') { const p = this.s.p, v = Math.min(p.mhp - p.hp, 3 + Math.ceil(p.mhp * .05)); if (v > 0) { p.hp += v; this.fx('num', { x: p.x, y: p.y, v: '+' + v, c: '#8df08a' }); } } if (a.eq === 'cpurse') { const v = 4 + this.s.floor * 2; this.s.p.gold += v; this.msg(`${a.n}が ${v}円 ひろってきた。`); this.fx('snd', { n: 'coin' }); } if (a.eq === 'cbag' && this.r() < .12) { this.msg(`${a.n}が リュックから なにか 出した！`); this.lay(this.randItem(this.s, this.s.floor), a.x, a.y); } if (a.kc % 3 === 0) this.grow(a); } // 仲間は3匹たおすごとに強くなる
  grow(a) { a.lv++; a.mhp = Math.round(a.mhp * 1.15 + 3); a.hp = a.mhp; a.at = a.at * 1.12 + 1; a.df++; this.msg(`仲間の${a.n}が強くなった！`); this.palUp(a.id, a.lv); this.bondUp(a.id, 1);
    if (this.s.ext > 1) { const k = palOf(a.id); if (a.lv === 3 && k) this.msg(`特技「${k.n}」が パワーアップした！`); if (a.lv === 5) this.msg(`${a.n}は「ふんばり」を おぼえた！`); if (a.lv === 3 || a.lv === 5) this.fx('snd', { n: 'level' }); } }
  palSkill(m, foe) { // 仲間の特技。使ったら true。古い保存(ext なし)では使わない
    const s = this.s, p = s.p, k = s.ext && palOf(m.id); if (!k) return false;
    if (m.sk > 0) { m.sk--; return false; }
    const up = s.ext > 1 && m.lv >= 3 ? 1.4 : 1, ab = m.id === 'dog' ? 'dog' : MON[m.id].ab, boss = foe && MON[foe.id].boss, near = foe && far(foe, m) <= 1 && this.clear(m, foe);
    const go = (t, x, y, e) => { m.sk = Math.ceil(k.cd * (up > 1 ? .7 : 1) * (m.eq === 'cstar' ? .6 : 1)); this.msg(`仲間の${m.n}の「${k.n}」！ ${t}`); if (e) this.fx('fx', { x, y, e }); this.fx('snd', { n: 'skill' }); return true; };
    const aimed = () => { if (!foe || near) return false; const d = this.lineDir(m, foe); return d >= 0 && this.ray(m.x, m.y, d, 7).m === foe; };
    switch (ab) {
      case 'heal': { if (p.hp >= p.mhp * .6 || far(m, p) > 6) return false; const n = Math.min(p.mhp - p.hp, Math.round((12 + p.lv * 2) * up)); p.hp += n; return go(`体力が${n}回復した。`, p.x, p.y, '💚'); }
      case 'mpeat': { if (!p.mmp || p.mp >= p.mmp / 2 || far(m, p) > 6) return false; const n = Math.min(up > 1 ? 5 : 3, p.mmp - p.mp); p.mp += n; return go(`MPが${n}回復した。`, p.x, p.y, '✨'); }
      case 'retreat': { if ((!p.poison && p.hp >= p.mhp * .5) || far(m, p) > 6) return false; const n = Math.min(p.mhp - p.hp, Math.round((8 + p.lv) * up)); p.hp += n; p.poison = 0; return go(`体力が${n}回復した。`, p.x, p.y, '💚'); }
      case 'alarm': { const l = s.mons.filter(o => !o.ally && !o.hide && !MON[o.id].boss && !(o.conf > 0) && far(o, m) <= 2 && this.sees(m, o)); if (!l.length) return false; for (const o of l) { o.conf = up > 1 ? 6 : 4; o.sleep = 0; } return go('まわりの敵が おどろいた。', m.x, m.y, '💫'); }
      case 'slippy': if ((!p.poison && !p.conf && !p.slow) || far(m, p) > 6) return false; p.poison = p.conf = p.slow = 0; return go('わるいものを あらいながした。', p.x, p.y, '✨');
      case 'puff': { if (!near) return false; go('', foe.x, foe.y, '💢'); const h = foe.hp, v = this.roll(this.might(m) * 1.8 * up, foe.df); this.dmgMon(foe, v, true); if (h <= v) this.credit(m); return true; }
      case 'spark': { const l = s.mons.filter(o => !o.ally && !o.hide && far(o, m) <= 2 && this.sees(m, o)); if (!l.length) return false; go('', 0, 0); this.fx('snd', { n: 'zap' }); for (const o of l) { this.fx('fx', { x: o.x, y: o.y, e: '⚡' }); const h = o.hp, v = Math.round(this.roll(this.might(m) * .7 * up, o.df) * this.elem('bolt', o)); this.dmgMon(o, v, true); if (h <= v) this.credit(m); } return true; }
      case 'dash': { if (!aimed() || !this.rush(m, foe, this.lineDir(m, foe))) return false; go('', 0, 0); const h = foe.hp, v = this.roll(this.might(m) * 1.2 * up, foe.df); this.dmgMon(foe, v, true); if (h <= v) this.credit(m); return true; }
      case 'shoot': case 'fire': case 'toss': case 'kite': case 'copy': case 'freeze': {
        if (!aimed()) return false; go('', 0, 0); this.fx('shot', { x0: m.x, y0: m.y, x1: foe.x, y1: foe.y, e: ab === 'fire' ? '🔥' : ab === 'toss' ? '🪨' : ab === 'kite' ? '🏹' : ab === 'copy' ? '✨' : ab === 'freeze' ? '⚪' : '💧' });
        const h = foe.hp, v = this.roll(this.might(m) * (ab === 'fire' ? 1.1 * this.elem('fire', foe) : ab === 'copy' ? 1 : .8) * up, foe.df); if (ab === 'freeze' && !boss) foe.sp = Math.max(.5, foe.sp / 2); this.dmgMon(foe, v, true); if (h <= v) this.credit(m); return true;
      }
      case 'magic': if (boss || !aimed() || foe.conf > 0) return false; foe.conf = Math.round(6 * up); foe.sleep = 0; return go(`${foe.n}は 目をまわした。`, foe.x, foe.y, '💫');
      case 'sleep': if (!foe || boss || foe.sleep > 0 || far(foe, m) > 2 || !this.sees(m, foe)) return false; foe.sleep = Math.round(6 * up); return go(`${foe.n}は 眠った。`, foe.x, foe.y, '💤');
      case 'pack': case 'cheer': if (!foe || p.cheer > 0) return false; p.cheer = up > 1 ? 16 : 11; return go('みんな はりきっている。', m.x, m.y, '💪');
      case 'poison': if (!near || boss || foe.weak) return false; foe.weak = 1; foe.at *= .75; return go(`${foe.n}の攻撃が 弱くなった。`, foe.x, foe.y, '💫');
      case 'pinch': if (!near || boss || foe.sp <= .5) return false; foe.sp = Math.max(.5, foe.sp / 2); return go(`${foe.n}の動きが おそくなった。`, foe.x, foe.y, '💫');
      case 'steal': { if (!near) return false; const n = Math.round((8 + s.floor * 3) * up); p.gold += n; return go(`${n}円 とってきた。`, foe.x, foe.y, '🪙'); }
      case 'kick': { if (!near || boss) return false; const d = this.lineDir(m, foe); if (d < 0 || !this.shove(foe, d, 3)) return false; go(`${foe.n}を けとばした。`, foe.x, foe.y, '💫'); this.dmgMon(foe, Math.round(4 * up) + m.lv, true); return true; }
      case 'hunger': if (p.food >= 50 || far(m, p) > 6) return false; p.food += up > 1 ? 14 : 9; return go('おなかが 少しふくれた。', p.x, p.y, '✨');
      case 'flock': { const l = s.mons.filter(a => a.ally && a.hp < a.mhp * .6 && far(a, m) <= 6); if (!l.length) return false; for (const a of l) { a.hp = Math.min(a.mhp, a.hp + Math.ceil(a.mhp * .18 * up)); this.fx('fx', { x: a.x, y: a.y, e: '💚' }); } return go('仲間が 少し元気になった。', m.x, m.y); }
      case 'magnet': { if (foe) return false; const r = this.room(p.x, p.y), l = r < 0 || r !== this.room(m.x, m.y) ? [] : s.items.filter(i => (i.gold || (i.id && !i.left && p.bag.length < this.cap())) && far(i, p) > 1 && this.room(i.x, i.y) === r).slice(0, up > 1 ? 2 : 1); if (!l.length) return false; go('', p.x, p.y, '✨'); for (const i of l) { s.items.splice(s.items.indexOf(i), 1); const { x, y, left, ...it } = i; if (i.gold) { const v = this.purse(i.gold); p.gold += v; this.msg(`${v}円ひろった。`); } else this.gain(it, ''); } return true; }
      case 'glow': { let n = 0; const k = up > 1 ? 12 : 8; for (let y = Math.max(0, m.y - k); y <= Math.min(H - 1, m.y + k); y++) for (let x = Math.max(0, m.x - k); x <= Math.min(W - 1, m.x + k); x++) if (!s.seen[at(x, y)]) { s.seen[at(x, y)] = 1; if (s.map[at(x, y)]) n++; } return n ? go('まわりの地図が 見えた。', m.x, m.y, '✨') : false; }
      case 'sweep': { const l = s.traps.filter(t => far(t, m) <= (up > 1 ? 5 : 3) && this.sees(m, t)); if (!l.length) return false; s.traps = s.traps.filter(t => !l.includes(t)); return go(`ワナを${l.length}こ 片づけた。`, m.x, m.y, '✨'); }
      case 'jump': { if (!foe || near || far(foe, m) > 4) return false; const q = this.landing(m, foe); if (!q) return false; go('', 0, 0); m.x = q.x; m.y = q.y; const h = foe.hp, v = this.roll(this.might(m) * 1.1 * up, foe.df); this.dmgMon(foe, v, true); if (h <= v) this.credit(m); return true; }
      case 'shut': if (!foe || p.guard > 0 || far(m, p) > 3 || far(foe, p) > 3) return false; p.guard = up > 1 ? 10 : 7; return go('主人公の 守りが 上がった。', p.x, p.y, '✨');
      case 'root': if (!near || boss || foe.stop > 0) return false; foe.stop = up > 1 ? 6 : 4; return go(`${foe.n}は 動けない。`, foe.x, foe.y, '💫');
      case 'dice': { if (!near) return false; const n = this.ri(1, 6); go(`目は ${n}！`, foe.x, foe.y, '💢'); this.fx('snd', { n: 'dice' }); const h = foe.hp, v = this.roll(this.might(m) * (.4 + n * .35) * up, foe.df); this.dmgMon(foe, v, true); if (h <= v) this.credit(m); return true; }
      case 'mole': { if (foe || !(s.floor % 5)) return false; const n = Math.round((6 + s.floor * 3) * up); p.gold += n; return go(`${n}円 ほりだした。`, m.x, m.y, '🪙'); }
      case 'hush': { const l = s.mons.filter(o => !o.ally && !o.hide && !MON[o.id].boss && !(o.stop > 0) && far(o, m) <= 2 && this.sees(m, o)); if (!l.length) return false; for (const o of l) { o.stop = up > 1 ? 4 : 3; o.sleep = 0; } return go('まわりの敵が ぼうっとした。', m.x, m.y, '💫'); }
      case 'numb': { if (!near) return false; go('', foe.x, foe.y, '⚡'); const h = foe.hp, v = this.roll(this.might(m) * up, foe.df); this.dmgMon(foe, v, true); if (h <= v) this.credit(m); else if (!boss) foe.stop = Math.max(foe.stop || 0, 2); return true; }
      case 'dome': if (p.hp >= p.mhp * .7 || far(m, p) > 5) return false; this.daub(p, up > 1 ? 2 : 1, 6); return go('主人公の まわりに お花が さいた。', p.x, p.y, '✨');
      case 'switch': { if (p.hp >= p.mhp * .4 || !foe || far(foe, p) > 1 || far(m, p) > 5 || far(foe, m) <= 1 || this.ground(m) === 4) return false; [p.x, m.x] = [m.x, p.x]; [p.y, m.y] = [m.y, p.y]; p.root = 0; this.pf = null; return go('場所を かわってくれた。', p.x, p.y, '✨'); }
      case 'erase': if (p.hp >= p.mhp * .4 || !foe || p.veil > 0 || far(m, p) > 6) return false; p.veil = up > 1 ? 13 : 9; return go('主人公の すがたが 見えにくくなった。', p.x, p.y, '✨');
      case 'stretch': { if (!foe || far(foe, m) !== 2 || !aimed()) return false; go('', 0, 0); this.fx('shot', { x0: m.x, y0: m.y, x1: foe.x, y1: foe.y, e: 'おもち' }); const h = foe.hp, v = this.roll(this.might(m) * up, foe.df); this.dmgMon(foe, v, true); if (h <= v) this.credit(m); return true; }
      case 'spiny': { const l = s.mons.filter(o => !o.ally && !o.hide && far(o, m) <= 1 && this.clear(m, o)); if (!l.length) return false; go('', m.x, m.y, '💢'); for (const o of l) { const h = o.hp, v = this.roll(this.might(m) * .9 * up, o.df); this.dmgMon(o, v, true); if (h <= v) this.credit(m); if (s.over) return true; } return true; }
      case 'turbo': if (!foe || p.fast > 0 || far(m, p) > 6 || far(foe, p) > 3) return false; p.fast = up > 1 ? 12 : 8; p.slow = 0; return go('からだが軽い！', p.x, p.y, '✨');
      case 'cozy': if (p.hp >= p.mhp * .6 || p.regen > 0 || far(m, p) > 6) return false; p.regen = up > 1 ? 18 : 12; return go('からだが ぽかぽかしてきた。', p.x, p.y, '💚');
      case 'seal': if (!near || foe.soft) return false; foe.soft = 1; foe.df *= up > 1 ? .4 : .6; return go(`${foe.n}の守りが 弱くなった。`, foe.x, foe.y, 'ハンコ');
      case 'rewind': { if (p.hp >= p.mhp * .35 || far(m, p) > 6) return false; const n = Math.min(p.mhp - p.hp, Math.round(p.mhp * .35 * up)); p.hp += n; return go(`体力が${n}もどった。`, p.x, p.y, '💚'); }
      case 'sprinkle': { if (!aimed()) return false; go('', 0, 0); this.fx('shot', { x0: m.x, y0: m.y, x1: foe.x, y1: foe.y, e: '💧' }); this.fx('snd', { n: 'splash' }); this.daub(foe, up > 1 ? 1 : 0, 3); const h = foe.hp, v = this.roll(this.might(m) * .8 * up, foe.df); this.dmgMon(foe, v, true); if (h <= v) this.credit(m); return true; }
      case 'getup': if (m.hp >= m.mhp * .45) return false; m.hp = Math.min(m.mhp, m.hp + Math.ceil(m.mhp * .35 * up)); return go('ころんと おきあがって 元気になった。', m.x, m.y, '💚');
      case 'statue': if (!foe || boss || foe.stop > 0 || far(foe, m) > 3 || !this.sees(m, foe)) return false; foe.stop = up > 1 ? 6 : 4; foe.sleep = 0; return go(`${foe.n}は 動けない。`, foe.x, foe.y, '💫');
      case 'decoy': { if (!near) return false; go('', foe.x, foe.y, '💫'); const h = foe.hp, v = this.roll(this.might(m) * 1.1 * up, foe.df); this.dmgMon(foe, v, true); if (h <= v) this.credit(m); else if (!boss) foe.conf = Math.max(foe.conf || 0, 3); return true; }
      case 'row': { if (!near) return false; go('', foe.x, foe.y, '💢'); const h = foe.hp, v = this.roll(this.might(m) * (.9 + .3 * this.allies().length) * up, foe.df); this.dmgMon(foe, v, true); if (h <= v) this.credit(m); return true; }
      case 'bound': { if (!near) return false; go('', foe.x, foe.y, '💢'); const d = this.lineDir(m, foe), h = foe.hp, v = this.roll(this.might(m) * 1.1 * up, foe.df); this.dmgMon(foe, v, true); if (h <= v) this.credit(m); else if (!boss && d >= 0 && s.mons.includes(foe)) this.shove(foe, d, 3); return true; }
      case 'purse': { if (foe || p.gold < 200) return false; const n = Math.round(Math.min(p.gold * .04, 20 + s.floor * 3) * up); p.gold += n; return go(`お金が ${n}円 ふえた。`, p.x, p.y, '🪙'); }
      case 'merge': { if (!foe || (m.kn === s.floor && m.kc3 >= 3)) return false; if (m.kn !== s.floor) { m.kn = s.floor; m.kc3 = 0; } m.kc3++; const n = Math.round(4 * up); m.mhp += n; m.hp = Math.min(m.mhp, m.hp + n * 3); return go('むくっと 大きくなった。', m.x, m.y, '✨'); }
      case 'gale': { const l = s.mons.filter(o => !o.ally && !o.hide && !MON[o.id].boss && !(o.sleep > 0) && far(o, p) <= 1 && far(o, m) <= 5 && this.sees(m, o)); if (!l.length) return false; let n = 0; for (const o of l) { const d = this.lineDir(p, o); if (d >= 0) n += this.shove(o, d, up > 1 ? 5 : 3); } return n ? go('主人公の まわりの敵を ふきとばした。', p.x, p.y, '💨') : false; }
      case 'count': { if (!foe || near || far(foe, m) > 5) return false; const q = this.landing(m, foe); if (!q) return false; go('', 0, 0); m.x = q.x; m.y = q.y; this.fx('fx', { x: foe.x, y: foe.y, e: '💥' }); const h = foe.hp, v = this.roll(this.might(m) * 1.8 * up, foe.df); this.dmgMon(foe, v, true); if (h <= v) this.credit(m); return true; }
      case 'box': { if (!foe || p.hp >= p.mhp * .5 || p.guard > 0 || far(m, p) > 5) return false; p.guard = Math.round(9 * up); return go('守りが 上がった。', p.x, p.y, '✨'); }
      case 'wind': { if (!near) return false; go('', 0, 0); for (let i = 0; i < 2 && !s.over && s.mons.includes(foe); i++) { this.fx('bump', { u: m.u, x: foe.x, y: foe.y }); const h = foe.hp, v = this.roll(this.might(m) * .8 * up, foe.df); this.dmgMon(foe, v, true); if (h <= v) this.credit(m); } return true; }
      case 'bub': { if (!foe || p.bub || far(m, p) > 5) return false; p.bub = 1; return go('主人公を シャボン玉で つつんだ。', p.x, p.y, '✨'); }
      case 'lull': { const l = s.mons.filter(o => !o.ally && !o.hide && !MON[o.id].boss && !(o.sleep > 0) && far(o, m) <= 4 && this.sees(m, o)); if (!l.length) return false; for (const o of l) { o.sleep = up > 1 ? 6 : 4; o.zap = null; this.fx('fx', { x: o.x, y: o.y, e: '💤' }); } return go('敵が うとうと 眠った。', m.x, m.y, '✨'); }
      case 'smash': { const l = s.mons.filter(o => !o.ally && !o.hide && far(o, m) <= 1 && this.clear(m, o)); if (!l.length) return false; go('', 0, 0); this.fx('snd', { n: 'boom' }); for (const o of l) { if (s.over || !s.mons.includes(o)) continue; this.fx('fx', { x: o.x, y: o.y, e: '💥' }); const h = o.hp, v = this.roll(this.might(m) * 1.3 * up, o.df); this.dmgMon(o, v, true); if (h <= v) this.credit(m); } return true; }
      case 'block': { if (m.hp >= m.mhp / 2) return false; m.hp = Math.min(m.mhp, m.hp + Math.ceil(m.mhp * .4 * up)); return go('つみなおして 元気になった。', m.x, m.y, '💚'); }
      case 'cook': { if (foe || p.food >= 70) return false; const n = Math.round(8 * up); p.food += n; return go(`おなかが ${n} ふくれた。`, p.x, p.y, '💚'); }
      case 'pair': { if (!near || boss || foe.stop > 0) return false; foe.stop = up > 1 ? 4 : 3; foe.zap = null; return go(`${foe.n}は 動けない。`, foe.x, foe.y, '💢'); }
      case 'janken': { if (!near) return false; const w = this.ri(0, 2); go(['勝った！', 'あいこ！', 'まけちゃった…'][w], foe.x, foe.y, '💢'); const h = foe.hp, v = this.roll(this.might(m) * [1.9, 1.2, .7][w] * up, foe.df); this.dmgMon(foe, v, true); if (h <= v) this.credit(m); return true; }
      case 'beam': { const l = s.mons.filter(o => !o.ally && !o.hide && (o.x === m.x || o.y === m.y) && far(o, m) <= 5 && this.sees(m, o)); if (!l.length || !foe) return false; go('', 0, 0); for (const o of l) { if (s.over || !s.mons.includes(o)) continue; this.fx('fx', { x: o.x, y: o.y, e: '✨' }); const h = o.hp, v = this.roll(this.might(m) * .95 * up, o.df); this.dmgMon(o, v, true); if (h <= v) this.credit(m); } return true; }
      case 'dog': { const l = s.traps.filter(t => !t.seen && far(t, m) <= 4 && this.sees(m, t)); if (!l.length) return false; l.forEach(t => { t.seen = 1; }); return go('かくれたワナを 見つけた。', m.x, m.y, '✨'); }
    }
    return false;
  }
  allyTurn(m) {
    const s = this.s, p = s.p; let foe = null; if (m.tmp && !m.dash && !--m.tmp) { s.mons.splice(s.mons.indexOf(m), 1); if (m.eq) this.lay(this.make(m.eq), m.x, m.y); this.msg(`${m.n}は「またね！」と 言って 消えた。`); this.fx('fx', { x: m.x, y: m.y, e: '✨' }); return; }
    for (const o of s.mons) if (!o.ally && !o.hide && this.sees(m, o) && far(o, p) <= 7 && MON[o.id].ab !== 'flee' && !(o.sleep > 900) && (!foe || far(o, m) < far(foe, m))) foe = o;
    if (m.hp < m.mhp && this.r() < (this.perk('smile') ? .8 : .3)) m.hp++;
    if (m.eq === 'cscarf') m.hp = Math.min(m.mhp, m.hp + 1 + Math.floor(m.mhp / 60));
    if (m.eq === 'cboot' && !m.dash && this.r() < .35) { m.dash = 1; this.allyTurn(m); m.dash = 0; if (s.over || !s.mons.includes(m) || (foe && !s.mons.includes(foe))) return; }
    if (this.palSkill(m, foe)) return;
    if (foe && far(foe, m) <= 1 && this.clear(m, foe)) return this.duel(m, foe);
    const t = foe || p; if (!foe && far(m, p) <= 1) return;
    this.stepField(m, this.field(t.x, t.y), 1);
  }
  stepDir(m, d) { if (!this.canStep(m.x, m.y, d)) return false; const x = m.x + D[d][0], y = m.y + D[d][1]; if (this.mon(x, y) || (this.s.p.x === x && this.s.p.y === y)) return false; if (this.s.map[at(x, y)] === 4 && this.ground(m) !== 4 && MON[m.id].ab !== 'fire' && !(m.conf > 0)) return false; if (MON[m.id].ab === 'mole' && !m.ally && this.s.map[at(m.x, m.y)] === 1) this.s.map[at(m.x, m.y)] = 8; m.x = x; m.y = y; return true; }
  stepField(m, f, near) {
    const c = f[at(m.x, m.y)], o = [];
    for (let d = 0; d < 8; d++) if (this.canStep(m.x, m.y, d)) { const v = f[at(m.x + D[d][0], m.y + D[d][1])]; if (v >= 0 && (near ? v <= c : v >= c)) o.push([v * 2 + d % 2, d]); }
    o.sort((a, b) => near ? a[0] - b[0] : b[0] - a[0]);
    for (const [, d] of o) if (this.stepDir(m, d)) return true;
    return false;
  }
  flee(m) { if (!this.stepField(m, this.pf || (this.pf = this.field(this.s.p.x, this.s.p.y)), 0) && far(m, this.s.p) <= 1 && this.clear(m, this.s.p)) this.hitP(m); }
  drift(m) { const p = this.s.p, x = m.x + Math.sign(p.x - m.x), y = m.y + Math.sign(p.y - m.y); if (!this.mon(x, y) && !this.feat(x, y) && !(x === p.x && y === p.y)) { m.x = x; m.y = y; } else if (far(m, p) <= 1) { // 角ごしなら回りこむ
      if (!this.mon(p.x, m.y) && !this.feat(p.x, m.y) && p.x !== m.x && p.y !== m.y) m.x = p.x; } }
  wander(m) {
    if (MON[m.id].ab === 'wall' && !this.walk(m.x, m.y)) { const c = this.near(m.x, m.y); if (c) { m.x = c.x; m.y = c.y; } return; }
    if (!m.go || (m.x === m.go.x && m.y === m.go.y) || this.r() < .03) m.go = this.free(this.s);
    if (m.go) this.stepField(m, this.field(m.go.x, m.go.y), 1);
  }
  // ---- 自動で歩く ---- goal: (x,y)=>bool。次の1歩の方向を返す
  route(goal) { const d = this.path(goal); return d < 0 && this.s.map.includes(4) ? this.path(goal, 1) : d; } // ようがんは、ほかに道がないときだけ通る
  path(goal, hot) {
    const s = this.s, p = s.p, from = new Int8Array(W * H).fill(-1), q = [at(p.x, p.y)]; from[q[0]] = 8;
    for (let i = 0; i < q.length; i++) {
      const c = q[i], x = c % W, y = (c - x) / W;
      if (i && goal(x, y)) { let k = c, d; for (;;) { d = from[k]; const b = at(k % W - D[d][0], Math.floor(k / W) - D[d][1]); if (b === q[0]) return d; k = b; } }
      for (const d of [0, 2, 4, 6, 1, 3, 5, 7]) {
        const nx = x + D[d][0], ny = y + D[d][1], n = at(nx, ny);
        if (from[n] >= 0 || !s.seen[n] || !this.canStep(x, y, d)) continue;
        if (s.traps.some(t => t.seen && t.x === nx && t.y === ny)) continue;
        if (!hot && s.map[n] === 4) continue;
        const m = this.mon(nx, ny); if (m && !m.ally && !m.hide && this.visible(nx, ny)) continue;
        from[n] = d; q.push(n);
      }
    }
    return -1;
  }
  explore() { const d = this.tour(); return d < 0 && this.s.map.includes(4) ? this.tour(1) : d; }
  tour(hot) { // 見えている道具 → 宝箱 → まだ見ていない場所 の順
    const s = this.s, full = s.p.bag.length >= this.cap(), box = (x, y) => [0, 2, 4, 6].find(d => { const f = this.feat(x + D[d][0], y + D[d][1]); return f && f.k === 'chest' && s.seen[at(f.x, f.y)]; });
    if (!full) { const d = box(s.p.x, s.p.y); if (d !== undefined) return d; }
    const d = this.path((x, y) => s.items.some(i => i.x === x && i.y === y && !i.left && (i.gold || i.grave || i.medal || i.memo || i.sea || i.hid || !full)) || s.mons.some(m => m.hide && m.x === x && m.y === y && !full), hot); // ミミックも道具に見える
    if (d >= 0) return d;
    if (!full) { const c = this.path((x, y) => box(x, y) !== undefined, hot); if (c >= 0) return c; }
    return this.path((x, y) => [[0,1],[1,0],[0,-1],[-1,0]].some(([a, b]) => !s.seen[at(x + a, y + b)]), hot);
  }
  foes() { return this.s.mons.filter(m => !m.ally && !m.hide && this.visible(m.x, m.y)); }
}
// ちえの道場の1問をつくる。くじ運は なし(s.still)。同じ操作なら、いつも同じ結果になる
const TILE = { '#': 0, '.': 1, ':': 2, '~': 3, L: 4, w: 5, i: 7 };
function puzzle(q) {
  const g = new Game({ mode: 'easy', cls: q.cls, seed: 'dojo' }), s = g.s, w = q.map[0].length, h = q.map.length, X = Math.floor((W - w) / 2), Y = Math.floor((H - h) / 2);
  Object.assign(s, { floor: 4, still: 1, map: Array(W * H).fill(0), seen: Array(W * H).fill(1), rooms: [{ x: X + 1, y: Y + 1, w: w - 2, h: h - 2 }], mons: [], items: [], traps: [], feats: [], stairs: null, danger: null, twist: '', land: '', log: [], ft: 0, turn: 0 });
  s.p.bag = q.bag.map(([id, plus, n]) => { g.learn(id); return g.make(id, plus || 0, n); }); const at0 = t => { const i = s.p.bag.find(i => ITEM[i.id].t === t); return i ? i.u : 0; }; Object.assign(s.p, { w: at0('weapon'), sh: at0('shield'), rn: 0, face: 2, str: 4, mstr: 4, mp: 0, mmp: 20, ...q.p, mhp: q.p.hp });
  q.map.forEach((r, j) => [...r].forEach((c, i) => {
    const x = X + i, y = Y + j; s.map[at(x, y)] = Object.hasOwn(TILE, c) ? TILE[c] : 1; if (c === '@') { s.p.x = x; s.p.y = y; } if (c === '>') s.stairs = { x, y };
    if (Object.hasOwn(q.mons, c)) { const [id, o] = q.mons[c]; s.mons.push(g.spawn(id, x, y, { hide: 0, mhp: o.hp, hunt: 12, ...o })); }
  }));
  for (const [i, j, id, n] of q.items || []) { g.learn(id); s.items.push(Object.assign(g.make(id, 0, n), { x: X + i, y: Y + j })); } // 床の道具(つくった問題だけ)
  s.mark = { x: s.p.x, y: s.p.y, hp: s.p.hp, mp: s.p.mp, food: s.p.food }; g.look(); g.ev = []; s.log = []; return g;
}
const solved = (q, g) => !g.s.over && (q.goal === 'stairs' ? g.s.p.x === g.s.stairs.x && g.s.p.y === g.s.stairs.y : !g.s.mons.some(m => !m.ally));
// 図鑑の「れんしゅう」: その敵が出る階くらいの強さの主人公と、敵1匹だけの部屋。たたかわない相手は できない
const canDrill = id => Object.hasOwn(MON, id) && !MON[id].rare && !MON[id].egg && (!!MON[id].boss || MON[id].lo > 0 && MON[id].ab !== 'flee');
const DGEAR = [[6, 'bat', 'lid', 1], [12, 'hammer', 'wood', 2], [16, 'axe', 'iron', 3], [99, 'legend', 'lshd', 8]]; // [この階より上, 武器, たて, +いくつ]
const BGEAR = [[6, 'hammer', 'wood', 2], [12, 'axe', 'iron', 3], [16, 'legend', 'lshd', 3], [99, 'legend', 'lshd', 20]]; // 主が相手の時
const BSOFT = [.7, .45]; // 20階から先の主と手下は、れんしゅうでは [体力, 攻撃] を おさえる（本番は ひらめきや仲間も いるので）
const DMAP = ['###############', '#.............#', '#...#.....::..#', '#.........::..#', '#.@...A.......#', '#.............#', '#...#.....#...#', '#............>#', '###############'];
const BMAP = Array.from({ length: 17 }, (_, j) => Array.from({ length: 17 }, (_, i) => !i || !j || i > 15 || j > 15 || [4, 12].includes(i) && [4, 12].includes(j) ? '#' : i === 8 && j === 11 ? '@' : i === 15 && j === 15 ? '>' : '.').join('')); // 主の部屋と同じ形
const DRUG = { heal: 2, heal2: 2 }, softBoss = id => !!MON[id].boss && bossAt(id) > 19;
function drill(id, seed, drug) { // drug: 持っていく くすりの数（ボスめぐりで つぎの主へ もちこす分）
  const d = MON[id], boss = !!d.boss, g = new Game({ mode: 'normal', cls: 'hero', seed: 'drill' + seed }), s = g.s, p = s.p, X = boss ? 11 : 12, Y = boss ? 6 : 10, map = boss ? BMAP : DMAP; let f = boss ? bossAt(id) : Math.min(d.hi, d.lo + 2, 44); if (!boss && !(f % 5)) f += f < d.hi ? 1 : -1;
  Object.assign(s, { floor: Math.max(1, f), map: Array(W * H).fill(0), seen: Array(W * H).fill(1), rooms: [{ x: X + 1, y: Y + 1, w: map[0].length - 2, h: map.length - 2 }], mons: [], items: [], traps: [], feats: [], danger: null, twist: '', land: '', ft: 1, turn: 0 });
  map.forEach((r, j) => [...r].forEach((c, i) => { const x = X + i, y = Y + j; s.map[at(x, y)] = c === '#' ? 0 : c === ':' ? 5 : 1; if (c === '@') { p.x = x; p.y = y; } if (c === '>') s.stairs = { x, y }; }));
  for (let n = Math.round(f * 1.9); p.lv < n;) g.levelUp(); const [, w, sh, plus] = (boss ? BGEAR : DGEAR).find(a => f < a[0]), k = drug || (softBoss(id) ? { heal: 2, heal2: 4 } : f > 9 ? DRUG : { heal: 2 }), l = [[w, plus], [sh, plus], ['stone', 0, 15], ['otedama', 0, 5], ...Object.keys(DRUG).flatMap(i => Array.from({ length: k[i] || 0 }, () => [i]))];
  p.bag = l.map(a => { g.learn(a[0]); return g.make(...a); }); p.w = p.bag[0].u; p.sh = p.bag[1].u; p.hp = p.mhp; p.mp = p.mmp; p.face = boss ? 0 : 2;
  g.randItem = () => g.make('stone', 0, 3); // 落とす道具は 小石だけ（帰る巻物や ひらめきの巻物が出ると、れんしゅうに ならない）
  g.bossDown = m => { s.danger = null; s.mons = s.mons.filter(o => o.ally); g.fx('snd', { n: 'bosswin' }); g.fx('shake'); for (const [x, y] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) g.fx('fx', { x: m.x + x, y: m.y + y, e: '✨', big: x || y ? 0 : 1 }); }; // 階段・ひらめき・お話は 出さない
  if (softBoss(id)) { const mod = g.mod.bind(g); g.mod = (k, d) => k === 'foe' ? BSOFT : mod(k, d); }
  s.mons.push(boss ? g.spawn(id, X + 8, Y + 5, {}) : g.spawn(id, X + 6, Y + 4, { hide: 0, hunt: 12 })); s.mark = { x: p.x, y: p.y, hp: p.hp, mp: p.mp, food: p.food }; g.look(); g.ev = []; s.log = []; return g;
}
// ---- ちょこっと冒険 ---- 3つの階だけの、5分で終わる冒険。記録も保存もしない。地形は 種と えらんだ とびらだけで決まる
// foe=敵の数の増減 / item=落ちている道具の数の増減 / pow=敵の強さ / pt=むずかしさ(点数)
const MDOOR = {
  rich:   { n:'たからの とびら', s:'たから', d:'道具が たくさん。敵も 多い', pt:3, foe:3, item:4 },
  quiet:  { n:'しずかな とびら', s:'しずか', d:'敵が 少ない。道具は 落ちていない', pt:1, foe:-3, item:-9 },
  strong: { n:'つよい子の とびら', s:'つよい', d:'敵が 強い。そのかわり 大やくそうが 2つ ある', pt:3, foe:-1, pow:1.25, gift:['heal2', 'heal2'] },
  spring: { n:'いずみの とびら', s:'いずみ', d:'体力が ぜんぶ もどる いずみが ある。敵は 少し 多い', pt:2, foe:1, spring:1 },
  sleep:  { n:'ひるねの とびら', s:'ひるね', d:'敵は みんな ねむっている（3階の主は べつ）。でも 数は とても 多い', pt:2, foe:4, sleep:1 },
  friend: { n:'なかまの とびら', s:'なかま', d:'ポチの 友だちが 1匹 ついてくる（もう 3匹 いる時は、みんなの体力が ぜんぶ もどる）。敵は 多め', pt:2, foe:2, ally:1 },
};
// 職業ごとの [敵の強さ, はじめのレベル]。bot で、上手に遊ぶと 半分くらい やりとげられる所に 合わせた
const MPOW = { hero:[1.73, 8], ninja:[1.45, 8], mage:[1.6, 8], tamer:[1.48, 8], cook:[1.83, 8], bard:[1.8, 8], paint:[1.84, 8], trick:[1.83, 8] };
const MFOE = [['mouse', 'bat', 'mush', 'frog'], ['mush', 'bee', 'frog', 'ghost'], ['bee', 'ghost', 'scorp', 'bomb']];
// 今日の ちょこっと冒険: 日付だけで きまる 職業(8日で ひとまわり)と 地形の種
const miniDay = day => { const n = Math.floor(Date.parse(day + 'T00:00:00Z') / 864e5); return { cls: Object.keys(MPOW)[(n % 8 + 8) % 8], seed: 'day' + day.replace(/\D/g, ''), day }; };
const miniDoors = g => shuffled({ rs: hash(g.s.seed + ':doors:' + g.s.floor) }, Object.keys(MDOOR)).slice(0, 2);
const miniScore = s => { const win = !!(s.mini && s.mini.win), l = [['たおした数', s.kills, s.kills * 100], ['とびらの むずかしさ', s.mini.pt, s.mini.pt * 300]]; if (win) l.push(['やりとげた', '', 2000], ['のこり体力', s.p.hp, s.p.hp * 5], ['かかった手数', s.turn, Math.max(0, 500 - s.turn) * 5]); return { total: l.reduce((a, b) => a + b[2], 0), l }; };
function mini(cls, seed) {
  const g = new Game({ mode: 'normal', cls, seed: 'mini' + seed, ext: 11 }), s = g.s, p = s.p, c = CLS[cls], lv = MPOW[cls][1];
  s.mini = { win: 0, pt: 0, door: '' };
  p.lv = lv; p.ex = g.need(lv - 1); p.mhp += (lv - 1) * 5; p.hp = p.mhp; p.str += 2; p.mstr += 2; p.mmp = p.mp = Math.floor(c.mp[0] + c.mp[1] * (lv - 1));
  for (const [id, n] of [['heal'], ['heal'], ['heal2'], ['rice'], ['boom'], ['haste']].concat(cls === 'ninja' ? [['arrow', 25]] : cls === 'tamer' ? [['cookie'], ['cookie']] : [])) {
    const o = n && p.bag.find(i => i.id === id); if (o) o.n += n; else p.bag.push(g.make(id, 0, n));
    g.learn(id);
  }
  const w = g.item(p.w), sh = g.item(p.sh); if (w) w.plus += 3; if (sh) sh.plus += 3;
  g.bossDown = m => { // 階段・ひらめき・お話は 出さない。主を たおせば おわり
    s.danger = null; s.mons = s.mons.filter(o => o.ally); g.fx('snd', { n: 'bosswin' }); g.fx('shake');
    for (const [x, y] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) g.fx('fx', { x: m.x + x, y: m.y + y, e: '✨', big: x || y ? 0 : 1 });
    if (!s.over) { s.mini.win = 1; g.end('やりとげた', true); }
  };
  s.log = []; miniFloor(g, 1, ''); g.ev = []; return g;
}
function miniFloor(g, floor, door) { // 小さい階を作る。1・2階は 4つの部屋、3階は 入口・わきの部屋・主の部屋
  const s = g.s, p = s.p, d = MDOOR[door] || {}, allies = s.mons.filter(m => m.ally), r = { rs: hash(s.seed + ':mini:' + floor + ':' + door) };
  Object.assign(s, { floor, map: Array(W * H).fill(0), seen: Array(W * H).fill(0), rooms: [], mons: [], items: [], traps: [], feats: [], stairs: null, danger: null, ft: 0, twist: '', land: '', seek: null });
  s.mini.door = door; s.mini.pt += d.pt || 0; p.x = p.y = -1;
  const room = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) s.map[at(i, j)] = 1; const o = { x, y, w, h }; s.rooms.push(o); return o; };
  const line = (x0, y0, x1, y1) => { for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) if (!s.map[at(x, y)]) s.map[at(x, y)] = 2; };
  const across = (a, b) => { const m = b.x - 2, y0 = ri(r, a.y, a.y + a.h - 1), y1 = ri(r, b.y, b.y + b.h - 1); line(a.x + a.w, y0, m, y0); line(m, y0, m, y1); line(m, y1, b.x - 1, y1); };
  const down = (a, b) => { const m = b.y - 2, x0 = ri(r, a.x, a.x + a.w - 1), x1 = ri(r, b.x, b.x + b.w - 1); line(x0, a.y + a.h, x0, m); line(x0, m, x1, m); line(x1, m, x1, b.y - 1); };
  let start, boss;
  if (floor < 3) {
    const l = [0, 1, 2, 3].map(i => room(1 + i % 2 * 13 + ri(r, 1, 3), 1 + Math.floor(i / 2) * 10 + ri(r, 0, 2), ri(r, 5, 8), ri(r, 4, 6)));
    const links = [[across, 0, 1], [across, 2, 3], [down, 0, 2], [down, 1, 3]], skip = ri(r, 0, 3);
    links.forEach(([f, a, b], i) => { if (i !== skip) f(l[a], l[b]); });
    start = ri(r, 0, 3); s.stairs = g.free(r, 3 - start);
  } else {
    boss = room(16, ri(r, 3, 6), 11, 11); // 主の大わざは rooms[0] の中で起きる
    const a = room(2 + ri(r, 0, 2), 2 + ri(r, 0, 2), ri(r, 6, 8), ri(r, 5, 6)), b = room(2 + ri(r, 0, 2), 13 + ri(r, 0, 2), ri(r, 6, 8), ri(r, 4, 6));
    across(a, boss); down(a, b); start = 1;
  }
  Object.assign(p, g.free(r, start));
  const pow = MPOW[s.cls][0] * (d.pow || 1), strong = m => { m.hp = m.mhp = Math.round(m.hp * pow); m.at *= pow; return m; };
  const others = s.rooms.map((_, i) => i).filter(i => i !== start && !(boss && i === 0));
  if (boss) {
    const id = ri(r, 0, 1) ? 'b11' : 'b1', hp = Math.round(110 * pow), m = g.spawn(id, boss.x + 6, boss.y + 5, {});
    s.mons.push(Object.assign(m, { hp, mhp: hp, at: 13 * pow, df: 2 }));
  }
  for (let i = Math.max(1, (boss ? 3 : 4) + (d.foe || 0)); i > 0; i--) { const c = g.free(r, pick(r, others)); if (c) s.mons.push(strong(g.spawn(pick(r, MFOE[floor - 1]), c.x, c.y, { sleep: d.sleep ? 999 : 0, hide: 0 }))); }
  const put = id => { const c = g.free(r, boss ? pick(r, [start, 2]) : undefined); if (c) s.items.push(Object.assign(g.make(id, 0, id === 'arrow' ? 8 : 0), c)); };
  for (let i = Math.max(0, 3 + (d.item || 0)); i > 0; i--) put(pick(r, ['heal', 'heal', 'rice', 'boom', 'haste', 'flame', 'lull', 'arrow']));
  for (const id of d.gift || []) put(id);
  if (d.spring) { const o = s.rooms[start], x = o.x + 1 + (p.x === o.x + 1 ? 1 : 0), y = o.y + 1; if (!(s.stairs && s.stairs.x === x && s.stairs.y === y) && !g.mon(x, y)) { s.items = s.items.filter(i => i.x !== x || i.y !== y); if (p.x !== x || p.y !== y) s.feats.push({ k: 'spring', x, y }); } }
  for (const a of allies) { const c = g.near(p.x, p.y); if (c) { Object.assign(a, c, { sleep: 0, conf: 0, stop: 0 }); a.hp = Math.min(a.mhp, a.hp + Math.ceil(a.mhp / 3)); s.mons.push(a); } }
  if (d.ally && g.allies().length > 2) g.allies().forEach(a => { a.hp = a.mhp; });
  else if (d.ally) { const c = g.near(p.x, p.y); if (c) { s.mons.push(g.spawn('dog', c.x, c.y, { ally: 1, hp: 50, mhp: 50, at: 12, df: 3 })); } }
  if (s.cls === 'mage' && floor > 1) p.bag.forEach(i => { if (ITEM[i.id].t === 'wand') i.n++; });
  g.msg(floor === 3 ? `3階。この奥に「${s.mons.find(m => MON[m.id].boss).n}」が いる！` : `${floor}階についた。`);
  s.mark = { x: p.x, y: p.y, hp: p.hp, mp: p.mp, food: p.food }; g.fx('floor'); g.look();
}
const api = { Game, puzzle, canDrill, drill, softBoss, solved, mini, miniDay, miniDoors, miniScore, MDOOR, W, H, D, BAG, hash, far };
root.Dungeon = api;
if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
