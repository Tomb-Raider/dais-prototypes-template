import { Canvas, type ColumnConfig } from '@daisforge/ui/components/TableCanvas';
import { areas, money, owners, statusViews, totalBudget, type Initiative } from './initiatives';

type Summary = { count: number; budget: number };
const options = (values: string[]) => ({
  type: 'constant' as const, options: values.map(value => ({ value, text: value })),
});

export const columns: ColumnConfig<Initiative, Summary>[] = [
  { key: 'id', name: 'Номер', width: 112, sortingType: 'stringSort' },
  {
    key: 'name', name: 'Название', width: 292, sortingType: 'stringSort',
    filtering: { component: 'input', keyInFilterState: 'name', filter: 'includes' },
    editingCell: {
      component: 'inputString',
      error: { value: row => !row.name?.trim(), tooltip: () => 'Обязательное поле' },
    },
    renderSummaryCell: ({ row }) => `Итого (${row.count})`,
  },
  {
    key: 'status', name: 'Статус', width: 172, sortingType: 'stringSort',
    rowsGrouping: { columnGroupLabel: 'Статус' },
    renderCell: ({ row }) => (
      <Canvas.Container alignItems="center" padding={8}>
        <Canvas.Badge text={row.status} view={statusViews[row.status]} transparent size="m" />
      </Canvas.Container>
    ),
  },
  {
    key: 'area', name: 'Направление', width: 154, sortingType: 'stringSort',
    rowsGrouping: { columnGroupLabel: 'Направление' },
    filtering: { component: 'select', keyInFilterState: 'area', selectOptions: options(areas), filter: { typeOfValue: 'multiple' } },
    editingCell: {
      component: 'select', options: options(areas),
      error: { value: row => !areas.includes(row.area), tooltip: () => 'Выберите направление' },
    },
  },
  {
    key: 'budget', name: 'Бюджет, ₽', width: 156, sortingType: 'numberSort', contentAlign: 'right',
    contentFormat: { type: 'number', thousandSeparator: ' ', decimalSeparator: ',', maximumFractionDigits: 2, alignContent: 'right' },
    editingCell: {
      component: 'inputNumber',
      inputProps: { thousandSeparator: ' ', decimalSeparator: ',', decimalScale: 2, fixedDecimalScale: false },
      error: { value: row => !Number.isFinite(row.budget), tooltip: () => 'Некорректное значение' },
    },
    rowsGrouping: { groupByColumn: false, renderGroupCell: ({ childRows }) => money(totalBudget(childRows)) },
    renderSummaryCell: ({ row }) => (
      <Canvas.Container alignItems="center" justifyContent="flex-end" padding={16}>
        <Canvas.Text>{money(row.budget)}</Canvas.Text>
      </Canvas.Container>
    ),
  },
  {
    key: 'owner', name: 'Автор', width: 150, sortingType: 'stringSort',
    rowsGrouping: { columnGroupLabel: 'Автор' },
    filtering: { component: 'select', keyInFilterState: 'owner', selectOptions: options(owners), filter: { typeOfValue: 'multiple' } },
  },
];
