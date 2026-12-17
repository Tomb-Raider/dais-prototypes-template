import { readFileSync } from 'node:fs';

const source = 'https://raw.githubusercontent.com/daisforge/prototype-template/main/template-version.json';
const hour = 60 * 60 * 1000;

export function createUpdateCheck(current, request = fetch, now = Date.now) {
  let expires = 0;
  let cached;
  async function check() {
    try {
      const response = await request(source, { redirect: 'error', signal: AbortSignal.timeout(3000) });
      if (!response.ok) return null;
      const latest = await response.json();
      if (!Number.isSafeInteger(latest?.revision) || latest.revision <= current.revision) return null;
      return {
        revision: latest.revision,
        summary: typeof latest.summary === 'string' ? latest.summary.slice(0, 300) : '',
      };
    } catch {
      return null;
    }
  }
  return () => {
    if (!cached || now() >= expires) {
      expires = now() + hour;
      cached = check();
    }
    return cached;
  };
}

export function templateVersion() {
  return {
    name: 'dais-template-version',
    configureServer(server) {
      const enabled = process.env.DAIS_CHECK_UPDATES !== '0';
      const current = JSON.parse(readFileSync(new URL('../template-version.json', import.meta.url), 'utf8'));
      const check = createUpdateCheck(current);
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
