// ことばで さがす: 遊び方・見つけた敵と道具・覚えたじゅもん・職業から 言葉で さがす。ui.js とテスト(node)で使う
(function (root) {
'use strict';
const MAX = 20; // 一度に 出す数
const SUGGEST = ['ボス', '仲間', 'じゅもん', '宝箱', 'おにぎり']; // 何も ない時の おすすめ(遊び方に 必ずある言葉)
// 子どもの 言い方 → 本当に 出てくる 言葉
const SAY = { 'ごはん': ['おにぎり', '食べもの', '食べる'], 'くうふく': ['おにぎり', '食べもの'], 'おなか': ['おにぎり', '食べもの'], 'いし': ['石'], 'しぬ': ['たおれ'], 'しんだ': ['たおれ'], 'まけた': ['たおれ'], 'まける': ['たおれ'], 'やられた': ['たおれ'],
  'かいふく': ['回復', 'やくそう', '体力'], 'なおす': ['回復', 'やくそう', '体力'], 'なおし': ['回復', 'やくそう', '体力'], 'おかね': ['お金'], 'ぼす': ['主'], 'さかな': ['つり'], '魚': ['つり'], 'ともだち': ['仲間'], 'ぺっと': ['仲間'],
  'ぼうぐ': ['装備', 'たて'], 'まほう': ['じゅもん'], 'わざ': ['じゅもん'], 'せーぶ': ['続き'], 'ほぞん': ['続き'], 'まっぷ': ['地図'], 'げーむ': ['あそび小屋'], 'てがみ': ['ゆうびんポスト'], 'にげる': ['逃げ'],
  '盾': ['たて'], '罠': ['わな'], '犬': ['ポチ'], 'いぬ': ['ポチ'], '薬': ['やくそう'], 'くすり': ['やくそう'], 'ねむり': ['眠'], '眠り': ['ねむり', '眠'], '雷': ['かみなり'], '店': ['おみせ'], 'おみせ': ['店'], 'けん': ['剣'],
  'ねる': ['眠'], 'ゆみ': ['矢'], 'ぶき': ['装備', '武器'], 'かいもの': ['お買い物', 'おみせ'], 'いえ': ['我が家'], 'ゆうしゃ': ['せんし'], 'まおう': ['大魔王'], 'ちず': ['地図'], 'やじるし': ['矢印'], 'つづき': ['続き'], 'やめる': ['やめ', '続き'], 'きろく': ['記録'], 'かぞく': ['家族'], 'けんか': ['たたか'], 'あそぶ': ['遊', 'あそび'], 'ほのお': ['炎'], 'すうどく': ['ナンプレ'], '数独': ['ナンプレ'] };
// 遊び方の 題に 使う 漢字の よみ(長い ものから 置きかえる)
const YOMI = [['絵日記', 'えにっき'], ['巻物', 'まきもの'], ['指輪', 'ゆびわ'], ['階段', 'かいだん'], ['体力', 'たいりょく'], ['鍛冶屋', 'かじや'], ['順番', 'じゅんばん'], ['道具', 'どうぐ'], ['正体', 'しょうたい'], ['装備', 'そうび'], ['長押', 'ながお'], ['職業', 'しょくぎょう'], ['拍子', 'びょうし'], ['仲間', 'なかま'], ['宝箱', 'たからばこ'], ['部屋', 'へや'], ['地形', 'ちけい'], ['旅人', 'たびびと'], ['季節', 'きせつ'], ['冒険', 'ぼうけん'], ['種類', 'しゅるい'], ['小屋', 'ごや'], ['今日', 'きょう'], ['今週', 'こんしゅう'], ['今月', 'こんげつ'], ['図鑑', 'ずかん'], ['道場', 'どうじょう'], ['問題', 'もんだい'], ['工房', 'こうぼう'], ['宿屋', 'やどや'],
  ['遊', 'あそ'], ['歩', 'ある'], ['困', 'こま'], ['草', 'くさ'], ['杖', 'つえ'], ['敵', 'てき'], ['床', 'ゆか'], ['子', 'こ'], ['中', 'なか'], ['本', 'ほん'], ['水', 'みず'], ['砂', 'すな'], ['村', 'むら'], ['畑', 'はたけ'], ['占', 'うらな']];
const ONE = c => c.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, k => String.fromCharCode(k.charCodeAt(0) - 96)).replace(/[\s\u2010-\u2015\u2212\u30fc~\u301c-]/g, '');
// そろえた 文字と、もとの 文字の 場所(強調するため)
function fold(s) { let t = ''; const at = []; for (const m of String(s || '').matchAll(/[^][\u3099\u309a\uff9e\uff9f]*/gu)) { const c = ONE(m[0]); for (let i = 0; i < c.length; i++) at.push([m.index, m.index + m[0].length]); t += c; } return { t, at }; }
const norm = s => fold(s).t;
const terms = q => [...new Set(String(q || '').slice(0, 60).split(/\s+/).map(norm).filter(Boolean))].slice(0, 5);
const SAYS = new Map(Object.entries(SAY).map(([k, l]) => [norm(k), l.map(norm)]));
const alts = t => [...new Set([t, ...(SAYS.get(t) || []), ...YOMI.filter(y => t.length > 1 && norm(y[1]) === t).map(y => norm(y[0]))])];
const yomi = s => YOMI.reduce((a, [k, y]) => a.split(k).join(y), s);
// さがす対象。found = { met: 敵の id, got: 道具の id, spell: じゅもんの id, jobs: [{ id, ok, note }] }。見つけていないものは 入れない
function index(data, found) {
  const { HELP = [], MON = {}, ITEM = {}, SPELL = {}, CLS = {}, TYPE = {}, ABN = {} } = data, out = [], own = (o, id) => Object.hasOwn(o, id);
  // n・y=名前(と よみ) k=種類の 名前 b=説明 c=章の 名前
  const add = (kind, id, e, name, label, text, chap) => { const k = chap ? '' : label; out.push({ kind, id, e, name, label, text, n: norm(name), y: norm(yomi(name)), k: norm(k), b: norm(text), c: norm(chap ? `${chap} ${yomi(chap)}` : ''), raw: [name, yomi(name), k, text, chap || ''] }); };
  HELP.forEach((c, i) => c[3].forEach(([a, b], j) => add('help', `${i}-${j}`, c[0], a, `遊び方・${c[1]}`, b, c[1])));
  for (const id of new Set(found.met || [])) if (own(MON, id)) add('foe', id, MON[id].e, MON[id].n, MON[id].boss ? 'モンスター・ボス' : 'モンスター', MON[id].d || '');
  for (const id of new Set(found.got || [])) if (own(ITEM, id) && own(TYPE, ITEM[id].t)) { const d = ITEM[id]; add('item', id, d.e, d.n, `道具・${TYPE[d.t]}`, d.d || [`${TYPE[d.t]}・強さ ${d.v}`, ...(d.ab || []).map(a => ABN[a])].join('・')); }
  for (const id of new Set(found.spell || [])) if (own(SPELL, id)) add('spell', id, '✦', SPELL[id].n, 'じゅもん', SPELL[id].d);
  for (const j of found.jobs || []) if (own(CLS, j.id)) { const c = CLS[j.id]; add('job', j.id, j.ok ? c.e : '🔒', c.n, '職業', j.ok ? c.d : j.note); }
  return out;
}
// 言葉の 切れ目から 始まるか(「けん」が「たんけん」の 途中、のような当たりは 後ろにする)
const script = c => /[ぁ-ゖ]/.test(c) ? 1 : /[ァ-ヺーｦ-ﾟ]/.test(c) ? 2 : /[々一-龠]/.test(c) ? 3 : /[\p{L}\p{N}]/u.test(c) ? 4 : 0;
const head = (raw, words) => raw.some(s => { const f = fold(s); return words.some(w => { for (let i = f.t.indexOf(w); i >= 0; i = f.t.indexOf(w, i + 1)) { const o = f.at[i][0]; if (!o || 'のとやを'.includes(s[o - 1]) || !script(s[o - 1]) || script(s[o - 1]) !== script(s[o])) return true; } return false; }); });
// 2語なら どちらも ある物。名前 → 種類 → 説明 → 章の名前 の順。言いかえで 合った物は あと
function find(list, q) {
  const ts = terms(q), as = ts.map(alts), hits = [];
  if (ts.length) list.forEach((it, i) => {
    const where = [a => it.n.includes(a) || it.y.includes(a), a => it.k.includes(a), a => it.b.includes(a), a => it.c.includes(a)], rank = l => where.findIndex(f => l.some(f)), ranks = as.map(rank);
    if (ranks.includes(-1)) return;
    hits.push({ it, i, mid: ts.every((t, j) => t.length > 2 || head(it.raw, as[j])) ? 0 : 1, tier: Math.max(...ranks), syn: ts.every(t => rank([t]) >= 0) ? 0 : 1, same: ts.length === 1 && it.n === ts[0] ? 0 : 1 });
  });
  hits.sort((a, b) => a.mid - b.mid || a.tier - b.tier || a.syn - b.syn || a.same - b.same || a.i - b.i);
  return { total: hits.length, words: as.flat(), list: hits.slice(0, MAX).map(x => x.it) };
}
// [[文字, 強調するか]]。len を わたすと、合った所の 前後だけに する
function parts(text, words, len) {
  const s = String(text || ''), f = fold(s), r = [];
  for (const w of words) if (w) for (let i = f.t.indexOf(w); i >= 0; i = f.t.indexOf(w, i + w.length)) r.push([f.at[i][0], f.at[i + w.length - 1][1]]);
  r.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  let from = 0, to = s.length; if (len && s.length > len) { from = Math.max(0, Math.min((r[0] ? r[0][0] : 0) - 12, s.length - len)); to = from + len; if (/[\udc00-\udfff]/.test(s[from])) from++; if (/[\ud800-\udbff]/.test(s[to - 1])) to--; }
  const out = from ? [['…', false]] : []; let p = from;
  for (const [a, b] of r) { const x = Math.max(a, p), y = Math.min(b, to); if (y <= x) continue; if (x > p) out.push([s.slice(p, x), false]); out.push([s.slice(x, y), true]); p = y; }
  if (to > p) out.push([s.slice(p, to), false]); if (to < s.length) out.push(['…', false]); return out;
}
const api = { MAX, SUGGEST, SAY, YOMI, norm, terms, alts, index, find, parts };
if (typeof module !== 'undefined') module.exports = api; else root.DungeonSagasu = api;
})(this);
