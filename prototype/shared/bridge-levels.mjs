export const FREE_PLAY_BRIDGES = [
  { width: 6, pieces: 2, planks: [2, 4, 3, 5], initial: [2] },
  { width: 8, pieces: 2, planks: [2, 5, 3, 6], initial: [] },
  { width: 10, pieces: 3, planks: [2, 4, 3, 5], initial: [] },
];

function puzzle(width, pieces, planks, ...initial) {
  return { width, pieces, planks, initial };
}

export const BRIDGE_CHAPTERS = [
  [
    puzzle(5, 2, [2, 4, 1, 3], 2),
    puzzle(6, 2, [4, 3, 2, 1], 4),
    puzzle(7, 2, [3, 5, 4, 2], 3),
  ],
  [
    puzzle(8, 2, [3, 5, 2, 6], 5),
    puzzle(9, 2, [4, 7, 5, 3], 4),
    puzzle(10, 2, [3, 6, 4, 7]),
  ],
  [
    puzzle(11, 2, [5, 7, 4, 6]),
    puzzle(12, 2, [4, 9, 5, 7]),
    puzzle(13, 2, [6, 8, 5, 9]),
  ],
  [
    puzzle(14, 2, [6, 9, 4, 8]),
    puzzle(15, 2, [5, 8, 7, 9]),
    puzzle(16, 2, [7, 10, 5, 9]),
  ],
  [
    puzzle(17, 3, [5, 8, 4, 7], 5),
    puzzle(18, 3, [4, 6, 7, 8], 6),
    puzzle(19, 3, [5, 9, 6, 8], 8),
  ],
  [
    puzzle(20, 3, [6, 9, 5, 8]),
    puzzle(21, 3, [7, 9, 6, 8]),
    puzzle(22, 3, [6, 8, 7, 9]),
  ],
  [
    puzzle(23, 3, [7, 10, 6, 9]),
    puzzle(24, 3, [7, 11, 8, 9]),
    puzzle(25, 3, [6, 9, 7, 10]),
  ],
  [
    puzzle(26, 3, [7, 9, 8, 10]),
    puzzle(27, 3, [8, 11, 9, 10]),
    puzzle(28, 3, [8, 12, 9, 11]),
  ],
  [
    puzzle(29, 3, [9, 11, 8, 10, 7, 12]),
    puzzle(30, 3, [8, 10, 12, 11, 9, 7]),
    puzzle(31, 3, [12, 9, 8, 10, 13, 11]),
  ],
  [
    puzzle(32, 3, [9, 13, 11, 8, 12, 10]),
    puzzle(33, 3, [11, 13, 9, 10, 8, 12]),
    puzzle(34, 3, [14, 11, 9, 10, 13, 12]),
  ],
  [
    puzzle(35, 3, [12, 10, 11, 14, 9, 13]),
    puzzle(36, 3, [9, 14, 13, 11, 15, 12]),
    puzzle(37, 3, [12, 15, 13, 10, 9, 14]),
  ],
  [
    puzzle(38, 3, [14, 11, 15, 12, 13, 10]),
    puzzle(39, 3, [11, 15, 12, 16, 10, 13]),
    puzzle(40, 3, [16, 12, 14, 11, 13, 15]),
  ],
];
