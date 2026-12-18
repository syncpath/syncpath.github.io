const params = new URLSearchParams(location.search);
const prefix = 'matryoshka:result:';
const achievementPrefix = 'matryoshka:achievement:';
const reasons = { win: 'Все три игры пройдены!', time: 'Время вышло.', stop: 'Партия завершена.' };
const achievements = {
  complete: ['Мастер матрёшек', 'Пройти все три игры'],
  double: ['Двойной улов', 'Поймать две или больше правильных матрёшек одним нажатием'],
  clean: ['Без ошибок', 'Пройти все игры без единого штрафа'],
  leader: ['Первое место', 'Возглавить рейтинг из пяти или более игроков'],
  speed: ['С запасом', 'Закончить раунд, сохранив хотя бы половину времени']
};
const name = (params.get('name') || '').trim().slice(0, 32);
const score = Number(params.get('score'));
const reason = params.get('reason');
const id = params.get('id');
const clear = document.querySelector('#clear');
const note = document.querySelector('#note');
if (location.protocol === 'file:') document.querySelector('.site-link').hidden = true;
const storageKeys = prefix => Object.keys(localStorage).filter(key => key.startsWith(prefix));

function readStorage(prefix) {
  try {
    return storageKeys(prefix)
      .map(key => {
        try {
          return JSON.parse(localStorage.getItem(key));
        } catch {
          return null;
        }
      })
      .filter(Boolean);
  } catch {
    note.textContent = 'Браузер ограничил доступ к сохранённым данным.';
    return [];
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    note.textContent = 'Браузер ограничил доступ к сохранённым данным.';
    return false;
  }
}

const records = readStorage(prefix);
if (
  name &&
  /^[\da-f]{32}$/i.test(id) &&
  Number.isSafeInteger(score) &&
  score >= 0 &&
  Object.hasOwn(reasons, reason)
) {
  const result = {
    id,
    name,
    score,
    reason,
    stage: params.get('stage'),
    achievements: (params.get('achievements') || '')
      .split(',')
      .filter(code => Object.hasOwn(achievements, code))
  };
  const alreadySaved = history.state?.resultId === id;
  if (!alreadySaved) {
    records.push(result);
    if (save(prefix + id, result)) history.replaceState({ resultId: id }, '');
  }
  if (!alreadySaved || records.some(row => row.id === id)) {
    document.querySelector('#result').textContent =
      reasons[reason] + ' ' + name + ' | ' + score + ' б. | ' + result.stage;
  }
}

const unlocked = new Map();
for (const item of readStorage(achievementPrefix)) {
  if (typeof item.name !== 'string' || !Object.hasOwn(achievements, item.code)) continue;
  if (!unlocked.has(item.name)) unlocked.set(item.name, new Set());
  unlocked.get(item.name).add(item.code);
}

function unlock(name, code) {
  if (!Object.hasOwn(achievements, code)) return;
  if (!unlocked.has(name)) unlocked.set(name, new Set());
  const earned = unlocked.get(name);
  if (earned.has(code)) return;
  earned.add(code);
  save(achievementPrefix + code + ':' + name, { name, code });
}

const best = new Map();
for (const row of records) {
  if (typeof row.name !== 'string' || !Number.isFinite(row.score)) continue;
  best.set(row.name, Math.max(best.get(row.name) ?? 0, row.score));
  if (row.reason === 'win') unlock(row.name, 'complete');
  if (Array.isArray(row.achievements)) {
    for (const code of row.achievements) unlock(row.name, code);
  }
}

const ranking = [...best].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ru'));
if (ranking.length >= 5) unlock(ranking[0][0], 'leader');
clear.hidden = !ranking.length && !unlocked.size;

const body = document.querySelector('tbody');
ranking.forEach(([name, score], i) => {
  const row = body.insertRow();
  for (const value of [i + 1, name, score]) row.insertCell().textContent = value;
});

if (!ranking.length) {
  const cell = body.insertRow().insertCell();
  cell.colSpan = 3;
  cell.textContent = 'Пока нет сыгранных партий.';
}

const playerSelect = document.querySelector('#achievement-player');
const players = new Set([...best.keys(), ...unlocked.keys()]);
for (const player of [...players].sort((a, b) => a.localeCompare(b, 'ru'))) {
  playerSelect.add(new Option(player, player));
}
if (!players.size) {
  playerSelect.add(new Option('Пока нет игроков', ''));
  playerSelect.disabled = true;
} else {
  playerSelect.value = players.has(name) ? name : ranking[0]?.[0] || playerSelect.options[0].value;
}

function showAchievements() {
  const earned = unlocked.get(playerSelect.value) || new Set();
  document.querySelector('#achievement-count').textContent = earned.size + '/' + Object.keys(achievements).length;
  const list = document.querySelector('#achievement-list');
  list.replaceChildren();
  for (const [code, [title, description]] of Object.entries(achievements)) {
    const item = document.createElement('li');
    const obtained = earned.has(code);
    item.classList.toggle('earned', obtained);
    item.innerHTML = '<strong></strong><span></span>';
    item.querySelector('strong').textContent = (obtained ? '✓ ' : '○ ') + title;
    item.querySelector('span').textContent = description;
    list.append(item);
  }
}
playerSelect.onchange = showAchievements;
showAchievements();

window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});

clear.onclick = () => {
  if (!confirm('Удалить рейтинг и все достижения игроков?')) return;
  try {
    for (const key of [...storageKeys(prefix), ...storageKeys(achievementPrefix)]) {
      localStorage.removeItem(key);
    }
    location.replace('rating.html');
  } catch {
    note.textContent = 'Не удалось очистить рейтинг.';
  }
};
