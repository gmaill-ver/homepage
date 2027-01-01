// なかま すごろく: 1台を まわして 2〜4人で あそぶ すごろく(画面なし)。ui.js と テスト(node)で使う。冒険のセーブや おこづかいには さわらない
(function (root) {
'use strict';
const MIN = 2, MAX = 4, NAME = 8, STEP = 2; // 人数 / 名前の文字数 / 「すすむ」「もどる」の マス数
const BASE = ['mouse', 'cat', 'frog', 'mush', 'bee', 'owl']; // まだ 会っていなくても えらべる(ぬりえと 同じ)
// マスの しゅるい。コースは 道の区切りの ならび。文字列 = 一本道、2本の配列 = 分かれ道 [ちかみち, まわりみち](ひとつ前の マスで 分かれる)
const CELL = { S: 'スタート', '.': '', f: 'すすむ2', b: 'もどる2', r: '1回休み', s: 'もう1回', q: 'お題', G: 'ゴール' };
const LEN = {
  short: { n: 'みじかい コース', d: '分かれ道 1つ。10分くらい', road: ['S.fq.r.s', ['br', 'q.fs.q'], '.qbf.r.q.G'] },
  long: { n: 'ながい コース', d: '分かれ道 2つ。20分くらい', road: ['S.fq.rs.b.q', ['br', 'qf.s.q'], '.qfb.rq.s.f.q', ['rb.', 'qs.f.q.'], '.bq.rf.s.q.bG'] },
};
const ODAI = ['すきな 食べものを 1つ 言おう', 'どうぶつの まねを してみよう', '右の人の いい所を 1つ 言おう', 'きょう 楽しかった ことを 話そう', 'すきな色の ものを 部屋から 1つ 見つけて 言おう', 'にっこり 笑って 3つ 数えよう', 'しりとりで 3つ つづけて 言おう',
  'みんなで いっしょに 手を 3回 たたこう', 'すきな 歌を 少しだけ 歌おう', 'こんど みんなで 行きたい 場所を 言おう', '「ありがとう」を だれかに 言おう', '丸い ものの 名前を 3つ 言おう', 'すわったまま 大きく のびを しよう', '好きな きせつと その理由を 言おう'];
const built = {};
// コースを マスの表にする。cells[i] = { t, next: [つぎのマス], fork: 分かれ道の番号, lane: 0 か 1 }。parts は 画面に ならべる順
function board(len) {
  if (built[len]) return built[len];
  const cells = [], parts = [], forks = []; let tails = [];
  const add = (str, extra) => [...str].map((t, k) => { const i = cells.length; cells.push({ t, next: [], ...extra }); if (k) cells[i - 1].next = [i]; return i; });
  for (const seg of LEN[len].road) {
    if (typeof seg === 'string') { const ids = add(seg); tails.forEach(t => cells[t].next.push(ids[0])); tails = [ids[ids.length - 1]]; parts.push(ids); }
    else { const from = tails[0], n = forks.length, lanes = seg.map((str, lane) => add(str, { fork: n, lane })); cells[from].next = lanes.map(l => l[0]); forks.push({ from, lanes }); tails = lanes.map(l => l[l.length - 1]); parts.push(lanes); }
  }
  return built[len] = { cells, parts, forks, goal: cells.length - 1 };
}
// ひとつ後ろの マス。合流した所では、その子が 通った道(way)に もどる
function prev(B, at, way) {
  if (at <= 0) return 0;
  const from = B.cells.map((c, i) => c.next.includes(at) ? i : -1).filter(i => i >= 0);
  return from.length > 1 ? from.find(i => B.cells[i].lane === way[B.cells[i].fork]) : from[0];
}
// ゴールまでの のこりの マス数(分かれ道は えらんだ道。まだなら ちかみち)
function far(len, p) { const B = board(len); let at = p.at, n = 0; while (at !== B.goal) { const c = B.cells[at], f = B.forks.findIndex(x => x.from === at); at = c.next[f < 0 ? 0 : p.way[f]]; n++; } return n; }
const cleanName = v => [...String(typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '')].slice(0, NAME).join('').trim();
// 名前が 空なら「1ばんさん」「コンピュータ」。同じ名前は 番号で 見分ける
function names(list) {
  const out = list.map((p, i) => cleanName(p.name) || (p.cpu ? 'コンピュータ' : `${i + 1}ばんさん`));
  const twin = out.map(n => out.filter(x => x === n).length > 1), used = new Set(out.filter((n, i) => !twin[i]));
  return out.map((n, i) => { if (!twin[i]) return n; let k = i + 1, x; do { const no = String(k++); x = [...n].slice(0, NAME - no.length).join('') + no; } while (used.has(x)); used.add(x); return x; });
}
// list = [{ who: なかまの id, name, cpu }]
function make(len, list) {
  const n = names(list), ways = board(len).forks.length;
  return { len, p: list.map((x, i) => ({ who: x.who, name: n[i], cpu: !!x.cpu, at: 0, way: Array(ways).fill(0), rest: 0, rank: 0 })), turn: 0, wait: null, die: 0, say: [], over: false };
}
const copy = s => ({ ...s, p: s.p.map(p => ({ ...p, way: [...p.way] })), wait: s.wait && { ...s.wait }, say: [...s.say] });
const left = s => s.p.filter(p => !p.rank);
function pass(s) { // つぎの人へ。休みの人は とばして、休みを 1回ぶん へらす
  if (s.over) return;
  for (;;) { s.turn = (s.turn + 1) % s.p.length; const p = s.p[s.turn]; if (p.rank) continue; if (p.rest) { p.rest = 0; s.say.push(`${p.name}は お休み。`); continue; } return; }
}
function arrive(s, p) {
  p.rank = s.p.filter(x => x.rank).length + 1; s.say.push(`${p.name}が ゴール！　${p.rank}ばん！`);
  const rest = left(s); if (rest.length > 1 && !rest.every(x => x.cpu)) return;
  // のこり1人か、人が みんな ゴールしたら おわり。のこりは ゴールに 近い順(同じなら 番の はやい順)
  const now = p.rank; rest.sort((a, b) => far(s.len, a) - far(s.len, b)).forEach((x, i) => { x.rank = now + 1 + i; }); s.over = true;
}
// n マス すすむ。分かれ道で 止まったら wait に のこす。bonus は 出来事で すすむ分(止まった所の 出来事は おきない)
function walk(s, n, bonus, rnd) {
  const B = board(s.len), p = s.p[s.turn];
  while (n > 0 && p.at !== B.goal) {
    const f = B.forks.findIndex(x => x.from === p.at);
    if (f >= 0 && !(s.wait && s.wait.k === 'go')) { s.wait = { k: 'fork', left: n, bonus }; s.say.push(`分かれ道！　${p.name}は どっちに すすむ？`); return; }
    p.at = B.cells[p.at].next[f >= 0 ? p.way[f] : 0]; s.wait = null; n--;
  }
  s.wait = null;
  if (p.at === B.goal) { arrive(s, p); return pass(s); }
  if (bonus) return pass(s);
  land(s, p, rnd);
}
function land(s, p, rnd) {
  const B = board(s.len), t = B.cells[p.at].t;
  if (t === 'f') { s.say.push('おいかぜ！　2マス すすむ。'); return walk(s, STEP, true, rnd); }
  if (t === 'b') { s.say.push('すべった！　2マス もどる。'); for (let i = 0; i < STEP; i++) p.at = prev(B, p.at, p.way); }
  if (t === 'r') { s.say.push('ひとやすみ。つぎの番は お休み。'); p.rest = 1; }
  if (t === 's') { s.say.push('もう1回 ふれる！'); return; }
  if (t === 'q') { s.wait = { k: 'odai', i: Math.floor(rnd() * ODAI.length) }; s.say.push('お題マス！'); return; }
  pass(s);
}
// サイコロを ふる。できない時は もとの s を そのまま 返す
function roll(s, rnd = Math.random) {
  if (s.over || s.wait) return s;
  const n = copy(s), p = n.p[n.turn]; n.die = 1 + Math.floor(rnd() * 6); n.say = [`${p.name}の サイコロは ${n.die}。`]; walk(n, n.die, false, rnd); return n;
}
function choose(s, lane, rnd = Math.random) {
  if (s.over || !s.wait || s.wait.k !== 'fork' || lane !== 0 && lane !== 1) return s;
  const n = copy(s), p = n.p[n.turn], B = board(n.len), { left: steps, bonus } = s.wait;
  p.way[B.forks.findIndex(x => x.from === p.at)] = lane; n.wait = { k: 'go' }; n.say = [`${p.name}は ${lane ? 'まわりみち' : 'ちかみち'}へ。`]; walk(n, steps, bonus, rnd); return n;
}
// お題。done=できた(1マス すすむ) / パス(そのまま。ばつは ない)
function answer(s, done, rnd = Math.random) {
  if (s.over || !s.wait || s.wait.k !== 'odai') return s;
  const n = copy(s), p = n.p[n.turn]; n.wait = null; n.say = [done ? `${p.name}は お題が できた！　1マス すすむ。` : `${p.name}は パス。`];
  if (done) walk(n, 1, true, rnd); else pass(n);
  return n;
}
// コンピュータの番を 1回 すすめる(分かれ道は 気分で、お題は かならず できる)
function cpu(s, rnd = Math.random) { return !s.wait ? roll(s, rnd) : s.wait.k === 'fork' ? choose(s, rnd() < .5 ? 0 : 1, rnd) : answer(s, true, rnd); }
const isInt = (v, a, b) => Number.isInteger(v) && v >= a && v <= b;
// 保存を 読む。こわれていたら null。ok(id) は コマに してよい なかまか
function clean(v, ok) {
  if (!v || typeof v !== 'object' || !Object.hasOwn(LEN, v.len) || !Array.isArray(v.p) || v.p.length < MIN || v.p.length > MAX || v.over) return null;
  const B = board(v.len), ways = B.forks.length, p = [];
  for (const x of v.p) {
    if (!x || typeof x.who !== 'string' || !ok(x.who) || !cleanName(x.name) || !isInt(x.at, 0, B.goal) || !Array.isArray(x.way) || x.way.length !== ways || !x.way.every(w => w === 0 || w === 1) || !isInt(x.rank, 0, v.p.length - 2)) return null;
    if (!!x.rank !== (x.at === B.goal) || B.cells[x.at].lane !== undefined && B.cells[x.at].lane !== x.way[B.cells[x.at].fork]) return null;
    p.push({ who: x.who, name: cleanName(x.name), cpu: !!x.cpu, at: x.at, way: [...x.way], rest: x.rest ? 1 : 0, rank: x.rank });
  }
  const ranks = p.map(x => x.rank).filter(Boolean).sort();
  if (ranks.some((r, i) => r !== i + 1) || p.length - ranks.length < 2 || p.every(x => x.cpu || x.rank) || new Set(p.map(x => x.who)).size !== p.length || !isInt(v.turn, 0, p.length - 1) || p[v.turn].rank) return null;
  let wait = null; const w = v.wait;
  if (w) {
    if (w.k === 'fork' && isInt(w.left, 1, 6) && B.forks.some(f => f.from === p[v.turn].at)) wait = { k: 'fork', left: w.left, bonus: !!w.bonus };
    else if (w.k === 'odai' && isInt(w.i, 0, ODAI.length - 1)) wait = { k: 'odai', i: w.i };
    else return null;
  }
  return { len: v.len, p, turn: v.turn, wait, die: isInt(v.die, 0, 6) ? v.die : 0, say: (Array.isArray(v.say) ? v.say : []).filter(x => typeof x === 'string').slice(0, 10).map(x => x.slice(0, 60)), over: false };
}
const api = { MIN, MAX, NAME, STEP, BASE, CELL, LEN, ODAI, board, prev, far, cleanName, names, make, roll, choose, answer, cpu, clean };
if (typeof module !== 'undefined') module.exports = api; else root.DungeonSugoroku = api;
})(this);
