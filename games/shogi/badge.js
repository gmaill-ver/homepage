// 将棋の「続けた日数」とバッジ。対局・詰将棋・定跡をまとめて数える(この端末の中だけに保存)。index・tsume・joseki とテスト(node)で使う。
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined';
const { PROBLEMS, today, FEST } = isNode ? require('./tsume.js') : root.Tsume, { LESSONS: ALL } = isNode ? require('./joseki.js') : root.Joseki;
const BOOK = ALL.filter(l => l.kind === '囲い' || l.kind === '戦法').map(l => l.id), GUARD = ALL.filter(l => l.kind === '受け方').map(l => l.id), HANDI = ALL.filter(l => l.h).map(l => l.id), FINISH = ALL.filter(l => l.kind === '手筋').map(l => l.id), MID = ALL.filter(l => l.kind === '中盤').map(l => l.id), BREAK = ALL.filter(l => l.kind === '囲いくずし').map(l => l.id); // 囲いと戦法 / 受け方 / 駒落ち / 終盤の手筋 / 中盤の手筋
const { grade, DAN } = isNode ? require('./ui.js') : root.ShogiUI;
const NEXT = 72, NKIND = 12; // 「次の一手」の問題の数と、受け(番号が u)・詰み(番号が t)・寄せ(番号が y)のそれぞれの数(next.js と合っているかはテストで確かめる)
const JUDGE = 28; // 「形勢判断の練習」の問題の数
const STAGES = 6; // 「はじめての練習」の段階の数(learn.js と合っているかはテストで確かめる)
const KEY = 'shogi-log', GOOD = /^\d{4}-\d\d-\d\d$/;
const shift = (day, n) => { const [y, m, d] = day.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };

// 保存: { days: 遊んだ日, clean: 1回で解けた問題, tried: まちがえた・答えを見た問題, joseki: 最後まで見た手順, drill: 自分で指せた手順, castle: 対局で組んだ囲い, learn: 終えた練習の段階, fix: 復習ノートで正解した問題, rush: 3分チャレンジで10問解いた種類, fest: お正月の問題(年:番号), grad: 卒業した復習の問題, next: 解けた「次の一手」, made: つくってのこした詰将棋, guest: 送られてきて解いた詰将棋, mini: ミニ将棋で勝った強さ, hasami: はさみ将棋で勝った強さ, tobi: とび将棋で勝った強さ, eye: 「盤を見る練習」で目標の数までできた種類, finish: 「勝ち切る練習」で勝った局面, mawari: まわり将棋で1番になった(0=弱い相手 1=ふつうの相手 k=ふつう3人に), judge: 「形勢判断の練習」で正解した問題, oute: 三回王手で勝った強さ, memory: 「盤をおぼえる」で当てた数(10か20), yomu: 「頭の中で動かす」で正解した数(10か20), words: 「将棋のことば」のクイズで全問正解(10), meguri: 解いた「駒めぐり」の問題, narabe: 「駒をならべる」でまちがい0だった練習(free=自分で order=作法の順番), trade: 「駒の取り合い」で10問全部正解したむずかしさ(0〜2), uke: 「王手の受け方」で10問全部正解したむずかしさ(0〜2), fork: 「両取りをさがす」で10問全部を1回目で正解したむずかしさ(0〜2), free: 「局面をつくって指す」でコンピュータに勝った(win), tsumero: 「詰めろの見分け」で10問全部正解したむずかしさ(0〜2), hansoku: 「反則の見分け」で10問全部正解したむずかしさ(0〜2), annan: 安南将棋で勝った強さ, katachi: 「詰みの形ずかん」で覚えた形と、クイズの全問正解(q), nday: 「次の一手」の今日の1問を解いた日, full: 「今日の練習」を3つとも終えた日, seen: 知らせたバッジ }
function readLog(text) {
  let s = null;
  try { s = JSON.parse(text); } catch (e) {}
  const list = k => [...new Set(s && Array.isArray(s[k]) ? s[k].filter(x => typeof x === 'string') : [])];
  return { days: list('days').filter(d => GOOD.test(d)).slice(-800), clean: list('clean'), tried: list('tried'), joseki: list('joseki'), drill: list('drill'), castle: list('castle'), learn: list('learn'), fix: list('fix').slice(-300), rush: list('rush'), fest: list('fest'), grad: list('grad'), next: list('next'), made: list('made').slice(-60), guest: list('guest').slice(-60), mini: list('mini').filter(x => /^[0-4]$/.test(x)), hasami: list('hasami').filter(x => /^[0-4]$/.test(x)), tobi: list('tobi').filter(x => /^[0-4]$/.test(x)), eye: list('eye').filter(x => ['fugo', 'oute', 'tada', 'tsumi'].includes(x)), finish: list('finish').filter(x => /^[emh][1-4]$/.test(x)), mawari: list('mawari').filter(x => /^[01k]$/.test(x)), judge: list('judge').filter(x => /^[emh]\d\d$/.test(x)), oute: list('oute').filter(x => /^[0-4]$/.test(x)), memory: list('memory').filter(x => x === '10' || x === '20'), yomu: list('yomu').filter(x => x === '10' || x === '20'), words: list('words').filter(x => x === '10'), meguri: list('meguri').filter(x => /^[kgrbdh][1-6]$/.test(x)), narabe: list('narabe').filter(x => x === 'free' || x === 'order'), trade: list('trade').filter(x => /^[0-2]$/.test(x)), uke: list('uke').filter(x => /^[0-2]$/.test(x)), fork: list('fork').filter(x => /^[0-2]$/.test(x)), free: list('free').filter(x => x === 'win'), tsumero: list('tsumero').filter(x => /^[0-2]$/.test(x)), hansoku: list('hansoku').filter(x => /^[0-2]$/.test(x)), katachi: list('katachi').filter(x => /^(atama|hara|shiri|kata|ikken|ryou|tsuki|setchin|miyako|q)$/.test(x)), annan: list('annan').filter(x => /^[0-2]$/.test(x)), nday: list('nday').filter(d => GOOD.test(d)).slice(-400), full: list('full').filter(d => GOOD.test(d)).slice(-400), seen: s && Array.isArray(s.seen) ? list('seen') : null };
}
// 遊んだ日: 記録を始める前の対局と「今日の1問」の日も足す
const played = (log, record, tsume) => new Set([...log.days, ...tsume.days, ...record.filter(x => x.t > 0).map(x => today(new Date(x.t)))]);
// 今つづいている日数(今日まだなら昨日まで)と、いちばん長かった日数
function runs(days, day) {
  let now = 0, best = 0, d = days.has(day) ? day : shift(day, -1);
  while (days.has(d)) { now++; d = shift(d, -1); }
  for (const x of days) { if (days.has(shift(x, -1))) continue; let n = 1; while (days.has(shift(x, n))) n++; best = Math.max(best, n); }
  return { now, best };
}
// バッジの一覧。have/need は進みぐあい
function badges({ record, tsume, log, day }) {
  const wins = record.filter(x => x.r > 0), flat = lv => wins.filter(x => x.h === 0 && x.lv >= lv).length, { best } = runs(played(log, record, tsume), day);
  // お正月の問題は、いちばん多く解いた年の数
  const years = {}; for (const x of log.fest) { const y = x.split(':')[0]; years[y] = (years[y] || 0) + 1; }
  let row = 0, top = 0; for (const x of record) { row = x.r > 0 ? row + 1 : 0; top = Math.max(top, row); }
  const solved = n => PROBLEMS.filter(p => (!n || p[0] === n) && tsume.solved.includes(p[1])).length, all = n => PROBLEMS.filter(p => p[0] === n).length;
  return [
    ['first', '初', 'はじめの一局', '対局を最後まで指す', record.length, 1], ['win', '勝', 'はじめての勝ち', 'コンピュータに勝つ', wins.length, 1],
    ['row3', '連', '3連勝', '続けて3回勝つ', top, 3], ['g30', '局', '30局', '対局を30回指す', record.length, 30],
    ['lv40', '四', '強さ40に勝つ', '平手で、強さ40以上に勝つ', flat(40), 1], ['lv60', '六', '強さ60に勝つ', '平手で、強さ60以上に勝つ', flat(60), 1], ['lv80', '八', '強さ80に勝つ', '平手で、強さ80以上に勝つ', flat(80), 1], ['lv100', '百', '強さ100に勝つ', '平手で、いちばん強い相手に勝つ', flat(100), 1],
    ['t10', '詰', '詰将棋10問', '詰将棋を10問解く', solved(), 10], ['clean', '一', '一発正解20問', 'まちがえず、ヒントも見ずに20問解く', log.clean.length, 20],
    ...[1, 3, 5, 7, 9, 11].map(n => ['all' + n, String(n), `${n}手詰め全部`, `${n}手詰めを全部解く`, solved(n), all(n)]),
    ['d3', '三', '3日つづけて', '3日つづけて将棋をする', best, 3], ['d7', '週', '7日つづけて', '7日つづけて将棋をする', best, 7], ['d30', '月', '30日つづけて', '30日つづけて将棋をする', best, 30],
    ['book', '型', '定跡を見た', '囲いと戦法を全部、最後まで見る', log.joseki.filter(x => BOOK.includes(x)).length, BOOK.length], ['drill', '手', '定跡を指せた', '囲いと戦法を3つ、自分で最後まで指す', log.drill.filter(x => BOOK.includes(x)).length, 3],
    ['finish', '終', '終盤の手筋', '終盤の手筋を全部、自分で指す', log.drill.filter(x => FINISH.includes(x)).length, FINISH.length],
    ['learn', '始', 'はじめての練習', '「はじめての練習」を全部終える', log.learn.length, STAGES], ['mid', '得', '中盤の手筋', '中盤の手筋を全部、自分で指す', log.drill.filter(x => MID.includes(x)).length, MID.length],
    ['fix1', '直', 'はじめての復習', '復習ノートの問題に1つ正解する', log.fix.length, 1], ['fix10', '復', '復習10問', '復習ノートのちがう問題に10問正解する', log.fix.length, 10],
    ['castle1', '囲', 'はじめての囲い', '対局で囲いを1つ組む', log.castle.length, 1], ['castle5', '城', '囲い5種類', '対局で、ちがう囲いを5種類組む', log.castle.length, 5],
    ['style3', '振', '3つの戦い方', '3種類の戦い方（居飛車・四間飛車など）で勝つ', new Set(wins.map(x => x.st).filter(Boolean)).size, 3],
    ['rush', '速', '3分で10問', '3分チャレンジで、10問解く', log.rush.length, 1], ['graduate', '卒', '復習の卒業', '復習ノートの問題を、間をあけて5回つづけて正解する', log.grad.length, 1],
    ['break', '崩', '囲いくずし', '囲いくずしを全部、自分で指す', log.drill.filter(x => BREAK.includes(x)).length, BREAK.length], ['fest', '賀', 'お正月の詰将棋', `お正月の詰将棋を${FEST.length}問全部解く`, Math.max(0, ...Object.values(years)), FEST.length],
    ['next10', '次', '次の一手10問', '「次の一手」を10問解く', log.next.length, 10], ['nextall', '眼', '次の一手 全部', '「次の一手」を全部解く', log.next.length, NEXT], ['dan', '段', '初段', '級と段で、初段になる（平手で強さ50以上に2回勝つ）', grade(record).at, DAN],
    ['uke', '受', '受けの名人', '「次の一手」の受けを全部解く', log.next.filter(x => x[0] === 'u').length, NKIND], ['kimeru', '決', '実戦の詰み', '「次の一手」の詰みを全部解く', log.next.filter(x => x[0] === 't').length, NKIND],
    ['handi', '駒', '駒落ちの指し方', '駒落ちの指し方を全部、自分で指す', log.drill.filter(x => HANDI.includes(x)).length, HANDI.length], ['full5', '習', '今日の練習5日', '「今日の練習」を3つとも終えた日が5日になる', log.full.length, 5],
    ['yose', '寄', '寄せの名人', '「次の一手」の寄せを全部解く', log.next.filter(x => x[0] === 'y').length, NKIND], ['guard', '防', '攻めの受け方', '相手の攻めの受け方を全部、自分で指す', log.drill.filter(x => GUARD.includes(x)).length, GUARD.length],
    ['castle10', '築', '囲い10種類', '対局で、ちがう囲いを10種類組む', log.castle.length, 10], ['full20', '続', '今日の練習20日', '「今日の練習」を3つとも終えた日が20日になる', log.full.length, 20],
    ['make1', '作', 'はじめての作問', '自分でつくった詰将棋を1つのこす', log.made.length, 1], ['make5', '匠', '作問5つ', 'ちがう詰将棋を5つ、つくってのこす', log.made.length, 5], ['guest1', '便', '送られた詰将棋', '家族から送られた詰将棋を1つ解く', log.guest.length, 1],
    ['mini1', '小', 'ミニ将棋の勝ち', 'ミニ将棋でコンピュータに勝つ', log.mini.length, 1], ['mini5', '覇', 'ミニ将棋の名人', 'ミニ将棋で「とてもつよい」に勝つ', log.mini.includes('4') ? 1 : 0, 1],
    ['fugo', '符', '符号の達人', '「盤を見る練習」の符号で、20問できる', log.eye.includes('fugo') ? 1 : 0, 1], ['eye', '目', '盤を見る目', '「盤を見る練習」の王手で6問、ただの駒で8問できる', log.eye.filter(x => x === 'oute' || x === 'tada').length, 2],
    ['fin1', '仕', '勝ち切り', '「勝ち切る練習」で1つ勝つ', log.finish.length, 1], ['finall', '切', '勝ち切りの名人', '「勝ち切る練習」の12の局面に全部勝つ', log.finish.length, 12],
    ['hasami1', '挟', 'はさみ将棋の勝ち', 'はさみ将棋でコンピュータに勝つ', log.hasami.length, 1], ['hasami4', '鋏', 'はさみ将棋の名人', 'はさみ将棋で「つよい」か「とてもつよい」に勝つ', log.hasami.some(x => x >= '3') ? 1 : 0, 1],
    // まわり将棋
    ['mawari1', '周', 'まわり将棋の1番', 'まわり将棋で、人はあなた1人で、コンピュータより先に勝つ', log.mawari.some(x => x !== 'k') ? 1 : 0, 1], ['mawari4', '冠', 'まわり将棋の王', 'まわり将棋の4人戦で、コンピュータ（ふつう）3人に勝つ', log.mawari.includes('k') ? 1 : 0, 1],
    // 形勢判断の練習(全問の数は judge.js と合っているかテストで確かめる)
    ['judge10', '勢', '形勢判断10問', '「形勢判断の練習」で10問正解する', log.judge.length, 10], ['judgeall', '判', '形勢判断の名人', '「形勢判断の練習」の全部の問題に正解する', log.judge.length, JUDGE],
    // 三回王手
    ['oute1', '王', '三回王手の勝ち', '三回王手でコンピュータに勝つ', log.oute.length, 1], ['oute4', '迫', '三回王手の名人', '三回王手で「つよい」か「とてもつよい」に勝つ', log.oute.some(x => x >= '3') ? 1 : 0, 1],
    // 盤をおぼえる
    ['memory10', '憶', '盤をおぼえる10回', '「盤をおぼえる」で、1度に10回当てる', log.memory.length, 1], ['memory20', '写', '盤の写真家', '「盤をおぼえる」で、1度に20回当てる', log.memory.includes('20') ? 1 : 0, 1],
    // 頭の中で動かす
    ['yomu10', '読', '頭の中で10問', '「頭の中で動かす」で、1度に10問正解する', log.yomu.length, 1], ['yomu20', '深', '深く読む人', '「頭の中で動かす」で、1度に20問正解する', log.yomu.includes('20') ? 1 : 0, 1],
    ['tsumi', '見', '詰みの見分け', '「盤を見る練習」の詰みで、できた数からまちがいを引いて12以上', log.eye.includes('tsumi') ? 1 : 0, 1],
    // 将棋のことば
    ['words', '語', 'ことば博士', '「将棋のことば」のクイズで、10問全部正解する', log.words.length, 1],
    // とび将棋
    ['tobi1', '跳', 'とび将棋の勝ち', 'とび将棋でコンピュータに勝つ', log.tobi.length, 1], ['tobi4', '翔', 'とび将棋の名人', 'とび将棋で「つよい」か「とてもつよい」に勝つ', log.tobi.some(x => x >= '3') ? 1 : 0, 1],
    // 駒めぐり(全部の数は meguri.js と合っているかテストで確かめる)
    ['meguri10', '巡', '駒めぐり10問', '「駒めぐり」を10問クリアする', log.meguri.length, 10], ['meguriall', '完', '駒めぐりの名人', '「駒めぐり」を全部クリアする', log.meguri.length, 36],
    // 駒をならべる
    ['narabe1', '並', '駒をならべた', '「駒をならべる」の「自分で」を、まちがい0でならべる', log.narabe.includes('free') ? 1 : 0, 1], ['narabe2', '礼', '作法の順番', '「駒をならべる」の「作法の順番」を、まちがい0でならべる', log.narabe.includes('order') ? 1 : 0, 1],
    // 駒の取り合い
    ['trade1', '交', '取り合いの計算', '「駒の取り合い」で、10問全部正解する', log.trade.length, 1], ['trade3', '算', '取り合いの名人', '「駒の取り合い」の「むずかしい」で、10問全部正解する', log.trade.includes('2') ? 1 : 0, 1],
    // 王手の受け方
    ['uke1', '守', '王手を受けた', '「王手の受け方」で、10問全部正解する', log.uke.length, 1], ['uke3', '盾', '王手受けの名人', '「王手の受け方」の「むずかしい」で、10問全部正解する', log.uke.includes('2') ? 1 : 0, 1],
    // 両取りをさがす
    ['fork1', '両', '両取りをかけた', '「両取りをさがす」で、10問全部を1回目で正解する', log.fork.length, 1], ['fork3', '叉', '両取りの名人', '「両取りをさがす」の「むずかしい」で、10問全部を1回目で正解する', log.fork.includes('2') ? 1 : 0, 1],
    // 局面をつくって指す
    ['free1', '創', 'つくった局面で勝ち', '「局面をつくって指す」で、コンピュータに勝つ（どんな局面でもよい）', log.free.length, 1],
    // 詰めろの見分け
    ['tsumero1', '寸', '詰めろが見えた', '「詰めろの見分け」で、10問全部正解する', log.tsumero.length, 1], ['tsumero3', '兆', '詰めろ見分けの名人', '「詰めろの見分け」の「むずかしい」で、10問全部正解する', log.tsumero.includes('2') ? 1 : 0, 1],
    // 反則の見分け
    ['hansoku1', '法', '反則を見分けた', '「反則の見分け」で、10問全部正解する', log.hansoku.length, 1], ['hansoku3', '審', '反則見分けの名人', '「反則の見分け」の「むずかしい」で、10問全部正解する', log.hansoku.includes('2') ? 1 : 0, 1],
    // 安南将棋
    ['annan1', '南', '安南将棋の勝ち', '安南将棋でコンピュータに勝つ', log.annan.length, 1], ['annan3', '借', '安南将棋の名人', '安南将棋で「つよい」に勝つ', log.annan.includes('2') ? 1 : 0, 1],
    // 詰みの形ずかん(形の数は katachi.js と合っているかテストで確かめる)
    ['katachi9', '図', '形ずかん完成', '「詰みの形ずかん」の形を全部うめる', log.katachi.filter(x => x !== 'q').length, 9], ['katachiq', '形', '形を見分けた', '「詰みの形ずかん」の「この形はどれ？」で10問全部正解する', log.katachi.includes('q') ? 1 : 0, 1]
    // もらったバッジは、あとから問題や手順がふえても消えない
  ].map(([id, mark, name, how, have, need]) => ({ id, mark, name, how, need, have: Math.min(have, need), got: have >= need || (log.seen || []).includes(id) }));
}
// つぎの目標: まだのバッジのうち、いちばん進んでいるもの(同じなら前にあるもの)。初段は、戦績の「級と段」に次の目標が出るので入れない
const goal = list => list.filter(b => !b.got && b.id !== 'dan').sort((a, b) => b.have / b.need - a.have / a.need)[0] || null;
// 今日の練習: 今日やるとよいこと3つ。due=今日の復習の数、did=今日、復習ノートの問題を解いたか、kind=今日の詰将棋の手数
function plan({ record, tsume, log, day, due, did, kind }) {
  const first = !record.length && log.learn.length < STAGES;
  return [
    first ? { name: 'はじめての練習', text: `駒の動きから、いっしょに（${log.learn.length}/${STAGES}）`, href: 'learn.html', done: false }
      : { name: '今日の詰将棋', text: `${kind}手詰めを1問`, href: 'tsume.html?day=1', done: tsume.days.includes(day) },
    { name: '今日の次の一手', text: 'いちばんいい手を1つさがす', href: 'next.html', done: log.nday.includes(day) },
    due || did ? { name: '復習ノート', text: due ? `今日の復習が${due}問` : '今日の分は終わりました', href: 'note.html', done: !due }
      : { name: '対局して振り返る', text: '終わったら「この対局を振り返る」。直したい手が、復習の問題になります', href: '', done: record.some(x => x.t > 0 && today(new Date(x.t)) === day) }
  ];
}
if (isNode) { module.exports = { plan, goal, NEXT, NKIND, HANDI, GUARD, STAGES, MID, BREAK, readLog, played, runs, badges, shift, BOOK, FINISH }; return; }

/* ---- 画面 ---- */
const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const { make } = root.ShogiUI;
const load = () => readLog(get(KEY)), put = log => { try { localStorage.setItem(KEY, JSON.stringify(log)); } catch (e) {} };
const state = log => ({ record: root.ShogiUI.loadRecord(), tsume: root.Tsume.readTsume(get('shogi-tsume')), log, day: today() });
// 今日の練習の3つ。3つとも終わっていたら、その日を記録して知らせる(1日1回)
function planNow(log) {
  const s = state(log), U = root.ShogiUI, notes = U.loadNotes();
  return plan({ ...s, due: U.dueNotes(notes, Date.now()).length, did: notes.some(x => x.at > 0 && today(new Date(x.at)) === s.day), kind: PROBLEMS[root.Tsume.daily(s.day)][0] });
}
const fill = log => { const day = today(), yes = !log.full.includes(day) && planNow(log).every(x => x.done); if (yes) log.full.push(day); return yes; };
// 何かした時に呼ぶ。add は { clean: 問題 } の形。新しいバッジがあれば知らせる
function note(add = {}) {
  const log = load(), day = today();
  if (!log.days.includes(day)) log.days.push(day);
  for (const k in add) if (!log[k].includes(add[k])) log[k].push(add[k]);
  if (fill(log)) toast('今日の練習が、3つとも終わりました');
  const got = badges(state(log)).filter(b => b.got), fresh = got.filter(b => !(log.seen || []).includes(b.id));
  log.seen = [...new Set([...(log.seen || []), ...got.map(b => b.id)])]; put(log);
  if (fresh.length) toast(fresh.length > 2 ? `バッジを${fresh.length}個もらいました` : 'バッジ：' + fresh.map(b => b.name).join('・'));
}
// 問題をまちがえた・ヒントや答えを見た印(日数には数えない)
function miss(id) { const log = load(); if (!log.tried.includes(id) && !log.clean.includes(id)) { log.tried.push(id); put(log); } }
function toast(text) {
  let box = document.querySelector('.toasts'); if (!box) { box = make('div', 'toasts'); box.setAttribute('role', 'status'); document.body.append(box); }
  const d = make('div', 'toast', text); box.append(d); setTimeout(() => d.remove(), 4500);
}
// 戦績の窓に足す中身
function panel() {
  const s = state(load()), days = played(s.log, s.record, s.tsume), r = runs(days, s.day), list = badges(s), cal = make('div', 'cal');
  for (let i = 27; i >= 0; i--) { const d = shift(s.day, -i), c = make('i', s.log.full.includes(d) ? 'on full' : days.has(d) ? 'on' : '', String(+d.slice(8))); if (!i) c.classList.add('now'); cal.append(c); }
  cal.setAttribute('role', 'img'); cal.setAttribute('aria-label', `この4週間で将棋をした日は${Array.from({ length: 28 }, (_, i) => days.has(shift(s.day, -i))).filter(Boolean).length}日`);
  const grid = make('div', 'badges');
  list.forEach(b => {
    const d = make('div', b.got ? 'got' : ''), t = make('div'); t.append(make('b', '', b.name), make('span', '', b.got ? b.how : `${b.how}（${b.have}/${b.need}）`));
    d.append(make('i', '', b.mark), t); d.setAttribute('aria-label', `${b.name}、${b.got ? 'もらいました' : 'まだです'}。${b.how}`); d.setAttribute('role', 'group'); grid.append(d);
  });
  const next = goal(list), aim = next ? [make('p', 'aim', `つぎの目標：${next.how}（${next.have}/${next.need}）`)] : [];
  return [...aim, make('b', 'sub', `続けた日数：${r.now}日（いちばん長くて${r.best}日）`), cal, ...(s.log.full.length ? [make('p', 'note', `こい緑は「今日の練習」を3つとも終えた日です（全部で${s.log.full.length}日）`)] : []), make('b', 'sub', `バッジ ${list.filter(b => b.got).length}/${list.length}`), grid];
}
// 囲い図鑑: 対局で組んだことのある囲い
function castles() {
  const log = load(), { CASTLES } = root.Joseki, FACE = root.ShogiUI.FACE;
  const rows = CASTLES.map(c => {
    const got = log.castle.includes(c.id), left = c.shape.every(([q]) => q % 9 < 5), from = left ? 0 : 4, row = make('div', 'gd' + (got ? ' got' : '')), grid = make('div', 'gg'), txt = make('div');
    grid.setAttribute('aria-hidden', 'true');
    for (let r = 5; r < 9; r++) for (let k = 0; k < 5; k++) { const p = c.shape.find(([q]) => q === r * 9 + from + k); grid.append(p ? make('i', 'me', FACE[p[1]]) : make('i')); }
    txt.append(make('b', '', c.name + (got ? '　○' : '')), make('span', '', c.text)); row.append(grid, txt);
    return row;
  });
  root.ShogiUI.sheet(`囲い図鑑 ${log.castle.length}/${CASTLES.length}`, make('p', 'note', 'コンピュータとの対局で、自分の玉をこの形にすると○が付きます。図は自分の側から見た、玉のまわりだけの形です。'), ...rows);
}
// 「今日の練習」の窓
function planSheet() {
  const log = load(); if (fill(log)) put(log);
  const s = state(log), U = root.ShogiUI, list = planNow(log), box = make('div', 'mpane plan'), n = list.filter(x => x.done).length;
  let win = null;
  list.forEach(x => {
    const b = make(x.href ? 'a' : 'button', (x.href ? 'btn ' : '') + 'item' + (x.done ? ' done' : ''), `${x.name}${x.done ? '　○' : ''}`); b.append(make('small', '', x.text));
    if (x.href) { b.href = x.href; b.onclick = () => setTimeout(() => win.remove()); } else b.onclick = () => win.remove();
    box.append(b);
  });
  // もっとやりたい人へ: 最近の振り返りでいちばん多かった悪手の種類に合う練習(3局より少ない時や、当てはまるものがない時は出さない)
  const h = U.habits(U.loadScores()), top = h.n >= 3 && h.rows.find(x => x.now && x.href !== './' && x.id !== 'other'), more = [];
  if (top) { const a = make('a', 'btn tip', top.go); a.href = top.href; a.onclick = () => setTimeout(() => win.remove()); more.push(make('b', 'sub', 'あなたへのおすすめ'), make('p', 'note', `最近の対局では「${top.name}」が1局に${top.now.toFixed(1)}回ありました。${top.tip}`), a); }
  win = U.sheet('今日の練習', make('p', 'aim', n === list.length || log.full.includes(s.day) ? '今日の練習は、全部終わりました。続きは、また明日。' : `今日やるとよいこと3つです（${n}/${list.length}）。どれからでも、1つだけでもだいじょうぶです。`), box, ...more, make('p', 'note', `続けた日数：${runs(played(s.log, s.record, s.tsume), s.day).now}日` + (log.full.length ? `　／　3つとも終えた日：${log.full.length}日` : '')));
}
root.ShogiBadge = { planSheet, STAGES, castles, toast, note, miss, panel, load };
})(this);
