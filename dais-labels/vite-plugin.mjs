/*
 * Метки DAIS для «Скопировать для Pixso», плагин Vite.
 *
 * Импорт @daisforge/ui и @daisforge/ui/components|formComponents|layouts/<Имя>
 * из кода прототипа ведёт в виртуальный модуль. Он отдаёт всё то же, что пакет,
 * но компоненты в тонкой обёртке runtime.mjs: она дописывает в разметку
 *   data-dais="Button" data-dais-props='{"view":"secondary","contentLeft":"IconDownload"}'
 * Пакет в node_modules не меняется, внутри библиотеки компоненты прежние.
 *
 * Подключение в vite.config.ts:
 *   import daisLabels from './dais-labels/vite-plugin.mjs';
 *   plugins: [daisLabels(), …], esbuild: { keepNames: true }
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildSpec, exportNames } from './spec.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PKG = '@daisforge/ui';
const ENTRY = /^@daisforge\/ui(?:\/(components|formComponents|layouts)\/([A-Za-z0-9_]+))?$/;
const CANVAS_ENTRY = '@daisforge/ui/components/TableCanvas';
const PREFIX = '\0dais-labels:';
const RUNTIME = 'virtual:dais-labels/runtime';
const SPEC = 'virtual:dais-labels/spec';
const J = JSON.stringify;

/* Обёртка компонента и его частей (ModalDF.Header …). Чистая: неиспользуемые
   компоненты по-прежнему выпадают из сборки */
const WRAP = 'function W(c, n) { const w = L(c, n, S[n]); if (w !== c) { Object.keys(S).forEach((k) => { if (k.indexOf(n + ".") === 0 && c[k.slice(n.length + 1)]) { try { w[k.slice(n.length + 1)] = L(c[k.slice(n.length + 1)], k, S[k]); } catch (e) {} } }); } return w; }\n';

function findPackage(from, name) {
  let dir = from;
  for (;;) {
    const p = path.join(dir, 'node_modules', name);
    if (fs.existsSync(path.join(p, 'package.json'))) { return fs.realpathSync(p); }
    const up = path.dirname(dir);
    if (up === dir) { return null; }
    dir = up;
  }
}

export default function daisLabels(options = {}) {
  let root = process.cwd();
  let logger = null;
  let state = null;

  function init() {
    if (state) { return state; }
    const daisDir = findPackage(root, PKG);
    if (!daisDir) { state = { off: true }; return state; }
    const sddsDir = findPackage(daisDir, '@salutejs/sdds-finai');
    const version = JSON.parse(fs.readFileSync(path.join(daisDir, 'package.json'), 'utf8')).version;
    const built = buildSpec({ daisDir, sddsDir, rootCheckFile: options.rootCheck || path.join(HERE, 'root-check.json') });
    state = Object.assign({ daisDir, version, entries: new Map() }, built);
    const wrapped = Object.values(built.spec).filter((s) => s.m === 'wrap').length;
    const msg = 'метки DAIS: @daisforge/ui ' + version + ', компонентов с меткой ' + Object.keys(built.spec).length +
      ' (обёрткой dais-label ' + wrapped + '), умолчаний sdds-finai ' + built.defaultsCount;
    if (logger) { logger.info(msg); } else { console.log(msg); }
    return state;
  }

  /* Точка входа пакета: файл и имена компонентов, которым нужна метка */
  function entry(source) {
    const m = source.match(ENTRY);
    if (!m) { return null; }
    const s = init();
    if (s.off) { return null; }
    if (s.entries.has(source)) { return s.entries.get(source); }
    const file = m[1] ? path.join(s.daisDir, m[1], m[2], 'index.mjs') : path.join(s.daisDir, 'index.mjs');
    let e = null;
    if (fs.existsSync(file)) {
      const all = exportNames(file);
      const names = all.filter((n) => s.spec[n]);
      if (names.length) { e = { file, all, names }; }
    }
    s.entries.set(source, e);
    return e;
  }

  return {
    name: 'dais-labels',
    enforce: 'pre',

    config(user) {
      root = path.resolve(user.root || process.cwd());
      const hasCanvas = !!findPackage(root, PKG);
      /* keepNames и при подготовке зависимостей в dev: по имени функции метка узнаёт иконку */
      return { optimizeDeps: Object.assign({ esbuildOptions: { keepNames: true } }, hasCanvas ? { include: [CANVAS_ENTRY] } : {}) };
    },

    configResolved(config) { root = config.root; logger = config.logger; },

    resolveId(source, importer, opts) {
      if (source === RUNTIME || source === SPEC) { return '\0' + source; }
      /* Поиск зависимостей при старте видит обычный импорт пакета */
      if (opts && opts.scan) { return null; }
      /* Свой модуль ведёт к настоящему пакету, внутри node_modules ничего не трогаем */
      if (!importer || importer.indexOf(PREFIX) === 0 || importer.indexOf('\0virtual:dais-labels') === 0) { return null; }
      if (/[\\/]node_modules[\\/]/.test(importer)) { return null; }
      if (!entry(source)) { return null; }
      return PREFIX + source;
    },

    load(id) {
      if (id === '\0' + RUNTIME) {
        return fs.readFileSync(path.join(HERE, 'runtime.mjs'), 'utf8')
          .replace('__DAIS_LABELS_VERSION__', '@daisforge/ui ' + init().version + ', метки плагином Vite');
      }
      if (id === '\0' + SPEC) { return 'export default ' + J(init().spec) + ';\n'; }
      if (id.indexOf(PREFIX) !== 0) { return null; }
      const source = id.slice(PREFIX.length);
      const e = entry(source);
      if (!e) { return 'export * from ' + J(source) + ';\n'; }
      let code = '/* Метки DAIS для «Скопировать для Pixso»: dais-labels/vite-plugin.mjs */\n' +
        'export * from ' + J(source) + ';\n' +
        'import * as O from ' + J(source) + ';\n' +
        'import { label as L, registerCanvas, registerSpec } from ' + J(RUNTIME) + ';\n' +
        'import S from ' + J(SPEC) + ';\n' +
        'registerSpec(S);\n';
      /* Элементы холста таблицы узнаются по самим функциям: в сборке их имена сжаты */
      if (e.all.indexOf('Canvas') >= 0) { code += 'registerCanvas(O.Canvas);\n'; }
      else if (e.names.indexOf('TableCanvas') >= 0) { code += 'import { Canvas as __DaisCanvas } from ' + J(CANVAS_ENTRY) + ';\nregisterCanvas(__DaisCanvas);\n'; }
      code += WRAP;
      e.names.forEach((n) => { code += 'export const ' + n + ' = /* @__PURE__ */ W(O.' + n + ', ' + J(n) + ');\n'; });
      return code;
    }
  };
}
