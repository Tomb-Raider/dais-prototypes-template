import type { GridDNDItems } from '@daisforge/ui/components/GridDND';

export const titles = {
  channels: 'Обращения по каналам',
  total: 'Всего обращений',
  onTime: 'Решено в срок',
  response: 'Время первого ответа',
  score: 'Оценка поддержки',
  statuses: 'Статусы обращений',
  topics: 'Обращения по темам',
  plan: 'План по обработке обращений',
};
export type ChartId = keyof typeof titles;
export type Size = GridDNDItems['type'];
type Slot = Exclude<ChartId, 'total' | 'onTime'> | 'metrics';
export type Item = { id: Slot; type: Size };
export type Settings = { items: Item[]; hidden: ChartId[] };

export const initial: Settings = {
  items: [
    { id: 'channels', type: 'l' }, { id: 'metrics', type: 's' },
    { id: 'response', type: 's' }, { id: 'score', type: 's' }, { id: 'statuses', type: 's' },
    { id: 'topics', type: 'm' }, { id: 'plan', type: 'm' },
  ],
  hidden: [],
};

export const sizes: Record<Slot, Size[]> = {
  channels: ['s', 'm', 'l'], metrics: ['s'], response: ['s', 'm', 'l'], score: ['s'],
  statuses: ['s', 'm'], topics: ['s', 'm'], plan: ['s', 'm', 'l'],
};

export function chartsIn(id: Slot): ChartId[] {
  return id === 'metrics' ? ['total', 'onTime'] : [id];
}

export function layoutKey(items: Item[]) {
  return items.map(({ id, type }) => id + '-' + type).join(',');
}

export function isDefault({ items, hidden }: Settings) {
  return !hidden.length && layoutKey(items) === layoutKey(initial.items);
}

export function visibleItems({ items, hidden }: Settings, columns: number): Item[] {
  const visible = items.filter(({ id }) => chartsIn(id).some(chart => !hidden.includes(chart)));
  if (columns === 1) return visible.map(({ id }) => ({ id, type: 's' }));
  // В исходном порядке при трёх колонках оставляем справа от L место под два S.
  if (columns === 3 && isDefault({ items, hidden })) {
    const [main, metrics, response, score, statuses, topics, plan] = visible;
    return [main, metrics, response, score, topics, statuses, plan];
  }
  return visible;
}

// GridDND отдаёт только видимые слоты. Возвращаем их в нужном порядке, сохраняя
// размеры для широкого окна и места скрытых виджетов до их повторного включения.
export function reorder(items: Item[], order: string[]) {
  const visible = items.filter(item => order.includes(item.id));
  visible.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  let index = 0;
  return items.map(item => order.includes(item.id) ? visible[index++] : item);
}
