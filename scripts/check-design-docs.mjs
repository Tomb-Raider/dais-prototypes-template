/** Локальная сверка источников. Коды завершения описаны в docs/DESIGN_UPDATE.md. */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const [folder = '../dais-ui', target = 'origin/main', draft = 'origin/docs/organisms-design-pages'] = args;
const usage = 'npm run design:check -- [путь-к-dais-ui] [ветка-или-тег] [ветка-черновика]';

function git(...command) {
  // Запрещаем подгрузку объектов даже в частичном клоне.
  return execFileSync('git', ['-C', resolve(folder), '-c', 'core.quotepath=false', ...command], {
    encoding: 'utf8', stdio: 'pipe', env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '' },
  }).trimEnd();
}

function baseline(lines, isDraft) {
  const rows = lines.filter(line => isDraft
    ? /^\|\s*Черновик .*dais-ui #194\]/.test(line)
    : /^\|\s*`daisforge\/dais-ui`/.test(line));
  const version = rows[0]?.split('|')[2]?.trim();
  const sha = isDraft
    ? version?.match(/^`([a-f0-9]{7,40})`$/)?.[1]
    : version?.match(/^\[`[a-f0-9]{7,40}`\]\(https:\/\/github\.com\/daisforge\/dais-ui\/tree\/([a-f0-9]{40})\/packages\/docs\)$/)?.[1];
  if (rows.length !== 1 || !sha || !sha.startsWith(version.split('`')[1])) {
    throw new Error('Проверьте SHA в таблице «Точка отсчёта» файла docs/DESIGN_UPDATE.md.');
  }
  return sha;
}

function commit(ref) {
  try {
    const sha = git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}');
    if (git('cat-file', '-t', sha + ':packages/docs') === 'tree') return sha;
  } catch { /* Отсутствующий объект и неверная версия требуют ручной проверки. */ }
  throw new Error(`Проверьте, что в локальном клоне доступен коммит ${ref} с каталогом packages/docs.`);
}

function destination(file) {
  if (file.startsWith('packages/docs/editorial-policy/')) return 'UX_TEXTS.md';
  if (file === 'packages/docs/glossary.mdx' || /^packages\/docs\/design\/guides\/(status-model|empty-state-templates)/.test(file)) {
    return 'DESIGN.md и UX_TEXTS.md';
  }
  if (file.startsWith('packages/docs/design/guides/')) return 'DESIGN.md';
  if (file.startsWith('packages/docs/design/')) return 'DESIGN.md и COMPONENTS.md';
  return 'Прочие источники для ручной проверки';
}

function changes(from, to, path) {
  const diff = git('diff', '--no-color', '--no-ext-diff', '--no-textconv', '--no-renames', '--name-status', from, to, '--', path);
  return diff.split('\n').filter(Boolean);
}

function check(lines, ref, isDraft) {
  const pin = baseline(lines, isDraft);
  const from = commit(pin);
  if (!from.startsWith(pin)) throw new Error(`Ссылка ${pin} не соответствует SHA из таблицы.`);
  const to = commit(ref);
  console.log(`${from} → ${to}`);
  const files = changes(from, to, 'packages/docs');
  console.log(`Изменено файлов в packages/docs — ${files.length}`);
  const groups = Map.groupBy(files, entry => destination(entry.split('\t')[1]));
  for (const [doc, entries] of groups) console.log(`${doc} — ${entries.length}\n${entries.join('\n')}`);

  if (!isDraft) {
    console.log('\nОтдельно проверьте API и примеры в COMPONENTS.md');
    for (const [name, path] of [
      ['Публичный API', 'packages/ui-kit/api'],
      ['Storybook', 'packages/storybook/src/stories'],
      ['Навык', 'packages/storybook/static/skills/dais-prototypes'],
    ]) {
      const entries = changes(from, to, path);
      console.log(`${name} — ${entries.length}`);
      if (entries.length && entries.length <= 8) console.log(entries.join('\n'));
    }
  }
  return files.length;
}

function main() {
  if (args.includes('--help')) { console.log(usage); return 0; }
  if (args.length > 3 || args.some(arg => !arg || arg.startsWith('-'))) throw new Error(usage);
  const lines = readFileSync(new URL('../docs/DESIGN_UPDATE.md', import.meta.url), 'utf8').split(/\r?\n/);
  console.log(`Локальная сверка в ${resolve(folder)}. Проверьте свежесть ссылок Git.`);
  // Из подкаталога Git истолкует пути для diff относительно него и может скрыть изменения.
  if (git('rev-parse', '--show-prefix')) throw new Error('Укажите корневой каталог клона dais-ui.');
  let count = 0;
  let incomplete = false;
  for (const [name, ref, isDraft] of [['Документация', target, false], ['Черновик #194', draft, true]]) {
    console.log(`\n${name} · ${ref}`);
    try { count += check(lines, ref, isDraft); }
    catch (error) {
      console.error(`${name} — ${error.message}`);
      incomplete = true;
    }
  }
  if (count) console.log('\nСверьте изменения с решениями команды перед обновлением правил.');
  if (incomplete) return 2;
  return count ? 1 : 0;
}

try { process.exitCode = main(); }
catch (error) { console.error(error.message); process.exitCode = 2; }
