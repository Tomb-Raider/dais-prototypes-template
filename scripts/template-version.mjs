import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { readJson, writeLocalFile } from './lib.mjs';
import currentVersion from '../template-version.json' with { type: 'json' };

const source = 'https://raw.githubusercontent.com/daisforge/prototype-template/main/template-version.json';
const interval = 48 * 60 * 60 * 1000;
const timeout = 3000;

function versionInfo(value) {
  if (!Number.isSafeInteger(value?.revision) || value.revision < 1) return null;
  return {
    revision: value.revision,
    summary: typeof value.summary === 'string' ? value.summary.slice(0, 300) : '',
  };
}

function fresh(record, time) {
  return Number.isSafeInteger(record?.checkedAt) && record.checkedAt <= time && time - record.checkedAt < interval;
}

// Агент и Vite могут запуститься одновременно в разных процессах.
async function acquireLock(file) {
  const lock = file + '.lock';
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const deadline = Date.now() + timeout + 1000;
  while (Date.now() < deadline) {
    try {
      fs.writeFileSync(lock, '', { flag: 'wx' });
      return () => fs.rmSync(lock, { force: true });
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const stat = fs.statSync(lock, { throwIfNoEntry: false });
      if (!stat) continue;
      // Если владелец завершился аварийно, не оставляем проверку заблокированной.
      if (Date.now() - stat.mtimeMs > 10_000) fs.rmSync(lock, { force: true });
      else await delay(80);
    }
  }
}

export function createUpdateCheck(current, { cacheFile, request = fetch, now = Date.now } = {}) {
  let cached;
  let pending;

  async function refresh(checkedAt) {
    let latest = null;
    try {
      const response = await request(source, { redirect: 'error', signal: AbortSignal.timeout(timeout) });
      if (response.ok) latest = versionInfo(await response.json());
    } catch { /* Без сети повторяем проверку через двое суток. */ }
    cached = { checkedAt, latest };
    if (cacheFile) {
      try { writeLocalFile(cacheFile, JSON.stringify(cached)); }
      catch { /* Если запись недоступна, остаётся кеш в памяти Vite. */ }
    }
  }

  function readCache() {
    try { return readJson(cacheFile); }
    catch { return undefined; }
  }

  async function refreshShared() {
    cached = readCache();
    if (fresh(cached, now())) return;
    let release;
    try {
      release = await acquireLock(cacheFile);
      // Пока ждали, второй процесс мог уже сохранить ответ.
      cached = readCache();
      if (release && !fresh(cached, now())) await refresh(now());
    } catch {
      // Без общей блокировки пропускаем внешний запрос.
      cached = { checkedAt: now(), latest: null };
    } finally {
      try { release?.(); } catch { /* Устаревшую блокировку снимет следующая проверка. */ }
    }
  }

  async function check() {
    if (!fresh(cached, now())) {
      if (cacheFile) await refreshShared();
      else await refresh(now());
    }
    // Владелец блокировки ещё занят. Вкладка через минуту перечитает локальный кеш.
    if (!fresh(cached, now())) return { update: null, checkInMs: 60_000 };
    // После обновления проекта сверяем сохранённый ответ с уже установленной версией.
    const latest = versionInfo(cached.latest);
    return {
      update: latest && latest.revision > current.revision ? latest : null,
      checkInMs: Math.max(1000, cached.checkedAt + interval - now()),
    };
  }

  // Все вкладки одного сервера получают результат одной проверки.
  return () => pending ??= check().finally(() => { pending = undefined; });
}

export function projectUpdateCheck(project) {
  if (process.env.DAIS_CHECK_UPDATES === '0') return async () => null;
  return createUpdateCheck(currentVersion, {
    cacheFile: path.join(project, '.local', 'template-update.json'),
  });
}

export function templateVersion() {
  return {
    name: 'dais-template-version',
    configureServer(server) {
      const check = projectUpdateCheck(server.config.root);
      server.middlewares.use('/__dais/version', async (req, res) => {
        if (req.method !== 'GET' || !/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(req.headers.host ?? '')) {
          res.writeHead(403).end();
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(await check()));
      });
    },
  };
}
