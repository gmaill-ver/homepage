// 図鑑クイズ: 図鑑の説明を読んで、だれか・なにかを 4つの名前から えらぶ。ui.js とテスト(node)で使う
(function (root) {
'use strict';
const LEN = 10; // 問題の数
// 出さないもの: 説明を読むだけで 名前が わかってしまう(3文字つづけて同じものは leak で さがす)・「まっすぐ飛ぶ」だけで ほかの道具にも 当てはまる
const NO = { mon: ['kasa', 'baku', 'hstar', 'janken', 'bug', 'b5'], item: ['stone', 'arrow', 'arrow2', 'wup', 'sup', 'swap', 'half', 'rheal', 'flame', 'poison'] };
const CLASH = [['armor', 'knight'], ['owl', 'sheep'], ['lull', 'yasumi'], ['star', 'hstar']]; // 説明が にていて、どちらも 正解に 見えるもの
const flat = s => String(s || '').replace(/[\s　。]/g, '').replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)); // カタカナも ひらがなに そろえる
const leak = (name, d) => { const n = flat(name), t = flat(d); for (let i = 0; i + 3 <= n.length; i++) if (t.includes(n.slice(i, i + 3))) return true; return false; };
const mix = (l, rnd) => { l = [...l]; for (let i = l.length - 1; i > 0; i--) { const j = rnd() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
const kind = (o, item) => item ? o.t + (o.d.startsWith('畑でとれる') ? '畑' : '') : o.boss ? '主' : ''; // まちがいの候補は 同じなかまから出す(「5階の主」「畑でとれる」だけで 決まらないように)
// 出せる問題 [{ id, item, text, rest: まちがいの候補 }]。mons・items は 見つけたものの id。まちがいの候補も 見つけたものだけで、道具は 同じ種類から出す
function pool(mons, items, MON, ITEM) {
  const out = [], put = (ids, all, item) => { for (const id of ids) { const o = all[id]; if (!o || !o.d || NO[item ? 'item' : 'mon'].includes(id) || leak(o.n, o.d)) continue; const t = flat(o.d), rest = ids.filter(x => x !== id && all[x] && all[x].n !== o.n && all[x].d && kind(all[x], item) === kind(o, item) && !CLASH.some(c => c.includes(id) && c.includes(x)) && !flat(all[x].d).includes(t) && !t.includes(flat(all[x].d))); if (rest.length >= 3) out.push({ id, item, text: o.d, rest }); } }; // 説明が かさなるものは、どちらも 正解に なってしまうので 出さない
  put([...new Set(mons)], MON, false); put([...new Set(items)], ITEM, true); return out;
}
function ask(p, rnd = Math.random) { return mix(p, rnd).slice(0, LEN).map(q => { const list = mix([q.id, ...mix(q.rest, rnd).slice(0, 3)], rnd); return { id: q.id, item: q.item, text: q.text, list, ans: list.indexOf(q.id) }; }); }
const api = { LEN, NO, CLASH, flat, kind, leak, pool, ask };
if (typeof module !== 'undefined') module.exports = api; else root.DungeonZukan = api;
})(this);
