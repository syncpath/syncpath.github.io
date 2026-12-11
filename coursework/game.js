const $ = selector => document.querySelector(selector);
const field = $('#field'),
  message = $('#message'),
  next = $('#next');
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
const houses = shuffled(['red', 'blue', 'green']);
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
  previousClue = '';
const stage = () => 'Игра ' + (level + 1) + '/3 | Раунд ' + (round + 1) + '/3';

function finish(reason) {
  if (finished) return;
  finished = true;
  stopDrag?.();
  clearInterval(reactionTimer);
  active = false;
  if (preview) {
    location.replace('index.html');
    return;
  }
  location.replace(
    'rating.html?' +
      new URLSearchParams({ id, name: player, score: points, reason, stage: stage() })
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
  const penalty = 2 * (level + 1);
  add(-penalty);
  message.textContent = text + ' Штраф ' + penalty + ' б.';
}

function won() {
  clearInterval(reactionTimer);
  add(10 * (level + 1));
  active = false;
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
  button.style.setProperty('--width', width + 'px');
  button.innerHTML =
    '<span class="shape"><img class="upper" draggable="false" alt=""><img class="lower" draggable="false" alt=""></span><span class="tag"></span>';
  button.querySelector('.upper').src = 'images/dolls/' + shawl + '-top.png';
  button.querySelector('.lower').src = 'images/dolls/' + skirt + '-bottom.png';
  button.querySelector('.tag').textContent = name;
  return button;
}

function react(preferSway) {
  if (!playing()) return;
  const sway = preferSway && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pieces = [...field.querySelectorAll('.piece:not(:disabled)')].filter(
    button => button.style.visibility !== 'hidden' && (sway || !button.classList.contains('bottom'))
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
  $('#rules').textContent =
    'Двойным кликом разверни перевёрнутую деталь. Затем двойными кликами выбери крышку №1 и низ №1. Вложи собранную в следующий низ и только потом накрой крышкой.';
  const parts = [],
    palette = shuffled(colors);
  let selected,
    busy = false;
  for (let size = 1; size <= 3; size++) {
    for (const kind of ['top', 'bottom']) {
      const button = doll(
        '',
        palette[size - 1],
        palette[size],
        54 + (size - 1) * 20 + round * 3,
        kind
      );
      const piece = { size, kind, button, filled: false, inverted: Math.random() < 0.3 };

      function label() {
        const part = { top: 'Крышка', bottom: 'Низ', whole: 'Матрёшка' }[piece.kind];
        button.querySelector('.tag').textContent =
          part +
          ' №' +
          size +
          (piece.filled && piece.kind === 'bottom' ? ' | внутри №' + (size - 1) : '');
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
          !dest.filled &&
          source.kind === 'whole' &&
          source.size + 1 === dest.size;
        const close =
          dest.kind === 'bottom' &&
          source.kind === 'top' &&
          source.size === dest.size &&
          (dest.size === 1 || dest.filled);
        if (!nest && !close) return mistake('Проверь номер и порядок вложения.');
        busy = true;
        const a = source.button.getBoundingClientRect(),
          b = dest.button.getBoundingClientRect();
        source.button.style.zIndex = 2;
        await source.button.animate(
          [
            { transform: 'translate(0,0)', opacity: 1 },
            {
              transform:
                'translate(' + (b.x - a.x) + 'px,' + (b.bottom - a.bottom - 20) + 'px) scale(.8)',
              opacity: 1,
              offset: 0.7
            },
            {
              transform:
                'translate(' + (b.x - a.x) + 'px,' + (b.bottom - a.bottom + 10) + 'px) scale(.25)',
              opacity: 0
            }
          ],
          { duration: 480, fill: 'forwards' }
        ).finished;
        if (!source.button.isConnected || !playing()) return;
        source.button.style.visibility = 'hidden';
        if (nest) dest.filled = true;
        if (close) {
          dest.kind = 'whole';
          dest.button.className = 'piece whole';
        }
        dest.label();
        add(3);
        busy = false;
        message.textContent = nest ? 'Матрёшка внутри. Накрой её крышкой.' : 'Матрёшка собрана!';
        if (close && dest.size === 3) won();
      }
      piece.label = label;
      button.ondblclick = use;
      button.onclick = event => {
        if (event.detail === 0) use();
      };
      parts.push(button);
    }
  }
  field.append(...shuffled(parts));
}

function search() {
  const clues = names.flatMap(name => colors.map(color => ({ name, color })));
  const target = pick(clues.filter(c => c.name + c.color !== previousClue));
  previousClue = target.name + target.color;
  $('#rules').textContent =
    'Поймай двух матрёшек по приметам. Имя — ' +
    target.name +
    ', цвет платка — ' +
    paints[target.color] +
    '.';
  let remaining = 2;
  const slots = shuffled(Array.from({ length: 8 }, (_, i) => i));
  const movers = slots.map((slot, i) => {
    const name = i < 3 ? target.name : pick(names.filter(n => n !== target.name));
    const color = i < 2 || i === 3 ? target.color : pick(colors.filter(c => c !== target.color));
    const button = doll(name, color, pick(colors), 49 + round * 3);
    button.setAttribute('aria-label', name + ', ' + paints[color] + ' платок');
    field.append(button);
    button.onclick = () => {
      if (!playing() || button.disabled) return;
      if (i >= 2) return mistake('Другая матрёшка.');
      button.disabled = true;
      button.classList.add('caught');
      add(6);
      if (--remaining === 0) won();
      else message.textContent = 'Есть! Осталась ещё одна.';
    };
    return {
      button,
      slot,
      x: Math.random(),
      y: Math.random(),
      tx: Math.random(),
      ty: Math.random()
    };
  });
  let last = performance.now();

  function move(now) {
    if (!active || movers[0].button.parentNode !== field) return;
    const cols = field.clientWidth < 600 ? 2 : 4;
    const w = field.clientWidth / cols,
      h = field.clientHeight / (8 / cols);
    const step = [35, 58, 86][round] * Math.min(0.1, (now - last) / 1000);
    for (const m of movers) {
      if (m.button.disabled) continue;
      const dx = Math.max(1, w - m.button.offsetWidth),
        dy = Math.max(1, h - m.button.offsetHeight);
      const distance = Math.hypot((m.tx - m.x) * dx, (m.ty - m.y) * dy);
      const ratio = Math.min(1, step / (distance || 1));
      m.x += (m.tx - m.x) * ratio;
      m.y += (m.ty - m.y) * ratio;
      if (distance <= step) {
        m.tx = Math.random();
        m.ty = Math.random();
      }
      m.button.style.transform =
        'translate(' +
        ((m.slot % cols) * w + m.x * dx) +
        'px,' +
        (Math.floor(m.slot / cols) * h + m.y * dy) +
        'px)';
    }
    last = now;
    requestAnimationFrame(move);
  }
  move(last);
}

function journey() {
  const goal = pick([2, 3, 4, 5]),
    name = pick(names);
  let size = pick([1, 2, 3, 4, 5, 6].filter(n => n !== goal));
  const bend = pick([-1, 1]) * (12 + Math.random() * 6),
    startY = 58 + Math.random() * 8;
  const left = 12,
    right = 83;
  const roadY = x => startY + bend * Math.sin(((x - left) / (right - left)) * Math.PI * 2);
  const trail = Array.from({ length: 101 }, (_, i) => {
    const x = left + ((right - left) * i) / 100;
    return x + ',' + roadY(x);
  }).join(' ');
  field.innerHTML =
    '<svg class="road" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline class="edge"/><polyline class="sand"/><polyline class="stitches"/></svg><img class="house" alt="Избушка"><div class="sizes"><button aria-label="Уменьшить">−</button><output></output><button aria-label="Увеличить">+</button></div>';
  for (const line of field.querySelectorAll('polyline')) line.setAttribute('points', trail);
  const house = field.querySelector('.house');
  house.src = 'images/houses/' + houses[round] + '.webp';
  house.style.left = right + '%';
  house.style.top = startY + '%';
  const button = doll(name, pick(colors), pick(colors), 55, 'whole', 'div');
  const handle = document.createElement('button');
  handle.className = 'drag-handle';
  handle.setAttribute('aria-label', 'Тянуть матрёшку по дорожке');
  field.append(button, handle);
  $('#rules').textContent =
    'Для входа нужен рост ' +
    goal +
    '. Подбери рост кнопками − и +. Когда кружок под матрёшкой станет зелёным, зажми его и веди по дорожке к двери. За сход с дорожки снимаются баллы.';
  let x = left,
    drag;

  function place() {
    for (const element of [button, handle]) {
      element.style.left = x + '%';
      element.style.top = roadY(x) + '%';
    }
    handle.disabled = size !== goal;
    button.style.setProperty('--width', 38 + (size - 1) * 7 + round * 3 + 'px');
    field.querySelector('output').textContent = 'Рост ' + size + ' / ' + goal;
  }
  field.querySelector('.sizes').onclick = event => {
    if (!playing() || drag || event.target.tagName !== 'BUTTON') return;
    size = Math.max(1, Math.min(6, size + (event.target.textContent === '+' ? 1 : -1)));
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
    const box = field.getBoundingClientRect();
    drag = {
      id: e.pointerId,
      events: new AbortController(),
      dx: e.clientX - box.left - (x * box.width) / 100,
      dy: e.clientY - box.top - (roadY(x) * box.height) / 100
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

  function follow(e) {
    if (!playing() || !drag || drag.id !== e.pointerId) return;
    const box = field.getBoundingClientRect();
    const px = ((e.clientX - box.left - drag.dx) * 100) / box.width;
    const py = ((e.clientY - box.top - drag.dy) * 100) / box.height;
    const targetX = Math.max(left, Math.min(right, px));
    const steps = Math.max(1, Math.ceil(Math.abs(targetX - x) / 2));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps,
        y = roadY(x) + (py - roadY(x)) * t;
      if (
        (Math.abs(y - roadY(x + (targetX - x) * t)) * box.height) / 100 > 17 ||
        (Math.abs(px - targetX) * box.width) / 100 > 19
      ) {
        release();
        x = left;
        place();
        mistake('Сход с дорожки. Попробуй ещё раз.');
        return;
      }
    }
    x = targetX;
    place();
    if (x >= right - 1) {
      release();
      add(9);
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
} else location.replace('index.html');
