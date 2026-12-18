export const statusViews = {
  'Черновик': 'default',
  'На согласовании': 'warning',
  'Согласована': 'positive',
  'Отклонена': 'default',
} as const;
export type Status = keyof typeof statusViews;
export type Initiative = {
  id: string;
  name: string;
  area: string;
  owner: string;
  status: Status;
  budget: number;
};

export type BudgetInput = { formattedValue: string; floatValue?: number };
export type InitiativeDraft = Pick<Initiative, 'name' | 'area'> & { owner?: string; budget?: BudgetInput };

export function readDraft({ name, area, budget }: InitiativeDraft) {
  const amount = budget?.floatValue;
  if (!name.trim() || amount === undefined || !Number.isFinite(amount)) return;
  return { name: name.trim(), area, budget: amount };
}

export const statusItems = (Object.keys(statusViews) as Status[]).map(value => ({ value, label: value }));
export const currentUser = 'Орлова А.С.';

export const initialRows: Initiative[] = [
  { id: 'IN-1044', name: 'Отчётность по подразделениям', area: 'Аналитика', owner: 'Ким Е.В.', status: 'Черновик', budget: 960000 },
  { id: 'IN-1043', name: 'Автоматизация сверки счетов', area: 'Финансы', owner: 'Титов Д.И.', status: 'Согласована', budget: 1850000 },
  { id: 'IN-1042', name: 'Единый справочник договоров', area: 'Документы', owner: currentUser, status: 'На согласовании', budget: 4200000 },
  { id: 'IN-1041', name: 'Регистрация входящих писем', area: 'Документы', owner: 'Рыбаков И.В.', status: 'Согласована', budget: 730000 },
  { id: 'IN-1040', name: 'Чат с поддержкой в приложении', area: 'Сервис', owner: 'Соколова Л.Н.', status: 'На согласовании', budget: 3100000 },
  { id: 'IN-1039', name: 'Прогноз расходов на логистику', area: 'Аналитика', owner: currentUser, status: 'Согласована', budget: 1275000 },
  { id: 'IN-1038', name: 'Архив закрытых заявок', area: 'Сервис', owner: 'Рыбаков И.В.', status: 'Отклонена', budget: 480000 },
  { id: 'IN-1037', name: 'Контроль лимитов на закупки', area: 'Финансы', owner: 'Титов Д.И.', status: 'На согласовании', budget: 2100000 },
  { id: 'IN-1036', name: 'Электронное подписание актов', area: 'Документы', owner: currentUser, status: 'Согласована', budget: 1640000 },
  { id: 'IN-1035', name: 'Оценка качества обслуживания', area: 'Сервис', owner: 'Соколова Л.Н.', status: 'Согласована', budget: 840000 },
  { id: 'IN-1034', name: 'Витрина показателей продаж', area: 'Аналитика', owner: 'Рыбаков И.В.', status: 'Отклонена', budget: 2620000 },
  { id: 'IN-1033', name: 'Отчёт по командировкам', area: 'Финансы', owner: currentUser, status: 'На согласовании', budget: 510000 },
];

export const areas = [...new Set(initialRows.map(row => row.area))].sort();
export const emptyDraft: InitiativeDraft = { name: '', area: areas[0] };

export function hasCreationChanges({ name, area, budget }: InitiativeDraft) {
  // «0» и незавершённый ввод вроде «,» тоже нужно сохранить при возврате к форме.
  return name !== emptyDraft.name || area !== emptyDraft.area || !!budget?.formattedValue;
}

export const owners = [...new Set(initialRows.map(row => row.owner))].sort();
export const firstFreeNumber = Math.max(...initialRows.map(row => Number(row.id.slice(3)))) + 1;
type ColumnFilters = { name: string; area: string[]; owner: string[] };
export const emptyFilters: ColumnFilters = { name: '', area: [], owner: [] };
const currency = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
export const money = (value: number) => Number.isFinite(value) ? `${currency.format(value)} ₽` : '—';
// Некорректная ячейка в черновике не должна уменьшать итог на всю сумму строки.
export const totalBudget = (rows: readonly Initiative[]) =>
  rows.reduce((sum, row) => Number.isFinite(row.budget) ? sum + row.budget : NaN, 0);

// Общий чекбокс TableCanvas выбирает все входные rows, поэтому применяем все фильтры здесь.
export function filterInitiatives(rows: Initiative[], query: string, mine: boolean, status: string, filters: ColumnFilters) {
  const term = query.trim().replace(/\s/g, ' ').toLowerCase();
  const name = filters.name.trim().toLowerCase();
  return rows.filter(row => {
    if (mine && row.owner !== currentUser) return false;
    if (status && row.status !== status) return false;
    if (name && !row.name.toLowerCase().includes(name)) return false;
    if (filters.area.length && !filters.area.includes(row.area)) return false;
    if (filters.owner.length && !filters.owner.includes(row.owner)) return false;
    if (!term) return true;
    return [row.id, row.name, row.area, row.status, row.owner, String(row.budget), money(row.budget).replace(/\s/g, ' ')]
      .some(value => value.toLowerCase().includes(term));
  });
}

// Даже если таблица сохранила выделение при смене выдачи, скрытые строки трогать нельзя.
export function selectedInView(rows: readonly Initiative[], selection: ReadonlySet<string>) {
  return new Set(rows.filter(row => selection.has(row.id)).map(row => row.id));
}
