/**
 * Установка и восстановление проекта. Запуск: npm run setup
 * Для первого запуска из Storybook: npm run setup -- --client gigacode --skill <путь к SKILL.md>
 */
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import path from 'node:path';
import { homedir } from 'node:os';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';
import { checkGigaCodePrograms, requireNode, npm, root } from './lib.mjs';
import { gigaCodeProfile, writeAgentConfigs } from './write-agent-configs.mjs';
import { syncSkills } from './sync-skills.mjs';
import { dependenciesInstalled, installFingerprint, markInstalled, registerProject, writeLocalFile } from './workspace.mjs';

function takeSetupLock() {
  const file = path.join(root, '.local', 'setup.pid');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  try {
    fs.writeFileSync(file, String(process.pid), { flag: 'wx' });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    const owner = Number(fs.readFileSync(file, 'utf8'));
    if (!Number.isSafeInteger(owner) || owner <= 0) throw new Error('В этом проекте уже начинается настройка.');
    try {
      process.kill(owner, 0);
    } catch (probeError) {
      if (probeError.code !== 'ESRCH') throw probeError;
      fs.unlinkSync(file);
      fs.writeFileSync(file, String(process.pid), { flag: 'wx' });
      return file;
    }
    throw new Error('Дождитесь завершения уже запущенной настройки проекта.');
  }
  return file;
}

const skillFolders = { gigacode: '.gigacode', codex: '.agents', claude: '.claude' };

function registerPersonalSkill(target) {
  const source = fs.readFileSync(path.join(root, 'skills', 'dais-prototypes', 'SKILL.md'), 'utf8');
  const content = source.trimEnd() + '\n\n## Последняя настроенная папка\n\nЗапасной путь к локальному проекту: ' + JSON.stringify(root) + '\n';
  writeLocalFile(target, content);
  if (fs.readFileSync(target, 'utf8') !== content) throw new Error('Не удалось проверить ' + target);
  console.log(`✓ Пользовательский скилл обновлён: ${target}`);
}

export async function installDependencies(start = spawn) {
  const started = Date.now();
  console.log('Устанавливаем зависимости. Это может занять 10 минут или дольше в зависимости от компьютера и сети.');
  const args = ['ci', '--no-audit', '--no-fund'];
  // npm_execpath позволяет запускать npm без оболочки, в том числе из npm.cmd.
  const cli = process.env.npm_execpath;
  const windows = process.platform === 'win32';
  const child = cli
    ? start(process.execPath, [cli, ...args], { cwd: root, stdio: 'inherit' })
    : start(windows ? 'npm.cmd' : 'npm', args, { cwd: root, stdio: 'inherit', shell: windows });
  const timer = setInterval(() => {
    console.log(`Установка зависимостей продолжается. Прошло ${Math.floor((Date.now() - started) / 60000)} мин.`);
  }, 60000);
  try {
    const [code, signal] = await once(child, 'close');
    if (code !== 0) throw new Error(`Установка npm ci прервана (${signal ?? code}). Проверьте доступ к registry и повторите setup в той же папке.`);
    console.log(`✓ npm ci завершён за ${Math.round((Date.now() - started) / 1000)} с.`);
  } finally {
    clearInterval(timer);
  }
}

export async function setup({ client, skill, force, profileDir = homedir() } = {}) {
  if (client === 'gigacode') checkGigaCodePrograms();
  else requireNode();
  if ((client && !Object.hasOwn(skillFolders, client)) || (skill && !client)) {
    throw new Error('Для --skill укажите --client gigacode, codex или claude.');
  }
  const setupLock = takeSetupLock();
  const gigacodeDir = gigaCodeProfile(profileDir);
  try {
    if (client) {
      try {
        registerProject(root, profileDir);
      } catch (error) {
        console.warn(`○ Не удалось сохранить указатель проекта: ${error.message}. Папка проекта: ${root}`);
      }
      const clientDir = client === 'gigacode' ? gigacodeDir : path.join(profileDir, skillFolders[client]);
      const target = path.join(clientDir, 'skills', 'dais-prototypes', 'SKILL.md');
      try {
        registerPersonalSkill(target);
      } catch (error) {
        console.warn(`○ Обновление скилла в профиле не подтверждено: ${error.message}`);
        console.warn(`Разрешите запись в папку ${path.dirname(target)} и повторите из ${root}: npm run setup -- --client ${client}`);
        console.warn(`Для ручного обновления скопируйте ${path.join(root, 'skills', 'dais-prototypes', 'SKILL.md')} в ${target}`);
      }
    }

    const installRequired = force || !dependenciesInstalled(root);
    if (installRequired) {
      const fingerprint = installFingerprint(root);
      markInstalled(root, null);
      await installDependencies();
      npm(['run', 'doctor']);
      markInstalled(root, fingerprint);
    } else {
      console.log('✓ Зависимости уже установлены для этой ревизии lockfile.');
    }

    await writeAgentConfigs(root, { client, gigacodeDir });
    syncSkills(root);
    npm(['run', 'mcp:check']);
    console.log(`✓ Проект готов: ${root}`);
    console.log('Запустите npm run dev и откройте каталог прототипов по адресу из вывода Vite без # и имени примера. Для проверки MCP вызовите get_component(Button) в чате.');
    return { installed: installRequired };
  } finally {
    fs.rmSync(setupLock, { force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { values } = parseArgs({ options: {
      client: { type: 'string' },
      skill: { type: 'string' },
      force: { type: 'boolean' },
    } });
    await setup(values);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
