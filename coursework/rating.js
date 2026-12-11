const params = new URLSearchParams(location.search);
const prefix = 'matryoshka:result:';
const reasons = { win: 'Все три игры пройдены!', time: 'Время вышло.', stop: 'Партия завершена.' };
const name = (params.get('name') || '').trim().slice(0, 32);
const score = Number(params.get('score'));
const reason = params.get('reason');
const id = params.get('id');
const records = [];
const clear = document.querySelector('#clear');
const resultKeys = () => Object.keys(localStorage).filter(key => key.startsWith(prefix));

if (
  name &&
  /^[\da-f]{32}$/i.test(id) &&
  Number.isSafeInteger(score) &&
  score >= 0 &&
  Object.hasOwn(reasons, reason)
) {
  records.push({ name, score, reason, stage: params.get('stage') });
  document.querySelector('#result').textContent =
    reasons[reason] + ' ' + name + ' | ' + score + ' б. | ' + params.get('stage');
}

try {
  if (records.length) localStorage.setItem(prefix + id, JSON.stringify(records[0]));
  const keys = resultKeys();
  clear.hidden = keys.length === 0;
  for (const key of keys) {
    try {
      records.push(JSON.parse(localStorage.getItem(key)));
    } catch {
      continue;
    }
  }
} catch {
  document.querySelector('#note').textContent =
    'Браузер ограничил доступ к сохранённым результатам.';
}

const best = new Map();
for (const row of records) {
  if (row && typeof row.name === 'string' && Number.isFinite(row.score))
    best.set(row.name, Math.max(best.get(row.name) ?? 0, row.score));
}

const body = document.querySelector('tbody');
[...best]
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ru'))
  .forEach(([name, score], i) => {
    const row = body.insertRow();
    for (const value of [i + 1, name, score]) row.insertCell().textContent = value;
  });

if (!best.size) {
  const cell = body.insertRow().insertCell();
  cell.colSpan = 3;
  cell.textContent = 'Пока нет сыгранных партий.';
}

clear.onclick = () => {
  if (!confirm('Удалить все сохранённые результаты игры?')) return;
  try {
    for (const key of resultKeys()) localStorage.removeItem(key);
    location.replace('rating.html');
  } catch {
    document.querySelector('#note').textContent = 'Не удалось очистить рейтинг.';
  }
};
