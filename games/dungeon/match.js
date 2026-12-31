// 我が家ダンジョン: なかま うでくらべの 計算(画面なし)。冒険のセーブや記録には さわらない
(function (root) {
'use strict';
const { MON } = root.DungeonData || require('./data.js');
const MOVE = { a: 'たたかう', c: 'ちからをためる', g: 'まもる' }; // たたかう＞ためる＞まもる＞たたかう。まもるは つづけて出せない(相手も同じ)
// とくぎは 5系統。敵のときの特技(ab)で決まり、どれにも入らない子は「ちからわざ」
const KIND = {
  heal:   { n:'ひとやすみ', d:'体力を 半分ぶん 回復', ab:['heal','retreat','getup','flock','rewind','cozy','cook','hunger','block','merge','purse','mole','dome','glow','split','nest','sweep'] },
  shot:   { n:'とびどうぐ', d:'まもりを こえて 当てる', ab:['shoot','fire','toss','kite','magic','spark','beam','freeze','copy','count','sprinkle','dash','jump','gale','mpeat','magnet','steam','pull'] },
  stun:   { n:'うとうと', d:'相手を 1回 休ませて 小こうげき', ab:['sleep','poison','pinch','root','lull','hush','numb','statue','seal','alarm','weaken','trick','janken','pair','steal','turbo','cheer','pack'] },
  shield: { n:'かんぺき まもり', d:'うけずに はね返し、力も たまる', ab:['cover','shut','box','bub','curl','switch','erase','mirror','wall','decoy','lurk','spiny','slippy','stretch','row','mimic'] },
  power:  { n:'ちからわざ', d:'強い こうげき（まもられると半分）', ab:[] },
};
const kindOf = id => { const d = MON[id] || {}; return Object.keys(KIND).find(k => KIND[k].ab.includes(d.ab)) || 'power'; };
const KUSE = {
  atk: { n:'すぐ たたきに くる', w:{ a:6, c:2, g:2 } },
  chg: { n:'ためるのが すき', w:{ a:2, c:6, g:2 } },
  grd: { n:'まもりが かたい', w:{ a:2, c:2, g:6 } },
  any: { n:'きまぐれ', w:{ a:1, c:1, g:1 } },
  seq: { n:'ためる→たたく→まもる の じゅんばん' },
  copy:{ n:'前の手を まねる', more:'（最初と とくぎの後は「たたかう」）' },
};
// k=相手の強さ / see=手がかりが はっきり見える割合。自動対戦で合わせた値(batch32.test.js)
const STAGES = [
  { n:'ほこり団', k:.9, see:1,  foes:[['dust','atk'], ['mouse','chg'], ['bug','grd']] },
  { n:'台所の 3人組', k:1, see:1,  foes:[['mouse','atk'], ['frog','seq'], ['kettle','chg']] },
  { n:'せんたく日和', k:1.12,  see:.9, foes:[['bat','any'], ['crab','grd'], ['soap','copy']] },
  { n:'おもちゃ箱', k:1.26,  see:.75, foes:[['ball','atk'], ['koro','seq'], ['doll','grd']] },
  { n:'にわの あらし', k:1.45,see:.65, foes:[['bee','atk'], ['asagao','grd'], ['mole','copy']] },
  { n:'つくえの 上', k:1.57,see:.55, foes:[['eraser','copy'], ['stamp','chg'], ['crayon','any']] },
  { n:'おやすみ前', k:1.66,see:.5, foes:[['owl','seq'], ['sheep','grd'], ['orgel','chg']] },
  { n:'屋根裏の 力じまん', k:1.76, see:.45, foes:[['golem','grd'], ['oni','atk'], ['dragon','chg']] },
];
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
function rnd(m) { let t = m.rng = (m.rng + 0x6D2B79F5) >>> 0; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }
// 今日の相手: 日付だけで決まる(だれでも同じ組)
function daily(date) {
  const r = { rng: hash('match-' + date) }, pool = [...new Set(STAGES.flatMap(s => s.foes.map(f => f[0])))], keys = Object.keys(KUSE);
  const foes = [0, 1, 2].map(() => [pool.splice(Math.floor(rnd(r) * pool.length), 1)[0], keys[Math.floor(rnd(r) * keys.length)]]);
  return { n:'今日の相手', k:1.25, see:.6, foes };
}
// 体つき: 敵の体力と力のつり合いで 3つ。仲間は レベル30まで 少しずつ強くなる
function fighter(id, mul, kuse) {
  const d = MON[id], r = d.hp / d.at, [hp, atk] = r >= 3 ? [46, 9] : r <= 2.4 ? [35, 11.5] : [40, 10];
  return { id, hp: Math.round(hp * mul), mhp: Math.round(hp * mul), atk: atk * mul, ch: false, gd: false, used: false, kuse: kuse || '', step: 0 };
}
const lvMul = lv => 1 + (Math.max(1, Math.min(30, Math.floor(Number(lv)) || 1)) - 1) * .007;
function start(team, pals, foe, seed) {
  const m = { me: team.map(id => fighter(id, lvMul((pals || {})[id]))), foe: foe.foes.map(([id, k]) => fighter(id, foe.k, k)), see: foe.see, i: 0, j: 0, turn: 0, prev: '', rng: hash(seed), over: '', log: [] };
  think(m); return m;
}
// その子が いま出せる手か(味方も 相手も 同じ決まり)。'a' は いつでも出せる
function can(u, x) { return x === 'a' || x === 'c' && !u.ch || x === 'g' && !u.gd || x === 's' && !u.used && !(kindOf(u.id) === 'heal' && u.hp >= u.mhp); }
// 相手の次の手を先に決めて、手がかり(ありうる手の一覧。かならず本当の手が入る)を作る
function think(m) {
  const f = m.foe[m.j], ok = ['a', 'c', 'g'].filter(x => can(f, x));
  let y;
  if (f.kuse === 'seq') y = ['c', 'a', 'g'][f.step++ % 3];
  else if (f.kuse === 'copy') y = m.prev || 'a';
  else { const w = KUSE[f.kuse].w; let n = rnd(m) * ok.reduce((a, x) => a + w[x], 0); y = ok.find(x => (n -= w[x]) < 0) || ok[0]; }
  if (!ok.includes(y)) y = 'a';
  m.next = y;
  if (rnd(m) < m.see) m.hint = [y];
  else { const l = ok.filter(x => x !== y), o = l[Math.floor(rnd(m) * l.length)]; m.hint = ok.filter(x => x === y || x === o); }
}
const CLUE = { a:'こぶしを にぎった。たたいて きそう！', c:'大きく 息を すった。ためそうだ', g:'ぎゅっと ちぢこまった。まもりそうだ', ac:'前のめりに なった。「たたく」か「ためる」', ag:'こちらを じっと 見ている。「たたく」か「まもる」', cg:'うしろへ 下がった。「ためる」か「まもる」' };
const clue = m => CLUE[m.hint.join('')];
// 1ターン。x = 'a' 'c' 'g' 's'(とくぎ)。できない手は 何もしない
function act(m, x) {
  if (m.over || !['a', 'c', 'g', 's'].includes(x)) return false;
  const p = m.me[m.i], f = m.foe[m.j], y = m.next;
  if (!can(p, x)) return false;
  const pn = MON[p.id].n, fn = MON[f.id].n, log = [];
  const pow = u => u.atk * (u.ch ? 2.5 : 1);
  const hit = (to, v, text) => { const n = Math.max(1, Math.round(v * (.9 + rnd(m) * .2))); to.hp = Math.max(0, to.hp - n); log.push(`${text} ${n}ダメージ`); };
  const swing = (u, v, un, vn, vm) => { // u が たたく。v の手が vm
    const n = pow(u), big = u.ch; u.ch = false;
    if (vm === 'g') { hit(v, n * (big ? .15 : .25), `${vn}は まもった！`); if (!v.hp) return; /* たおれたら おかえしは しない */ if (big) hit(u, n * .6, `はね返した！ ${un}に`); else hit(u, v.atk * .7, `${vn}の おかえし！`); }
    else hit(v, n * (vm === 'c' ? 1.5 : 1), `${un}の ${big ? 'ためた こうげき！' : 'こうげき！'}${vm === 'c' ? 'すきあり！' : ''}`);
  };
  const charge = (u, n) => { u.ch = true; log.push(`${n}は 力を ためた`); };
  if (x === 's') {
    const k = kindOf(p.id); p.used = true; log.push(`${pn}の とくぎ「${KIND[k].n}」！`);
    if (k === 'shield') { if (y === 'a') { const n = pow(f); f.ch = false; hit(f, n * .6, 'はね返した！'); } else if (y === 'c') charge(f, fn); p.ch = true; }
    else if (k === 'stun') { f.ch = false; log.push(`${fn}は うとうとして 動けない`); hit(f, p.atk * .8, `${pn}の こうげき！`); }
    else {
      if (k === 'heal') { const n = Math.min(p.mhp - p.hp, Math.round(p.mhp * .5)); p.hp += n; log.push(`体力が ${n} もどった`); }
      else if (k === 'shot') hit(f, p.atk * 1.7, 'ねらって 当てた！');
      else { hit(f, p.atk * 2.2 * (p.ch ? 1.6 : 1) * (y === 'g' ? .5 : 1), 'どーん！'); p.ch = false; }
      if (f.hp && y === 'a') swing(f, p, fn, pn, ''); else if (f.hp && y === 'c') charge(f, fn);
    }
  }
  else if (x === 'a' && y === 'a') { swing(p, f, pn, fn, 'a'); swing(f, p, fn, pn, 'a'); }
  else if (x === 'a') { swing(p, f, pn, fn, y); if (y === 'c' && f.hp) charge(f, fn); }
  else if (y === 'a') { swing(f, p, fn, pn, x); if (x === 'c') charge(p, pn); }
  else {
    if (x === 'c') charge(p, pn); if (y === 'c') charge(f, fn);
    if (x === 'g' && y === 'g') log.push('おたがいに まもって、にらめっこ');
  }
  p.gd = x === 'g'; f.gd = y === 'g' && !(x === 's' && kindOf(p.id) === 'stun');
  m.prev = x === 's' ? 'a' : x; m.turn++;
  if (m.turn > 10) { const n = (m.turn - 10) * 3; p.hp = Math.max(0, p.hp - n); f.hp = Math.max(0, f.hp - n); log.push(`へとへと！ ふたりとも ${n}ダメージ`); }
  const down = !f.hp, lost = !p.hp;
  if (down) { log.push(`${fn}は まいった！`); m.j++; m.turn = 0; m.prev = ''; if (!lost) p.hp = Math.min(p.mhp, p.hp + Math.round(p.mhp * .2)); }
  if (lost) { log.push(`${pn}は ひとやすみ`); m.i++; m.turn = 0; m.prev = ''; }
  const a = m.i >= m.me.length, b = m.j >= m.foe.length;
  if (a || b) m.over = a && b ? 'draw' : b ? 'win' : 'lose'; else think(m);
  m.log = log; return true;
}
root.DungeonMatch = { MOVE, KIND, KUSE, STAGES, kindOf, fighter, daily, start, can, act, clue };
if (typeof module !== 'undefined') module.exports = root.DungeonMatch;
})(typeof window !== 'undefined' ? window : globalThis);
