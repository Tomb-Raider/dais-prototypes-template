import { flushSync } from 'react-dom';
import { variants, type ValuesMap } from './Variant';

type Change = { id: string; values: ValuesMap; addr: string; before: string; after: string };
const describe = (props: ValuesMap) => Object.entries(props).map(([name, value]) => name + '=' + value).join(', ');

export function createVariantEditor(doc: Document) {
  const entries = new Map<string, { source: Element; target: Element }>();
  const touched = new Set<string>();
  const panel = doc.createElement('section');
  panel.className = 'variants';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Вариант компонента');
  for (const target of doc.querySelectorAll<HTMLElement>('[data-dais-variant]')) {
    const id = target.dataset.daisVariant!;
    const matches = document.querySelectorAll('[data-dais-variant="' + CSS.escape(id) + '"]');
    if (matches.length === 1 && variants.has(matches[0])) entries.set(id, { source: matches[0], target });
  }

  // Сопоставляем узлы до текстовых правок, меняющих состав потомков.
  const pairs = new WeakMap<Element, Element>();
  const copies = new Map(Array.from(entries, ([id, entry]) => [id, entry.target.querySelectorAll('*')]));

  function syncPresentation(current: Element) {
    const copy = pairs.get(current) as HTMLElement | undefined;
    if (!copy) return;
    const name = current.getAttribute('class');
    if (name !== null) copy.setAttribute('class', name);
    // В Segment фон и геометрия индикатора вычисляются после рендера.
    const inline = (current as HTMLElement).style;
    for (const key of inline) {
      if (key.startsWith('--')) copy.style.setProperty(key, inline.getPropertyValue(key));
    }
    // copyScreen сохраняет часть составных CSS-свойств прямо на элементе.
    const style = getComputedStyle(current);
    for (const key of ['background', 'border-color', 'color', 'box-shadow']) {
      if (copy.style.getPropertyValue(key)) copy.style.setProperty(key, style.getPropertyValue(key));
    }
  }
  const observer = new MutationObserver(records => {
    for (const record of records) syncPresentation(record.target as Element);
  });

  // Сохраняем в снимке правки текста, координаты и замечания. Меняем только оформление.
  function apply(id: string, values?: ValuesMap): Change | undefined {
    const entry = entries.get(id);
    if (!entry) return;
    const { source } = entry;
    const instance = variants.get(source);
    if (!instance) return;
    const { initial, component, set } = instance;
    const next = { ...initial };
    for (const key of Object.keys(initial)) {
      if (values && instance.choices[key].includes(values[key])) next[key] = values[key];
    }
    const before = describe(initial);
    const after = describe(next);
    const changed = before !== after;
    if (changed) touched.add(id);
    else touched.delete(id);
    observer.observe(source, { attributes: true, attributeFilter: ['style', 'class'], subtree: true });
    flushSync(() => set(changed ? next : initial));
    for (const animation of source.getAnimations({ subtree: true })) {
      if (animation instanceof CSSTransition) animation.finish();
    }
    source.querySelectorAll('*').forEach((el, i) => {
      const copy = copies.get(id)?.[i];
      if (copy && copy.tagName === el.tagName) {
        pairs.set(el, copy);
        syncPresentation(el);
      }
    });
    // styled-components генерирует часть правил при первом применении варианта.
    const styled = document.querySelectorAll<HTMLStyleElement>('style[data-styled]');
    doc.querySelectorAll<HTMLStyleElement>('style[data-variant-styles]').forEach((el, i) => {
      const origin = styled[i];
      if (origin?.sheet) el.textContent = origin.textContent?.trim() || Array.from(origin.sheet.cssRules, r => r.cssText).join('\n');
    });
    if (changed) return { id, addr: component + ' · ' + id, values: next, before, after };
  }

  function show(element: Element | null, changes: Change[], commit: (id: string, values?: ValuesMap) => void) {
    panel.hidden = true;
    const id = element?.closest<HTMLElement>('[data-dais-variant]')?.dataset.daisVariant;
    if (!id) return;
    const entry = entries.get(id);
    const instance = entry && variants.get(entry.source);
    if (!instance) return;
    const record = changes.find(r => r.id === id);
    const current = record?.values ?? instance.initial;
    const title = doc.createElement('strong');
    title.textContent = instance.component;
    panel.replaceChildren(title);
    for (const [key, items] of Object.entries(instance.choices)) {
      const label = doc.createElement('label');
      label.textContent = key === 'hasBackground' ? 'Фон группы' : key;
      const select = doc.createElement('select');
      for (const value of items) {
        const option = doc.createElement('option');
        option.textContent = typeof value === 'boolean' ? value ? 'Да' : 'Нет' : value;
        option.value = String(value);
        option.selected = current[key] === value;
        select.append(option);
      }
      select.onchange = () => commit(id, { ...current, [key]: items[select.selectedIndex] });
      label.append(select);
      panel.append(label);
    }
    const reset = doc.createElement('button');
    reset.textContent = 'Вернуть исходный вид';
    reset.disabled = !record;
    reset.onclick = () => commit(id);
    panel.append(reset);
    panel.hidden = false;
  }

  function dispose() {
    observer.disconnect();
    for (const id of touched) {
      const instance = variants.get(entries.get(id)!.source);
      if (instance) instance.set(instance.initial);
    }
  }
  return { panel, apply, show, dispose, target: (id: string) => entries.get(id)?.target };
}
