const $ = selector => document.querySelector(selector);
const field = $('#field'),
  message = $('#message'),
  next = $('#next');
if (location.protocol === 'file:') {
  const link = $('.site-link');
  link.href = '../index.html';
  link.textContent = 'В меню игры';
}
const params = new URLSearchParams(location.search);
const preview = params.get('preview') === '1';
const player = preview ? 'Режим преподавателя' : (params.get('name') || '').trim().slice(0, 32);
const levels = document.querySelectorAll('.levels li');
const names = ['Даша', 'Варя', 'Люба', 'Аня', 'Маша', 'Лида', 'Зоя', 'Нина'];
const greetings = ['Привет!', 'Доброго дня!', 'Рада тебя видеть!', 'У тебя получится!'];
const paints = {
  red: 'красный',
  blue: 'синий',
  green: 'зелёный',
  plum: 'сливовый',
  ochre: 'охристый'
};
const colors = Object.keys(paints);
const pick = items => items[Math.floor(Math.random() * items.length)];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const random = (min, max) => min + Math.random() * (max - min);

function shuffled(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const games = ['Собери семью', 'Найди по приметам', 'Дорога к избушке'];
const seconds = [
  [90, 75, 60],
  [45, 35, 25],
  [55, 45, 35]
];
const difficulties = [
  { name: 'Лёгкая', family: 3, crowd: 8, targets: 2, speed: 35, circle: 138, road: 56 },
  { name: 'Средняя', family: 4, crowd: 10, targets: 3, speed: 58, circle: 120, road: 48 },
  { name: 'Высокая', family: 5, crowd: 12, targets: 4, speed: 86, circle: 100, road: 40 }
];
const houses = shuffled(['red', 'blue', 'green']);
const earned = new Set();
const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), byte =>
  byte.toString(16).padStart(2, '0')
).join('');
let level = 0,
  round = 0,
  points = 0,
  roundStartPoints = 0,
  stopDrag,
  deadline,
  reactionTimer,
  active,
  finished = false,
  clean = true,
  previousClue = '';
const stage = () =>
  `Игра ${level + 1}/3 | Раунд ${round + 1}/3 | ${difficulties[round].name} сложность`;
const penalty = () => 2 * (level + 1) + round;

function finish(reason) {
  if (finished) return;
  finished = true;
  stopDrag?.();
  clearInterval(reactionTimer);
  active = false;
  document.onkeydown = null;
  if (preview) {
    location.replace('../index.html');
    return;
  }
  if (reason === 'win' && clean) earned.add('clean');
  location.replace(
    'rating.html?' +
      new URLSearchParams({
        id,
        name: player,
        score: points,
        reason,
        stage: stage(),
        achievements: [...earned].join(',')
      })
  );
}

function playing() {
  if (active && Date.now() >= deadline) finish('time');
  return active;
}

function add(amount) {
  points = Math.max(0, points + amount);
  $('#score').textContent = points + ' б.';
}

function mistake(text) {
  clean = false;
  add(-penalty());
  message.textContent = text + ' Штраф ' + penalty() + ' б.';
}

function won() {
  clearInterval(reactionTimer);
  if (deadline - Date.now() >= seconds[level][round] * 500) earned.add('speed');
  add(10 * (level + 1) + 5 * round);
  active = false;
  document.onkeydown = null;
  if (round === 2 && level === 2 && !preview) return finish('win');
  message.textContent = round === 2 ? 'Уровень пройден!' : 'Раунд пройден!';
  next.textContent = round === 2 ? 'Следующая игра' : 'Следующий раунд';
  next.hidden = round === 2 && level === 2;
  if (!next.hidden) next.focus();
}

next.onclick = () => {
  if (next.hidden || finished) return;
  if (++round === 3) {
    round = 0;
    level++;
  }
  start();
};

$('#retry').onclick = () => {
  if (finished || (active && !playing())) return;
  points = roundStartPoints;
  add(0);
  start();
};

$('#leave').onclick = () => {
  if (!active || playing()) finish('stop');
};

function doll(name, shawl, skirt, width, part = 'whole', tag = 'button') {
  const button = document.createElement(tag);
  button.className = 'piece ' + part;
  setDollSize(button, width);
  button.innerHTML = `
    <span class="shape">
      <img class="upper" draggable="false" alt="">
      <img class="lower" draggable="false" alt="">
    </span>
    <span class="tag"></span>`;
  button.querySelector('.upper').src = '../images/dolls/' + shawl + '-top.png';
  button.querySelector('.lower').src = '../images/dolls/' + skirt + '-bottom.png';
  button.querySelector('.tag').textContent = name;
  return button;
}

function setDollSize(button, width) {
  button.style.setProperty('--width', width + 'px');
  button.style.setProperty('--fit-width', width / 4.5 + 'cqh');
}

function react(preferSway) {
  if (!playing()) return;
  const sway = preferSway && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pieces = [...field.querySelectorAll('.piece:not(:disabled)')].filter(
    button => !button.classList.contains('caught') && button.style.visibility !== 'hidden' &&
      (sway || !button.classList.contains('bottom'))
  );
  const button = pick(pieces);
  if (!button) return;

  if (sway) {
    const shape = button.querySelector('.shape');
    shape.classList.add('sway');
    setTimeout(() => shape.classList.remove('sway'), 1000);
  } else {
    showSpeech(button, pick(greetings));
  }
}

function showSpeech(button, text) {
  const bubble = document.createElement('span');
  bubble.className = 'speech';
  bubble.textContent = text;
  field.append(bubble);
  const until = performance.now() + 2200;

  function position() {
    if (
      !active ||
      !bubble.isConnected ||
      button.disabled ||
      button.classList.contains('caught') ||
      button.style.visibility === 'hidden' ||
      performance.now() >= until
    ) {
      bubble.remove();
      return;
    }
    const bounds = field.getBoundingClientRect();
    const doll = button.getBoundingClientRect();
    const above = doll.top - bounds.top - field.clientTop - bubble.offsetHeight - 4;
    const center = doll.left - bounds.left + (doll.width - bubble.offsetWidth) / 2;
    bubble.style.left =
      Math.max(0, Math.min(center, field.clientWidth - bubble.offsetWidth)) + 'px';
    bubble.style.top = (above >= 0 ? above : doll.bottom - bounds.top - field.clientTop + 4) + 'px';
    requestAnimationFrame(position);
  }

  position();
}

function assembly() {
  const { family } = difficulties[round];
  field.style.setProperty('--columns', family);
  $('#rules').textContent =
    `Собери семью из ${family} матрёшек. Двойным кликом разверни деталь и выбери крышку и низ №1. ` +
    'Вложи собранную матрёшку в следующий низ, затем накрой крышкой.';
  const parts = [],
    palette = shuffled(colors);
  let selected,
    busy = false;
  for (let size = 1; size <= family; size++) {
    for (const kind of ['top', 'bottom']) {
      const button = doll(
        '',
        palette[size - 1],
        palette[size % palette.length],
        44 + ((size - 1) * 52) / (family - 1),
        kind
      );
      const piece = { size, kind, button, inside: 0, inverted: Math.random() < 0.25 + 0.15 * round };

      function label() {
        const part = { top: 'Крышка', bottom: 'Низ', whole: 'Матрёшка' }[piece.kind];
        const inside = piece.inside ? ' | внутри ' + piece.inside : '';
        button.querySelector('.tag').textContent = part + ' №' + size + inside;
        button.setAttribute(
          'aria-label',
          button.textContent + (piece.inverted ? ', перевёрнута' : '')
        );
        button.classList.toggle('inverted', piece.inverted);
      }
      label();

      async function use() {
        if (!playing() || busy) return;
        if (piece.inverted) {
          piece.inverted = false;
          label();
          message.textContent = 'Деталь развёрнута.';
          return;
        }
        if (!selected || selected === piece) {
          selected = selected ? null : piece;
          button.classList.toggle('chosen', !!selected);
          message.textContent = selected ? 'Теперь выбери вторую деталь.' : 'Выбор снят.';
          return;
        }
        let source = selected,
          dest = piece;
        if (source.kind === 'bottom') [source, dest] = [dest, source];
        selected.button.classList.remove('chosen');
        selected = null;
        const nest =
          dest.kind === 'bottom' &&
          !dest.inside &&
          source.kind === 'whole' &&
          source.size + 1 === dest.size;
        const close =
          dest.kind === 'bottom' &&
          source.kind === 'top' &&
          source.size === dest.size &&
          (dest.size === 1 || dest.inside);
        if (!nest && !close) return mistake('Проверь номер и порядок вложения.');
        busy = true;
        const sourceShape = source.button.querySelector('.shape');
        const destShape = dest.button.querySelector('.shape');
        const a = sourceShape.getBoundingClientRect();
        const b = destShape.getBoundingClientRect();
        const dx = b.left + b.width / 2 - a.left - a.width / 2;
        const dy = b.top + b.height / 2 - a.top - a.height / 2;
        source.button.style.zIndex = 2;
        await source.button.animate(
          [
            { transform: 'translate(0, 0)' },
            { transform: `translate(${dx}px, ${dy}px) scale(${nest ? 0.55 : 1})` }
          ],
          { duration: 450, fill: 'forwards' }
        ).finished;
        if (!source.button.isConnected || !playing()) return;
        source.button.style.visibility = 'hidden';
        if (nest) {
          dest.inside = source.inside + 1;
          const nested = sourceShape.cloneNode(true);
          nested.className = 'nested';
          destShape.append(nested);
        }
        if (close) {
          destShape.querySelector('.nested')?.remove();
          dest.kind = 'whole';
          dest.button.className = 'piece whole';
        }
        dest.label();
        add(3 + round);
        busy = false;
        message.textContent = nest ? 'Матрёшка внутри. Накрой её крышкой.' : 'Матрёшка собрана!';
        if (close && dest.size === family) won();
      }
      piece.label = label;
      let clickCount = 0;
      button.ondblclick = () => {
        if (clickCount <= 2) use();
      };
      button.onclick = event => {
        const repeatedPair =
          event.detail > 2 && event.detail % 2 === 0 && clickCount === event.detail - 1;
        clickCount = event.detail;
        if (clickCount === 0 || repeatedPair) use();
      };
      parts.push(button);
    }
  }
  field.append(...shuffled(parts));
}

function search() {
  const difficulty = difficulties[round];
  const clues = names.flatMap(name => colors.map(color => ({ name, color })));
  const target = pick(clues.filter(c => c.name + c.color !== previousClue));
  previousClue = target.name + target.color;
  $('#rules').textContent =
    `Поймай ${difficulty.targets} из ${difficulty.crowd} матрёшек: имя — ${target.name}, цвет платка — ${paints[target.color]}. ` +
    'Стрелками двигай круг, пробелом выбирай всех матрёшек, чей центр внутри круга.';

  let remaining = difficulty.targets;
  const movers = Array.from({ length: difficulty.crowd }, (_, i) => {
    const correct = i < difficulty.targets;
    const sameName = correct || i % 2 === 0;
    const name = sameName ? target.name : pick(names.filter(n => n !== target.name));
    const color = correct || !sameName ? target.color : pick(colors.filter(c => c !== target.color));
    const button = doll(name, color, pick(colors), 49 + round * 3, 'whole', 'div');
    button.setAttribute('aria-label', name + ', ' + paints[color] + ' платок');
    return {
      button,
      correct,
      x: Math.random(),
      y: Math.random(),
      tx: Math.random(),
      ty: Math.random()
    };
  });
  field.append(...movers.map(m => m.button));

  const circle = document.createElement('div');
  circle.className = 'catch-circle';
  circle.style.setProperty('--diameter', difficulty.circle + 'px');
  circle.style.setProperty('--fit-diameter', (46 - 6 * round) + 'cqh');
  circle.setAttribute('aria-label', 'Круг захвата');
  field.append(circle);
  let cx = field.clientWidth / 2;
  let cy = field.clientHeight / 2;

  function placeCircle() {
    const radius = circle.offsetWidth / 2;
    cx = clamp(cx, radius, field.clientWidth - radius);
    cy = clamp(cy, radius, field.clientHeight - radius);
    circle.style.left = cx + 'px';
    circle.style.top = cy + 'px';
  }

  function inCircle(m) {
    if (m.button.classList.contains('caught')) return false;
    const shape = m.button.querySelector('.shape').getBoundingClientRect();
    const box = circle.getBoundingClientRect();
    const dx = shape.left + shape.width / 2 - box.left - box.width / 2;
    const dy = shape.top + shape.height / 2 - box.top - box.height / 2;
    return Math.hypot(dx, dy) <= box.width / 2;
  }

  document.onkeydown = event => {
    const directions = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1]
    };
    const direction = directions[event.key];
    if (!active || (!direction && event.code !== 'Space')) return;
    event.preventDefault();
    if (!playing()) return;
    if (direction) {
      cx += direction[0] * 24;
      cy += direction[1] * 24;
      placeCircle();
      return;
    }
    if (event.repeat) return;

    const selected = movers.filter(inCircle);
    let correct = 0;
    let wrong = 0;
    for (const m of selected) {
      if (m.correct) {
        m.button.classList.add('caught');
        correct++;
      } else {
        wrong++;
      }
    }
    remaining -= correct;
    if (correct >= 2) earned.add('double');
    if (wrong) clean = false;
    add(correct * (6 + 2 * round) - wrong * penalty());
    if (!remaining) {
      won();
      if (wrong) message.textContent += ' Ошибок: ' + wrong;
      return;
    }
    message.textContent = selected.length
      ? `Верно: ${correct} | Ошибок: ${wrong} | Осталось: ${remaining}`
      : 'В круге пока никого нет.';
  };

  let last = performance.now();
  function move(now) {
    if (!active || !circle.isConnected) return;
    const step = difficulty.speed * Math.min(0.1, (now - last) / 1000);
    for (const m of movers) {
      if (m.button.classList.contains('caught')) continue;
      const w = Math.max(1, field.clientWidth - m.button.offsetWidth);
      const h = Math.max(1, field.clientHeight - m.button.offsetHeight);
      const dx = (m.tx - m.x) * w;
      const dy = (m.ty - m.y) * h;
      const distance = Math.hypot(dx, dy);
      const ratio = Math.min(1, step / (distance || 1));
      m.x += (m.tx - m.x) * ratio;
      m.y += (m.ty - m.y) * ratio;
      if (distance <= step) {
        m.tx = Math.random();
        m.ty = Math.random();
      }
      m.button.style.transform = `translate(${m.x * w}px, ${m.y * h}px)`;
    }
    placeCircle();
    for (const m of movers) m.button.classList.toggle('in-circle', inCircle(m));
    last = now;
    requestAnimationFrame(move);
  }

  move(last);
}

function randomRoad(left, right) {
  const count = 2 + round * 2 + pick([0, 1]);
  const points = [{ x: left, y: random(62, 70) }];
  let high = Math.random() < 0.5;
  for (let i = 1; i <= count; i++) {
    const x = left + (right - left) * (i + random(-0.25, 0.25)) / (count + 1);
    points.push({ x, y: high ? random(53, 59) : random(69, 74) });
    high = !high;
  }
  points.push({ x: right, y: random(62, 70) });

  return x => {
    const end = points.findIndex(p => p.x >= x && p.x > left);
    const a = points[end - 1];
    const b = points[end];
    const t = (x - a.x) / (b.x - a.x);
    return a.y + (b.y - a.y) * (t * t * (3 - 2 * t));
  };
}

function journey() {
  const goal = pick([2, 3, 4, 5]),
    name = pick(names);
  let size = pick([1, 2, 3, 4, 5, 6].filter(n => n !== goal));
  const left = pick([10, 12, 14]);
  const right = pick([80, 83, 86]);
  const roadY = randomRoad(left, right);
  const roadWidth = difficulties[round].road;
  field.style.setProperty('--road-width', roadWidth + 'px');
  const trail = Array.from({ length: 101 }, (_, i) => {
    const x = left + ((right - left) * i) / 100;
    return { x, y: roadY(x) };
  });
  field.innerHTML = `
    <svg class="road" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polyline class="edge"/>
      <polyline class="sand"/>
      <polyline class="stitches"/>
    </svg>
    <img class="house" alt="Избушка">
    <div class="sizes">
      <button aria-label="Уменьшить">−</button><output></output>
      <button aria-label="Увеличить">+</button>
    </div>`;
  const road = field.querySelector('.road');
  const path = trail.map(p => p.x + ',' + p.y).join(' ');
  for (const line of road.querySelectorAll('polyline')) line.setAttribute('points', path);
  const house = field.querySelector('.house');
  house.src = '../images/houses/' + houses[round] + '.webp';
  house.style.left = right + '%';
  house.style.top = roadY(right) + '%';
  const button = doll(name, pick(colors), pick(colors), 55, 'whole', 'div');
  const handle = document.createElement('button');
  handle.className = 'drag-handle';
  handle.setAttribute('aria-label', 'Тянуть матрёшку по дорожке');
  field.append(button, handle);
  $('#rules').textContent =
    `Подбери рост ${goal} кнопками − и +. Зажми зелёный кружок и веди по дорожке к двери. ` +
    'За сход с дорожки снимаются баллы.';
  let x = left,
    drag;

  function place() {
    for (const element of [button, handle]) {
      element.style.left = x + '%';
      element.style.top = roadY(x) + '%';
    }
    handle.disabled = size !== goal;
    setDollSize(button, 38 + (size - 1) * 7 + round * 3);
    field.querySelector('output').textContent = 'Рост ' + size + ' / ' + goal;
  }
  field.querySelector('.sizes').onclick = event => {
    if (!playing() || drag || event.target.tagName !== 'BUTTON') return;
    size = clamp(size + (event.target.textContent === '+' ? 1 : -1), 1, 6);
    place();
  };

  function release() {
    const pointer = drag.id;
    drag.events.abort();
    drag = null;
    stopDrag = undefined;
    if (handle.hasPointerCapture(pointer)) handle.releasePointerCapture(pointer);
  }
  handle.onpointerdown = e => {
    if (!playing() || handle.disabled || drag || e.button !== 0) return;
    e.preventDefault();
    drag = {
      id: e.pointerId,
      events: new AbortController(),
      lastX: e.clientX,
      lastY: e.clientY
    };
    const options = { signal: drag.events.signal };
    window.addEventListener('pointermove', follow, options);
    window.addEventListener(
      'pointerup',
      event => {
        if (event.pointerId !== drag.id) return;
        follow(event);
        if (drag) release();
      },
      options
    );
    window.addEventListener(
      'pointercancel',
      event => {
        if (event.pointerId === drag.id) release();
      },
      options
    );
    window.addEventListener('blur', release, options);
    stopDrag = release;
    handle.setPointerCapture(e.pointerId);
  };

  function nearestPoint(px, py, box) {
    let closest = { x: left, distance: Infinity };
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1];
      const b = trail[i];
      const ax = box.left + (a.x * box.width) / 100;
      const ay = box.top + (a.y * box.height) / 100;
      const dx = ((b.x - a.x) * box.width) / 100;
      const dy = ((b.y - a.y) * box.height) / 100;
      const t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1);
      const distance = Math.hypot(px - ax - t * dx, py - ay - t * dy);
      if (distance < closest.distance) closest = { x: a.x + (b.x - a.x) * t, distance };
    }
    return closest;
  }

  function follow(e) {
    if (!playing() || !drag || drag.id !== e.pointerId) return;
    const box = road.getBoundingClientRect();
    const dx = e.clientX - drag.lastX;
    const dy = e.clientY - drag.lastY;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 24));
    const tolerance = roadWidth / 2 + 5;
    let position;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      position = nearestPoint(drag.lastX + dx * t, drag.lastY + dy * t, box);
      if (position.distance > tolerance) {
        release();
        x = left;
        place();
        mistake('Сход с дорожки. Попробуй ещё раз.');
        return;
      }
    }
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    x = position.x;
    place();
    if (x >= right - 1) {
      release();
      add(9 + 3 * round);
      won();
    }
  }
  place();
}

function clock() {
  if (playing()) $('#timer').textContent = Math.ceil((deadline - Date.now()) / 1000) + ' с';
}

function start() {
  clearInterval(reactionTimer);
  document.onkeydown = null;
  stopDrag?.();
  roundStartPoints = points;
  field.replaceChildren();
  field.dataset.game = ['assemble', 'find', 'grow'][level];
  next.hidden = true;
  message.textContent = '';
  levels.forEach((item, index) => {
    const label = preview ? item.firstElementChild : item;
    if (index === level) label.setAttribute('aria-current', 'step');
    else label.removeAttribute('aria-current');
  });
  $('#stage').textContent = stage();
  $('#title').textContent = games[level];
  active = true;
  deadline = Date.now() + seconds[level][round] * 1000;
  [assembly, search, journey][level]();
  let swayNext = false;
  reactionTimer = setInterval(() => {
    react(level === 0 ? swayNext : Math.random() < 0.5);
    swayNext = !swayNext;
  }, 5000);
  clock();
}

if (preview) {
  levels.forEach((item, index) => {
    const button = document.createElement('button');
    button.textContent = item.textContent;
    button.onclick = () => {
      if (finished) return;
      level = index;
      round = 0;
      points = 0;
      add(0);
      start();
    };
    item.replaceChildren(button);
  });
}

if (player) {
  $('#player').textContent = player;
  add(0);
  start();
  setInterval(clock, 150);
} else location.replace('../index.html');
