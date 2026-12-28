// つみつみどうぶつの盤面。board[列] = 下から順に積んだ絵の番号の配列（すき間は できない）
(function (root) {
'use strict';
const COLS = 6, ROWS = 10, KINDS = 5, NEED = 3, POINT = 10;
const create = () => Array.from({ length: COLS }, () => []);
const pick = (rnd = Math.random) => rnd() * KINDS | 0;
const isOver = board => board.some(col => col.length >= ROWS);

// 上下左右に NEED 個以上つながった絵を全部さがす → [[列, 段], …]
function matches(board) {
  const seen = board.map(col => col.map(() => false)), hit = [];
  for (let c = 0; c < board.length; c++) for (let r = 0; r < board[c].length; r++) {
    if (seen[c][r]) continue;
    const kind = board[c][r], group = [[c, r]];
    seen[c][r] = true;
    for (let i = 0; i < group.length; i++) {
      const [x, y] = group[i];
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        if (!board[nx] || board[nx][ny] !== kind || seen[nx][ny]) continue;
        seen[nx][ny] = true;
        group.push([nx, ny]);
      }
    }
    if (group.length >= NEED) hit.push(...group);
  }
  return hit;
}

// cells を消して、上の絵を下につめる（board を直接かえる）
function remove(board, cells) {
  const gone = new Set(cells.map(([c, r]) => c + ',' + r));
  board.forEach((col, c) => { board[c] = col.filter((_, r) => !gone.has(c + ',' + r)); });
}

// 列に1個落として、消えなくなるまで進める。元の board はかえない。
// 落とせない列なら null。steps は連鎖の1回ごと { cells, chain, gain }
function drop(board, col, kind) {
  if (!board[col] || isOver(board)) return null;
  const next = board.map(c => c.slice()), steps = [];
  const row = next[col].push(kind) - 1;
  let score = 0;
  for (let cells; (cells = matches(next)).length;) {
    const chain = steps.length + 1, gain = cells.length * POINT * chain;
    remove(next, cells);
    steps.push({ cells, chain, gain });
    score += gain;
  }
  return { board: next, row, steps, score, over: isOver(next) };
}

const api = { COLS, ROWS, KINDS, create, pick, matches, remove, drop, isOver };
if (typeof module !== 'undefined') module.exports = api; else root.Tsumi = api;
})(this);
