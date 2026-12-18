/** Подсказки по исходникам экрана. Проверка не исполняет модули и не заменяет просмотр в браузере. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { root } from './lib.mjs';
import { validSlug } from './prototypes.mjs';

const hints = {
  input: 'Для поля проверьте TextField, для поиска — TextFieldSearch.',
  file: 'Для выбора файла проверьте Dropzone или Attach.',
  checkbox: 'Для флажка проверьте Checkbox.',
  radio: 'Для выбора варианта проверьте Radiobox.',
  number: 'Для числового значения проверьте NumberFormat.',
  date: 'Для даты проверьте DatePicker.',
  select: 'Для выбора значения проверьте Select или Combobox.',
  textarea: 'Для многострочного ввода проверьте TextArea.',
  button: 'Для действия проверьте Button или IconButton, для пункта списка — List и ListItem.',
  tabs: 'Вкладки на кнопках. Для разделов проверьте Tabs и TabItem, для фильтров — SegmentGroup.',
  segment: 'Задайте каждому SegmentItem и FiltersActions.SegmentItem view="secondary" для белого выбора, если в задаче не указан другой вид.',
  table: 'Для таблицы или ряда кнопок со столбцами проверьте TableCanvas.',
  panel: 'Для навигации со списком проверьте LeftPanel с Widget и List.',
  back: 'У PageTitle видна стрелка без onBackClick. Проверьте возврат по клику.',
  status: 'Для статуса в PageTitle проверьте Badge в titleSlot и appearance="transparent".',
  footer: 'Проверьте действия Widget.Footer. Передайте кнопки в rightBlock через <Flow mainAxisGap={s.x4}> с интервалом 8 px. Основная кнопка справа.',
  notification: 'Проверьте кнопки справа внизу сразу после сохранения. Для отступа 110 px укажите defaultNotificationArgs={{ style: { marginBottom: actionPanelNotificationMargin } }} из recipes/blocks.',
  handler: 'Пустой обработчик действия. Проверьте результат клика и закрытие панели.',
  emoji: 'Эмодзи в интерфейсе. Для иллюстрации проверьте EmptyState, для значка — @daisforge/ui/icons.',
  color: 'Цвет задан вручную. Проверьте токены @daisforge/ui/tokens.',
};
const emoji = /\p{Emoji_Presentation}|\p{Extended_Pictographic}\uFE0F/u;
const color = /#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})\b|\b(?:rgb|hsl)a?\(\s*[.\d]/i;
const styleKey = /^(?:color|background(?:Color|Image)?|border(?:Color|Top|Right|Bottom|Left)?|outline|boxShadow|textShadow|fill|stroke)$/;

function inspectStyles(css, offset, warn) {
  const clean = css.replace(/\/\*[\s\S]*?\*\/|url\([^)]*\)/gi, part => ' '.repeat(part.length));
  for (const match of clean.matchAll(/\b(?:color|background|border|outline|shadow|fill|stroke)(?:-[a-z-]+)?\s*:[^;]*/gi)) {
    const index = match[0].search(color);
    if (index >= 0) warn('color', offset + match.index + index);
  }
}

function inspectModule(source, components, follow, warn, layout) {
  const dais = new Map(), styled = new Set(), css = new Set(), native = new Map();
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) continue;
    const from = statement.moduleSpecifier?.text;
    const clause = statement.importClause;
    const bindings = clause?.namedBindings ?? statement.exportClause;
    if (!from || statement.isTypeOnly || clause?.isTypeOnly) continue;
    if (!clause?.name && bindings?.elements?.length && bindings.elements.every(item => item.isTypeOnly)) continue;
    follow(from);
    if (!clause) continue;
    if (from === 'styled-components' && clause?.name) styled.add(clause.name.text);
    if (!bindings) continue;
    const ui = from === '@daisforge/ui' || from.startsWith('@daisforge/ui/');
    if (ts.isNamespaceImport(bindings)) {
      if (ui) dais.set(bindings.name.text, '');
      continue;
    }
    for (const entry of bindings.elements) {
      const local = entry.name.text, original = entry.propertyName?.text ?? local;
      if (ui && !entry.isTypeOnly) dais.set(local, original);
      if (from === 'styled-components' && original === 'styled') styled.add(local);
      if (from === 'styled-components' && original === 'css') css.add(local);
    }
  }

  function daisName(name) {
    const [base, ...parts] = name.split('.');
    return dais.has(base) && [dais.get(base), ...parts].filter(Boolean).join('.');
  }

  function inside(node, component) {
    for (let parent = node.parent; parent; parent = parent.parent) {
      const tag = ts.isJsxElement(parent) ? parent.openingElement : parent;
      if ((ts.isJsxSelfClosingElement(tag) || ts.isJsxOpeningElement(tag)) &&
          daisName(tag.tagName.getText(source)) === component) return true;
    }
    return false;
  }

  // Учитываем и styled.input, и styled(List), даже если переменные объявлены ниже JSX.
  function collect(node) {
    if (ts.isTaggedTemplateExpression(node)) {
      const [base, tag] = node.tag.getText(source).split(/[.(]/);
      if (styled.has(base) || css.has(base)) {
        inspectStyles(node.template.getText(source).slice(1, -1), node.template.getStart(source) + 1, warn);
        if (styled.has(base) && ts.isVariableDeclaration(node.parent)) {
          const alias = node.parent.name.getText(source);
          const target = ts.isCallExpression(node.tag) && node.tag.arguments[0];
          const component = target && daisName(target.getText(source));
          if (component) dais.set(alias, component);
          else native.set(alias, tag?.replace(/['")]/g, ''));
        }
      }
    }
    ts.forEachChild(node, collect);
  }
  collect(source);

  // Фрагменты и условия не создают контейнер. У Widget.Footer нет собственного зазора между кнопками.
  function ungroupedButtons(node) {
    if (ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node)) {
      const tag = ts.isJsxElement(node) ? node.openingElement : node;
      const name = daisName(tag.tagName.getText(source));
      if (name === 'Button') return 1;
      if (name !== 'Flow' || tag.attributes.properties.some(a =>
        ts.isJsxSpreadAttribute(a) || ['mainAxisGap', 'style', 'className'].includes(a.name.text))) return 0;
    }
    if (ts.isConditionalExpression(node)) {
      return Math.max(ungroupedButtons(node.whenTrue), ungroupedButtons(node.whenFalse));
    }
    let count = 0;
    ts.forEachChild(node, child => { count += ungroupedButtons(child); });
    return count;
  }

  function visit(node) {
    const report = code => warn(code, node.getStart(source));
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const name = node.tagName.getText(source);
      const component = daisName(name);
      if (component) components.add(component);
      const attrs = node.attributes.properties.filter(ts.isJsxAttribute);
      const attr = key => attrs.find(a => a.name.text === key);
      const value = key => {
        const init = attr(key)?.initializer;
        return init && ts.isJsxExpression(init) ? init.expression?.text : init?.text;
      };
      const tag = value('as') ?? native.get(name) ?? name;
      const role = value('role');
      const back = attr('showBackButton');
      const spread = node.attributes.properties.some(ts.isJsxSpreadAttribute);
      if (component === 'SegmentItem' || component === 'FiltersActions.SegmentItem') {
        const view = attr('view')?.initializer;
        const literal = view && ts.isJsxExpression(view) ? view.expression : view;
        if ((!view && !spread) || (literal && ts.isStringLiteralLike(literal) && literal.text !== 'secondary')) {
          report('segment');
        }
      }
      if (component === 'PageTitle' && back && (!back.initializer ||
          back.initializer.expression?.kind === ts.SyntaxKind.TrueKeyword) &&
          !attr('onBackClick') && !spread) report('back');
      if (['span', 'div'].includes(tag) && /Status(Badge)?$/.test(name) && inside(node, 'PageTitle')) report('status');
      if (component === 'Button' && inside(node, 'Widget.Footer')) layout.footerActions = true;
      if (component === 'Widget.Footer') {
        const right = attr('rightBlock')?.initializer;
        const children = ts.isJsxOpeningElement(node) ? node.parent.children : [];
        if (children.some(ungroupedButtons) || (right && ungroupedButtons(right) > 1)) report('footer');
      }
      if (name === 'ActionBotPanel') layout.panel = true;
      if (component === 'NotificationsProvider') {
        const checkMargin = !spread && !attr('defaultNotificationArgs') &&
          (!attr('placement') || value('placement') === 'bottom-right');
        layout.providers.push(checkMargin ? () => report('notification') : undefined);
      }
      for (const key of ['onClick', 'onClose', 'onBackClick']) {
        const handler = attr(key)?.initializer?.expression;
        if (!handler || !(ts.isArrowFunction(handler) || ts.isFunctionExpression(handler))) continue;
        const body = handler.body;
        if ((ts.isBlock(body) && body.statements.length === 0) ||
            (ts.isIdentifier(body) && body.text === 'undefined')) report('handler');
      }
      if (tag === 'button' || component === 'Button') {
        if (role === 'tab' || /Tab(Item)?$/.test(name)) report('tabs');
        else if (role === 'row' || /Row$/.test(name)) report('table');
        else if (!component) report('button');
      } else if (['input', 'textarea', 'select', 'table'].includes(tag)) {
        const type = value('type');
        const specialized = tag === 'input' && ['file', 'checkbox', 'radio', 'number', 'date'].includes(type);
        const hidden = attr('hidden');
        const explicitlyHidden = hidden && (!hidden.initializer || ts.isStringLiteral(hidden.initializer)
          || hidden.initializer.expression?.kind === ts.SyntaxKind.TrueKeyword);
        if (!explicitlyHidden && type !== 'hidden') report(specialized ? type : tag);
      } else if (tag === 'aside' && ts.isJsxOpeningElement(node) &&
          /\.map\(|<List\b/.test(node.parent.getText(source)) && !inside(node, 'LeftPanel')) {
        report('panel');
      }
    }
    if (ts.isJsxText(node) || (ts.isStringLiteralLike(node) &&
      (ts.isJsxExpression(node.parent) || ts.isJsxAttribute(node.parent)))) {
      const index = node.text.search(emoji);
      if (index >= 0) warn('emoji', (ts.isJsxText(node) ? node.getFullStart() : node.getStart(source) + 1) + index);
    }
    if ((ts.isPropertyAssignment(node) || ts.isJsxAttribute(node)) && styleKey.test(node.name.text) &&
        node.initializer && color.test(node.initializer.getText(source))) report('color');
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword &&
        node.arguments.length && ts.isStringLiteralLike(node.arguments[0])) follow(node.arguments[0].text);
    ts.forEachChild(node, visit);
  }
  visit(source);
}

export function checkComponents(projectRoot, slug) {
  if (!validSlug(slug)) throw new Error('Укажите корректный ID прототипа.');
  const base = fs.realpathSync(projectRoot);
  const screen = path.join(base, 'src/prototypes', slug);
  const roots = [screen, path.join(base, 'src/recipes')];
  const inside = file => roots.some(dir => file.startsWith(dir + path.sep) &&
    !file.slice(dir.length).split(path.sep).includes('node_modules'));
  const files = new Set(), components = new Set(), warnings = [];
  const layout = { providers: [], panel: false, footerActions: false };
  function read(file) {
    if (!inside(file) || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) return false;
    const real = fs.realpathSync(file);
    if (!inside(real)) return false;
    const name = path.relative(base, real).split(path.sep).join('/');
    if (files.has(name)) return true;
    files.add(name);
    const text = fs.readFileSync(real, 'utf8');
    const seen = new Set();
    function warn(code, offset) {
      const line = text.slice(0, offset).split('\n').length;
      const key = code + line;
      if (seen.has(key)) return;
      seen.add(key);
      warnings.push({ file: name, line, code, message: hints[code] });
    }
    function follow(from) {
      if (!/^\.{1,2}\//.test(from)) return;
      const target = path.resolve(path.dirname(real), from);
      if (/\.jsx?$/.test(from)) {
        const stem = target.replace(/\.jsx?$/, '');
        read(stem + '.ts') || read(stem + '.tsx') || read(target);
      } else if (/\.(?:tsx?|css)$/.test(from)) read(target);
      else ['.ts', '.tsx', '.js', '.jsx', '/index.ts', '/index.tsx', '/index.js', '/index.jsx']
        .some(suffix => read(path.normalize(target + suffix)));
    }
    if (name.endsWith('.css')) inspectStyles(text, 0, warn);
    else inspectModule(ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true), components, follow, warn, layout);
    return true;
  }
  if (!read(path.join(screen, 'index.tsx'))) throw new Error('Не найден прототип ' + slug);
  // Панель и провайдер могут находиться в разных файлах. При нескольких провайдерах связь неоднозначна.
  if ((layout.panel || (layout.footerActions && components.has('SplitView'))) && layout.providers.length === 1) {
    layout.providers[0]?.();
  }
  warnings.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  return { slug, files: [...files].sort(), components: [...components].sort(), warnings };
}

export function printComponentWarnings({ warnings }) {
  if (!warnings.length) return;
  console.warn('Проверьте выбор компонентов DAIS. Совпадения в исходниках требуют оценки.');
  const groups = new Map();
  for (const { file, line, code, message } of warnings) {
    const key = file + ':' + code;
    if (!groups.has(key)) groups.set(key, { file, message, lines: [] });
    groups.get(key).lines.push(line);
  }
  for (const { file, message, lines } of groups.values()) console.warn(`  ${file}:${lines.join(', ')} — ${message}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [slug, flag, ...rest] = process.argv.slice(2);
    if (!slug || rest.length || (flag && flag !== '--json')) throw new Error('node scripts/check-components.mjs <slug> [--json]');
    const report = checkComponents(root, slug);
    if (flag) console.log(JSON.stringify(report, null, 2));
    else {
      console.log(`Проверено файлов — ${report.files.length}. Подсказок — ${report.warnings.length}.`);
      printComponentWarnings(report);
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
