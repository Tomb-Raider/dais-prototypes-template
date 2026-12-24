// @ts-nocheck — модуль читает внутреннее дерево React и вычисленные стили страницы, типы тут только мешают.
/*
 * Открытый экран прототипа в JSON для плагина Pixso «Экран из JSON»
 * (формат screen-builder/1, словами DAIS). Ничего не отправляет в сеть.
 *
 * Как устроено:
 *   1. Какие компоненты DAIS на экране и с какими пропсами, берётся из дерева React
 *      в момент нажатия. Компонент узнаётся по самой функции из @daisforge/ui,
 *      а свой он или внутренний (Typography внутри PageTitle), по тому, кто его
 *      создал: прототип или другой компонент DAIS.
 *   2. Раскладка (ряды и колонки, зазоры, поля, растяжение) и тексты берутся со страницы.
 *   3. Таблица TableCanvas пишется как в коде: tableConfig, columnConfig, rows.
 *      Строки на холсте в разметке не видны, их тексты получаются вызовом renderCell.
 *
 * Библиотеку DAIS не подменяем и в разметку ничего не пишем: прототип рисуется как обычно.
 */

const FORMAT = 'screen-builder/1';
const TOOL = 'Шаблон прототипов DAIS';
const MAX_TEXT = 120;
/* Подписи таблиц и тексты ячеек длиннее: обрезка видна в макете */
const MAX_CELL = 400;
/* Больше 200 строк плагин не собирает */
const MAX_ROWS = 200;

/* Графики DAIS: пары в таблице соответствий плагина пока нет, без пары плагин ставит
   заглушку высотой 40. Поэтому сразу заглушка своего размера с данными в подписи.
   Когда у плагина появится пара, имя убрать отсюда */
const CHARTS = /^(AreaPlanCard|DonutCard|KpiCard|PeriodPlanCard|ShareBarsCard|TreemapCard|TrendCard)$/;
/* Провайдеры и служебные компоненты: своего вида у них нет */
const SERVICE = /(Provider|Context|Consumer|GlobalStyle|Portal)$/;

/* Контейнеры раскладки: становятся рядом или колонкой по своему CSS */
const LAYOUT = { PageLayout: 1, Layout: 1, Container: 1, Box: 1, ViewContainer: 1, Flow: 1, Grid: 1, Row: 1, Col: 1, Card: 1, SplitView: 1, GridDND: 1 };
/* Группы: дети с метками становятся children */
const GROUPS = { ChipGroup: 1, ButtonGroup: 1, AvatarGroup: 1, TextFieldGroup: 1, RadioGroup: 1, FormRadioGroup: 1 };
/* Группы, у которых плагин ждёт пункты списком items с active (подписи сегментов и вкладок) */
const ITEM_GROUPS = /^(SegmentGroup|FormSegmentGroup|Tabs|TableTabs|FiltersActionsTabs|TabsController|List)$/;
const ITEM_PART = /^(SegmentItem|FiltersActions\.SegmentItem|FiltersActions\.TabItem|TabItem|IconTabItem|FiltersActionsTabItem|ListItem)$/;
const TEXT_KEYS = { label: 1, placeholder: 1, description: 1, title: 1, subtitle: 1, subTitle: 1, helperText: 1, hintText: 1, leftHelper: 1, rightHelper: 1, caption: 1, optionalText: 1, textBefore: 1, textAfter: 1, titleCaption: 1 };
const WINDOWS = /^(DrawerDF|ModalDF|ModalDFConfirmation|Drawer|Modal)$/;
const WINDOW_PART = /^(DrawerDF|ModalDF|ModalDFConfirmation|Drawer|Modal)\.?(Header|Content|Main|Footer)$/;
/* Обёртки без своего вида на закрытом экране: переносим то, что внутри */
const WRAPPERS = /^(Collapse|Dropdown|Tooltip|TooltipBeta|Popover|PopoverBeta|PopoverDF|Popup|PopupDF|BlockGradientScroll|InformationWrapper|TypographyWithCollapse)$/;
const TYPOGRAPHY = /^(Body|Text|Dspl)(XXS|XS|S|M|L)$|^H[1-5]$|^Typography/;
/* Поле пароля. Когда введённое показали кнопкой с глазом, тип уже text, тогда выручает autocomplete */
const SECRET = /password/;
const TOGGLES = /^(Form)?(Checkbox|Radiobox|Switch)$/;
const WIDGET_PART = /^Widget\.?(Header|Content|Footer)$/;
const ATOM_CONTENT_SLOTS = ['contentLeft', 'contentRight', 'contentBefore', 'contentAfter'];
const INPUTS = /^(TextField|TextFieldSearch|TextArea|NumberInput|NumberFormat|NumberFormatAmount|Mask|Select|Combobox|Autocomplete|AutocompleteSearch|DatePicker|DatePickerRange|DateTimePicker|TimePicker|Form(TextField|TextArea|Mask|NumberFormat|Select|Combobox|Autocomplete|DatePicker|DatePickerRange))$/;
/* Текст из разметки берём только там, где он и есть подпись компонента */
const TEXT_FROM_DOM = /^(Button|LinkButton|Link|Chip|Badge|TabItem|IconTabItem|SegmentItem|ListItem|Counter|Price|Indicator|Note|Toast|Cell|CellTextbox|CellTextboxTitle|BodyL|BodyM|BodyS|BodyXS|BodyXXS|TextL|TextM|TextS|TextXS|DsplL|DsplM|DsplS|H1|H2|H3|H4|H5|Typography|TypographyWithAutoTooltip|MassActionsButton|FiltersActionsFiltersButton|FiltersActionsTabItem)$/;
/* Слоты атомов (иконки, подсказки, выпадающие списки) содержимым экрана не считаем */
const ATOM_SLOTS = { contentLeft: 1, contentRight: 1, contentBefore: 1, contentAfter: 1, additionalContent: 1, loader: 1, icon: 1, chevronIcon: 1, iconTooltip: 1,
  hintContentLeft: 1, hintTargetIcon: 1, actionContent: 1, emptyContent: 1, emptySearchContent: 1, renderTarget: 1, separator: 1, dropdown: 1 };
/* Пропсы, которые на вид не влияют */
const SKIP_PROP = /^(children|key|ref|className|style|css|as|forwardedAs|id|role|tabIndex|theme|type|form|name|href|target|rel|htmlFor|autoFocus|autoComplete|inputMode|value|defaultValue|data|testId|dataTestId)$|^(on[A-Z]|aria-|data-)/;
const ITEM_STATE = ['status', 'content', 'description', 'view', 'disabled', 'active', 'selected', 'current'];
const ELEMENT = [Symbol.for('react.element'), Symbol.for('react.transitional.element')];
const FRAGMENT = Symbol.for('react.fragment');

/* ——— какие компоненты из DAIS ——— */

function isComponent(v) { return typeof v === 'function' || (!!v && typeof v === 'object' && typeof v.$$typeof === 'symbol'); }

async function loadLibrary() {
  const [ui, table, icons, pkg] = await Promise.all([
    import('@daisforge/ui'), import('@daisforge/ui/components/TableCanvas'), import('@daisforge/ui/icons'), import('@daisforge/ui/package.json'),
  ]);
  const names = new Map();
  const add = (v, n) => { if (isComponent(v) && !names.has(v)) { names.set(v, n); } };
  const addAll = (mod) => Object.keys(mod).forEach((k) => {
    const v = mod[k];
    if (!/^[A-Z]/.test(k)) { return; }
    if (k === 'Canvas' && v && typeof v === 'object') { Object.keys(v).forEach((c) => add(v[c], 'Canvas.' + c)); return; }
    add(v, k);
  });
  addAll(ui);
  addAll(table);
  /* Части составных компонентов: ModalDF.Main, DrawerDF.Header */
  [ui, table].forEach((mod) => Object.keys(mod).forEach((k) => {
    const v = mod[k];
    if (!/^[A-Z]/.test(k) || !isComponent(v) || k === 'Canvas') { return; }
    Object.getOwnPropertyNames(v).forEach((s) => {
      if (!/^[A-Z]/.test(s)) { return; }
      try { add(v[s], k + '.' + s); } catch { /* свойство не читается */ }
    });
  }));
  const iconNames = new Map();
  Object.keys(icons).forEach((k) => { if (/^Icon[A-Z0-9]/.test(k)) { iconNames.set(icons[k], k); } });
  return { names, iconNames, version: (pkg.default || pkg).version };
}

/* ——— дерево React ——— */

function fiberOf(dom) {
  for (const k in dom) { if (k.indexOf('__reactFiber$') === 0 || k.indexOf('__reactInternalInstance$') === 0) { return dom[k]; } }
  return null;
}
/* У React два дерева, и ссылка с узла страницы может вести в прошлое состояние экрана.
   Поэтому узел ищем сверху, от текущего корня */
function currentFiberOf(dom) {
  let top = fiberOf(dom);
  while (top && top.return) { top = top.return; }
  const stack = top && top.stateNode && top.stateNode.current ? [top.stateNode.current] : [];
  while (stack.length) {
    const f = stack.pop();
    if (f.stateNode === dom) { return f; }
    if (f.sibling) { stack.push(f.sibling); }
    if (f.child) { stack.push(f.child); }
  }
  return null;
}
function isElement(v) { return !!v && typeof v === 'object' && ELEMENT.indexOf(v.$$typeof) !== -1; }
/* Функциональный, классовый, forwardRef и memo */
function isComponentFiber(f) { return f.tag === 0 || f.tag === 1 || f.tag === 11 || f.tag === 14 || f.tag === 15; }

/* Первый узел страницы, который нарисовал компонент: порталы проходим насквозь */
function firstHost(fiber) {
  const stack = fiber && fiber.child ? [fiber.child] : [];
  let guard = 0;
  while (stack.length && guard++ < 20000) {
    const f = stack.pop();
    if (!f) { continue; }
    if (f.tag === 5 && f.stateNode && f.stateNode.nodeType === 1) { return f.stateNode; }
    if (f.sibling) { stack.push(f.sibling); }
    if (f.child) { stack.push(f.child); }
  }
  return null;
}

/* Свойства первого узла внутри компонента, который подходит под условие */
function propsInside(fiber, fits) {
  const stack = fiber && fiber.child ? [fiber.child] : [];
  while (stack.length) {
    const f = stack.pop(), p = f.memoizedProps;
    if (p && typeof p === 'object' && fits(p)) { return p; }
    if (f.sibling) { stack.push(f.sibling); }
    if (f.child) { stack.push(f.child); }
  }
  return null;
}

function makeOwners(lib) {
  const daisName = (f) => lib.names.get(f.elementType) || lib.names.get(f.type) || null;
  /* Кто создал элемент. В режиме разработки React хранит это в _debugOwner. В боевой
     сборке его нет: тогда создатель это ближайший компонент выше, в пропсах которого
     этого элемента нет (элемент не передан ему сверху, а нарисован им самим) */
  const reach = new WeakMap();
  const reachable = (f) => {
    let set = reach.get(f);
    if (set) { return set; }
    set = new Set();
    const seen = new Set();
    (function walk(v, depth) {
      if (!v || typeof v !== 'object' || depth > 8 || seen.has(v) || v.nodeType) { return; }
      seen.add(v);
      if (isElement(v)) { if (v.props) { set.add(v.props); walk(v.props, depth + 1); } return; }
      if (Array.isArray(v)) { v.slice(0, 300).forEach((x) => walk(x, depth + 1)); return; }
      if (Object.getPrototypeOf(v) !== Object.prototype) { return; }
      Object.keys(v).slice(0, 60).forEach((k) => walk(v[k], depth + 1));
    })(f.memoizedProps, 0);
    reach.set(f, set);
    return set;
  };
  const ownerOf = (f) => {
    if ('_debugOwner' in f) { return f._debugOwner || null; }
    for (let x = f.return; x; x = x.return) {
      if (isComponentFiber(x) && !reachable(x).has(f.memoizedProps)) { return x; }
    }
    return null;
  };
  const made = new Map();
  /* Создан прототипом, а не внутри компонента DAIS */
  const byPrototype = (f) => {
    if (made.has(f)) { return made.get(f); }
    /* Место в коде React запоминает только у JSX прототипа, DAIS приходит уже собранным.
       Так узнаётся и то, что прототип рисует в функции, которую вызывает сам DAIS (GridDND) */
    if (f._debugSource) { made.set(f, true); return true; }
    const o = ownerOf(f);
    const r = !o ? true : (daisName(o) ? false : byPrototype(o));
    made.set(f, r);
    return r;
  };
  const ownerName = (f) => { const o = ownerOf(f); return o ? daisName(o) : null; };
  return { daisName, byPrototype, ownerName };
}

/* ——— пропсы в метку ——— */

function short(v, max = MAX_TEXT) { return String(v).replace(/\s+/g, ' ').trim().slice(0, max); }
function isIconName(n) { return typeof n === 'string' && /^Icon[A-Z0-9]/.test(n) && !/^Icon(Button|TabItem|Tab)/.test(n); }

function makeSerializer(lib) {
  const nameOfType = (t) => (t && (lib.iconNames.get(t) || lib.names.get(t))) || null;
  const slotValue = (v) => {
    const n = nameOfType(v.type);
    return isIconName(n) ? n : true;
  };
  const listValue = (arr) => arr.slice(0, 30).map((x) => {
    if (x === null || x === undefined) { return ''; }
    if (typeof x !== 'object') { return short(x); }
    const t = x.title !== undefined ? x.title : (x.label !== undefined ? x.label : (x.text !== undefined ? x.text : (x.name !== undefined ? x.name : x.value)));
    const text = typeof t === 'string' || typeof t === 'number' ? short(t) : '';
    let item = null;
    ITEM_STATE.forEach((k) => {
      const s = x[k];
      if (typeof s === 'string' || typeof s === 'number' || typeof s === 'boolean') { item = item || { text }; item[k] = typeof s === 'string' ? short(s) : s; }
    });
    return item || text;
  });
  const badgeValue = (v) => {
    const t = v.text !== undefined ? v.text : v.label;
    if (typeof t !== 'string' && typeof t !== 'number') { return undefined; }
    const out = { text: short(t) };
    ['view', 'size'].forEach((k) => { if (typeof v[k] === 'string') { out[k] = v[k]; } });
    ['pilled', 'transparent'].forEach((k) => { if (v[k] === true) { out[k] = true; } });
    return out;
  };
  /* Что влияет на вид: включённые булевы, строки, числа, заполненные слоты (у иконки её имя), списки подписей */
  return function serialize(props) {
    const out = {};
    Object.keys(props || {}).forEach((k) => {
      if (SKIP_PROP.test(k)) { return; }
      const v = props[k];
      if (v === undefined || v === null || typeof v === 'function') { return; }
      if (typeof v === 'boolean') { if (v) { out[k] = true; } return; }
      if (typeof v === 'number') { out[k] = v; return; }
      if (typeof v === 'string') { const s = short(v); if (s) { out[k] = s; } return; }
      if (isElement(v)) { out[k] = slotValue(v); return; }
      if (Array.isArray(v)) {
        if (!v.length) { return; }
        if (v.some(isElement)) { out[k] = true; return; }
        if (v.every((x) => x === null || typeof x !== 'object' || !Array.isArray(x))) { out[k] = listValue(v); }
        return;
      }
      if (typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
        const b = badgeValue(v);
        if (b) { out[k] = b; }
      }
    });
    /* Иконка ребёнком: IconButton с IconSettingsOutline */
    if (isElement(props && props.children)) {
      const n = nameOfType(props.children.type);
      if (isIconName(n)) { out.children = n; }
    }
    return out;
  };
}

/* ——— таблица на холсте ——— */

function makeTables(lib) {
  const canvasName = (t) => { const n = lib.names.get(t); return n && n.indexOf('Canvas.') === 0 ? n.slice(7) : null; };
  const iconOf = (v) => (isElement(v) ? lib.iconNames.get(v.type) || null : null);
  const canvasProps = (p) => {
    const o = {};
    Object.keys(p || {}).forEach((k) => {
      const v = p[k];
      if (k === 'children' || k === 'style' || k === 'id' || typeof v === 'function' || v === undefined || v === null || v === false) { return; }
      if (typeof v === 'string' || typeof v === 'number' || v === true) { o[k] = typeof v === 'string' ? short(v) : v; }
      else if (k === 'icon' && iconOf(v)) { o[k] = iconOf(v); }
      else if (k === 'padding' && typeof v === 'object') { o[k] = v; }
    });
    return o;
  };
  /* Что нарисовано в ячейке: тексты и элементы холста (Badge, Link, Icon …) со свойствами */
  const cellContent = (node, acc, depth) => {
    if (depth > 8 || node === null || node === undefined || node === false || node === true) { return; }
    if (typeof node === 'string' || typeof node === 'number') { const s = short(node, MAX_CELL); if (s) { acc.text.push(s); } return; }
    if (Array.isArray(node)) { node.forEach((x) => cellContent(x, acc, depth + 1)); return; }
    if (!isElement(node)) { return; }
    const c = canvasName(node.type);
    const p = node.props || {};
    if (c === 'Container' || node.type === FRAGMENT) {
      if (c === 'Container' && !acc.align) {
        const j = p.justifyContent;
        if (j === 'flex-end' || j === 'end' || j === 'right') { acc.align = 'right'; } else if (j === 'center') { acc.align = 'center'; } else if (j === 'flex-start' || j === 'start') { acc.align = 'left'; }
      }
      cellContent(p.children, acc, depth + 1);
      return;
    }
    if (c === 'Text') { if (p.text !== undefined) { cellContent(p.text, acc, depth + 1); } else { cellContent(p.children, acc, depth + 1); } return; }
    if (c) {
      const part = Object.assign({ c }, canvasProps(p));
      /* Стрелка раскрытия дерева это не содержимое ячейки */
      if (!(c === 'Icon' && /Disclosure|Chevron|Arrow/.test(part.icon || ''))) { acc.parts.push(part); }
      if (typeof p.text === 'string' || typeof p.text === 'number') { acc.text.push(short(p.text)); }
      return;
    }
    /* Свой компонент прототипа внутри ячейки: спрашиваем у него самого. С хуками так нельзя,
       тогда берём тексты из пропсов */
    const own = typeof node.type === 'function' ? node.type : node.type && typeof node.type.type === 'function' ? node.type.type : null;
    if (own && !(own.prototype && own.prototype.isReactComponent)) {
      const seen = acc.text.length + acc.parts.length;
      let failed = null;
      try { cellContent(own(p), acc, depth + 1); } catch (error) { failed = error; /* внутри хуки */ }
      if (acc.text.length + acc.parts.length > seen) { return; }
      cellContent(ownProps(p), acc, depth + 1);
      if (failed && acc.text.length + acc.parts.length === seen) { acc.error = failed; }
      return;
    }
    cellContent(ownProps(p), acc, depth + 1);
  };
  const ownProps = (p) => (p.children !== undefined ? p.children : [p.text, p.value, p.label].find((x) => typeof x === 'string' || typeof x === 'number'));
  const render = (fn, args, ...rest) => {
    const acc = { text: [], parts: [], align: null, error: null };
    if (typeof fn === 'function') { try { cellContent(fn(args, ...rest), acc, 0); } catch (error) { acc.error = error; } }
    return acc;
  };
  /* Текст элемента без отрисовки: строки в пропсах и детях (подпись таблицы <TableTitle title description />) */
  const elementText = (node) => {
    const out = [];
    (function walk(v, depth) {
      if (depth > 6 || v === null || v === undefined || typeof v === 'boolean') { return; }
      if (typeof v === 'string' || typeof v === 'number') { const s = short(v, MAX_CELL); if (s) { out.push(s); } return; }
      if (Array.isArray(v)) { v.forEach((x) => walk(x, depth + 1)); return; }
      if (!isElement(v)) { return; }
      const p = v.props || {};
      Object.keys(p).forEach((k) => { if (k !== 'children' && !SKIP_PROP.test(k) && (typeof p[k] === 'string' || isElement(p[k]))) { walk(p[k], depth + 1); } });
      walk(p.children, depth + 1);
    })(node, 0);
    return out.filter((x, i) => out.indexOf(x) === i).join(' · ');
  };
  /* Число так, как его показывает таблица: contentFormat с разделителями */
  const formatted = (v, format) => {
    if (typeof v !== 'number' || !format || format.type !== 'number') { return String(v); }
    const digits = format.maximumFractionDigits;
    const [whole, rest] = String(digits === undefined ? v : Number(v.toFixed(digits))).split('.');
    return whole.replace(/\B(?=(\d{3})+$)/g, format.thousandSeparator || '') + (rest ? (format.decimalSeparator || '.') + rest : '');
  };
  /* Настройки без функций: включённая возможность с одними обработчиками остаётся пустым объектом */
  const plain = (v, depth, keepEmpty) => {
    if (v === undefined || v === null || typeof v === 'function' || typeof v === 'symbol') { return undefined; }
    if (typeof v !== 'object') { return v; }
    if (isElement(v)) { return true; }
    if (depth > 5 || v instanceof Set || v instanceof Map || v.nodeType) { return undefined; }
    if (Array.isArray(v)) {
      if (v.some((x) => x !== null && (typeof x === 'object' || typeof x === 'function'))) { return undefined; }
      return v.slice();
    }
    const o = {};
    Object.keys(v).forEach((k) => { if (k === 'style' || k === 'css' || k === 'className') { return; } const x = plain(v[k], depth + 1, keepEmpty); if (x !== undefined) { o[k] = x; } });
    return Object.keys(o).length || (keepEmpty && Object.keys(v).length) ? o : undefined;
  };
  const SKIP_CFG = { containerStyle: 1, containerCss: 1, containerId: 1, css: 1, style: 1, className: 1 };

  /* Что таблица рисует сейчас: строки и колонки после сортировки, поиска, фильтров, группировки
     и скрытия, итоги и высота строк после переключения в настройках. Всё это получает холст внутри TableCanvas */
  const drawnGrid = (fiber) => propsInside(fiber, (p) => Array.isArray(p.rows) && Array.isArray(p.columns));
  /* Вторая половина аргументов renderCell: справочники из rowContextValue, состояние шапки и тема.
     Без холста (загрузка, карточки) остаётся то, что передал прототип */
  const drawnContext = (props, fiber) => {
    const inner = propsInside(fiber, (p) => !!p.ctxs && typeof p.ctxs === 'object' && !!p.ctxs.rowCtx);
    const themed = propsInside(fiber, (p) => !!p.theme && typeof p.theme === 'object' && 'bgCell' in p.theme);
    return {
      ctxs: inner ? inner.ctxs : { rowCtx: { ...props.rowContextValue }, headerCtx: { ...props.headerContextValue }, selectingRowCtx: {}, expandedRowsCtx: {} },
      theme: themed ? themed.theme : {},
      hovered: { cellHover: false, rowHover: false },
      active: { cellActive: false, rowActive: false },
    };
  };
  const isGroup = (row) => !!row && typeof row === 'object' && 'groupByKey' in row && Array.isArray(row.childRows);

  return function tableBlock(props, fiber, report) {
    const grid = drawnGrid(fiber);
    const context = drawnContext(props, fiber);
    const cfgIn = props.tableConfig || {};
    const tableConfig = {};
    Object.keys(cfgIn).forEach((k) => {
      if (SKIP_CFG[k]) { return; }
      if (k === 'collapsing' && cfgIn[k] && typeof cfgIn[k] === 'object') {
        const c = plain(cfgIn[k], 1, true) || {};
        if (isElement(cfgIn[k].titleRender)) { delete c.titleRender; const t = elementText(cfgIn[k].titleRender); if (t && !c.titleText) { c.titleText = t; } }
        tableConfig[k] = c;
        return;
      }
      const v = plain(cfgIn[k], 1, true);
      if (v !== undefined) { tableConfig[k] = v; }
    });

    /* Видимые строки: у дерева верхний уровень и раскрытые ветки */
    const rowsIn = Array.isArray(props.rows) ? props.rows : [];
    const sub = cfgIn.subRows && typeof cfgIn.subRows === 'object' ? cfgIn.subRows : null;
    const expandedRaw = sub && (Array.isArray(sub.expandedIdsState) ? sub.expandedIdsState[0] : sub.expandedIds);
    const expanded = expandedRaw instanceof Set ? expandedRaw : new Set(Array.isArray(expandedRaw) ? expandedRaw : []);
    const keyOf = (row, i) => { try { return sub && typeof sub.rowKeyGetter === 'function' ? sub.rowKeyGetter(row) : (row && row.id !== undefined ? row.id : i); } catch { return i; } };
    /* Итоги плагин ставит последней строкой таблицы. showDefault это только начальное состояние,
       потом пользователь мог их скрыть или вернуть */
    const totals = (grid ? grid.bottomSummaryRows : cfgIn.summaryRows && cfgIn.summaryRows.showDefault && props.bottomSummaryRows) || [];
    if (totals.length) { tableConfig.summaryRows = { ...tableConfig.summaryRows, showDefault: true }; } else { delete tableConfig.summaryRows; }
    /* Так же переключаются высота строк и колонка с чекбоксами */
    if (grid && typeof grid.rowSize === 'string' && tableConfig.rowSize) { tableConfig.rowSize = { ...tableConfig.rowSize, default: grid.rowSize }; }
    if (grid && !grid.columns.some((c) => c.key === 'checkbox-row')) { delete tableConfig.selecting; }
    const limit = MAX_ROWS - totals.length;
    let visible = [];
    const levels = new Map();
    (function walk(list, level) {
      list.forEach((row, i) => {
        levels.set(row, level);
        if (grid ? !sub : visible.length >= limit) { return; }
        visible.push({ row, level });
        if (!sub || typeof sub.getSubRows !== 'function') { return; }
        let kids = null;
        try { kids = sub.getSubRows(row); } catch { kids = null; }
        if (Array.isArray(kids) && kids.length && (grid || expanded.has(keyOf(row, i)))) { walk(kids, level + 1); }
      });
    })(rowsIn, 0);
    let total = sub ? visible.length : rowsIn.length;
    if (grid) {
      let deep = 0;
      const drawn = grid.rows.filter((row) => row && typeof row === 'object').map((row) => {
        if (isGroup(row)) { const level = row.groupParents ? String(row.groupParents).split(',').length : 0; deep = level + 1; return { row, level }; }
        return { row, level: deep || levels.get(row) || 0 };
      });
      total = drawn.length;
      visible = drawn.slice(0, limit);
    }
    /* Пустое состояние и ошибка это настройки на случай без строк: при строках плагин
       иначе соберёт пустую таблицу */
    if (visible.length) { delete tableConfig.emptyState; delete tableConfig.errorState; }

    /* Своя высота строк функцией: самая частая на видимых строках */
    if (typeof cfgIn.rowHeight === 'function') {
      const count = {};
      visible.forEach(({ row }) => { try { const h = cfgIn.rowHeight(row); if (typeof h === 'number') { count[h] = (count[h] || 0) + 1; } } catch { /* строка без высоты */ } });
      const best = Object.keys(count).sort((a, b) => count[b] - count[a])[0];
      if (best !== undefined) { tableConfig.rowHeight = Number(best); }
    }

    const cells = visible.concat(totals).map(() => ({}));
    /* Одна запись на столбец: одинаковая ошибка обычно во всех его строках */
    const broken = new Set();
    const problem = (title, place, error) => {
      if (broken.has(title + place)) { return; }
      broken.add(title + place);
      report('столбец «' + title + '», ' + place + ': ' + short(error && error.message ? error.message : error));
    };
    const column = (c, index) => {
      if (!c || typeof c !== 'object') { return null; }
      const col = {};
      Object.keys(c).forEach((k) => {
        if (k === 'children' || k === 'name' || k === 'renderCell') { return; }
        const v = plain(c[k], 1, false);
        if (v !== undefined) { col[k] = v; }
      });
      col.key = c.key === undefined ? 'c' + index : String(c.key);
      let name = typeof c.name === 'string' || typeof c.name === 'number' ? short(c.name) : (isElement(c.name) ? elementText(c.name) : '');
      /* Приписка в шапке под названием, как в эталоне: «BS (пояснение)» */
      if (typeof c.renderHeaderCell === 'function') {
        const drawn = render(c.renderHeaderCell, { column: c, columnIsSelected: false, drawArgs: {}, ...context });
        const head = drawn.text;
        if (drawn.error) { problem(name || col.key, 'шапка', drawn.error); }
        if (!name) { name = head.join(' '); } else if (head.length > 1 && head[0] === name) { name += ' (' + head.slice(1).join(' ') + ')'; }
      }
      col.name = name;
      if (Array.isArray(c.children)) {
        col.children = c.children.map((x, i) => column(x, index * 100 + i)).filter(Boolean);
        return col;
      }
      let align = null;
      const parts = [];
      const failed = (acc) => { if (acc.error) { problem(name || col.key, 'ячейка', acc.error); } };
      visible.forEach(({ row, level }, i) => {
        if (isGroup(row)) {
          const group = render(c.rowsGrouping && c.rowsGrouping.renderGroupCell, { row, column: c, childRows: row.childRows, colInd: index, rowInd: i, ...context });
          failed(group);
          if (group.text.length) { cells[i][col.key] = group.text.join(' '); }
          return;
        }
        const fn = level && c.subRow && typeof c.subRow.renderSubRowCell === 'function' ? c.subRow.renderSubRowCell : c.renderCell;
        const acc = render(fn, { row, column: c, colInd: index, rowInd: i, ...context }, level);
        failed(acc);
        let text = acc.text.join(' ');
        if (!text && typeof fn !== 'function' && row && c.key !== undefined) {
          const v = row[c.key];
          if (typeof v === 'string' || typeof v === 'number') { text = short(formatted(v, c.contentFormat), MAX_CELL); }
        }
        if (text) { cells[i][col.key] = text; }
        if (acc.align && acc.align !== 'left' && !align) { align = acc.align; }
        if (acc.parts[0]) { parts.push(acc.parts[0]); }
      });
      totals.forEach((row, i) => {
        const acc = render(c.renderSummaryCell, { row, column: c, colInd: index, rowInd: visible.length + i, ...context });
        failed(acc);
        const text = acc.text.join(' ');
        if (text) { cells[visible.length + i][col.key] = text; }
      });
      if (align && !col.align) { col.align = align; }
      /* Компонент в ячейке: свойства, одинаковые во всех строках (цвет бейджа по значению не общий) */
      if (parts.length) {
        const first = parts[0];
        const same = {};
        Object.keys(first).forEach((k) => {
          if (k === 'c' || k === 'text' || k === 'padding') { return; }
          if (parts.every((p) => p.c === first.c && JSON.stringify(p[k]) === JSON.stringify(first[k]))) { same[k] = first[k]; }
        });
        col.renderCell = { type: 'component', name: first.c, props: same };
      }
      return col;
    };
    let columnConfig = (Array.isArray(props.columnConfig) ? props.columnConfig : []).map((c, i) => column(c, i)).filter(Boolean);
    if (grid) {
      const order = grid.columns.map((c) => String(c.key));
      const shown = (list) => list.map((c) => (c.children ? Object.assign(c, { children: shown(c.children) }) : c)).filter((c) => (c.children ? c.children.length : order.indexOf(c.key) !== -1));
      const kept = shown(columnConfig);
      if (kept.length) { columnConfig = kept; }
      cells.forEach((r) => Object.keys(r).forEach((k) => { if (order.indexOf(k) === -1) { delete r[k]; } }));
      if (!columnConfig.some((c) => c.children)) { columnConfig.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key)); }
      /* Колонку с названиями групп таблица добавляет сама */
      const own = grid.columns.find((c) => /^_group/.test(String(c.key)));
      if (own && visible.some(({ row }) => isGroup(row))) {
        columnConfig.unshift({ key: String(own.key), name: typeof own.name === 'string' ? own.name : 'Группировка', ...(typeof own.width === 'number' ? { width: own.width } : {}) });
        visible.forEach(({ row }, i) => { if (isGroup(row)) { cells[i][own.key] = short(row.groupLabel !== undefined ? row.groupLabel : row.groupKey, MAX_CELL); } });
      }
    }
    const rows = cells.map((r, i) => (visible[i] && visible[i].level ? Object.assign(r, { level: visible[i].level }) : r));
    const b = { type: 'table', name: 'TableCanvas', tableConfig, columnConfig, rows };
    if (total > visible.length) { b.rowCount = total + totals.length; }
    return b;
  };
}

/* ——— снимок экрана ——— */

export type PixsoCapture = {
  json: Record<string, unknown>;
  text: string;
  fileName: string;
  report: { components: number; tables: number; placeholders: number; windows: number; unlabeled: string[]; lost: string[]; errors: string[] };
};

async function captureForPixso(root: HTMLElement, options: { title?: string; prototype?: string } = {}): Promise<PixsoCapture> {
  const lib = await loadLibrary();
  const owners = makeOwners(lib);
  const serialize = makeSerializer(lib);
  const tableOf = makeTables(lib);

  /* 1. Компоненты DAIS, которые нарисовал прототип: узел страницы → имя и волокно.
        На одном узле внутренний компонент важнее внешнего, он и нарисован */
  const labels = new Map();
  const parents = new Map();
  const rootFiber = currentFiberOf(root);
  if (!rootFiber) { throw new Error('Экран ещё не отрисован'); }
  (function walk(f, depth, parent) {
    for (; f; f = f.sibling) {
      parents.set(f, parent);
      const n = owners.daisName(f);
      if (n && !SERVICE.test(n) && isComponentFiber(f) && owners.byPrototype(f)) {
        const host = firstHost(f);
        if (host) { labels.set(host, { name: n, fiber: f }); }
      }
      if (depth < 4000) { walk(f.child, depth + 1, f); }
    }
  })(rootFiber.child, 0, null);
  /* Узлы, внутри которых есть компонент DAIS */
  const holders = new Set();
  labels.forEach((_, el) => { for (let p = el.parentElement; p && !holders.has(p); p = p.parentElement) { holders.add(p); } });

  const name = (el) => (labels.get(el) || {}).name || null;
  const propsCache = new Map();
  const propsOf = (el) => {
    if (!propsCache.has(el)) { const l = labels.get(el); propsCache.set(el, l ? serialize(l.fiber.memoizedProps) : {}); }
    return propsCache.get(el);
  };
  const rawProps = (el) => { const l = labels.get(el); return l ? l.fiber.memoizedProps || {} : {}; };
  const hasLabelInside = (el) => holders.has(el);

  const css = (el) => window.getComputedStyle(el);
  const round = (n) => Math.round(n);
  const isContents = (el) => css(el).display === 'contents';
  const box = (el) => {
    if (isContents(el)) {
      let r = null;
      for (let i = 0; i < el.children.length; i++) {
        const b = box(el.children[i]);
        if (!b || (!b.width && !b.height)) { continue; }
        if (!r) { r = { left: b.left, top: b.top, right: b.right, bottom: b.bottom }; } else {
          r.left = Math.min(r.left, b.left); r.top = Math.min(r.top, b.top); r.right = Math.max(r.right, b.right); r.bottom = Math.max(r.bottom, b.bottom);
        }
      }
      if (!r) { return null; }
      r.width = r.right - r.left; r.height = r.bottom - r.top;
      return r;
    }
    return el.getBoundingClientRect();
  };
  const visibleEl = (el) => {
    if (!el || el.nodeType !== 1) { return false; }
    if (/^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT|LINK|META)$/.test(el.tagName)) { return false; }
    const s = css(el);
    if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) { return false; }
    const b = box(el);
    return !!b && b.width > 0 && (b.height > 0 || parseFloat(s.flexGrow) > 0);
  };
  const kids = (el) => { const out = []; for (let i = 0; i < el.children.length; i++) { if (visibleEl(el.children[i])) { out.push(el.children[i]); } } return out; };
  const ownText = (el, links) => {
    const parts = [];
    (function walk(n) {
      for (let c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) { const t = c.nodeValue.replace(/\s+/g, ' ').trim(); if (t) { parts.push(t); } continue; }
        if (c.nodeType !== 1 || (name(c) && !(links && name(c) === 'Link')) || !visibleEl(c) || c.getAttribute('aria-hidden') === 'true') { continue; }
        walk(c);
      }
    })(el);
    return parts.join(' ').replace(/\s+/g, ' ').trim().slice(0, 200);
  };
  const anyText = (el) => (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
  const nearestLabels = (el) => {
    const out = [];
    (function walk(n) {
      for (let i = 0; i < n.children.length; i++) {
        const c = n.children[i];
        if (!visibleEl(c) && !isContents(c)) { continue; }
        if (name(c)) { out.push(c); continue; }
        if (hasLabelInside(c)) { walk(c); }
      }
    })(el);
    return out;
  };
  const iconName = (v) => (isIconName(v) ? v.replace(/^Icon/, '') : null);
  const parentContentWidth = (el) => {
    let p = el.parentElement;
    while (p && isContents(p)) { p = p.parentElement; }
    if (!p) { return 0; }
    const s = css(p), b = p.getBoundingClientRect();
    return b.width - (parseFloat(s.paddingLeft) || 0) - (parseFloat(s.paddingRight) || 0);
  };
  const widthOf = (el) => {
    const b = box(el), pw = parentContentWidth(el);
    if (!b) { return undefined; }
    if (pw && b.width >= pw - 2) { return 'fill'; }
    return round(b.width);
  };
  const flat = (a, b) => a.concat(b);

  const stats = { components: 0, placeholders: 0, tables: 0, stacks: 0, windows: 0, unlabeled: [], lost: [], errors: [] };

  /* Подписи выбранных пунктов у поля с несколькими значениями. null: поле с одним значением */
  function chosenLabels(el, p) {
    if (p.multiselect !== true && p.multiple !== true) { return null; }
    const { fiber } = labels.get(el), raw = fiber.memoizedProps;
    const items = new Map();
    (function walk(list) { (Array.isArray(list) ? list : []).forEach((x) => { if (x && typeof x === 'object') { items.set(x.value, x); walk(x.items); } }); })(raw.items);
    /* Без value выбор хранит само поле: его знают части внутри (Select) или контекст списка (Combobox) */
    const inner = propsInside(fiber, (x) => Array.isArray(x.value)) || propsInside(fiber, (x) => !!x.value && x.value.checked instanceof Map);
    const own = inner && (Array.isArray(inner.value) ? inner.value : [...items.keys()].filter((v) => inner.value.checked.get(v) === true && !(items.get(v).items || []).length));
    const value = Array.isArray(raw.value) ? raw.value : own;
    if (!value) { stats.errors.push('Поле ' + name(el) + ': не удалось прочитать выбранные значения'); return []; }
    return value.map((v) => { const item = items.get(v); return short(item && typeof raw.renderValue === 'function' ? raw.renderValue(item) : (item && item.label) || v); });
  }

  function componentBlock(el, n, p) {
    const b = { type: 'component', name: n, props: {} };
    const texts = {}, icons = {};
    Object.keys(p).forEach((k) => {
      const v = p[k];
      if (k === 'text') { b.text = String(v); return; }
      if (TEXT_KEYS[k]) { if (typeof v === 'string') { texts[k === 'subTitle' ? 'subtitle' : k] = v; } else if (v === true) { b.props[k] = true; } return; }
      if (k === 'badge' && v && typeof v === 'object' && !Array.isArray(v)) { b.badge = v; return; }
      if (k === 'children') { if (iconName(v)) { icons.icon = iconName(v); } return; }
      if (k === 'contentLeft' || k === 'contentRight') {
        if (iconName(v)) { icons[k === 'contentLeft' ? 'left' : 'right'] = iconName(v); } else { b.props[k] = v; }
        return;
      }
      if (iconName(v)) { icons[k] = iconName(v); return; }
      if (Array.isArray(v)) { b[k === 'breadcrumbs' ? 'breadcrumbs' : 'items'] = v; return; }
      b.props[k] = v;
    });
    if (INPUTS.test(n)) {
      const input = el.querySelector('input, textarea');
      if (input) {
        if (!texts.placeholder && input.getAttribute('placeholder')) { texts.placeholder = input.getAttribute('placeholder'); }
        /* Пароль в файл не попадает, длина тоже */
        if (input.value) { b.props.value = SECRET.test(input.type + ' ' + input.autocomplete) ? '••••••••' : String(input.value).slice(0, 200); }
      }
      /* Поле кнопкой (target="button-like"): выбранное написано на самой кнопке */
      if (!input) { const t = ownText(el); if (t && t !== texts.label && t !== texts.placeholder) { b.props.value = t; } }
      /* items это весь список, поэтому выбранное отдельно. В value то, что написано в поле:
         подписи через запятую или «Выбрано 2» */
      const chosen = chosenLabels(el, p);
      if (chosen) {
        b.selected = chosen;
        const inField = propsInside(labels.get(el).fiber, (x) => Array.isArray(x._chips));
        const shown = inField ? inField._chips.map((x) => x.label).join(', ') : '';
        if (shown) { b.props.value = shown.slice(0, 200); }
      }
      b.width = widthOf(el);
    } else if (!b.text && !texts.label && !texts.title && (TEXT_FROM_DOM.test(n) || !el.querySelector('button, input, textarea, select, a, [role="button"]'))) {
      const t = ownText(el, TYPOGRAPHY.test(n));
      if (t) { if (n === 'Counter' && b.props.count === undefined) { b.props.count = Number(t.replace(/\D/g, '')) || 0; } else { b.text = t; } }
    }
    if (TOGGLES.test(n)) {
      const input = el.querySelector('input');
      if (input) { delete b.props.defaultChecked; delete b.props.checked; if (input.checked) { b.props.checked = true; } }
    }
    if (p.stretch === true || p.stretching === 'filled') { b.width = 'fill'; }
    if (Object.keys(texts).length) { b.texts = texts; }
    if (Object.keys(icons).length) { b.icons = icons; }
    if (b.width === undefined) { delete b.width; }
    return b;
  }

  /* Выбранный пункт: у самого пункта (isActive, checked …), у провайдера выше (SegmentProvider selected) или в разметке */
  function itemActive(groupEl, itemEl) {
    const ip = rawProps(itemEl);
    if (ip.isActive === true || ip.active === true || ip.selected === true || ip.checked === true || ip.isSelected === true) { return true; }
    if (ip.value !== undefined) {
      const l = labels.get(groupEl);
      for (let f = l && l.fiber, i = 0; f && i < 30; f = parents.get(f), i++) {
        const pp = f.memoizedProps;
        if (!pp || typeof pp !== 'object') { continue; }
        const sel = pp.selected !== undefined ? pp.selected : (pp.selectedValue !== undefined ? pp.selectedValue : undefined);
        if (sel === undefined) { continue; }
        if (Array.isArray(sel)) { return sel.indexOf(ip.value) !== -1; }
        if (sel instanceof Set) { return sel.has(ip.value); }
        return sel === ip.value;
      }
    }
    const a = (x) => itemEl.getAttribute(x);
    return a('aria-selected') === 'true' || a('aria-pressed') === 'true' || a('aria-checked') === 'true' || a('data-state') === 'active';
  }

  function itemsBlock(el, n, p) {
    const b = componentBlock(el, n, p);
    delete b.text;
    delete b.items;
    b.items = nearestLabels(el).filter((x) => ITEM_PART.test(name(x))).map((ti) => {
      const tp = propsOf(ti);
      const item = { text: typeof tp.label === 'string' ? tp.label : (typeof tp.text === 'string' ? tp.text : ownText(ti) || short(anyText(ti))) };
      if (itemActive(el, ti)) { item.active = true; }
      const c = nearestLabels(ti).filter((x) => name(x) === 'Counter')[0];
      if (c) { const cp = propsOf(c); item.counter = { view: cp.view || 'default', count: cp.count !== undefined ? cp.count : (Number(anyText(c).replace(/\D/g, '')) || 0) }; }
      else if (/^\d+$/.test(String(tp.contentRight))) { item.counter = { view: 'default', count: Number(tp.contentRight) }; }
      const ic = iconName(tp.contentLeft); if (ic) { item.icon = ic; }
      return item;
    });
    return b;
  }

  function groupBlock(el, n, p) {
    const b = componentBlock(el, n, p);
    delete b.text;
    b.children = nearestLabels(el).map(convert).reduce(flat, []);
    return b;
  }

  function pageTitleBlock(el, p) {
    const b = { type: 'pageTitle' };
    const crumbs = rawProps(el).breadcrumbs;
    const path = (Array.isArray(crumbs) ? crumbs : (crumbs && crumbs.items) || []).map((x) => short(x && typeof x === 'object' ? x.title || x.label || x.text || '' : x || '')).filter(Boolean);
    if (path.length) { b.breadcrumbs = path; }
    const h = el.querySelector('h1, h2, h3, [role="heading"]');
    b.title = p.title || (h ? anyText(h) : '');
    if (p.subtitle || p.subTitle) { b.subtitle = p.subtitle || p.subTitle; }
    if (p.showBackButton === true) { b.back = true; }
    let right = [];
    nearestLabels(el).forEach((c) => { right = right.concat(rightParts(c)); });
    if (right.length) { b.right = right; }
    return b;
  }
  function rightParts(el) {
    const n = name(el);
    if (LAYOUT[n]) { return nearestLabels(el).map(rightParts).reduce(flat, []); }
    if (n === 'Breadcrumbs') { return []; }
    return convert(el);
  }

  /* Графики: заглушка своего размера, в подписи название и данные */
  function chartBlock(el, n) {
    const raw = rawProps(el);
    const d = raw.data && typeof raw.data === 'object' ? raw.data : {};
    const items = Array.isArray(d.items) ? d.items.slice(0, 12).map((i) => (i && typeof i === 'object' ? short((i.name || i.label || i.id || '') + ' ' + (i.value !== undefined ? i.value : '')) : short(i))) : [];
    const title = short(d.title || raw.title || '');
    if (!items.length && raw.value !== undefined) { items.push(short(raw.value)); }
    const label = (title ? title + ' ' : '') + '(' + n + (d.unit || raw.unit ? ', ' + short(d.unit || raw.unit) : '') + (items.length ? ': ' + items.join(', ') : '') + ')';
    const b = box(el);
    stats.placeholders++;
    stats.unlabeled.push(n);
    return { type: 'placeholder', label: label.trim(), reason: 'График ' + n + ' из DAIS ' + lib.version + ', пары в таблице соответствий плагина пока нет', width: widthOf(el), height: b ? round(b.height) : 240 };
  }

  /* ——— слоты шаблонных компонентов: содержимое слотов блоками ——— */
  function slotContent(v) { return isElement(v) || (Array.isArray(v) && v.some(slotContent)); }
  function slotElements(v, out) {
    if (Array.isArray(v)) { v.forEach((x) => slotElements(x, out)); return out; }
    if (!isElement(v)) { return out; }
    if (v.type === FRAGMENT) { return slotElements(v.props && v.props.children, out); }
    out.push(v);
    return out;
  }
  function hostNodes(f, out) {
    if (f.tag === 5) { if (f.stateNode && f.stateNode.nodeType === 1) { out.push(f.stateNode); } return; }
    for (let c = f.child; c; c = c.sibling) { hostNodes(c, out); }
  }
  function slotNodes(owner, value) {
    const out = [];
    slotElements(value, []).forEach((v) => {
      let hit = null, byType = null;
      (function walk(f, depth) {
        for (; f && !hit; f = f.sibling) {
          if (f.memoizedProps === v.props) { hit = f; return; }
          if (!byType && f.elementType === v.type) { byType = f; }
          if (depth < 400) { walk(f.child, depth + 1); }
        }
      })(owner.child, 0);
      if (hit || byType) { hostNodes(hit || byType, out); }
    });
    return out.filter((x, i) => out.indexOf(x) === i);
  }
  function slotsOf(el, p, atom) {
    const names = Object.keys(p).filter((k) => p[k] === true && (atom ? ATOM_CONTENT_SLOTS.indexOf(k) !== -1 : !ATOM_SLOTS[k]));
    if (!names.length) { return null; }
    const owner = labels.get(el).fiber;
    let slots = null;
    names.forEach((k) => {
      const v = owner.memoizedProps[k];
      if (!slotContent(v)) { return; }
      const blocks = slotNodes(owner, v).filter((x) => visibleEl(x) || isContents(x)).map(nodeBlocks).reduce(flat, []);
      if (blocks.length) { slots = slots || {}; slots[k] = blocks; }
    });
    return slots;
  }
  function ownTextWithout(el, slots) {
    let t = ownText(el);
    Object.keys(slots).forEach((k) => {
      (slots[k] || []).forEach((sb) => {
        const s = sb && (sb.text || (sb.texts && (sb.texts.label || sb.texts.title)));
        if (s && t.indexOf(s) !== -1) { t = t.replace(s, '').replace(/\s+/g, ' ').trim(); }
      });
    });
    return t;
  }

  /* ——— окна поверх страницы: DrawerDF и ModalDF рисуются порталом вне экрана ——— */
  function flatBlocks(list) {
    let out = [];
    list.forEach((b) => { if (b && b.type === 'stack' && b.direction === 'column') { out = out.concat(b.children || []); } else if (b) { out.push(b); } });
    return out;
  }
  function partContent(el) { return kids(el).length ? flatBlocks(containerBlocks(el)) : []; }
  function windowParts(el) {
    const found = { header: null, main: null, footer: null };
    (function walk(n) {
      nearestLabels(n).forEach((c) => {
        const m = String(name(c) || '').match(WINDOW_PART);
        if (!m) { return; }
        const kind = m[2] === 'Header' ? 'header' : (m[2] === 'Footer' ? 'footer' : (m[2] === 'Main' ? 'wrap' : 'main'));
        if (kind === 'wrap') { if (!found.main && !nearestLabels(c).some((x) => WINDOW_PART.test(name(x)))) { found.main = c; } else { walk(c); } return; }
        if (!found[kind]) { found[kind] = c; }
      });
    })(el);
    return found;
  }
  function windowBlock(el, n, p) {
    stats.components++;
    const b = { type: 'component', name: n, props: {} };
    Object.keys(p).forEach((k) => {
      if (p[k] === true && /^(header|main|footer|overlay)$/.test(k)) { return; }
      if (/^(opened|isOpen|checked|indeterminate|disabled|closeOnEsc|closeOnOverlayClick)$/.test(k)) { return; }
      b.props[k] = p[k];
    });
    const parts = windowParts(el), slots = {}, boxes = [];
    if (parts.header) {
      const hp = propsOf(parts.header);
      const hb = componentBlock(parts.header, n + '.Header', hp);
      delete hb.text;
      if (hp.showBackButton === true) { b.back = true; }
      slots.header = [hb];
      boxes.push(box(parts.header));
    }
    if (parts.main) { slots.main = partContent(parts.main); boxes.push(box(parts.main)); }
    if (parts.footer) {
      const fl = [];
      (function grab(list) {
        list.forEach((x) => {
          if (!x || x.type === 'spacer') { return; }
          if (x.type === 'stack') { grab(x.children || []); return; }
          fl.push(x);
        });
      })(partContent(parts.footer));
      slots.footer = fl;
      boxes.push(box(parts.footer));
    }
    if (p.showBackButton === true) { b.back = true; }
    if (Object.keys(slots).length) { b.slots = slots; }
    let r = null;
    boxes.filter(Boolean).forEach((x) => {
      if (!r) { r = { left: x.left, top: x.top, right: x.right, bottom: x.bottom }; return; }
      r.left = Math.min(r.left, x.left); r.top = Math.min(r.top, x.top); r.right = Math.max(r.right, x.right); r.bottom = Math.max(r.bottom, x.bottom);
    });
    if (r) {
      const vw = window.innerWidth;
      const placement = Math.abs(vw - r.right) < 40 ? 'right' : (r.left < 40 ? 'left' : 'center');
      b.window = { placement, width: round(r.right - r.left), height: round(r.bottom - r.top), viewport: [vw, window.innerHeight] };
    }
    return b;
  }
  /* Подтверждение получает заголовок, текст и кнопки одним объектом content. Места под них в плагине
     есть у ModalDF, поэтому окно уходит им, а настоящее имя и вид остаются рядом */
  function confirmationBlock(el, p) {
    const part = (x) => el.querySelector('.modalDF_' + x);
    const body = part('content'), footer = part('footer'), content = rawProps(el).content || {};
    const b = { type: 'component', name: 'ModalDF', from: 'ModalDFConfirmation', ...(p.view ? { view: p.view } : {}), props: {} };
    stats.components++;
    const slots = { header: [{ type: 'component', name: 'ModalDF.Header', props: {}, texts: { title: short(part('header-title') ? anyText(part('header-title')) : content.header || '') } }] };
    if (body) { slots.main = hasLabelInside(body) ? partContent(body) : (anyText(body) ? [{ type: 'component', name: 'BodyM', props: {}, text: short(anyText(body)) }] : []); }
    const buttons = [[content.secondaryButton, 'secondary'], [content.mainButton, 'accent']].filter(([x]) => x)
      .map(([x, view]) => ({ type: 'component', name: 'Button', props: { size: 's', view, ...serialize(x), text: undefined }, text: short(x.text || (typeof x.children === 'string' ? x.children : '')) }));
    if (content.footer && footer) { slots.footer = partContent(footer); } else if (buttons.length) { slots.footer = buttons; }
    b.slots = slots;
    const r = box(part('root') || el);
    b.window = { placement: 'center', width: round(r.width), height: round(r.height), viewport: [window.innerWidth, window.innerHeight] };
    return b;
  }
  function overlays() {
    const out = [], seen = [];
    labels.forEach((l, el) => {
      if (root.contains(el) || !document.body.contains(el)) { return; }
      const n = l.name;
      const isWin = WINDOWS.test(n), isPart = WINDOW_PART.test(n);
      if (!isWin && !isPart) { return; }
      if (seen.some((s) => s.contains(el))) { return; }
      if (n === 'ModalDFConfirmation') {
        const view = el.querySelector('.modalDF_root');
        if (!view && rawProps(el).opened) { stats.errors.push('Окно ModalDFConfirmation открыто, но его разметка не узнана'); }
        if (visibleEl(view)) { seen.push(el); out.push(confirmationBlock(el, propsOf(el))); }
        return;
      }
      if (isWin) {
        if (!visibleEl(el) && !hasLabelInside(el)) { return; }
        seen.push(el);
        out.push(windowBlock(el, n, propsOf(el)));
        return;
      }
      /* Часть без своего окна: окно это общий предок частей */
      const owner = String(n).match(WINDOW_PART)[1];
      let host = el.parentElement;
      while (host && host.parentElement && host.parentElement !== document.body && !Array.from(labels.keys()).some((x) => host.contains(x) && x !== el && WINDOW_PART.test(labels.get(x).name))) { host = host.parentElement; }
      if (!host || seen.some((s) => s === host || s.contains(host))) { return; }
      if (!visibleEl(el)) { return; }
      seen.push(host);
      out.push(windowBlock(host, owner, {}));
    });
    return out;
  }
  /* ——— виджет: подписи шапки в texts, тело и футер в слоте content, места под футер в шаблоне Pixso нет ——— */
  function widgetBlock(el, p) {
    stats.components++;
    const found = {};
    (function walk(n) {
      nearestLabels(n).forEach((c) => {
        const m = String(name(c) || '').match(WIDGET_PART);
        if (m && !found[m[1]]) { found[m[1]] = c; } else if (!m && name(c) !== 'Widget') { walk(c); }
      });
    })(el);
    const b = { type: 'component', name: 'Widget', props: {} };
    Object.keys(p).forEach((k) => { if (p[k] !== true && !Array.isArray(p[k])) { b.props[k] = p[k]; } });
    if (found.Header) {
      const h = componentBlock(found.Header, 'Widget.Header', propsOf(found.Header));
      if (h.texts) { b.texts = h.texts; }
      const badge = h.badge || nearestLabels(found.Header).filter((x) => name(x) === 'Badge').map((x) => ({ text: propsOf(x).text || ownText(x) }))[0];
      if (badge) { b.badge = badge; }
    }
    const content = [found.Content, found.Footer].filter(Boolean).map(partContent).reduce(flat, []);
    if (content.length) { b.slots = { content }; }
    b.width = widthOf(el);
    return b;
  }
  /* Карточка это белая поверхность. Когда внутри виджет, поверхность даёт он, а соседи встают в его тело */
  function cardBlocks(el) {
    const blocks = containerBlocks(el);
    const list = flatBlocks(blocks);
    const widgets = list.filter((b) => b.name === 'Widget');
    if (widgets.length !== 1 || list.length === 1) { return blocks; }
    const at = list.indexOf(widgets[0]);
    const content = (widgets[0].slots && widgets[0].slots.content) || [];
    widgets[0].slots = { content: list.slice(0, at).concat(content, list.slice(at + 1)) };
    return [widgets[0]];
  }
  function windowPartBlocks(el, n, p) {
    const b = componentBlock(el, n, p);
    delete b.text;
    b.children = partContent(el);
    return [b];
  }

  const done = new Set();
  /* Компоненты внутри, которым в самом блоке места не нашлось: встают следом, поля ввода их только называют */
  function nested(el, n) {
    const rest = nearestLabels(el).filter((x) => !done.has(x) && !ITEM_PART.test(name(x)) && !(name(x) === 'Link' && TYPOGRAPHY.test(n)));
    if (!rest.length) { return []; }
    if (INPUTS.test(n)) { rest.forEach((x) => stats.lost.push(n + ' → ' + name(x))); return []; }
    return rest.map(convert).reduce(flat, []);
  }
  function convert(el) {
    done.add(el);
    const blocks = convertOne(el);
    const n = name(el);
    if (LAYOUT[n] || WRAPPERS.test(n) || GROUPS[n] || CHARTS.test(n) || WINDOW_PART.test(n) || WINDOWS.test(n) || /^(Widget|PageTitle|TableCanvas)/.test(n)) { return blocks; }
    return blocks.concat(nested(el, n));
  }
  function convertOne(el) {
    const n = name(el), p = propsOf(el);
    if (WRAPPERS.test(n) && hasLabelInside(el)) { return containerBlocks(el); }
    if (n === 'Card') { return cardBlocks(el); }
    if (LAYOUT[n]) { return containerBlocks(el); }
    if (n === 'Widget') { return [widgetBlock(el, p)]; }
    if (WINDOWS.test(n)) { return [windowBlock(el, n, p)]; }
    if (/(Content|Main|Footer)$/.test(n) && WINDOW_PART.test(n)) { return windowPartBlocks(el, n, p); }
    if (n === 'PageTitle') { stats.components++; return [pageTitleBlock(el, p)]; }
    if (n === 'TableCanvas') {
      stats.tables++;
      const t = tableOf(rawProps(el), labels.get(el).fiber, (text) => stats.errors.push('Таблица, ' + text));
      const w = widthOf(el);
      if (w !== undefined) { t.width = w; }
      return [t];
    }
    if (CHARTS.test(n)) { return [chartBlock(el, n)]; }
    stats.components++;
    if (ITEM_GROUPS.test(n)) { return [itemsBlock(el, n, p)]; }
    if (n === 'Accordion') {
      const ab = componentBlock(el, n, p);
      delete ab.text;
      const opened = nearestLabels(el).filter((x) => name(x) === 'AccordionItem');
      ab.items = opened.map((x) => {
        done.add(x);
        const xp = propsOf(x), it = { text: String(xp.title || ownText(x)).slice(0, 120) };
        if (xp.opened === true) { it.active = true; }
        return it;
      });
      return [ab].concat(opened.map((x) => nested(x, 'AccordionItem')).reduce(flat, []));
    }
    if (GROUPS[n]) { return [groupBlock(el, n, p)]; }
    if (n === 'Tree') {
      const tb = componentBlock(el, n, p);
      const nodes = Array.from(el.querySelectorAll('[role="treeitem"]')).filter(visibleEl);
      if (nodes.length) { tb.items = nodes.slice(0, 60).map((x) => ({ text: short(anyText(x)), level: x.querySelectorAll('.rc-tree-indent-unit').length })); }
      return [tb];
    }
    if (n === 'EmptyState') {
      const raw = rawProps(el), eb = componentBlock(el, n, p);
      delete eb.items;
      const buttons = (raw.buttons || []).concat(raw.extraButton || []).filter((x) => x && x.props);
      if (buttons.length) { eb.buttons = buttons.map((x) => ({ type: 'component', name: /link/i.test(x.type) ? 'LinkButton' : 'Button', props: { size: 's', ...serialize(x.props), text: undefined }, text: short(x.props.text || (typeof x.props.children === 'string' ? x.props.children : '')) })); }
      return [eb];
    }
    const b = componentBlock(el, n, p);
    let sl = null;
    try { sl = slotsOf(el, p); } catch { sl = null; }
    if (sl) {
      b.slots = sl;
      Object.keys(sl).forEach((k) => { delete b.props[k]; });
      delete b.text;
    }
    let asl = null;
    try { asl = slotsOf(el, p, true); } catch { asl = null; }
    if (asl) {
      b.slots = b.slots || {};
      Object.keys(asl).forEach((k) => { b.slots[k] = asl[k]; });
      if (b.text) { const t2 = ownTextWithout(el, asl); if (t2 !== b.text) { if (t2) { b.text = t2; } else { delete b.text; } } }
    }
    return [b];
  }

  /* ——— раскладка без компонентов DAIS ——— */
  const isFlex = (s) => s.display.indexOf('flex') >= 0 || s.display.indexOf('grid') >= 0;
  const directionOf = (s) => {
    if (s.display.indexOf('flex') >= 0) { return s.flexDirection.indexOf('row') === 0 ? 'row' : 'column'; }
    if (s.display.indexOf('grid') >= 0) { return (s.gridTemplateColumns || '').split(' ').filter(Boolean).length > 1 ? 'row' : 'column'; }
    return 'column';
  };
  const middle = (list) => { const d = list.filter((x) => x >= 0).sort((x, y) => x - y); return d.length ? round(d[Math.floor(d.length / 2)]) : 0; };
  const gapOf = (s, row, children) => {
    const g = parseFloat(row ? s.columnGap : s.rowGap);
    if (g > 0) { return round(g); }
    const d = [];
    for (let i = 1; i < children.length; i++) {
      const a = box(children[i - 1]), b = box(children[i]);
      if (a && b) { d.push(row ? b.left - a.right : b.top - a.bottom); }
    }
    return middle(d);
  };
  const paddingOf = (s) => {
    const p = [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map((x) => round(parseFloat(x) || 0));
    if (!p[0] && !p[1] && !p[2] && !p[3]) { return undefined; }
    if (p[0] === p[1] && p[1] === p[2] && p[2] === p[3]) { return p[0]; }
    return p;
  };
  /* Браузеры называют край по-разному: flex-end, flow-end или end */
  const edge = (v) => String(v || '').replace(/^(flex|flow)-/, '');
  const ALIGN = { center: 'center', start: 'start', end: 'end' };
  const isSpacer = (el) => {
    const s = css(el);
    if (!(parseFloat(s.flexGrow) > 0)) { return false; }
    if (hasLabelInside(el) || anyText(el)) { return false; }
    return s.backgroundColor === 'rgba(0, 0, 0, 0)' || s.backgroundColor === 'transparent';
  };
  const hasLook = (el, s) => {
    if (anyText(el)) { return true; }
    if (el.querySelector('img, svg, canvas, video')) { return true; }
    if (s.backgroundColor && s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent') { return true; }
    if (parseFloat(s.borderTopWidth) > 0 || parseFloat(s.borderLeftWidth) > 0) { return true; }
    return !!el.getAttribute('aria-label');
  };
  /* Свои детали раскладок DAIS: разделитель SplitView, ручки GridDND */
  const isInternal = (el) => {
    if (name(el) || hasLabelInside(el)) { return false; }
    const f = fiberOf(el);
    return !!f && !f._debugSource && /^(SplitView|GridDND)$/.test(owners.ownerName(f) || '');
  };
  function leafBlocks(el) {
    const s = css(el), b = box(el);
    if (!b || b.width < 8 || b.height < 8 || !hasLook(el, s)) { return []; }
    /* Служебные узлы самого DAIS без текста */
    const f = fiberOf(el);
    if (f && !anyText(el) && !owners.byPrototype(f)) { return []; }
    const label = el.getAttribute('aria-label') || el.getAttribute('title') || anyText(el).slice(0, 60) || 'Блок';
    stats.placeholders++;
    stats.unlabeled.push(label);
    return [{ type: 'placeholder', label, reason: 'В прототипе свой блок, не из DAIS', width: widthOf(el), height: round(b.height) }];
  }
  /* Ширины в ряду. «Во всю ширину» блок сообщает про свою обёртку, а в ряду так тянется
     только самый широкий, остальные получают ширину числом. Ряд с пустым местом не растягиваем */
  function rowChildren(cells, free) {
    const max = Math.max(...cells.map((c) => c.w));
    return cells.map((c) => {
      const width = !free && c.w >= max - 4 ? 'fill' : round(c.w);
      if (c.blocks.length > 1) { return [{ type: 'stack', direction: 'column', gap: 0, width, children: c.blocks }]; }
      if (c.blocks[0] && c.blocks[0].width === 'fill') { c.blocks[0].width = width; }
      return c.blocks;
    }).reduce(flat, []);
  }
  /* Сетка в несколько строк и блоки, поставленные координатами: режем по просветам на строки и колонки */
  function cut(items) {
    if (items.length === 1) { return nodeBlocks(items[0].el); }
    const split = (from, to) => {
      const groups = [];
      items.slice().sort((x, y) => x.b[from] - y.b[from]).forEach((it) => {
        const last = groups[groups.length - 1];
        if (last && it.b[from] < last.end - 1) { last.items.push(it); last.end = Math.max(last.end, it.b[to]); } else { groups.push({ items: [it], start: it.b[from], end: it.b[to] }); }
      });
      return groups;
    };
    const rows = split('top', 'bottom');
    const groups = rows.length > 1 ? rows : split('left', 'right');
    if (groups.length === 1) { return items.map((it) => nodeBlocks(it.el)).reduce(flat, []); }
    stats.stacks++;
    const gap = middle(groups.slice(1).map((g, i) => g.start - groups[i].end));
    if (rows.length > 1) { return [{ type: 'stack', direction: 'column', gap, width: 'fill', children: rows.map((g) => cut(g.items)).reduce(flat, []) }]; }
    return [{ type: 'stack', direction: 'row', gap, width: 'fill', children: rowChildren(groups.map((g) => ({ w: g.end - g.start, blocks: cut(g.items) })), false) }];
  }
  function needsCut(s, list) {
    if (list.length < 2) { return false; }
    if (list.some((c) => css(c).position === 'absolute')) { return true; }
    if (!isFlex(s) || directionOf(s) !== 'row') { return false; }
    const boxes = list.map(box).filter(Boolean);
    return boxes.some((x) => boxes.some((y) => y.top >= x.bottom - 1 && y.height > 0));
  }
  function containerBlocks(el) {
    const parts = (x) => kids(x).filter((c) => !isInternal(c));
    let list = parts(el);
    while (list.length === 1 && !name(list[0]) && !list[0].getAttribute('aria-label')) { el = list[0]; list = parts(el); }
    if (list.length === 1 && name(list[0])) { return convert(list[0]); }
    if (!list.length) { return leafBlocks(el); }
    const s = css(isContents(el) && el.children[0] ? el.children[0] : el);
    if (needsCut(s, list)) {
      const items = list.map((c) => ({ el: c, b: box(c) })).filter((x) => x.b);
      /* Меню поверх карточки: лежит внутри соседа, своего места в раскладке нет */
      const inside = (x, y) => x !== y && css(x.el).position === 'absolute' && x.b.left >= y.b.left - 1 && x.b.right <= y.b.right + 1 && x.b.top >= y.b.top - 1 && x.b.bottom <= y.b.bottom + 1;
      return cut(items.filter((x) => !items.some((y) => inside(x, y) && !inside(y, x))));
    }
    const row = isFlex(s) && directionOf(s) === 'row';
    const gap = gapOf(s, row, list);
    let children = [];
    if (row) {
      const cells = list.map((c) => (isSpacer(c) ? { spacer: true } : { w: box(c).width, blocks: nodeBlocks(c) }));
      const real = cells.filter((c) => !c.spacer);
      const used = real.reduce((sum, c) => sum + c.w, 0) + gap * (list.length - 1);
      const inner = box(el).width - (parseFloat(s.paddingLeft) || 0) - (parseFloat(s.paddingRight) || 0);
      const free = real.length !== cells.length || used < inner - 8;
      const ready = real.length ? rowChildren(real, free) : [];
      if (real.length === cells.length) { children = ready; } else {
        cells.forEach((c) => { children = children.concat(c.spacer ? [{ type: 'spacer' }] : c.blocks); });
      }
      if (free && children.length && edge(s.justifyContent) === 'end') { children.unshift({ type: 'spacer' }); }
    } else {
      list.forEach((c) => { children = children.concat(nodeBlocks(c)); });
    }
    if (children.length === 1 && !row) { return children; }
    if (!children.length) { return []; }
    stats.stacks++;
    const st = { type: 'stack', direction: row ? 'row' : 'column', gap };
    const pad = paddingOf(s); if (pad !== undefined) { st.padding = pad; }
    const al = ALIGN[edge(s.alignItems)]; if (al) { st.align = al; }
    if (s.justifyContent === 'space-between') { st.justify = 'between'; }
    st.width = widthOf(el);
    st.children = children;
    return [st];
  }
  function nodeBlocks(el) {
    if (name(el)) { return convert(el); }
    if (!hasLabelInside(el)) { return leafBlocks(el); }
    return containerBlocks(el);
  }
  function tidy(list) {
    const out = [];
    list.forEach((b) => {
      const prev = out[out.length - 1];
      if (prev && prev.type === 'table' && !prev.footer && b.type === 'component' && b.name === 'Pagination') { prev.footer = b; return; }
      if (b.children) { b.children = tidy(b.children); }
      out.push(b);
    });
    return out;
  }

  /* 2. Экран сверху вниз */
  let body = tidy(containerBlocks(root));
  const wins = overlays();
  stats.windows = wins.length;
  /* Корневая колонка: поле страницы и зазор 24 ставит сам плагин, обёртку снимаем */
  if (body.length === 1 && body[0].type === 'stack' && body[0].direction === 'column') { body = body[0].children; }

  /* Имя экрана: заголовок страницы и выбранный сегмент или вкладка */
  let title = '';
  let part = '';
  (function find(list) {
    list.forEach((b) => {
      if (!b) { return; }
      if (!title && b.type === 'pageTitle' && b.title) { title = b.title; }
      if (!part && b.type === 'component' && b.name !== 'List' && ITEM_GROUPS.test(b.name) && Array.isArray(b.items)) {
        const a = b.items.find((x) => x && x.active);
        if (a && a.text && b.items.length > 1) { part = a.text; }
      }
      if (b.children) { find(b.children); }
    });
  })(body);
  const screenName = (title || options.title || document.title || 'Экран прототипа') + (part ? ' · ' + part : '');

  const json = {
    format: FORMAT,
    screen: { name: screenName, width: 1920, layout: 'finai-page', theme: 'light' },
    source: { from: 'prototype', ...(options.prototype ? { prototype: options.prototype } : {}), ds: 'DAIS @daisforge/ui ' + lib.version, captured: new Date().toISOString(), viewport: [window.innerWidth, window.innerHeight], tool: TOOL },
    body,
  };
  if (wins.length) { json.overlays = wins; }
  const report = { components: stats.components, tables: stats.tables, placeholders: stats.placeholders, windows: stats.windows, unlabeled: stats.unlabeled, lost: stats.lost, errors: stats.errors };
  const text = JSON.stringify(json, null, 1);
  const fileName = screenName.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120) + '.json';
  return { json, text, fileName, report };
}

/** Экран, который сейчас открыт в шаблоне. Общая точка входа для меню и npm run export:pixso */
export function capturePrototype(slug: string): Promise<PixsoCapture> {
  const screen = document.querySelector<HTMLElement>('[data-prototype]');
  if (!screen || screen.dataset.prototype !== slug) { return Promise.reject(new Error('Экран не найден')); }
  return captureForPixso(screen, { title: document.title, prototype: `src/prototypes/${slug}/index.tsx` });
}
