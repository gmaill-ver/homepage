// カード1枚の表示。label: 数字の文字、s: 0♠ 1♥ 2♦ 3♣ 4ジョーカー
function cardEl(label, s) {
  const d = document.createElement('div');
  d.className = 'cd' + (s === 1 || s === 2 ? ' red' : '');
  if (s === 4) { d.innerHTML = '<i>J<br>O<br></i><em>★</em>'; return d; }
  const m = '♠♥♦♣'[s];
  d.innerHTML = '<i>' + label + '<br>' + m + '</i><em>' + m + '</em>';
  return d;
}
