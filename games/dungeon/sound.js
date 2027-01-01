// 我が家ダンジョン: 効果音とBGM(その場で合成。音声ファイルは使わない)
(function () {
'use strict';
// dg.sound は前からある全体のオン・オフ。別々の設定がまだない端末では、それを両方に引き継ぐ
const KEY = 'dg.sound', KEY_BGM = 'dg.sound.bgm', KEY_SE = 'dg.sound.se';
const KEY_VOL = 'dg.sound.vol', LEVEL = [.45, 1, 1.7];
let bgmOn = true, seOn = true, vol = 1, out = null;
try { const old = localStorage.getItem(KEY) !== '0', get = k => { const v = localStorage.getItem(k); return v === null ? old : v !== '0'; }; bgmOn = get(KEY_BGM); seOn = get(KEY_SE); const v = +(localStorage.getItem(KEY_VOL) || 1); if (LEVEL[v]) vol = v; } catch (e) { /* 保存できない環境 */ }
const any = () => bgmOn || seOn;
function keep() { try { for (const [k, v] of [[KEY, any()], [KEY_BGM, bgmOn], [KEY_SE, seOn]]) localStorage.setItem(k, v ? '1' : '0'); } catch (e) { /* 保存できない環境 */ } }
let ac = null, lim = null, sfx = null, mus = null, hiss = null, kind = null, timer = 0, step = 0, when = 0, last = {};
let own = null, t0 = 0; // オルゴールの じぶんの曲(kind が 'oru' の時): { b, w, v, l, notes: [こまごとの音] }
const hz = n => 440 * Math.pow(2, (n - 69) / 12);

function start() {
  if (ac) return true;
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return false;
  ac = new A();
  lim = ac.createDynamicsCompressor(); out = ac.createGain(); out.gain.value = LEVEL[vol]; lim.connect(out); out.connect(ac.destination);
  sfx = ac.createGain(); sfx.gain.value = .32; sfx.connect(lim);
  mus = ac.createGain(); mus.gain.value = .11; mus.connect(lim);
  hiss = ac.createBuffer(1, ac.sampleRate / 2, ac.sampleRate); const b = hiss.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
  return true;
}
// f0→f1 に音程を動かす単音
function tone(t, f0, f1, len, vol, type, to) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type || 'triangle';
  o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g).connect(to || sfx); o.start(t); o.stop(t + len + .02);
}
function noise(t, f0, f1, len, vol, type) {
  const s = ac.createBufferSource(), q = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = hiss; s.loop = true; q.type = type || 'lowpass';
  q.frequency.setValueAtTime(f0, t); q.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(q).connect(g).connect(sfx); s.start(t); s.stop(t + len + .02);
}
const run = (t, notes, gap, len, vol, type) => notes.forEach((n, i) => tone(t + i * gap, hz(n), hz(n), len, vol, type));
const SE = {
  hit: t => { noise(t, 2400, 300, .09, .7); tone(t, 190, 80, .09, .5); },
  crit: t => { noise(t, 5000, 300, .18, .9); tone(t, 320, 60, .2, .7, 'sawtooth'); tone(t + .03, 1200, 1800, .12, .25); },
  ouch: t => { tone(t, 240, 95, .16, .55, 'square'); noise(t, 900, 200, .1, .5); },
  item: t => run(t, [76, 83], .055, .12, .4),
  coin: t => run(t, [88, 93], .06, .16, .3, 'square'),
  heal: t => run(t, [72, 76, 79, 84], .065, .28, .35, 'sine'),
  magic: t => { tone(t, 420, 1500, .28, .3, 'sine'); tone(t + .05, 630, 2100, .28, .2); },
  level: t => { run(t, [72, 76, 79], .09, .16, .4); run(t + .27, [84, 88, 91], 0, .45, .25); },
  stairs: t => run(t, [64, 60, 57, 52], .09, .14, .4),
  trap: t => run(t, [70, 64, 58], .06, .13, .35, 'square'),
  boom: t => { noise(t, 1600, 60, .55, 1); tone(t, 120, 35, .5, .9, 'sine'); },
  shoot: t => noise(t, 900, 4200, .11, .4, 'bandpass'),
  win: t => { run(t, [67, 72, 76, 79], .12, .22, .4); run(t + .5, [72, 76, 79, 84], 0, .8, .22); },
  boss: t => { run(t, [40, 41, 40, 41], .13, .2, .5, 'sawtooth'); tone(t + .52, 82, 55, .6, .6, 'sawtooth'); },
  warn: t => run(t, [81, 81, 81], .1, .07, .3, 'square'),
  pip: t => tone(t, 980, 940, .028, .1, 'square'), // 文字送り
  chest: t => { noise(t, 700, 250, .07, .35); run(t + .07, [67, 71, 74, 79, 83], .055, .13, .22, 'square'); tone(t + .35, hz(86), hz(86), .4, .22); },
  spell: t => { [62, 69, 74, 81, 78, 86].forEach((n, i) => tone(t + i * .045, hz(n), hz(n + 5), .1, .16, 'square')); tone(t + .05, 300, 1300, .34, .26, 'sine'); },
  friend: t => { run(t, [67, 72, 76, 72, 79], .1, .16, .36); run(t + .52, [76, 79, 84], 0, .7, .2); }, // 仲間になった
  skill: t => { run(t, [79, 84], .05, .12, .3, 'square'); tone(t + .1, hz(88), hz(91), .16, .2, 'sine'); }, // 仲間の特技
  bell: t => { for (const [n, v] of [[48, .5], [60, .35], [67, .2], [76, .12]]) tone(t, hz(n), hz(n), 1.6, v, 'sine'); noise(t, 1800, 300, .06, .3); }, // ためしの鐘
  well: t => { tone(t, 900, 260, .16, .35, 'sine'); tone(t + .18, 420, 900, .12, .25, 'sine'); tone(t + .28, 520, 1200, .14, .2, 'sine'); }, // ぽちゃん
  bless: t => { run(t, [72, 79, 84, 88], .11, .5, .24, 'sine'); tone(t + .44, hz(91), hz(91), .9, .16, 'sine'); }, // おじぞうさま
  roar: t => { tone(t, 150, 48, .7, .6, 'sawtooth'); noise(t, 700, 90, .7, .7); run(t + .5, [40, 46], .13, .3, .4, 'sawtooth'); }, // ボスの本気
  bosswin: t => { noise(t, 2600, 60, .9, .9); tone(t, 180, 30, .9, .7, 'sine'); },
  splash: t => { noise(t, 1500, 500, .12, .22, 'bandpass'); tone(t, 520, 780, .07, .1, 'sine'); }, // 水
  sizzle: t => noise(t, 5200, 2600, .22, .28, 'highpass'), // ようがん
  rustle: t => { noise(t, 3200, 1800, .07, .2, 'bandpass'); noise(t + .06, 2600, 1500, .06, .14, 'bandpass'); }, // しげみ
  tick: t => { tone(t, 1900, 1700, .03, .3, 'square'); tone(t + .14, 1500, 1350, .03, .25, 'square'); }, // カチカチ
  alarm: t => { for (let i = 0; i < 8; i++) tone(t + i * .07, i % 2 ? 1500 : 1900, i % 2 ? 1500 : 1900, .06, .28, 'square'); },
  brew: t => { for (let i = 0; i < 5; i++) tone(t + i * .09, 220 + i * 60, 420 + i * 90, .09, .28, 'sine'); run(t + .5, [76, 83, 88], .07, .3, .26); }, // なべ
  charm: t => run(t, [88, 95, 100], .06, .3, .2, 'sine'), // かざり
  perk: t => { run(t, [76, 79, 83, 88, 91], .07, .3, .28, 'sine'); tone(t + .36, hz(95), hz(95), .7, .14, 'sine'); }, // ひらめき
  pet: t => { run(t, [79, 83, 79, 86], .08, .14, .24, 'sine'); }, // なでなで
  kick: t => { noise(t, 1800, 260, .1, .5); tone(t, 260, 620, .14, .3); },
  combo: t => { run(t, [72, 79, 76, 83, 88], .06, .2, .26, 'square'); run(t + .34, [84, 88, 91], 0, .5, .16, 'sine'); }, // コンビ発見
  memo: t => { run(t, [79, 76, 84, 81, 88], .13, .7, .2, 'sine'); }, // おもいでのかけら
  skate: t => { noise(t, 6200, 3200, .16, .16, 'highpass'); tone(t, 1300, 1900, .14, .08, 'sine'); }, // 氷
  jump: t => tone(t, 320, 980, .16, .3, 'square'),
  chick: t => { for (let i = 0; i < 3; i++) tone(t + i * .1, 1900, 2600, .06, .2, 'sine'); },
  smith: t => { for (let i = 0; i < 3; i++) { tone(t + i * .2, 1750, 1500, .16, .22, 'triangle'); noise(t + i * .2, 5200, 2000, .05, .3); } }, // トンカン
  card: t => { noise(t, 2600, 5200, .08, .25, 'bandpass'); run(t + .1, [76, 81, 88], .08, .35, .22, 'sine'); },
  bite: t => { tone(t, 420, 160, .12, .4, 'sine'); tone(t + .1, 980, 980, .09, .26, 'square'); }, // さかなが かかった
  dig: t => { noise(t, 1400, 500, .1, .4, 'bandpass'); noise(t + .1, 1100, 400, .09, .3, 'bandpass'); }, // 砂をほる
  sand: t => noise(t, 1900, 900, .07, .14, 'bandpass'),
  gacha: t => { for (let i = 0; i < 4; i++) noise(t + i * .08, 2600, 900, .05, .3, 'bandpass'); tone(t + .36, 520, 260, .1, .3, 'sine'); run(t + .46, [79, 86], .07, .2, .24, 'sine'); }, // ガチャガチャ
  beat: t => { tone(t, 150, 60, .14, .5, 'sine'); run(t, [72, 76, 79], 0, .2, .16, 'square'); }, // 4拍め
  echo: t => { for (let i = 0; i < 3; i++) run(t + i * .1, [67, 74, 79], 0, .22, .2 - i * .05, 'square'); },
  zap: t => { noise(t, 6000, 500, .22, .6); tone(t, 900, 70, .24, .4, 'sawtooth'); }, // かみなり
  grow: t => run(t, [67, 71, 74, 79], .07, .22, .24, 'sine'), // 畑
  pop: t => tone(t, 520, 240, .07, .35, 'square'), // ほこりたたき
  shine: t => { run(t, [88, 93, 97, 100, 105], .06, .4, .18, 'sine'); run(t + .34, [93, 100], 0, .6, .1, 'sine'); }, // きらきらモンスター
  paint: t => { noise(t, 900, 2600, .12, .22, 'bandpass'); noise(t + .12, 2400, 1000, .12, .18, 'bandpass'); run(t + .06, [74, 78, 81], .06, .2, .18, 'sine'); }, // ふでで ぬる
  dice: t => { for (let i = 0; i < 4; i++) tone(t + i * .06, 1500 - i * 160, 1100 - i * 120, .035, .24, 'square'); },
  static: t => { noise(t, 4200, 3600, .4, .32, 'bandpass'); tone(t, 120, 118, .36, .1, 'sawtooth'); }, // すなあらし
  letter: t => { noise(t, 3200, 1600, .09, .22, 'bandpass'); run(t + .1, [79, 84, 88], .08, .3, .22, 'sine'); }, // 手紙
  place: t => { tone(t, 220, 140, .08, .35, 'sine'); tone(t + .07, hz(79), hz(79), .16, .16, 'sine'); }, // 家具をおく
  note0: t => tone(t, hz(60), hz(60), .34, .4), note1: t => tone(t, hz(64), hz(64), .34, .4), note2: t => tone(t, hz(67), hz(67), .34, .4), note3: t => tone(t, hz(72), hz(72), .34, .4), // おとまね
  low: t => run(t, [58, 0, 58].map(n => n || 53), .13, .12, .3, 'sine'), // 体力が少ない
  over: t => run(t, [67, 63, 60, 55, 48], .19, .42, .4),
};
// 8分音符の並び。0は休み。bass は2つに1回鳴らす。v=音量 l=音の長さ e=やまびこの遅れ(8分音符いくつ分)
const BGM = {
  title:  { b: .24, lead: [72,0,76,0,79,0,76,0, 77,0,81,0,79,0,0,0, 74,0,77,0,81,0,77,0, 76,0,74,0,72,0,0,0], bass: [48,55,52,55, 53,57,48,55, 50,57,53,57, 55,59,48,55], w: 'triangle' },
  // 冒険の村: 日なたをのんびり歩く
  village: { b: .26, w: 'square', v: .17, l: 1.8, e: 1, lead: [67,0,71,0,74,0,71,0, 76,0,74,0,71,0,0,0, 72,0,76,0,79,0,76,0, 74,0,0,0,71,0,0,0, 71,0,74,0,76,0,79,0, 76,0,74,0,72,0,69,0, 74,0,72,0,69,0,66,0, 67,0,0,0,0,0,0,0],
    bass: [43,50,47,50, 43,50,47,50, 48,55,52,55, 43,50,47,50, 40,47,43,47, 45,52,48,52, 50,57,54,57, 43,50,43,0] },
  normal: { b: .3, lead: [0,0,69,0,0,0,72,0, 0,71,0,0,64,0,0,0, 0,0,67,0,0,0,65,0, 0,64,0,0,0,0,0,0, 0,0,69,0,0,0,76,0, 0,74,0,0,71,0,0,0, 0,0,72,0,71,0,68,0, 0,69,0,0,0,0,0,0], bass: [45,52,45,52, 40,47,40,47, 41,48,43,50, 40,47,40,44, 45,52,45,52, 43,50,43,47, 41,48,40,44, 45,52,45,45], w: 'sine' },
  boss:   { b: .165, lead: [64,0,64,67,0,64,70,69, 67,0,64,0,62,0,63,0, 64,0,64,67,0,71,70,67, 72,0,71,0,68,0,71,0], bass: [40,40,40,43, 40,40,45,46, 40,40,40,43, 45,45,47,47], w: 'square' },
  // ボスが本気になったあと: 速く、半音高く
  boss2:  { b: .14, lead: [65,0,65,68,0,65,71,70, 68,0,65,0,63,0,64,0, 65,77,65,68,0,72,71,68, 73,0,72,0,69,72,75,0], bass: [41,41,41,44, 41,41,46,47, 41,41,41,44, 46,46,48,48], w: 'square' },
  // 床下: そろりそろりと歩く
  area1: { b: .25, w: 'square', v: .2, l: 1.5, e: 1.5, lead: [62,0,65,0,69,0,67,65, 64,0,0,60,0,0,64,0, 65,0,69,0,74,0,72,69, 67,0,0,0,64,0,0,0, 70,0,69,67,0,65,0,0, 69,0,67,65,0,60,0,0, 67,0,70,0,69,0,67,0, 64,0,61,0,64,0,0,0],
    bass: [50,57,53,57, 48,55,52,55, 50,57,53,57, 45,52,48,52, 46,53,50,53, 53,48,45,48, 43,50,46,50, 45,52,49,45] },
  // 台所の裏: ひんやり、ぬき足さし足
  area2: { b: .2, w: 'square', v: .18, l: .9, e: 2.5, lead: [76,0,0,75,0,0,71,0, 74,0,0,71,0,0,67,0, 72,0,71,0,69,0,67,0, 66,0,0,71,0,0,0,0, 76,0,0,75,0,0,71,0, 74,0,0,79,0,0,78,0, 76,0,72,0,69,0,75,0, 76,0,0,0,64,0,0,0],
    bass: [52,55,59,55, 55,50,47,50, 57,52,48,52, 47,51,54,51, 52,55,59,55, 55,59,50,47, 45,48,47,51, 52,47,52,0] },
  // 屋根裏: ほこりをかぶったオルゴール(3拍子)
  area3: { b: .23, w: 'square', v: .17, l: 2.4, e: 1, lead: [74,0,70,0,67,0, 69,0,0,0,62,0, 70,0,72,0,74,0, 75,0,74,0,0,0, 77,0,74,0,70,0, 72,0,0,0,65,0, 67,0,69,0,66,0, 67,0,0,0,0,0,
      79,0,77,0,75,0, 74,0,0,0,70,0, 75,0,74,0,72,0, 70,0,0,0,67,0, 72,0,70,0,69,0, 66,0,69,0,74,0, 70,0,69,0,66,0, 67,0,0,0,0,0],
    bass: [55,58,62, 50,54,57, 55,58,62, 48,51,55, 46,50,53, 53,57,48, 50,54,57, 55,50,43, 51,55,58, 46,50,53, 48,51,55, 55,58,62, 48,51,57, 50,54,57, 50,54,50, 55,50,43] },
  // うら: 半音でよじれる
  ura: { b: .19, w: 'square', v: .19, l: 1.4, e: 1.5, lead: [64,0,65,64,0,70,0,69, 65,0,0,64,0,0,0,0, 67,0,68,67,0,73,0,72, 68,0,0,67,0,0,0,0, 71,0,70,0,65,0,64,0, 74,0,73,0,68,0,67,0, 76,75,0,70,0,69,0,65, 64,0,0,0,63,0,0,0],
    bass: [40,52,41,52, 40,52,46,45, 43,55,44,55, 43,55,49,48, 47,46,41,40, 50,49,44,43, 52,46,45,41, 40,52,47,51] },
  // ゆめの我が家: ゆらゆら浮かぶ子もり歌
  dream: { b: .28, w: 'sine', v: .5, l: 2.6, e: 1.5, lead: [76,0,0,79,0,0,83,0, 81,0,0,79,0,0,0,0, 74,0,0,78,0,0,81,0, 79,0,0,76,0,0,0,0, 72,0,0,76,0,0,79,0, 78,0,0,74,0,0,0,0, 76,0,74,0,71,0,69,0, 71,0,0,0,0,0,0,0],
    bass: [52,59,55,59, 48,55,52,55, 50,57,54,57, 52,59,55,59, 45,52,48,52, 50,57,54,57, 48,55,45,52, 47,54,47,0] },
  // おもいでの我が家: 古いオルゴール(3拍子)
  memory: { b: .27, w: 'sine', v: .5, l: 2.4, e: 1, lead: [72,0,76,0,79,0, 77,0,0,0,76,0, 74,0,77,0,81,0, 79,0,0,0,0,0, 76,0,79,0,84,0, 83,0,0,0,81,0, 79,0,77,0,74,0, 72,0,0,0,0,0],
    bass: [48,55,60, 53,57,60, 50,57,62, 55,59,62, 48,55,60, 52,55,59, 53,57,55, 48,55,48] },
  // これからの我が家: 朝の光の中を歩く
  future: { b: .23, w: 'sine', v: .5, l: 2.2, e: 1, lead: [67,0,71,0,74,0,79,0, 78,0,0,74,0,0,0,0, 76,0,74,0,71,0,74,0, 69,0,0,0,0,0,0,0, 67,0,71,0,74,0,81,0, 79,0,0,83,0,0,81,0, 79,0,78,0,76,0,74,0, 79,0,0,0,0,0,0,0],
    bass: [43,50,55,59, 47,54,59,54, 48,55,52,55, 50,57,54,57, 43,50,55,59, 52,59,55,59, 48,55,50,57, 43,50,55,0] },
  // エンディング: 我が家へ帰る道
  ending: { b: .27, w: 'square', v: .19, l: 2, e: 1, lead: [69,0,72,0,77,0,76,74, 72,0,0,0,69,0,0,0, 70,0,74,0,72,0,70,0, 69,0,67,0,0,0,0,0, 69,0,72,0,77,0,79,0, 81,0,0,79,77,0,74,0, 72,0,70,0,69,0,67,0, 65,0,0,0,0,0,0,0],
    bass: [53,57,60,57, 50,53,57,53, 46,50,53,50, 48,52,55,52, 53,57,60,57, 50,53,57,53, 48,52,46,48, 53,48,41,0] },
};
function tick() { // 少し先まで予約する
  timer = 0; if (!kind || !bgmOn || !ac || document.hidden) return;
  const m = kind === 'oru' ? own : BGM[kind]; if (when < ac.currentTime) { when = ac.currentTime + .06; t0 = when - step * m.b; }
  while (when < ac.currentTime + .5) {
    if (kind === 'oru') { for (const n of m.notes[step % m.notes.length]) tone(when, hz(n), hz(n), m.b * m.l, m.v, m.w, mus); when += m.b; step++; continue; }
    const n = m.lead[step % m.lead.length], b = step % 2 ? 0 : m.bass[step / 2 % m.bass.length];
    const v = m.v || (m.w === 'square' ? .3 : .75), l = m.b * (m.l || 2.2);
    if (n) { tone(when, hz(n), hz(n), l, v, m.w, mus); if (m.e) tone(when + m.b * m.e, hz(n), hz(n), l * .8, v * .3, m.w, mus); }
    if (b) tone(when, hz(b), hz(b), m.b * 1.8, .8, 'triangle', mus);
    when += m.b; step++;
  }
  timer = setTimeout(tick, 200);
}
function stop() { // 予約ずみの音ごと切る
  clearTimeout(timer); timer = 0;
  if (mus) { const v = mus.gain.value; mus.disconnect(); mus = ac.createGain(); mus.gain.value = v; mus.connect(lim); }
}
const wake = () => { if (ac && ac.state !== 'running' && any() && !document.hidden) ac.resume().catch(() => {}); };
function begin() { stop(); step = 0; when = 0; if (kind && bgmOn && ac) tick(); }

document.addEventListener('visibilitychange', () => {
  if (!ac) return;
  if (document.hidden) { stop(); ac.suspend().catch(() => {}); } else if (any()) { wake(); begin(); }
});
window.DungeonSound = {
  get on() { return any(); }, // どちらかが鳴るか
  get bgmOn() { return bgmOn; },
  set bgmOn(v) { bgmOn = !!v; keep(); if (bgmOn) this.unlock(); else stop(); },
  get seOn() { return seOn; },
  set seOn(v) { seOn = !!v; keep(); if (seOn) this.unlock(); },
  get vol() { return vol; }, // 音の大きさ 0=小さい 1=ふつう 2=大きい
  set vol(v) { vol = LEVEL[v] ? v : 1; if (out) out.gain.value = LEVEL[vol]; try { localStorage.setItem(KEY_VOL, String(vol)); } catch (e) { /* 保存できない環境 */ } },
  unlock() { if (!any() || !start()) return; wake(); if (kind && bgmOn && !timer) begin(); },
  play(name) {
    if (!seOn || !ac || document.hidden || !SE[name]) return; wake();
    const t = ac.currentTime; if (t - (last[name] === undefined ? -1 : last[name]) < .04) return; // 同じ音の重なりすぎを防ぐ
    last[name] = t; SE[name](t + .005);
  },
  bgm(k) { k = BGM[k] ? k : null; if (k === kind) return; kind = k; begin(); },
  // オルゴール。BGMの音の大きさと オン・オフに したがう。keep=鳴らしたまま 中身だけ かえる
  tune(m, keep) { own = m; if (keep && kind === 'oru') return; kind = 'oru'; if (bgmOn && start()) { wake(); begin(); } },
  get at() { if (kind !== 'oru' || !timer || !ac || ac.state !== 'running') return -1; const n = Math.floor((ac.currentTime - t0) / own.b); return n < 0 ? -1 : n % own.notes.length; }, // いま鳴っている こま
  note(n, w) { if (!bgmOn || !ac || document.hidden) return; wake(); tone(ac.currentTime + .005, hz(n), hz(n), .35, w === 'square' ? .25 : .6, w, mus); }, // マスを おした時の 1音
};
})();
