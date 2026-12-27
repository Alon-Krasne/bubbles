import { COMPANION_SPOT, HOME_ITEMS } from './shared/companion-home.mjs';

const SHOW_DURATION = 2400;
const COLORS = ['#ff5076', '#ffe452', '#14dbd4', '#bb75ff', '#ff914b', '#fffbe2'];
const COMPANION_FEET = 431;
const SUNGLASSES = '<svg viewBox="0 0 108 42" class="home-sunglasses" aria-hidden="true"><g fill="#382451" stroke="#fc5190" stroke-width="6" stroke-linejoin="round"><path d="M4 6Q22 2 48 8 Q48 41 24 37Q6 36 4 6ZM60 8Q84 2 104 6Q102 36 84 37Q60 40 60 8Z"/><path d="M47 14Q54 10 61 14" fill="none"/></g><path d="M17 23L29 11M74 24L86 12" stroke="white" stroke-linecap="round" stroke-width="5"/></svg>';

const clamp01 = value => Math.min(Math.max(value, 0), 1);
const prefersStill = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function createBrush(canvas) {
  const pen = canvas.getContext('2d');
  return {
    pen,
    dot(x, y, radius, color) {
      pen.fillStyle = color;
      pen.beginPath();
      pen.arc(x, y, Math.max(0, radius), 0, Math.PI * 2);
      pen.fill();
    },
    sparkle(x, y, radius, color) {
      pen.fillStyle = color;
      pen.beginPath();
      for (let point = 0; point < 8; point += 1) {
        const angle = point * Math.PI / 4;
        const reach = point % 2 ? radius * 0.28 : radius;
        pen.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
      }
      pen.closePath();
      pen.fill();
    },
    confetti(x, y, angle, color) {
      pen.save();
      pen.translate(x, y);
      pen.rotate(angle);
      pen.fillStyle = color;
      pen.beginPath();
      pen.roundRect(-5, -12, 10, 24, 5);
      pen.fill();
      pen.restore();
    },
  };
}

function animate(canvas, duration, draw, onEnd) {
  const startedAt = performance.now();
  let frame = 0;
  let running = true;
  const stop = () => {
    if (!running) return;
    running = false;
    cancelAnimationFrame(frame);
    canvas.remove();
    onEnd();
  };
  const step = now => {
    const time = Math.max(0, now - startedAt) / duration;
    if (time >= 1) {
      stop();
      return;
    }
    draw(time);
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return stop;
}

// Every show draws on a 1000 × 625 scene. `time` runs from 0 to 1.
const SHOWS = {
  companion({ brush, particles, moveCompanion, x }, { time, wave, bounce, sway }) {
    moveCompanion(0, -58 * bounce * wave, 12 * sway, 1 + 0.07 * wave);
    for (const { spread, speed, delay, color } of particles.slice(0, 18)) {
      const age = (time - delay * 0.4) * 1.6;
      if (age > 0 && age < 1) brush.sparkle(x + spread * 130, 300 - (90 + speed * 130) * age, 17 * Math.sin(Math.PI * age), color);
    }
  },
  shark({ brush, particles, moveCompanion, moveItem, x, y, width }, { time, sway }) {
    const ride = clamp01((time - 0.04) / 0.31) - clamp01((time - 0.66) / 0.32);
    const seated = ride * ride * (3 - 2 * ride);
    moveCompanion(
      (x - COMPANION_SPOT.x * 10) * seated,
      (y + width * 0.22 - COMPANION_FEET) * seated - 88 * Math.sin(ride * Math.PI),
      -14 * Math.sin(ride * Math.PI),
      1 - (1 - width * 0.0026) * seated,
    );
    moveItem(0, 0, sway * 2);
    for (const { spread, speed, delay } of particles.slice(0, 24)) {
      const age = (time - delay * 0.45) * 1.7;
      if (age <= 0 || age >= 1) continue;
      const bubbleX = x + Math.sign(spread) * (width * 0.2 + Math.abs(spread) * width * 0.21 + 35 * age);
      const bubbleY = y + 45 - 210 * age;
      const radius = (4 + 10 * speed) * Math.sin(Math.PI * age);
      brush.dot(bubbleX, bubbleY, radius, '#86eef790');
      brush.pen.strokeStyle = '#dcffff';
      brush.pen.lineWidth = 1.5;
      brush.pen.stroke();
      brush.dot(bubbleX - radius * 0.32, bubbleY - radius * 0.39, radius * 0.23, 'white');
    }
  },
  cactus({ brush, moveCompanion, moveItem, x, y, width }, { time, wave, bounce, sway }) {
    moveItem(0, -14 * bounce, 14 * sway);
    moveCompanion(12 * sway, -22 * bounce, -12 * sway);
    for (let index = 0; index < 12; index += 1) {
      const angle = index * Math.PI / 6 + time;
      brush.sparkle(x + Math.cos(angle) * width * 0.67, y + Math.sin(angle) * width * 0.58,
        (7 + 4 * Math.sin(index + time * 36)) * wave, COLORS[index % COLORS.length]);
    }
  },
  rocket({ brush, particles, moveCompanion, moveItem, x, y, width }, { time, wave }) {
    const flight = Math.sin(Math.PI * clamp01((time - 0.14) / 0.79)) ** 2;
    const lift = flight * (y + width);
    const drift = (x > 500 ? -1 : 1) * flight * 55;
    moveItem(drift, -lift, 4 * Math.sin(time * 70) * (1 - flight));
    moveCompanion(0, -40 * flight, -9 * flight);
    for (const { spread, speed, delay } of particles) {
      const age = (time * 4 + delay) % 1;
      const color = age > 0.56 ? '#fffbe889' : age > 0.25 ? '#ff8b25' : '#ffef72';
      brush.dot(x + drift + spread * age * 53, y - lift + width * 0.44 + age * 137 * flight,
        (5 + speed * 18) * (1 - age) * wave, color);
    }
  },
  volcano({ brush, particles, moveCompanion, moveItem, x, y, width }, { time, bounce, sway }) {
    moveItem(0, 0, sway * 4);
    moveCompanion(0, -24 * bounce, 6 * sway);
    for (const { spread, speed, delay, color } of particles) {
      const age = (time - delay * 0.35) * 1.65;
      if (age < 0 || age > 1) continue;
      brush.confetti(x + spread * 285 * age, y - width * 0.34 - (490 + speed * 430) * age + 1000 * age * age,
        age * 12 + spread * 4, color);
    }
  },
  octopus({ brush, moveCompanion, moveItem, x, y, width }, { time, wave, bounce, sway }) {
    moveItem(0, -9 * bounce, 6 * Math.sin(time * 50) * wave);
    moveCompanion(0, -33 * bounce, 10 * sway);
    for (let beat = 0; beat < 10; beat += 1) {
      const age = (time - beat * 0.07) * 3.5;
      if (age < 0 || age > 1) continue;
      const drum = beat % 3 - 1;
      brush.pen.strokeStyle = '#ffef98';
      brush.pen.lineWidth = 5 * (1 - age);
      brush.pen.beginPath();
      brush.pen.ellipse(x + drum * width * 0.28, y + width * 0.24, 8 + age * 38, 4 + age * 22, 0, 0, Math.PI * 2);
      brush.pen.stroke();
      brush.sparkle(x + drum * width * 0.33, y + width * 0.15 - age * 100, 14 * (1 - age), COLORS[beat % COLORS.length]);
    }
  },
  moon({ brush, particles, moveCompanion, moveItem, night }, { time, wave }) {
    night.style.opacity = String(wave);
    moveItem(0, -8 * wave, 9 * Math.sin(time * 14) * wave);
    moveCompanion(0, 0, 13 * wave);
    for (const { spread, speed, delay } of particles) {
      brush.sparkle(500 + 490 * spread, delay * 458, (4 + 5 * Math.sin(speed * 28 + time * 15)) * wave, '#fff6ac');
    }
    for (let index = 0; index < 3; index += 1) {
      const age = (time + index / 3) % 1;
      brush.pen.font = `bold ${19 + age * 18}px Rubik`;
      brush.pen.fillStyle = '#fffbe3';
      brush.pen.fillText('z', COMPANION_SPOT.x * 10 + 49 + 46 * age, 301 - age * 105);
    }
  },
};

export function playShow(scene, id, world, spot) {
  if (prefersStill()) return () => {};
  const companion = scene.querySelector('.home-companion');
  const body = companion.querySelector('.home-companion-body');
  const item = scene.querySelector(`.home-item[data-id="${id}"] .home-art`);
  const night = scene.querySelector('.home-night');
  const canvas = document.createElement('canvas');
  canvas.className = 'home-show';
  canvas.width = 1600;
  canvas.height = 1000;
  scene.append(canvas);
  const brush = createBrush(canvas);
  brush.pen.scale(1.6, 1.6);
  const move = node => (dx, dy, angle = 0, scale = 1) => {
    node.style.transform = `translate(calc(var(--scene-unit) * ${dx / 10}), calc(var(--scene-unit) * ${dy / 10})) rotate(${angle}deg) scale(${scale})`;
  };
  const stage = {
    brush, night,
    x: spot.x * 10,
    y: spot.y * 6.25,
    width: (HOME_ITEMS[id]?.[world] ?? COMPANION_SPOT).size * 10,
    particles: Array.from({ length: 48 }, (_, index) => ({
      spread: Math.random() * 2 - 1, speed: Math.random(), delay: Math.random(), color: COLORS[index % COLORS.length],
    })),
    moveCompanion: move(body),
    moveItem: item && move(item),
  };
  companion.classList.add('is-acting');
  if (id === 'cactus') body.insertAdjacentHTML('beforeend', SUNGLASSES);
  return animate(canvas, SHOW_DURATION, time => {
    brush.pen.clearRect(0, 0, 1000, 625);
    brush.pen.globalAlpha = Math.min(1, (1 - time) * 7);
    const wave = Math.sin(time * Math.PI);
    SHOWS[id](stage, {
      time, wave,
      bounce: Math.abs(Math.sin(time * Math.PI * 5)),
      sway: Math.sin(time * Math.PI * 8) * wave,
    });
  }, () => {
    companion.classList.remove('is-acting');
    body.querySelector('.home-sunglasses')?.remove();
    body.style.transform = '';
    if (item) item.style.transform = '';
    night.style.opacity = '';
  });
}

export function showerStars(container) {
  if (prefersStill()) return () => {};
  const canvas = document.createElement('canvas');
  canvas.className = 'home-star-shower';
  canvas.width = container.clientWidth;
  canvas.height = container.clientHeight;
  container.append(canvas);
  const brush = createBrush(canvas);
  const { width, height } = canvas;
  const stars = Array.from({ length: 60 }, (_, index) => ({
    x: Math.random() * width, delay: Math.random() * 0.45, size: 10 + Math.random() * 18, color: COLORS[index % COLORS.length],
  }));
  return animate(canvas, 1700, time => {
    brush.pen.clearRect(0, 0, width, height);
    for (const { x, delay, size, color } of stars) {
      const age = (time - delay) / 0.55;
      if (age > 0 && age < 1) brush.sparkle(x + Math.sin(age * 9 + x) * 14, age * height, size * (1 - age * 0.5), color);
    }
  }, () => {});
}
