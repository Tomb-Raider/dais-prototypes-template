/*
 * Метки DAIS для «Скопировать для Pixso».
 *
 * Каждый компонент библиотеки оборачивается тонкой обёрткой: она ничего не меняет
 * в самом компоненте, только дописывает в разметку два атрибута
 *   data-dais="Button"
 *   data-dais-props='{"view":"accent","contentLeft":"IconDownload"}'
 * В data-dais-props только то, что влияет на вид: включённые булевы, значения,
 * отличные от умолчания, заполненные слоты (у иконки её имя), короткие тексты.
 *
 * Два способа поставить метку (таблица строится в spec.mjs, проверка в root-check.json):
 *   attr  компонент сам передаёт лишние атрибуты на свой корневой узел
 *   wrap  не передаёт или кладёт их глубже: тогда после отрисовки атрибуты
 *         ставятся на первый узел, который он нарисовал. Обёрток в разметке нет
 * У attr после отрисовки проверяется, дошла ли метка, и если нет, тоже ставится
 * на первый узел. Закладка перед снимком зовёт window.__DAIS_LABELS__.refresh()
 *
 * Файл подключает плагин Vite vite-plugin.mjs виртуальным модулем.
 * Пакет @daisforge/ui в node_modules не правится.
 */
import { Component, createElement, forwardRef, isValidElement } from 'react';

const MARK = Symbol.for('dais.label');
/* Версия меток для закладки «Скопировать для Pixso»: подставляет vite-plugin.mjs */
const VERSION = '__DAIS_LABELS_VERSION__';
try { if (typeof window !== 'undefined') { window.__DAIS_LABELS__ = { version: VERSION, format: 1 }; } } catch (e) { /* без окна, например при сборке */ }
const MAX_TEXT = 120;
const MAX_ROWS = 20;
const GENERIC_TEXT = ['title', 'text', 'label', 'subtitle', 'subTitle', 'placeholder', 'description', 'caption'];
const SKIP_STATICS = { $$typeof: 1, render: 1, type: 1, compare: 1, displayName: 1, defaultProps: 1, propTypes: 1, length: 1, name: 1, prototype: 1, caller: 1, arguments: 1, _payload: 1, _init: 1, contextTypes: 1, childContextTypes: 1 };

/* Таблица пропсов и умолчаний доступна закладке: в метке только отличия от
   умолчаний, а в JSON для Pixso закладка дописывает умолчания обратно */
export function registerSpec(spec) {
  try { if (typeof window !== 'undefined' && window.__DAIS_LABELS__ && spec) { window.__DAIS_LABELS__.spec = spec; } } catch (e) { /* без окна */ }
}

/* Имена элементов холста таблицы по самим функциям: в боевой сборке имена сжаты */
let canvasNames = null;
export function registerCanvas(canvas) {
  if (!canvas || typeof canvas !== 'object') { return; }
  canvasNames = new Map();
  Object.keys(canvas).forEach((k) => { if (canvas[k]) { canvasNames.set(canvas[k], k); } });
}

function typeName(t) {
  if (!t || typeof t === 'string') { return null; }
  if (t[MARK]) { return t[MARK]; }
  if (canvasNames && canvasNames.has(t)) { return 'Canvas.' + canvasNames.get(t); }
  return t.displayName || t.name || (t.render && (t.render.displayName || t.render.name)) || (t.type && (t.type.displayName || t.type.name)) || null;
}

/* Иконка Plasma (IconDownload), но не компонент с именем на Icon (IconButton, IconTabItem) */
function isIconName(n) { return typeof n === 'string' && /^Icon[A-Z0-9]/.test(n) && !/^Icon(Button|TabItem|Tab)/.test(n); }

function short(v) { return String(v).replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT); }

/* Слот: строка как есть, иконка своим именем, остальное «заполнен» */
function slotValue(v) {
  if (typeof v === 'string' || typeof v === 'number') { const s = short(v); return s || undefined; }
  if (isValidElement(v)) { const n = typeName(v.type); return isIconName(n) ? n : true; }
  if (Array.isArray(v)) { return v.length ? true : undefined; }
  return v ? true : undefined;
}

/* children берём, только если это иконка (IconButton) или короткий текст */
function childrenValue(v) {
  if (typeof v === 'string' || typeof v === 'number') { return undefined; }
  if (isValidElement(v)) { const n = typeName(v.type); return isIconName(n) ? n : undefined; }
  return undefined;
}

/* Списки: крошки, пункты. Берём подписи. У пункта с состоянием (шаги Steps:
   status, content) пункт объектом { text, status, content }, иначе строкой */
const ITEM_STATE = ['status', 'content', 'description', 'view', 'disabled', 'active', 'selected', 'current'];
function listValue(v) {
  const arr = Array.isArray(v) ? v : (v && Array.isArray(v.items) ? v.items : null);
  if (!arr || !arr.length) { return undefined; }
  return arr.slice(0, 30).map((x) => {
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
}

/* Объект с подписью (badge у DrawerDF.Header): текст и вид */
function badgeValue(v) {
  if (!v || typeof v !== 'object' || isValidElement(v)) { return undefined; }
  const t = v.text !== undefined ? v.text : v.label;
  if (typeof t !== 'string' && typeof t !== 'number') { return undefined; }
  const out = { text: short(t) };
  ['view', 'size'].forEach((k) => { if (typeof v[k] === 'string') { out[k] = v[k]; } });
  ['pilled', 'transparent'].forEach((k) => { if (v[k] === true) { out[k] = true; } });
  return out;
}

/* Применённые фильтры ListOfFilters: группа это название и пункты
   ({ groupLabel, items: [{ label }] }), отдельный пункт просто подпись */
function filtersValue(v) {
  if (!Array.isArray(v) || !v.length) { return undefined; }
  const lab = (x) => {
    if (x === null || x === undefined) { return ''; }
    if (typeof x !== 'object') { return short(x); }
    const t = x.groupLabel !== undefined ? x.groupLabel : (x.label !== undefined ? x.label : (x.title !== undefined ? x.title : x.text));
    return typeof t === 'string' || typeof t === 'number' ? short(t) : '';
  };
  return v.slice(0, 30).map((x) => (x && typeof x === 'object' && Array.isArray(x.items)
    ? { label: lab(x), items: x.items.slice(0, 20).map(lab) }
    : lab(x)));
}

function pick(props, spec) {
  const out = {};
  const P = spec.p || {};
  Object.keys(P).forEach((k) => {
    let v = props[k];
    if (v === undefined || v === null) { return; }
    const kind = P[k][0], def = P[k][1];
    if (kind === 'b') {
      if (typeof v !== 'boolean') { return; }
      if (v === (def === undefined ? false : def)) { return; }
    } else if (kind === 'e') {
      if (typeof v !== 'string' || v === def) { return; }
    } else if (kind === 'n') {
      if (typeof v !== 'number' || v === def) { return; }
    } else if (kind === 't') {
      if (typeof v !== 'string' && typeof v !== 'number') { return; }
      v = short(v); if (!v) { return; }
    } else if (kind === 's') {
      v = slotValue(v); if (v === undefined) { return; }
    } else if (kind === 'c') {
      v = childrenValue(v); if (v === undefined) { return; }
    } else if (kind === 'l') {
      v = listValue(v); if (!v) { return; }
    } else { return; }
    out[k] = v;
  });
  /* Иконка ребёнком (IconButton с IconSettingsOutline), даже если в каталоге нет children */
  if (!P.children && out.children === undefined) {
    const c = childrenValue(props.children);
    if (c) { out.children = c; }
  }
  /* Подпись объектом: badge у заголовка бокового окна */
  if (out.badge === undefined || out.badge === true) {
    const bv = badgeValue(props.badge);
    if (bv) { out.badge = bv; }
  }
  /* Тексты, которых нет в каталоге (бывает у пропсов-объединений): title у PageTitle */
  GENERIC_TEXT.forEach((k) => {
    if (P[k] || out[k] !== undefined) { return; }
    const v = props[k];
    if (typeof v === 'string' || typeof v === 'number') { const s = short(v); if (s) { out[k] = s; } }
  });
  return out;
}

/* ——— таблица на холсте: колонки и строки из пропсов, в разметке их нет ——— */

function canvasProps(p) {
  const o = {};
  Object.keys(p || {}).forEach((k) => {
    const v = p[k];
    if (k === 'children' || k === 'style' || k === 'id' || typeof v === 'function' || v === undefined || v === null || v === false) { return; }
    if (typeof v === 'string' || typeof v === 'number' || v === true) { o[k] = typeof v === 'string' ? short(v) : v; }
    else if (k === 'padding' && typeof v === 'object') { o[k] = v; }
  });
  return o;
}

/* Что нарисовано в ячейке: текст и элементы холста (Badge, Link, Icon …) со свойствами */
function cellContent(node, acc, depth) {
  if (depth > 6 || node === null || node === undefined || node === false) { return; }
  if (typeof node === 'string' || typeof node === 'number') { const s = short(node); if (s) { acc.text.push(s); } return; }
  if (Array.isArray(node)) { node.forEach((x) => cellContent(x, acc, depth + 1)); return; }
  if (!isValidElement(node)) {
    if (typeof node === 'object' && (node.data !== undefined || node.displayData !== undefined)) { acc.text.push(short(node.displayData !== undefined ? node.displayData : node.data)); }
    return;
  }
  const n = typeName(node.type) || '';
  const p = node.props || {};
  if (n === 'Canvas.Container' || n === 'Fragment' || node.type === Symbol.for('react.fragment')) {
    if (n === 'Canvas.Container' && !acc.align) {
      const j = p.justifyContent;
      if (j === 'flex-end' || j === 'end' || j === 'right') { acc.align = 'right'; } else if (j === 'center') { acc.align = 'center'; }
    }
    cellContent(p.children, acc, depth + 1);
    return;
  }
  if (n === 'Canvas.Text') { if (p.text !== undefined) { acc.text.push(short(p.text)); } else { cellContent(p.children, acc, depth + 1); } return; }
  if (n.indexOf('Canvas.') === 0) {
    acc.parts.push(Object.assign({ c: n.slice(7) }, canvasProps(p)));
    if (typeof p.text === 'string' || typeof p.text === 'number') { acc.text.push(short(p.text)); }
    return;
  }
  cellContent(p.children, acc, depth + 1);
}

function columnTitle(c) {
  if (typeof c.name === 'string' || typeof c.name === 'number') { return short(c.name); }
  if (c.nameAsString) { return short(c.nameAsString); }
  return '';
}

function tableValue(props) {
  const cols = Array.isArray(props.columnConfig) ? props.columnConfig : [];
  const rows = Array.isArray(props.rows) ? props.rows : [];
  const cfg = props.tableConfig || {};
  const out = { columns: [], rows: [], rowCount: rows.length };
  const shown = rows.slice(0, MAX_ROWS);
  const cells = shown.map(() => []);
  cols.forEach((c) => {
    if (!c || typeof c !== 'object') { return; }
    const col = { key: c.key === undefined ? '' : String(c.key), title: columnTitle(c) };
    if (typeof c.width === 'number') { col.width = c.width; }
    let parts = null, align = null;
    const perRow = [];
    shown.forEach((row, i) => {
      let text = '';
      if (typeof c.renderCell === 'function') {
        try {
          const acc = { text: [], parts: [], align: null };
          cellContent(c.renderCell({ row, column: c, rowIndex: i, columnIndex: 0, ctxs: {}, hovered: {}, active: {}, isSelected: false }), acc, 0);
          text = acc.text.join(' ');
          if (acc.parts.length && !parts) { parts = acc.parts; }
          perRow[i] = acc.parts[0] || null;
          if (acc.align && !align) { align = acc.align; }
        } catch (e) { text = ''; }
      }
      if (!text && row && c.key !== undefined) {
        const v = row[c.key];
        if (typeof v === 'string' || typeof v === 'number') { text = short(v); }
      }
      cells[i].push(text);
    });
    if (align) { col.align = align; }
    if (parts) {
      col.cell = parts;
      /* Вид элемента по строкам, если он меняется (цвет бейджа статуса) */
      const first = parts[0];
      const diff = perRow.map((p) => {
        if (!p) { return null; }
        const d = {};
        Object.keys(p).forEach((k) => { if (k !== 'text' && JSON.stringify(p[k]) !== JSON.stringify(first[k])) { d[k] = p[k]; } });
        return Object.keys(d).length ? d : 0;
      });
      if (diff.some((d) => d)) { col.rowCells = diff; }
    }
    out.columns.push(col);
  });
  out.rows = cells;
  /* Возможности таблицы: какие разделы tableConfig включены */
  const on = [];
  Object.keys(cfg).forEach((k) => {
    const v = cfg[k];
    if (v === undefined || v === null || v === false || typeof v === 'function') { return; }
    if (k === 'containerStyle' || k === 'containerCss' || k === 'containerId' || k === 'css' || k === 'style') { return; }
    if (typeof v === 'object' && (v.enable === false || v.enabled === false)) { return; }
    on.push(k);
  });
  if (on.length) { out.features = on; }
  if (cfg.rowSize && typeof cfg.rowSize === 'object' && typeof cfg.rowSize.default === 'string') { out.rowSize = cfg.rowSize.default; }
  if (typeof cfg.view === 'string') { out.view = cfg.view; }
  return out;
}

function serialize(name, props, spec) {
  const out = pick(props, spec);
  if (/ListOfFilters$/.test(name)) {
    const f = filtersValue(props.items);
    if (f) { out.items = f; } else { delete out.items; }
  }
  if (spec.x === 'table') {
    try { Object.assign(out, tableValue(props)); } catch (e) { out.error = 'таблица не прочиталась'; }
  }
  const keys = Object.keys(out);
  return keys.length ? JSON.stringify(out) : '';
}

function isComponent(C) {
  return typeof C === 'function' || (C !== null && typeof C === 'object' && typeof C.$$typeof === 'symbol');
}

/* ——— метка на первом узле компонента (29.11.2026) ———
   Раньше компонентам, которые не передают атрибуты на свой узел, ставилась
   обёртка <dais-label style="display: contents">. Раскладку она не меняла,
   а стили прототипа меняла: «растянуть прямых детей» (& > *) и :first-child
   видели обёртку вместо поля, и поля ИНН и КПП в форме сужались. Теперь
   обёртки в разметке нет: после отрисовки атрибуты ставятся на первый узел
   страницы, который нарисовал компонент (через портал тоже, так метку
   получает и открытое боковое окно). Узел ищется по дереву React от самой
   обёртки, а компонент, который передаёт атрибуты сам, проверяется: дошла ли
   метка до разметки (у AnalyticalWidget не доходила, и 11 блоков обзора
   становились заглушками) */
const live = new Set();
const OWNER = '__daisLabelOwner';

function fiberOf(inst) { return inst._reactInternals || inst._reactInternalFiber || null; }

/* Первый узел страницы в поддереве волокна: порталы проходим насквозь */
function firstHost(fiber) {
  const stack = fiber && fiber.child ? [fiber.child] : [];
  let guard = 0;
  while (stack.length && guard++ < 5000) {
    const f = stack.pop();
    if (!f) { continue; }
    if (f.tag === 5 && f.stateNode && f.stateNode.nodeType === 1) { return f.stateNode; }
    if (f.sibling) { stack.push(f.sibling); }
    if (f.child) { stack.push(f.child); }
  }
  return null;
}

function depthOf(fiber) { let d = 0; for (let f = fiber; f; f = f.return) { d++; } return d; }

class LabelHost extends Component {
  componentDidMount() { live.add(this); this.apply(); }
  componentDidUpdate() { this.apply(); }
  componentWillUnmount() { live.delete(this); this.clear(); }

  clear() {
    const n = this.node;
    if (n && n[OWNER] === this) {
      try { n.removeAttribute('data-dais'); n.removeAttribute('data-dais-props'); } catch (e) { /* узел уже убран */ }
      n[OWNER] = null;
    }
    this.node = null;
  }

  apply() {
    let node = null;
    try { node = firstHost(fiberOf(this)); } catch (e) { node = null; }
    if (this.node && this.node !== node) { this.clear(); }
    if (!node || typeof node.setAttribute !== 'function') { return; }
    const { name, attrs, wrap } = this.props;
    /* Компонент сам передал атрибуты: проверяем, что метка в разметке есть */
    if (!wrap) {
      const reached = node.getAttribute('data-dais') === name ||
        (typeof node.querySelector === 'function' && !!node.querySelector('[data-dais="' + name + '"]'));
      if (reached && node[OWNER] !== this) { return; }
    }
    /* Узел уже помечен другим: внутренний компонент важнее внешнего, он и нарисован */
    const owner = node[OWNER];
    if (owner && owner !== this && live.has(owner)) {
      if (owner.depth === undefined) { owner.depth = depthOf(fiberOf(owner)); }
      if (this.depth === undefined) { this.depth = depthOf(fiberOf(this)); }
      if (owner.depth > this.depth) { return; }
    } else if (!owner && node.getAttribute('data-dais') && node.getAttribute('data-dais') !== name) {
      /* Метку поставил React у компонента, который передаёт атрибуты сам */
      return;
    }
    node[OWNER] = this;
    this.node = node;
    if (node.getAttribute('data-dais') !== attrs['data-dais']) { node.setAttribute('data-dais', attrs['data-dais']); }
    const p = attrs['data-dais-props'];
    if (p) { if (node.getAttribute('data-dais-props') !== p) { node.setAttribute('data-dais-props', p); } }
    else if (node.hasAttribute('data-dais-props')) { node.removeAttribute('data-dais-props'); }
  }

  render() {
    const { comp, inner, attrs, wrap } = this.props;
    return createElement(comp, wrap ? inner : Object.assign({}, inner, attrs));
  }
}

/* Закладка зовёт перед снимком: метки по последней отрисовке */
function refresh() { live.forEach((h) => { try { h.apply(); } catch (e) { /* узел убран */ } }); return live.size; }
try { if (typeof window !== 'undefined' && window.__DAIS_LABELS__) { window.__DAIS_LABELS__.refresh = refresh; window.__DAIS_LABELS__.format = 2; } } catch (e) { /* без окна */ }

export function label(Comp, name, spec) {
  if (!spec || !isComponent(Comp) || Comp[MARK]) { return Comp; }
  const wrap = spec.m === 'wrap';
  const Labeled = forwardRef(function DaisLabel(props, ref) {
    let data = '';
    try { data = serialize(name, props, spec); } catch (e) { data = ''; }
    const attrs = { 'data-dais': name };
    if (data) { attrs['data-dais-props'] = data; }
    const inner = ref ? Object.assign({}, props, { ref }) : props;
    return createElement(LabelHost, { comp: Comp, inner, attrs, wrap, name });
  });
  Object.getOwnPropertyNames(Comp).forEach((k) => {
    if (SKIP_STATICS[k]) { return; }
    try { const d = Object.getOwnPropertyDescriptor(Comp, k); if (d) { Object.defineProperty(Labeled, k, d); } } catch (e) { /* не копируется, и ладно */ }
  });
  Labeled.displayName = Comp.displayName || name;
  Labeled[MARK] = name;
  return Labeled;
}
