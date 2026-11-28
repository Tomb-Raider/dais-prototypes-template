/* Тестовый экран «Реестр заявок» для проверки меток DAIS и закладки «Скопировать для Pixso»
   (dais-labels/README.md). Данные выдуманные */
import { useState } from 'react';
import {
  PageLayout,
  PageTitle,
  Flow,
  Tabs,
  TabItem,
  Counter,
  FiltersActions,
  Select,
  IconButton,
  Button,
  TableCanvas,
  Checkbox,
  Pagination,
} from '@daisforge/ui';
import { Canvas } from '@daisforge/ui/components/TableCanvas';
import { IconSettingsOutline, IconDownload } from '@salutejs/plasma-icons';

export const meta = { title: 'Реестр заявок', description: 'Тестовый экран для проверки меток DAIS и закладки «Скопировать для Pixso»', category: 'Проверка' };

const statusView = { 'Новая': 'accent', 'В работе': 'warning', 'Одобрена': 'positive', 'Отклонена': 'negative' } as const;
const statusItems = Object.keys(statusView).map((s) => ({ value: s, label: s }));

const rows = [
  { id: 'З-000124', agent: 'ООО «Северный ветер»', sum: '1 250 000,00', date: '26.11.2026', status: 'Новая' },
  { id: 'З-000123', agent: 'АО «Балтийские линии»', sum: '860 400,00', date: '25.11.2026', status: 'В работе' },
  { id: 'З-000122', agent: 'ООО «Гранит-Строй»', sum: '3 100 000,00', date: '25.11.2026', status: 'Одобрена' },
  { id: 'З-000121', agent: 'ИП Соколова А. В.', sum: '74 900,00', date: '24.11.2026', status: 'Отклонена' },
  { id: 'З-000120', agent: 'ООО «Тёплый дом»', sum: '512 000,00', date: '24.11.2026', status: 'В работе' },
  { id: 'З-000119', agent: 'АО «Невский порт»', sum: '2 480 000,00', date: '21.11.2026', status: 'Одобрена' },
  { id: 'З-000118', agent: 'ООО «Лесные системы»', sum: '198 300,00', date: '20.11.2026', status: 'Новая' },
  { id: 'З-000117', agent: 'ООО «Медиагрупп»', sum: '1 020 000,00', date: '19.11.2026', status: 'Одобрена' },
  { id: 'З-000116', agent: 'АО «Ладога-Энерго»', sum: '4 750 000,00', date: '18.11.2026', status: 'В работе' },
  { id: 'З-000115', agent: 'ООО «Пекарня №1»', sum: '36 500,00', date: '18.11.2026', status: 'Отклонена' },
];
type Row = (typeof rows)[number];

const columnConfig = [
  { key: 'id', name: 'Номер' },
  { key: 'agent', name: 'Контрагент' },
  {
    key: 'sum',
    name: 'Сумма, ₽',
    renderCell: ({ row }: { row: Row }) => (
      <Canvas.Container justifyContent="flex-end" alignItems="center" style={{ width: '100%' }} padding={{ right: 12 }}>
        <Canvas.Text>{row.sum}</Canvas.Text>
      </Canvas.Container>
    ),
  },
  { key: 'date', name: 'Дата' },
  {
    key: 'status',
    name: 'Статус',
    renderCell: ({ row }: { row: Row }) => (
      <Canvas.Container alignItems="center" padding={{ left: 8 }}>
        <Canvas.Badge text={row.status} view={statusView[row.status as keyof typeof statusView]} size="s" pilled transparent />
      </Canvas.Container>
    ),
  },
];

function RequestsRegistry() {
  const [tab, setTab] = useState('all');
  const [archived, setArchived] = useState(false);
  const [selected, setSelected] = useState<ReadonlySet<string | number>>(new Set());
  const [withFiles, setWithFiles] = useState(true);

  return (
    <PageLayout>
      {/* Шапки FinAI в DAIS нет: в прототипе её рисует оболочка приложения.
          PageLayout раскладывает детей в ряд, поэтому внутри колонка, как в примерах DAIS */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 24, width: '100%', minWidth: 0 }}>

      <PageTitle
        breadcrumbs={{ items: [{ title: 'Главная', href: '#' }, { title: 'Заявки' }] }}
        title="Реестр заявок"
        subtitle="Заявки на финансирование подразделений"
        rightSlot={
          <Flow mainAxisGap={8}>
            <Button size="s" view="secondary" contentLeft={<IconDownload />}>Выгрузить</Button>
            <Button size="s" view="accent">Создать заявку</Button>
          </Flow>
        }
      />

      <Tabs size="s" hasDivider>
        <TabItem size="s" isActive={tab === 'all'} onClick={() => setTab('all')} contentRight={<Counter size="xs" view="default" count={128} />}>Все</TabItem>
        <TabItem size="s" isActive={tab === 'my'} onClick={() => setTab('my')} contentRight={<Counter size="xs" view="accent" count={12} />}>Мои</TabItem>
        <TabItem size="s" isActive={tab === 'archive'} onClick={() => setTab('archive')}>Архив</TabItem>
      </Tabs>

      {/* Панель фильтров шаблоном FiltersActions: поиск и фильтры слева, кнопка справа, применённые фильтры строкой ниже */}
      <FiltersActions
        mainBlock={
          <Flow mainAxisGap={8} alignment="center">
            <FiltersActions.TextFieldSearch size="s" placeholder="Номер заявки или контрагент" />
            <Select size="s" items={statusItems} placeholder="Статус" />
            <FiltersActions.SwitcherFilter size="s" toggleSize="s" label="Показывать архивные" checked={archived} onChange={() => setArchived(!archived)} />
          </Flow>
        }
        activeButtonsBlock={<IconButton size="s" view="clear"><IconSettingsOutline /></IconButton>}
        listOfFilters={
          <FiltersActions.ListOfFilters
            opened
            showResetAllFiltersButton
            clearAll={() => {}}
            items={[
              { groupId: 'status', groupLabel: 'Статус', items: [{ id: 'new', label: 'Новые', onClick: () => {} }] },
              { groupId: 'sum', groupLabel: 'Сумма', items: [{ id: 'm1', label: 'от 1 млн', onClick: () => {} }] },
            ]}
          />
        }
      />

      <TableCanvas
        columnConfig={columnConfig}
        rows={rows}
        tableConfig={{
          containerStyle: { height: 440 },
          selecting: { state: [selected, setSelected], rowKeyGetter: (r) => r.id },
        }}
      />

      <Pagination size="s" type="default" hasPerPage hasQuickJump value={1} count={128} />

      {/* Флажок отдельно от таблицы: согласие под формой выгрузки */}
      <Checkbox size="s" label="Выгружать с вложениями" checked={withFiles} onChange={() => setWithFiles(!withFiles)} />

      {/* Блок не из DAIS: агент нарисовал его сам, в Pixso встанет заглушка */}
      <div className="requests-chart" style={{ height: 240, borderRadius: 12, background: '#f2f4f7' }} aria-label="График заявок по месяцам" />
      </div>
    </PageLayout>
  );
}

export default RequestsRegistry;
