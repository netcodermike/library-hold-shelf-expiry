import { readFileSync } from 'node:fs'

const msPerDay = 86_400_000;
const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const statuses = ['due_today', 'expired', 'active', 'collected', 'collected_late', 'not_ready'];

function day(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    throw new Error('Dates must use YYYY-MM-DD.');
  }
  const date = new Date(text + 'T00:00:00Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== text) {
    throw new Error('Invalid calendar date: ' + text);
  }
  return date.getTime() / msPerDay;
}

function dateText(value) {
  const text = new Date(value * msPerDay).toISOString().split('T')[0];
  if (text.length !== 10) throw new Error('Calculated expiry falls outside the supported calendar.');
  return text;
}

function label(value, field) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(field + ' must be nonempty text.');
  return value.trim();
}

function analyze(data) {
  const asOf = day(data?.as_of);
  if (!Array.isArray(data.open_weekdays) || !data.open_weekdays.length ||
      data.open_weekdays.some(value => !weekdays.includes(value))) {
    throw new Error('Provide open weekdays using Sun, Mon, Tue, Wed, Thu, Fri, or Sat.');
  }
  if (!Array.isArray(data.closures) || !Array.isArray(data.holds)) {
    throw new Error('Provide closures and holds arrays.');
  }
  const openDays = new Set(data.open_weekdays.map(value => weekdays.indexOf(value)));
  const closures = new Set(data.closures.map(day));
  const holdDays = data.hold_open_days;
  if (!Number.isInteger(holdDays) || holdDays < 1 || holdDays > 366) {
    throw new Error('Hold days must be between 1 and 366.');
  }
  const expiryCache = new Map();
  function expiry(start) {
    if (expiryCache.has(start)) return expiryCache.get(start);
    let current = start;
    let remaining = holdDays;
    while (remaining) {
      current++;
      if (!closures.has(current) && openDays.has(new Date(current * msPerDay).getUTCDay())) remaining--;
    }
    expiryCache.set(start, current);
    return current;
  }
  const counts = Object.fromEntries(statuses.map(status => [status, 0]));
  const ids = new Set();
  const rows = data.holds.map(item => {
    const id = label(item?.id, 'Hold ID');
    const title = label(item.title, 'Title');
    if (ids.has(id)) throw new Error('Repeated hold ID: ' + id);
    ids.add(id);
    const start = day(item.ready_on);
    const picked = item.picked_up_on == null ? null : day(item.picked_up_on);
    if (picked !== null && (picked < start || picked > asOf)) {
      throw new Error('Pickup for ' + id + ' must be between readiness and the report date.');
    }
    const end = expiry(start);
    const status = picked !== null ? (picked > end ? 'collected_late' : 'collected')
      : asOf < start ? 'not_ready' : asOf > end ? 'expired' : asOf === end ? 'due_today' : 'active';
    counts[status]++;
    return {
      id, title, ready_on: item.ready_on, expires_on: dateText(end),
      picked_up_on: item.picked_up_on ?? null, status,
    };
  });
  rows.sort((a, b) => a.expires_on.localeCompare(b.expires_on) || a.id.localeCompare(b.id, 'en'));
  const next = rows.find(row => row.status === 'active')?.expires_on;
  return {
    next_expiry: next ? {
      date: next,
      ids: rows.filter(row => row.status === 'active' && row.expires_on === next).map(row => row.id),
    } : null,
    as_of: data.as_of, counts,
    due_today: rows.filter(row => row.status === 'due_today').map(row => row.id),
    expired: rows.filter(row => row.status === 'expired').map(row => row.id),
    holds: rows,
  };
}

try {
  if (process.argv.length !== 3) throw new Error('Usage: node app.mjs input.json')
  console.log(JSON.stringify(analyze(JSON.parse(readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, '')))))
} catch (error) {
  console.error(error.message)
  process.exitCode = 2
}
