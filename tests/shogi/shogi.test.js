// 将棋のテスト。実行: node --test tests/shogi/shogi.test.js   (tests/ は firebase.json で公開対象から外してある)
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path'), vm = require('node:vm');
const dir = path.join(__dirname, '../../games/shogi/');
const { Game, think, levelParams, HANDICAPS } = require(dir + 'engine.js');
const { kifu, kifText, checkers, clock, judge, readRecord, putRecord, summary, GUIDE, shape } = require(dir + 'ui.js');
const Tsume = require(dir + 'tsume.js');

const at = (file, rank) => (rank - 1) * 9 + 9 - file;            // at(7,6) = ７六
const mv = (f, t, up) => f | t << 7 | (up ? 1 << 14 : 0);
const drop = (type, t) => 81 + type | t << 7;
const snap = g => JSON.stringify([[...g.board], g.hand.map(h => [...h]), g.side, g.king, g.h1, g.h2]);
// 好きな局面を作る: pieces = [[マス, 駒], ...]
function setup(pieces, side = 1, hands = [{}, {}]) {
  const g = new Game();
  g.board.fill(0);
  for (const [sq, p] of pieces) { g.board[sq] = p; if (Math.abs(p) === 8) g.king[p > 0 ? 0 : 1] = sq; }
  hands.forEach((h, s) => { for (const t in h) g.hand[s][t] = h[t]; });
  g.side = side; g.keys = [g.key()]; g.checks = [g.inCheck()];
  return g;
}
let seed = 1; const rnd = n => (seed = seed * 48271 % 2147483647) % n;

test('初期局面から数えた局面数が既知の値と一致(平手 30 / 900 / 25470)', () => {
  const perft = (g, d) => { if (!d) return 1; let n = 0; for (const m of g.legal()) { g.make(m); n += perft(g, d - 1); g.unmake(); } return n; };
  const g = new Game(), before = snap(g);
  assert.equal(perft(g, 1), 30); assert.equal(perft(g, 2), 900); assert.equal(perft(g, 3), 25470);
  assert.equal(snap(g), before);
});

test('成り: 敵陣に入ると選べる・行き所のない駒は必ず成る・金は成れない', () => {
  const K = [[at(5, 9), 8], [at(5, 1), -8]];
  const ups = (g, f, t) => g.legal().filter(m => (m & 16383) === mv(f, t)).map(m => m >> 14).sort();
  assert.deepEqual(ups(setup([...K, [at(1, 4), 1]]), at(1, 4), at(1, 3)), [0, 1]);
  assert.deepEqual(ups(setup([...K, [at(1, 2), 1]]), at(1, 2), at(1, 1)), [1]);
  assert.deepEqual(ups(setup([...K, [at(1, 4), 3]]), at(1, 4), at(2, 2)), [1]);
  assert.deepEqual(ups(setup([...K, [at(1, 4), 5]]), at(1, 4), at(1, 3)), [0]);
  assert.deepEqual(ups(setup([...K, [at(1, 3), 4]]), at(1, 3), at(2, 4)), [0, 1]);
  const g = setup([...K, [at(1, 4), 1]]); g.play(mv(at(1, 4), at(1, 3), true));
  assert.equal(g.board[at(1, 3)], 9);
});

test('持ち駒: 取ると増え、成駒は元に戻り、打つと減る。二歩と行き所なしは打てない', () => {
  const g = setup([[at(5, 9), 8], [at(5, 1), -8], [at(2, 8), 7], [at(2, 5), -9], [at(9, 7), 1]], 1, [{ 1: 1, 3: 1 }, {}]);
  const drops = g.legal().filter(m => (m & 127) > 80), to = t => drops.filter(m => (m & 127) === 81 + t).map(m => m >> 7);
  assert.ok(!to(1).some(sq => sq % 9 === 0 || sq < 9));
  assert.ok(!to(3).some(sq => sq < 18));
  g.play(mv(at(2, 8), at(2, 5)));
  assert.equal(g.hand[0][1], 2);
  g.play(mv(at(5, 1), at(4, 1))); g.play(drop(1, at(3, 5)));
  assert.equal(g.hand[0][1], 1); assert.equal(g.board[at(3, 5)], 1);
});

test('詰み: 頭金は詰み、逃げ場があれば続く。打ち歩詰めは指せない', () => {
  const g = setup([[at(5, 9), 8], [at(5, 1), -8], [at(5, 3), 1]], 1, [{ 5: 1 }, {}]);
  g.play(drop(5, at(5, 2)));
  assert.deepEqual(g.result(), { winner: 1, reason: '詰み' });
  const h = setup([[at(5, 9), 8], [at(5, 1), -8]], 1, [{ 5: 1 }, {}]);
  h.play(drop(5, at(5, 2)));
  assert.equal(h.result(), null);
  const p = setup([[at(5, 9), 8], [at(1, 1), -8], [at(2, 1), -3], [at(2, 3), 5], [at(1, 4), 2]], 1, [{ 1: 1 }, {}]);
  assert.ok(!p.legal().includes(drop(1, at(1, 2))));
});

test('千日手は引き分け', () => {
  const g = new Game(), a = at(2, 8), b = at(3, 8), c = at(8, 2), d = at(7, 2);
  for (let i = 0; i < 3; i++) { assert.equal(g.result(), null); [mv(a, b), mv(c, d), mv(b, a), mv(d, c)].forEach(m => g.play(m)); }
  assert.deepEqual(g.result(), { winner: 0, reason: '千日手' });
});

test('待った: 途中まで指し直した局面が、その時点の局面と一致する(駒落ち8種)', () => {
  HANDICAPS.forEach((h, handicap) => {
    const g = new Game(handicap), moves = [], snaps = [snap(g)];
    for (let i = 0; i < 80 && !g.result(); i++) { const l = g.legal(), m = l[rnd(l.length)]; g.play(m); moves.push(m); snaps.push(snap(g)); }
    for (let n = 0; n <= moves.length; n++) {
      const r = new Game(handicap); moves.slice(0, n).forEach(m => r.play(m));
      assert.equal(snap(r), snaps[n], h.name + n);
    }
    while (g.stack.length) { g.unmake(); assert.equal(snap(g), snaps[g.stack.length]); }
    assert.equal(kifu(moves, handicap).length, moves.length);
  });
});

test('王手している駒を見つけ、局面は変えない', () => {
  // 両王手: 飛と角
  const g = setup([[at(5, 9), 8], [at(5, 1), -8], [at(5, 5), 7], [at(2, 4), 6]], -1), before = snap(g);
  assert.deepEqual(checkers(g).sort(), [at(5, 5), at(2, 4)].sort());
  assert.equal(snap(g), before);
  assert.deepEqual(checkers(new Game()), []);
  // 桂の王手
  assert.deepEqual(checkers(setup([[at(5, 9), 8], [at(5, 1), -8], [at(4, 3), 3]], -1)), [at(4, 3)]);
  // 無作為の対局でも、王手の時は必ず見つかる
  for (let k = 0; k < 20; k++) { const r = new Game(); for (let i = 0; i < 120 && r.hasLegal(); i++) { const l = r.legal(); r.play(l[rnd(l.length)]); assert.equal(checkers(r).length > 0, r.inCheck()); } }
});

test('棋譜の書き方', () => {
  const moves = [mv(at(7, 7), at(7, 6)), mv(at(3, 3), at(3, 4)), mv(at(8, 8), at(2, 2), true), mv(at(3, 1), at(2, 2)), drop(6, at(5, 5))];
  assert.deepEqual(kifu(moves).map(k => k.text), ['▲７六歩', '△３四歩', '▲２二角成', '△同　銀', '▲５五角打']);
  assert.deepEqual(kifu(moves).map(k => k.kif), ['７六歩(77)', '３四歩(33)', '２二角成(88)', '同　銀(31)', '５五角打']);
  const text = kifText(moves, 0, ['あなた', 'コンピュータ'], { winner: 1, reason: '投了' });
  assert.match(text, /手合割：平手\n先手：あなた\n後手：コンピュータ\n/);
  assert.match(text, /\n   1 ７六歩\(77\)\n/); assert.match(text, /\n   6 投了\nまで5手で先手の勝ち\n$/);
  assert.equal(kifu([mv(at(3, 3), at(3, 4))], 5)[0].text, '△３四歩'); // 駒落ちは上手から
  assert.match(kifText([], 5, ['a', 'b'], null), /手合割：二枚落ち\n下手：a\n上手：b/);
});

test('時間の表示', () => {
  assert.equal(clock(0), '0:00'); assert.equal(clock(65999), '1:05'); assert.equal(clock(3661000), '1:01:01');
});

test('思考とヒント: どの強さでも合法手を返し、1手詰めを見つける', () => {
  for (const lv of [1, 30, 50, 61]) for (let h = 0; h < 8; h++) { const g = new Game(h); assert.ok(g.legal().includes(think(g, levelParams(lv)).move)); }
  const g = setup([[at(5, 9), 8], [at(5, 1), -8], [at(5, 3), 1]], 1, [{ 5: 1 }, {}]);
  g.play(think(g, { ms: 700 }).move);
  assert.equal(g.result().reason, '詰み');
});

test('Worker: ヒントは params、対局は level で動く', () => {
  const sent = [], self = { postMessage: d => sent.push(d) };
  vm.runInNewContext(readFileSync(dir + 'engine.js', 'utf8'), { self });
  self.onmessage({ data: { id: 1, moves: [], handicap: 0, params: { ms: 100 } } });
  self.onmessage({ data: { id: 2, moves: [], handicap: 3, level: 10 } });
  assert.deepEqual(sent.map(d => d.id), [1, 2]);
  assert.ok(new Game().legal().includes(sent[0].move)); assert.ok(sent[0].depth >= 2);
  assert.ok(new Game(3).legal().includes(sent[1].move));
});

test('詰将棋: 全問が決まった手数で詰み、最初の正解は1つだけ、それより短くは詰まない', () => {
  const { PROBLEMS, load, mates, solution, reply } = Tsume;
  assert.equal(new Set(PROBLEMS.map(p => p[1] + p[2])).size, PROBLEMS.length);
  assert.ok(PROBLEMS.filter(p => p[0] === 1).length >= 10 && PROBLEMS.filter(p => p[0] === 3).length >= 10);
  for (const p of PROBLEMS) {
    const g = load(p), before = snap(g), name = p[1];
    // 駒の数は、攻方の玉を除いて39枚
    let n = 0; for (const x of g.board) if (x) n++; for (const h of g.hand) for (const x of h) n += x;
    assert.equal(n, 39, name);
    assert.ok(g.hand[1].every(x => x >= 0), name);
    assert.ok(!g.attacked(g.king[1], 1), name + ' 最初から王手');
    assert.equal(mates(g, p[0]).length, 1, name);
    if (p[0] === 3) assert.equal(mates(g, 1).length, 0, name);
    assert.equal(snap(g), before, name);
    // 答えの手順を実際に指すと、ちょうどその手数で詰む
    const line = solution(p); assert.equal(line.length, p[0], name);
    line.forEach(m => { assert.ok(g.legal().includes(m), name); g.play(m); });
    assert.deepEqual(g.result(), { winner: 1, reason: '詰み' }, name);
    assert.equal(kifu(line, 0, load(p)).length, p[0]);
    // 正解でない王手には、玉方が必ず詰まない手で応じる
    const h = load(p), good = mates(h, p[0])[0];
    for (const m of h.legal()) {
      if (m === good || !Tsume.givesCheck(h, m)) continue;
      h.make(m); const r = reply(h, p[0] - 2);
      assert.ok(r.move && r.escapes, name); h.make(r.move); if (p[0] === 3) assert.equal(mates(h, 1).length, 0, name); h.unmake(); h.unmake();
    }
  }
});

test('強さの設定: 1〜100 で途切れず、上ほど揺れとでたらめが減る', () => {
  let prev = null;
  for (let n = 1; n <= 100; n++) {
    const p = levelParams(n);
    assert.ok(p.ms >= 300 && p.maxDepth >= 1 && p.noise >= 0 && p.random >= 0 && p.random < 1 && p.shallow >= 0 && p.shallow <= 1, n);
    if (prev) assert.ok(p.random <= prev.random && p.maxDepth >= prev.maxDepth && p.noise <= prev.noise, n);
    prev = p;
  }
});

test('振り返り: 大きく形勢を落とした手だけに印が付く', () => {
  const moves = [11, 22, 33], r = (v, best) => ({ v, best });
  assert.deepEqual(judge(moves, [r(0, 1), r(-1500, 22), r(-1500, 1), r(-1550, 0)]).map(m => m && m.mark), ['×', null, null]);
  assert.deepEqual(judge(moves, [r(0, 1), r(0, 1), r(450, 1), r(440, 0)]).map(m => m && [m.mark, m.side]), [null, ['？', -1], null]);
  assert.deepEqual(judge([11], [r(0, 1), r(1500, 0)], 3)[0].mark, '×'); // 駒落ちは後手(上手)から
  assert.deepEqual(judge(moves, []), [null, null, null]);
  // Worker は開始の局面から最後まで形勢を返し、詰みは勝った側に振り切れる
  const sent = [], self = { postMessage: d => sent.push(d) };
  vm.runInNewContext(readFileSync(dir + 'engine.js', 'utf8'), { self });
  self.onmessage({ data: { review: true, moves: [mv(at(7, 7), at(7, 6)), mv(at(3, 3), at(3, 4))], handicap: 0 } });
  assert.deepEqual(sent.map(d => d.i), [0, 1, 2]);
  assert.ok(sent.every(d => Math.abs(d.v) < 1000 && d.best));
});

test('戦績: 保存が無い・壊れていても空で始まり、同じ対局は1件だけ', () => {
  for (const t of [null, '', 'こわれた', '{}', '[null,1,{"r":5}]']) assert.deepEqual(readRecord(t), []);
  assert.deepEqual(summary([]), { all: { win: 0, lose: 0, draw: 0 }, rows: [], levels: [] });
  const x = (id, r, h = 0, lv = 40, who = 'cpu') => ({ id, r, h, lv, who, t: 1, n: 50, why: '詰み' });
  let l = []; for (const e of [x(1, -1), x(1, 1), x(2, 0), x(3, 1, 5, 10), x(4, -1, 5, 90, 'me')]) l = putRecord(l, e);
  assert.equal(l.length, 4);
  const s = summary(readRecord(JSON.stringify(l)));
  assert.deepEqual(s.all, { win: 2, lose: 1, draw: 1 });
  assert.deepEqual(s.rows.map(r => [r.name, r.win, r.lose, r.draw]), [['平手', 1, 0, 1], ['二枚落ち（相手が落とす）', 1, 0, 0], ['二枚落ち（自分が落とす）', 0, 1, 0]]);
  assert.deepEqual(s.levels.map(r => r.name), ['強さ1〜20', '強さ21〜40', '強さ81〜100']);
  for (let i = 0; i < 1100; i++) l = putRecord(l, x(100 + i, 1)); assert.equal(l.length, 1000);
});

test('駒の動きの図が、実際に指せる手と一致する', () => {
  for (const [t] of GUIDE) {
    const g = setup([[at(5, 5), t], ...(t === 8 ? [] : [[at(9, 9), 8]]), [at(1, 9), -8]]), to = new Set(g.legal().filter(m => (m & 127) === at(5, 5)).map(m => m >> 7 & 127));
    shape(t).forEach((v, i) => { const sq = at(5, 5) + ((i / 5 | 0) - 2) * 9 + i % 5 - 2; if (i !== 12) assert.equal(to.has(sq), v > 0, t + ':' + i); });
  }
  assert.equal(GUIDE.length, 14);
});

test('HTML内のスクリプトの構文と、参照している id の有無', () => {
  for (const f of ['index.html', 'online.html', 'tsume.html']) {
    const html = readFileSync(dir + f, 'utf8'), ui = readFileSync(dir + 'ui.js', 'utf8');
    const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
    js.forEach(s => new vm.Script(s, { filename: f }));
    const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]));
    const used = [...(js.join() + ui).matchAll(/(?:\$|getElementById)\('([^']+)'\)/g)].map(m => m[1]);
    for (const id of used) assert.ok(ids.has(id), f + ' #' + id);
  }
});
