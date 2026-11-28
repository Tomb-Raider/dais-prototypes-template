/*
 * «Скопировать для Pixso»: закладка для страницы на DAIS с метками.
 *
 * Обходит открытую страницу, берёт метки data-dais и data-dais-props, раскладку
 * (флексы в ряды и колонки, зазоры, поля, растяжение) и тексты, и собирает JSON
 * формата screen-builder/1 для плагина Pixso «Экран из JSON». Результат в буфер
 * обмена и файлом. Ничего никуда не отправляет.
 *
 * Как устроено:
 *   компонент с меткой      блок component, свойства из метки, тексты и иконки
 *   PageTitle, TableCanvas  блоки pageTitle и table, как их собирает плагин
 *   Tabs, ChipGroup …       пункты и дети из вложенных меток
 *   флекс без метки         stack: направление, зазор, поля, выравнивание
 *   блок без меток внутри   заглушка с подписью (aria-label, title или текст)
 *
 * Закладку собирает make-bookmarklet.mjs. Для проверки без закладки:
 *   window.daisCaptureForPixso() отдаёт объект, ничего не копируя
 */
(function () {
  'use strict';
  var TOOL = 'Скопировать для Pixso 29.11.2026, окна и слоты атомов';
  var FORMAT = 'screen-builder/1';
  var PANEL_ID = 'dais-pixso-panel';

  /* Контейнеры раскладки: становятся рядом или колонкой по своему CSS */
  var LAYOUT = { PageLayout: 1, Layout: 1, Container: 1, Box: 1, ViewContainer: 1, Flow: 1, Grid: 1, Row: 1, Col: 1 };
  /* Группы: дети с метками становятся children */
  var GROUPS = { ChipGroup: 1, ButtonGroup: 1, SegmentGroup: 1, AvatarGroup: 1, TextFieldGroup: 1, RadioGroup: 1, FormRadioGroup: 1, FormSegmentGroup: 1 };
  var TEXT_KEYS = { label: 1, placeholder: 1, description: 1, title: 1, subtitle: 1, subTitle: 1, helperText: 1, hintText: 1, leftHelper: 1, rightHelper: 1, caption: 1, optionalText: 1, textBefore: 1, textAfter: 1, titleCaption: 1 };
  /* Окна поверх страницы: рисуются порталом вне PageLayout (29.11.2026) */
  var WINDOWS = /^(DrawerDF|ModalDF|ModalDFConfirmation|Drawer|Modal)$/;
  var WINDOW_PART = /^(DrawerDF|ModalDF|ModalDFConfirmation|Drawer|Modal)\.?(Header|Content|Main|Footer)$/;
  /* Слоты атомов, содержимое которых снимаем блоками: аватар и бейдж в ячейке */
  var ATOM_CONTENT_SLOTS = ['contentLeft', 'contentRight', 'contentBefore', 'contentAfter'];
  var INPUTS = /^(TextField|TextFieldSearch|TextArea|NumberInput|NumberFormat|NumberFormatAmount|Mask|Select|Combobox|Autocomplete|AutocompleteSearch|DatePicker|DatePickerRange|DateTimePicker|TimePicker|Form(TextField|TextArea|Mask|NumberFormat|Select|Combobox|Autocomplete|DatePicker|DatePickerRange))$/;

  /* Текст из разметки берём только там, где он и есть подпись компонента */
  var TEXT_FROM_DOM = /^(Button|LinkButton|Link|Chip|Badge|TabItem|IconTabItem|SegmentItem|ListItem|Counter|Price|Indicator|Note|Toast|Cell|CellTextbox|CellTextboxTitle|BodyL|BodyM|BodyS|BodyXS|BodyXXS|TextL|TextM|TextS|TextXS|DsplL|DsplM|DsplS|H1|H2|H3|H4|H5|Typography|TypographyWithAutoTooltip|MassActionsButton|FiltersActionsFiltersButton|FiltersActionsTabItem)$/;

  function css(el) { return window.getComputedStyle(el); }
  function isLabel(el) { return el.tagName === 'DAIS-LABEL' || css(el).display === 'contents'; }
  function name(el) { return el.getAttribute && el.getAttribute('data-dais'); }
  function propsOf(el) { try { return JSON.parse(el.getAttribute('data-dais-props') || '{}'); } catch (e) { return {}; } }
  function round(n) { return Math.round(n); }

  /* Прямоугольник: у <dais-label> и display: contents своего нет, берём по детям */
  function box(el) {
    if (isLabel(el)) {
      var r = null;
      for (var i = 0; i < el.children.length; i++) {
        var b = box(el.children[i]);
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
  }

  function visible(el) {
    if (!el || el.nodeType !== 1 || el.id === PANEL_ID) { return false; }
    if (/^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT|LINK|META)$/.test(el.tagName)) { return false; }
    var s = css(el);
    if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) { return false; }
    var b = box(el);
    /* Распорка в ряду бывает нулевой высоты: её тоже берём */
    return !!b && b.width > 0 && (b.height > 0 || parseFloat(s.flexGrow) > 0);
  }

  function kids(el) { var out = []; for (var i = 0; i < el.children.length; i++) { if (visible(el.children[i])) { out.push(el.children[i]); } } return out; }

  /* Текст самого компонента, без текстов вложенных компонентов с метками */
  function ownText(el) {
    var parts = [];
    (function walk(n) {
      for (var c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) { var t = c.nodeValue.replace(/\s+/g, ' ').trim(); if (t) { parts.push(t); } continue; }
        if (c.nodeType !== 1 || name(c) || !visible(c) || c.getAttribute('aria-hidden') === 'true') { continue; }
        walk(c);
      }
    })(el);
    return parts.join(' ').replace(/\s+/g, ' ').trim().slice(0, 200);
  }

  function anyText(el) { return (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim(); }

  /* Метки внутри, ближайшие: не заходим внутрь найденных */
  function nearestLabels(el) {
    var out = [];
    (function walk(n) {
      for (var i = 0; i < n.children.length; i++) {
        var c = n.children[i];
        if (!visible(c) && !isLabel(c)) { continue; }
        if (name(c)) { out.push(c); continue; }
        walk(c);
      }
    })(el);
    return out;
  }

  function iconName(v) { return typeof v === 'string' && /^Icon[A-Z0-9]/.test(v) && !/^Icon(Button|TabItem|Tab)/.test(v) ? v.replace(/^Icon/, '') : null; }

  function parentContentWidth(el) {
    var p = el.parentElement;
    while (p && isLabel(p)) { p = p.parentElement; }
    if (!p) { return 0; }
    var s = css(p), b = p.getBoundingClientRect();
    return b.width - (parseFloat(s.paddingLeft) || 0) - (parseFloat(s.paddingRight) || 0);
  }

  function widthOf(el) {
    var b = box(el), pw = parentContentWidth(el);
    if (!b) { return undefined; }
    if (pw && b.width >= pw - 2) { return 'fill'; }
    return round(b.width);
  }

  /* ——— компоненты ——— */

  var stats = { components: 0, placeholders: 0, tables: 0, stacks: 0, names: {}, unlabeled: [] };

  function componentBlock(el, n, p) {
    var b = { type: 'component', name: n, props: {} };
    var texts = {}, icons = {};
    Object.keys(p).forEach(function (k) {
      var v = p[k];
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
    /* Поле ввода: подсказка и значение из самого поля */
    if (INPUTS.test(n)) {
      var input = el.querySelector('input, textarea');
      if (input) {
        if (!texts.placeholder && input.getAttribute('placeholder')) { texts.placeholder = input.getAttribute('placeholder'); }
        if (input.value) { b.props.value = String(input.value).slice(0, 200); }
      }
      b.width = widthOf(el);
    } else if (!b.text && !texts.label && !texts.title && (TEXT_FROM_DOM.test(n) || !el.querySelector('button, input, textarea, select, a, [role="button"]'))) {
      var t = ownText(el);
      if (t) { if (n === 'Counter' && b.props.count === undefined) { b.props.count = Number(t.replace(/\D/g, '')) || 0; } else { b.text = t; } }
    }
    fillDefaults(n, b.props);
    if (p.stretch === true || p.stretching === 'filled') { b.width = 'fill'; }
    if (Object.keys(texts).length) { b.texts = texts; }
    if (Object.keys(icons).length) { b.icons = icons; }
    if (b.width === undefined) { delete b.width; }
    return b;
  }

  /* Умолчания из таблицы меток. В метке их нет. Дописываем только размер: по нему
     плагин выбирает набор («Button 40 S»). Остальное пусть остаётся как в компоненте:
     умолчания кода и макета называются по-разному (Checkbox view accent и Default) */
  var SET_KEYS = { size: 1 };
  function fillDefaults(n, props) {
    var spec = ((window.__DAIS_LABELS__ || {}).spec || {})[n];
    if (!spec || !spec.p) { return; }
    Object.keys(SET_KEYS).forEach(function (k) {
      var d = spec.p[k];
      if (d && props[k] === undefined && d.length > 1) { props[k] = d[1]; }
    });
  }

  function tabsBlock(el, n, p) {
    var b = componentBlock(el, n, p);
    delete b.text;
    b.items = nearestLabels(el).filter(function (x) { return /TabItem$/.test(name(x)); }).map(function (ti) {
      var tp = propsOf(ti), item = { text: ownText(ti) };
      if (tp.isActive) { item.active = true; }
      var c = nearestLabels(ti).filter(function (x) { return name(x) === 'Counter'; })[0];
      if (c) { var cp = propsOf(c); item.counter = { view: cp.view || 'default', count: cp.count !== undefined ? cp.count : (Number(anyText(c).replace(/\D/g, '')) || 0) }; }
      var ic = iconName(tp.contentLeft); if (ic) { item.icon = ic; }
      return item;
    });
    return b;
  }

  function groupBlock(el, n, p) {
    var b = componentBlock(el, n, p);
    delete b.text;
    b.children = nearestLabels(el).map(function (c) { return convert(c); }).reduce(flat, []);
    return b;
  }

  function pageTitleBlock(el, p) {
    var b = { type: 'pageTitle' };
    if (p.breadcrumbs) { b.breadcrumbs = p.breadcrumbs; }
    var h = el.querySelector('h1, h2, h3, [role="heading"]');
    b.title = p.title || (h ? anyText(h) : '');
    if (p.subtitle) { b.subtitle = p.subtitle; }
    if (p.showBackButton === true) { b.back = true; }
    var right = [];
    nearestLabels(el).forEach(function (c) { right = right.concat(rightParts(c)); });
    if (right.length) { b.right = right; }
    return b;
  }

  /* Справа в заголовке кнопки, часто в Flow: раскрываем контейнеры */
  function rightParts(el) {
    var n = name(el);
    if (LAYOUT[n]) { return nearestLabels(el).map(rightParts).reduce(flat, []); }
    if (n === 'Breadcrumbs') { return []; }
    return convert(el);
  }

  /* ——— слоты шаблонных компонентов (29.11.2026) ———
     В метке слот виден только как «заполнен» (mainBlock: true). Что в нём, есть
     в дереве React: у узла страницы ссылка на его волокно (__reactFiber$…), у
     волокна компонента пропсы со слотами, у содержимого слота своё волокно ниже.
     Узлы страницы внутри слота снимаются обычным порядком. Разметку прототипа
     закладка не меняет */
  /* Слоты атомов (иконки, подсказки, выпадающие списки) содержимым экрана не считаем */
  var ATOM_SLOTS = { contentLeft: 1, contentRight: 1, contentBefore: 1, contentAfter: 1, additionalContent: 1, loader: 1, icon: 1, chevronIcon: 1, iconTooltip: 1,
    hintContentLeft: 1, hintTargetIcon: 1, actionContent: 1, emptyContent: 1, emptySearchContent: 1, renderTarget: 1, separator: 1, dropdown: 1 };
  var ELEMENT = [Symbol.for('react.element'), Symbol.for('react.transitional.element')];
  var FRAGMENT = Symbol.for('react.fragment');

  function fiberOf(dom) {
    for (var k in dom) { if (k.indexOf('__reactFiber$') === 0 || k.indexOf('__reactInternalInstance$') === 0) { return dom[k]; } }
    return null;
  }
  function isElement(v) { return !!v && typeof v === 'object' && ELEMENT.indexOf(v.$$typeof) !== -1; }
  function slotContent(v) { return isElement(v) || (Array.isArray(v) && v.some(slotContent)); }

  /* Волокно компонента: вверх от его узла, пока у пропсов не найдутся слоты.
     Дальше узла-предка на странице не идём: там уже чужой компонент */
  function ownerFiber(el, names) {
    var f = fiberOf(el);
    for (var i = 0; f && i < 60; i++, f = f.return) {
      if (f.tag === 5 && f.stateNode && f.stateNode !== el && f.stateNode.contains && f.stateNode.contains(el)) { return null; }
      var p = f.memoizedProps;
      if (p && typeof p === 'object' && names.some(function (s) { return slotContent(p[s]); })) { return f; }
    }
    return null;
  }

  /* Элементы слота: фрагменты и списки раскрываются, React их отдельным волокном не ставит */
  function slotElements(v, out) {
    if (Array.isArray(v)) { v.forEach(function (x) { slotElements(x, out); }); return out; }
    if (!isElement(v)) { return out; }
    if (v.type === FRAGMENT) { return slotElements(v.props && v.props.children, out); }
    out.push(v);
    return out;
  }

  /* Узлы страницы, которые нарисовал элемент: верхние узлы его поддерева */
  function hostNodes(f, out) {
    if (f.tag === 5) { if (f.stateNode && f.stateNode.nodeType === 1) { out.push(f.stateNode); } return; }
    for (var c = f.child; c; c = c.sibling) { hostNodes(c, out); }
  }

  /* Волокно элемента ищется по тем же пропсам (React кладёт их в волокно как есть),
     а если шаблон пересоздал элемент, по тому же типу */
  function slotNodes(owner, value) {
    var els = slotElements(value, []), out = [];
    els.forEach(function (v) {
      var hit = null, byType = null;
      (function walk(f, depth) {
        for (; f && !hit; f = f.sibling) {
          if (f.memoizedProps === v.props) { hit = f; return; }
          if (!byType && f.elementType === v.type) { byType = f; }
          if (depth < 400) { walk(f.child, depth + 1); }
        }
      })(owner.child, 0);
      if (hit || byType) { hostNodes(hit || byType, out); }
    });
    return out.filter(function (x, i) { return out.indexOf(x) === i; });
  }

  /* atom: слоты атома (contentLeft, contentRight), в которых не иконка, а
     компонент (аватар, бейдж, текст): их содержимое тоже блоками */
  function slotsOf(el, p, atom) {
    var names = Object.keys(p).filter(function (k) { return p[k] === true && (atom ? ATOM_CONTENT_SLOTS.indexOf(k) !== -1 : !ATOM_SLOTS[k]); });
    if (!names.length) { return null; }
    var owner = ownerFiber(el, names);
    if (!owner) { return null; }
    var slots = null;
    names.forEach(function (k) {
      var v = owner.memoizedProps[k];
      if (!slotContent(v)) { return; }
      var blocks = slotNodes(owner, v).filter(function (x) { return visible(x) || isLabel(x); }).map(nodeBlocks).reduce(flat, []);
      if (blocks.length) { slots = slots || {}; slots[k] = blocks; }
    });
    return slots;
  }

  function tableBlock(el, p) {
    var cols = p.columns || [], rows = p.rows || [];
    var features = p.features || [];
    var b = {
      type: 'table',
      props: { size: p.rowSize || 's', selection: features.indexOf('selecting') >= 0 },
      columns: cols.map(function (c, i) {
        var col = { title: c.title || c.key || '' };
        if (c.align) { col.align = c.align; }
        if (rows[0] && rows[0][i] !== undefined) { col.sample = rows[0][i]; }
        if (c.width) { col.width = c.width; }
        if (c.cell && c.cell[0]) {
          var part = c.cell[0], cp = {};
          Object.keys(part).forEach(function (k) { if (k !== 'c' && k !== 'text') { cp[k] = part[k]; } });
          col.cell = { type: 'component', name: part.c, props: cp, text: part.text !== undefined ? String(part.text) : (col.sample || '') };
          if (c.rowCells) { col.rowProps = c.rowCells; }
        }
        return col;
      }),
      rows: rows
    };
    if (p.rowCount && p.rowCount > rows.length) { b.rowCount = p.rowCount; }
    if (features.length) { b.features = features; }
    if (p.view) { b.props.view = p.view; }
    return b;
  }

  /* ——— окна поверх страницы (29.11.2026) ———
     DrawerDF и ModalDF рисуются порталом в конце страницы, вне PageLayout.
     Блок окна: заголовок частью Header (тексты, бейдж), содержимое и подвал
     блоками в slots.header, slots.main, slots.footer, размер и место окна */
  function flatBlocks(list) {
    var out = [];
    list.forEach(function (b) {
      if (b && b.type === 'stack' && b.direction === 'column') { out = out.concat(b.children || []); } else if (b) { out.push(b); }
    });
    return out;
  }

  /* Содержимое части окна: всё внутри, кроме вложенных частей окна */
  function partContent(el) {
    var list = kids(el);
    if (!list.length) { return []; }
    return flatBlocks(containerBlocks(el));
  }

  function windowParts(el) {
    var found = { header: null, main: null, footer: null };
    (function walk(n) {
      nearestLabels(n).forEach(function (c) {
        var m = String(name(c) || '').match(WINDOW_PART);
        if (!m) { return; }
        var kind = m[2] === 'Header' ? 'header' : (m[2] === 'Footer' ? 'footer' : (m[2] === 'Main' ? 'wrap' : 'main'));
        if (kind === 'wrap') { walk(c); return; }
        if (!found[kind]) { found[kind] = c; }
      });
    })(el);
    return found;
  }

  function windowBlock(el, n, p) {
    stats.components++;
    var b = { type: 'component', name: n, props: {} };
    Object.keys(p).forEach(function (k) {
      if (p[k] === true && /^(header|main|footer|overlay)$/.test(k)) { return; }
      if (/^(opened|isOpen|checked|indeterminate|disabled)$/.test(k)) { return; }
      b.props[k] = p[k];
    });
    fillDefaults(n, b.props);
    var parts = windowParts(el), slots = {}, boxes = [];
    if (parts.header) {
      var hp = propsOf(parts.header);
      var hb = componentBlock(parts.header, name(parts.header), hp);
      delete hb.text;
      if (hp.showBackButton === true) { b.back = true; }
      slots.header = [hb];
      boxes.push(box(parts.header));
    }
    if (parts.main) { slots.main = partContent(parts.main); boxes.push(box(parts.main)); }
    if (parts.footer) {
      /* В подвале кнопки: ряды раскрываются, распорки не нужны */
      var fl = [];
      (function grab(list) {
        list.forEach(function (x) {
          if (!x) { return; }
          if (x.type === 'stack') { grab(x.children || []); return; }
          if (x.type === 'spacer') { return; }
          fl.push(x);
        });
      })(partContent(parts.footer));
      slots.footer = fl;
      boxes.push(box(parts.footer));
    }
    if (p.showBackButton === true) { b.back = true; }
    if (Object.keys(slots).length) { b.slots = slots; }
    /* Место окна: по частям, у корня портала размер всего экрана */
    var r = null;
    boxes.filter(Boolean).forEach(function (x) {
      if (!r) { r = { left: x.left, top: x.top, right: x.right, bottom: x.bottom }; return; }
      r.left = Math.min(r.left, x.left); r.top = Math.min(r.top, x.top); r.right = Math.max(r.right, x.right); r.bottom = Math.max(r.bottom, x.bottom);
    });
    if (r) {
      var vw = window.innerWidth;
      var placement = Math.abs(vw - r.right) < 40 ? 'right' : (r.left < 40 ? 'left' : 'center');
      b.window = { placement: placement, width: round(r.right - r.left), height: round(r.bottom - r.top), viewport: [vw, window.innerHeight] };
    }
    return b;
  }

  /* Открытые окна: метки вне корня страницы, сами окна или их части без окна
     (старая сборка меток ставила окну пустую обёртку на месте вызова) */
  function overlays(root) {
    var out = [], seen = [];
    var all = document.querySelectorAll('[data-dais]');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (root.contains(el) || el.closest('#' + PANEL_ID)) { continue; }
      var n = name(el);
      var isWin = WINDOWS.test(n), isPart = WINDOW_PART.test(n);
      if (!isWin && !isPart) { continue; }
      /* Внутри уже взятого окна */
      if (seen.some(function (s) { return s.contains(el); })) { continue; }
      if (isWin) {
        if (!visible(el) && !el.querySelector('[data-dais]')) { continue; }
        seen.push(el);
        out.push(windowBlock(el, n, propsOf(el)));
        continue;
      }
      /* Часть без окна: окно это общий предок частей одного окна */
      var owner = String(n).match(WINDOW_PART)[1];
      var host = el.parentElement;
      while (host && host.parentElement && host.parentElement !== document.body && !host.querySelector('[data-dais$="Footer"]')) { host = host.parentElement; }
      if (!host || seen.some(function (s) { return s === host || s.contains(host); })) { continue; }
      seen.push(host);
      out.push(windowBlock(host, owner, {}));
    }
    return out;
  }

  /* Части окон внутри страницы (окно открыто без портала) идут как контейнеры */
  function windowPartBlocks(el, n, p) {
    var b = componentBlock(el, n, p);
    delete b.text;
    b.children = partContent(el);
    return [b];
  }

  function convert(el) {
    var n = name(el), p = propsOf(el);
    stats.names[n] = (stats.names[n] || 0) + 1;
    if (LAYOUT[n]) { return containerBlocks(el); }
    if (WINDOWS.test(n)) { return [windowBlock(el, n, p)]; }
    if (/(Content|Main|Footer)$/.test(n) && WINDOW_PART.test(n)) { return windowPartBlocks(el, n, p); }
    if (n === 'PageTitle') { stats.components++; return [pageTitleBlock(el, p)]; }
    if (n === 'TableCanvas' || n === 'Table' || n === 'TableSDDS') { stats.tables++; return [tableBlock(el, p)]; }
    stats.components++;
    if (/^(Tabs|TableTabs|FiltersActionsTabs|TabsController)$/.test(n)) { return [tabsBlock(el, n, p)]; }
    /* Аккордеон: пункты с заголовком, раскрытый пункт отмечен */
    if (n === 'Accordion') {
      var ab = componentBlock(el, n, p);
      delete ab.text;
      ab.items = nearestLabels(el).filter(function (x) { return name(x) === 'AccordionItem'; }).map(function (x) {
        var xp = propsOf(x), it = { text: String(xp.title || ownText(x)).slice(0, 120) };
        if (xp.opened === true) { it.active = true; }
        return it;
      });
      return [ab];
    }
    if (GROUPS[n]) { return [groupBlock(el, n, p)]; }
    var b = componentBlock(el, n, p);
    /* Шаблонный компонент со слотами: содержимое слотов блоками, как везде */
    var sl = null;
    try { sl = slotsOf(el, p); } catch (e) { sl = null; }
    if (sl) {
      b.slots = sl;
      Object.keys(sl).forEach(function (k) { delete b.props[k]; });
      delete b.text;
    }
    /* Слоты атома с компонентом внутри: аватар и бейдж статуса в ячейке. Сам
       пропс остаётся (contentLeft: true включает место), содержимое в slots */
    var asl = null;
    try { asl = slotsOf(el, p, true); } catch (e) { asl = null; }
    if (asl) {
      b.slots = b.slots || {};
      Object.keys(asl).forEach(function (k) { b.slots[k] = asl[k]; });
      /* Текст слота не текст самого компонента */
      if (b.text) { var t2 = ownTextWithout(el, asl); if (t2 !== b.text) { if (t2) { b.text = t2; } else { delete b.text; } } }
    }
    return [b];
  }

  /* Свой текст без текстов слотов: бейдж и сумма справа в ячейке не подпись ячейки */
  function ownTextWithout(el, slots) {
    var t = ownText(el);
    Object.keys(slots).forEach(function (k) {
      (slots[k] || []).forEach(function (sb) {
        var s = sb && (sb.text || (sb.texts && (sb.texts.label || sb.texts.title)));
        if (s && t.indexOf(s) !== -1) { t = t.replace(s, '').replace(/\s+/g, ' ').trim(); }
      });
    });
    return t;
  }

  /* ——— раскладка без меток ——— */

  function flat(a, b) { return a.concat(b); }

  function isFlex(s) { return s.display.indexOf('flex') >= 0 || s.display.indexOf('grid') >= 0; }

  function directionOf(el, s) {
    if (s.display.indexOf('flex') >= 0) { return s.flexDirection.indexOf('row') === 0 ? 'row' : 'column'; }
    if (s.display.indexOf('grid') >= 0) { return (s.gridTemplateColumns || '').split(' ').filter(Boolean).length > 1 ? 'row' : 'column'; }
    return 'column';
  }

  function gapOf(el, s, row, children) {
    var g = parseFloat(row ? s.columnGap : s.rowGap);
    if (g > 0) { return round(g); }
    /* Зазор задан полями детей: меряем по расстояниям */
    var d = [];
    for (var i = 1; i < children.length; i++) {
      var a = box(children[i - 1]), b = box(children[i]);
      if (a && b) { d.push(row ? b.left - a.right : b.top - a.bottom); }
    }
    d = d.filter(function (x) { return x >= 0; }).sort(function (x, y) { return x - y; });
    return d.length ? round(d[Math.floor(d.length / 2)]) : 0;
  }

  function paddingOf(s) {
    var p = [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft].map(function (x) { return round(parseFloat(x) || 0); });
    if (!p[0] && !p[1] && !p[2] && !p[3]) { return undefined; }
    if (p[0] === p[1] && p[1] === p[2] && p[2] === p[3]) { return p[0]; }
    return p;
  }

  var ALIGN = { center: 'center', 'flex-start': 'start', start: 'start', 'flex-end': 'end', end: 'end' };

  function isSpacer(el) {
    var s = css(el);
    if (!(parseFloat(s.flexGrow) > 0)) { return false; }
    if (el.querySelector('[data-dais]') || anyText(el)) { return false; }
    return s.backgroundColor === 'rgba(0, 0, 0, 0)' || s.backgroundColor === 'transparent';
  }

  function hasLook(el, s) {
    if (anyText(el)) { return true; }
    if (el.querySelector('img, svg, canvas, video')) { return true; }
    if (s.backgroundColor && s.backgroundColor !== 'rgba(0, 0, 0, 0)' && s.backgroundColor !== 'transparent') { return true; }
    if (parseFloat(s.borderTopWidth) > 0 || parseFloat(s.borderLeftWidth) > 0) { return true; }
    return !!el.getAttribute('aria-label');
  }

  function leafBlocks(el) {
    var s = css(el), b = box(el);
    if (!b || b.width < 8 || b.height < 8 || !hasLook(el, s)) { return []; }
    var label = el.getAttribute('aria-label') || el.getAttribute('title') || anyText(el).slice(0, 60) || 'Блок';
    stats.placeholders++;
    stats.unlabeled.push(label);
    var w = widthOf(el);
    return [{ type: 'placeholder', label: label, reason: 'В прототипе свой блок, не из DAIS', width: w, height: round(b.height) }];
  }

  /* Содержимое контейнера: ряд или колонка, если детей два и больше */
  function containerBlocks(el) {
    var list = kids(el);
    while (list.length === 1 && !name(list[0]) && !list[0].getAttribute('aria-label')) { el = list[0]; list = kids(el); }
    if (list.length === 1 && name(list[0])) { return convert(list[0]); }
    if (!list.length) { return leafBlocks(el); }
    var s = css(isLabel(el) && el.children[0] ? el.children[0] : el);
    var row = isFlex(s) && directionOf(el, s) === 'row';
    var children = [];
    list.forEach(function (c) {
      if (row && isSpacer(c)) { children.push({ type: 'spacer' }); return; }
      children = children.concat(nodeBlocks(c));
    });
    if (children.length === 1 && !row) { return children; }
    stats.stacks++;
    var st = { type: 'stack', direction: row ? 'row' : 'column', gap: gapOf(el, s, row, list) };
    var pad = paddingOf(s); if (pad !== undefined) { st.padding = pad; }
    var al = ALIGN[s.alignItems]; if (al) { st.align = al; }
    if (s.justifyContent === 'space-between') { st.justify = 'between'; }
    st.width = widthOf(el);
    st.children = children;
    return [st];
  }

  function nodeBlocks(el) {
    if (name(el)) { return convert(el); }
    if (!el.querySelector('[data-dais]')) { return leafBlocks(el); }
    /* Метка поля легла на сам <input>: всё поле с иконкой и подсказкой это один компонент */
    var inner = el.querySelectorAll('[data-dais]');
    if (inner.length === 1 && /^(INPUT|TEXTAREA)$/.test(inner[0].tagName)) {
      var fb = convert(inner[0]);
      if (fb[0] && fb[0].type === 'component') { fb[0].width = widthOf(el); }
      return fb;
    }
    return containerBlocks(el);
  }

  /* Пагинация сразу под таблицей становится подвалом таблицы */
  function tidy(list) {
    var out = [];
    list.forEach(function (b) {
      var prev = out[out.length - 1];
      if (prev && prev.type === 'table' && !prev.footer && b.type === 'component' && b.name === 'Pagination') { prev.footer = b; return; }
      if (b.children) { b.children = tidy(b.children); }
      out.push(b);
    });
    return out;
  }

  function capture() {
    stats = { components: 0, placeholders: 0, tables: 0, stacks: 0, windows: 0, names: {}, unlabeled: [] };
    /* Метки без обёрток ставятся после отрисовки: обновить по последней */
    try { if (window.__DAIS_LABELS__ && typeof window.__DAIS_LABELS__.refresh === 'function') { window.__DAIS_LABELS__.refresh(); } } catch (e) { /* старая сборка меток */ }
    var root = document.querySelector('[data-dais="PageLayout"], [data-dais="Layout"]') || document.getElementById('root') || document.body;
    var body = tidy(containerBlocks(root));
    var wins = root === document.body ? [] : overlays(root);
    stats.windows = wins.length;
    /* Корневая колонка страницы: плагин ставит своё поле и зазор 24, обёртку снимаем */
    if (body.length === 1 && body[0].type === 'stack' && body[0].direction === 'column') { body = body[0].children; }
    var info = window.__DAIS_LABELS__ || {};
    var title = '';
    body.some(function (b) { if (b.type === 'pageTitle' && b.title) { title = b.title; return true; } return false; });
    var out = {
      format: FORMAT,
      screen: { name: title || document.title || 'Экран со страницы', width: 1920, layout: 'finai-page', theme: 'light' },
      source: { from: 'labels', url: location.origin + location.pathname, ds: info.version || 'DAIS без версии меток', captured: new Date().toISOString(), viewport: [window.innerWidth, window.innerHeight], tool: TOOL },
      body: body
    };
    if (wins.length) { out.overlays = wins; }
    out.report = { components: stats.components, tables: stats.tables, placeholders: stats.placeholders, stacks: stats.stacks, windows: stats.windows, unlabeled: stats.unlabeled, labels: stats.names };
    return out;
  }

  /* ——— окно результата ——— */

  function plural(n, a, b, c) { var m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : (m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c); }

  function download(text, file) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = file;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  function panel(result, text, copied) {
    var old = document.getElementById(PANEL_ID); if (old) { old.remove(); }
    var r = result.report;
    var d = document.createElement('div');
    d.id = PANEL_ID;
    d.setAttribute('style', 'position:fixed;top:16px;right:16px;z-index:2147483647;width:320px;background:#fff;color:#080808;border-radius:12px;padding:16px;box-shadow:0 4px 24px rgba(8,8,8,.16);font:14px/20px "SB Sans Text",-apple-system,"Segoe UI",Roboto,sans-serif');
    var lines = [
      '<div style="font-weight:600;font-size:16px;line-height:24px;margin-bottom:4px">' + (copied ? 'Скопировано для Pixso' : 'JSON для Pixso готов') + '</div>',
      '<div style="color:rgba(8,8,8,.56)">' + r.components + ' ' + plural(r.components, 'компонент', 'компонента', 'компонентов') +
        (r.tables ? ', ' + r.tables + ' ' + plural(r.tables, 'таблица', 'таблицы', 'таблиц') : '') +
        (r.windows ? ', ' + r.windows + ' ' + plural(r.windows, 'окно', 'окна', 'окон') : '') +
        (r.placeholders ? ', ' + r.placeholders + ' ' + plural(r.placeholders, 'заглушка', 'заглушки', 'заглушек') : '') +
        ', ' + Math.max(1, Math.round(text.length / 1024)) + ' КБ</div>'
    ];
    if (r.placeholders) { lines.push('<div style="margin-top:8px;color:rgba(8,8,8,.56)">Без метки: ' + r.unlabeled.slice(0, 4).map(function (x) { return '«' + x.replace(/[<>&]/g, '') + '»'; }).join(', ') + (r.unlabeled.length > 4 ? ' и ещё ' + (r.unlabeled.length - 4) : '') + '</div>'); }
    if (!r.components && !r.tables) { lines.push('<div style="margin-top:8px">На странице нет меток DAIS. Нужна сборка с изменённой копией библиотеки</div>'); }
    if (!copied) { lines.push('<textarea readonly style="margin-top:8px;width:100%;height:96px;border:0;border-radius:8px;background:#f2f2f2;padding:8px;font:12px/16px monospace;resize:none"></textarea>'); }
    lines.push('<div style="display:flex;gap:8px;margin-top:12px">' +
      (copied ? '' : '<button data-act="copy" style="flex:1;height:40px;border:0;border-radius:8px;background:#1F9EEB;color:#fff;font:inherit;cursor:pointer">Скопировать</button>') +
      '<button data-act="file" style="flex:1;height:40px;border:0;border-radius:8px;background:#f2f2f2;color:#080808;font:inherit;cursor:pointer">Скачать файл</button>' +
      '<button data-act="close" style="height:40px;padding:0 12px;border:0;border-radius:8px;background:transparent;color:rgba(8,8,8,.56);font:inherit;cursor:pointer">Закрыть</button></div>');
    d.innerHTML = lines.join('');
    var ta = d.querySelector('textarea'); if (ta) { ta.value = text; }
    d.addEventListener('click', function (e) {
      var act = e.target && e.target.getAttribute('data-act');
      if (act === 'close') { d.remove(); }
      if (act === 'file') { download(text, (result.screen.name || 'экран').replace(/[\\/:*?"<>|]/g, '') + '.json'); }
      if (act === 'copy') { copy(text).then(function (ok) { if (ok) { panel(result, text, true); } else if (ta) { ta.select(); } }); }
    });
    document.body.appendChild(d);
  }

  function copy(text) {
    var legacy = function () {
      try {
        var t = document.createElement('textarea'); t.value = text; t.setAttribute('style', 'position:fixed;top:-1000px');
        document.body.appendChild(t); t.select(); var ok = document.execCommand('copy'); t.remove(); return ok;
      } catch (e) { return false; }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacy(); });
    }
    return Promise.resolve(legacy());
  }

  function run() {
    var result = capture();
    var text = JSON.stringify(result, null, 1);
    copy(text).then(function (ok) { panel(result, text, ok); });
    return result;
  }

  window.daisCaptureForPixso = capture;
  window.daisCopyForPixso = run;
  if (!window.__daisNoAutoRun) { run(); }
})();
