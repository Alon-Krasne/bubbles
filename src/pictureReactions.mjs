function accents(shape, positions) {
  return positions.map(([x, y], index) =>
    `<g transform="translate(${x} ${y})" style="--delay:${index * 110}ms">${shape}</g>`
  ).join('');
}

const sparkle = '<path class="twinkle" fill="#fffdec" stroke="#ffbd43" d="M0 -10 Q1 -1 8 0 Q1 1 0 10 Q-1 1 -8 0 Q-1 -1 0 -10"/>';
const heart = '<path class="float-up" fill="#ff6582" stroke="white" d="M0 6 C-18 -6 -4 -12 0 -5 C4 -12 18 -6 0 6"/>';
const wheel = '<circle class="spin" r="8" stroke="#fff9de" stroke-width="2" stroke-dasharray="8 4.57" fill="none"/>';

export const pictureReactions = {
  cat: `<g class="butterfly">
    <path fill="#ffae34" stroke="#923e16" d="M0 0 C-14 -15 -17 1 -6 1 C-12 9 -1 9 0 0 M0 0 C14 -15 17 1 6 1 C12 9 1 9 0 0"/>
    <path stroke="#603623" stroke-width="2" stroke-linecap="round" d="M0 -3 V4"/>
  </g>`,
  panda: accents(heart, [[158,53],[38,75],[137,30]]),
  apple: accents('<ellipse class="drift" rx="3" ry="6" fill="#ff97ac" stroke="white"/>',
    [[44,26],[145,33],[65,12],[173,57],[95,24],[24,54]]),
  soup: accents('<path class="float-up" stroke="white" stroke-width="3" fill="none" stroke-linecap="round" d="M0 0 C10 -10 -11 -15 0 -27"/>',
    [[72,53],[108,44],[133,54]]),
  sun: Array.from({length: 12}, (_, i) =>
    `<g transform="rotate(${i * 30} 97 57)"><path class="ray" d="M97 21 V8" stroke="#ffbc20" stroke-width="3" stroke-linecap="round"/></g>`
  ).join(''),
  moon: accents(sparkle, [[48,39],[146,25],[34,82],[140,81],[113,50],[68,20]]),
  boat: accents('<path class="ripple" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" d="M-21 0 q5 -4 10 0 t10 0 t10 0 t10 0"/>',
    [[62,109],[122,121],[77,131],[157,101]]),
  bus: accents(wheel, [[40,108],[122,111]]) +
    accents('<circle class="puff" fill="#fff" stroke="#a8cbd4" r="5"/>', [[18,109],[13,101],[20,106]]),
  map: `<path class="route" fill="none" stroke="#ffda42" stroke-width="3" stroke-linecap="round" pathLength="1"
    d="M45 96 Q51 78 85 94 T111 87 C98 67 143 75 151 50"/>` + accents(sparkle, [[167,50]]),
  ruler: accents(sparkle, [[26,108],[55,95],[84,82],[113,69],[142,56],[171,43]]),
  medal: accents(sparkle, [[45,62],[135,106],[106,79],[151,48],[70,117]]),
  baseball: `<g class="bounce"><circle r="12" fill="#fffdf6" stroke="#bfa581"/>
    <path fill="none" stroke="#dc4944" stroke-width="2" stroke-dasharray="2 1" d="M-7 -9 Q2 0 -7 9 M7 -9 Q-2 0 7 9"/></g>`,
  umbrella: accents('<path class="rain" stroke="#439ed9" stroke-width="2" stroke-linecap="round" d="M0 0 l-2 7"/>',
    [[40,14],[156,12],[10,63],[78,4],[183,57],[28,33],[122,5],[196,29],[56,8],[172,22]]),
};
