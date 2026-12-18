import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

test('локальная сверка источников DAIS UI', async t => {
  if (!process.env.CI && spawnSync('git', ['--version']).error?.code === 'ENOENT') {
    return t.skip('Для сверки документации нужен Git.');
  }
  // Временный репозиторий с собственными ссылками. У разработчика и в CI клон DAIS UI не нужен.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dais-docs-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const repo = path.join(dir, 'dais-ui');
  const project = path.join(dir, 'template');
  const script = path.join(project, 'scripts/check-design-docs.mjs');
  const source = path.join(project, 'docs/DESIGN_UPDATE.md');
  for (const folder of [repo, path.dirname(script), path.dirname(source)]) fs.mkdirSync(folder, { recursive: true });
  fs.copyFileSync(new URL('../scripts/check-design-docs.mjs', import.meta.url), script);
  // Даже при запуске из Git-хука индекс и ссылки должны создаваться только в тестовом клоне.
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')));
  const git = (...args) => execFileSync('git', ['-c', 'user.name=Test', '-c', 'user.email=test@example.com',
    '-c', 'core.hooksPath=disabled-hooks', ...args], { cwd: repo, encoding: 'utf8', env }).trim();
  const write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(repo, file)), { recursive: true });
    fs.writeFileSync(path.join(repo, file), text);
  };
  const snapshot = () => {
    git('add', '-f', 'packages');
    return git('commit-tree', git('write-tree'), '-m', 'fixture');
  };
  git('init', '--quiet', '--object-format=sha1');
  write('packages/docs/editorial-policy/words.mdx', 'Текст');
  write('packages/docs/design/guides/list.mdx', 'Список');
  const base = snapshot();
  write('packages/ui-kit/api/index.api.md', 'API');
  const release = snapshot();
  git('update-ref', 'refs/remotes/origin/main', release);
  write('packages/docs/design/organisms/Panel.mdx', 'Панель');
  const draft = snapshot();
  git('update-ref', 'refs/remotes/origin/docs/organisms-design-pages', draft);
  write('packages/docs/editorial-policy/words.mdx', 'Другая формулировка');
  write('packages/docs/design/guides/status-model.design.mdx', 'Статус');
  fs.unlinkSync(path.join(repo, 'packages/docs/design/guides/list.mdx'));
  const changed = snapshot();
  const pins = [
    `| \`daisforge/dais-ui\`, ветка \`develop\` | [\`${base.slice(0, 10)}\`](https://github.com/daisforge/dais-ui/tree/${base}/packages/docs) |`,
    `| Черновик [dais-ui #194](https://github.com/daisforge/dais-ui/pull/194) | \`${draft.slice(0, 10)}\` |`,
  ].join('\n');
  fs.writeFileSync(source, pins);
  const check = (status, ...args) => {
    const result = spawnSync(process.execPath, [script, ...args], { cwd: project, encoding: 'utf8', env });
    const report = result.stdout + result.stderr;
    assert.equal(result.status, status, report);
    return report;
  };

  await t.test('отдельно учитывает API и игнорирует незакоммиченные правки', () => {
    write('packages/docs/glossary.mdx', 'Локально');
    const report = check(0);
    assert.match(report, /Публичный API — 1/);
    assert.ok(report.includes(`${draft} → ${draft}`));
    assert.equal(fs.readFileSync(source, 'utf8'), pins);
    assert.equal(fs.readFileSync(path.join(repo, 'packages/docs/glossary.mdx'), 'utf8'), 'Локально');
  });
  await t.test('для добавленных, изменённых и удалённых файлов указывает нужные справочники', () => {
    const report = check(1, repo, changed);
    assert.match(report, /UX_TEXTS\.md — 1\nM\tpackages\/docs\/editorial-policy/);
    assert.match(report, /DESIGN\.md — 1\nD\tpackages\/docs\/design\/guides\/list/);
    assert.match(report, /DESIGN\.md и UX_TEXTS\.md — 1\nA\t.*status-model/);
    assert.match(report, /DESIGN\.md и COMPONENTS\.md — 1\nA\t.*Panel/);
  });
  await t.test('отдельно обнаруживает изменения в черновике', () => {
    const report = check(1, repo, release, changed);
    assert.ok(report.includes(`${draft} → ${changed}`));
    assert.doesNotMatch(report, /Panel\.mdx/);
  });
  await t.test('код 2 при неполной сверке имеет приоритет над изменениями', () => {
    const report = check(2, repo, changed, 'origin/missing');
    assert.match(report, /status-model/);
    assert.match(report, /origin\/missing/);
    assert.match(check(2, repo, 'origin/no-target'), /origin\/no-target/);
    assert.match(check(2, path.join(repo, 'packages')), /корневой каталог/);
  });
  await t.test('не пропускает расхождение SHA с подписью и отсутствие SHA черновика', () => {
    const wrong = base.startsWith('0') ? '1111111111' : '0000000000';
    fs.writeFileSync(source, pins.replace(base.slice(0, 10), wrong));
    assert.match(check(2), /Документация — Проверьте SHA/);
    fs.writeFileSync(source, pins.split('\n')[0]);
    assert.match(check(2), /Черновик #194 — Проверьте SHA/);
  });
});
