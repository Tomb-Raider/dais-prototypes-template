/*
 * Таблица «пропсы, влияющие на вид, и их умолчания» для меток DAIS.
 *
 * Строится при старте Vite из того, что уже установлено в node_modules:
 *   @daisforge/ui/mcp-data/component-index.json  пропсы каждого компонента и его частей
 *   @salutejs/sdds-finai  *.config.js             блоки defaults (умолчания вида)
 *   root-check.json рядом                          кому метку ставить обёрткой <dais-label>
 *
 * Формат записи компонента: { p: { проп: [вид, умолчание?] }, m?: 'wrap', x?: 'table' }
 * Виды: b булево, e значение из списка, n число, t короткий текст, s слот,
 * c children (только иконка), l список подписей. Подробно в README.
 */
import fs from 'node:fs';
import path from 'node:path';

/* Не компоненты на экране: поставщики, порталы, служебное */
export const SKIP = {
  SSRProvider: 'поставщик контекста, на экране ничего не рисует',
  PopupProvider: 'поставщик контекста', NotificationsProvider: 'поставщик контекста', ToastProvider: 'поставщик контекста',
  SegmentProvider: 'поставщик контекста', TableCanvasLoggerProvider: 'поставщик контекста',
  Portal: 'переносит содержимое в другое место страницы, своей разметки нет',
  IconSvgSprite: 'набор иконок для подстановки, на экране не виден',
  StoriesPreview: 'Stories узнаёт детей по точному типу, обёртка это сломает',
  ContainerStyled: 'внутренняя часть таблицы', TableGlideInstance: 'внутренняя часть таблицы',
  CellEditorCombobox: 'редактор ячейки таблицы', CellEditorNumberFormat: 'редактор ячейки таблицы', CellEditorTextArea: 'редактор ячейки таблицы',
  TextCellEntry: 'внутренняя часть таблицы', TextCellEntryType: 'внутренняя часть таблицы', Canvas: 'набор элементов холста таблицы, не компонент'
};

const NEVER = new Set(('className style as forwardedAs theme css key ref id name form tabIndex role autoFocus autoComplete enterKeyHint inputMode ' +
  'focused animated portal frame zIndex usePortal closeOnEsc closeOnOverlayClick closeOnClickOutside trigger offset placement ' +
  'hintTrigger hintOffset hintPlacement hintPortal hintWidth disableScroll disableMediaAdaptive outsideScroll value defaultValue ' +
  'mask maskChar pattern min max step listHeight listMaxHeight listWidth maxItemWidth width height maxWidth minWidth maxHeight minHeight ' +
  'href target src alt rel download htmlFor customColor customBackgroundColor loader').split(' '));
const TEXT = /^(text|label|placeholder|title|subtitle|description|caption|helperText|hintText|optionalText|textBefore|textAfter|titleCaption|leftHelper|rightHelper|header|labelText|emptyText|actionText|buttonText|textPerPage|textQuickJump|placeholderQuickJump)$/;
const LIST_NAMES = new Set(['breadcrumbs', 'steps', 'tabs']);
/* В старых каталогах (DAIS 1.27) размер и вид записаны просто строкой: считаем их значением из списка */
const ENUM_NAMES = /^(size|view|shape|appearance|stretching|pin|orientation|gap|labelPlacement|labelPosition|variant)$/;
/* Пропы состояния, которых в старом каталоге нет (checked у Checkbox): дописываем, если пропущены */
const EXTRA_BOOL = ['checked', 'indeterminate', 'disabled'];
const NO_ITEMS = /Select|Combobox|Autocomplete|Dropdown|Tooltip|Mention|Filter|Popover|Menu|GridDND|Tour/;
/* Всплывающие рисуются в другом месте страницы (портал): метка на видимом окне
   полезнее пустой обёртки на месте вызова, поэтому им обёртку не ставим */
const POPUPS = new Set(['Modal', 'Drawer', 'Popup', 'Tooltip', 'TooltipList', 'Popover', 'Sheet']);
/* Всплывающие и их части (FiltersActions.Tooltip): обёртку не ставим, они ищут свою цель */
function isPopup(name) { return POPUPS.has(name) || POPUPS.has(String(name).split('.').pop()); }

function parseLiteral(v) { if (v === 'true') { return true; } if (v === 'false') { return false; } return v; }

function readDefaults(file) {
  const m = fs.readFileSync(file, 'utf8').match(/defaults\s*:\s*\{([^}]*)\}/);
  if (!m) { return null; }
  const out = {};
  m[1].split(',').forEach((pair) => {
    const kv = pair.match(/^\s*['"]?([A-Za-z0-9_]+)['"]?\s*:\s*(['"])(.*?)\2\s*$/);
    if (kv) { out[kv[1]] = parseLiteral(kv[3]); return; }
    const kn = pair.match(/^\s*['"]?([A-Za-z0-9_]+)['"]?\s*:\s*(true|false|-?\d+(?:\.\d+)?)\s*$/);
    if (kn) { out[kn[1]] = kn[2] === 'true' ? true : kn[2] === 'false' ? false : Number(kn[2]); }
  });
  return out;
}

/* Умолчания sdds-finai: по одному блоку defaults на конфиг компонента */
function sddsDefaults(sddsDir) {
  const out = {};
  if (!sddsDir) { return out; }
  const dir = path.join(sddsDir, 'dist', 'styled-components', 'es', 'components');
  if (!fs.existsSync(dir)) { return out; }
  fs.readdirSync(dir).forEach((d) => {
    const full = path.join(dir, d);
    if (!fs.statSync(full).isDirectory()) { return; }
    fs.readdirSync(full).filter((f) => /\.config\.js$/.test(f)).forEach((f) => {
      const dd = readDefaults(path.join(full, f));
      if (dd && Object.keys(dd).length) { out[f.replace(/\.config\.js$/, '')] = dd; }
    });
  });
  return out;
}

function splitTop(t) {
  const out = []; let depth = 0, cur = '', q = null;
  for (const ch of t) {
    if (q) { cur += ch; if (ch === q) { q = null; } continue; }
    if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
    if ('({[<'.includes(ch)) { depth++; } else if (')}]>'.includes(ch)) { depth--; }
    if (ch === '|' && depth === 0) { out.push(cur.trim()); cur = ''; } else { cur += ch; }
  }
  if (cur.trim()) { out.push(cur.trim()); }
  return out.filter((x) => x && x !== 'undefined' && x !== 'null');
}

function kindOf(comp, p, defaults) {
  const n = p.name, t = String(p.type || '');
  if (n === 'children') { return ['c']; }
  if (/^on[A-Z]/.test(n) || /Ref$/.test(n) || /^aria/.test(n) || /^data/.test(n) || n.charAt(0) === '$' || NEVER.has(n)) { return null; }
  if (LIST_NAMES.has(n) || (n === 'items' && !NO_ITEMS.test(comp))) { return ['l']; }
  const parts = splitTop(t);
  if (!parts.length) { return null; }
  if (parts.every((x) => x === 'true' || x === 'false' || x === 'boolean')) { return ['b']; }
  if (parts.every((x) => /^"[^"]*"$/.test(x))) {
    const vals = parts.map((x) => x.slice(1, -1));
    if (vals.every((v) => v === 'button' || v === 'submit' || v === 'reset')) { return null; }
    return ['e'];
  }
  if (parts.every((x) => x === 'number' || /^-?\d+(\.\d+)?$/.test(x))) { return ['n']; }
  if (parts.some((x) => /ReactNode|ReactElement|JSX\.Element|ReactChild/.test(x))) { return ['s']; }
  if (parts.every((x) => x === 'string') && (ENUM_NAMES.test(n) || (defaults && defaults[n] !== undefined))) { return ['e']; }
  /* Размер и вид своим типом (AnalyticalWidgetSize): в каталоге имя типа, а не значения */
  if (parts.length === 1 && /^[A-Z][A-Za-z0-9]*(Size|View|Shape|Appearance|Orientation|Placement)$/.test(parts[0]) && ENUM_NAMES.test(n)) { return ['e']; }
  if (parts.every((x) => x === 'string' || x === 'number')) { return TEXT.test(n) ? ['t'] : null; }
  return null;
}

/* alt: другие имена той же части в проверке корней (FiltersActions.ListOfFilters это
   FiltersActionsListOfFilters, FiltersActions.TextFieldSearch это TextFieldSearch).
   Часть, которой в проверке нет ни под каким именем, метится обёрткой: так метка
   точно доходит до разметки, а display: contents раскладку не меняет */
function specFor(name, props, defaults, rootCheck, extra, alt) {
  const p = {};
  const seen = new Set();
  props.forEach((pr) => {
    if (!pr || seen.has(pr.name)) { return; }
    seen.add(pr.name);
    const k = kindOf(name, pr, defaults);
    if (!k) { return; }
    const d = defaults ? defaults[pr.name] : undefined;
    if (d !== undefined && d !== null && (k[0] === 'e' || k[0] === 'b' || k[0] === 'n')) {
      p[pr.name] = [k[0], k[0] === 'n' ? Number(d) : (k[0] === 'b' ? d === true || d === 'true' : String(d))];
    } else { p[pr.name] = [k[0]]; }
  });
  EXTRA_BOOL.forEach((k) => { if (!seen.has(k)) { p[k] = ['b']; } });
  const rc = rootCheck[name] || (alt || []).map((a) => a && rootCheck[a]).filter(Boolean)[0];
  const s = { p };
  if (rc && (rc.where === 'inner' || rc.where === 'none' || rc.where === 'wrap') && !isPopup(name)) { s.m = 'wrap'; }
  if (!rc && alt && !isPopup(name)) { s.m = 'wrap'; }
  return Object.assign(s, extra || {});
}

export function buildSpec({ daisDir, sddsDir, rootCheckFile }) {
  const index = JSON.parse(fs.readFileSync(path.join(daisDir, 'mcp-data', 'component-index.json'), 'utf8'));
  const COMPONENTS = Object.values(index.components || {});
  const defaults = sddsDefaults(sddsDir);
  const rootCheck = rootCheckFile && fs.existsSync(rootCheckFile) ? (JSON.parse(fs.readFileSync(rootCheckFile, 'utf8')).components || {}) : {};
  const spec = {};
  const skipped = {};
  COMPONENTS.forEach((c) => {
    if (!/^(components|formComponents|layouts)$/.test(c.group)) { return; }
    if (SKIP[c.name]) { skipped[c.name] = SKIP[c.name]; return; }
    const dd = defaults[c.name] || (c.atomicBase && defaults[c.atomicBase]) || null;
    const extra = c.name === 'TableCanvas' ? { x: 'table' } : null;
    spec[c.name] = specFor(c.name, (c.props || []).concat(c.inheritedProps || []), dd, rootCheck, extra);
    /* Части составных компонентов: ModalDF.Header, FiltersActions.Tabs … */
    (c.compoundParts || []).forEach((part) => {
      const own = COMPONENTS.find((x) => x.compoundPartOf && x.compoundPartOf.component === c.name && x.compoundPartOf.part === part.name);
      const partName = c.name + '.' + part.name;
      /* Часть, которую родитель узнаёт по точному типу (Stories.Preview), не оборачиваем */
      if (own && SKIP[own.name]) { skipped[partName] = SKIP[own.name]; return; }
      const props = own ? (own.props || []).concat(own.inheritedProps || []) : (part.props || []);
      const pd = own ? (defaults[own.name] || (own.atomicBase && defaults[own.atomicBase]) || null) : null;
      spec[partName] = specFor(partName, props, pd, rootCheck, null, [own && own.name, own && own.atomicBase, part.name]);
    });
  });
  /* Заголовки H1-H5 пакет отдаёт, а в каталоге DAIS 1.27 их нет: берут пропсы
     соседней типографики. Метка нужна, чтобы плагин поставил текст стилем ДС */
  const typoBase = spec.TextS || spec.BodyS || spec.TextM || null;
  TYPOGRAPHY_EXTRA.forEach((n) => {
    if (spec[n] || !typoBase) { return; }
    const p = Object.assign({}, typoBase.p);
    delete p.size;
    spec[n] = Object.assign({}, typoBase, { p });
  });
  return { spec, skipped, defaultsCount: Object.keys(defaults).length, rootCheckCount: Object.keys(rootCheck).length };
}

const TYPOGRAPHY_EXTRA = ['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'DsplL', 'DsplM', 'DsplS', 'BodyL', 'BodyM', 'BodyS', 'BodyXS', 'BodyXXS', 'TextL', 'TextM', 'TextS', 'TextXS'];

/* Имена экспортов точки входа: export { a as Button, … } в собранном файле пакета */
export function exportNames(file) {
  const text = fs.readFileSync(file, 'utf8');
  const names = [];
  const re = /export\s*\{([^}]*)\}/g; let m;
  while ((m = re.exec(text))) {
    m[1].split(',').forEach((x) => {
      const s = x.trim(); if (!s || /^type\s/.test(s)) { return; }
      const mm = s.match(/(?:\S+\s+as\s+)?([A-Za-z0-9_$]+)$/);
      if (mm) { names.push(mm[1]); }
    });
  }
  return names;
}
