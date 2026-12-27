// Addition: combine `pieces` planks to fill the gap. `initial` planks are already in place.
function addition(width, pieces, planks, ...initial) {
  return { kind: 'addition', width, pieces, planks, initial };
}

// Subtraction: cover part of a plank of length `from`, so that exactly `width` is left.
function subtraction(from, width, planks) {
  return { kind: 'subtraction', from, width, planks };
}

export const FREE_PLAY_BRIDGES = [
  addition(6, 2, [2, 4, 3, 5], 2),
  subtraction(10, 4, [7, 4, 6, 5]),
  addition(10, 3, [2, 4, 3, 5]),
];

export const BRIDGE_CHAPTERS = [
  [
    addition(5, 2, [2, 4, 1, 3], 2),
    addition(6, 2, [4, 3, 2, 1], 4),
    addition(7, 2, [3, 5, 4, 2], 3),
  ],
  [
    addition(8, 2, [3, 5, 2, 6], 5),
    addition(9, 2, [4, 7, 5, 3], 4),
    addition(10, 2, [3, 6, 4, 7]),
  ],
  [
    addition(11, 2, [5, 7, 4, 6]),
    subtraction(9, 4, [3, 5, 7, 6]),
    addition(13, 2, [6, 8, 5, 9]),
  ],
  [
    addition(14, 2, [6, 9, 4, 8]),
    subtraction(10, 3, [8, 3, 6, 7]),
    addition(16, 2, [7, 10, 5, 9]),
  ],
  [
    addition(17, 3, [5, 8, 4, 7], 5),
    subtraction(17, 5, [12, 15, 11, 13]),
    addition(19, 3, [5, 9, 6, 8], 8),
  ],
  [
    addition(20, 3, [6, 9, 5, 8]),
    subtraction(19, 6, [14, 12, 16, 13]),
    addition(22, 3, [6, 8, 7, 9]),
  ],
  [
    addition(23, 3, [7, 10, 6, 9]),
    subtraction(14, 6, [7, 9, 8, 6]),
    addition(25, 3, [6, 9, 7, 10]),
  ],
  [
    addition(26, 3, [7, 9, 8, 10]),
    subtraction(17, 8, [8, 10, 7, 9]),
    addition(28, 3, [8, 12, 9, 11]),
  ],
  [
    addition(29, 3, [9, 11, 8, 10, 7, 12]),
    subtraction(30, 10, [15, 20, 10, 25]),
    addition(31, 3, [12, 9, 8, 10, 13, 11]),
  ],
  [
    addition(32, 3, [9, 13, 11, 8, 12, 10]),
    subtraction(28, 9, [19, 18, 21, 17]),
    addition(34, 3, [14, 11, 9, 10, 13, 12]),
  ],
  [
    addition(35, 3, [12, 10, 11, 14, 9, 13]),
    subtraction(36, 15, [25, 20, 22, 21]),
    addition(37, 3, [12, 15, 13, 10, 9, 14]),
  ],
  [
    addition(38, 3, [14, 11, 15, 12, 13, 10]),
    subtraction(40, 17, [27, 17, 23, 22]),
    addition(40, 3, [16, 12, 14, 11, 13, 15]),
  ],
];
