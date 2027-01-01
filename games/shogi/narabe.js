// 駒をならべる: 対局のはじめの形を、自分でならべる練習。narabe.html とテスト(node)で使う
(function (root) {
'use strict';
// 昔からあるならべ方の1つ「大橋流」の順番。[駒の番号, マス(左上が0)]。玉・金・銀・桂・香は左が先、角、飛、歩はまん中から左右へ
const ORDER = [[8, 76], [5, 75], [5, 77], [4, 74], [4, 78], [3, 73], [3, 79], [2, 72], [2, 80], [6, 64], [7, 70], [1, 58], [1, 57], [1, 59], [1, 56], [1, 60], [1, 55], [1, 61], [1, 54], [1, 62]];
const NAME = { 1: '歩', 2: '香', 3: '桂', 4: '銀', 5: '金', 6: '角', 7: '飛', 8: '玉' }, TRAY = [8, 5, 4, 3, 2, 6, 7, 1]; // 置く駒をえらぶ列の順番
const TIP = { 8: '玉（王）は、いちばん手前の段のまん中', 5: '金は、玉の両どなり', 4: '銀は、金の外がわ', 3: '桂は、銀の外がわ', 2: '香は、いちばん手前の段の両はし', 6: '角は、下から2段目。左から2番目', 7: '飛は、下から2段目。右から2番目', 1: '歩は、下から3段目に横1列で9枚' };
const MODES = [
  { id: 'look', n: '見ながら', d: '緑の所に、順番に置く' },
  { id: 'free', n: '自分で', d: '駒をえらんで、正しい所へ' },
  { id: 'order', n: '作法の順番', d: '昔からの順番で、緑なしで' }];
const spots = t => ORDER.filter(x => x[0] === t).map(x => x[1]);
// 1回分のならべる練習。put(マス) は { ok, why } を返す
class Setup {
  constructor(mode) { this.mode = mode; this.done = []; this.miss = 0; this.pick = mode === 'free' ? 8 : 0; }
  get end() { return this.done.length === ORDER.length; }
  next() { return ORDER[this.done.length] || null; } // 「見ながら」と「作法の順番」で、次に置く駒とマス
  kind() { return this.mode === 'free' ? this.pick : this.end ? 0 : this.next()[0]; }
  left(t) { return spots(t).filter(s => !this.done.includes(s)).length; }
  put(sq) {
    if (this.end || this.done.includes(sq)) return { ok: false, why: '' };
    const t = this.kind();
    if (this.mode === 'free' ? spots(t).includes(sq) : this.next()[1] === sq) {
      this.done.push(sq); if (this.mode === 'free' && !this.left(t) && !this.end) this.pick = TRAY.find(x => this.left(x));
      return { ok: true, why: '' };
    }
    if (this.mode !== 'look') this.miss++;
    return { ok: false, why: this.mode === 'free' ? `そこは、${NAME[t]}の場所ではありません` : this.mode === 'look' ? '緑の所に置きましょう' : spots(t).includes(sq) ? t === 1 ? '歩は、まん中から左、右の順に外へ置きます' : `${NAME[t]}は、左が先です` : `次は${NAME[t]}です。そこは${NAME[t]}の場所ではありません` };
  }
}
// 記録: まちがい0でならべ終えた、いちばん短い秒数(0はまだ)
function readNarabe(text) {
  let s = null; try { s = JSON.parse(text); } catch (e) {}
  const n = k => s && Number.isInteger(s[k]) && s[k] > 0 && s[k] < 36000 ? s[k] : 0; return { free: n('free'), order: n('order') };
}
const api = { ORDER, NAME, TRAY, TIP, MODES, spots, Setup, readNarabe };
if (typeof module !== 'undefined') module.exports = api; else root.ShogiNarabe = api;
})(this);
