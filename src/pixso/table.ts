/* TableCanvas в JSON как в коде: tableConfig, columnConfig, rows. Всё в том виде, в каком таблица сейчас на экране */

import type { Library } from './library';
import { short } from './props';
import { isElement, isObject, propsInside, type Fiber, type Props } from './react-tree';
import { drawCell, elementText, formatted, MAX_CELL, type CanvasPart, type Cell } from './table-cells';
import type { Json, JsonObject, TableBlock, TableColumn, TableConfig, TableRow } from './types';

/* Больше 200 строк плагин не собирает */
const MAX_ROWS = 200;
const SKIP_CONFIG = new Set(['containerStyle', 'containerCss', 'containerId', 'css', 'style', 'className']);

/** Что получает холст внутри TableCanvas */
type Grid = { rows: unknown[]; columns: Props[]; bottomSummaryRows?: unknown[]; rowSize?: unknown };
type VisibleRow = { row: unknown; level: number };
type GroupRow = { groupByKey: unknown; childRows: unknown[]; groupParents?: unknown; groupLabel?: unknown; groupKey?: unknown };

const isGroup = (row: unknown): row is GroupRow => isObject(row) && 'groupByKey' in row && Array.isArray(row.childRows);
const objectOr = (v: unknown): Props => (isObject(v) ? v : {});

/* Настройки без функций: включённая возможность с одними обработчиками остаётся пустым объектом */
function plain(v: unknown, depth: number, keepEmpty: boolean): Json | undefined {
  if (v === undefined || v === null || typeof v === 'function' || typeof v === 'symbol') { return undefined; }
  if (!isObject(v)) { return v as Json; }
  if (isElement(v)) { return true; }
  if (depth > 5 || v instanceof Set || v instanceof Map || v.nodeType) { return undefined; }
  if (Array.isArray(v)) { return v.some((x) => isObject(x) || typeof x === 'function') ? undefined : v.slice(); }
  const o: JsonObject = {};
  Object.keys(v).forEach((k) => {
    if (k === 'style' || k === 'css' || k === 'className') { return; }
    const x = plain(v[k], depth + 1, keepEmpty);
    if (x !== undefined) { o[k] = x; }
  });
  return Object.keys(o).length || (keepEmpty && Object.keys(v).length) ? o : undefined;
}

function readConfig(config: Props): TableConfig {
  const out: TableConfig = {};
  Object.keys(config).forEach((k) => {
    if (SKIP_CONFIG.has(k)) { return; }
    const v = config[k];
    const x = plain(v, 1, true);
    if (k === 'collapsing' && isObject(v)) {
      const collapsing = objectOr(x) as JsonObject;
      if (isElement(v.titleRender)) {
        delete collapsing.titleRender;
        const title = elementText(v.titleRender);
        if (title && !collapsing.titleText) { collapsing.titleText = title; }
      }
      out[k] = collapsing;
    } else if (x !== undefined) { out[k] = x; }
  });
  return out;
}

/* Строки и колонки после сортировки, поиска, фильтров, группировки и скрытия, итоги и высота строк
   после переключения в настройках. Всё это получает холст внутри TableCanvas */
function drawnGrid(fiber: Fiber) {
  return propsInside(fiber, (p) => Array.isArray(p.rows) && Array.isArray(p.columns)) as Grid | null;
}

/* Вторая половина аргументов renderCell: справочники из rowContextValue, состояние шапки и тема.
   Без холста (загрузка, карточки) остаётся то, что передал прототип */
function drawnContext(props: Props, fiber: Fiber) {
  const inner = propsInside(fiber, (p) => isObject(p.ctxs) && !!p.ctxs.rowCtx);
  const themed = propsInside(fiber, (p) => isObject(p.theme) && 'bgCell' in p.theme);
  return {
    ctxs: inner ? inner.ctxs : { rowCtx: { ...objectOr(props.rowContextValue) }, headerCtx: { ...objectOr(props.headerContextValue) }, selectingRowCtx: {}, expandedRowsCtx: {} },
    theme: themed ? themed.theme : {},
    hovered: { cellHover: false, rowHover: false },
    active: { cellActive: false, rowActive: false },
  };
}

/* Начальные настройки прототипа пользователь мог переключить в самой таблице: итоги, высоту строк, чекбоксы */
function applyCurrentState(tableConfig: TableConfig, grid: Grid | null, hasTotals: boolean) {
  if (hasTotals) { tableConfig.summaryRows = { ...tableConfig.summaryRows, showDefault: true }; } else { delete tableConfig.summaryRows; }
  if (!grid) { return; }
  if (typeof grid.rowSize === 'string' && tableConfig.rowSize) { tableConfig.rowSize = { ...tableConfig.rowSize, default: grid.rowSize }; }
  if (tableConfig.selecting) {
    if (grid.columns.some((c) => c.key === 'checkbox-row')) { tableConfig.selecting.showDefault = true; } else { delete tableConfig.selecting; }
  }
}

/* Видимые строки: у дерева верхний уровень и раскрытые ветки */
function visibleRows(props: Props, config: Props, grid: Grid | null, limit: number): { visible: VisibleRow[]; total: number } {
  const rows: unknown[] = Array.isArray(props.rows) ? props.rows : [];
  const tree = isObject(config.subRows) ? config.subRows : null;
  const expandedIds = tree && (Array.isArray(tree.expandedIdsState) ? tree.expandedIdsState[0] : tree.expandedIds);
  const expanded = new Set<unknown>(expandedIds instanceof Set || Array.isArray(expandedIds) ? expandedIds : []);
  const keyOf = (row: unknown, i: number) => {
    const { id } = objectOr(row);
    try { return typeof tree?.rowKeyGetter === 'function' ? tree.rowKeyGetter(row) : id === undefined ? i : id; } catch { return i; }
  };
  const visible: VisibleRow[] = [];
  const levels = new Map<unknown, number>();
  const walk = (list: unknown[], level: number) => list.forEach((row, i) => {
    levels.set(row, level);
    if (grid ? !tree : visible.length >= limit) { return; }
    visible.push({ row, level });
    if (typeof tree?.getSubRows !== 'function') { return; }
    let below: unknown = null;
    try { below = tree.getSubRows(row); } catch { below = null; }
    if (Array.isArray(below) && below.length && (grid || expanded.has(keyOf(row, i)))) { walk(below, level + 1); }
  });
  walk(rows, 0);
  if (!grid) { return { visible, total: tree ? visible.length : rows.length }; }

  let deep = 0;
  const drawn = grid.rows.filter(isObject).map((row) => {
    if (!isGroup(row)) { return { row, level: deep || levels.get(row) || 0 }; }
    const level = row.groupParents ? String(row.groupParents).split(',').length : 0;
    deep = level + 1;
    return { row, level };
  });
  return { visible: drawn.slice(0, limit), total: drawn.length };
}

/* Своя высота строк функцией: самая частая на видимых строках */
function commonHeight(rowHeight: (row: unknown) => unknown, visible: VisibleRow[]) {
  const count: Record<string, number> = {};
  visible.forEach(({ row }) => { try { const h = rowHeight(row); if (typeof h === 'number') { count[h] = (count[h] || 0) + 1; } } catch { /* строка без высоты */ } });
  return Object.keys(count).sort((a, b) => count[b] - count[a])[0];
}

/* Компонент в ячейке: свойства, одинаковые во всех строках (цвет бейджа по значению не общий) */
function commonPart(parts: CanvasPart[]): TableColumn['renderCell'] {
  const [first] = parts;
  const props: Props = {};
  Object.keys(first).forEach((k) => {
    if (k === 'c' || k === 'text' || k === 'padding') { return; }
    if (parts.every((p) => p.c === first.c && JSON.stringify(p[k]) === JSON.stringify(first[k]))) { props[k] = first[k]; }
  });
  return { type: 'component', name: first.c, props };
}

/* Только показанные колонки и в том порядке, в котором они стоят */
function shownColumns(columns: TableColumn[], grid: Grid): TableColumn[] {
  const order = grid.columns.map((c) => String(c.key));
  const shown = (list: TableColumn[]): TableColumn[] => list
    .map((c) => (c.children ? Object.assign(c, { children: shown(c.children) }) : c))
    .filter((c) => (c.children ? c.children.length : order.includes(c.key)));
  const kept = shown(columns);
  const out = kept.length ? kept : columns;
  return out.some((c) => c.children) ? out : out.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
}

/** Таблица с экрана. report получает место и причину, если ячейку не удалось прочитать */
export function tableBlock(lib: Library, props: Props, fiber: Fiber, report: (text: string) => void): TableBlock {
  const grid = drawnGrid(fiber);
  const context = drawnContext(props, fiber);
  const config = objectOr(props.tableConfig);
  const tableConfig = readConfig(config);
  /* Итоги плагин ставит последней строкой таблицы. showDefault это только начальное состояние,
     потом пользователь мог их скрыть или вернуть */
  const totals = ((grid ? grid.bottomSummaryRows : objectOr(config.summaryRows).showDefault && props.bottomSummaryRows) || []) as unknown[];
  applyCurrentState(tableConfig, grid, totals.length > 0);
  const { visible, total } = visibleRows(props, config, grid, MAX_ROWS - totals.length);
  /* Пустое состояние и ошибка это настройки на случай без строк: при строках плагин
     иначе соберёт пустую таблицу */
  if (visible.length) { delete tableConfig.emptyState; delete tableConfig.errorState; }
  if (typeof config.rowHeight === 'function') {
    const height = commonHeight(config.rowHeight as (row: unknown) => unknown, visible);
    if (height !== undefined) { tableConfig.rowHeight = Number(height); }
  }

  const cells: TableRow[] = [...visible, ...totals].map(() => ({}));
  /* Одна запись на столбец: одинаковая ошибка обычно во всех его строках */
  const broken = new Set<string>();
  const check = ({ error }: Cell, title: string, place: string) => {
    if (!error || broken.has(title + place)) { return; }
    broken.add(title + place);
    report('столбец «' + title + '», ' + place + ': ' + short(objectOr(error).message || error));
  };

  const readColumn = (c: unknown, index: number): TableColumn | null => {
    if (!isObject(c)) { return null; }
    const col: Partial<TableColumn> = {};
    Object.keys(c).forEach((k) => {
      if (k === 'children' || k === 'name' || k === 'renderCell') { return; }
      const v = plain(c[k], 1, false);
      if (v !== undefined) { col[k] = v; }
    });
    const key = c.key === undefined ? 'c' + index : String(c.key);
    let name = typeof c.name === 'string' || typeof c.name === 'number' ? short(c.name) : isElement(c.name) ? elementText(c.name) : '';
    /* Приписка в шапке под названием, как в эталоне: «BS (пояснение)» */
    if (typeof c.renderHeaderCell === 'function') {
      const header = drawCell(lib, c.renderHeaderCell, { column: c, columnIsSelected: false, drawArgs: {}, ...context });
      const [first, ...rest] = header.text;
      check(header, name || key, 'шапка');
      if (!name) { name = header.text.join(' '); } else if (rest.length && first === name) { name += ' (' + rest.join(' ') + ')'; }
    }
    const column: TableColumn = Object.assign(col, { key, name });
    if (Array.isArray(c.children)) {
      column.children = c.children.map((x, i) => readColumn(x, index * 100 + i)).filter((x) => x !== null);
      return column;
    }

    const read = (draw: unknown, row: unknown, i: number, ...rest: unknown[]) => {
      const cell = drawCell(lib, draw, { row, column: c, colInd: index, rowInd: i, ...context }, ...rest);
      check(cell, name || key, 'ячейка');
      return cell;
    };
    const drawn: Cell[] = [];
    visible.forEach(({ row, level }, i) => {
      if (isGroup(row)) {
        const group = drawCell(lib, objectOr(c.rowsGrouping).renderGroupCell, { row, column: c, childRows: row.childRows, colInd: index, rowInd: i, ...context });
        check(group, name || key, 'ячейка');
        if (group.text.length) { cells[i][key] = group.text.join(' '); }
        return;
      }
      const nested = objectOr(c.subRow).renderSubRowCell;
      const draw = level && typeof nested === 'function' ? nested : c.renderCell;
      const cell = read(draw, row, i, level);
      let text = cell.text.join(' ');
      if (!text && typeof draw !== 'function' && c.key !== undefined) {
        const v = objectOr(row)[String(c.key)];
        if (typeof v === 'string' || typeof v === 'number') { text = short(formatted(v, c.contentFormat), MAX_CELL); }
      }
      if (text) { cells[i][key] = text; }
      drawn.push(cell);
    });
    totals.forEach((row, i) => {
      const text = read(c.renderSummaryCell, row, visible.length + i).text.join(' ');
      if (text) { cells[visible.length + i][key] = text; }
    });
    const align = drawn.map((x) => x.align).find((x) => x && x !== 'left');
    const parts = drawn.flatMap((x) => x.parts.slice(0, 1));
    if (align && !column.align) { column.align = align; }
    if (parts.length) { column.renderCell = commonPart(parts); }
    return column;
  };

  let columnConfig = (Array.isArray(props.columnConfig) ? props.columnConfig : []).map(readColumn).filter((c) => c !== null);
  if (grid) {
    columnConfig = shownColumns(columnConfig, grid);
    const keys = new Set(grid.columns.map((c) => String(c.key)));
    cells.forEach((r) => Object.keys(r).forEach((k) => { if (!keys.has(k)) { delete r[k]; } }));
    /* Колонку с названиями групп таблица добавляет сама */
    const own = grid.columns.find((c) => /^_group/.test(String(c.key)));
    if (own && visible.some(({ row }) => isGroup(row))) {
      const key = String(own.key);
      columnConfig.unshift({ key, name: typeof own.name === 'string' ? own.name : 'Группировка', ...(typeof own.width === 'number' ? { width: own.width } : {}) });
      visible.forEach(({ row }, i) => { if (isGroup(row)) { cells[i][key] = short(row.groupLabel !== undefined ? row.groupLabel : row.groupKey, MAX_CELL); } });
    }
  }
  const rows = cells.map((r, i) => (visible[i]?.level ? Object.assign(r, { level: visible[i].level }) : r));
  const block: TableBlock = { type: 'table', name: 'TableCanvas', tableConfig, columnConfig, rows };
  if (total > visible.length) { block.rowCount = total + totals.length; }
  return block;
}
