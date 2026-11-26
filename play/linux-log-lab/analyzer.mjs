const FIELD = /([A-Za-z][A-Za-z0-9_-]*)=(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|(\S+))/gy;
const REQUIRED = ['timestamp', 'level', 'service', 'host', 'event'];
const LEVELS = new Set(['debug', 'info', 'notice', 'warning', 'error', 'critical']);
const MAX_LINES = 1000;
const MAX_LENGTH = 200_000;

export const SAMPLE_LOGS = `timestamp=2026-11-25T09:14:02Z level=info service=web host=edge-01 event=request message="GET /projects 200"
timestamp=2026-11-25T09:14:05Z level=warning service=auth host=edge-02 event=login_failed user=demo message="Invalid password"
timestamp=2026-11-25T09:14:08Z level=error service=database host=db-01 event=connection_timeout message="Pool wait exceeded"
timestamp=2026-11-25T09:14:11Z level=info service=web host=edge-01 event=request message="GET /contact 200"
timestamp=2026-11-25T09:14:19Z level=warning service=auth host=edge-01 event=login_failed user=sample message="Unknown account"
timestamp=2026-11-25T09:14:25Z level=critical service=storage host=store-01 event=disk_threshold message="Synthetic threshold event"`;

function parseLine(line, lineNumber) {
  const fields = Object.create(null);
  let cursor = 0;
  while (cursor < line.length) {
    while (/\s/.test(line[cursor] ?? '')) cursor += 1;
    if (cursor >= line.length) break;
    FIELD.lastIndex = cursor;
    const match = FIELD.exec(line);
    if (!match || match.index !== cursor) {
      return { ok: false, line: lineNumber, reason: 'Malformed key=value field.' };
    }
    const [, key, doubleQuoted, singleQuoted, bare] = match;
    if (Object.hasOwn(fields, key)) return { ok: false, line: lineNumber, reason: `Duplicate field: ${key}.` };
    let value = doubleQuoted ?? singleQuoted ?? bare ?? '';
    if (doubleQuoted !== undefined) value = value.replace(/\\(["\\])/g, '$1');
    if (singleQuoted !== undefined) value = value.replace(/\\(['\\])/g, '$1');
    fields[key] = value;
    cursor = FIELD.lastIndex;
    if (cursor < line.length && !/\s/.test(line[cursor])) {
      return { ok: false, line: lineNumber, reason: 'Fields must be separated by whitespace.' };
    }
  }
  for (const key of REQUIRED) {
    if (!fields[key]) return { ok: false, line: lineNumber, reason: `Missing required field: ${key}.` };
  }
  if (!LEVELS.has(fields.level.toLowerCase())) return { ok: false, line: lineNumber, reason: `Unknown level: ${fields.level}.` };
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(fields.timestamp) || Number.isNaN(Date.parse(fields.timestamp))) {
    return { ok: false, line: lineNumber, reason: 'Timestamp must be an ISO-8601 date-time with a timezone.' };
  }
  return { ok: true, record: { ...fields, line: lineNumber, level: fields.level.toLowerCase() } };
}

export function analyzeLogs(input, filters = {}) {
  if (typeof input !== 'string') throw new TypeError('Log input must be text.');
  if (input.length > MAX_LENGTH) throw new RangeError(`Input exceeds ${MAX_LENGTH} characters.`);
  const lines = input.split(/\r?\n/);
  if (lines.length > MAX_LINES) throw new RangeError(`Input exceeds ${MAX_LINES} lines.`);
  const records = [];
  const invalid = [];
  lines.forEach((line, index) => {
    if (!line.trim()) return;
    const parsed = parseLine(line, index + 1);
    if (parsed.ok) records.push(parsed.record);
    else invalid.push(parsed);
  });
  const query = String(filters.query ?? '').trim().toLocaleLowerCase();
  const level = String(filters.level ?? '').toLowerCase();
  const service = String(filters.service ?? '').toLocaleLowerCase();
  const filtered = records.filter(record =>
    (!level || record.level === level) &&
    (!service || record.service.toLocaleLowerCase().includes(service)) &&
    (!query || Object.values(record).some(value => String(value).toLocaleLowerCase().includes(query)))
  );
  const byLevel = countBy(filtered, record => record.level);
  const byService = countBy(filtered, record => record.service);
  return {
    totalLines: lines.filter(line => line.trim()).length,
    validCount: records.length,
    invalid,
    filtered,
    byLevel,
    byService,
    failedLogins: filtered.filter(record => /login_failed|authentication_failed/i.test(record.event)).length,
  };
}

function countBy(records, keyOf) {
  const counts = Object.create(null);
  for (const record of records) counts[keyOf(record)] = (counts[keyOf(record)] ?? 0) + 1;
  return Object.entries(counts).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
