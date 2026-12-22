// Plan millimetres. On mobile one light can cover two nearby ceiling spots.
// The optional third value scales its intensity. All luminaires stay visible.
const pair = 1.48
export const ceilingSpots = [
  [1020, 1540, pair],
  [2660, 1540, 0],
  [5090, 880],
  [4840, 2240],
  [7300, 860],
  [7440, 2180, 0],
  [8910, 1540, pair],
  [11130, 1540],
  [12680, 1460],
  [1220, 4160, pair],
  [2690, 4160, 0],
  [4210, 3480, pair],
  [4190, 6470, 0],
  [4270, 7750, pair],
  [5640, 7750, 0],
  [7160, 7750, pair],
  [7190, 9200, 0],
  [4790, 9200],
  [1090, 8580, pair],
  [2520, 8580, 0],
] as const
