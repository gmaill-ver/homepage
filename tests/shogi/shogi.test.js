// 将棋のテスト。実行: node --test tests/shogi/shogi.test.js   (tests/ は firebase.json で公開対象から外してある)
'use strict';
const nodeTest = require('node:test'), assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path'), vm = require('node:vm');
const dir = path.join(__dirname, '../../games/shogi/');
const { Game, think, levelParams, HANDICAPS } = require(dir + 'engine.js');
const { kifu, kifText, checkers, clock, judge, readRecord, putRecord, summary, GUIDE, shape, parseKif, readSave, readGames, putGame, LIMITS, remain, risky, captures, unsafe, AGREED } = require(dir + 'ui.js');
const Tsume = require(dir + 'tsume.js');
// 詰将棋の総当たりは時間がかかるので、SHARD=1/6 のように分けて同時に走らせられる(付けなければ全問)
const [part, parts] = (process.env.SHARD || '1/1').split('/').map(Number), mineOf = list => list.filter((_, i) => i % parts === part - 1);
// 分けた時、中で mineOf を使うテストは全部の組で(担当の問題だけ)、ほかのテストはどれか1つの組で走る
let turnOf = 0;
const test = (name, body) => { if (body.toString().includes('mineOf') || turnOf++ % parts === part - 1) nodeTest(name, body); };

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
  assert.ok(PROBLEMS.filter(p => p[0] === 1).length >= 10 && PROBLEMS.filter(p => p[0] === 3).length >= 10 && PROBLEMS.filter(p => p[0] === 5).length >= 12);
  for (const p of mineOf(PROBLEMS)) {
    const g = load(p), before = snap(g), name = p[1];
    // 駒の数は、攻方の玉を除いて39枚
    let n = 0; for (const x of g.board) if (x) n++; for (const h of g.hand) for (const x of h) n += x;
    assert.equal(n, 39, name);
    assert.ok(g.hand[1].every(x => x >= 0), name);
    assert.ok(!g.attacked(g.king[1], 1), name + ' 最初から王手');
    assert.equal(mates(g, p[0]).length, 1, name);
    if (p[0] > 1) assert.equal(mates(g, p[0] - 2).length, 0, name);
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
      assert.ok(r.move && r.escapes, name); h.make(r.move); if (p[0] > 1) assert.equal(mates(h, p[0] - 2).length, 0, name); h.unmake(); h.unmake();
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
  assert.deepEqual(summary([]), { all: { win: 0, lose: 0, draw: 0 }, rows: [], levels: [], styles: [], best: { level: 0, short: Infinity, long: 0, now: 0, row: 0 } });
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

test('詰将棋: 5手・7手詰めは、玉方が粘った時の3手目からあとの正解も1つだけ', () => {
  const { PROBLEMS, load, mates, solution } = Tsume;
  for (const p of mineOf(PROBLEMS.filter(x => x[0] >= 5))) {
    const g = load(p), line = solution(p);
    line.forEach((m, i) => { if (i % 2 === 0) assert.deepEqual(mates(g, p[0] - i), [m], p[1]); else assert.ok((m & 127) < 81, p[1] + ' 合駒の手順'); g.make(m); });
  }
});

test('今日の1問: 同じ日は同じ問題、ひとまわりで全部出る。続けた日数と古い保存', () => {
  const { PROBLEMS, daily, today, streak, readTsume } = Tsume, pool = PROBLEMS.filter(p => p[0] === 3 || p[0] === 5), n = pool.length, seen = new Set();
  for (let i = 0; i < n; i++) seen.add(daily(today(new Date(2027, 0, 1 + i))));
  assert.equal(seen.size, n); assert.ok([...seen].every(i => pool.includes(PROBLEMS[i])));
  // 2026年のうちは、前の版(42問)と同じ問題が出る
  assert.deepEqual(['2026-12-29', '2026-12-30', '2026-12-31'].map(d => PROBLEMS[daily(d)][1]), ["1k7/4R4/s8/9/9/9/9/9/9", "5p1k1/9/4B4/8N/9/9/9/9/9", "9/2k6/9/3+P5/1N2L4/9/9/9/9"]);
  assert.equal(streak(['2026-12-30', '2026-12-31'], '2027-01-01'), 2);
  assert.equal(streak(['2026-12-29', '2026-12-31', '2027-01-01'], '2027-01-01'), 2);
  for (const t of [null, '', '{', '[]', 'null', '5', '{"solved":3}']) assert.deepEqual(readTsume(t), { solved: [], days: [], cur: 0 });
  assert.deepEqual(readTsume(JSON.stringify({ solved: [PROBLEMS[3][1]], cur: PROBLEMS[3][1] })), { solved: [PROBLEMS[3][1]], days: [], cur: 3 }); // バッチ3の保存
});

// 無作為の対局(駒落ち8種)
const randomGame = (handicap, len) => { const g = new Game(handicap), moves = []; while (moves.length < len && !g.result()) { const l = g.legal(), m = l[rnd(l.length)]; g.play(m); moves.push(m); } return { g, moves }; };

test('棋譜の読み込み: コピーした文章を読むと、手・駒落ち・名前・結果が元に戻る', () => {
  for (let k = 0; k < 40; k++) {
    const h = k % 8, { g, moves } = randomGame(h, 20 + rnd(180));
    const res = g.result() || [null, { winner: -g.side, reason: '投了' }, { winner: g.side, reason: '投了' }, { winner: -g.side, reason: '時間切れ' }, { winner: 0, reason: AGREED }][k % 5];
    const text = kifText(moves, h, ['あなた', 'コンピュータ（強さ40）'], res), r = parseKif(k % 2 ? text.replace(/\n/g, '\r\n') : text);
    assert.deepEqual(r, { moves, handicap: h, names: ['あなた', 'コンピュータ（強さ40）'], res, error: '' });
    assert.equal(kifText(r.moves, r.handicap, r.names, r.res), text);
  }
});

test('棋譜の読み込み: ほかのアプリの書き方、読めない棋譜、反則の手', () => {
  const r = parseKif('# KIF\n開始日時：2026/12/30 10:00:00\n手合割：平手　　\n先手：A\n後手：B\n手数----指手---------消費時間--\n*コメント\n   1 ７六歩(77)   ( 0:01/00:00:01)\n   2 ３四歩(33)   ( 0:02/00:00:02)+\n   3 ２二角成(88) ( 0:01/00:00:02)\n   4 同　銀(31)   ( 0:01/00:00:03)\n   5 ５五角打     ( 0:01/00:00:03)\n   6 中断\n\n変化：2手\n   2 ８四歩(83)\n');
  assert.equal(r.error, ''); assert.equal(r.moves.length, 5); assert.equal(r.res, null); assert.deepEqual(r.names, ['A', 'B']);
  assert.deepEqual(r.moves, [mv(at(7, 7), at(7, 6)), mv(at(3, 3), at(3, 4)), mv(at(8, 8), at(2, 2), true), mv(at(3, 1), at(2, 2)), drop(6, at(5, 5))]);
  for (const t of ['', 'こんにちは', '1 あいう', null, undefined, '手合割：その他\n1 ７六歩(77)', '|v香v桂|一\n1 ７六歩(77)']) { const x = parseKif(t); assert.equal(x.moves.length, 0); assert.ok(x.error, t); }
  const plain = parseKif('1 ７六歩(77)\n2 ３四歩(33)\n3 ５五角(88)\n4 ３三角(22)\n');
  assert.equal(plain.moves.length, 4); assert.equal(plain.res, null); // 見出しや終わりの行が無くても読める
  const foul = parseKif('1 ７六歩(77)\n2 ３五歩(33)\n'); assert.equal(foul.moves.length, 1); assert.match(foul.error, /^2手目/);
});

test('途中の保存: 無い・古い・こわれた保存でも始められ、正しい保存は元のまま戻る', () => {
  const base = { v: 2, level: 40, me: 1, handicap: 0, who: 'cpu', limit: 0, part: false };
  for (const t of [null, '', '{', 'null', '5', '[]', '{}', '{"cfg":null,"moves":7}', '{"moves":[1,2]}']) { const s = readSave(t); assert.deepEqual(s.cfg, base, t); assert.deepEqual(s.moves, []); assert.deepEqual(s.time, [0, 0]); }
  const { moves } = randomGame(5, 60);
  // バッチ4までの保存(持ち時間の項目なし)
  const old = readSave(JSON.stringify({ cfg: { v: 2, level: 73, me: 1, handicap: 5, who: 'me' }, moves, resigned: -1, time: [1000, 2000], gid: 9 }));
  assert.deepEqual(old, { cfg: { ...base, level: 73, handicap: 5, who: 'me' }, moves, resigned: -1, why: '', time: [1000, 2000], used: 0, turn: 0, gid: 9 });
  assert.deepEqual(readSave(JSON.stringify(old)), old);
  assert.equal(readSave('{"cfg":{"level":1,"me":1,"handicap":0},"moves":[]}').cfg.level, 50); // いちばん古い4段階の保存
  // 途中に指せない手があれば、その前まで
  const cut = readSave(JSON.stringify({ ...old, moves: [...moves.slice(0, 10), 0, ...moves.slice(10)] })); assert.deepEqual(cut.moves, moves.slice(0, 10)); assert.equal(cut.resigned, 0);
  assert.deepEqual(readGames('こわれた'), []); assert.deepEqual(readGames('[null,{"moves":[]},{"h":99}]'), []);
  let l = []; for (let i = 0; i < 25; i++) l = putGame(l, { id: i, h: 0, moves: [1], names: ['', ''], r: null });
  l = putGame(l, { ...l[3], t: 5 }); assert.equal(l.length, 20); assert.equal(l[0].t, 5); assert.equal(readGames(JSON.stringify(l)).length, 20);
});

test('持ち時間: 使い切ると秒読みになり、秒読みも切れると負け', () => {
  const l = { main: 60000, byo: 30000 };
  assert.deepEqual(remain(l, 0, 0), { left: 60000, byo: false, out: false });
  assert.deepEqual(remain(l, 50000, 9000), { left: 1000, byo: false, out: false });
  assert.deepEqual(remain(l, 50000, 15000), { left: 25000, byo: true, out: false });
  assert.deepEqual(remain(l, 60000, 0), { left: 30000, byo: true, out: false }); // 次の手では秒読みが元に戻る
  assert.deepEqual(remain(l, 60000, 30000), { left: 0, byo: true, out: true });
  assert.equal(remain({ main: 1000, byo: 0 }, 0, 1000).out, true); assert.equal(remain({ main: 0, byo: 10000 }, 0, 9999).out, false);
  assert.equal(LIMITS[0].main, undefined); assert.ok(LIMITS.slice(1).every(x => x.main + x.byo > 0));
});

test('補助: 取られると損な駒・取れる駒・危ない行き先が分かり、局面は変えない', () => {
  const K = [[at(5, 9), 8], [at(5, 1), -8]];
  const g = setup([...K, [at(2, 5), 7], [at(2, 1), -2], [at(8, 5), 4]]), before = snap(g);
  assert.deepEqual(risky(g, 1), [at(2, 5)]); // 飛車が香に当たっている
  assert.deepEqual([...new Set(captures(g, 1).map(m => m >> 7 & 127))], [at(2, 1)]);
  assert.equal(snap(g), before);
  // 同じ価値の駒の交換は損ではない。守りが無ければ損
  const pair = [...K, [at(5, 5), 4], [at(5, 4), -4]];
  assert.deepEqual(risky(setup([...pair, [at(5, 6), 1]]), 1), []); assert.deepEqual(risky(setup(pair), 1), [at(5, 5)]);
  // 歩の前に銀を出ると損
  const s = setup([...K, [at(3, 6), 4], [at(3, 4), -1]]), ms = s.legal().filter(m => (m & 127) === at(3, 6)), b2 = snap(s);
  assert.ok(unsafe(s, ms).includes(mv(at(3, 6), at(3, 5)))); assert.ok(!unsafe(s, ms).includes(mv(at(3, 6), at(2, 5)))); assert.equal(snap(s), b2);
  // 角どうしの交換は危ない手に数えない
  const x = setup([...K, [at(6, 6), 6], [at(2, 2), -6], [at(3, 1), -4]]); assert.ok(!unsafe(x, x.legal()).includes(mv(at(6, 6), at(2, 2), true)));
  for (let k = 0; k < 10; k++) { const { g: r } = randomGame(k % 8, 80), b = snap(r); risky(r, 1); risky(r, -1); unsafe(r, r.legal()); assert.equal(snap(r), b); }
});

test('HTML内のスクリプトの構文と、参照している id の有無', () => {
  for (const f of ['index.html', 'online.html', 'tsume.html', 'kifu.html', 'joseki.html', 'duo.html', 'learn.html', 'note.html', 'rush.html', 'next.html', 'make.html']) {
    const html = readFileSync(dir + f, 'utf8'), ui = ['kifu.html', 'joseki.html', 'make.html'].includes(f) ? '' : readFileSync(dir + 'ui.js', 'utf8'); // 再生ページは「王手」の文字と成りの窓を使わない
    const js = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
    js.forEach(s => new vm.Script(s, { filename: f }));
    const ids = new Set([...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]));
    const used = [...(js.join() + ui).matchAll(/(?:\$|getElementById)\('([^']+)'\)/g)].map(m => m[1]);
    for (const id of used) assert.ok(ids.has(id), f + ' #' + id);
  }
});

/* ---- バッチ7 ---- */
const Joseki = require(dir + 'joseki.js'), Badge = require(dir + 'badge.js'), { reason, digest, moveName, yomi, HORDER } = require(dir + 'ui.js');

test('駒落ち: 前からの8種は番号も中身も同じ。足した3種は枚数が合い、上手から指せる', () => {
  assert.deepEqual(HANDICAPS.map(h => h.name), ['平手', '香落ち', '角落ち', '飛車落ち', '飛香落ち', '二枚落ち', '四枚落ち', '六枚落ち', '五枚落ち', '八枚落ち', '十枚落ち']);
  for (const [i, n] of [[8, 5], [9, 8], [10, 10]]) {
    const g = new Game(i); assert.equal([...g.board].filter(p => p < 0).length, 20 - n); assert.equal(g.side, -1); assert.ok(g.legal().length);
    assert.ok([...g.board].every((p, sq) => sq > 17 || !p || p === new Game().board[sq]));
    const m = think(g, levelParams(40)).move; assert.ok(g.legal().includes(m));
    const k = parseKif(kifText([m], i, ['a', 'b'], null)); assert.equal(k.handicap, i); assert.deepEqual(k.moves, [m]);
  }
  assert.deepEqual([...HORDER].sort((a, b) => a - b), HANDICAPS.map((_, i) => i)); assert.equal(HORDER[0], 0);
  assert.ok(HORDER.every((h, i) => !i || HANDICAPS[h].off.length >= HANDICAPS[HORDER[i - 1]].off.length));
});

test('囲いと戦法: 全部の手が指せて、最後は説明どおりの形になる', () => {
  const { LESSONS, movesOf, noteAt, sq } = Joseki;
  assert.deepEqual(LESSONS.filter(l => !l.start && !l.h && l.kind !== '受け方').map(l => l.id), Badge.BOOK); assert.equal(Badge.BOOK.length, 12); assert.equal(new Set(LESSONS.map(l => l.id)).size, LESSONS.length);
  for (const l of LESSONS.filter(l => !l.start && !l.h && l.kind !== '受け方')) {
    const g = new Game(), ms = movesOf(l);
    ms.forEach((m, i) => { assert.ok(g.legal().includes(m), `${l.id} ${i + 1}手目`); g.play(m); });
    for (const k in l.goal) assert.equal(g.board[sq(k)], l.goal[k], l.id + ' ' + k);
    assert.ok(Object.keys(l.notes).every(n => +n <= ms.length) && l.notes[0] && l.notes[ms.length - (ms.length in l.notes ? 0 : 1)], l.id);
    for (let i = 0; i <= ms.length; i++) assert.ok(noteAt(l, i));
    assert.ok(['囲い', '戦法'].includes(l.kind) && l.points.length >= 3 && !g.result());
  }
});

test('悪手の理由: 駒のただ取り・詰みの見のがし・両取りなどを言い、局面は変えない', () => {
  const K = [[at(5, 9), 8], [at(5, 1), -8]];
  // 飛車を香の利きに置いてしまう
  let g = setup([...K, [at(3, 5), 7], [at(2, 1), -2]]), before = snap(g);
  assert.match(reason(g, mv(at(3, 5), at(2, 5)), { v: 0, best: mv(at(3, 5), at(3, 1), true) }, { v: -900, best: mv(at(2, 1), at(2, 5)) }), /このあと同香で、飛車をただで取られて/);
  assert.equal(snap(g), before);
  // 頭金の見のがし
  g = setup([...K, [at(5, 3), 1]], 1, [{ 5: 1 }, {}]); before = snap(g);
  assert.match(reason(g, mv(at(5, 9), at(5, 8)), { v: 999999, best: drop(5, at(5, 2)) }, { v: 100, best: mv(at(5, 1), at(4, 1)) }), /５二金打からの詰みがありました/);
  // 自分の玉が詰まされる
  g = setup([[at(5, 9), 8], [at(5, 1), -8], [at(5, 7), -1], [at(9, 7), 1]], 1, [{}, { 5: 1 }]);
  assert.match(reason(g, mv(at(9, 7), at(9, 6)), { v: 0, best: mv(at(5, 9), at(4, 9)) }, { v: -999998, best: drop(5, at(5, 8)) }), /玉が詰まされそう/);
  // 桂の両取り(飛と金)
  g = setup([[at(1, 9), 8], [at(5, 1), -8], [at(6, 6), 7], [at(4, 6), 5], [at(9, 7), 1]], 1, [{}, { 3: 1 }]); before = snap(g);
  assert.match(reason(g, mv(at(9, 7), at(9, 6)), { v: 0, best: mv(at(6, 6), at(6, 2), true) }, { v: -800, best: drop(3, at(5, 4)) }), /飛車と金を同時に|金と飛車を同時に/);
  assert.equal(snap(g), before);
  // どんな対局でも、理由は文になり、途中で止まらない
  for (let k = 0; k < 11; k++) {
    const { moves } = randomGame(k, 60), h = new Game(k), rates = [];
    for (let i = 0; i <= moves.length; i++) { if (i) h.play(moves[i - 1]); const l = h.legal(); rates.push({ v: (rnd(4000) - 2000) * (i % 5 ? 1 : 600), best: l.length ? l[rnd(l.length)] : 0 }); }
    const marks = judge(moves, rates, k), d = digest(moves, rates, marks, k, 1);
    assert.ok(marks.every(m => !m || (m.why.length > 5 && !/undefined|NaN/.test(m.why))));
    assert.ok(d.match <= d.total && d.total <= moves.length && d.turning.length <= 4 && d.turning.every(t => marks[t.n - 1]));
  }
});

test('手の名前と読み上げの言葉', () => {
  assert.equal(moveName(new Game(), mv(at(7, 7), at(7, 6))), '７六歩');
  assert.equal(yomi('７六歩'), 'ななろくふ'); assert.equal(yomi('同　銀成'), 'どう、ぎんなり'); assert.equal(yomi('５二金打'), 'ごーにきんうち');
});

test('続けた日数とバッジ: 古い記録も数え、こわれた保存でも空で始まる', () => {
  const { readLog, runs, badges, played, shift } = Badge, none = { solved: [], days: [], cur: 0 };
  for (const t of [null, '', '{', '[]', '5', 'null', '{"days":3,"clean":[1]}']) assert.deepEqual(readLog(t), { days: [], clean: [], tried: [], joseki: [], drill: [], castle: [], learn: [], fix: [], rush: [], fest: [], grad: [], next: [], made: [], guest: [], mini: [], hasami: [], tobi: [], eye: [], finish: [], mawari: [], judge: [], oute: [], memory: [], yomu: [], words: [], meguri: [], narabe: [], trade: [], uke: [], fork: [], free: [], tsumero: [], hansoku: [], katachi: [], annan: [], nday: [], full: [], seen: null });
  assert.equal(shift('2026-12-31', 1), '2027-01-01'); assert.equal(shift('2027-03-01', -1), '2027-02-28');
  const days = new Set(['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-29', '2026-12-30']);
  assert.deepEqual(runs(days, '2026-12-30'), { now: 2, best: 3 }); assert.deepEqual(runs(days, '2026-12-31'), { now: 2, best: 3 }); assert.deepEqual(runs(days, '2027-01-01'), { now: 0, best: 3 }); assert.deepEqual(runs(new Set(), '2027-01-01'), { now: 0, best: 0 });
  const base = { record: [], tsume: none, log: readLog(null), day: '2026-12-30' };
  assert.ok(badges(base).every(b => !b.got && b.have === 0)); assert.equal(new Set(badges(base).map(b => b.id)).size, badges(base).length);
  const g = (r, lv, h = 0) => ({ r, lv, h, t: new Date(2026, 11, 28, 12).getTime(), n: 60 }), got = o => badges({ ...base, ...o }).filter(b => b.got).map(b => b.id);
  assert.deepEqual(got({ record: [g(1, 45), g(1, 90, 5), g(-1, 90), g(1, 10)] }), ['first', 'win', 'lv40']); // 駒落ちの勝ちは強さのバッジに入れない
  assert.ok(got({ record: [g(1, 5), g(1, 5), g(1, 5)] }).includes('row3'));
  assert.ok(got({ tsume: { ...none, solved: Tsume.PROBLEMS.filter(p => p[0] === 7).map(p => p[1]) } }).includes('all7'));
  assert.ok(got({ log: { ...base.log, days: ['2026-12-29'] }, record: [g(-1, 5)], tsume: { ...none, days: ['2026-12-30'] } }).includes('d3')); // 28日の対局・29日・30日の今日の1問
  assert.equal(played(base.log, [g(1, 5)], none).size, 1);
});

/* ---- バッチ9 ---- */
const Engine = require(dir + 'engine.js'), { advise, pinGame } = require(dir + 'ui.js');

test('王手だけ・王手をのがれる手だけの作り方が、全部の手から選んだものと一致する', () => {
  let n = 0; const sort = a => a.slice().sort((x, y) => x - y);
  for (let k = 0; k < 60; k++) {
    const g = new Game(k % 11);
    for (let i = 0; i < 160 && g.hasLegal(); i++) {
      const all = g.legal(), before = i % 20 ? '' : snap(g), side = g.side;
      const slow = g.pseudo().filter(m => { g.make(m); const y = !g.inCheck(side) && g.inCheck(); g.unmake(); return y; }), fast = g.checkMoves();
      assert.deepEqual(sort(fast), sort(slow));
      if (g.inCheck()) { assert.deepEqual(sort(g.evasions()), sort(all)); n++; }
      if (before) assert.equal(snap(g), before);
      const hit = fast.filter(m => all.includes(m)); g.play(hit.length && rnd(3) === 0 ? hit[rnd(hit.length)] : all[rnd(all.length)]);
    }
  }
  assert.ok(n > 300);
});

test('詰将棋: 9手詰めと11手詰めがあり、前からの問題は順番も中身も同じ', () => {
  const c = n => Tsume.PROBLEMS.filter(p => p[0] === n).length;
  assert.deepEqual([1, 3, 5, 7, 9, 11].map(c), [30, 32, 40, 20, 22, 4]);
  assert.ok(Tsume.PROBLEMS.slice(0, 84).every(p => p[0] <= 7)); assert.ok(Tsume.PROBLEMS.slice(84, 106).every(p => p[0] >= 9)); assert.equal(Tsume.PROBLEMS.length, 148);
});

test('思考: 詰みを見つけて指し、詰まされる手をさけ、局面は変えない', () => {
  for (const p of Tsume.PROBLEMS.filter((x, i) => x[0] >= 5 && x[0] <= 7 && i % 5 === 0)) {
    const g = Tsume.load(p), f = Engine.findMate(g, 9); assert.equal(f.n, p[0]); assert.equal(f.move, Engine.mateMoves(g, p[0])[0]);
    const path = Engine.matePath(g, p[0]); assert.equal(path.length, p[0], p[1]); path.forEach(m => { assert.ok(g.legal().includes(m)); g.play(m); }); assert.equal(g.result().reason, '詰み');
  }
  // 頭金をねらわれている。何もしないと詰むので、のがれる手を選ぶ
  const g = setup([[at(5, 9), 8], [at(5, 1), -8], [at(5, 7), -1], [at(9, 7), 1], [at(1, 7), 1]], 1, [{}, { 5: 1 }]), before = snap(g);
  const r = think(g, { ms: 300, plus: true, pv: true }); assert.equal(snap(g), before);
  assert.equal(r.pv[0], r.move); g.play(r.move); assert.equal(Engine.findMate(g, 1), null);
  // 無作為の局面でも、手順は全部指せる手で、局面が元に戻る
  for (let k = 0; k < 11; k++) { const { g: q } = randomGame(k, 70); if (q.result()) continue; const b = snap(q), x = think(q, { ms: 40, maxDepth: 4, plus: true, pv: true }); assert.equal(snap(q), b); assert.ok(x.pv.length >= 1 && x.pv[0] === x.move); for (const m of x.pv) { assert.ok(q.legal().includes(m)); q.make(m); } }
});

test('終盤の手筋: 詰み・必至・受けが、説明どおりであることを全部の手で確かめる', () => {
  const list = Joseki.LESSONS.filter(l => l.kind === '手筋'), { canMate, mateMoves, findMate } = Engine;
  assert.deepEqual(list.map(l => l.id), Badge.FINISH); assert.ok(list.length >= 10);
  for (const l of list) {
    const ms = Joseki.movesOf(l), g = Tsume.load([0, ...l.start]), h = Tsume.load([0, ...l.start]), memo = new Map();
    assert.equal(l.kind, '手筋'); assert.ok(l.points.length >= 3 && l.notes[0] && l.notes[ms.length], l.id);
    ms.forEach(m => { assert.ok(h.legal().includes(m), l.id); h.play(m); });
    if (l.prove !== 'save') assert.deepEqual(h.result(), { winner: 1, reason: '詰み' }, l.id);
    if (l.prove === 'mate') { assert.deepEqual(mateMoves(g, ms.length), [ms[0]], l.id); assert.equal(mateMoves(g, ms.length - 2).length, 0, l.id); }
    else if (l.prove === 'hisshi') {
      assert.equal(findMate(g, 7), null, l.id + ' はじめから詰みがある'); g.make(ms[0]); assert.ok(!g.inCheck());
      for (const r of g.legal()) { g.make(r); assert.ok(canMate(g, 7, memo), l.id + ' ' + moveName(new Game(), r)); g.unmake(); }
    } else {
      assert.equal(l.prove, 'save'); assert.equal(ms.length, 1);
      const safe = g.legal().filter(m => { g.make(m); const y = !canMate(g, 7, memo); g.unmake(); return y; }); assert.deepEqual(safe, ms, l.id);
    }
  }
});

test('囲いの見分け: 見本手順の最後が正しい名前になり、後手でも分かる', () => {
  const { LESSONS, CASTLES, castleOf, movesOf, styleOf, bookMove } = Joseki, by = {};
  assert.equal(new Set(CASTLES.map(c => c.id)).size, CASTLES.length);
  for (const l of LESSONS.filter(l => !l.start && !l.h && l.kind !== '受け方')) { const g = new Game(); movesOf(l).forEach(m => g.play(m)); const c = castleOf(g, 1); by[l.id] = c && c.id; if (c) { const f = new Game(); f.board = f.board.map((_, q) => -g.board[80 - q]); assert.equal(castleOf(f, -1), c); } }
  assert.equal(by.mino, 'mino'); assert.equal(by.yagura, 'kinyagura'); assert.equal(by.funa, 'funa'); assert.equal(by.anaguma, 'anaguma-f');
  assert.equal(castleOf(new Game(), 1), null); assert.equal(castleOf(new Game(), -1), null);
  const st = (id, s = 1) => styleOf(movesOf(LESSONS.find(l => l.id === id)), s, new Game());
  assert.deepEqual(['shiken', 'nakabisha', 'ishida', 'yagura'].map(x => st(x)), ['四間飛車', '中飛車', '三間飛車', '居飛車']);
  assert.equal(st('funa', -1), '四間飛車'); assert.equal(styleOf([], 1, new Game()), ''); assert.equal(styleOf([], -1, new Game(3)), '');
  // 序盤の手: 見本と同じ間は指せる手を返し、外れたら 0
  const g = new Game(), ms = []; for (let m; (m = bookMove(ms, (ms.length * 7 % 10) / 10));) { assert.ok(g.legal().includes(m)); g.play(m); ms.push(m); } assert.equal(ms.length, 12);
  assert.equal(bookMove([mv(at(1, 7), at(1, 6))]), 0); assert.ok(new Set(Array.from({ length: 20 }, (_, i) => bookMove([], i / 20))).size >= 3);
});

test('分析と戦績: 時期ごとの点・自己ベスト・おすすめの強さ・残した対局', () => {
  const { moves } = randomGame(0, 100), n = moves.length, best = moves.map(m => ({ v: 0, best: m })); best.push({ v: 0, best: 0 });
  assert.ok(n > 90); assert.deepEqual(digest(moves, best, [], 0, 1).phases.map(p => [p.name, p.score]), [['序盤', 100], ['中盤', 100], ['終盤', 100]]);
  const bad = moves.map((_, i) => ({ v: i % 2 ? -1200 : 0, best: i % 2 ? moves[i] : 1 })); bad.push({ v: 0, best: 0 }); assert.ok(digest(moves, bad, [], 0, 1).phases.every(p => p.score < 50)); assert.ok(digest(moves, bad, [], 0, -1).phases.every(p => p.score === 100));
  assert.deepEqual(digest(moves.slice(0, 3), best.slice(0, 4), [], 0, 1).phases, []);
  const x = (id, r, lv = 40, o = {}) => ({ id, r, lv, h: 0, who: 'cpu', t: 1, n: 80, why: '詰み', ...o });
  const list = [x(1, 1), x(2, 1, 50, { n: 41, st: '四間飛車' }), x(3, 1, 90, { h: 5 }), x(4, -1, 60, { st: '四間飛車', n: 150 }), x(5, 1)];
  assert.deepEqual(summary(list).best, { level: 50, short: 41, long: 150, now: 1, row: 3 }); assert.deepEqual(summary(list).styles, [{ name: '四間飛車', win: 1, lose: 1, draw: 0 }]);
  assert.equal(advise([x(1, 1), x(2, 1)]), null); assert.equal(advise([1, 2, 3, 4].map(i => x(i, 1))).level, 52); assert.equal(advise([1, 2, 3].map(i => x(i, -1, 5))).level, 1); assert.equal(advise([1, 2, 3, 4].map(i => x(i, i % 2 ? 1 : -1))).level, 40);
  // 残した対局は、新しい対局が20局増えても消えない
  const g = i => ({ id: i, h: 0, moves: [1], names: ['', ''], r: null }); let l = putGame([], g(0)); l = pinGame(l, 0); for (let i = 1; i < 30; i++) l = putGame(l, g(i));
  assert.equal(l.length, 21); assert.ok(l.some(y => y.id === 0 && y.pin)); l = putGame(l, g(0)); assert.ok(l[0].id === 0 && l[0].pin); l = pinGame(l, 0); assert.equal(putGame(l, g(99)).length, 20);
});

test('強さ81から上だけが新しい読み方を使い、バッジは前からのものも残っている', () => {
  assert.ok(!levelParams(80).plus && levelParams(81).plus && levelParams(100).plus);
  const ids = Badge.badges({ record: [], tsume: { solved: [], days: [] }, log: Badge.readLog(null), day: '2026-12-30' }).map(b => b.id);
  for (const id of ['first', 'win', 'row3', 'g30', 'lv40', 'lv60', 'lv80', 't10', 'clean', 'all1', 'all3', 'all5', 'all7', 'd3', 'd7', 'd30', 'book', 'drill', 'all9', 'all11', 'finish', 'castle1', 'castle5', 'style3', 'lv100']) assert.ok(ids.includes(id), id);
});

/* ---- バッチ11 ---- */
const Learn = require(dir + 'learn.js'), { readNotes, addNotes, markNote, nextNote, NMAX, DONE, addScore, readScores, growth, months, memoGame, legalMoves } = require(dir + 'ui.js');

test('はじめての練習: 全部の問題に正解があり、説明どおりの反則・詰みになる', () => {
  const { STAGES, board, enemies, path, fits, answers, line } = Learn;
  assert.equal(STAGES.length, Badge.STAGES); assert.equal(new Set(STAGES.map(s => s.id)).size, STAGES.length); const seen = new Set();
  for (const st of STAGES) for (const s of st.steps) {
    const g = board(s), before = snap(g), name = st.id + ' ' + s.text.slice(0, 12);
    assert.ok(s.text && (s.done || s.t === 'game'), name);
    if (s.t === 'take') {
      for (const p of g.board) if (p > 0) seen.add(p);
      assert.equal(path(g, s.n - 1), 0, name); let left = s.n; // いちばん短い手数
      while (enemies(g)) { const m = path(g, left--); assert.ok(m && g.legal().includes(m), name); Learn.step(g, m); } assert.equal(left, 0);
      continue;
    }
    if (s.t === 'find') {
      const a = answers(s), all = g.legal(); assert.ok(a.length && (all.length === 1 || s.goal === 'run' || a.length < all.length), name);
      if (s.goal === 'mate') for (const m of all) { const h = board(s); h.play(m); assert.equal(a.includes(m), !!h.result() && h.result().reason === '詰み', name); }
      if (['run', 'block', 'capture'].includes(s.goal)) { assert.ok(g.inCheck(), name); for (const m of all) assert.equal(['run', 'block', 'capture'].filter(k => fits(g, m, k)).length, 1, name); }
      if (s.goal === 'free') { assert.equal(a.length, 1); assert.ok(all.filter(m => g.board[m >> 7 & 127] < 0).length > 1); }
    }
    if (s.t === 'quiz') { const m = Joseki.toMove(s.move); assert.equal(g.legal().includes(m), s.yes, name); assert.ok(g.board[m >> 7 & 127] === 0 && ((m & 127) > 80 ? g.hand[0][(m & 127) - 81] : g.board[m & 127]) > 0, name); }
    if (s.t === 'game') {
      const ms = line(s); ms.forEach((m, i) => { assert.ok(g.legal().includes(m), name + (i + 1)); if (g.side > 0) assert.ok(s.notes[i], `${i + 1}手目の説明`); g.play(m); });
      assert.deepEqual(g.result(), { winner: 1, reason: '詰み' }); assert.ok(s.notes[ms.length]); continue;
    }
    assert.equal(snap(g), before, name);
  }
  assert.deepEqual([...seen].sort(), [1, 2, 3, 4, 5, 6, 7, 8]); // 8種類の駒が全部出る
});

test('中盤の手筋: 1手目のあと、相手がどう指しても説明の分だけ駒を得する', () => {
  const V = [0, 1, 3, 4, 5, 6, 8, 10, 0, 6, 6, 6, 6, 0, 12, 14];
  const mat = g => { let v = 0; for (const p of g.board) v += (p > 0 ? 1 : -1) * V[Math.abs(p)]; for (let t = 1; t < 8; t++) v += V[t] * (g.hand[0][t] - g.hand[1][t]); return v * g.side; };
  // 取り合いが終わるまで読む(取らずにやめてもよい。王手の時は、のがれる手を全部)
  const q = (g, a, b, d) => {
    const check = g.inCheck(); if (!d) return mat(g); let best = check ? -999 : mat(g); if (best >= b) return best; a = Math.max(a, best);
    for (const m of (check ? g.legal() : g.pseudo(true).filter(x => g.isLegal(x))).sort((x, y) => V[Math.abs(g.board[y >> 7 & 127])] - V[Math.abs(g.board[x >> 7 & 127])])) { g.make(m); const v = -q(g, -b, -a, d - 1); g.unmake(); best = Math.max(best, v); a = Math.max(a, v); if (a >= b) break; }
    return best;
  };
  const list = Joseki.LESSONS.filter(l => l.kind === '中盤'); assert.equal(list.length, 8); assert.deepEqual(list.map(l => l.id), Badge.MID);
  for (const l of list) {
    const g = Tsume.load([0, ...l.start]), h = Tsume.load([0, ...l.start]), ms = Joseki.movesOf(l), was = mat(g);
    ms.forEach((m, i) => { assert.ok(h.legal().includes(m), `${l.id} ${i + 1}手目`); h.play(m); }); assert.ok(l.points.length >= 3 && l.notes[0] && l.notes[ms.length]);
    assert.ok(!g.inCheck() && !g.inCheck(-1), l.id); g.make(ms[0]);
    for (const r of g.legal()) { g.make(r); const top = Math.max(...g.legal().map(m => { g.make(m); const v = -q(g, -1e9, 1e9, 6); g.unmake(); return v; })); assert.ok(top - was >= l.win, `${l.id} ${moveName(g, r)} ${top - was}`); g.unmake(); }
  }
  assert.ok(Joseki.LESSONS.every(l => ['囲い', '戦法', '受け方', '駒落ち', '中盤', '手筋', '囲いくずし'].includes(l.kind)));
});

test('復習ノート: 自分の悪手だけが入り、正解の回数を残し、いっぱいなら覚えた問題から消える', () => {
  for (const t of [null, '', '{', '{}', '5', '[null,{"id":3},{"id":"1-2","h":99}]']) assert.deepEqual(readNotes(t), []);
  const { moves } = randomGame(0, 40), mark = (side, drop) => ({ side, drop, best: 7, pv: [7, 8], why: 'わけ', mark: '×' }), marks = moves.map(() => null);
  marks[2] = mark(1, .2); marks[4] = mark(1, .5); marks[5] = mark(-1, .9); marks[6] = mark(1, .3); marks[8] = mark(1, .4);
  let l = addNotes([], { gid: 9, moves, marks, handicap: 0, me: 1, t: 100 });
  assert.deepEqual(l.map(x => x.id), ['9-4', '9-8', '9-6']); // 大きく落とした順に3つ
  for (const x of l) { assert.equal(x.moves.length, +x.id.split('-')[1]); assert.equal(x.bad, moves[x.moves.length]); assert.equal(legalMoves(x.moves, 0).length, x.moves.length); }
  assert.deepEqual(readNotes(JSON.stringify(l)), l);
  l = markNote(l, '9-8', true, 200); assert.equal(l[1].ok, 1); assert.equal(nextNote(l, '9-4').id, '9-6'); assert.equal(nextNote(l).at, 0);
  l = addNotes(l, { gid: 9, moves, marks, handicap: 0, me: 1, t: 300 }); assert.equal(l.length, 3); assert.equal(l.find(x => x.id === '9-8').ok, 1); assert.equal(l[0].t, 100); // 調べ直しても増えない
  assert.equal(markNote(l, '9-8', false, 400).find(x => x.id === '9-8').ok, 0);
  l = l.map(x => ({ ...x, ok: x.id === '9-6' ? DONE : x.ok })); assert.ok(nextNote(l).id !== '9-6'); assert.equal(nextNote(l.map(x => ({ ...x, ok: DONE }))), null);
  for (let i = 10; i < 23; i++) l = addNotes(l, { gid: i, moves, marks, handicap: 0, me: 1, t: 1000 + i }); assert.equal(l.length, NMAX);
  assert.ok(!l.some(x => x.id === '9-6') && l.some(x => x.id === '22-4')); assert.ok(addNotes(l, { gid: 9, moves, marks: [], handicap: 0, me: 1, t: 1 }).length === NMAX);
});

test('記録: 振り返りの点の移りかわり・月ごとの成績・メモ・つぎの目標', () => {
  for (const t of [null, '{', '[1]', '[{"t":1,"p":[1,2]}]']) assert.deepEqual(readScores(t), []);
  const d = (a, b, c) => ({ phases: [['序盤', a], ['中盤', b], ['終盤', c]].filter(x => x[1] !== null).map(([name, score]) => ({ name, score })) });
  let l = addScore([], 1, 1, { phases: [] }); assert.deepEqual(l, []);
  for (let i = 1; i <= 20; i++) l = addScore(l, i, i, d(90, i > 10 ? 80 : 60, i % 2 ? 50 : null)); l = addScore(l, 20, 20, d(90, 80, 50)); assert.equal(l.length, 20); assert.deepEqual(readScores(JSON.stringify(l)), l);
  assert.deepEqual(growth(l), { n: 10, rows: [{ name: '序盤', now: 90, old: 90 }, { name: '中盤', now: 80, old: 60 }, { name: '終盤', now: 50, old: 50 }], weak: '終盤' });
  assert.equal(growth(l.slice(0, 2)).weak, ''); assert.equal(growth([]).n, 0);
  const x = (y, m, r, lv, h = 0) => ({ t: new Date(y, m - 1, 15).getTime(), r, lv, h });
  assert.deepEqual(months([x(2026, 12, 1, 30), x(2027, 1, 1, 90, 5), x(2026, 12, -1, 50), x(2027, 1, 0, 20)]).map(m => [m.name, m.win, m.lose, m.draw, m.level]), [['2027年1月', 1, 0, 1, 0], ['2026年12月', 1, 1, 0, 30]]);
  const g = { id: 1, h: 0, moves: [1], names: ['', ''], r: null }; let k = memoGame(pinGame([g], 1), 1, ' よい対局 '); assert.equal(k[0].memo, 'よい対局'); k = putGame(k, g); assert.ok(k[0].pin && k[0].memo === 'よい対局'); // 続きを指してもメモは残る
  const b = Badge.badges({ record: [], tsume: { solved: [], days: [] }, log: { ...Badge.readLog(null), learn: ['a', 'b', 'c'] }, day: '2026-12-30' }); assert.equal(Badge.goal(b).id, 'learn'); assert.equal(Badge.goal([]), null);
});

test('思考の高速化: まとめて計算する形勢が、前からの2つの計算の合計と同じ', () => {
  for (let k = 0; k < 44; k++) { const { g } = randomGame(k % 11, 20 + k * 3); assert.ok(Math.abs(Engine.evaluatePlus(g) - Engine.evaluate(g) - Engine.danger(g)) < 1e-6); }
});

/* ---- バッチ13 ---- */
const UI = require(dir + 'ui.js');

test('詰将棋: 左右を入れかえても同じ手数で正解は1つ。3分チャレンジの順と保存', () => {
  const { PROBLEMS, load, mates, mirror, rushOrder, readRush, RUSH } = Tsume;
  for (const p of PROBLEMS.filter((x, i) => x[0] <= 5 && i % 4 === 0)) {
    const q = mirror(p), g = load(p), h = load(q); assert.deepEqual(mirror(q), p); for (let i = 0; i < 81; i++) assert.equal(h.board[i], g.board[(i / 9 | 0) * 9 + 8 - i % 9]);
    assert.equal(mates(h, p[0]).length, 1, q[1]); if (p[0] > 1) assert.equal(mates(h, p[0] - 2, 1).length, 0, q[1]);
  }
  for (const r of RUSH) { const a = rushOrder(r.kinds), n = PROBLEMS.filter(p => r.kinds.includes(p[0])).length; assert.equal(a.length, n); assert.ok(a.every(p => r.kinds.includes(p[0]))); assert.equal(new Set(a.map(p => [p[1], mirror(p)[1]].sort().join() + p[2])).size, n); }
  const none = { best: { easy: 0, mid: 0, hard: 0 }, last: [] };
  for (const t of [null, '', '{', '5', '[]', '{"best":3,"last":4}', '{"best":{"easy":-1,"mid":"x"},"last":[null,{"t":1,"n":1,"k":"zzz"}]}']) assert.deepEqual(readRush(t), none, t);
  const ok = { best: { easy: 12, mid: 0, hard: 3 }, last: [{ t: 5, k: 'easy', n: 12, miss: 1 }] }; assert.deepEqual(readRush(JSON.stringify(ok)), ok);
});

test('お正月の詰将棋: 盤が左右対称で正解は1つだけ。1日1問ずつ開く', () => {
  const { FEST, PROBLEMS, load, mates, solution, mirror, festival } = Tsume; assert.equal(FEST.length, 7);
  for (const p of FEST) {
    assert.equal(mirror(p)[1], p[1]); assert.ok(!PROBLEMS.some(q => q[1] === p[1] && q[2] === p[2])); assert.equal(mates(load(p), p[0] - 2, 1).length, 0);
    const g = load(p), line = solution(p); assert.equal(line.length, p[0]); line.forEach((m, i) => { if (i % 2 === 0) assert.deepEqual(mates(g, p[0] - i), [m], p[1]); g.play(m); }); assert.equal(g.result().reason, '詰み');
  }
  assert.deepEqual(['2026-12-24', '2026-12-25', '2026-12-31', '2027-01-01', '2027-01-05', '2027-01-15', '2027-01-16'].map(d => { const f = festival(d); return f && [f.year, f.open]; }), [null, [2027, 0], [2027, 0], [2027, 1], [2027, 5], [2027, 7], null]);
  const b = (fest, seen = []) => Badge.badges({ record: [], tsume: { solved: [], days: [] }, log: { ...Badge.readLog(null), fest, seen }, day: '2027-01-08' });
  const full = y => [1, 2, 3, 4, 5, 6, 7].map(i => `${y}:${i}`), of = (l, id) => l.find(x => x.id === id);
  assert.equal(of(b(full(2027)), 'fest').got, true); assert.deepEqual([of(b([...full(2027).slice(0, 4), ...full(2028).slice(0, 5)]), 'fest')].map(x => [x.have, x.got]), [[5, false]]);
  assert.ok(b([]).every(x => !x.got)); assert.ok(of(b([], ['book']), 'book').got); // もらったバッジは、手順がふえても消えない
});

test('囲いくずし: 相手は本物の囲いの形で、正解は1つだけ。最後は詰み', () => {
  const list = Joseki.LESSONS.filter(l => l.kind === '囲いくずし'); assert.equal(list.length, 5); assert.deepEqual(list.map(l => l.id), Badge.BREAK);
  const want = { bmino1: 'mino', bmino2: 'mino', byagura: 'kinyagura', banaguma: 'anaguma-i', bfuna: 'funa' };
  for (const l of list) {
    const g = Tsume.load([0, ...l.start]), h = Tsume.load([0, ...l.start]), ms = Joseki.movesOf(l), c = Joseki.castleOf(g, -1);
    assert.equal(c && c.id, want[l.id], l.id);
    assert.ok(!g.inCheck(-1)); assert.equal(Engine.mateMoves(g, ms.length - 2).length, 0);
    ms.forEach((m, i) => { assert.ok(h.legal().includes(m), l.id + i); if (i % 2 === 0) assert.deepEqual([...new Set(Engine.mateMoves(h, ms.length - i).map(x => x & 16383))], [m & 16383], l.id + i); h.play(m); }); // 成っても成らなくても詰む手は同じ手とみなす
    assert.deepEqual(h.result(), { winner: 1, reason: '詰み' }); assert.ok(l.points.length >= 3); for (let i = 0; i <= ms.length; i++) assert.ok(l.notes[i], l.id + i);
  }
});

test('復習の間隔: 正解するたびに次の日がのび、5回つづけると卒業。まちがえると、すぐもう一度', () => {
  const { wait, dueNotes, nextDue, GAPS } = UI, day = (d, h = 12) => new Date(2027, 0, d, h).getTime(), x = (ok, at, id = 'a') => ({ id, ok, at, t: 1 });
  assert.deepEqual(GAPS, [0, 1, 3, 14, 30]); assert.equal(wait(x(0, 0), day(1)), 0); assert.equal(wait(x(0, day(1)), day(1)), 0);
  assert.equal(wait(x(1, day(1, 23)), day(1, 23)), 1); assert.equal(wait(x(1, day(1, 23)), day(2, 1)), 0); // 時刻でなく日付で数える
  assert.equal(wait(x(2, day(1)), day(2)), 2); assert.equal(wait(x(3, day(1)), day(15)), 0); assert.equal(wait(x(4, day(1)), day(30)), 1); assert.equal(wait(x(5, day(1)), day(400)), Infinity);
  const l = [x(1, day(3), 'a'), x(3, day(1), 'b'), x(0, day(3), 'c'), x(0, 0, 'd'), x(5, day(1), 'e')];
  assert.deepEqual(dueNotes(l, day(3)).map(y => y.id), ['c', 'd']); assert.equal(nextDue(l, day(3)).id, 'd'); assert.equal(nextDue(l, day(3), 'd').id, 'c');
  assert.equal(nextDue([l[2]], day(3), 'c').id, 'c'); assert.equal(nextDue([l[4]], day(9)), null); assert.equal(nextDue(l.slice(0, 2), day(20)).id, 'a'); // 覚えていないものが先
});

test('悪手の種類: 説明の文から分け、最近10局とその前をくらべる', () => {
  const { habitOf, countHabits, habits, addScore, readScores, HABITS } = UI, k = (...a) => a.map(habitOf);
  assert.deepEqual(k('５二金からの詰みがありました', 'このあと５二金から、玉が詰まされそうです', '玉が詰んでしまいました', 'このあと８八角が、王手と飛車取りになります', 'このあと５四桂で、金と銀を同時にねらわれます', 'このあと２四飛で、銀をただで取られてしまいます。前から取られそうだった駒です'), ['mate', 'mated', 'mated', 'fork', 'fork', 'hang']);
  assert.deepEqual(k('取られそうな銀を、先に動かすところでした', 'このあと２三飛成で、飛車に成りこまれます', '５五角で、銀を取る手がありました', '２三飛成で、龍を作る手がありました', '駒をすぐに損する手ではありませんが、形勢が相手にかたむきました', '', undefined), ['hang', 'promo', 'miss', 'miss', 'other', 'other', 'other']);
  assert.equal(new Set(HABITS.map(h => h[0])).size, 7);
  assert.deepEqual(countHabits([null, { side: 1, why: '玉が詰んでしまいました' }, { side: -1, why: '' }, { side: 1, why: '' }], 1), { mated: 1, other: 1 });
  const d = { phases: [{ name: '序盤', score: 80 }] }; let l = addScore([], 0, 1, d); // 前の版の記録(種類なし)は数えない
  for (let i = 1; i <= 20; i++) l = addScore(l, i, i + 1, d, i > 10 ? { hang: 1 } : { hang: 2, mate: i % 2 });
  l = readScores(JSON.stringify(l)); assert.equal(l.length, 21); const h = habits(l); assert.equal(h.n, 10); assert.deepEqual(h.rows.map(x => [x.id, x.now, x.old]), [['hang', 1, 2], ['mate', 0, .5]]);
  assert.deepEqual(habits([]), { n: 0, rows: [] }); assert.deepEqual(habits(l.slice(0, 1)).rows, []);
});

test('候補の手: ちがう手をいい順に返し、局面は変えない。詰みは1番目に出る', () => {
  for (const n of [0, 30, 70]) { const { g } = randomGame(0, n); if (g.result()) continue; const b = snap(g), c = Engine.candidates(g, 3, 60); assert.equal(snap(g), b); assert.equal(c.length, Math.min(3, g.legal().length)); assert.equal(new Set(c.map(x => x.move)).size, c.length); c.forEach((x, i) => { assert.ok(g.legal().includes(x.move)); assert.equal(x.pv[0], x.move); assert.ok(!i || c[i - 1].score >= x.score); }); }
  const c = Engine.candidates(setup([[at(5, 9), 8], [at(5, 1), -8], [at(5, 3), 1]], 1, [{ 5: 1 }, {}]), 3, 60); assert.equal(c[0].move, drop(5, at(5, 2))); assert.ok(c[0].score > 900000 && c[1].score < c[0].score);
  const one = setup([[at(5, 9), 8], [at(5, 1), -8], [at(5, 8), -5], [at(5, 7), -1]]); assert.equal(Engine.candidates(one, 3, 30).length, one.legal().length); // 指せる手が少ない時は、ある分だけ
});

/* ---- バッチ15: 操作の整理 ---- */
test('対局の画面: いつも出すボタンは少しだけ。ほかはメニューから全部開ける', () => {
  const html = readFileSync(dir + 'index.html', 'utf8'), body = html.slice(html.indexOf('<body>'), html.indexOf('<div class="over"')), out = body.replace(/<div id="kifu" hidden>[\s\S]*?\n<\/div>/, '');
  const ids = [...out.matchAll(/<(?:button|a)[^>]* id="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(ids, ['again', 'rev', 'undo', 'hint', 'resign', 'new', 'menu']); // 常に出すボタンをふやさない
  assert.ok(!out.includes('class="btn"'));
  const menu = html.slice(html.indexOf("ShogiUI.menuButton($('menu')"));
  for (const h of ['learn.html', 'tsume.html', 'rush.html', 'make.html', 'joseki.html', 'note.html', 'kifu.html', 'duo.html', 'online.html']) assert.ok(menu.includes(`href: '${h}'`), h);
  for (const r of ['ShogiUI.guide', 'ShogiBadge.castles', 'showKifu', 'showReview', 'ShogiUI.showRecord', 'ShogiUI.settingRows']) assert.ok(menu.includes(r), r);
  assert.deepEqual([...menu.matchAll(/\{ name: '([^']+)'/g)].map(m => m[1]), ['学ぶ', '記録', '対戦', '設定']);
});
test('設定: どの画面からも1つのボタンで開き、前と同じ保存を使う', () => {
  for (const f of ['tsume', 'kifu', 'joseki', 'duo', 'learn', 'note', 'rush', 'next', 'make', 'eye', 'finish']) { const h = readFileSync(dir + f + '.html', 'utf8'); assert.ok(h.includes("ShogiUI.settingButton($('look')"), f); assert.ok(!/id="(tap2|sound)"/.test(h), f); }
  const ui = readFileSync(dir + 'ui.js', 'utf8');
  for (const k of ["'shogi-look'", "'shogi-tap2'", "'shogi-v1'", "'shogi-games'"]) assert.ok(ui.includes(k), k);
});

/* ---- バッチ17: 次の一手・級と段・今日の練習・よかった手 ---- */
const Next = require(dir + 'next.js');
test('次の一手: 全問が実際に指せる手順で、おすすめは飛びぬけていい手。説明の駒の場所も合う', () => {
  const { PROBLEMS, KINDS, movesOf } = Next; assert.equal(PROBLEMS.length, Badge.NEXT); assert.equal(new Set(PROBLEMS.map(p => p.id)).size, PROBLEMS.length); assert.equal(new Set(PROBLEMS.map(p => p.moves)).size, PROBLEMS.length);
  assert.deepEqual(KINDS.map((_, k) => PROBLEMS.filter(p => p.kind === k).length), [12, 12, 12, 12, 12, 12]);
  PROBLEMS.forEach((p, i) => {
    const g = new Game(), ms = movesOf(p); ms.forEach(m => { assert.ok(g.legal().includes(m), p.id); g.play(m); });
    const last = ms[ms.length - 1] >> 7 & 127, name = UI.moveName(g, p.best, last); assert.ok(!g.result() && (!g.inCheck() || p.kind === Next.SAVE), p.id);
    const h = new Game(); ms.forEach(m => h.play(m)); assert.ok(p.pv.length >= 3); for (const m of p.pv) { assert.ok(h.legal().includes(m), p.id); h.play(m); }
    assert.ok(p.hint.length > 5 && p.why.length > 20 && !p.hint.includes(name.replace(/打$/, '')), p.id); assert.equal(p.best, p.pv[0]);
    if (p.kind === Next.MATE || p.kind === Next.YOSE || !mineOf(PROBLEMS).includes(p)) return; // 読み直しは時間がかかるので、SHARD で分けられる
    const [a, b] = Engine.candidates(g, 2, 700); assert.equal(a.move, p.best, p.id); assert.ok(UI.chance(a.score) - UI.chance(b.score) > .1, `${p.id} ${a.score} ${b.score}`);
  });
  // 説明に書いた「金で取ってきたら２三龍で詰み」
  const q = PROBLEMS.find(p => p.id === 'n17'), g = new Game(); movesOf(q).forEach(m => g.play(m)); g.play(q.best); g.play(mv(at(4, 3), at(4, 4))); g.play(mv(at(6, 3), at(2, 3))); assert.equal(g.result().reason, '詰み');
});
test('次の一手: 今日の1問は同じ日なら同じで、72日で全部出る。2026年のうちは前の版と同じ', () => {
  const day = i => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10), a = Array.from({ length: 72 }, (_, i) => Next.daily(day(i)));
  assert.equal(Next.daily('2026-12-30'), Math.floor(Date.UTC(2026, 11, 30) / 864e5) * 13 % 36); assert.equal(Next.daily('2026-12-31'), Math.floor(Date.UTC(2026, 11, 31) / 864e5) * 13 % 36); assert.equal(new Set(a).size, 72); assert.equal(Next.daily('2027-01-01'), Next.daily('2027-01-01')); assert.ok(a.every(i => Next.PROBLEMS[i]));
});
test('級と段: 前からの戦績だけで決まり、平手で2回勝つと上がる。駒落ちは11級まで', () => {
  const x = (r, lv, h = 0) => ({ r, lv, h }), at = l => { const g = UI.grade(l); return [g.name, g.next]; };
  assert.deepEqual(at([]), ['', '12級']); assert.deepEqual(at([x(-1, 5)]), ['12級', '11級']); assert.deepEqual(at([x(1, 90, 5), x(1, 90, 5), x(1, 90, 5)]), ['11級', '10級']);
  assert.deepEqual(at([x(1, 1)]), ['11級', '10級']); assert.deepEqual(at([x(1, 1), x(1, 1)]), ['10級', '9級']); assert.equal(UI.grade([x(1, 1)]).how, '平手で、強さ1以上にあと1回勝つ');
  assert.deepEqual(at([x(1, 52), x(1, 31)]), ['4級', '3級']); assert.deepEqual(at([x(1, 52), x(1, 50), x(-1, 1)]), ['初段', '二段']); assert.equal(UI.grade([x(1, 50), x(1, 50)]).at, UI.DAN); assert.deepEqual(at([x(1, 100), x(1, 100)]), ['六段', '']);
  let list = [], top = 0; for (let i = 0; i < 200; i++) { list = [...list, x(rnd(3) - 1, 1 + rnd(100), rnd(3) ? 0 : 5)]; const g = UI.grade(list); assert.ok(g.at >= top); top = g.at; } // 負けても下がらない
  const b = Badge.badges({ record: [x(1, 50), x(1, 60)], tsume: { solved: [], days: [] }, log: { ...Badge.readLog(null), next: Next.PROBLEMS.map(p => p.id) }, day: '2027-01-08' }); for (const id of ['dan', 'next10', 'nextall']) assert.ok(b.find(y => y.id === id).got, id);
});
test('よかった手: 相手の悪手のあとのいい手と、詰みを見つけた手だけ', () => {
  const ms = [mv(at(7, 7), at(7, 6)), mv(at(3, 3), at(3, 4)), mv(at(2, 7), at(2, 6)), mv(at(8, 3), at(8, 4)), mv(at(2, 6), at(2, 5)), mv(at(8, 4), at(8, 5))], r = (v, best = 0) => ({ v, best });
  const rates = [r(0, ms[0]), r(0, 1), r(0, 1), r(0, 1), r(900, ms[4]), r(900, 1), r(900, 1)], bad = { side: -1, drop: .3, name: '悪手' }, marks = [null, null, null, bad, null, null];
  assert.deepEqual(UI.goods(ms, rates, marks, 1).map(x => x.n), [5]); assert.ok(UI.goods(ms, rates, marks, 1)[0].why.includes('悪手')); assert.deepEqual(UI.goods(ms, rates, marks, -1), []);
  assert.deepEqual(UI.goods(ms, rates, [], 1), []); assert.deepEqual(UI.goods(ms, rates.map((x, i) => i === 4 ? r(900, 1) : x), marks, 1), []); // おすすめとちがう手は入れない
  assert.deepEqual(UI.goods(ms, [r(0, 1), r(0, 1), r(0, 1), r(0, 1), r(999997, ms[4]), r(999998, 1), r(999998)], [], 1).map(x => x.why), ['玉の詰みを見つけました']);
  assert.deepEqual(UI.goods([], [], [], 1), []); assert.deepEqual(UI.goods(ms, rates.slice(0, 3), [], 1), []);
});
test('今日の練習: はじめての人・復習がある日・終わった日で中身が変わる', () => {
  const log = Badge.readLog(null), tsume = { solved: [], days: [] }, day = '2027-01-08', base = { record: [], tsume, log, day, due: 0, did: false, kind: 3 }, now = new Date(2027, 0, 8, 12).getTime(), rec = [{ t: now, r: 1, lv: 5, h: 0 }];
  assert.deepEqual(Badge.plan(base).map(x => [x.name, x.done]), [['はじめての練習', false], ['今日の次の一手', false], ['対局して振り返る', false]]);
  const p = Badge.plan({ ...base, record: rec, due: 2 }); assert.deepEqual(p.map(x => x.href), ['tsume.html?day=1', 'next.html', 'note.html']); assert.ok(p[2].text.includes('2問') && !p[2].done);
  assert.ok(Badge.plan({ ...base, record: rec, tsume: { solved: [], days: [day] }, log: { ...log, days: [day], nday: [day] }, did: true }).every(x => x.done)); assert.equal(Badge.plan({ ...base, log: { ...log, days: [day], nday: [day] } })[2].done, false); // 復習していない日に○を付けない
  assert.ok(Badge.plan({ ...base, record: rec })[2].done);
});
test('対局の画面: 新しい機能もメニューの中。オンラインは相手の手を読み上げ、書く中身は前と同じ', () => {
  const html = readFileSync(dir + 'index.html', 'utf8'), menu = html.slice(html.indexOf("ShogiUI.menuButton($('menu')")), on = readFileSync(dir + 'online.html', 'utf8');
  assert.ok(menu.includes("href: 'next.html'") && menu.includes('ShogiBadge.planSheet')); assert.ok(on.includes('ShogiUI.sayMove('));
  assert.ok(on.includes("{ handicap, moves: [], sente: null, gote: null, resigned: 0, undoBy: 0, no: Date.now() }"));
  const h = readFileSync(dir + 'next.html', 'utf8'); assert.ok(h.includes("ShogiUI.settingButton($('look')"));
});

/* ---- バッチ19: 受けと実戦の詰み・駒落ちの指し方・対局のまとめ・今日の練習の記録 ---- */
test('次の一手の詰み: 決まった手数で詰み、それより短くは詰まず、とどめの1手のほかは正解は1つだけ。読みは詰みまで', () => {
  for (const p of mineOf(Next.PROBLEMS.filter(p => p.kind === Next.MATE))) {
    const g = new Game(); Next.movesOf(p).forEach(m => g.play(m)); const n = p.pv.length; assert.ok(p.id[0] === 't' && n % 2 && n >= 3 && n <= 7, p.id);
    for (let k = 0; k < n; k++) { if (k % 2 === 0) { { const a = Engine.mateMoves(g, n - k); assert.ok(a.includes(p.pv[k]) && (a.length === 1 || k === n - 1), p.id + ' ' + k); } if (!k) assert.equal(Engine.findMate(g, n - 2), null, p.id); } g.play(p.pv[k]); }
    assert.equal(g.result().reason, '詰み', p.id);
  }
});
test('次の一手の受け: ほかの手は、王手をかける手のほかは全部すぐ詰まされる。おすすめは詰まされない', () => {
  for (const p of mineOf(Next.PROBLEMS.filter(p => p.kind === Next.SAVE))) {
    const g = new Game(); Next.movesOf(p).forEach(m => g.play(m)); assert.equal(p.id[0], 'u');
    if (!g.inCheck()) { g.side = -g.side; assert.ok(Engine.findMate(g, 5), p.id + ' ねらい'); g.side = -g.side; }
    for (const m of g.legal()) { g.make(m); const check = g.inCheck(), x = check ? 1 : Engine.findMate(g, 9, 60000); g.unmake(); if (m === p.best) assert.ok(check || !x, p.id); else assert.ok(x, p.id + ' ' + m); }
  }
});
test('駒落ちの指し方: 上手から始まり、全部の手が指せて説明どおりの形になる。どの手も形勢を大きく落とさない', () => {
  const { LESSONS, movesOf, noteAt, sq, bookMove } = Joseki, list = LESSONS.filter(l => l.h);
  assert.deepEqual(list.map(l => [l.id, HANDICAPS[l.h].name]), [['h6', '六枚落ち'], ['h4', '四枚落ち'], ['h2', '二枚落ち']]); assert.deepEqual(Badge.HANDI, list.map(l => l.id));
  for (const l of list) {
    const g = new Game(l.h), ms = movesOf(l); assert.equal(g.side, -1); assert.equal(ms.length % 2, 0); // 最後は自分の手
    let v = null;
    ms.forEach((m, i) => {
      assert.ok(g.legal().includes(m), `${l.id} ${i + 1}手目`);
      if (mineOf(list).includes(l)) { const s = g.side; if (v === null) v = think(g, { ms: 20000, maxDepth: 4, plus: true }).score; g.play(m); const w = -think(g, { ms: 20000, maxDepth: 4, plus: true }).score; if (s > 0) assert.ok(v - w < 250, `${l.id} ${i + 1}手目 ${v}→${w}`); v = -w; } else g.play(m);
    });
    for (const k in l.goal) assert.equal(g.board[sq(k)], l.goal[k], l.id + ' ' + k);
    assert.ok(l.kind === '駒落ち' && l.points.length >= 3 && !g.result() && l.notes[0] && l.notes[ms.length] && Object.keys(l.notes).every(n => +n % 2 === 0)); assert.ok(noteAt(l, 1));
  }
  for (let i = 0; i < 30; i++) assert.ok(!list.some(l => movesOf(l)[0] === bookMove([], i / 30))); // 平手の序盤に、駒落ちの手をまぜない
  const h = readFileSync(dir + 'index.html', 'utf8'), j = readFileSync(dir + 'joseki.html', 'utf8'); assert.ok(h.includes("'joseki.html?id=' + l.id") && j.includes(".get('id')"));
});
test('対局のまとめ: 分かれ目・逆転・勝てそうだった所を、読んだ数字どおりに言う', () => {
  const g = new Game(), ms = []; for (let i = 0; i < 60; i++) { const l = g.legal(), m = l[rnd(l.length)]; if (g.result()) break; g.play(m); ms.push(m); } assert.equal(ms.length, 60);
  const flat = v => ms.concat(0).map((_, i) => ({ v: v(i), best: 1 })), none = ms.map(() => null), at = (n, side, drop, why) => ms.map((_, i) => i === n - 1 ? { mark: '×', name: '悪手', side, drop, best: 1, pv: [], why } : null);
  assert.deepEqual(UI.story(ms.slice(0, 10), flat(() => 0).slice(0, 11), [], 1), []); assert.deepEqual(UI.story(ms, flat(() => 0).slice(0, 5), none, 1), []);
  assert.deepEqual(UI.story(ms, flat(() => 0), none, 1), ['30手目の形勢は、ほぼ互角でした']);
  const a = UI.story(ms, flat(i => i < 41 ? 900 : -900), at(41, 1, .6, 'このあと６六歩打で、飛車をただで取られてしまいます'), 1, 0, { winner: -1 });
  assert.equal(a.length, 4); assert.ok(a[0].includes('あなたが有利')); assert.ok(a[1].startsWith('大きな分かれ目は、41手目の▲') && a[1].includes('あなたの悪手') && a[1].includes('約82%から18%'), a[1]); assert.ok(a[2].includes('勝てそうな所')); assert.ok(a[3].includes('駒を損する手'));
  const b = UI.story(ms, flat(i => i < 42 ? -900 : 900), at(42, -1, .6, ''), 1, 0, { winner: 1 }); assert.ok(b[0].includes('相手が有利') && b[1].includes('相手の悪手') && b[2].includes('逆転') && b.length === 3);
  assert.deepEqual(UI.story(ms, flat(i => i * 20), none, 1, 0, { winner: 1 }).slice(1), ['大きな悪手はなく、少しずつ差がつきました']);
  assert.deepEqual(UI.story(ms, flat(i => i * -20), none, 1, 0, { winner: -1 }).slice(1), ['大きな悪手はなく、少しずつ差がつきました']);
  for (const w of [1, -1]) assert.equal(UI.story(ms, flat(() => 0), none, 1, 0, { winner: w }).length, 1); // 互角のまま時間切れ
  assert.ok(!UI.story(ms, flat(i => i * 20), none, 1, 0, { winner: -1 }).join().includes('少しずつ')); // 有利なまま時間切れ負け
  const c = UI.story(ms, flat(i => i < 41 ? 900 : i < 50 ? -900 : 900), at(41, 1, .6, ''), 1, 0, { winner: 1 }); assert.ok(!c.join().includes('大きな悪手はなく') && c.join().includes('逆転')); // 勝ったけれど自分に悪手
  assert.ok(UI.story(ms, flat(i => i < 41 ? -900 : 900), at(41, 1, .6, ''), -1, 0, { winner: -1 })[1].includes('相手の悪手')); // 後手から見ても同じ
});
test('今日の練習の記録とバッジ: 受け・詰み・駒落ち・5日', () => {
  const tsume = { solved: [], days: [] }, L = o => ({ ...Badge.readLog(null), ...o }), got = log => Badge.badges({ record: [], tsume, log, day: '2027-01-08' }).filter(b => b.got).map(b => b.id), ids = k => Next.PROBLEMS.filter(p => p.kind === k).map(p => p.id);
  assert.equal(Badge.badges({ record: [], tsume, log: L({}), day: '2027-01-08' }).length, 88);
  assert.deepEqual([ids(Next.SAVE).length, ids(Next.MATE).length], [Badge.NKIND, Badge.NKIND]);
  assert.deepEqual(got(L({ next: ids(Next.SAVE) })), ['next10', 'uke']); assert.deepEqual(got(L({ next: ids(Next.MATE) })), ['next10', 'kimeru']); assert.deepEqual(got(L({ drill: Badge.HANDI })), ['handi']); assert.deepEqual(got(L({ next: ids(0).concat(ids(1), ids(2)) })), ['next10']);
  assert.ok(got(L({ next: ids(0), seen: ['nextall'] })).includes('nextall')); // 前にもらった人の分は消えない
  const days = [1, 2, 3, 4, 5].map(n => `2027-01-0${n}`); assert.deepEqual(got(L({ full: days })), ['full5']); assert.deepEqual(Badge.readLog(JSON.stringify({ full: [...days, 'x', 3] })).full, days);
});

/* ---- バッチ21: 寄せ・攻めの受け方・あぶない手の知らせ・おすすめの練習 ---- */
test('次の一手の寄せ: まだ詰みはなく、王手でない手のうち必至になるのは1つだけ。読みは詰みまで', () => {
  const sure = (g, d = 7, cap = Infinity) => { let n = 0; for (const r of g.legal()) { g.make(r); const ok = g.inCheck() || !!Engine.findMate(g, d, cap); if (!g.inCheck()) n++; g.unmake(); if (!ok) return false; } return n > 0; };
  for (const p of mineOf(Next.PROBLEMS.filter(p => p.kind === Next.YOSE))) {
    const g = new Game(); Next.movesOf(p).forEach(m => g.play(m)); assert.equal(p.id[0], 'y'); assert.ok(!g.inCheck() && !Engine.findMate(g, 15, 300000), p.id + ' 詰みがある');
    for (const m of g.legal()) { g.make(m); const check = g.inCheck(), y = !check && !Engine.findMate(g, 5, 20000) && (m === p.best ? sure(g) : sure(g, 9, 20000)); g.unmake(); // ほかの手は9手まで読む
      if (m === p.best) assert.ok(y, p.id); else assert.ok(!y || (m & 16383) === (p.best & 16383), `${p.id} ${m} も必至`); }
    g.play(p.best); assert.ok(UI.chance(-think(g, { ms: 600, plus: true }).score) > .9, p.id + ' 王手をかけられても勝ち'); // 相手の王手もふくめて読む
    p.pv.slice(1).forEach(m => { assert.ok(g.legal().includes(m), p.id); g.play(m); }); assert.equal(g.result().reason, '詰み', p.id); assert.equal(p.pv.length % 2, 1);
  }
});
test('攻めの受け方: 全部の手が指せて説明どおりの形になり、自分の手は形勢を大きく落とさない。最後は互角か、よくなっている', () => {
  const { LESSONS, movesOf, sq, bookMove } = Joseki, list = LESSONS.filter(l => l.kind === '受け方'); assert.equal(list.length, 5); assert.deepEqual(list.map(l => l.id), Badge.GUARD); assert.ok(!Badge.BOOK.some(id => Badge.GUARD.includes(id))); assert.equal(Badge.BOOK.length, 12);
  for (const l of list) {
    const g = new Game(), ms = movesOf(l); assert.equal(ms.length % 2, 1); let v = null; // 最後は自分の手
    ms.forEach((m, i) => { assert.ok(g.legal().includes(m), `${l.id} ${i + 1}手目`); const s = g.side; if (!mineOf(list).includes(l)) return g.play(m); if (v === null) v = think(g, { ms: 20000, maxDepth: 4, plus: true }).score; g.play(m); const w = -think(g, { ms: 20000, maxDepth: 4, plus: true }).score; if (s > 0) assert.ok(v - w < 200, `${l.id} ${i + 1}手目 ${v}→${w}`); v = -w; });
    if (v !== null) assert.ok(-v > -100, `${l.id} ${-v}`);
    for (const k in l.goal) assert.equal(g.board[sq(k)], l.goal[k], l.id + ' ' + k); assert.ok(l.points.length >= 3 && !g.result() && l.notes[0] && l.notes[ms.length]);
  }
  for (let i = 0; i < 40; i++) { const m = bookMove([], i / 40); assert.ok(LESSONS.some(l => (l.kind === '囲い' || l.kind === '戦法') && movesOf(l)[0] === m)); } // コンピュータは、受け方の相手の攻めをまねしない
  assert.equal(bookMove(movesOf(list.find(l => l.id === 'uoni')).slice(0, 4)), 0);
});
test('あぶない手の知らせ: 駒をただで取られる手と詰まされる手だけ。おすすめの手は言わない', () => {
  const look = (g, m) => { const s = g.side, a = think(g, { ms: 300, plus: true }), snap0 = snap(g); g.make(m); const b = think(g, { ms: 300, plus: true }); g.unmake(); assert.equal(snap(g), snap0); return [UI.slipText(g, m, { v: a.score * s, best: a.move }, { v: -b.score * s, best: b.move }), UI.moveName(g, a.move)]; };
  const mk = u => { const g = new Game(); u.split(' ').filter(Boolean).forEach(x => g.play(Joseki.toMove(x))); return g; };
  const g = mk('7g7f 3c3d 2g2f 8c8d 2f2e 8d8e'), [t, best] = look(g, Joseki.toMove('2h2f')); assert.equal(typeof t, 'string'); assert.ok(!t || !t.includes(best));
  const h = mk('7g7f 3c3d'), [bad] = look(h, Joseki.toMove('8h5e')); assert.ok(bad.startsWith('このあと') && bad.includes('同角で、角をただで取られて'), bad); // 角の前へ、ただで出る手
  const k = mk('7g7f 3c3d'), [ok] = look(k, Joseki.toMove('2g2f')); assert.equal(ok, '');
  const w = mk('7g7f 3c3d 2g2f 8c8d'); w.side = -1; assert.equal(look(w, Joseki.toMove('8d8e'))[0], ''); // 後手でも符号が合う
  const n = setup([[at(5, 9), 8], [at(5, 7), -5], [at(1, 9), 2], [at(5, 1), -8], [at(9, 7), 1]], 1, [{}, { 5: 1 }]), [dead] = look(n, mv(at(9, 7), at(9, 6))); assert.ok(dead === '' || dead.includes('詰まされ')); // どう指しても詰む時は、だまっている
  assert.equal(UI.slipText(h, Joseki.toMove('2g2f'), { v: 900, best: 1 }, { v: -900, best: 0 }), ''); // 理由を言えない時は出さない
});
test('設定と画面: 新しい設定は最初はオフ。前の保存もそのまま。いつも出すボタンはふやさない', () => {
  const ui = readFileSync(dir + 'ui.js', 'utf8'), h = readFileSync(dir + 'index.html', 'utf8'), next = readFileSync(dir + 'next.html', 'utf8'), j = readFileSync(dir + 'joseki.html', 'utf8');
  assert.ok(ui.includes("slip: false") && ui.includes("o.slip === true")); assert.ok(h.includes("['promo', 'confirm', 'slip']")); assert.ok(j.includes("['受け方', '相手の攻めの受け方']")); assert.ok(next.includes("get('k')"));
  for (const [id, , , tip, href] of UI.HABITS) { assert.ok(tip, id); const q = href.match(/^(next|joseki)\.html\?(k|id)=(.+)$/); if (q) assert.ok(q[1] === 'next' ? Next.KINDS[+q[3]] : Joseki.LESSONS.some(l => l.id === q[3]), href); }
  const got = log => Badge.badges({ record: [], tsume: { solved: [], days: [] }, log: { ...Badge.readLog(null), ...log }, day: '2027-02-08' }).filter(b => b.got).map(b => b.id);
  assert.deepEqual(got({ next: Next.PROBLEMS.filter(p => p.kind === Next.YOSE).map(p => p.id) }), ['next10', 'yose']); assert.deepEqual(got({ drill: Badge.GUARD }), ['guard']);
  assert.ok(got({ castle: Joseki.CASTLES.slice(0, 10).map(c => c.id) }).includes('castle10')); assert.ok(got({ full: Array.from({ length: 20 }, (_, i) => `2027-01-${String(i + 1).padStart(2, '0')}`) }).includes('full20'));
});

/* ---- バッチ23: 詰将棋をつくる ---- */
const Maker = require(dir + 'maker.js'), Tsu = require(dir + 'tsume.js');
test('つくる: 9手までの全部の問題を、読む・書く・リンクの文字にしても同じ。手数と「答えは1つ」も合う', () => {
  for (const p of Tsu.PROBLEMS.filter(p => !p[3] && p[0] <= 9)) {
    const x = Maker.read(p[1], p[2]); assert.ok(x, p[1]); assert.equal(Maker.write(x.board, x.hand)[0], p[1]); assert.equal(Maker.fault(x.board, x.hand), '', p[1]);
    const c = Maker.toCode(x.board, x.hand), y = Maker.fromCode(c); assert.match(c, /^[\w.~-]+$/); assert.equal(encodeURIComponent(c), c); assert.deepEqual([[...y.board], [...y.hand]], [[...x.board], [...x.hand]]);
    if (p[0] > 5) continue;
    const r = Maker.solve(x.board, x.hand); assert.deepEqual([r.n, r.firsts.length, r.sure], [p[0], 1, true], p[1]); assert.equal(r.line.length, p[0]);
    const g = Tsu.load([r.n, ...Maker.write(x.board, x.hand)]); r.line.forEach(m => { assert.ok(g.legal().includes(m)); g.make(m); }); assert.ok(g.inCheck() && !g.hasLegal());
  }
});
test('つくる: こわれた文字は読まない。置き方のまちがいを言葉で返す', () => {
  const E = '9/9/9/9/9/9/9/9', C = E.replaceAll('/', '_');
  for (const [s, h] of [[E, '-'], ['4k4/' + E + '/9', '-'], ['4k5/' + E, '-'], ['4kk3/' + E, '-'], ['4K4/' + E, '-'], ['+k8/' + E, '-'], ['+G8/' + E, '-'], ['rrr6/' + E, '-'], ['k8/' + E, '3R'], ['k8/' + E, 'RR'], ['k8/' + E, '0R'], ['k8/' + E, 'K'], ['k8/' + E, ''], ['k+8/' + E, '-'], [null, '-'], [E, null], ['0k8/' + E, '-'], ['RRk6/' + E, 'R']]) assert.equal(Maker.read(s, h), null, s + ' ' + h);
  for (const c of [null, undefined, 5, '', '.', 'a.b.c', 'k8_' + C, 'k8_' + C + '.R.R', 'x'.repeat(5000), '__proto__', 'k8_' + C + '.r']) assert.equal(Maker.fromCode(c), null, String(c).slice(0, 20));
  const f = (s, h = 'G') => { const x = Maker.read(s, h); return Maker.fault(x.board, x.hand); };
  assert.ok(f('9/' + E).includes('玉方の玉')); assert.ok(f('4k4/' + E, '-').includes('攻め方の駒')); assert.ok(f('k8/4P4/4P4/9/9/9/9/9/9').includes('５の筋に、攻め方の歩が2つ')); assert.ok(f('k8/4p4/4p4/9/9/9/9/9/9').includes('玉方の歩が2つ')); assert.equal(f('k8/4+P4/4P4/9/9/9/9/9/9'), '');
  assert.ok(f('k3P4/' + E).includes('５一の歩')); assert.ok(f('k8/4N4/9/9/9/9/9/9/9').includes('５二の桂')); assert.ok(f('k8/9/9/9/9/9/9/9/4l4').includes('５九の香')); assert.equal(f('k3n4/' + E), ''); assert.ok(f('4k4/4G4/9/9/9/9/9/9/9').includes('もう王手'));
});
test('つくる: 正解が2つ・詰まない・いらない駒・調べきれない時・送られた問題のたしかめ', () => {
  const s = (a, h, n) => { const x = Maker.read(a, h); return Maker.solve(x.board, x.hand, n); };
  const two = s('4k4/9/4P4/9/9/9/9/9/9', '2R2B4G'); assert.ok(two.n === 1 && two.sure && two.firsts.length >= 1);
  assert.deepEqual([s('4k4/9/9/9/9/9/9/9/9', 'G').n, s('4k4/9/9/9/9/9/9/9/9', 'G').sure], [0, true]);
  const w = s('4k4/9/4P4/9/9/9/9/9/L8', 'G'); assert.deepEqual([w.n, w.waste], [1, [72]]); assert.deepEqual(s('4k4/9/4P4/9/9/9/9/9/9', 'G').waste, []);
  const big = s('4k4/9/9/9/9/9/9/9/9', '2R2B4G', 3000); assert.ok(!big.sure);
  const v = Maker.verify('4k4_9_4P4_9_9_9_9_9_9.G'); assert.deepEqual(v.p, [1, '4k4/9/4P4/9/9/9/9/9/9', 'G']); assert.equal(Tsu.reply((() => { const g = Tsu.load(v.p); g.make(v.firsts[0]); return g; })(), 0).move, 0);
  // 重い問題: 調べる数に全体の上限があり、送られた問題を開く時は「いらない駒」を調べない
  assert.equal(Maker.verify('7bR_9_7k1_6P1s_5N3_9_9_9_9.R2SLP'), null); assert.deepEqual(Maker.verify('4k4_9_4P4_9_9_9_9_9_L8.G').waste, []); assert.ok(v.line.length === 1);
  for (const p of Tsu.PROBLEMS.filter(p => p[0] === 7).slice(0, 6)) { const x = Maker.read(p[1], p[2] || '-'), r = Maker.solve(x.board, x.hand, Maker.NODES, false); assert.deepEqual([r.n, r.sure, r.line.length], [7, true, 7]); }
  for (const c of ['4k4_9_9_9_9_9_9_9_9.G', '4k4_4G4_9_9_9_9_9_9_9.G', '9_9_9_9_9_9_9_9_9.G', 'x', null]) assert.equal(Maker.verify(c), null);
});
test('つくる: 保存はこわれていても読める。題名は12文字まで。数の上限。バッジ', () => {
  for (const t of [null, '', '{', '[]', '5', '{"list":5}', '{"list":[null,{},{"code":"x","n":1,"t":1}],"draft":7,"name":{}}']) { const r = Maker.readMake(t); assert.ok(r.draft === '' && !r.list.length && typeof r.name === 'string', t); }
  const c = i => `4k4_9_4P4_9_9_9_9_9_${i % 8 ? i % 8 : ''}L${8 - i % 8 || ''}.${1 + (i / 8 | 0) > 1 ? 1 + (i / 8 | 0) : ''}G`, list = Array.from({ length: 32 }, (_, i) => ({ code: c(i), n: 1, t: i + 1, name: 'あ'.repeat(40) }));
  const r = Maker.readMake(JSON.stringify({ list: [...list, list[31]], draft: c(1), name: ' a\u202eb\n ' })); assert.equal(r.list.length, Maker.KEEP); assert.equal(r.list[29].code, c(31)); assert.equal(r.list[0].name.length, 12); assert.equal(r.name, 'ab'); assert.equal(r.draft, c(1));
  const got = log => Badge.badges({ record: [], tsume: { solved: [], days: [] }, log: { ...Badge.readLog(JSON.stringify(log)) }, day: '2027-01-08' }).filter(b => b.got).map(b => b.id);
  assert.deepEqual(got({ made: ['a'] }), ['make1']); assert.deepEqual(got({ made: ['a', 'b', 'c', 'd', 'e'] }), ['make1', 'make5']); assert.deepEqual(got({ guest: ['a'] }), ['guest1']); assert.deepEqual(got({}), []);
});

/* ---- バッチ25: ミニ将棋(5×5) ---- */
const Ms = require('../../games/shogi/mini.js');
test('ミニ将棋: 手の数え上げが、5五将棋の決まった数と合う', () => {
  const perft = (g, d) => { if (!d) return 1; let n = 0; for (const m of g.legal()) { const w = g.make(m); n += perft(g, d - 1); g.undo(m, w); } return n; };
  assert.deepEqual([1, 2, 3, 4].map(d => perft(new Ms.Mini(), d)), [14, 181, 2512, 35401]);
});
// 局面をじかに作る: 盤の文字(大文字が先手)と先手・後手の持ち駒
const mini = (rows, a = '', b = '', side = 1) => { const g = new Ms.Mini(), T = { P: 1, S: 4, G: 5, B: 6, R: 7, K: 8 }; g.board = Int8Array.from([...rows.replaceAll('/', '')].map(c => c === '.' ? 0 : T[c.toUpperCase()] * (c < 'a' ? 1 : -1))); g.hand = [a, b].map(h => { const x = new Int8Array(8); for (const c of h) x[T[c]]++; return x; }); g.side = side; g.keys = [g.key()]; g.chk = [g.inCheck()]; return g; };
const mmv = (from, to, up = 0) => to << 7 | from | up << 14;
test('ミニ将棋: 成り・二歩・動けない所・打ち歩詰め・王手をほうっておけない', () => {
  let g = mini('....k/...../P..../...../K....', 'P'), l = g.legal();
  assert.ok(!l.includes(mmv(82, 0)) && !l.some(m => (m & 127) === 82 && (m >> 7) % 5 === 0) && l.includes(mmv(82, 11))); // いちばん奥と、二歩の筋には打てない
  g = mini('....k/P..../...../...../K....'); l = g.legal(); assert.ok(l.includes(mmv(5, 0, 1)) && !l.includes(mmv(5, 0))); // 歩は奥で必ず成る
  g = mini('....k/S..../...../...../K....'); l = g.legal(); assert.ok(l.includes(mmv(5, 0, 1)) && l.includes(mmv(5, 0)));
  g = mini('....k/..R../...../...../K....'); assert.ok(g.legal().includes(mmv(7, 2, 1)) && !g.legal().includes(mmv(7, 8, 1))); // 奥へ入る時だけ成れる
  g = mini('..R.k/...../...../...../K....', '', '', 1); assert.ok(g.legal().includes(mmv(2, 12, 1))); // 奥から出る時も成れる
  g = mini('...rk/...../...G./...../...K.'); assert.ok(!g.legal().includes(mmv(13, 12))); // 玉の前の駒は、王手になるので動けない
  // 打ち歩詰め: １二に歩を打つと詰む形は指せない。同じ形で金なら打てる
  g = mini('..Rgk/...../...G./...../K....', 'PG'); assert.ok(!g.legal().includes(mmv(82, 9))); assert.ok(g.legal().includes(mmv(86, 9)));
  g.play(mmv(86, 9)); assert.deepEqual(g.result(), { winner: 1, reason: '詰み' });
});
test('ミニ将棋: 同じ局面4回・王手をかけ続けた反則・200手で引き分け', () => {
  const again = (g, l) => { let r = null; for (let i = 0; i < 40 && !(r = g.result()); i++) { assert.ok(g.legal().includes(l[i % l.length]), `${i}`); g.play(l[i % l.length]); } return r; };
  assert.deepEqual(again(new Ms.Mini(), [mmv(21, 16), mmv(3, 8), mmv(16, 21), mmv(8, 3)]), { winner: -1, reason: '同じ局面が4回' });
  // 先手の飛車が王手をかけ続け、後手の玉が行ったり来たりする → 先手の負け。後手がかけ続けたら後手の負け
  assert.deepEqual(again(mini('....k/...../...R./...../K....'), [mmv(13, 14), mmv(4, 3), mmv(14, 13), mmv(3, 4)]), { winner: -1, reason: '王手をかけ続けた反則' });
  assert.deepEqual(again(mini('....k/...../.r.../...../.K...'), [mmv(21, 20), mmv(11, 10), mmv(20, 21), mmv(10, 11)]), { winner: 1, reason: '王手をかけ続けた反則' });
  const long = new Ms.Mini(); long.log = Array(Ms.MAXN).fill(0); assert.equal(long.result().winner, 0);
});
test('ミニ将棋: 思考は反則をしない・1手詰めをのがさない・強いほうが勝つ・手の名前がかぶらない', () => {
  let s = 5; const rnd = () => (s = s * 48271 % 2147483647) / 2147483647, win = [0, 0];
  for (let i = 0; i < 8; i++) { const g = new Ms.Mini(), me = i % 2 ? -1 : 1; let r; while (!(r = g.result())) { const before = g.key(), t = Ms.think(g, g.side === me ? 2 : 0, rnd), l = g.legal(); assert.equal(g.key(), before); assert.ok(l.includes(t.move)); const n = l.map(m => Ms.name(g, m)); assert.equal(new Set(n).size, n.length, n.join()); assert.ok(!n.some(x => /undefined/.test(x))); g.play(t.move); } if (r.winner) win[r.winner === me ? 0 : 1]++; assert.deepEqual(new Ms.Mini(g.log).key(), g.key()); }
  assert.ok(win[0] >= 7, win.join());
  for (const lv of [0, 1, 2, 3, 4]) for (let i = 0; i < 5; i++) { const g = mini('...k./...../...G./...../K....', 'G'); g.play(Ms.think(g, lv, rnd).move); assert.equal(g.result() && g.result().reason, '詰み', `${lv}`); }
  assert.equal(Ms.think(mini('...k./...G./...G./...../K....', '', '', -1), 2).move, 0);
});
test('ミニ将棋: 思考は打ち歩詰めを勝ちと読まない・王手をかけ続ける反則で負けない', () => {
  const g = new Ms.Mini([2198,770,1816,1801,2069,2446,2704,1665,1681,19475,1623,1542,1431,2391,2445,984,1811,1810,907,899,3032,341,2069,727,3095,2060,2068,19333,2968,1494,2704,1931,2197,210]);
  for (const lv of [2, 3]) { const t = Ms.think(g, lv); assert.equal(Ms.name(g, t.move), '１二歩', `${lv}`); }
  // 後手の飛が王手をかけ続ける形。4回目になる手は選ばない(ほかの手がある時)
  const q = mini('....k/...../r..../....G/K...G'), l = [mmv(20, 21), mmv(10, 11), mmv(21, 20), mmv(11, 10)];
  for (let i = 0; i < 11; i++) { assert.ok(q.legal().includes(l[i % 4])); q.play(l[i % 4]); } assert.equal(q.result(), null);
  for (const lv of [2, 3]) assert.notEqual(Ms.think(q, lv).move, l[3]);
  q.play(l[3]); assert.deepEqual(q.result(), { winner: 1, reason: '王手をかけ続けた反則' });
});
test('ミニ将棋: 保存はこわれていても読める・とちゅうから続く・バッジ', () => {
  for (const t of [null, '', '{', '5', '[]', '{"cfg":7,"moves":"x","rec":5}', '{"moves":[null,"a",1e9,-1],"rec":[[-1,1.5,"x"]]}']) { const r = Ms.readMini(t); assert.ok(!r.moves.length && r.rec.length === 5 && r.rec.flat().every(x => x === 0) && r.cfg.level === 0 && r.cfg.me === 1 && !r.counted, String(t)); }
  const g = new Ms.Mini(); for (let i = 0; i < 6; i++) g.play(Ms.think(g, 0).move);
  const r = Ms.readMini(JSON.stringify({ cfg: { mode: 'c', level: 3, me: -1 }, moves: g.log, rec: [[1, 2, 3]] })); assert.deepEqual([r.moves, r.cfg, r.rec[0]], [g.log, { mode: 'c', level: 3, me: -1 }, [1, 2, 3]]);
  const log = Badge.readLog('{"mini":["4","9",3,"x"]}'); assert.deepEqual(log.mini, ['4']);
  const got = Badge.badges({ record: [], tsume: Tsu.readTsume(null), log, day: '2027-01-08' }).filter(b => b.got).map(b => b.id); assert.ok(got.includes('mini1') && got.includes('mini5'));
});

/* ---- バッチ27: 盤を見る練習 ---- */
const Eye = require(dir + 'eye.js');
test('盤を見る練習: もとの棋譜は全部の手が指せる。王手とただの駒の答えは、別の数え方とも合う', () => {
  assert.ok(Eye.GAMES.length >= 30 && new Set(Eye.GAMES).size === Eye.GAMES.length); let nc = 0, nf = 0;
  mineOf(Eye.GAMES).forEach(s => {
    assert.equal(s.length % 3, 0); const g = new Game();
    for (let k = 0; k < s.length / 3; k++) {
      const m = parseInt(s.slice(k * 3, k * 3 + 3), 36); assert.ok(g.legal().includes(m)); g.play(m); if (k % 6 || g.inCheck()) continue;
      const before = snap(g), c = Eye.checks(g), f = Eye.free(g); assert.equal(snap(g), before);
      // 王手: エンジンの王手だけを数える作り(詰将棋用)と同じ
      assert.deepEqual([...c].sort(), [...new Set(g.checkMoves().filter(m => g.isLegal(m)).map(Eye.pair))].sort()); nc += c.length;
      for (let t = 0; t < 81; t++) if (g.board[t] * g.side < 0) { // ただの駒: 取る手を1つずつためして、取り返す手がない
        const caps = g.legal().filter(m => (m >> 7 & 127) === t), ok = caps.some(m => { g.make(m); const r = !g.legal().some(x => (x >> 7 & 127) === t && (x & 127) < 81); g.unmake(); return r; });
        assert.equal(f.take.includes(t), !!caps.length); assert.equal(f.free.includes(t), ok); nf += ok;
      }
    }
  });
  assert.ok(nc > 50 && nf > 20, nc + ' ' + nf);
});
test('盤を見る練習: 問題の形・同じ局面が続かない・保存・バッジ', () => {
  for (const { id } of Eye.KINDS.filter(k => k.id !== 'tsumi')) {
    const used = new Set(), seen = []; let prev = -1;
    for (let i = 0; i < 120; i++) {
      const q = Eye.build(id, used); assert.ok(!q.g.inCheck() && !q.g.result());
      if (id === 'fugo') { assert.ok(q.view === 1 && q.ans[0] >= 0 && q.ans[0] < 81 && q.ans[0] !== prev); prev = q.ans[0]; continue; }
      assert.equal(q.view, q.g.side); seen.push(q.g.key() + q.g.keys.length);
      if (id === 'oute') assert.ok(q.ans.length >= 2 && q.ans.length <= 4); else assert.ok(q.ans.length === 1 && q.g.board[q.ans[0]] * q.g.side < 0);
    }
    assert.equal(new Set(seen).size, seen.length);
  }
  for (const t of [null, '', '{', '5', '[]', '{"best":{"fugo":-1,"oute":"x","tada":1.5},"last":[null,{"t":1,"k":"x","n":1}]}']) { const r = Eye.readEye(t); assert.deepEqual([r.best, r.last], [{ fugo: 0, oute: 0, tada: 0, tsumi: 0 }, []], String(t)); }
  const got = eye => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ eye })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id);
  assert.deepEqual(got(['fugo', 'x', 5]), ['fugo']); assert.deepEqual(got(['oute']), []); assert.deepEqual(got(['oute', 'tada']), ['eye']); assert.deepEqual(got(['oute', 'tsumi']), ['tsumi']);
  assert.ok(readFileSync(dir + 'rush.html', 'utf8').includes('href="eye.html"'));
});

/* ---- バッチ29: 勝ち切る練習 ---- */
const Fin = require(dir + 'finish.js');
test('勝ち切る練習: 局面は全部指せる手順で、指す側がランクどおりに優勢', () => {
  assert.equal(Fin.STARTS.length, 12); assert.equal(new Set(Fin.STARTS.map(p => p[1])).size, 12);
  for (const [id] of mineOf(Fin.STARTS)) { const g = Fin.build(id); assert.ok(g && !g.result() && !g.inCheck(), id); const v = think(g, { ms: 900, maxDepth: 20, plus: true }).score, lo = { e: 1700, m: 1000, h: 500 }[id[0]]; assert.ok(v >= lo, `${id} ${v}`); }
});
test('勝ち切る練習: 終わり・記録のくらべ方・こわれた保存・バッジ', () => {
  const id = 'e1', g = Fin.build(id), a = g.legal()[0]; assert.equal(Fin.build(id, [1]), null); assert.equal(Fin.result(g, 5), null); assert.deepEqual(Fin.result(g, Fin.MAXN), { winner: 0, reason: '手数が長いため' });
  assert.deepEqual([Fin.better(null, [9, 0]), Fin.better([9, 0], [20, 1]), Fin.better([20, 1], [5, 0]), Fin.better([9, 0], [8, 0]), Fin.better([8, 1], [9, 1])], [[9, 0], [20, 1], [20, 1], [8, 0], [8, 1]]);
  for (const t of [null, '', '{', '5', '[]', '{"cur":"x","moves":[1],"done":{"e1":[0,1],"zz":[3,1],"m1":"a"}}', '{"cur":"e1","moves":[1,null],"help":true}']) assert.deepEqual(Fin.readWin(t), { cur: 'e1', moves: [], help: false, done: {} }, String(t));
  assert.deepEqual(Fin.readWin(JSON.stringify({ cur: id, moves: [a], help: true, done: { h4: [30, 1] } })), { cur: id, moves: [a], help: true, done: { h4: [30, 1] } });
  const got = finish => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ finish })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id);
  assert.deepEqual(got(['x', 'e9']), []); assert.deepEqual(got(['e1']), ['fin1']); assert.deepEqual(got(Fin.STARTS.map(p => p[0])), ['fin1', 'finall']);
});

/* ---- バッチ31: はさみ将棋 ---- */
const Hs = require('../../games/shogi/hasami.js');
// rows: 9段ぶん。P=先手の歩、t=後手のと
const has = (rows, side = 1) => { const g = new Hs.Hasami(); g.board = Int8Array.from([...rows.join('')].map(c => c === 'P' ? 1 : c === 't' ? -1 : 0)); g.side = side; g.keys = [g.key()]; return g; };
const hrows = o => Array.from({ length: 9 }, (_, i) => o[i] || '.........'), hmv = (fx, fy, tx, ty) => (ty * 9 + tx) << 7 | (fy * 9 + fx);
const eaten = (o, m) => { const g = has(hrows(o)); assert.ok(g.legal().includes(m)); g.play(m); return g.gone.slice().sort((a, b) => a - b); };
test('はさみ将棋: はじめの形と動き(飛車と同じ・飛びこせない)', () => {
  const g = new Hs.Hasami();
  assert.equal(g.left(1), 9); assert.equal(g.left(-1), 9); assert.equal(g.legal().length, 63); assert.equal(g.result(), null);
  const q = has(hrows({ 4: '..t.P..P.' })), to = q.legal().filter(m => (m & 127) === 40).map(m => m >> 7).sort((a, b) => a - b);
  assert.deepEqual(to, [4, 13, 22, 31, 39, 41, 42, 49, 58, 67, 76]);
});
test('はさみ将棋: はさみ取り(縦横・何枚でも・同時・自分から入る・すみ・はし)', () => {
  assert.deepEqual(eaten({ 4: 'Pt.......', 6: '..P......' }, hmv(2, 6, 2, 4)), [37]); // 横に1枚
  assert.deepEqual(eaten({ 1: '....P....', 2: '....t....', 3: '....t....', 6: 'P...P....' }, hmv(0, 6, 0, 5)), []);
  assert.deepEqual(eaten({ 1: '....P....', 2: '....t....', 3: '....t....', 6: 'P........' }, hmv(0, 6, 4, 6)), []); // 4段目に空きがあれば取れない
  assert.deepEqual(eaten({ 1: '....P....', 2: '....t....', 3: '....t....', 4: 'P........' }, hmv(0, 4, 4, 4)), [22, 31]); // 縦に2枚
  assert.deepEqual(eaten({ 2: '....P....', 3: '....t....', 4: '.Ptt.ttP.', 8: '....P....' }, hmv(4, 8, 4, 4)), [31, 38, 39, 41, 42]); // 3方向いっしょ
  assert.deepEqual(eaten({ 4: '...t.t...', 6: '....P....' }, hmv(4, 6, 4, 4)), []); // 自分から間に入っても取られない
  const g = has(hrows({ 4: '...t.t...', 6: '....P....' })); g.play(hmv(4, 6, 4, 4)); assert.equal(g.left(1), 1);
  assert.deepEqual(eaten({ 0: 't........', 1: 'P........', 3: '.P.......' }, hmv(1, 3, 1, 0)), [0]); // すみ
  assert.deepEqual(eaten({ 8: '........t', 7: '........P', 5: '.......P.' }, hmv(7, 5, 7, 8)), [80]);
  assert.deepEqual(eaten({ 0: 't........', 1: 'P........', 3: '....P....' }, hmv(4, 3, 4, 0)), []); // 片方だけでは取れない
  assert.deepEqual(eaten({ 0: 'tt.......', 3: '..P......' }, hmv(2, 3, 2, 0)), []); // はしでは、はさんだことにならない
  assert.deepEqual(eaten({ 0: 'tt.......', 1: 'PP.......', 3: '..P......' }, hmv(2, 3, 2, 0)), []); // すみをふくむ列を囲む取り方はない
  assert.deepEqual(eaten({ 0: 't........', 1: 'P........', 2: '..P......', 4: '.P.......' }, hmv(2, 2, 2, 1)), []); // となりに関係ない手では、すみは取れない
  assert.deepEqual(eaten({ 4: 'P.t......', 6: '.P.......' }, hmv(1, 6, 1, 4)), []); // 間が空いていれば取れない
});
test('はさみ将棋: 勝ち・動けない・同じ局面4回・200手', () => {
  const g = has(hrows({ 0: 'tttt.....', 4: 'Pt.......', 6: '..P......', 8: 'PPPPPP...' })); assert.equal(g.left(-1), 5); assert.equal(g.result(), null);
  g.play(hmv(2, 6, 2, 4)); assert.equal(g.got(1), 5); assert.deepEqual(g.result(), { winner: 1, reason: '5枚取った' });
  assert.deepEqual(has(hrows({ 0: 'tttttP...', 1: 'PPPPP....' }), -1).result(), { winner: 1, reason: '動かせる手がない' });
  const r = new Hs.Hasami(), loop = [hmv(0, 8, 0, 7), hmv(0, 0, 0, 1), hmv(0, 7, 0, 8), hmv(0, 1, 0, 0)];
  for (let i = 0; i < 11; i++) { r.play(loop[i % 4]); assert.equal(r.result(), null, String(i)); }
  r.play(loop[3]); assert.deepEqual(r.result(), { winner: 0, reason: '同じ局面が4回' });
  const long = new Hs.Hasami(); long.log = Array(Hs.MAXN).fill(0); assert.deepEqual(long.result(), { winner: 0, reason: '手数が長いため' });
});
test('はさみ将棋: ランダムな局面で、べつに書いた素朴なやり方と合う', () => {
  let s = 11; const rnd = n => (s = s * 48271 % 2147483647) % n;
  const at = (b, x, y) => x < 0 || y < 0 || x > 8 || y > 8 ? null : b[y * 9 + x];
  const slow = (b, side) => { // すべての行き先を1つずつ確かめる
    const out = [];
    for (let f = 0; f < 81; f++) for (let t = 0; t < 81; t++) {
      const fx = f % 9, fy = f / 9 | 0, tx = t % 9, ty = t / 9 | 0; if (b[f] !== side || f === t || (fx !== tx && fy !== ty)) continue;
      const dx = Math.sign(tx - fx), dy = Math.sign(ty - fy); let ok = true;
      for (let x = fx, y = fy; x !== tx || y !== ty;) { x += dx; y += dy; if (at(b, x, y)) ok = false; }
      if (!ok) continue;
      const a = b.slice(); a[t] = side; a[f] = 0; const gone = new Set();
      for (let q = 0; q < 81; q++) { // 取られる駒の側から調べる: 駒の両はしまでたどって、両方が取る側で、片方が今動いた駒
        if (a[q] !== -side) continue; const x = q % 9, y = q / 9 | 0;
        for (const [ux, uy] of [[1, 0], [0, 1]]) { const end = k => { let i = x, j = y; while (at(a, i, j) === -side) { i += k * ux; j += k * uy; } return [at(a, i, j), j * 9 + i]; }, p = end(1), m = end(-1); if (p[0] === side && m[0] === side && (p[1] === t || m[1] === t)) gone.add(q); }
        if ((x === 0 || x === 8) && (y === 0 || y === 8)) { const n1 = y * 9 + (x ? 7 : 1), n2 = (y ? 7 : 1) * 9 + x; if (a[n1] === side && a[n2] === side && (t === n1 || t === n2)) gone.add(q); }
      }
      for (const q of gone) a[q] = 0; out.push(`${t << 7 | f}:${a.join('')}`);
    }
    return out.sort();
  };
  let took = 0, corner = 0;
  for (let i = 0; i < 400; i++) {
    const fill = 2 + rnd(7), side = i % 2 ? -1 : 1, g = new Hs.Hasami(); g.board = Int8Array.from({ length: 81 }, () => rnd(10) < fill ? (rnd(2) ? 1 : -1) : 0); g.side = side;
    const mine = g.legal().map(m => { const q = new Hs.Hasami(); q.board = g.board.slice(); q.side = side; q.play(m); took += q.gone.length; corner += q.gone.filter(x => [0, 8, 72, 80].includes(x)).length; return `${m}:${Array.from(q.board).join('')}`; }).sort();
    assert.deepEqual(mine, slow(Array.from(g.board), side), `局面${i}`);
  }
  assert.ok(took > 100 && corner > 0, `${took} ${corner}`);
});
test('はさみ将棋: こわれた保存でも開く・とちゅうから続く・バッジ', () => {
  for (const t of [null, '', '{', '5', '[]', '{"cfg":7,"moves":"x","rec":5}', '{"moves":[null,"a",1e9,-1],"rec":[[-1,1.5,"x"]]}']) { const r = Hs.readHasami(t); assert.ok(!r.moves.length && r.rec.length === 5 && r.rec.flat().every(x => x === 0) && r.cfg.level === 0 && r.cfg.me === 1, String(t)); }
  const g = new Hs.Hasami(); for (let i = 0; i < 6; i++) g.play(g.legal()[i]);
  const r = Hs.readHasami(JSON.stringify({ cfg: { mode: 'c', level: 3, me: -1 }, moves: g.log, rec: [[1, 2, 3]] })); assert.deepEqual([r.moves, r.cfg, r.rec[0]], [g.log, { mode: 'c', level: 3, me: -1 }, [1, 2, 3]]);
  assert.deepEqual(Badge.readLog('{"hasami":["4","9",3,"x"]}').hasami, ['4']); assert.deepEqual(Badge.readLog('{"mini":["1"]}').hasami, []); // 古い記録には項目がない
  const got = hasami => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ hasami })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id);
  assert.deepEqual(got([]), []); assert.deepEqual(got(['2']), ['hasami1']); assert.deepEqual(got(['3']), ['hasami1', 'hasami4']);
});
test('はさみ将棋: 思考は反則をしない・取れば勝ちの手をのがさない・強いほうが勝つ', () => {
  let s = 7; const rnd = () => (s = s * 48271 % 2147483647) / 2147483647;
  for (const lv of [1, 2, 3, 4]) { const g = has(hrows({ 0: 'tt.......', 4: 'Pt.......', 6: '..P......', 7: '..ttt....', 8: 'PPPPPP...' })); g.board[1] = 0; assert.equal(g.left(-1), 5); g.play(Hs.think(g, lv, rnd).move); assert.equal(g.result() && g.result().winner, 1, `${lv}`); }
  // 下の強さと指して、勝ち越す。時間ではなく読む深さで決めて、どの機械でも同じ対局にする(いちばん上は深さ4まで)
  for (const [hi, lo, n, over] of [[1, 0, 6], [2, 1, 4], [3, 2, 4], [4, 2, 2, { d: 4 }]]) {
    let win = 0, lose = 0; s = 7;
    for (let i = 0; i < n; i++) {
      const g = new Hs.Hasami(), me = i % 2 ? -1 : 1; let r;
      while (!(r = g.result())) { const before = g.key(), t = Hs.think(g, g.side === me ? hi : lo, rnd, { ms: 60000, ...(g.side === me ? over : {}) }); assert.equal(g.key(), before); assert.ok(g.legal().includes(t.move)); g.play(t.move); }
      if (r.winner) r.winner === me ? win++ : lose++;
    }
    assert.ok(win > lose && win * 2 >= n, `${hi}対${lo}: ${win}勝${lose}敗`);
  }
});

/* ---- バッチ33: まわり将棋 ---- */
const Mw = require('../../games/shogi/mawari.js');
// 決まった面を出させて1手すすめる
const mwGo = (g, faces) => { g.faces = faces; g.rolled = true; assert.ok(g.act('s')); return g.last; };
const mwPlay = (seats, seed, pick = g => Mw.decide(g)) => { const g = new Mw.Mawari(seats, seed); while (g.winner === null) { assert.ok(g.act('f') && g.act(pick(g)), `seed ${seed}`); } return g; };
test('まわり将棋: 金の数の合計と確率の表', () => {
  for (const [f, n] of [[[1, 1, 1, 1], 4], [[0, 0, 0, 0], 8], [[1, 0, 0, 0], 1], [[5, 1, 0, 1], 7], [[10, 10, 5, 0], 25], [[10, 10, 10, 10], 40]]) assert.equal(Mw.total(f), n, f.join());
  assert.equal(Mw.FACES.reduce((a, f) => a + f[1], 0), 100);
  assert.ok(Math.abs(Mw.ODDS.reduce((a, o) => a + o[1], 0) - 1) < 1e-9 && Mw.ODDS.every(o => o[0] > 0));
  // 全部表・全部裏の確率(8は全部裏のほかに 5+1+1+1 でも出る)
  assert.ok(Math.abs(Mw.ODDS.find(o => o[0] === 8)[1] - (.47 ** 4 + 4 * .05 * .47 ** 3)) < 1e-9);
});
test('まわり将棋: 確率の実測が表と合う・同じ種なら同じ', () => {
  const g = new Mw.Mawari([0, 2], 99), faces = {}, sums = {}, K = 100000;
  for (let i = 0; i < K; i++) { const f = g.throwGold(); for (const v of f) faces[v] = (faces[v] || 0) + 1; const n = Mw.total(f); sums[n] = (sums[n] || 0) + 1; }
  for (const [v, p] of Mw.FACES) assert.ok(Math.abs(faces[v] / (4 * K) - p / 100) < .004, `${v}: ${faces[v] / (4 * K)}`);
  for (const [n, p] of Mw.ODDS) assert.ok(Math.abs((sums[n] || 0) / K - p) < .006, `${n}: ${(sums[n] || 0) / K} ${p}`);
  const a = mwPlay([2, 1, 2], 1234), b = mwPlay([2, 1, 2], 1234), c = mwPlay([2, 1, 2], 1235);
  assert.deepEqual([a.log, a.pos, a.rank, a.winner], [b.log, b.pos, b.rank, b.winner]); assert.notEqual(a.log + a.pos, c.log + c.pos);
  const r = new Mw.Mawari([2, 1, 2], 1234, a.log); assert.deepEqual([r.log, r.pos, r.rank, r.winner, r.left, r.state], [a.log, a.pos, a.rank, a.winner, a.left, a.state]);
});
test('まわり将棋: 進み方・出世・すみ・勝ち', () => {
  assert.deepEqual([2, 3, 4].map(n => new Mw.Mawari(Array(n).fill(0)).pos), [[0, 16], [0, 8, 16], [0, 8, 16, 24]]);
  let g = new Mw.Mawari([0, 0]); let l = mwGo(g, [1, 1, 1, 0]); assert.deepEqual([g.pos[0], g.rank[0], g.turn, l.lap, l.bonus], [3, 0, 1, 0, false]);
  // ほかのすみに ぴったり: 出世。通りこすだけでは出世しない
  g.turn = 0; g.pos[0] = 5; l = mwGo(g, [1, 1, 1, 0]); assert.deepEqual([g.pos[0], g.rank[0], l.bonus], [8, 1, true]);
  g.turn = 0; g.pos[0] = 15; mwGo(g, [1, 1, 0, 0]); assert.deepEqual([g.pos[0], g.rank[0]], [17, 1]);
  // 自分のスタートを通る・ぴったり止まる: どちらも1つだけ出世
  g.turn = 0; g.pos[0] = 30; l = mwGo(g, [5, 0, 0, 0]); assert.deepEqual([g.pos[0], g.rank[0], l.lap, l.bonus], [3, 2, 1, false]);
  g.turn = 0; g.pos[0] = 27; l = mwGo(g, [5, 0, 0, 0]); assert.deepEqual([g.pos[0], g.rank[0], l.lap, l.bonus], [0, 3, 1, false]);
  // 2番のスタートは16。0は「ほかのすみ」
  g.turn = 1; g.pos[1] = 14; mwGo(g, [1, 1, 0, 0]); assert.deepEqual([g.pos[1], g.rank[1]], [16, 1]);
  // 大きい数で 自分のスタートを2回通る
  g.turn = 0; g.pos[0] = 30; g.rank[0] = 0; l = mwGo(g, [10, 10, 10, 5]); assert.deepEqual([g.pos[0], g.rank[0], l.lap], [1, 2, 2]);
  // 玉より上はない。玉で通れば勝ち(駒はスタートに置く)
  g.turn = 0; g.pos[0] = 5; g.rank[0] = Mw.KING; mwGo(g, [1, 1, 1, 0]); assert.deepEqual([g.rank[0], g.winner], [Mw.KING, null]);
  g.turn = 0; g.pos[0] = 30; mwGo(g, [5, 0, 0, 0]); assert.deepEqual([g.winner, g.pos[0]], [0, 0]); assert.ok(!g.act('f')); assert.deepEqual(g.ranking()[0], { p: 0, place: 1 });
  // 飛から すみにぴったりで玉になるだけでは勝たない
  g = new Mw.Mawari([0, 0]); g.rank[0] = 5; g.pos[0] = 6; mwGo(g, [1, 1, 0, 0]); assert.deepEqual([g.rank[0], g.winner], [6, null]);
});
test('まわり将棋: じゃま(直前のすみへ・すみは安全・通りこしは何もなし)', () => {
  const at = (pos, faces = [1, 1, 1, 0]) => { const g = new Mw.Mawari([0, 0, 0, 0]); g.pos = pos; g.rank = [0, 3, 0, 0]; return [g, mwGo(g, faces)]; };
  let [g, l] = at([10, 13, 20, 13]); assert.deepEqual([g.pos, g.rank[1], l.knocked.map(k => [k.p, k.from, k.to])], [[13, 8, 20, 8], 3, [[1, 13, 8], [3, 13, 8]]]);
  [g, l] = at([10, 12, 20, 25]); assert.deepEqual([g.pos, l.knocked], [[13, 12, 20, 25], []]); // 通りこし
  [g, l] = at([5, 8, 8, 25]); assert.deepEqual([g.pos, l.knocked], [[8, 8, 8, 25], []]); // すみにいる駒はもどされない
});
test('まわり将棋: ふり直しは1局に3回・その数で進む・順番のまちがいは受けつけない', () => {
  const g = new Mw.Mawari([0, 0], 5);
  assert.ok(!g.act('s') && !g.act('r') && !g.act('x') && g.log === '');
  for (let i = 0; i < 3; i++) { assert.ok(g.act('f') && !g.act('f') && g.act('r')); assert.equal(g.last.n, Mw.total(g.faces)); assert.ok(g.last.again && !g.rolled); assert.equal(g.turn, 1); assert.ok(g.act('f') && g.act('s')); }
  assert.deepEqual(g.left, [0, 3]); assert.ok(g.act('f') && !g.act('r') && g.act('s')); assert.equal(g.left[0], 0);
});
test('まわり将棋: コンピュータは期待値で考える', () => {
  const g = new Mw.Mawari([2, 2], 3); g.pos = [5, 20]; g.rolled = true; g.faces = [1, 1, 1, 0]; // すみにぴったり
  assert.equal(Mw.decide(g, 2), 's'); assert.equal(Mw.decide(g, 1), 's');
  g.pos = [1, 20]; g.faces = [1, 0, 0, 0]; assert.equal(Mw.decide(g, 1), 'r');
  g.left[0] = 0; assert.equal(Mw.decide(g, 2), 's');
  g.left[0] = 3; g.rank[0] = Mw.KING; g.pos[0] = 30; g.faces = [1, 1, 0, 0]; assert.equal(Mw.decide(g, 2), 's'); // 勝てる
});
test('まわり将棋: かならず終わる(2〜4人 各500局)・先の人にかたよらない', () => {
  for (const [n, max, lo, hi] of [[2, 160, .45, .57], [3, 220, .27, .42], [4, 260, .19, .33]]) {
    let sum = 0, most = 0; const wins = Array(n).fill(0);
    for (let i = 1; i <= 500; i++) { const g = mwPlay(Array(n).fill(2), i * 7919); sum += g.turns; most = Math.max(most, g.turns); wins[g.winner]++; }
    console.log(`まわり将棋 ${n}人: 平均${(sum / 500).toFixed(1)}回 最大${most}回 勝ち ${wins.join('/')}`);
    assert.ok(most <= max && sum / 500 < max / 2, `${n}人 ${sum / 500} ${most}`);
    for (const w of wins) assert.ok(w / 500 > lo && w / 500 < hi, `${n}人 ${wins.join()}`);
  }
});
test('まわり将棋: 直前の出来事は次の駒が動くまで残る・知らせた局の番号を保存できる', () => {
  const g = new Mw.Mawari([0, 0], 5); assert.ok(g.act('f') && g.act('r')); const l = g.last; assert.ok(l.again);
  assert.ok(g.act('f')); assert.equal(g.last, l); assert.ok(g.act('s')); assert.notEqual(g.last, l); assert.ok(!g.last.again);
  assert.deepEqual(new Mw.Mawari([0, 0], 5, 'frf').last, l);
  assert.equal(Mw.readMawari('{"seats":[0,2],"seed":7,"told":7}').told, 7);
});
test('まわり将棋: こわれた保存でも開く・とちゅうから続く・バッジ', () => {
  for (const t of [null, '', '{', '5', '[]', '{"seats":7,"log":5,"rec":5}', '{"seats":[0,9],"seed":4,"log":"f"}', '{"seats":[0],"seed":4}', '{"seats":[0,2],"seed":-1,"log":"fs","rec":[[-1,1.5]]}']) {
    const r = Mw.readMawari(t); assert.deepEqual(r, { seats: [0, 2], seed: 0, log: '', counted: 0, told: 0, rec: [[0, 0], [0, 0]] }, String(t));
  }
  const r = Mw.readMawari('{"seats":[0,1,2],"seed":77,"log":"fsfzzz","counted":3,"rec":[[2,1],[0,4]]}');
  assert.deepEqual(r, { seats: [0, 1, 2], seed: 77, log: 'fsf', counted: 3, told: 0, rec: [[2, 1], [0, 4]] }); assert.equal(Mw.readMawari('{"seats":[0,2],"seed":7,"log":7}').log, '');
  assert.deepEqual(Badge.readLog('{"mawari":["0","k","7",1]}').mawari, ['0', 'k']); assert.deepEqual(Badge.readLog('{"hasami":["1"]}').mawari, []);
  const got = mawari => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ mawari })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id);
  assert.deepEqual(got([]), []); assert.deepEqual(got(['0']), ['mawari1']); assert.deepEqual(got(['1', 'k']), ['mawari1', 'mawari4']);
});

/* ---- 形勢判断の練習 ---- */
const Jd = require(dir + 'judge.js');
const jdGames = Jd.PROBLEMS.map(p => ({ p, ...Jd.build(p) }));
test('形勢判断: 全問が指せる手順の局面で、重複がなく、答えがかたよりすぎない', () => {
  for (const { p, moves } of jdGames) {
    const g = new Game(); for (const m of moves) { assert.ok(!g.result() && g.legal().includes(m), p.id); g.play(m); }
    assert.ok(!g.result() && !g.inCheck(), p.id);
  }
  assert.equal(new Set(jdGames.map(x => snap(x.g))).size, jdGames.length); assert.equal(new Set(Jd.PROBLEMS.map(p => p.id)).size, jdGames.length);
  const count = r => [1, 0, -1].map(a => Jd.PROBLEMS.filter(p => p.rank === r && p.ans === a).length);
  assert.deepEqual(count('e'), [4, 4, 4]);
  assert.deepEqual(count('m'), [4, 2, 4]); // ふつうは、互角の問題が少ない
  assert.deepEqual(count('h'), [1, 4, 1]); // むずかしいは、互角が多い(画面にもそう書いてある)
  assert.match(readFileSync(dir + 'judge.html', 'utf8'), /むずかしいには「だいたい互角」が多め/);
});
test('形勢判断: 短い読みでも向きが合う', () => {
  for (const { p, g } of jdGames) {
    const v = think(g, { maxDepth: 3, ms: 1e9, plus: true }).score * g.side;
    assert.ok(p.ans ? v * p.ans >= 250 : Math.abs(v) <= 300, `${p.id} ${v}`);
  }
});
test('形勢判断: 説明の数は、別の数え方をした盤の数と合い、正解の向きとも合う', () => {
  for (const { p, g } of jdGames) {
    const info = Jd.look(g), own = [[], []];
    for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) { const v = g.board[r * 9 + c]; if (v) own[v > 0 ? 0 : 1].push({ r, c, t: Math.abs(v), i: r * 9 + c }); }
    const base = t => ({ 9: 1, 10: 2, 11: 3, 12: 4, 14: 6, 15: 7 })[t] || t, have = (s, t) => own[s].filter(x => base(x.t) === t).length + g.hand[s][t];
    let point = 0; const worth = { 1: 1, 2: 3, 3: 4, 4: 5, 5: 6, 6: 8, 7: 10 };
    for (let t = 1; t < 8; t++) { const d = have(0, t) - have(1, t); point += d * worth[t]; assert.equal((info.mat.more[d > 0 ? 0 : 1].find(x => x[0] === t) || [t, 0])[1], Math.abs(d), p.id); }
    assert.equal(info.mat.point, point, p.id);
    for (let s = 0; s < 2; s++) {
      const king = x => own[x].find(y => y.t === 8), around = (list, k, n) => list.filter(x => x.t !== 8 && x.r >= k.r - n && x.r <= k.r + n && x.c >= k.c - n && x.c <= k.c + n);
      const ids = l => l.map(x => x.i).sort((a, b) => a - b), k = king(s), e = king(1 - s), big = h => h[2] + h[3] + h[4] + h[5] + h[6] + h[7];
      assert.equal(info.king[s].king, k.i);
      assert.deepEqual(info.king[s].guards, ids(around(own[s], k, 2).filter(x => [4, 5, 9, 10, 11, 12, 14, 15].includes(x.t))), p.id);
      assert.deepEqual(info.king[s].foes, ids(around(own[1 - s], k, 2)), p.id);
      assert.equal(info.king[s].hand, big(g.hand[1 - s]), p.id);
      assert.deepEqual(info.act[s].pro, ids(own[s].filter(x => x.t > 8)), p.id);
      assert.deepEqual(info.act[s].near, ids(around(own[s], e, 3)), p.id);
      assert.equal(info.act[s].hand, big(g.hand[s]), p.id);
    }
    assert.equal(Jd.rankOf(info, p.ans), p.rank, p.id);
    const text = Jd.explain(info, p.ans);
    assert.ok((text.match(/。/g) || []).length <= 2, p.id + text);
    if (p.ans) assert.ok(text.includes(`${p.ans > 0 ? '先手' : '後手'}がよい局面`) || text.includes('得をしています'), p.id + text); else assert.ok(text.includes('互角'), p.id);
    const told = text.match(/(先手|後手)が(\d+)点多い/); if (told) assert.deepEqual([told[1], +told[2]], [point > 0 ? '先手' : '後手', Math.abs(point)], p.id);
    if (p.rank === 'h' && p.ans) assert.ok(point * p.ans < 0, p.id); // 駒は損なのに、よい
  }
});
test('形勢判断: こわれた保存でも開き、前の正解の印は変わらない。バッジ', () => {
  for (const t of [null, '', '{', '5', '[]', 'null', '{"ok":{"zz":1,"e01":7},"miss":"x","cur":3}']) assert.deepEqual(Jd.readJudge(t), { ok: {}, miss: [], cur: null }, String(t));
  let r = Jd.readJudge(null);
  r = Jd.mark(r, 'e01', true); r = Jd.mark(r, 'e02', false); r = Jd.mark(r, 'e02', true); r = Jd.mark(r, 'e01', false); r = Jd.mark(r, 'e01', true);
  assert.deepEqual(r.ok, { e01: 1, e02: 2 }); assert.deepEqual(Jd.readJudge(JSON.stringify(r)), r);
  const got = judge => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ judge })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id);
  assert.deepEqual(got(['x', 3]), []); assert.deepEqual(got(Jd.PROBLEMS.slice(0, 10).map(p => p.id)), ['judge10']);
  assert.deepEqual(got(Jd.PROBLEMS.map(p => p.id)), ['judge10', 'judgeall']); assert.deepEqual(got(Jd.PROBLEMS.slice(1).map(p => p.id)), ['judge10']);
  assert.ok(readFileSync(dir + 'next.html', 'utf8').includes('href="judge.html"'));
  assert.ok(readFileSync(dir + 'judge.html', 'utf8').includes("ShogiUI.settingButton($('look')"));
});

/* ---- バッチ37: 三回王手 ---- */
const Ou = require(dir + 'oute.js');
const ouRnd = seed => () => (seed = seed * 48271 % 2147483647) / 2147483647;
const ouGame = (a, b, seed, over) => { const g = new Ou.Oute(), r = ouRnd(seed); while (!g.result()) g.play(Ou.think(g, g.side > 0 ? a : b, r, over).move); return g; };
test('三回王手: 数え方(先に3回・相手の番の王手は相手の分・待ったで戻る)と、ふつうの将棋の手が全部指せる', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const g = ouGame(1, 0, seed * 77), n = new Game(), got = [0, 0];
    g.log.forEach((m, i) => { // 別の数え方: 1手ごとに、指した側が王手にしたかを数える
      assert.ok(n.legal().includes(m)); assert.ok(got[0] < 3 && got[1] < 3); const s = n.side > 0 ? 0 : 1; n.play(m); if (n.inCheck()) got[s]++;
      const h = new Ou.Oute(g.log.slice(0, i + 1)); assert.deepEqual(h.got, got); assert.deepEqual(h.legal(), n.legal());
    });
    const r = g.result(); assert.deepEqual(g.got, got);
    if (r.reason === '王手3回') { assert.equal(got[r.winner > 0 ? 0 : 1], 3); assert.ok(got[r.winner > 0 ? 1 : 0] < 3); } else assert.ok(['詰み', '千日手'].includes(r.reason), r.reason);
  }
});
test('三回王手: 3回目の前の詰みは勝ち・3回目が詰みでも勝ちは同じ・300手で引き分け', () => {
  const g = new Ou.Oute(); g.board.fill(0); for (const h of g.hand) h.fill(0); g.board[4] = -8; g.board[13] = 0; g.board[22] = 1; g.board[76] = 8; g.king = [76, 4]; g.hand[0][5] = 1;
  g.play((81 + 5) | 13 << 7); assert.deepEqual([g.got, g.result()], [[1, 0], { winner: 1, reason: '詰み' }]);
  const long = new Ou.Oute(); for (let i = 0; i < 300; i++) long.log.push(0); assert.deepEqual(long.result(), { winner: 0, reason: '手数が長いため' });
});
test('三回王手: 思考は反則をしない・あと1回の時は かならず王手をかける・相手のあと1回を防ぐ', () => {
  let win = 0, guard = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const g = new Ou.Oute(), r = ouRnd(seed * 1009);
    while (!g.result()) {
      const s = g.side > 0 ? 0 : 1, can = Ou.checks(g).length > 0, before = g.log.length;
      for (const lv of g.got[s] === 2 && can ? [2, 3] : []) { const m = Ou.think(g, lv, r, { ms: 1e9, noise: 400 }).move, h = new Ou.Oute([...g.log, m]); assert.equal(h.result()?.winner, g.side, `seed ${seed} ${before}`); win++; }
      if (g.got[1 - s] === 2 && !(g.got[s] === 2 && can)) { // 防げる手があるなら、防ぐ手を選ぶ
        const safe = g.legal().filter(m => { const h = new Ou.Oute([...g.log, m]); return h.result() || !Ou.checks(h).length; });
        if (safe.length) { const x = Ou.think(g, 2, r, { ms: 1e9 }); assert.ok(safe.includes(x.move) || new Ou.Oute([...g.log, x.move]).inCheck(), `seed ${seed} ${before}`); guard++; }
      }
      const m = Ou.think(g, 1, r).move; assert.ok(g.legal().includes(m)); g.play(m);
    }
  }
  assert.ok(win >= 10 && guard >= 10, `${win} ${guard}`);
});
test('三回王手: 王手の数がちがう同じ盤へ、引き分けのつもりで戻って負けない', () => {
  const g = new Ou.Oute([6072, 1668, 8522, 3474, 9168, 3990, 7241, 3861, 6201, 1926, 8782, 4119, 4792, 3603, 5040, 2957, 7362, 5022, 8651, 784, 7232, 4764, 6330, 6183, 6200, 5894, 5943, 4248, 2135, 1687, 20496, 3026, 2848, 2829, 4912, 1558, 6182]);
  assert.deepEqual([g.got, g.side], [[2, 1], -1]);
  for (const lv of [2, 3, 4]) for (let i = 1; i < 4; i++) { const m = Ou.think(g, lv, ouRnd(i * 71), { ms: 400 }).move, h = new Ou.Oute([...g.log, m]); assert.ok(h.inCheck() || !Ou.checks(h).length, `強さ${lv} ${UI.moveName(g, m)}`); }
  const css = readFileSync(dir + 'shogi.css', 'utf8'); assert.ok(css.includes('.oute .box label[hidden]{display:none}')); assert.ok(readFileSync(dir + 'oute.html', 'utf8').includes('<body class="oute">')); // 2人の時、先後の欄を消す
});
test('三回王手: 強いほうが勝つ', () => {
  for (const [hi, lo, n] of [[1, 0, 16], [2, 1, 20], [3, 2, 16]]) {
    let w = 0, len = 0; for (let i = 0; i < n; i++) { const g = i % 2 ? ouGame(lo, hi, i * 501 + 9, { ms: 1e9 }) : ouGame(hi, lo, i * 501 + 9, { ms: 1e9 }); if (g.result().winner === (i % 2 ? -1 : 1)) w++; len += g.log.length; }
    console.log(`三回王手 ${hi}対${lo}: ${w}/${n}勝 平均${(len / n).toFixed(0)}手`); assert.ok(w >= n * .6, `${hi}対${lo} ${w}/${n}`);
  }
});
test('三回王手: こわれた保存でも開く・とちゅうから続く・バッジ', () => {
  const none = { cfg: { mode: 'c', level: 0, me: 1 }, moves: [], counted: false, rec: Array(5).fill([0, 0, 0]) };
  for (const t of [null, '', '{', '5', '[]', '{"cfg":5,"moves":[1,"x"],"rec":[[-1]]}', '{"cfg":{"level":9,"me":3},"moves":"abc","rec":{}}']) assert.deepEqual(Ou.readOute(t), none, String(t));
  const g = ouGame(1, 1, 5), s = JSON.stringify({ cfg: { mode: 'c', level: 2, me: -1 }, moves: [...g.log, 5], counted: true, rec: [[1, 2, 0]] }), x = Ou.readOute(s);
  assert.deepEqual(x.moves, g.log); assert.equal(x.counted, false); assert.deepEqual(x.rec[0], [1, 2, 0]); assert.equal(Ou.readOute(JSON.stringify({ moves: g.log, counted: true })).counted, true);
  assert.deepEqual(Badge.readLog('{"oute":["3","9",1]}').oute, ['3']); assert.deepEqual(Badge.readLog('{"judge":["e01"]}').oute, []);
  const got = oute => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ oute })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id);
  assert.deepEqual(got([]), []); assert.deepEqual(got(['0']), ['oute1']); assert.deepEqual(got(['4']), ['oute1', 'oute4']);
  assert.ok(readFileSync(dir + 'index.html', 'utf8').includes("href: 'oute.html'"));
});

/* ---- バッチ39: 盤をおぼえる ---- */
const Mem = require(dir + 'memory.js');
test('盤をおぼえる: 変わるのは1か所だけ・正解はそのマス・ありえない駒は出ない・文が合う', () => {
  const r = ouRnd(4321), seen = {}, NM = Mem.NAME; let twoPawn = 0;
  for (let stage = 1; stage <= 24; stage++) for (let k = 0; k < 60; k++) {
    const q = Mem.build(stage, r), n = a => a.filter(Boolean).length, diff = [...q.before.keys()].filter(i => q.before[i] !== q.after[i]); seen[q.way] = (seen[q.way] || 0) + 1;
    assert.equal(n(q.before), Math.min(3 + stage, 22)); assert.equal(q.see, 2500 + 250 * n(q.before)); assert.deepEqual([...q.ans].sort((a, b) => a - b), diff, q.way); assert.equal(n(q.after) - n(q.before), { add: 1, gone: -1 }[q.way] || 0);
    if (stage < 4) assert.ok(['turn', 'gone', 'add'].includes(q.way)); if (stage < 8) assert.notEqual(q.way, 'side');
    const a = q.ans[0], text = Mem.tell(q); assert.ok(text.includes(Mem.place(a)) && !/undefined|NaN/.test(text), text);
    if (q.way === 'move') { assert.equal(q.after[a], q.before[q.ans[1]]); assert.ok(Math.max(Math.abs((a / 9 | 0) - (q.ans[1] / 9 | 0)), Math.abs(a % 9 - q.ans[1] % 9)) <= 2); assert.ok(text.includes(Mem.place(q.ans[1]))); }
    if (q.way === 'turn') { assert.equal(Math.sign(q.before[a]), Math.sign(q.after[a])); assert.ok(text.includes(NM[Math.abs(q.after[a])]) && Math.abs(q.before[a]) !== 8 && Math.abs(q.after[a]) < 8); }
    if (q.way === 'side') assert.equal(q.before[a], -q.after[a]);
    for (const b of [q.before, q.after]) for (let i = 0; i < 81; i++) { const t = Math.abs(b[i]), y = b[i] > 0 ? i / 9 | 0 : 8 - (i / 9 | 0); if (!t) continue; assert.ok(NM[t]); assert.ok(!((t < 3 && y === 0) || (t === 3 && y < 2)), `${q.way} ${i} ${b[i]}`); if (t === 1) for (let j = i + 9; j < 81; j += 9) if (b[j] === b[i]) twoPawn++; }
  }
  assert.equal(twoPawn, 0); assert.deepEqual(Object.keys(seen).sort(), ['add', 'gone', 'move', 'side', 'turn']); assert.ok(Object.values(seen).every(x => x > 60), JSON.stringify(seen));
});
test('盤をおぼえる: こわれた保存・バッジ・入口', () => {
  for (const t of [null, '', '{', '5', '[]', '{"best":-1,"last":5}', '{"best":"x","last":[null,{"t":0,"n":1},{"t":5,"n":1.5}]}']) assert.deepEqual(Mem.readMemory(t), { best: 0, last: [] }, String(t));
  assert.deepEqual(Mem.readMemory('{"best":7,"last":[{"t":5,"n":7,"x":1}]}'), { best: 7, last: [{ t: 5, n: 7 }] });
  const got = memory => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ memory })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id);
  assert.deepEqual(got(['5', 3]), []); assert.deepEqual(got(['10']), ['memory10']); assert.deepEqual(got(['20']), ['memory10', 'memory20']);
  assert.ok(readFileSync(dir + 'eye.html', 'utf8').includes('href="memory.html"'));
});
const Rd = require(dir + 'read.js');
test('頭の中で動かす: 答えは手を進めた局面どおり・手は指せる手で1つに決まる・答えは1つ・1手ずつふえる', () => {
  const r = ouRnd(97531), kinds = {}, spots = [0, 0, 0, 0], easy = {}, see = { at: 0, took: 0 }; let none = 0, long = 0; const UP = { 歩成: 'と', 香成: '成香', 桂成: '成桂', 銀成: '成銀', 角成: '馬', 飛成: '龍' };
  for (let stage = 1; stage <= 26; stage++) for (let k = 0; k < 60; k++) {
    const q = Rd.build(stage, r), { g } = Eye.position(q.i, q.at), first = [...g.board], n = Math.min(2 + Math.floor((stage - 1) / 3), 8), cap = []; kinds[q.kind] = (kinds[q.kind] || 0) + 1; spots[q.ans]++;
    assert.equal(q.n, n); assert.equal(q.moves.length, n); assert.equal(q.text.length, n); assert.equal(new Set(q.list).size, q.list.length); assert.ok(q.ask.startsWith(q.kind === 'took' ? `${q.step + 1}手目で、` : `${n}手のあと、`));
    q.moves.forEach((m, j) => { assert.ok(g.legal().includes(m)); assert.ok(q.text[j].startsWith(g.side > 0 ? '▲' : '△') && !/undefined|NaN|同/.test(q.text[j]), q.text[j]); assert.equal(/打$/.test(q.text[j]), (m & 127) > 80); assert.equal(g.legal().filter(x => Rd.write(g, x) === q.text[j]).length, 1, q.text[j]); cap.push(g.board[m >> 7 & 127]); g.play(m); }); if (n > 2 && q.kind !== 'hand') { long++; if (q.list[q.ans] === Rd.piece(first[q.sq])) see[q.kind]++; }
    assert.deepEqual([...Rd.after(q, n).g.board], [...g.board]); assert.deepEqual([...Rd.after(q, 0).g.board], first);
    if (q.kind === 'at') {
      assert.equal(q.list.length, 4); assert.equal(q.list[q.ans], Rd.piece(g.board[q.sq])); assert.ok(q.ask.includes(Rd.place(q.sq))); assert.notEqual(q.sq, q.moves[n - 1] >> 7 & 127); if (!g.board[q.sq]) none++; if (q.list.includes('何もない')) assert.equal(q.list[3], '何もない');
      let guess = '何もない'; for (const x of q.text) if (x.slice(1, 3) === Rd.place(q.sq)) { const t = x.slice(3).replace(/\(.*|打/g, ''); guess = x[0] + (UP[t] || t); } easy[n] = easy[n] || [0, 0]; easy[n][1]++; if (guess === q.list[q.ans]) easy[n][0]++; // 文だけを読む人の答え
    } else if (q.kind === 'took') { assert.ok(cap[q.step]); assert.equal(q.list[q.ans], Rd.piece(cap[q.step])); assert.equal(q.sq, q.moves[q.step] >> 7 & 127); assert.equal(q.list.length, 4); assert.ok(q.list.every(x => x[0] === q.list[0][0] && !/玉|何もない/.test(x))); }
    else { const c = g.hand[q.side > 0 ? 0 : 1][q.type]; assert.equal(q.list[q.ans], c + '枚'); assert.ok(q.list.length >= 2 && q.list.every(x => parseInt(x) <= [0, 18, 4, 4, 4, 4, 2, 2][q.type])); assert.ok(q.ask.includes((q.side > 0 ? '▲' : '△') + 'の持ち駒の' + Rd.NAME[q.type])); }
  }
  assert.ok(kinds.at > 500 && kinds.hand > 250 && kinds.took > 100, JSON.stringify(kinds)); assert.ok((see.at + see.took) / long < .47, '見えている駒が答え ' + JSON.stringify(see) + long); assert.ok(none / kinds.at < .5, '何もない ' + none); assert.ok(Math.max(...spots) < 1560 * .45, spots.join()); for (const n in easy) if (n > 2) assert.ok(easy[n][0] / easy[n][1] < .72, '文だけで解ける ' + n + ' ' + easy[n]);
});
test('頭の中で動かす: こわれた保存・バッジ・入口', () => {
  for (const t of [null, '', '{', '5', '[]', '{"best":-1,"last":5}', '{"best":"x","last":[null,{"t":0,"n":1},{"t":5,"n":1.5}]}']) assert.deepEqual(Rd.readRead(t), { best: 0, last: [] }, String(t));
  const got = yomu => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ yomu })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id);
  assert.deepEqual(got(['5', 3]), []); assert.deepEqual(got(['10']), ['yomu10']); assert.deepEqual(got(['20']), ['yomu10', 'yomu20']);
  for (const x of readFileSync(dir + 'shogi.css', 'utf8').split('/* 頭の中で動かす */')[1].split('/*')[0].match(/[^{}]+(?=\{)/g)) assert.ok(x.includes('.read'), 'ほかのページに効く ' + x); // id がほかのページ(duo.html の #step)とぶつからないように
  for (const f of ['eye.html', 'memory.html']) assert.ok(readFileSync(dir + f, 'utf8').includes('href="read.html"'));
});
test('盤を見る練習の詰み: 王手の形で、答えは別の調べ方とも合う・半分くらいが詰み・駒の数や印では見分けられない', () => {
  const r = ouRnd(24680), used = new Set(), n = [0, 0, 0, 0]; let slow = 0, put = 0;
  // 別の調べ方: 玉方の駒を全部のマスへ動かす・打つを、1つずつ盤に置いて、玉に利きが残るかを見る
  const safe = g => { const out = new Set(), k = g.king[1]; for (let f = 0; f < 81; f++) if (g.board[f] < 0) for (const m of g.pseudo()) if ((m & 127) === f) { const c = new Game(); c.board = Int8Array.from(g.board); const t = m >> 7 & 127; c.board[t] = c.board[f]; c.board[f] = 0; if (!c.attacked(f === k ? t : k, 1)) out.add(t); } for (let t = 0; t < 81; t++) if (!g.board[t]) for (let h = 1; h < 8; h++) if (g.hand[1][h] && g.pseudo().includes(81 + h | t << 7)) { const c = new Game(); c.board = Int8Array.from(g.board); c.board[t] = -h; if (!c.attacked(k, 1)) out.add(t); } return out; };
  for (let i = 0; i < 240; i++) {
    if (i % 40 === 0) used.clear(); const t0 = Date.now(), q = Eye.build('tsumi', used, r), g = q.g; slow = Math.max(slow, Date.now() - t0); n[q.ans.length]++;
    assert.ok(g.side === -1 && g.inCheck() && q.view === 1 && q.last && g.board[q.last >> 7 & 127] > 0); assert.equal(g.hasLegal(), q.ans.length > 0); assert.deepEqual([...safe(g)].sort((a, b) => a - b), q.ans.map(m => m >> 7 & 127).sort((a, b) => a - b));
    assert.ok(!g.hand[0].some(Boolean) && [...g.board].filter(Boolean).length > 3); const lt = q.last >> 7 & 127, c0 = Int8Array.from(g.board); g.board[lt] = 0; assert.ok(!g.inCheck(), '王手は最後に動いた駒だけ'); g.board.set(c0); if ((q.last & 127) > 80) assert.equal(g.board[lt], (q.last & 127) - 81); if (q.ans.some(m => (m & 127) > 80)) put++; for (const m of q.ans) if ((m & 127) > 80) assert.ok(!g.legal().some(x => x >> 7 === m >> 7 && (x & 127) < (m & 127)), '打つ受けは いちばん安い駒'); // 間に駒を打つ受け
    for (let t = 1; t < 8; t++) assert.equal([...g.board].filter(v => v && Math.abs(v) !== 8 && (Math.abs(v) & 7) === t).length + g.hand[0][t] + g.hand[1][t], [0, 18, 4, 4, 4, 4, 2, 2][t], '駒の数');
    for (let c = 0; c < 9; c++) for (const s of [1, -1]) assert.ok([...g.board].filter((v, j) => v === s && j % 9 === c).length < 2, '二歩');
  }
  assert.ok(n[0] > 80 && n[0] < 160 && n[1] > 40 && n[2] + n[3] > 15, n.join()); assert.ok(slow < 400, slow + 'ms'); assert.ok(put > 10, '合駒 ' + put);
});
const Wd = require(dir + 'words.js');
test('将棋のことば: ことばの形・図のとおりに利いている・さがす・クイズ・保存とバッジ', () => {
  assert.equal(new Set(Wd.WORDS.map(x => x.w)).size, Wd.WORDS.length); assert.ok(Wd.WORDS.length >= 60);
  for (const x of Wd.WORDS) { assert.ok(/^[ぁ-んー]+$/.test(x.y), x.w); assert.ok(Wd.GROUPS[x.g] && x.text.length >= 15 && x.text.endsWith('。'), x.w); assert.deepEqual(Wd.find(x.w)[0].w === x.w || Wd.find(x.w).some(y => y === x), true); assert.ok(Wd.find(x.y).includes(x)); }
  Wd.GROUPS.forEach((n, g) => assert.ok(Wd.WORDS.filter(x => x.g === g).length >= 5, n));
  const fig = w => Wd.figure(Wd.WORDS.find(x => x.w === w).fig); let figs = 0;
  for (const x of Wd.WORDS) if (x.fig) { figs++; const f = Wd.figure(x.fig), g = f.g; assert.ok(f.from.every(s => g.board[s] > 0), x.w); assert.ok(f.r0 >= 0 && f.c0 >= 0 && f.r0 + f.h <= 9 && f.c0 + f.w <= 9);
    for (const t of f.to) assert.ok(f.from.some(s => { const b = g.board[t]; if (b > 0) g.board[t] = 0; const ok = g.pseudo().some(m => (m & 127) === s && (m >> 7 & 127) === t); g.board[t] = b; return ok; }) || x.w === '田楽刺し', x.w + ' ' + t); }
  assert.equal(figs, 14);
  { const f = fig('利き'), g = f.g; assert.deepEqual([...new Set(g.pseudo().map(m => m >> 7 & 127))].sort((a, b) => a - b), [...f.to].sort((a, b) => a - b)); }
  { const f = fig('田楽刺し'), g = f.g; g.board[f.to[0]] = 0; assert.ok(g.attacked(f.to[1], 1)); }
  { const g = fig('頭金').g; g.side = -1; assert.ok(g.inCheck() && !g.hasLegal()); }
  { const f = fig('両王手'), g = f.g; for (const s of f.from) { const b = g.board[s]; g.board[s] = 0; assert.ok(g.attacked(g.king[1], 1)); g.board[s] = b; } }
  { const f = fig('開き王手'), g = f.g, r = [...g.board].indexOf(-7); assert.ok(g.attacked(g.king[1], 1) && g.attacked(r, 1)); const k = f.from[0], b = g.board[k]; g.board[k] = 0; assert.ok(!g.attacked(g.king[1], 1), '両王手ではない'); g.board[k] = b; g.side = -1; assert.ok(g.inCheck() && !g.legal().some(m => (m & 127) === r), '飛車では受からない'); }
  { const f = fig('田楽刺し'); assert.ok(!f.g.attacked(f.from[0], -1), '香車は取られない'); }
  for (const [q, w] of [['垂れ歩', 'たれ歩'], ['空き王手', '開き王手'], ['王より飛車', 'へぼ将棋玉より飛車をかわいがり'], ['ふんどしの桂', '桂のふんどし']]) assert.equal(Wd.find(q)[0].w, w);
  for (const x of Wd.WORDS) { const t = Wd.hide(x); assert.ok(t.length >= 15, x.w); if (x.g === 5) assert.ok(!/玉|金|桂|歩|飛車|角|王手/.test(t), t); } for (const [w, no] of [['桂のふんどし', 'ふんどし'], ['必至', '必死'], ['駒得', '駒損'], ['成る', '成れ'], ['手番', '番'], ['金駒', '金']]) assert.ok(!Wd.hide(Wd.WORDS.find(x => x.w === w)).includes(no), w);
  { const f = fig('合駒'), g = f.g; for (const s of f.to) { g.board[s] = -1; assert.ok(!g.attacked(g.king[1], 1)); g.board[s] = 0; } }
  assert.equal(Wd.find('').length, Wd.WORDS.length); assert.ok(Wd.find('リョウトリ').some(x => x.w === '両取り')); assert.equal(Wd.find('りょうと')[0].w, '両取り'); assert.equal(Wd.find('zzz').length, 0); assert.ok(Wd.find('', 3).every(x => x.g === 3));
  const r = ouRnd(112233), n = [0, 0, 0, 0]; for (let k = 0; k < 400; k++) { const l = Wd.quiz(r); assert.equal(l.length, 10); assert.equal(new Set(l.map(q => q.x)).size, 10); for (const q of l) { assert.equal(new Set(q.list).size, 4); assert.equal(q.list[q.ans], q.x); { const has = w => q.list.some(o => o.w === w); assert.ok(!(has('捨て駒') && q.x.w === 'たたきの歩') && !(has('たたきの歩') && q.x.w === '捨て駒') && !(has('両取り') && q.x.w === '桂のふんどし') && !(has('桂のふんどし') && q.x.w === '両取り')); } assert.ok(!q.text.includes(q.x.w) && !q.text.includes(q.x.y), q.x.w); assert.ok(q.list.every(o => o.g === q.x.g && (o === q.x || !q.text.includes(o.w)))); n[q.ans]++; } } assert.ok(Math.max(...n) < 1150, n.join());
  for (const t of [null, '', '{', '5', '[]', '{"best":-1}', '{"best":99}', '{"best":"x"}']) assert.deepEqual(Wd.readWords(t), { best: 0 }); assert.deepEqual(Wd.readWords('{"best":7}'), { best: 7 });
  const got = words => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ words })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id); assert.deepEqual(got(['5']), []); assert.deepEqual(got(['10']), ['words']);
  for (const x of readFileSync(dir + 'shogi.css', 'utf8').split('/* 将棋のことば */')[1].split('/*')[0].match(/[^{}]+(?=\{)/g)) assert.ok(x.includes('.words') || /^\s*@media/.test(x), 'ほかのページに効く ' + x);
  assert.ok(readFileSync(dir + 'index.html', 'utf8').includes("words.html"));
  for (const [a, no] of [['両取り', ['田楽刺し', '十字飛車', '割り打ちの銀', '桂のふんどし']], ['王手', ['両王手', '開き王手']], ['詰み', ['頭金', '都詰め', '打ち歩詰め']], ['突き捨て', ['捨て駒']], ['詰めろ', ['必至']]]) for (let k = 0; k < 300; k++) for (const q of Wd.quiz(r)) { const names = q.list.map(o => o.w); if (names.includes(a) && (q.x.w === a || no.includes(q.x.w))) assert.ok(!no.some(w => names.includes(w) && (q.x.w === a || q.x.w === w)), a + ' ' + names); }
});

/* ---- バッチ47: とび将棋 ---- */
const Tb = require('../../games/shogi/tobi.js');
const tb = (o, side = 1) => { const g = new Tb.Tobi(); g.board = Int8Array.from([...hrows(o).join('')].map(c => c === 'P' ? 1 : c === 't' ? -1 : 0)); g.side = side; g.keys = [g.key()]; g.way = []; return g; };
const tbTo = (g, from) => g.legal().filter(m => (m & 127) === from).map(m => m >> 7).sort((a, b) => a - b);
test('とび将棋: はじめの形・1マス・飛びこえ・続けて飛ぶ・通り道', () => {
  const g = new Tb.Tobi(); assert.deepEqual([g.got(1), g.got(-1), g.legal().length, g.result()], [0, 0, 9, null]);
  assert.deepEqual(tbTo(tb({ 4: '....P....' }), 40), [31, 39, 41, 49]); // 前後左右だけ
  assert.deepEqual(tbTo(tb({ 3: '....t....', 4: '...PP....' }), 40), [22, 38, 41, 49]); // 相手も自分も飛べる
  assert.deepEqual(tbTo(tb({ 2: '....t....', 3: '....t....', 4: '....P....' }), 40), [39, 41, 49]); // 2枚ならんでいたら飛べない
  assert.deepEqual(tbTo(tb({ 0: 't........', 1: 'P........' }), 9), [10, 18]); // 盤の外へは飛べない
  const q = tb({ 1: '....t....', 3: '....P....', 4: '....P....' }), m = 4 << 7 | 40; // たてに2回
  assert.deepEqual(tbTo(q, 40), [4, 22, 39, 41, 49]); assert.deepEqual(Tb.path(q.board, m), [40, 22, 4]);
  const turn = tb({ 4: '.....t...', 5: '....P....', 6: '....P....' }); assert.deepEqual(tbTo(turn, 58), [40, 42, 57, 59, 67]); assert.deepEqual(Tb.path(turn.board, 42 << 7 | 58), [58, 40, 42]); // 曲がる
  q.play(m); assert.deepEqual([q.way, q.board.filter(Boolean).length, q.side], [[40, 22, 4], 3, -1]); // 駒は取らない
  assert.ok(!tbTo(tb({ 3: '...tt....', 4: '..t.Pt...', 5: '...tt....' }), 40).includes(40)); // もとの場所へもどる手はない
});
test('とび将棋: ランダムな局面で、べつに書いた素朴なやり方と合う', () => {
  let s = 19; const rnd = n => (s = s * 48271 % 2147483647) % n; let chain = 0;
  for (let i = 0; i < 400; i++) {
    const fill = 1 + rnd(7), side = i % 2 ? -1 : 1, g = tb({}, side); g.board = Int8Array.from({ length: 81 }, () => rnd(10) < fill ? rnd(2) ? 1 : -1 : 0);
    const at = (b, x, y) => x < 0 || y < 0 || x > 8 || y > 8 ? null : b[y * 9 + x], want = [];
    for (let f = 0; f < 81; f++) {
      if (g.board[f] !== side) continue; const b = Array.from(g.board); b[f] = 0; const seen = new Set([f]), to = new Set();
      const fly = (x, y) => { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (at(b, x + dx, y + dy) && at(b, x + 2 * dx, y + 2 * dy) === 0) { const t = (y + 2 * dy) * 9 + x + 2 * dx; if (!seen.has(t)) { seen.add(t); to.add(t); fly(x + 2 * dx, y + 2 * dy); } } };
      fly(f % 9, f / 9 | 0); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (at(b, f % 9 + dx, (f / 9 | 0) + dy) === 0) to.add(f + dx + 9 * dy);
      for (const t of to) want.push(t << 7 | f);
    }
    const got = g.legal(); assert.deepEqual(got.slice().sort((a, b) => a - b), want.sort((a, b) => a - b), `局面${i}`);
    for (const m of got) { const p = Tb.path(g.board, m); assert.ok(p[0] === (m & 127) && p.at(-1) === m >> 7); if (p.length > 2) chain++; for (let k = 1; k < p.length; k++) { const d = Math.abs(p[k] - p[k - 1]); if (p.length === 2 && (d === 1 || d === 9)) continue; assert.ok((d === 2 || d === 18) && g.board[(p[k] + p[k - 1]) / 2]); } }
  }
  assert.ok(chain > 100, String(chain));
});
test('とび将棋: 勝ち・動けない・同じ局面4回・200手', () => {
  const g = tb({ 0: 'PPPPP....', 1: 'PPP......', 2: '...P.....', 5: 'ttttttttt' }); assert.equal(g.result(), null); g.play(12 << 7 | 21); assert.deepEqual(g.result(), { winner: 1, reason: '9枚とも奥に入った' });
  assert.deepEqual(tb({ 2: 'PPPPPPPPP', 7: 'ttttt....', 8: 'tttt.....' }).result(), { winner: -1, reason: '9枚とも奥に入った' });
  assert.deepEqual(tb({ 0: 'Ptt......', 1: 't........', 2: 't........' }).result(), { winner: -1, reason: '動かせる手がない' });
  const r = new Tb.Tobi(), loop = [63 << 7 | 72, 9 << 7, 72 << 7 | 63, 9]; for (let i = 0; i < 11; i++) { r.play(loop[i % 4]); assert.equal(r.result(), null, String(i)); } r.play(loop[3]); assert.deepEqual(r.result(), { winner: 0, reason: '同じ局面が4回' });
  const end = o => { const q = tb(o); q.log = Array(Tb.MAXN).fill(0); return q.result(); };
  assert.equal(end({ 0: 'PP.......', 8: 't........' }).winner, 1); assert.equal(end({ 0: 'P........', 7: 'tt.......' }).winner, -1); assert.equal(end({ 0: 'P........', 8: 't........' }).winner, 0);
});
test('とび将棋: こわれた保存でも開く・とちゅうから続く・バッジ・入口', () => {
  for (const t of [null, '', '{', '5', '[]', '{"cfg":7,"moves":"x","rec":5}', '{"moves":[null,"a",1e9,-1],"rec":[[-1,1.5,"x"]]}']) { const r = Tb.readTobi(t); assert.ok(!r.moves.length && r.rec.length === 5 && r.rec.flat().every(x => x === 0) && r.cfg.level === 0 && r.cfg.me === 1, String(t)); }
  const g = new Tb.Tobi(); for (let i = 0; i < 6; i++) g.play(g.legal()[i]);
  const r = Tb.readTobi(JSON.stringify({ cfg: { mode: 'c', level: 3, me: -1 }, moves: g.log, rec: [[1, 2, 3]] })); assert.deepEqual([r.moves, r.cfg, r.rec[0]], [g.log, { mode: 'c', level: 3, me: -1 }, [1, 2, 3]]);
  assert.deepEqual(Badge.readLog('{"tobi":["4","9",3,"x"]}').tobi, ['4']); assert.deepEqual(Badge.readLog('{"hasami":["1"]}').tobi, []); // 古い記録には項目がない
  const got = tobi => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ tobi })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id);
  assert.deepEqual(got([]), []); assert.deepEqual(got(['2']), ['tobi1']); assert.deepEqual(got(['3']), ['tobi1', 'tobi4']);
  assert.ok(readFileSync(dir + 'index.html', 'utf8').includes("href: 'tobi.html'"));
});
test('とび将棋: 思考は反則をしない・勝てる手をのがさない・強いほうが勝つ・にらみ合いで終わらない', () => {
  let s = 7; const rnd = () => (s = s * 48271 % 2147483647) / 2147483647;
  for (const lv of [0, 1, 2, 3, 4]) { const g = tb({ 0: 'PPPPP....', 1: 'PPP......', 3: '....P....', 2: '....t....', 5: 'tttttttt.' }); g.play(Tb.think(g, lv, rnd).move); assert.equal(g.result() && g.result().winner, 1, String(lv)); }
  const two = tb({ 0: 'PPPPPPPP.', 4: '....P....', 7: 'tttttttt.', 6: '........t' }); assert.ok(Tb.think(two, 3, rnd).score < -90000); // 相手の次の勝ちが見える
  let long = 0, all = 0;
  for (const [hi, lo, n, over] of [[1, 0, 6], [2, 1, 6], [3, 2, 6], [4, 2, 2, { d: 4 }]]) { // 時間ではなく読む深さで決める
    let win = 0, lose = 0; s = 7;
    for (let i = 0; i < n; i++) {
      const g = new Tb.Tobi(), me = i % 2 ? -1 : 1; let r;
      while (!(r = g.result())) { const before = g.key(), t = Tb.think(g, g.side === me ? hi : lo, rnd, { ms: 60000, ...(g.side === me ? over : {}) }); assert.equal(g.key(), before); assert.ok(g.legal().includes(t.move)); g.play(t.move); }
      all++; if (g.log.length >= 160) long++; if (r.winner) r.winner === me ? win++ : lose++;
    }
    assert.ok(win > lose && win * 2 >= n, `${hi}対${lo}: ${win}勝${lose}敗`);
  }
  assert.ok(long * 10 <= all, `長い対局 ${long}/${all}`);
});

/* ---- バッチ49: 駒めぐり ---- */
const Mg = require('../../games/shogi/meguri.js');
// べつに書いた素朴な取り方: 動き方の図(GUIDE と同じ決まり)から、たどれる歩をさがす
const mgWay = { k: [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,0]], g: [[-1,-1],[-1,0],[-1,1],[1,-1],[1,1]], d: [[-1,-1],[-1,1],[1,-1],[1,1]], h: [[-1,0],[1,0],[0,-1],[0,1]], r: [], b: [] };
const mgTakes = (id, n, at, left) => { const r = at / n | 0, c = at % n; return left.filter(t => { const a = (t / n | 0) - r, b = t % n - c; if (mgWay[id].some(([x, y]) => x === a && y === b)) return true; const line = a === 0 || b === 0, slant = Math.abs(a) === Math.abs(b); if (!('rd'.includes(id) && line || 'bh'.includes(id) && slant)) return false; const d = Math.max(Math.abs(a), Math.abs(b)); for (let i = 1; i < d; i++) if (left.includes((r + a / d * i) * n + c + b / d * i)) return false; return true; }).sort((x, y) => x - y); };
test('駒めぐり: 36問とも解ける・重なりなし・番号が大きいほどむずかしい', () => {
  assert.equal(Mg.ALL.length, 36); assert.equal(new Set(Object.values(Mg.BOOK).flat()).size, 36);
  for (const K of Mg.KINDS) { let before = 1; for (let i = 1; i <= 6; i++) {
    const q = Mg.puzzle(K.id + i), way = Mg.solve(q.kind, q.n, q.at, q.pawns), v = Mg.luck(q.kind, q.n, q.at, q.pawns); assert.ok(v > 0 && v < before, K.id + i); before = v;
    assert.ok(new Set([q.at, ...q.pawns]).size === q.pawns.length + 1 && [q.at, ...q.pawns].every(x => x >= 0 && x < q.n * q.n)); assert.equal(Mg.write(q), Mg.BOOK[K.id][i - 1]);
    let at = q.at, left = [...q.pawns]; for (const t of way) { assert.ok(mgTakes(K.id, q.n, at, left).includes(t)); left = left.filter(x => x !== t); at = t; } assert.equal(left.length, 0);
  } }
});
test('駒めぐり: 取れる歩と、取りきれるかどうかが、素朴なやり方と合う', () => {
  const r = ouRnd(4949); let yes = 0, no = 0;
  for (let i = 0; i < 1500; i++) { const k = i % 6, id = Mg.KINDS[k].id, n = 5 + i % 3, all = Array.from({ length: n * n }, (_, x) => x).sort(() => r() - .5), at = all[0], pawns = all.slice(1, 3 + (r() * 5 | 0));
    assert.deepEqual(Mg.takes(k, n, at, new Set(pawns)).sort((a, b) => a - b), mgTakes(id, n, at, pawns)); const go = (p, l) => !l.length || mgTakes(id, n, p, l).some(t => go(t, l.filter(x => x !== t))), want = go(at, pawns); want ? yes++ : no++; assert.equal(!!Mg.solve(k, n, at, pawns), want); assert.equal(Mg.luck(k, n, at, pawns) > 0, want); }
  assert.ok(yes > 30 && no > 30, yes + ' ' + no);
});
test('駒めぐり: 今日の1問は日付で決まり、かならず解ける・こわれた保存・バッジ・入口・見た目がほかへ効かない', () => {
  const kinds = new Set(); for (let i = 0; i < 400; i++) { const day = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10), q = Mg.daily(day); kinds.add(q.kind); assert.equal(q.pawns.length, 8); assert.ok(Mg.solve(q.kind, q.n, q.at, q.pawns)); if (i < 20) assert.deepEqual(Mg.daily(day), q); } assert.equal(kinds.size, 6);
  for (const t of [null, '', '{', '5', '[]', '{"day":5,"last":"z9"}']) assert.deepEqual(Mg.readMeguri(t), { day: '', last: '' }); assert.deepEqual(Mg.readMeguri('{"day":"2027-01-01","last":"k3"}'), { day: '2027-01-01', last: 'k3' });
  assert.deepEqual(Badge.readLog('{"meguri":["k1","k1","k7","x",3]}').meguri, ['k1']); assert.deepEqual(Badge.readLog('{"tobi":["1"]}').meguri, []);
  const got = meguri => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ meguri })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id); assert.deepEqual(got(Mg.ALL.slice(0, 9)), []); assert.deepEqual(got(Mg.ALL.slice(0, 10)), ['meguri10']); assert.deepEqual(got(Mg.ALL), ['meguri10', 'meguriall']);
  for (const x of readFileSync(dir + 'shogi.css', 'utf8').split('/* 駒めぐり */')[1].split('/*')[0].match(/[^{}]+(?=\{)/g)) for (const y of x.split(/,(?![^(]*\))/)) assert.ok(y.includes('.meguri') || /^\s*@media/.test(x), 'ほかのページに効く ' + y);
  assert.ok(readFileSync(dir + 'index.html', 'utf8').includes("href: 'meguri.html'"));
});

/* ---- バッチ51: 駒をならべる ---- */
const Nb = require('../../games/shogi/narabe.js');
test('駒をならべる: 本物のはじめの形になる・作法の順番は「下の段 → 5筋に近い方 → 左」', () => {
  const g = new Game(), want = []; for (let i = 54; i < 81; i++) if (g.board[i]) want.push(i); assert.equal(Nb.ORDER.length, 20); assert.deepEqual(Nb.ORDER.map(x => x[1]).sort((a, b) => a - b), want); for (const [t, sq] of Nb.ORDER) assert.equal(g.board[sq], t);
  assert.deepEqual(Nb.ORDER.map(x => x[1]), want.slice().sort((a, b) => (b / 9 | 0) - (a / 9 | 0) || Math.abs(a % 9 - 4) - Math.abs(b % 9 - 4) || a % 9 - b % 9));
  assert.deepEqual([...Nb.TRAY].sort(), [1, 2, 3, 4, 5, 6, 7, 8]); for (const t of Nb.TRAY) assert.ok(Nb.TIP[t].replace('（王）', '').startsWith(Nb.NAME[t] + 'は、'));
});
test('駒をならべる: 3つの練習・まちがいの数え方・理由の文', () => {
  for (const mode of ['look', 'order']) { const s = new Nb.Setup(mode); for (const [t, sq] of Nb.ORDER) { assert.equal(s.kind(), t); assert.ok(s.put(sq).ok); } assert.ok(s.end && s.miss === 0 && s.kind() === 0); assert.ok(!s.put(40).ok); }
  const o = new Nb.Setup('order'); assert.ok(!o.put(75).ok); assert.equal(o.miss, 1); o.put(76); assert.match(o.put(77).why, /金は、左が先/); assert.match(o.put(0).why, /次は金/); assert.equal(o.put(76).why, ''); assert.equal(o.miss, 3);
  const l = new Nb.Setup('look'); assert.ok(!l.put(0).ok); assert.equal(l.miss, 0);
  const f = new Nb.Setup('free'); assert.equal(f.pick, 8); assert.match(f.put(75).why, /玉の場所ではありません/); f.put(76); assert.equal(f.pick, 5); f.pick = 1; for (const q of Nb.spots(1).reverse()) assert.ok(f.put(q).ok); assert.equal(f.pick, 5); for (const t of [5, 4, 3, 2, 6, 7]) { f.pick = t; for (const q of Nb.spots(t)) assert.ok(f.put(q).ok); } assert.ok(f.end); assert.equal(f.miss, 1);
});
test('駒をならべる: こわれた保存・バッジ・入口・見た目がほかへ効かない', () => {
  for (const t of [null, '', '{', '5', '[]', '{"free":-1,"order":"x"}', '{"free":1.5,"order":1e9}']) assert.deepEqual(Nb.readNarabe(t), { free: 0, order: 0 }); assert.deepEqual(Nb.readNarabe('{"free":30}'), { free: 30, order: 0 });
  const got = narabe => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ narabe })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id); assert.deepEqual(got(['look', 3]), []); assert.deepEqual(got(['free']), ['narabe1']); assert.deepEqual(got(['free', 'order']), ['narabe1', 'narabe2']);
  for (const x of readFileSync(dir + 'shogi.css', 'utf8').split('/* 駒をならべる */')[1].split('/*')[0].replace(/@media[^{]*\{/g, '').match(/[^{}]+(?=\{)/g)) for (const y of x.split(',')) assert.ok(y.includes('.narabe'), 'ほかのページに効く ' + y);
  assert.ok(readFileSync(dir + 'index.html', 'utf8').includes("href: 'narabe.html'"));
});

/* ---- バッチ53: 駒の取り合い ---- */
const Td = require('../../games/shogi/trade.js');
test('駒の取り合い: 点と手順が、別の数え方とも合う・盤の約束', () => {
  const plain = (b, sq, s, first) => { const v = []; b.forEach((p, f) => { if (p * s > 0 && f !== sq && Td.reach(b, f, sq, p)) { const n = b.slice(); n[sq] = p; n[f] = 0; v.push(Td.POINT[Math.abs(b[sq])] - plain(n, sq, -s, false)); } }); return first ? Math.max(...v) : Math.max(0, ...v); };
  for (let k = 0; k < 240; k++) {
    const q = Td.build(k % 3, [1, 0, -1][(k / 3 | 0) % 3]);
    assert.equal(q.v, plain(q.b, q.sq, 1, true)); assert.equal(Math.sign(q.v), q.ans); assert.equal(q.line.reduce((n, m) => n + Td.POINT[m.cap] * m.s, 0), q.v); q.line.forEach((m, i) => { assert.equal(m.s, i % 2 ? -1 : 1); assert.ok(Td.takers(Td.after(q, i), q.sq, m.s).includes(m.f)); });
    assert.ok(Td.sane(q.b)); q.b.forEach((v, i) => { if (v > 0) assert.ok(i >= 27); if (v < 0) assert.ok(i < 54); }); assert.ok(q.sq >= 27 && q.sq < 54 && q.b[q.sq] < 0);
    assert.equal(q.more, Td.takers(Td.after(q, q.line.length), q.sq, q.line.length % 2 ? -1 : 1).length > 0); assert.match(Td.why(q).join(''), q.ans > 0 ? /の得です/ : q.ans < 0 ? /取らないのが/ : /損も得も/);
  }
});
test('駒の取り合い: 本物の対局の局面でも、駒のきき方がルールと同じ', () => {
  const { position } = require('../../games/shogi/eye.js'), plainPiece = v => Math.abs(v) < 8; let n = 0;
  for (let i = 0; i < 30; i++) for (const at of [20, 34, 48]) { const { g } = position(i, at); if (g.inCheck()) continue; const want = new Set(g.legal().filter(m => (m & 127) < 81 && g.board[m >> 7 & 127] && plainPiece(g.board[m & 127])).map(m => (m & 127) + ':' + (m >> 7 & 127))); for (const x of want) { const [f, t] = x.split(':').map(Number); assert.ok(Td.reach(g.board, f, t, g.board[f]), x); n++; }
    g.board.forEach((v, t) => { if (v * g.side < 0) for (const f of Td.takers(g.board, t, g.side)) if (Math.abs(g.board[f]) < 8 && !want.has(f + ':' + t)) { // ルールの手にないのは、動くと自分の玉が取られる時だけ
      const h = new Game(); h.board = Int8Array.from(Td.after({ b: g.board, sq: t, line: [{ f }] }, 1)); h.king = [...g.king]; h.side = g.side; assert.ok(h.inCheck(), f + ':' + t); } }); }
  assert.ok(n > 80, String(n));
});
test('駒の取り合い: 決まった形の答え・むずかしさごとの約束・こわれた保存とバッジ', () => {
  const at = l => { const b = new Int8Array(81); for (const [i, v] of l) b[i] = v; return Td.best(b, 40, 1); };
  assert.equal(at([[40, -1], [49, 4]]).v, 1); assert.equal(at([[40, -1], [49, 4], [31, -1]]).v, -4); assert.equal(at([[40, -4], [49, 4], [31, -1]]).v, 0);
  const two = at([[40, -4], [49, 1], [48, 5], [31, -5]]); assert.equal(two.v, 5); assert.equal(two.line.length, 1); assert.ok(two.more); assert.deepEqual(two.all.map(x => x[0]), [49, 48]); // 歩で取れば、金で取り返すと損になる
  const back = at([[40, -5], [49, 2], [58, 7], [31, -4]]); assert.equal(back.line.length, 1); assert.equal(back.v, 6); // 香のうしろの飛がきいている
  assert.equal(at([[40, -1]]), null);
  for (let k = 0; k < 60; k++) { const a = Td.build(0, 1), b = Td.build(1, 0), c = Td.build(2, -1); assert.equal(Td.takers(a.b, a.sq, 1).length, 1); assert.equal(Td.takers(b.b, b.sq, 1).length, 2); const f = Td.full(c.b, c.sq); assert.ok(f.hid && f.n >= 4); }
  // うしろの駒を数えないと答えが変わる問題が、「むずかしい」の半分より多い・説明文が、駒ごとの点と合う
  let deep = 0; for (let k = 0; k < 150; k++) { const q = Td.build(2, [1, 0, -1][k % 3]); if (Math.sign(Td.best(q.b, q.sq, 1, new Set([...Td.takers(q.b, q.sq, 1), ...Td.takers(q.b, q.sq, -1)])).v) !== q.ans) deep++; } assert.ok(deep > 90, String(deep));
  for (let k = 0; k < 200; k++) { const q = Td.build(1 + k % 2, [1, 0][k >> 1 & 1]), w = Td.why(q).join(''); assert.equal(w.includes('損になります'), q.all.some(x => x[1] < 0)); assert.equal(w.includes('得が消えて'), q.ans > 0 && q.all.some(x => !x[1])); }
  for (let k = 0; k < 20; k++) { const o = Td.order(); assert.equal(o.length, Td.TEN); for (const a of [1, 0, -1]) assert.ok([3, 4].includes(o.filter(x => x === a).length)); }
  for (const t of [null, '', '{', '5', '[]', '{"best":5}', '{"best":[-1,99,"a"]}']) assert.deepEqual(Td.readTrade(t), { best: [0, 0, 0] }); assert.deepEqual(Td.readTrade('{"best":[3,10]}'), { best: [3, 10, 0] });
  const got = trade => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ trade })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id); assert.deepEqual(got(['3', 2]), []); assert.deepEqual(got(['0']), ['trade1']); assert.deepEqual(got(['2']), ['trade1', 'trade3']);
  for (const x of readFileSync(dir + 'shogi.css', 'utf8').split('/* 駒の取り合い */')[1].split('/*')[0].match(/[^{}]+(?=\{)/g)) for (const y of x.split(',')) assert.ok(y.includes('.trade'), 'ほかのページに効く ' + y);
  for (const f of ['next.html', 'judge.html']) assert.ok(readFileSync(dir + f, 'utf8').includes('href="trade.html"'));
});

/* ---- バッチ55: 王手の受け方 ---- */
const Uk = require('../../games/shogi/uke.js');
// engine を使わない素朴な数え方: 自分の手を全部ためして、玉が取られない手だけを3つに分ける(成る・成らないは同じ手)
function plainWays(q, miss = '') { // miss: 'pin'(動けない駒) か 'nifu'(二歩) の決まりを見落とした数え方
  const G = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0]], D = [[-1, -1], [-1, 1], [1, -1], [1, 1]], L = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const STEP = { 1: [[-1, 0]], 3: [[-2, -1], [-2, 1]], 4: [[-1, 0], ...D], 5: G, 8: [...L, ...D], 9: G, 10: G, 11: G, 12: G, 14: L, 15: D }, SLIDE = { 2: [[-1, 0]], 6: D, 7: L, 14: D, 15: L };
  const reach = (b, f) => { // f の駒が行けるマス(味方のいるマスは入れない)。[段, 筋] の段は、下の側から見て前がマイナス
    const p = b[f], s = Math.sign(p), t = Math.abs(p), out = [];
    for (const [dirs, far] of [[STEP[t] || [], false], [SLIDE[t] || [], true]]) for (const [y, x] of dirs) for (let r = (f / 9 | 0) + y * s, c = f % 9 + x; r >= 0 && r < 9 && c >= 0 && c < 9; r += y * s, c += x) { const to = r * 9 + c; if (b[to] * s > 0) break; out.push(to); if (b[to] || !far) break; }
    return out;
  };
  const between = (a, z) => { const y = (z / 9 | 0) - (a / 9 | 0), x = z % 9 - a % 9, n = Math.max(Math.abs(y), Math.abs(x)); return y && x && Math.abs(y) !== Math.abs(x) ? [] : Array.from({ length: n - 1 }, (_, i) => a + (i + 1) * (Math.sign(y) * 9 + Math.sign(x))); };
  const b = [...q.b], k = b.indexOf(8), hits = (bd, sq) => bd.map((p, f) => p < 0 && reach(bd, f).includes(sq) ? f : -1).filter(f => f >= 0), from = hits(b, k), ways = [new Set(), new Set(), new Set()];
  const tryOne = (key, to, n, f) => { const at = f === k ? to : k; const blind = miss === 'pin' && f >= 0 && f !== k && from.length === 1 && (to === from[0] || between(k, from[0]).includes(to)); if (blind || !hits(n, at).length) ways[from.includes(to) ? 2 : f === k ? 0 : 1].add(key); };
  b.forEach((p, f) => { if (p > 0) for (const to of reach(b, f)) { const n = b.slice(); n[to] = p; n[f] = 0; tryOne(f + ':' + to, to, n, f); } });
  q.hand.forEach((v, t) => { if (v) b.forEach((p, to) => { const r = to / 9 | 0; if (p || (t < 3 && r === 0) || (t === 3 && r < 2) || (t === 1 && miss !== 'nifu' && b.some((x, i) => x === 1 && i % 9 === to % 9))) return; const n = b.slice(); n[to] = t; tryOne('*' + t + ':' + to, to, n, -1); }); });
  return { from, reach, hits, between, counts: ways.map(w => w.size), ans: (ways[0].size ? 1 : 0) + (ways[1].size ? 2 : 0) + (ways[2].size ? 4 : 0) };
}
test('王手の受け方: 答えと手の数が、別の数え方とも合う・盤と持ち駒の約束', () => {
  const MANY = [0, 18, 4, 4, 4, 4, 2, 2], seen = new Set();
  for (let k = 0; k < 480; k++) {
    const level = k % 3, want = (k / 3 | 0) % 8, q = Uk.build(level, want), g = Uk.game(q), s = Uk.solve(g), p = plainWays(q);
    assert.equal(q.ans, want); assert.equal(p.ans, want, JSON.stringify([[...q.b], q.hand])); assert.deepEqual(s.moves.map(l => l.length), p.counts, JSON.stringify([[...q.b], q.hand])); assert.deepEqual([...s.from].sort(), [...p.from].sort());
    assert.ok(!g.attacked(g.king[1], 1)); assert.equal(q.b.filter(v => v === 8).length, 1); assert.equal(q.b.filter(v => v === -8).length, 1);
    const n = [...q.hand]; q.b.forEach((v, i) => { const t = Math.abs(v); if (!v || t === 8) return; n[t & 7]++; const r = v > 0 ? i / 9 | 0 : 8 - (i / 9 | 0); assert.ok(!((t < 3 && r === 0) || (t === 3 && r < 2))); if (t === 1) assert.equal(q.b.filter((x, j) => x === v && j % 9 === i % 9).length, 1); }); n.forEach((v, t) => assert.ok(v <= MANY[t]));
    if (level < 2) assert.equal(p.from.length, 1); if (level === 0) { assert.ok(q.hand.reduce((a, b) => a + b) <= 1); assert.ok(q.b.filter(Boolean).length <= 10); }
    seen.add(q.trick);
    if (p.from.length === 2) { // 直前の1手で起こる形: 片方の駒を、もう片方の通り道へ戻すと、王手がなくなる
      const back = p.from.some(c => p.from.some(d => c !== d && p.between(g.king[0], d).some(x => { const v = q.b[c], t = -v; return [t, ...(t > 8 && ((x / 9 | 0) > 5 || (c / 9 | 0) > 5) ? [t - 8] : [])].some(was => {
        const b = [...q.b]; b[c] = 0; b[x] = -was; const r = x / 9 | 0; if (((was < 3) && r === 8) || (was === 3 && r > 6) || (was === 1 && b.filter((y, i) => y === -1 && i % 9 === x % 9).length > 1)) return false;
        return p.reach(b, x).includes(c) && !p.hits(b, g.king[0]).length; }); })));
      assert.ok(back, JSON.stringify([...q.b]));
    }
    if (level === 2 && (want & 6) !== 6) assert.notEqual(q.trick, '');
    if (q.trick === 'pin' || q.trick === 'nifu') assert.notEqual(plainWays(q, q.trick).ans, want, q.trick + JSON.stringify([[...q.b], q.hand])); // 見落とすと、答えが変わる
    for (let i = 0; i < 3; i++) if (!s.moves[i].length) assert.match(Uk.reason(g, s, i), /。$/);
    if (q.trick === 'knight') { assert.equal(Math.abs(q.b[s.from[0]]), 3); assert.match(Uk.reason(g, s, 1), /桂/); } if (q.trick === 'double') assert.equal(p.from.length, 2); if (q.trick === 'nifu') assert.ok(q.hand[1] > 0);
  }
  for (const t of ['pin', 'nifu', 'double', 'knight']) assert.ok(seen.has(t), t);
});
test('王手の受け方: 決まった形の分け方・答えのかたより・作る時間', () => {
  const at = (l, hand = []) => { const b = new Int8Array(81); b[4] = -8; for (const [i, v] of l) b[i] = v; const g = Uk.game({ b, hand: [0, ...hand, 0, 0, 0, 0, 0, 0, 0].slice(0, 8) }); return { g, ...Uk.solve(g) }; };
  assert.equal(at([[76, 8], [67, -5]]).ans, 4); assert.equal(at([[76, 8], [67, -5], [58, -1]]).ans, 0); // 守られた金は玉で取れず、詰み
  const wall = at([[72, 8], [63, 1], [64, 5], [73, -5]]); assert.equal(Uk.reason(wall.g, wall, 0), '王手の駒のほかは、自分の駒でふさがっています。');
  const gold = at([[72, 8], [73, 5], [64, 5], [0, -2]]), said = Uk.names(gold.g, gold.moves[1]); assert.equal(new Set(said).size, said.length); assert.ok(said.some(x => /（.+から）$/.test(x)), said.join());
  const drop = at([[76, 8], [40, -2]], [1]); assert.equal(drop.ans, 3); assert.deepEqual(Uk.names(drop.g, drop.moves[1]), ['▲５六歩打', '▲５七歩打', '▲５八歩打']);
  const nifu = at([[76, 8], [40, -2], [22, 1]], [1]); assert.equal(nifu.ans, 1); assert.match(Uk.reason(nifu.g, nifu, 1), /二歩/); assert.ok(at([[76, 8], [40, -2], [18, 1]], [1]).moves[1].length);
  assert.match(Uk.reason(at([[76, 8], [49, -2], [13, 1]], []).g, at([[76, 8], [49, -2], [13, 1]]), 1), /打てる持ち駒もありません/);
  for (let k = 0; k < 40; k++) { const o = Uk.order(); assert.equal(o.length, Uk.TEN); const n = Array.from({ length: 8 }, (_, a) => o.filter(x => x === a).length); assert.equal(n.reduce((a, b) => a + b), Uk.TEN); assert.ok(n[0] >= 1 && n[0] <= 3); assert.ok(n.every(x => x >= 1 && x <= 4)); }
  for (let level = 0; level < 3; level++) { let sum = 0, worst = 0; for (let k = 0; k < 160; k++) { const t = performance.now(); Uk.build(level, k % 8); const ms = performance.now() - t; sum += ms; worst = Math.max(worst, ms); } assert.ok(sum / 160 <= 20, level + ' 平均' + sum / 160); assert.ok(worst <= 200, level + ' 最悪' + worst); }
});
test('王手の受け方: こわれた保存・バッジ・入口・見た目がほかにもれない', () => {
  for (const t of [null, '', '{', '5', '[]', '{"best":5}', '{"best":[-1,99,"a"]}']) assert.deepEqual(Uk.readUke(t), { best: [0, 0, 0] }); assert.deepEqual(Uk.readUke('{"best":[3,10]}'), { best: [3, 10, 0] });
  const got = uke => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ uke })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id); assert.deepEqual(got(['3', 2]), []); assert.deepEqual(got(['0']), ['uke1']); assert.deepEqual(got(['2']), ['uke1', 'uke3']);
  const all = Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(null), day: '2027-01-08' }); for (const k of ['id', 'name']) assert.equal(new Set(all.map(b => b[k])).size, all.length, k);
  for (const x of readFileSync(dir + 'shogi.css', 'utf8').split('/* 王手の受け方 */')[1].split('/*')[0].match(/[^{}]+(?=\{)/g)) for (const y of x.split(',')) assert.ok(y.includes('.uke'), 'ほかのページに効く ' + y);
  assert.ok(readFileSync(dir + 'next.html', 'utf8').includes('href="uke.html"'));
  assert.ok(readFileSync(dir + 'index.html', 'utf8').includes('王手受け'));
});

/* ---- バッチ57: 両取りをさがす ---- */
const Fk = require('../../games/shogi/fork.js');
// fork.js と engine の手の作り方を使わない素朴な数え方
const FKP = [0, 1, 3, 4, 5, 6, 8, 10], fkVal = p => FKP[Math.abs(p) & 7] || 0; // 玉は 8 で 0
function fkReach(b, f) {
  const G = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0]], D = [[-1, -1], [-1, 1], [1, -1], [1, 1]], L = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const STEP = { 1: [[-1, 0]], 3: [[-2, -1], [-2, 1]], 4: [[-1, 0], ...D], 5: G, 8: [...L, ...D], 9: G, 10: G, 11: G, 12: G, 14: L, 15: D }, SLIDE = { 2: [[-1, 0]], 6: D, 7: L, 14: D, 15: L };
  const s = Math.sign(b[f]), t = Math.abs(b[f]), out = [];
  for (const [dirs, far] of [[STEP[t] || [], false], [SLIDE[t] || [], true]]) for (const [y, x] of dirs) for (let r = (f / 9 | 0) + y * s, c = f % 9 + x; r >= 0 && r < 9 && c >= 0 && c < 9; r += y * s, c += x) { const to = r * 9 + c; if (b[to] * s > 0) break; out.push(to); if (b[to] || !far) break; }
  return out;
}
const fkHit = (b, sq, s) => b.some((p, f) => p * s > 0 && fkReach(b, f).includes(sq)), fkChecked = (b, s) => fkHit(b, b.indexOf(8 * s), -s);
// s の側の指せる手 { key: 動く駒と行き先, f: 元のマス(打つ手は -1), to, b: 指したあとの盤, hand }
function fkMoves(b, hand, s, onlyTo = -1) {
  const out = [], add = (key, f, to, p, h) => { const n = b.slice(); n[to] = p; if (f >= 0) n[f] = 0; if (!fkChecked(n, s)) out.push({ key, f, to, b: n, hand: h }); };
  b.forEach((p, f) => { if (p * s <= 0) return; for (const to of fkReach(b, f)) { if (onlyTo >= 0 && to !== onlyTo) continue; const t = p * s, rank = x => s > 0 ? x / 9 | 0 : 8 - (x / 9 | 0), key = f + ':' + to;
    if (t <= 7 && t !== 5 && (rank(f) < 3 || rank(to) < 3)) add(key, f, to, (t + 8) * s, hand);
    if (!(((t === 1 || t === 2) && rank(to) === 0) || (t === 3 && rank(to) < 2))) add(key, f, to, p, hand); } });
  if (s > 0 && onlyTo < 0) hand.forEach((v, t) => { if (v) b.forEach((p, to) => { const r = to / 9 | 0; if (p || (t < 3 && r === 0) || (t === 3 && r < 2) || (t === 1 && b.some((x, i) => x === 1 && i % 9 === to % 9))) return; const h = [...hand]; h[t]--; add('*' + t + ':' + to, -1, to, t, h); }); });
  return out;
}
const fkSee = (b, sq, s) => { let top = null; for (const m of fkMoves(b, [], s, sq)) { const v = fkVal(b[sq]) - Math.max(0, fkSee(m.b, sq, -s) || 0); if (top === null || v > top) top = v; } return top; };
function fkAim(b, m) { // 動かした駒がねらえる駒と、相手がその駒を取った時の相手の得
  const hit = [];
  for (const s of new Set(fkReach(m.b, m.to))) if (m.b[s] < 0) { if (m.b[s] === -8) { hit.push(s); continue; } if (fkMoves(m.b, m.hand, 1, s).some(x => x.f === m.to && fkVal(m.b[s]) - Math.max(0, fkSee(x.b, s, -1) || 0) > 0)) hit.push(s); }
  return { hit: hit.sort((x, y) => x - y), lose: Math.max(0, fkSee(m.b, m.to, -1) || 0) };
}
const fkNow = (b, m) => fkVal(b[m.to]) - Math.max(0, fkSee(m.b, m.to, -1) || 0);
const fkSure = (b, m) => { const c = fkVal(b[m.to]), replies = fkMoves(m.b, [], -1); return replies.length > 0 && replies.every(r => { const lost = fkVal(m.b[r.to]), mine = fkMoves(r.b, m.hand, 1).sort((x, y) => fkVal(r.b[y.to]) - fkVal(r.b[x.to])); return mine.some(x => fkVal(r.b[x.to]) >= 2 - c + lost && c - lost + fkNow(r.b, x) >= 2) || (c - lost >= 2 && mine.some(x => c - lost + fkNow(r.b, x) >= 2)); }); };

test('両取り: 全問で、正解は別の数え方とも合う1つだけ・盤の約束(左右反転も)', () => {
  const MANY = [0, 18, 4, 4, 4, 4, 2, 2];
  for (let l = 0; l < 3; l++) {
    assert.ok(Fk.DATA[l].length >= 30); assert.equal(new Set(Fk.DATA[l]).size, Fk.DATA[l].length);
    Fk.DATA[l].forEach((text, i) => {
      const q = Fk.build(l, i, (i + l) % 2), b = [...q.b], say = `${l} ${i} ${text}`;
      assert.equal(Fk.write(Fk.parse(text).b, Fk.parse(text).hand), text); assert.equal(b.filter(v => v === 8).length, 1); assert.equal(b.filter(v => v === -8).length, 1); assert.ok(!fkChecked(b, 1) && !fkChecked(b, -1), say);
      const n = [...q.hand]; b.forEach((v, j) => { const t = Math.abs(v); if (!v || t === 8) return; assert.ok(t < 8); n[t]++; const r = v > 0 ? j / 9 | 0 : 8 - (j / 9 | 0); assert.ok(!((t < 3 && r === 0) || (t === 3 && r < 2)), say); if (t === 1) assert.equal(b.filter((x, k) => x === v && k % 9 === j % 9).length, 1, say); }); n.forEach((v, t) => assert.ok(v <= (MANY[t] || 0), say));
      const all = fkMoves(b, q.hand, 1), forks = all.filter(m => { const a = fkAim(b, m); return a.hit.length >= 2 && !a.lose; });
      assert.equal(new Set(forks.map(m => m.key)).size, 1, say); for (const m of all) if (m.key !== forks[0].key) assert.ok(fkNow(b, m) < 2, say + ' ' + m.key);
      const g = Fk.game(q), ans = Fk.solve(g), key = m => ((m & 127) > 80 ? '*' + ((m & 127) - 81) : m & 127) + ':' + (m >> 7 & 127);
      assert.equal(g.legal().length, all.length, say); assert.deepEqual([...new Set(ans.map(key))], [forks[0].key], say);
      for (const x of ans) { const v = (x & 127) > 80 ? (x & 127) - 81 : b[x & 127] + (x >> 14) * 8; assert.deepEqual(Fk.aim(g, x).hit, fkAim(b, forks.find(m => m.b[m.to] === v)).hit, say); }
      const piece = (ans[0] & 127) > 80 ? (ans[0] & 127) - 81 : b[ans[0] & 127]; if (l === 0) { assert.ok((ans[0] & 127) < 81 && [3, 4, 6, 7].includes(piece) && !(ans[0] >> 14), say); assert.ok(b.filter(Boolean).length <= 10 && q.hand.every(v => !v), say); }
    });
  }
});
test('両取り: 相手がどう応じても得が残る・ほかの手では残らない・一例の手順', () => {
  for (let l = 0; l < 3; l++) for (let i = 0; i < Fk.DATA[l].length; i++) {
    const q = Fk.build(l, i), b = [...q.b], say = `${l} ${i}`, all = fkMoves(b, q.hand, 1), forks = all.filter(m => { const a = fkAim(b, m); return a.hit.length >= 2 && !a.lose; });
    for (const m of forks) assert.ok(fkSure(b, m), say);
    for (const m of all) if (m.key !== forks[0].key) assert.ok(!fkSure(b, m), say + ' ' + m.key);
    const g = Fk.game(q), m = Fk.solve(g)[0], line = Fk.line(g, m); assert.equal(line.moves.length, 3); assert.equal(line.moves[0], m); assert.ok(line.gain >= 2, say);
    const [, r, x] = line.moves, hit = fkAim(b, forks[0]).hit, taken = x >> 7 & 127;
    line.moves.forEach(y => { assert.ok(g.legal().includes(y), say); if (y === x) assert.ok(g.board[taken] < 0 && hit.some(s => (s === (r & 127) ? r >> 7 & 127 : s) === taken), say + ' 取るのは、ねらった駒'); g.play(y); }); assert.equal(x & 127, m >> 7 & 127, say);
  }
});
// 先まで読んだ時の駒の得(取った駒の点の差し引き)。d 手読んだあと、取り合いがおさまるまで読む
const fkTake = (g, m) => fkVal(g.board[m >> 7 & 127]);
function fkRead(g, d, a, b) {
  const me = g.side, check = !d && g.inCheck(); let best = d || check ? -1000 : 0;
  if (!d) { if (best >= b) return best; a = Math.max(a, best); }
  for (const m of (d || check ? g.pseudo() : g.pseudo(true)).sort((x, y) => fkTake(g, y) - fkTake(g, x))) {
    const c = fkTake(g, m); if (!d && !check && c <= a) break;
    g.make(m); const v = g.inCheck(me) ? null : c - fkRead(g, d && d - 1, c - b, c - a); g.unmake();
    if (v !== null && v > best) { best = v; a = Math.max(a, v); if (a >= b) break; }
  }
  return best;
}
const fkDeep = (g, m, d, a, b) => { const c = fkTake(g, m); g.make(m); const v = c - fkRead(g, d - 1, c - b, c - a); g.unmake(); return v; };
test('両取り: 3手・4手先と取り合いまで読んでも正解は2点以上得で、ほかのどの手より2点以上よい', () => {
  for (let l = 0; l < 3; l++) Fk.DATA[l].forEach((text, i) => {
    const g = Fk.game(Fk.build(l, i)), ans = Fk.solve(g), key = Fk.pair(ans[0]), others = g.legal().filter(m => Fk.pair(m) !== key);
    for (const d of [3, 4]) { const v = Math.min(...ans.map(m => fkDeep(g, m, d, -2000, 2000))); assert.ok(v >= 2, `${l} ${i} ${d}手 ${v}`); for (const m of others) assert.ok(fkDeep(g, m, d, v - 2, v - 1) <= v - 2, `${l} ${i} ${d}手 ${Fk.moveText(g, m)}`); }
  });
});
test('両取り: まちがいの理由と名前が本当', () => {
  const seen = new Set();
  for (let l = 0; l < 3; l++) for (let i = 0; i < Fk.DATA[l].length; i += 4) {
    const q = Fk.build(l, i), b = [...q.b], g = Fk.game(q), ans = Fk.solve(g), all = fkMoves(b, q.hand, 1);
    for (const m of g.legal()) {
      if (ans.includes(m)) continue;
      const w = Fk.why(g, m), f = m & 127, to = m >> 7 & 127, x = all.find(y => y.to === to && (f > 80 ? y.f < 0 && y.b[to] === f - 81 : y.f === f && (y.b[to] !== b[f]) === !!(m >> 14))), a = fkAim(b, x), say = `${l} ${i} ${w}`;
      assert.match(w, /^▲.+だと、.+。$/); if (/ねらえる/.test(w)) assert.match(w, /動かした駒で/);
      const back = () => fkMoves(x.b, x.hand, -1, to).some(r => fkSee(r.b, to, 1) !== null);
      if (/ただで取られて/.test(w)) { seen.add('free'); assert.ok(a.lose > 0 && !back() && !b[to], say); }
      else if (/取り返しても、損/.test(w)) { seen.add('lose'); assert.ok(a.lose > 0 && back(), say); }
      else if (/取れますが/.test(w)) { seen.add('trade'); assert.ok(b[to] < 0 && fkVal(b[to]) < a.lose, say); }
      else if (/両取りが残りません/.test(w)) assert.ok(a.lose > 0 && fkVal(b[to]) >= a.lose, say);
      else if (/1枚だけ|王手だけ/.test(w)) { seen.add('one'); assert.ok(!a.lose && a.hit.length === 1 && /王手だけ/.test(w) === (x.b[a.hit[0]] === -8), say); }
      else { seen.add(/守られて/.test(w) ? 'guard' : 'none'); assert.ok(!a.lose && a.hit.length === 0 && /ありません|いません/.test(w), say); }
      if (/守られていて/.test(w)) assert.ok(fkReach(x.b, to).some(s => x.b[s] < 0 && !a.hit.includes(s)), say);
    }
    const name = Fk.title(g, ans[0]), f = ans[0] & 127, t = f > 80 ? f - 81 : b[f], after = fkMoves(b, q.hand, 1).find(y => y.to === (ans[0] >> 7 & 127) && (f > 80 ? y.f < 0 && y.b[y.to] === t : y.f === f && (y.b[y.to] !== t) === !!(ans[0] >> 14))), hit = fkAim(b, after).hit;
    assert.equal(name === 'ふんどしの桂', t === 3 && !(ans[0] >> 14)); if (name === '割り打ちの銀') assert.ok(t === 4 && f > 80); if (name === '王手飛車取り') assert.ok(hit.some(s => after.b[s] === -8) && hit.some(s => after.b[s] === -7)); if (name === '十字飛車') assert.equal(t, 7);
    const e = Fk.explain(g, ans[0]).join(''); assert.match(e, /同時にねらっています/); assert.equal(/王手なので/.test(e), hit.some(s => after.b[s] === -8)); assert.equal(/全部は守れません/.test(e), hit.length > 2 && !/王手なので/.test(e)); assert.equal(/両方は守れません/.test(e), hit.length === 2 && !/王手なので/.test(e));
  }
  for (const k of ['free', 'lose', 'trade', 'one', 'guard', 'none']) assert.ok(seen.has(k), k);
});
test('両取り: 出す順番と時間・こわれた保存・バッジ・入口・見た目がほかにもれない', () => {
  for (let l = 0; l < 3; l++) for (let k = 0; k < 20; k++) { const o = Fk.order(l); assert.equal(o.length, Fk.TEN); assert.equal(new Set(o.map(x => x[0])).size, Fk.TEN); if (l === 1) { const d = o.filter(x => / /.test(Fk.DATA[1][x[0]])).length; assert.ok(d >= 4 && d <= 6, String(d)); } }
  assert.ok(new Set(Fk.order(0).map(x => x[1])).size >= 1); assert.ok(Fk.DATA.join().length < 30000);
  for (let l = 0; l < 3; l++) Fk.DATA[l].forEach((_, i) => { const t = performance.now(), g = Fk.game(Fk.build(l, i, true)), m = Fk.solve(g)[0]; Fk.line(g, m); assert.ok(performance.now() - t <= 200); });
  for (const t of [null, '', '{', '5', '[]', '{"best":5}', '{"best":[-1,99,"a"]}']) assert.deepEqual(Fk.readFork(t), { best: [0, 0, 0] }); assert.deepEqual(Fk.readFork('{"best":[3,10]}'), { best: [3, 10, 0] });
  const got = fork => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ fork })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id); assert.deepEqual(got(['3', 2]), []); assert.deepEqual(got(['0']), ['fork1']); assert.deepEqual(got(['2']), ['fork1', 'fork3']);
  for (const x of readFileSync(dir + 'shogi.css', 'utf8').split('/* 両取り */')[1].split('/*')[0].match(/[^{}]+(?=\{)/g)) for (const y of x.split(',')) assert.ok(y.includes('.fork'), 'ほかのページに効く ' + y);
  for (const f of ['joseki.html', 'trade.html']) assert.ok(readFileSync(dir + f, 'utf8').includes('href="fork.html"'));
  assert.ok(readFileSync(dir + 'index.html', 'utf8').includes('両取り'));
});

/* ---- バッチ59: 局面をつくって指す ---- */
const Fr = require('../../games/shogi/free.js');
// でたらめな局面。tight=true は、相手の駒を玉のまわりに集めて、王手や詰みの形を出やすくする
function anyPos(tight) {
  const x = Fr.blank(), MANY = [0, 18, 4, 4, 4, 4, 2, 2], free = () => { let q; do { q = rnd(81); } while (x.board[q]); return q; };
  x.side = rnd(2) ? 1 : -1;
  const mine = tight ? [72, 80, 0, 8, 4, 76][rnd(6)] : free(); x.board[mine] = 8 * x.side;
  x.board[free()] = -8 * x.side;
  const n = [0, 0, 0, 0, 0, 0, 0, 0];
  for (let i = rnd(tight ? 14 : 30); i > 0; i--) {
    const t = 1 + rnd(7); if (n[t] >= MANY[t]) continue;
    const s = tight && rnd(3) ? -x.side : rnd(2) ? 1 : -1;
    if (!rnd(4)) { x.hand[s > 0 ? 0 : 1][t]++; n[t]++; continue; }
    let q = free();
    if (tight && s !== x.side) { const r = Math.min(8, Math.max(0, (mine / 9 | 0) + rnd(5) - 2)), c = Math.min(8, Math.max(0, mine % 9 + rnd(5) - 2)); if (!x.board[r * 9 + c]) q = r * 9 + c; }
    x.board[q] = s * (t !== 5 && !rnd(4) ? t + 8 : t); n[t]++;
  }
  return x;
}
// engine を使わない素朴な調べ方
const NAIVE = (() => {
  const G = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0]], D = [[-1, -1], [-1, 1], [1, -1], [1, 1]], L = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const STEP = { 1: [[-1, 0]], 3: [[-2, -1], [-2, 1]], 4: [[-1, 0], ...D], 5: G, 8: [...L, ...D], 9: G, 10: G, 11: G, 12: G, 14: L, 15: D }, SLIDE = { 2: [[-1, 0]], 6: D, 7: L, 14: D, 15: L };
  const reach = (b, f) => {
    const p = b[f], s = Math.sign(p), t = Math.abs(p), out = [];
    for (const [dirs, far] of [[STEP[t] || [], false], [SLIDE[t] || [], true]]) for (const [y, x] of dirs) for (let r = (f / 9 | 0) + y * s, c = f % 9 + x; r >= 0 && r < 9 && c >= 0 && c < 9; r += y * s, c += x) { const to = r * 9 + c; if (b[to] * s > 0) break; out.push(to); if (b[to] || !far) break; }
    return out;
  };
  const attacked = (b, sq, by) => b.some((p, f) => p * by > 0 && reach(b, f).includes(sq));
  const rank = (q, s) => s > 0 ? q / 9 | 0 : 8 - (q / 9 | 0), dead = (t, q, s) => ((t === 1 || t === 2) && rank(q, s) === 0) || (t === 3 && rank(q, s) < 2);
  function* moves(b, hand, s) {
    const safe = n => { const k = n.indexOf(8 * s); return !attacked(n, k, -s); };
    for (let f = 0; f < 81; f++) {
      if (b[f] * s <= 0) continue;
      const t = b[f] * s;
      for (const to of reach(b, f)) {
        const n = b.slice(); n[to] = b[f]; n[f] = 0; if (!safe(n)) continue;
        if (t < 8 && t !== 5 && (rank(f, s) < 3 || rank(to, s) < 3)) yield [f, to, 1];
        if (!dead(t, to, s)) yield [f, to, 0];
      }
    }
    for (let t = 1; t < 8; t++) if (hand[s > 0 ? 0 : 1][t]) for (let to = 0; to < 81; to++) {
      if (b[to] || dead(t, to, s) || (t === 1 && b.some((p, i) => p === s && i % 9 === to % 9))) continue;
      const n = b.slice(); n[to] = t * s; if (!safe(n)) continue;
      if (t === 1 && attacked(n, n.indexOf(-8 * s), s)) { const h = hand.map(a => a.slice()); h[s > 0 ? 0 : 1][t]--; if (moves(n, h, -s).next().done) continue; } // 打ち歩詰め
      yield [81 + t, to, 0];
    }
  }
  const fault = ({ board, hand, side }) => {
    const b = [...board], MANY = [0, 18, 4, 4, 4, 4, 2, 2];
    if ([8, -8].some(k => b.filter(p => p === k).length !== 1)) return 'king';
    for (let t = 1; t < 8; t++) if (b.filter(p => p && (Math.abs(p) === t || Math.abs(p) === t + 8)).length + hand[0][t] + hand[1][t] > MANY[t]) return 'many';
    for (const s of [1, -1]) for (let c = 0; c < 9; c++) if (b.filter((p, i) => p === s && i % 9 === c).length > 1) return 'nifu';
    if (b.some((p, i) => p && dead(Math.abs(p), i, Math.sign(p)))) return 'dead';
    if (attacked(b, b.indexOf(-8 * side), side)) return 'check';
    if (moves(b, hand, side).next().done) return attacked(b, b.indexOf(8 * side), -side) ? 'mate' : 'stuck';
    return '';
  };
  return { moves, fault };
})();
const kindOf = m => !m ? '' : /玉を置いて|玉が\d+枚/.test(m) ? 'king' : /多すぎ/.test(m) ? 'many' : /二歩/.test(m) ? 'nifu' : /行き所/.test(m) ? 'dead' : /王手がかかって/.test(m) ? 'check' : /詰んで/.test(m) ? 'mate' : /指せる手がありません/.test(m) ? 'stuck' : '?';

test('局面をつくって指す: 局面の読み書きと、リンクの往復(でたらめな局面1000個)', () => {
  let linked = 0;
  for (let k = 0; k < 1000; k++) {
    const x = anyPos(k % 2), c = Fr.toCode(x);
    assert.match(c, /^[A-Za-z0-9_~]+\.[A-Za-z0-9-]+\.[bw]$/); assert.deepEqual(Fr.fromCode(c), x, c); assert.deepEqual(Fr.flip(Fr.flip(x)), x);
    const name = ['', '王手の練習', 'a&t=<b>#%', '𠮷'.repeat(12)][k % 4], r = Fr.readHash(Fr.toHash(c, name));
    if (Fr.fault(x)) assert.match(r.error, /指せません/); else { assert.deepEqual(r, { code: c, name }); linked++; assert.equal(Fr.fault(Fr.flip(x)), '', c); }
    // アプリが「#」の後ろの ~ などを書きかえても開ける
    if (!Fr.fault(x)) assert.equal(Fr.readHash('#p=' + c.replaceAll('~', '%7E')).code, c);
  }
  assert.ok(linked > 200, linked);
});
test('局面をつくって指す: 指せない局面の言葉が、別の素朴な調べ方と合う', () => {
  const seen = {}, check = x => { const a = kindOf(Fr.fault(x)), b = NAIVE.fault(x); assert.equal(a, b, Fr.toCode(x) + ' ' + Fr.fault(x)); seen[b] = (seen[b] || 0) + 1; };
  for (let k = 0; k < 1500; k++) check(anyPos(k % 3));
  // でたらめでは出にくい形は、決めて作る
  const at = (list, side = 1) => { const x = Fr.blank(); for (const [q, p] of list) x.board[q] = p; x.side = side; return x; };
  check(at([[4, -8]])); check(at([[4, -8], [76, 8], [75, 8]])); check(at([[72, 8], [4, -8], [55, -5], [65, -1]])); check(at([[72, 8], [4, -8], [56, -6], [55, -7], [65, -4]])); check(at([[80, 8], [4, -8], [61, -7], [69, -5]]));
  const many = at([[76, 8], [4, -8], [40, 7]]); many.hand[1][7] = 2; check(many);
  check(at([[72, 8], [4, -8], [55, -7], [64, -1]]));
  for (const k of ['', 'king', 'many', 'nifu', 'dead', 'check', 'mate', 'stuck']) assert.ok(seen[k], k + JSON.stringify(seen));
});
test('局面をつくって指す: こわれた保存とリンク・その局面から最後まで進み、思考が反則をしない', () => {
  const start = Fr.toCode(Fr.hirate());
  for (const t of [null, '', '{', '5', '[]', 'null', '{"list":5,"game":{"code":"x"},"draft":3}']) assert.deepEqual(Fr.readFree(t), { draft: '', mode: 'cpu', level: 2, list: [], game: null });
  const kept = Fr.readFree(JSON.stringify({ draft: 'x', mode: 'two', level: '__proto__', list: [null, { code: 'x', t: 1 }, ...Array.from({ length: 30 }, (_, i) => { const x = Fr.kings(); x.hand[0][1] = (i % 15) + 1; x.side = i < 15 ? 1 : -1; return { code: Fr.toCode(x), name: 'あ'.repeat(30), t: i + 1 }; })], game: { code: start, moves: [1, 2], level: 9, resigned: 5 } }));
  assert.equal(kept.mode, 'two'); assert.equal(kept.level, 2); assert.equal(kept.list.length, Fr.KEEP); assert.equal(kept.list[0].name.length, Fr.NAME); assert.deepEqual(kept.game, { code: start, mode: 'cpu', level: 2, moves: [], resigned: 0 });
  for (const h of ['', '#']) assert.equal(Fr.readHash(h), null);
  for (const h of ['#x', '#p=', '#p=%', '#p=' + start + '&u=1', '#p=<script>', '#p=' + start + '&t=%E3', '#p=9_9.-.b']) assert.match(Fr.readHash(h).error, /こわれて/, h);
  assert.match(Fr.readHash('#p=' + 'a'.repeat(800)).error, /長すぎ/); assert.match(Fr.readHash('#p=' + start + '&t=%0A').error, /題名/); assert.match(Fr.readHash('#p=' + start + '&t=' + 'a'.repeat(13)).error, /題名/);
  // つくった局面から、両方をコンピュータが指す
  let games = 0, plies = 0; const t0 = Date.now();
  while (games < 24 && Date.now() - t0 < 9000) {
    const x = anyPos(games % 2); if (Fr.fault(x)) continue;
    games++; const g = Fr.game(x), moves = [];
    while (!Fr.result(g, moves.length) && moves.length < 60) {
      const ok = [...NAIVE.moves([...g.board], g.hand, g.side)].map(([f, t, up]) => f | t << 7 | up << 14), m = think(g, { ms: 5, maxDepth: 2, plus: moves.length % 2 > 0 }).move;
      assert.ok(ok.includes(m), Fr.toCode(x) + ' ' + moves.join()); assert.deepEqual(g.legal().sort(), ok.sort(), Fr.toCode(x) + ' ' + moves.join()); g.play(m); moves.push(m); plies++;
    }
    const again = Fr.replay(Fr.toCode(x), moves); assert.equal(snap(again), snap(g));
  }
  assert.ok(games >= 8 && plies > 50, games + '局' + plies + '手');
  const g = Fr.game(Fr.hirate()); assert.equal(Fr.result(g, Fr.MAXN - 1), null); assert.equal(Fr.result(g, Fr.MAXN).winner, 0); assert.deepEqual(Fr.result(g, 3, 1), { winner: -1, reason: '投了' });
});
test('局面をつくって指す: バッジ・入口・見た目がほかにもれない', () => {
  const got = free => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ free })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id);
  assert.deepEqual(got(['lose', 1]), []); assert.deepEqual(got(['win']), ['free1']);
  for (const x of readFileSync(dir + 'shogi.css', 'utf8').split('/* 局面をつくって指す */')[1].split('/*')[0].match(/[^{}]+(?=\{)/g)) for (const y of x.split(',')) assert.ok(y.includes('.free'), 'ほかのページに効く ' + y);
  assert.ok(readFileSync(dir + 'finish.html', 'utf8').includes('href="free.html"')); assert.ok(readFileSync(dir + 'kifu.html', 'utf8').includes('<script src="free.js"></script>'));
  assert.ok(readFileSync(dir + 'index.html', 'utf8').includes('局面をつくって指す'));
});

/* ---- バッチ61: 詰めろの見分け ---- */
const Tm = require('../../games/shogi/tsumero.js');
// tsumero.js と engine の詰みさがしを使わない素朴な詰み探し: 攻める側の全部の王手と、受ける側の全部の手を試す(指せる手の決まりだけ engine を使う)
const tmChecks = g => g.pseudo().filter(m => { g.make(m); const y = g.inCheck() && !g.inCheck(-g.side); g.unmake(); return y; });
function tmMate(g, n) {
  return tmChecks(g).some(m => {
    g.make(m);
    let any = false, all = true;
    for (const r of g.pseudo()) {
      if (!g.isLegal(r)) continue;
      any = true;
      if (n <= 1) { all = false; break; }
      g.make(r); const y = tmMate(g, n - 2); g.unmake();
      if (!y) { all = false; break; }
    }
    g.unmake();
    return any ? all : (m & 127) !== 82; // 歩を打って詰ますのは反則
  });
}
const tmEach = fn => { for (let l = 0; l < 3; l++) for (let i = 0; i < Tm.DATA[l].length; i++) fn(l, i, Tm.build(l, i, (i + l) % 2), `${l} ${i} ${Tm.DATA[l][i]}`); };
test('詰めろ: 全問の答えが、素朴な詰み探しと合う(詰めろは手数ちょうど・詰めろでないは7手以内に詰みなし)', () => {
  tmEach((l, i, q, say) => {
    const g = Tm.game(q);
    if (!q.ans) { assert.ok(!tmMate(g, 7), say); return; }
    assert.ok(tmMate(g, q.n), say); if (q.n > 1) assert.ok(!tmMate(g, q.n - 2), say);
  });
});
test('詰めろ: 局面の約束(二歩・行き所・枚数・王手なし)と、はい・いいえ・自分の玉のかたより', () => {
  const MANY = [0, 18, 4, 4, 4, 4, 2, 2];
  tmEach((l, i, q, say) => {
    const b = [...q.b], text = Tm.DATA[l][i]; assert.equal(Tm.write(Tm.parse(text)), text);
    assert.equal(b.filter(v => v === 8).length, 1, say); assert.equal(b.filter(v => v === -8).length, 1, say);
    const n = q.hand[0].map((v, t) => v + q.hand[1][t]);
    b.forEach((v, j) => { const t = Math.abs(v); if (!v || t === 8) return; n[t & 7]++; const r = v > 0 ? j / 9 | 0 : 8 - (j / 9 | 0); assert.ok(!((t < 3 && r === 0) || (t === 3 && r < 2)), say); if (t === 1) assert.equal(b.filter((x, k) => x === v && k % 9 === j % 9).length, 1, say); });
    n.forEach((v, t) => assert.ok(v <= MANY[t], say));
    const g = Tm.game(q); assert.ok(!g.inCheck(1) && !g.inCheck(-1), say); assert.equal(g.side, q.own ? -1 : 1);
    assert.ok([[0, 1], [0, 1, 3], [0, 3, 5]][l].includes(q.n), say); if (q.own) assert.equal(l, 2);
    if (l === 2) assert.ok(q.hand[q.own ? 1 : 0].reduce((a, v) => a + v, 0) >= 3, say);
  });
  for (let l = 0; l < 3; l++) {
    const list = Tm.DATA[l].map(Tm.parse); assert.ok(list.length >= 40); assert.equal(list.filter(p => p.n).length * 2, list.length);
    assert.equal(new Set(Tm.DATA[l].map(t => t.split(' ')[1])).size, list.length);
    // 1枚ちがい(数マスちがい)で答えが反対の組もある
    assert.ok(list.some(a => a.n && list.some(b => !b.n && a.b.filter((v, j) => v !== b.b[j]).length === 1)), `組 ${l}`);
    if (l === 2) for (const y of [true, false]) assert.equal(list.filter(p => p.own && !!p.n === y).length, 7);
    for (let k = 0; k < 40; k++) {
      const o = Tm.order(l), picked = o.map(x => Tm.parse(Tm.DATA[l][x[0]])), yes = picked.filter(p => p.n).length;
      assert.equal(o.length, Tm.TEN); assert.equal(new Set(o.map(x => x[0])).size, Tm.TEN); assert.ok(yes >= 4 && yes <= 6, String(yes)); assert.equal(picked.filter(p => p.own).length, l === 2 ? Tm.OWN : 0);
    }
  }
  assert.ok(Buffer.byteLength(Tm.DATA.join()) < 30000);
});
test('詰めろ: 詰みの手順と、惜しい王手の説明が本当', () => {
  const seen = new Set();
  tmEach((l, i, q, say) => {
    const g = Tm.game(q), s = Tm.solve(q); assert.equal(s.moves.length, s.names.length);
    const text = s.text.join(''); assert.ok(text.includes('詰めろ') && text.includes(q.own ? 'あなたの玉' : ''), say);
    if (q.ans) {
      assert.equal(s.moves.length, q.n, say); assert.equal(/詰めろではありません/.test(text), false);
      s.moves.forEach((m, j) => {
        assert.ok(g.legal().includes(m), say); g.make(m);
        if (j % 2 === 0) assert.ok(g.inCheck(), say + ' 王手');
        else if (q.n - j - 1 > 1) assert.ok(!tmMate(g, q.n - j - 3), say + ' いちばん長くねばる');
      });
      assert.ok(g.inCheck() && !g.hasLegal(), say + ' 詰み');
      return;
    }
    assert.match(text, /詰めろではありません/);
    const { check, reply, kind } = s.near; seen.add(kind); assert.ok(tmChecks(g).includes(check), say);
    if (kind === 'foul') { assert.equal(check & 127, 82); assert.match(text, /打ち歩詰め/); g.make(check); assert.ok(g.inCheck() && !g.hasLegal(), say); return; }
    assert.ok(g.legal().includes(check), say); g.make(check);
    const king = g.king[g.side > 0 ? 0 : 1], att = checkers(g), f = reply & 127, t = reply >> 7 & 127; assert.ok(g.legal().includes(reply), say);
    assert.equal(kind, f === king ? att.includes(t) ? 'kingTake' : 'escape' : att.includes(t) ? 'take' : 'block', say);
    assert.match(text, { escape: /と逃げられます/, kingTake: /と玉で取れます/, take: /と取れます/, block: /間に駒を入れられます/ }[kind]);
    g.make(reply); assert.ok(!tmMate(g, 5), say + ' 受けたあと詰まない'); assert.equal(Tm.prove(g, { n: 20000 }), false, say);
  });
  for (const k of ['foul', 'escape', 'kingTake', 'take']) assert.ok(seen.has(k), k);
});
// 間に駒を入れる受け(王手の駒を取らず、玉も動かない)
const tmBlock = (g, r) => (r & 127) !== g.king[g.side > 0 ? 0 : 1] && !checkers(g).includes(r >> 7 & 127);
// 間に駒を入れる受けが、ないことにした時の詰み
const tmBare = (g, n) => tmChecks(g).some(m => {
  g.make(m);
  const all = g.legal(), l = all.filter(r => !tmBlock(g, r));
  const y = !all.length ? (m & 127) !== 82 : !l.length || n > 1 && l.every(r => { g.make(r); const z = tmBare(g, n - 2); g.unmake(); return z; });
  g.unmake();
  return y;
});
test('詰めろ: 手順が、取られるだけの合駒(無駄合い)で延びていない', () => {
  tmEach((l, i, q, say) => {
    for (const flip of [false, true]) {
      if (q.n < 3) return;
      const p = Tm.build(l, i, flip), g = Tm.game(p);
      assert.ok(!tmBare(g, q.n - 2), say + ' 合駒を考えないと短く詰む');
      Tm.solve(p).moves.forEach((m, j) => { if (j % 2) assert.ok(!tmBlock(g, m), say + ' 手順に合駒'); g.make(m); });
    }
  });
});
test('詰めろ: 盤を読まない決まり(持ち駒・玉の近くの駒・成り駒・王手の数)では、あまり当たらない', () => {
  const POINT = [0, 1, 3, 4, 5, 6, 8, 10], LIMIT = [.65, .65, .65, .65, .75]; // 持ち駒の枚数・持ち駒の点・2マス以内の攻め駒・近くの成り駒・王手の数
  for (let l = 0; l < 3; l++) {
    const list = Tm.DATA[l].map((_, i) => {
      const q = Tm.build(l, i), a = q.own ? -1 : 1, hand = q.hand[q.own ? 1 : 0], k = q.b.indexOf(-8 * a);
      const near = [...q.b].filter((v, j) => v * a > 0 && v * a !== 8 && Math.abs((j / 9 | 0) - (k / 9 | 0)) <= 2 && Math.abs(j % 9 - k % 9) <= 2);
      return { yes: q.ans, f: [hand.reduce((n, v) => n + v, 0), hand.reduce((n, v, t) => n + v * POINT[t], 0), near.length, near.filter(v => v * a > 8).length, tmChecks(Tm.game(q)).length] };
    });
    LIMIT.forEach((lim, j) => { for (const t of new Set(list.map(x => x.f[j]))) { const hit = list.filter(x => (x.f[j] >= t) === x.yes).length; assert.ok(Math.max(hit, list.length - hit) <= lim * list.length, `むずかしさ${l} 決まり${j} 境目${t} ${hit}/${list.length}`); } });
  }
});
test('詰めろ: こわれた保存・バッジ・入口・見た目がほかにもれない', () => {
  for (const t of [null, '', '{', '5', '[]', 'null', '{"best":5}', '{"best":[-1,99,"a"]}']) assert.deepEqual(Tm.readTsumero(t), { best: [0, 0, 0] }); assert.deepEqual(Tm.readTsumero('{"best":[3,10]}'), { best: [3, 10, 0] });
  const got = tsumero => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ tsumero })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id);
  assert.deepEqual(got(['3', 2]), []); assert.deepEqual(got(['0']), ['tsumero1']); assert.deepEqual(got(['2']), ['tsumero1', 'tsumero3']);
  for (const x of readFileSync(dir + 'shogi.css', 'utf8').split('/* 詰めろ */')[1].split('/*')[0].match(/[^{}]+(?=\{)/g)) for (const y of x.split(',')) assert.ok(y.includes('.tsumero'), 'ほかのページに効く ' + y);
  for (const f of ['tsume.html', 'uke.html']) assert.ok(readFileSync(dir + f, 'utf8').includes('href="tsumero.html"'));
  assert.ok(readFileSync(dir + 'index.html', 'utf8').includes('詰めろの見分け'));
});

/* ---- バッチ63: 反則の見分け ---- */
const Hn = require('../../games/shogi/hansoku.js');
const hnEach = fn => { for (let l = 0; l < 3; l++) for (const [k, list] of Object.entries(Hn.DATA[l])) list.forEach((text, i) => { for (const flip of [false, true]) fn(Hn.build(l, k, i, flip), `${l} ${k} ${i} ${flip} ${text}`); }); };
const hnSide = g => { const m = g.side; return x => { g.make(x); const y = g.inCheck(m); g.unmake(); return y; }; };
test('反則: 全問の「指せる・指せない」が engine の指せる手と合い、反則の理由は1つだけ', () => {
  hnEach((q, say) => {
    const g = Hn.game(q);
    assert.equal(g.legal().includes(q.m), q.ans, say);
    assert.deepEqual(Hn.faults(g, q.m), q.ans ? [] : [q.kind], say);
    const f = q.m & 127, t = q.m >> 7 & 127, type = f > 80 ? f - 81 : g.board[f];
    assert.ok(type >= 1 && type <= 15, say);
    // 駒の動かし方そのものは正しい(反則の理由だけを聞く)
    if (f > 80) assert.ok(g.hand[0][type] > 0 && !g.board[t], say);
    else assert.ok(g.pseudo(false, true).some(x => (x & 16383) === (q.m & 16383)) || q.kind === 'deadmove', say);
  });
});
test('反則: 局面は本物にありうる形(二歩・行き所・枚数・相手は王手されていない)', () => {
  const MANY = [0, 18, 4, 4, 4, 4, 2, 2];
  hnEach((q, say) => {
    const b = [...q.b]; assert.equal(b.filter(v => v === 8).length, 1, say); assert.equal(b.filter(v => v === -8).length, 1, say);
    const n = q.hand[0].map((v, t) => v + q.hand[1][t]);
    b.forEach((v, j) => { const t = Math.abs(v); if (!v || t === 8) return; n[t & 7]++; const r = v > 0 ? j / 9 | 0 : 8 - (j / 9 | 0); assert.ok(!((t < 3 && r === 0) || (t === 3 && r < 2)), say); if (t === 1) assert.equal(b.filter((x, k) => x === v && k % 9 === j % 9).length, 1, say); });
    n.forEach((v, t) => assert.ok(v <= MANY[t], say));
    const g = Hn.game(q); assert.ok(!g.inCheck(-1), say); assert.equal(g.inCheck(1), q.kind === 'ignore' || q.kind === 'fix', say);
  });
});
test('反則: 指せる手の種類ごとの説明が本当(突き歩詰め・打ち歩の王手・打って詰み・と金の筋など)', () => {
  hnEach((q, say) => {
    const g = Hn.game(q), f = q.m & 127, t = q.m >> 7 & 127, drop = f > 80, type = drop ? f - 81 : g.board[f], col = v => q.b.some((x, i) => x === v && i % 9 === t % 9), target = g.board[t];
    const s = Hn.solve(q); assert.ok(s.text.startsWith(q.ans ? '指せます。' : '指せません。'), say);
    for (const i of s.marks) assert.ok(g.board[i], say);
    if (['nifu', 'tokin', 'aite', 'uchifu'].includes(q.kind)) assert.ok(s.marks.length, say);
    g.make(q.m); const check = g.inCheck(), mate = check && !g.hasLegal(); g.unmake();
    if (q.kind === 'nifu') assert.ok(drop && type === 1 && col(1), say);
    if (q.kind === 'tokin') assert.ok(drop && type === 1 && col(9) && !col(1), say);
    if (q.kind === 'aite') assert.ok(drop && type === 1 && col(-1) && !col(1), say);
    if (q.kind === 'uchifu') assert.ok(drop && type === 1 && mate, say);
    if (q.kind === 'tsukifu') assert.ok(!drop && type === 1 && mate, say);
    if (q.kind === 'kinuchi') assert.ok(drop && type > 1 && mate, say);
    if (q.kind === 'fucheck') assert.ok(drop && type === 1 && check && !mate, say);
    if (q.kind === 'king') { assert.equal(type, 8, say); assert.equal(s.text.includes('玉で取って'), target < 0, say); }
    if (q.kind === 'funari') assert.ok(!drop && !(q.m >> 14) && Hn.say(q).name.endsWith('不成'), say);
    if (q.kind === 'ignore' || q.kind === 'fix') assert.equal(checkers(g).length, 1, say + ' 王手の駒は1枚');
    if (q.kind === 'back') assert.ok(!drop && (q.m >> 14) === 1 && (f / 9 | 0) < 3 && (t / 9 | 0) >= 3, say);
    if (q.kind === 'narieru') assert.ok(!drop && (q.m >> 14) === 1 && !g.legal().includes(q.m & 16383), say);
    if (q.kind === 'edge') assert.ok(drop && type <= 3 && (t / 9 | 0) === (type === 3 ? 2 : 1), say);
    if (q.kind === 'along') { g.board[f] = 0; assert.ok(g.inCheck(1), say); g.board[f] = type; }
    if (Hn.NG.includes(q.kind) && ['into', 'pin', 'ignore'].includes(q.kind)) { const a = Hn.after(q); assert.equal(a.side, 1); assert.ok(checkers(a).length, say); assert.ok(hnSide(Hn.game(q))(q.m), say); }
    const w = Hn.say(q); assert.ok(w.name.startsWith('▲') && w.how, say); assert.equal(w.name.includes('打'), drop, say); assert.equal(w.name.includes('不成'), q.kind === 'deadmove' || q.kind === 'funari', say);
  });
});
test('反則: 10問は、指せる手が4〜6問で、種類が偏らず、毎回かわる', () => {
  for (let l = 0; l < 3; l++) {
    assert.ok(Object.keys(Hn.DATA[l]).filter(k => !Hn.isOk(k)).length >= 3);
    const all = Object.values(Hn.DATA[l]).flat(); assert.equal(new Set(all.map(t => t.split(' ')[1])).size, all.length);
    const used = new Set(), seen = new Set();
    for (let n = 0; n < 200; n++) {
      const o = Hn.order(l), yes = o.filter(x => Hn.isOk(x[0])).length, count = {};
      assert.equal(o.length, Hn.TEN); assert.equal(new Set(o.map(x => x[0] + x[1])).size, Hn.TEN); assert.ok(yes >= 4 && yes <= 6);
      for (const [k, i] of o) { count[k] = (count[k] || 0) + 1; used.add(k + i); }
      for (const ok of [true, false]) { const c = Object.keys(Hn.DATA[l]).filter(k => Hn.isOk(k) === ok).map(k => count[k] || 0); assert.ok(Math.max(...c) - Math.min(...c) <= 1, JSON.stringify(count)); }
      seen.add(JSON.stringify(o));
    }
    assert.equal(used.size, all.length); assert.ok(seen.size > 190);
  }
  assert.ok(Buffer.byteLength(JSON.stringify(Hn.DATA)) < 30000);
});
test('反則: 玉の手・「成る」「不成」の言葉だけでは、答えが決まらない', () => {
  for (let l = 0; l < 3; l++) {
    const seen = { 玉を取る: new Set(), 玉を動かす: new Set(), 成る: new Set(), 不成: new Set() };
    for (const [k, list] of Object.entries(Hn.DATA[l])) list.forEach((_, i) => {
      const q = Hn.build(l, k, i), g = Hn.game(q), f = q.m & 127, t = q.m >> 7 & 127, w = Hn.say(q);
      if (f <= 80 && g.board[f] === 8) seen[g.board[t] < 0 ? '玉を取る' : '玉を動かす'].add(q.ans);
      if (w.how.includes('（成る）')) seen.成る.add(q.ans);
      if (w.name.endsWith('不成')) seen.不成.add(q.ans);
    });
    assert.equal(seen.玉を取る.size, 2, `${l} 玉を取る`); assert.equal(seen.玉を動かす.size, 2, `${l} 玉を動かす`);
    for (const word of ['成る', '不成']) assert.ok([0, 2].includes(seen[word].size), `${l} ${word}`);
  }
});
test('反則: こわれた保存・バッジ・入口・見た目がほかにもれない', () => {
  for (const t of [null, '', '{', '5', '[]', 'null', '{"best":5}', '{"best":[-1,99,"a"]}']) assert.deepEqual(Hn.readHansoku(t), { best: [0, 0, 0] }); assert.deepEqual(Hn.readHansoku('{"best":[3,10]}'), { best: [3, 10, 0] });
  const got = hansoku => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ hansoku })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id);
  assert.deepEqual(got(['3', 2]), []); assert.deepEqual(got(['0']), ['hansoku1']); assert.deepEqual(got(['2']), ['hansoku1', 'hansoku3']);
  for (const x of readFileSync(dir + 'shogi.css', 'utf8').split('/* 反則 */')[1].split('/*')[0].match(/[^{}]+(?=\{)/g)) for (const y of x.split(',')) assert.ok(y.includes('.hansoku'), 'ほかのページに効く ' + y);
  for (const f of ['learn.html', 'words.html']) assert.ok(readFileSync(dir + f, 'utf8').includes('href="hansoku.html"'));
  assert.ok(readFileSync(dir + 'index.html', 'utf8').includes('下に「反則の見分け」も'));
  assert.ok(readFileSync(dir + 'words.html', 'utf8').includes('href="learn.html">はじめて</a>'));
  for (const f of ['hansoku.html', 'hansoku.js']) assert.ok(!readFileSync(dir + f, 'utf8').includes('橙'), f);
});

/* ---- バッチ65: 安南将棋 ---- */
const An = require(dir + 'annan.js');
// 局面をつくる: pieces = [[マス, 駒], ...]
const annan = (pieces, side = 1, hands = [{}, {}]) => { const board = new Array(81).fill(0); for (const [sq, p] of pieces) board[sq] = p; return new An.Annan([], { board, side, hand: hands.map(h => Array.from({ length: 8 }, (_, t) => h[t] || 0)) }); };
const goes = (g, f) => g.legal().filter(m => (m & 127) === f && !(m >> 14)).map(m => m >> 7 & 127).sort((a, b) => a - b), list = (...a) => a.sort((x, y) => x - y);
const KK = [[at(5, 9), 8], [at(5, 1), -8]];
// 照合用の素朴な作り: 盤は [段][筋] の表で、動きは (前, よこ) の組。玉が取られるかは、相手の全部の行き先を並べて調べる
const plain = (() => {
  const around = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], gold = [[1, -1], [1, 0], [1, 1], [0, -1], [0, 1], [-1, 0]];
  const one = { 1: [[1, 0]], 3: [[2, -1], [2, 1]], 4: [[1, -1], [1, 0], [1, 1], [-1, -1], [-1, 1]], 5: gold, 8: around, 9: gold, 10: gold, 11: gold, 12: gold, 14: around.slice(0, 4), 15: around.slice(4) };
  const far = { 2: [[1, 0]], 6: around.slice(4), 7: around.slice(0, 4), 14: around.slice(4), 15: around.slice(0, 4) };
  const on = (r, c) => r >= 0 && r < 9 && c >= 0 && c < 9;
  const reach = (b, r, c) => { // (r, c) の駒が行けるマス
    const p = b[r][c], s = Math.sign(p), behind = on(r + s, c) ? b[r + s][c] : 0, t = Math.abs(behind * s > 0 ? behind : p), out = [];
    for (const [f, x] of one[t] || []) { const y = r - f * s, z = c + x; if (on(y, z) && b[y][z] * s <= 0) out.push([y, z]); }
    for (const [f, x] of far[t] || []) for (let y = r - f * s, z = c + x; on(y, z) && b[y][z] * s <= 0; y -= f * s, z += x) { out.push([y, z]); if (b[y][z]) break; }
    return out;
  };
  const checked = (b, s) => b.some((row, r) => row.some((p, c) => p * s < 0 && reach(b, r, c).some(([y, z]) => b[y][z] === 8 * s)));
  function moves(b, hand, s, drops = true) { // 反則でない手を、engine と同じ整数で
    const out = [], zone = r => s > 0 ? r < 3 : r > 5;
    const tryIt = (m, fr, to, piece) => {
      const n = b.map(row => [...row]); if (fr) n[fr[0]][fr[1]] = 0; n[to[0]][to[1]] = piece;
      if (checked(n, s)) return;
      if (drops && !fr && Math.abs(piece) === 1 && checked(n, -s) && !moves(n, hand.map((h, i) => i === (s > 0 ? 0 : 1) ? h.map((v, t) => t === 1 ? v - 1 : v) : [...h]), -s).length) return; // 打ち歩詰め
      out.push(m);
    };
    for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) {
      const p = b[r][c]; if (p * s <= 0) continue;
      for (const [y, z] of reach(b, r, c)) {
        const m = r * 9 + c | (y * 9 + z) << 7, t = Math.abs(p);
        tryIt(m, [r, c], [y, z], p); if (t <= 7 && t !== 5 && (zone(r) || zone(y))) tryIt(m | 1 << 14, [r, c], [y, z], p + 8 * s);
      }
    }
    for (let t = 1; t <= 7; t++) if (hand[s > 0 ? 0 : 1][t]) for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) if (!b[r][c] && !(t === 1 && b.some(row => row[c] === s))) tryIt(81 + t | (r * 9 + c) << 7, null, [r, c], t * s);
    return out;
  }
  return { checked, moves: g => moves(Array.from({ length: 9 }, (_, r) => [...g.board.slice(r * 9, r * 9 + 9)]), g.hand.map(h => [...h]), g.side), inCheck: g => checked(Array.from({ length: 9 }, (_, r) => [...g.board.slice(r * 9, r * 9 + 9)]), g.side) };
})();

test('安南: はじめの並びと、うしろの味方の駒の動きになること', () => {
  const g = new An.Annan();
  for (const [f, r, p] of [[8, 6, 1], [2, 6, 1], [8, 4, -1], [2, 4, -1], [7, 7, 1], [8, 8, 6], [2, 8, 7]]) assert.equal(g.board[at(f, r)], p, `${f}${r}`);
  for (const [f, r] of [[8, 7], [2, 7], [8, 3], [2, 3]]) assert.equal(g.board[at(f, r)], 0);
  assert.equal(g.board.filter(Boolean).length, 40);
  assert.equal(g.moveType(at(2, 6)), 1); assert.equal(g.moveType(at(8, 8)), 3); assert.equal(g.moveType(at(2, 8)), 3); // 角と飛は、うしろの桂の動き
  // 歩のうしろに飛: 飛の動き。そのまた後ろや、相手の駒は借りない
  let x = annan([...KK, [at(2, 5), 1], [at(2, 6), 7], [at(2, 7), 6]]);
  assert.equal(x.moveType(at(2, 5)), 7); assert.equal(x.moveType(at(2, 6)), 6); assert.ok(goes(x, at(2, 5)).includes(at(2, 1)) && goes(x, at(2, 5)).includes(at(9, 5)));
  x = annan([...KK, [at(2, 5), 1], [at(2, 6), -7]]); assert.equal(x.moveType(at(2, 5)), 1); assert.deepEqual(goes(x, at(2, 5)), [at(2, 4)]);
  // 後手は向きが反対: うしろは上の段
  x = annan([...KK, [at(3, 5), -1], [at(3, 4), -5]], -1); assert.deepEqual(goes(x, at(3, 5)), list(at(4, 6), at(3, 6), at(2, 6), at(4, 5), at(2, 5))); // 下がる先には金がいる
  // 玉も借りる。成った駒の動きも借りる
  x = annan([[at(5, 5), 8], [at(5, 6), 3], [at(1, 1), -8]]); assert.deepEqual(goes(x, at(5, 5)), list(at(6, 3), at(4, 3)));
  x = annan([...KK, [at(9, 5), 1], [at(9, 6), 15]]); assert.equal(x.moveType(at(9, 5)), 15);
  // 取ると、本当の駒が持ち駒になる
  x = annan([...KK, [at(2, 5), -1], [at(2, 4), -7], [at(2, 7), 7]]); x.play(mv(at(2, 7), at(2, 5))); assert.equal(x.hand[0][1], 1); assert.equal(x.hand[0][7], 0);
});

test('安南: 王手・詰み・反則(二歩は打つ時だけ・打ち歩詰め)・行き所・成り', () => {
  // 歩のうしろの飛で、遠くから王手。うしろの飛を取れば防げる
  let g = annan([...KK, [at(5, 5), 1], [at(5, 6), 7], [at(9, 6), -7]], -1);
  assert.ok(g.inCheck()); assert.ok(g.legal().includes(mv(at(9, 6), at(5, 6))));
  // 二歩は打てないが、歩が横に動いて2枚になるのはよい
  g = annan([...KK, [at(3, 5), 1], [at(3, 6), 5], [at(4, 7), 1]], 1, [{ 1: 1 }, {}]);
  assert.ok(g.legal().includes(mv(at(3, 5), at(4, 5)))); assert.ok(!g.legal().includes(drop(1, at(3, 3))) && g.legal().includes(drop(1, at(2, 3))));
  // 打ち歩詰め: 歩を打って詰ますのは反則。同じ形でも金なら打てる
  const mate = [[at(1, 1), -8], [at(2, 1), -2], [at(9, 9), 8], [at(1, 3), 5]];
  g = annan(mate, 1, [{ 1: 1, 5: 1 }, {}]);
  assert.ok(g.pseudo().includes(drop(1, at(1, 2))) && !g.legal().includes(drop(1, at(1, 2)))); assert.ok(g.legal().includes(drop(5, at(1, 2))));
  g.play(drop(5, at(1, 2))); assert.deepEqual(g.result(), { winner: 1, reason: '詰み' });
  // 王手でなくても、指せる手がなければ負け
  g = annan([[at(1, 1), -8], [at(2, 3), 7], [at(9, 9), 8], [at(3, 2), 7]], -1); assert.deepEqual([g.inCheck(), g.result()], [false, { winner: 1, reason: '指せる手がない' }]);
  // いちばん奥でも、成らなくてよく、打てる
  g = annan([...KK, [at(9, 2), 1], [at(8, 3), 3]], 1, [{ 1: 1, 2: 1, 3: 1 }, {}]);
  const l = g.legal(); assert.ok(l.includes(mv(at(9, 2), at(9, 1))) && l.includes(mv(at(9, 2), at(9, 1), true)));
  for (const t of [1, 2, 3]) assert.ok(l.includes(drop(t, at(1, 1))), String(t));
  // 金と玉は成れない。借りた動きでも、成れるかは本当の駒
  g = annan([...KK, [at(9, 4), 5], [at(9, 5), 7]]); assert.ok(g.legal().every(m => (m & 127) !== at(9, 4) || !(m >> 14)));
  g = annan([...KK, [at(9, 4), 1], [at(9, 5), 5]]); assert.ok(g.legal().includes(mv(at(9, 4), at(8, 3), true)));
});

test('安南: 千日手は引き分け・王手をかけ続けた側は負け・手数の上限', () => {
  const again = (g, l) => { for (let i = 0; i < 12 && !g.result(); i++) g.play(l[i % l.length]); return g.result(); };
  assert.deepEqual(again(new An.Annan(), [mv(at(5, 9), at(5, 8)), mv(at(5, 1), at(5, 2)), mv(at(5, 8), at(5, 9)), mv(at(5, 2), at(5, 1))]), { winner: 0, reason: '千日手' });
  const g = annan([[at(1, 1), -8], [at(2, 5), 7], [at(9, 9), 8]], -1);
  g.play(mv(at(1, 1), at(1, 2)));
  assert.deepEqual(again(g, [mv(at(2, 5), at(1, 5)), mv(at(1, 2), at(2, 1)), mv(at(1, 5), at(2, 5)), mv(at(2, 1), at(1, 2))]), { winner: -1, reason: '連続王手の千日手' });
  const h = new An.Annan(); h.log.length = An.MAXN; assert.deepEqual(h.result(), { winner: 0, reason: '手数が長いため' });
});

test('安南: 指せる手が、別の素朴な作り方と同じ(でたらめな対局の全部の局面)', () => {
  let n = 0, checks = 0, drops = 0;
  for (let game = 0; game < 40; game++) {
    const g = new An.Annan();
    for (let i = 0; i < 120; i++) {
      const got = g.legal().sort((a, b) => a - b);
      assert.deepEqual(got, plain.moves(g).sort((a, b) => a - b), `対局${game} ${i}手目 ${g.log}`); assert.equal(g.inCheck(), plain.inCheck(g));
      n++; if (g.inCheck()) checks++; if (got.some(m => (m & 127) > 80)) drops++;
      if (g.result()) break;
      const caps = got.filter(m => (m & 127) < 81 && g.board[m >> 7 & 127]);
      g.play(caps.length && rnd(2) ? caps[rnd(caps.length)] : got[rnd(got.length)]);
    }
  }
  assert.ok(n > 2000 && checks > 50 && drops > 500, `${n} ${checks} ${drops}`);
  // 手を戻すと、元の形と同じになる
  const g = new An.Annan(); for (let i = 0; i < 40 && !g.result(); i++) { const l = g.legal(); g.play(l[rnd(l.length)]); }
  const before = [snap(g), g.key()]; for (const m of g.legal()) { g.make(m); g.unmake(); assert.deepEqual([snap(g), g.key()], before); }
});

test('安南: 思考は反則をしない・1手の詰みを指す・強いほうが勝つ', () => {
  let r = 7; const rand = () => (r = r * 48271 % 2147483647) / 2147483647, fast = { ms: Infinity };
  const g = annan([[at(1, 1), -8], [at(2, 1), -2], [at(9, 9), 8], [at(1, 3), 5]], 1, [{ 5: 1 }, {}]);
  for (const level of [1, 2]) { const m = An.think(g, level, rand, { ...fast, d: 2 }).move; g.make(m); assert.ok(g.inCheck() && !g.hasLegal(), `強さ${level}`); g.unmake(); }
  assert.equal(An.think(annan([[at(1, 1), -8], [at(2, 3), 7], [at(9, 9), 8], [at(3, 2), 7]], -1), 1, rand).move, 0);
  let wins = 0;
  for (let i = 0; i < 6; i++) {
    const x = new An.Annan(), strong = i % 2 ? -1 : 1;
    while (!x.result()) { const m = An.think(x, x.side === strong ? 1 : 0, rand, { ...fast, d: x.side === strong ? 2 : 1 }).move; assert.ok(x.legal().includes(m)); x.play(m); }
    if (x.result().winner === strong) wins++;
  }
  assert.ok(wins >= 5, `${wins}/6`);
});

test('安南: こわれた保存でも開く・とちゅうから続く・バッジ・入口・説明', () => {
  for (const t of [null, '', '{', '5', '[]', '{"cfg":{"level":9},"moves":[1,2],"rec":5}']) { const s = An.readAnnan(t); assert.deepEqual([s.cfg, s.moves, s.rec], [{ mode: 'c', level: 0, me: 1 }, [], [[0, 0, 0], [0, 0, 0], [0, 0, 0]]]); }
  const g = new An.Annan(); for (let i = 0; i < 6; i++) g.play(g.legal()[0]);
  const s = An.readAnnan(JSON.stringify({ cfg: { mode: '2', level: 2, me: -1 }, moves: [...g.log, 12345], counted: true, rec: [[1, 2, 3]] }));
  assert.deepEqual([s.cfg, s.moves, s.counted, s.rec[0]], [{ mode: '2', level: 2, me: -1 }, g.log, false, [1, 2, 3]]);
  assert.deepEqual(Badge.readLog('{"annan":["2","9",1]}').annan, ['2']);
  const got = annan => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ annan })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id);
  assert.deepEqual(got([]), []); assert.deepEqual(got(['0']), ['annan1']); assert.deepEqual(got(['2']), ['annan1', 'annan3']);
  assert.ok(readFileSync(dir + 'oute.html', 'utf8').includes('href="annan.html"')); assert.ok(readFileSync(dir + 'index.html', 'utf8').includes('下に「安南将棋」も'));
  const h = readFileSync(dir + 'annan.html', 'utf8');
  for (const w of ['すぐうしろ', '2筋と8筋の歩を1つ前', '王手', '詰み', '指せる手がなくなったら負け', '二歩は打つ時だけ', '打ち歩詰め', '成らなくてかまいません', '王手をかけた側の負け', '「千日手」で引き分け', '連続王手の千日手', "ShogiUI.settingButton($('look')", "new Worker('annan.js')"]) assert.ok(h.includes(w), w);
  assert.ok(readFileSync(dir + 'shogi.css', 'utf8').includes('.annan .sq .as'));
});

/* ---- バッチ67: 詰みの形ずかん ---- */
const Kt = require('../../games/shogi/katachi.js');
const ktEach = fn => { for (const id of Kt.IDS) Kt.DATA[id].forEach((text, i) => { for (const flip of [false, true]) fn(Kt.build(id, i, flip), `${id} ${i} ${flip} ${text}`); }); };
// engine.js の指せる手を全部ためして、指すと詰みになる手
const ktMates = g => g.legal().filter(m => { g.make(m); const y = g.inCheck() && g.legal().length === 0; g.unmake(); return y; });
test('詰みの形: 全問で詰む手は正解の1つだけで、その手はその形だけに当てはまる', () => {
  assert.deepEqual(Object.keys(Kt.DATA), Kt.IDS);
  for (const id of Kt.IDS) assert.equal(Kt.DATA[id].length, 3, id);
  ktEach((q, say) => {
    const g = Kt.game(q);
    assert.deepEqual(ktMates(g), [q.m], say);
    assert.deepEqual(Kt.shapesOf(g, q.m), [q.id], say);
    assert.equal(Kt.after(q).result().reason, '詰み', say);
  });
});
test('詰みの形: 名前のとおりの場所と駒(shapesOf を使わず、盤を別に調べる)', () => {
  ktEach((q, say) => {
    const g = Kt.game(q), f = q.m & 127, t = q.m >> 7 & 127, k = g.king[1], dr = (t / 9 | 0) - (k / 9 | 0), dc = Math.abs(t % 9 - k % 9), a = Kt.after(q), chk = checkers(a);
    const GOLD = { atama: [1, 0], hara: [0, 1], shiri: [-1, 0], kata: [1, 1] }[q.id];
    if (GOLD) { assert.equal(f, 81 + 5, say); assert.deepEqual([dr, dc], GOLD, say); assert.deepEqual(chk, [t], say); }
    if (q.id === 'ikken') { assert.deepEqual(chk, [t], say); assert.equal(a.board[t], 15, say); assert.deepEqual([Math.abs(dr), dc].sort(), [0, 2], say); assert.equal(a.board[(t + k) / 2], 0, say); assert.equal(q.hand[1].some(Boolean), false, say); }
    if (q.id === 'ryou') assert.equal(chk.length, 2, say);
    if (q.id === 'tsuki') assert.ok(f < 81 && g.board[f] === 1 && t === f - 9 && !(q.m >> 14), say);
    if (q.id === 'setchin') assert.ok([0, 8].includes(k / 9 | 0) && [0, 8].includes(k % 9), say);
    if (q.id === 'miyako') assert.equal(k, at(5, 5), say);
  });
});
test('詰みの形: どう指したかを知らなくても、図がほかの形に見えない(最後に指した金の場所)', () => {
  ktEach((q, say) => {
    const a = Kt.after(q), t = q.m >> 7 & 127, k = a.king[1], dr = (t / 9 | 0) - (k / 9 | 0), dc = Math.abs(t % 9 - k % 9);
    if (a.board[t] === 5 && Math.abs(dr) <= 1 && dc <= 1) assert.equal(q.id, { '1,0': 'atama', '0,1': 'hara', '-1,0': 'shiri', '1,1': 'kata' }[[dr, dc]], say);
  });
});
test('詰みの形: 局面はありうる形で、いらない駒がない', () => {
  const MANY = [0, 18, 4, 4, 4, 4, 2, 2];
  ktEach((q, say) => {
    const b = [...q.b]; assert.equal(b.filter(v => v === -8).length, 1, say); assert.ok(!b.includes(8), say); assert.ok(!Kt.game(q).inCheck(-1), say);
    const n = q.hand[0].slice();
    b.forEach((v, j) => { const t = Math.abs(v); if (!v || t === 8) return; n[t & 7]++; const r = v > 0 ? j / 9 | 0 : 8 - (j / 9 | 0); assert.ok(!((t < 3 && r === 0) || (t === 3 && r < 2)), say); if (t === 1) assert.equal(b.filter((x, k) => x === v && k % 9 === j % 9).length, 1, say); });
    n.forEach((v, t) => assert.ok(v <= MANY[t], say));
    // どの駒を1枚取りのぞいても、同じ形の問題ではなくなる
    const same = p => { const g = Kt.game(p), m = ktMates(g); return m.length === 1 && Kt.shapesOf(g, m[0]).join() === q.id; };
    b.forEach((v, j) => { if (v && v !== -8) { const c = Int8Array.from(q.b); c[j] = 0; assert.ok(!same({ ...q, b: c }), say + ' ' + j); } });
  });
});
test('詰みの形: クイズは10問で全部の形が出て、答えは選ぶ中に1つだけ。保存・バッジ・入口', () => {
  for (let i = 0; i < 200; i++) {
    const o = Kt.order(); assert.equal(o.length, Kt.TEN); assert.equal(new Set(o.map(x => x.id)).size, Kt.IDS.length); assert.equal(new Set(o.map(x => x.id + x.i)).size, Kt.TEN);
    for (const x of o) { assert.equal(new Set(x.choices).size, Kt.CHOICES); assert.equal(x.choices.filter(c => c === x.id).length, 1); const q = Kt.build(x.id, x.i, x.flip); assert.deepEqual(x.choices.filter(c => Kt.shapesOf(Kt.game(q), q.m).includes(c)), [x.id]); }
  }
  for (const t of [null, '', '{', '5', '[]', 'null', '{"got":5,"best":99}', '{"got":["x"],"best":-1}']) assert.deepEqual(Kt.readKatachi(t), { got: [], best: 0 });
  assert.deepEqual(Kt.readKatachi('{"got":["miyako","atama","atama"],"best":7}'), { got: ['atama', 'miyako'], best: 7 });
  const got = katachi => Badge.badges({ record: [], tsume: Tsu.readTsume(null), log: Badge.readLog(JSON.stringify({ katachi })), day: '2027-01-08' }).filter(b => b.got).map(b => b.id);
  assert.deepEqual(got(Kt.IDS.slice(1).concat('x')), []); assert.deepEqual(got(Kt.IDS), ['katachi9']); assert.deepEqual(got(['q']), ['katachiq']);
  for (const x of readFileSync(dir + 'shogi.css', 'utf8').split('/* 詰みの形ずかん */')[1].split('/*')[0].match(/[^{}]+(?=\{)/g)) for (const y of x.split(',')) assert.ok(y.includes('.katachi'), 'ほかのページに効く ' + y);
  assert.ok(readFileSync(dir + 'tsume.html', 'utf8').includes('href="katachi.html"'));
  assert.ok(readFileSync(dir + 'index.html', 'utf8').includes('詰みの形ずかん'));
});
