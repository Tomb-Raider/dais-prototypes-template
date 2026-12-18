import path from 'node:path';
import { readJson, writeLocalFile } from './lib.mjs';
import currentVersion from '../template-version.json' with { type: 'json' };

const source = 'https://raw.githubusercontent.com/daisforge/prototype-template/main/template-version.json';
const day = 24 * 60 * 60 * 1000;

function versionInfo(value) {
  if (!Number.isSafeInteger(value?.revision) || value.revision < 1) return null;
  return {
    revision: value.revision,
    summary: typeof value.summary === 'string' ? value.summary.slice(0, 300) : '',
  };
}

function fresh(record, time) {
  return Number.isSafeInteger(record?.checkedAt) && record.checkedAt <= time && time - record.checkedAt < day;
}

export function createUpdateCheck(current, { cacheFile, request = fetch, now = Date.now } = {}) {
  let cached;
  let pending;

  async function refresh(checkedAt) {
    let latest = null;
    try {
      const response = await request(source, { redirect: 'error', signal: AbortSignal.timeout(3000) });
      if (response.ok) latest = versionInfo(await response.json());
    } catch { /* Без сети повторяем проверку через сутки. */ }
    cached = { checkedAt, latest };
    if (cacheFile) {
      try { writeLocalFile(cacheFile, JSON.stringify(cached)); }
      catch { /* Если запись недоступна, остаётся кеш в памяти Vite. */ }
    }
  }

  async function check() {
    const time = now();
    if (cacheFile && !fresh(cached, time)) {
      try { cached = readJson(cacheFile); }
      catch { /* Повреждённый кеш заменим результатом проверки. */ }
    }
    if (!fresh(cached, time)) await refresh(time);
    // После обновления проекта сверяем сохранённый ответ с уже установленной версией.
    const latest = versionInfo(cached.latest);
    return {
      update: latest && latest.revision > current.revision ? latest : null,
      checkInMs: Math.max(1000, cached.checkedAt + day - now()),
    };
  }

  // Все вкладки одного сервера получают результат одной проверки.
  return () => pending ??= check().finally(() => { pending = undefined; });
}

export function templateVersion() {
  return {
    name: 'dais-template-version',
    configureServer(server) {
      const enabled = process.env.DAIS_CHECK_UPDATES !== '0';
      const check = createUpdateCheck(currentVersion, {
        cacheFile: path.join(server.config.root, '.local', 'template-update.json'),
      });
      server.middlewares.use('/__dais/version', async (req, res) => {
        if (req.method !== 'GET' || !/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(req.headers.host ?? '')) {
          res.writeHead(403).end();
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(enabled ? await check() : null));
      });
    },
  };
}
