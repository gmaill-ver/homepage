// ぼうけん 絵日記: 記録から 文と 絵の材料を 作る。ui.js(描くだけ)と テスト(node)で使う
(function (root) {
'use strict';
const { MON, CLS } = root.DungeonData || require('./data.js');
const KEEP = 60, WORD = 20;
const STAMP = [{ id: 'star', e: '🌟', n: 'ほし' }, { id: 'gift', e: '🎁', n: 'たからばこ' }, { id: 'cat', e: '🐱', n: 'ねこ' }, { id: 'dog', e: '🐶', n: 'いぬ' }, { id: 'frog', e: '🐸', n: 'かえる' }, { id: 'rice', e: '🍙', n: 'おにぎり' }];
const ZONE = ['床下', '台所の裏', '屋根裏', 'うらの我が家', 'ゆめの我が家', 'おもいでの我が家', 'これからの我が家'];
const zone = f => f > 40 ? 6 : f > 30 ? 5 : f > 20 ? 4 : f > 15 ? 3 : f > 10 ? 2 : f > 5 ? 1 : 0;
const WHERE = { normal: 'ふつうの冒険', easy: 'やさしい冒険', daily: '今日のダンジョン', ura: 'うらの冒険', week: '今週のとくべつ', month: '今月のとくべつ' };
const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const ids = (v, n) => [...new Set(Array.isArray(v) ? v : [])].filter(k => typeof k === 'string' && Object.hasOwn(MON, k)).slice(0, n);
const int = (v, max) => Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0;
const word = v => typeof v === 'string' ? [...v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim()].slice(0, WORD).join('').trim() : '';
function clean(v) { // 1件分。m がある = 冒険の材料がある(昔の履歴には ない)
  v = obj(v); const o = {};
  if (v.m) Object.assign(o, { m: 1, p: ids(v.p, 12), f: ids(v.f, 60), b: ids(v.b, 20), n: int(v.n, 999) });
  if (word(v.word)) o.word = word(v.word);
  if (STAMP.some(s => s.id === v.stamp)) o.stamp = v.stamp;
  return o;
}
// 冒険がおわった時の材料。seen = この冒険を 記録する前の 図鑑の met(図鑑が まだ わからない時は null。「はじめて」を 書かない)
// p は おわった時に いる仲間だけ。pals には 途中で たおれた子も 残るので、「はじめて」から 除くのにだけ 使う
function material(s, seen) {
  s = obj(s); const met = obj(s.met), p = [...new Set((Array.isArray(s.mons) ? s.mons : []).filter(m => m && m.ally).map(m => m.id))], had = [...p, ...Object.keys(obj(s.pals))], old = obj(seen), b = Object.keys(met).filter(k => Object.hasOwn(MON, k) && MON[k].boss && met[k] > 1);
  return clean({ m: 1, p, b, f: seen === null ? [] : Object.keys(met).filter(k => !old[k] && !had.includes(k) && !b.includes(k)), n: s.friends });
}
// 履歴に ある冒険の分だけ、新しい順に 60件まで のこす(list は 新しい順の id)
function prune(book, list) { const o = {}; book = obj(book); for (const id of list.slice(0, KEEP)) if (Object.hasOwn(book, id)) { const v = clean(book[id]); if (Object.keys(v).length) o[id] = v; } return o; }
const hash = s => { let n = 2166136261; for (const c of String(s)) n = Math.imul(n ^ c.charCodeAt(0), 16777619) >>> 0; return n; };
const names = (l, many) => l.length > 3 ? l.slice(0, 3).map(k => MON[k].n).join('、') + many : l.length === 3 ? l.map(k => MON[k].n).join('、') : l.map(k => MON[k].n).join('と ');
const dateOf = at => { if (!(at > 0)) return ''; const d = new Date(at + 9 * 36e5); return Number.isNaN(d.getTime()) ? '' : `${d.getUTCMonth() + 1}月${d.getUTCDate()}日、`; };
// 文は 3〜5つ。本当に あったことだけ。言い回しは 記録の id で 決まる(開くたびに 変わらない)
function story(r, v) {
  const m = clean(v), key = `${r.id || r.at}`, pick = (slot, l) => l[hash(key + ':' + slot) % l.length];
  const job = (CLS[r.cls] || CLS.hero).n, w = (WHERE[r.mode] || WHERE.normal) + (r.practice ? '（練習）' : ''), date = dateOf(r.at), floor = int(r.floor, 999), kills = int(r.kills, 99999), pals = m.p || [], who = pals.length ? names(pals, 'たち') : '';
  const out = [pick('open', [`${date}${job}に なって「${w}」へ 出かけた。`, `${date}${job}で「${w}」に ちょうせんした。`, `${date}${job}の すがたで「${w}」を ぼうけんした。`])];
  if (!floor) out.push('この日の ぼうけんを 日記に のこした。');
  else if (floor === (r.mode === 'ura' ? 16 : 1)) out.push(who ? pick('deep', [`${who}と いっしょに、${floor}階を たんけんした。`, `${who}と なかよく、${floor}階を たんけんした。`]) : pick('deep', [`${floor}階を たんけんした。`, `この日は ${floor}階を 歩いて まわった。`])); // 出発の階の まま
  else out.push(who ? pick('deep', [`${who}と いっしょに、${floor}階まで 進んだ。`, `${who}と 力を 合わせて、${floor}階まで 進んだ。`]) : pick('deep', [`いちばん 深い所は ${floor}階だった。`, `${floor}階まで たんけんした。`, `がんばって ${floor}階まで 進んだ。`]));
  const did = [], boss = m.b || [], first = m.f || [];
  if (boss.length > 2) did.push(`${MON[boss[0]].n}など、主を ${boss.length}体も たおした！`);
  else if (boss.length) did.push(pick('boss', [`主の ${names(boss)}を たおした！`, `${names(boss)}との 勝負に かった！`]));
  else if (r.clear) did.push('大魔王を たおして、我が家に 平和を とりもどした！');
  if (m.n) did.push(pick('friend', [`新しい 仲間が ${m.n}匹 できた！`, `この冒険で、仲間が ${m.n}匹 ふえた。`]));
  if (first.length > 2) did.push(`${MON[first[0]].n}など、はじめての 相手 ${first.length}しゅるいに 会った。`);
  else if (first.length) did.push(pick('first', [`はじめて ${names(first)}に 会った。`, `${names(first)}に はじめて 出会った。`]));
  if (kills === 1) did.push('敵を 1匹 たおした。');
  else if (kills) did.push(pick('kill', [`敵は ${kills}匹 たおした。`, `ぜんぶで ${kills}匹の 敵を たおした。`]));
  out.push(...did.slice(0, 2));
  const cause = typeof r.cause === 'string' ? r.cause : '', foe = cause.endsWith('にやられた') ? cause.slice(0, -5) : '';
  out.push(r.alive && r.clear ? pick('end', ['さいごは ダンジョンを 制覇して、ぶじに 我が家へ 帰ってきた！', '大せいこうで、むねを はって 我が家へ 帰った！'])
    : r.alive ? pick('end', ['さいごは ぶじに 我が家へ 帰ってきたよ！', 'ぶじに 帰れて よかったね！', 'さいごは 元気に 帰って「ただいま」が 言えた！'])
    : cause.startsWith('あきらめて') ? pick('end', ['さいごは とちゅうで 帰ったけれど、また 行けば だいじょうぶ！', 'ここで おしまいに したけれど、つぎの 冒険が まっている！'])
    : foe === 'くうふく' ? pick('end', ['さいごは おなかが すいて たおれたけれど、つぎは きっと だいじょうぶ！', 'さいごは はらぺこで たおれたけれど、よく がんばった！'])
    : foe ? pick('end', [`さいごは ${foe}に やられたけれど、よく がんばった！`, `さいごは ${foe}に やられた…でも、つぎは きっと もっと 行ける！`, `${foe}に やられて おしまい。それでも、りっぱな ぼうけんだった！`])
    : pick('end', ['さいごは たおれたけれど、よく がんばった！', 'この冒険は ここまで。また 行こうね！']));
  return out;
}
// 絵の材料: 背景(階の場所)と、ならべる子(じぶん・仲間・会った敵)
function picture(r, v) {
  const m = clean(v), cause = typeof r.cause === 'string' ? r.cause.replace('きらきら', '') : '', lost = Object.keys(MON).find(k => cause === MON[k].n + 'にやられた');
  const pals = (m.p || []).slice(0, 3), foes = [...new Set([...(m.b || []), lost, ...(m.f || [])].filter(k => k && !pals.includes(k)))].slice(0, 3), z = zone(int(r.floor, 999)), list = l => l.map(k => MON[k].n).join('、');
  return { z, me: r.avatar || '🧑', pals: pals.map(k => MON[k].e), foes: foes.map(k => MON[k].e), label: `絵日記の絵。ばしょは ${ZONE[z]}。じぶん${pals.length ? `と、仲間の ${list(pals)}` : ''}${foes.length ? `と、会った ${list(foes)}` : ''}が ならんでいる。` };
}
const api = { KEEP, WORD, STAMP, word, clean, material, prune, story, picture };
if (typeof module !== 'undefined') module.exports = api; else root.DungeonNikki = api;
})(this);
