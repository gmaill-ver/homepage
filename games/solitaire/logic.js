// クロンダイク。カードは {r:1..13, s:0♠1♥2♦3♣, up}
(function (root) {
'use strict';
const red = c => c.s === 1 || c.s === 2;
function deal(draw) {
  const d = [];
  for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) d.push({ r, s, up: false });
  for (let i = d.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [d[i], d[j]] = [d[j], d[i]]; }
  const tab = [];
  for (let i = 0; i < 7; i++) { tab.push(d.splice(0, i + 1)); tab[i][i].up = true; }
  return { draw, stock: d, waste: [], found: [[], [], [], []], tab, moves: 0 };
}
const toTab = (c, col) => col.length ? (col[col.length - 1].up && red(c) !== red(col[col.length - 1]) && c.r === col[col.length - 1].r - 1) : c.r === 13;
const toFound = (c, f) => f.length ? f[f.length - 1].s === c.s && c.r === f[f.length - 1].r + 1 : c.r === 1;
const pile = (g, name) => name[0] === 'w' ? g.waste : name[0] === 'f' ? g.found[+name[1]] : g.tab[+name[1]];
// from の index 枚目から下をまとめて to へ
function move(g, from, index, to) {
  const a = pile(g, from), b = pile(g, to);
  if (from === to || index < 0 || index >= a.length) return false;
  const c = a[index], n = a.length - index;
  if (!c.up || (from[0] !== 't' && n !== 1)) return false;
  if (to[0] === 'f' ? !(n === 1 && toFound(c, b)) : to[0] === 't' ? !toTab(c, b) : true) return false;
  b.push(...a.splice(index));
  if (from[0] === 't' && a.length) a[a.length - 1].up = true;
  g.moves++;
  return true;
}
function turn(g) {
  if (!g.stock.length) {
    if (!g.waste.length) return false;
    g.stock = g.waste.reverse(); g.waste = []; g.stock.forEach(c => c.up = false);
  } else for (let i = 0; i < g.draw && g.stock.length; i++) { const c = g.stock.pop(); c.up = true; g.waste.push(c); }
  g.moves++;
  return true;
}
const won = g => g.found.every(f => f.length === 13);
// 山札がなく全部表なら、組札へ順に送れる
const canFinish = g => !won(g) && !g.stock.length && !g.waste.length && g.tab.every(t => t.every(c => c.up));
function step(g) {
  for (let t = 0; t < 7; t++) for (let f = 0; f < 4; f++) if (g.tab[t].length && move(g, 't' + t, g.tab[t].length - 1, 'f' + f)) return true;
  return false;
}
const api = { deal, move, turn, won, canFinish, step, pile };
if (typeof module !== 'undefined') module.exports = api; else root.Klondike = api;
})(this);
