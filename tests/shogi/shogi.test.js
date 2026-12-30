// 将棋のテスト。実行: node --test tests/shogi/shogi.test.js   (tests/ は firebase.json で公開対象から外してある)
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path'), vm = require('node:vm');
const dir = path.join(__dirname, '../../games/shogi/');
const { Game, think, levelParams, HANDICAPS } = require(dir + 'engine.js');
const { kifu, kifText, checkers, clock } = require(dir + 'ui.js');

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

test('HTML内のスクリプトの構文と、参照している id の有無', () => {
  for (const f of ['index.html', 'online.html']) {
    const html = readFileSync(dir + f, 'utf8'), ui = readFileSync(dir + 'ui.js', 'utf8');
    const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
    js.forEach(s => new vm.Script(s, { filename: f }));
    const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]));
    const used = [...(js.join() + ui).matchAll(/(?:\$|getElementById)\('([^']+)'\)/g)].map(m => m[1]);
    for (const id of used) assert.ok(ids.has(id), f + ' #' + id);
  }
});
