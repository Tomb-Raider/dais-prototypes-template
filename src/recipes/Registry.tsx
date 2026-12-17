import { Variant } from '../review/Variant';
import { useState } from 'react';
import styled from 'styled-components';
import {
  addNotification, Badge, BodyS, Button, FiltersActions, Flow, Layout, ModalDF, ModalDFConfirmation,
  NotificationsProvider, NumberFormat, PageTitle, Select, SplitView, TextField, Widget,
} from '@daisforge/ui';
import { Canvas, TableCanvas, type ColumnConfig, type SortColumn } from '@daisforge/ui/components/TableCanvas';
import { s } from '@daisforge/ui/constants';
import { IconTrashOutline } from '@daisforge/ui/icons';
import { textSecondary } from '@daisforge/ui/tokens';

type Status = 'draft' | 'review' | 'done' | 'rejected';
type Initiative = { id: string; name: string; owner: string; status: Status; budget: number };

const STATUS: Record<Status, { text: string; view: 'default' | 'warning' | 'positive' }> = {
  draft: { text: 'Черновик', view: 'default' },
  review: { text: 'На согласовании', view: 'warning' },
  done: { text: 'Согласована', view: 'positive' },
  rejected: { text: 'Отклонена', view: 'default' },
};
const STATUS_ITEMS = (Object.keys(STATUS) as Status[]).map(value => ({ value, label: STATUS[value].text }));
const INITIAL: Initiative[] = [
  { id: 'IN-1042', name: 'Единый справочник договоров', owner: 'Орлова А.С.', status: 'review', budget: 4200000 },
  { id: 'IN-1043', name: 'Автоматизация сверки счетов', owner: 'Титов Д.И.', status: 'done', budget: 1850000 },
  { id: 'IN-1044', name: 'Отчётность по подразделениям', owner: 'Ким Е.В.', status: 'draft', budget: 960000 },
];
const money = (value: number) => `${new Intl.NumberFormat('ru-RU').format(value)} ₽`;

const columns: ColumnConfig<Initiative>[] = [
  { key: 'id', name: 'Номер', width: 120, sortingType: 'stringSort' },
  // Фиксированная ширина: колонка с minWidth не сожмётся, когда откроется SplitView.
  { key: 'name', name: 'Название', width: 340, sortingType: 'stringSort' },
  // Без valueInRow поиск идёт по коду (draft), а не по тексту в ячейке.
  { key: 'status', name: 'Статус', width: 190, searching: { valueInRow: row => STATUS[row.status].text }, renderCell: ({ row }) => (
    <Canvas.Container alignItems="center" padding={12}>
      <Canvas.Badge text={STATUS[row.status].text} view={STATUS[row.status].view} transparent size="m" />
    </Canvas.Container>
  ) },
  { key: 'budget', name: 'Бюджет, ₽', width: 170, sortingType: 'numberSort',
    // Число хранится числом: так работают сортировка и выравнивание.
    contentFormat: { type: 'number', thousandSeparator: ' ', decimalSeparator: ',', alignContent: 'right' } },
  { key: 'owner', name: 'Автор', width: 200, sortingType: 'stringSort' },
];

const Fields = styled.div`
  display: grid;
  gap: ${s.x8};
`;

/** Образец реестра: просмотр, создание, удаление, фильтр и пустые состояния. Правила — docs/DESIGN.md. */
export function Registry() {
  const [rows, setRows] = useState(INITIAL);
  const [status, setStatus] = useState<Status | ''>('');
  const [query, setQuery] = useState('');
  const [opened, setOpened] = useState<Initiative | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [name, setName] = useState('');
  const [budget, setBudget] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const sorting = useState<readonly SortColumn[]>([]);
  const selection = useState<ReadonlySet<string>>(new Set());
  const visible = rows.filter(row => !status || row.status === status);
  // Выбор сбрасывается вместе с фильтром, чтобы массовое действие не задело скрытые строки.
  const filterBy = (value: Status | '') => { setStatus(value); selection[1](new Set()); };
  const resetFilters = () => { filterBy(''); setQuery(''); };
  const closeCreate = () => { setCreating(false); setName(''); setBudget(''); setSubmitted(false); };
  const create = () => {
    setSubmitted(true);
    if (!name.trim() || !budget) return;
    setRows(prev => [{ id: `IN-${Math.max(1041, ...prev.map(row => Number(row.id.slice(3)))) + 1}`, name: name.trim(), owner: 'Орлова А.С.', status: 'draft', budget: Number(budget.replace(/\s/g, '').replace(',', '.')) }, ...prev]);
    closeCreate();
    addNotification({ view: 'positive', title: 'Инициатива создана' });
  };
  const remove = () => {
    const ids = selection[0];
    setRows(prev => prev.filter(row => !ids.has(row.id)));
    if (opened && ids.has(opened.id)) setOpened(null);
    selection[1](new Set());
    setDeleting(false);
    addNotification({ view: 'positive', title: `Удалено инициатив: ${ids.size}` });
  };

  return <NotificationsProvider>
    <SplitView
      insidePageLayout
      mainContent={<Layout
        variant="V1_1"
        headerSlot={<PageTitle title="Инициативы" rightSlot={({ buttonSize }) => (
          <Variant id="registry.create" component="Button" initial={{ view: 'accent' }}>
            {props => <Button size={buttonSize} {...props} onClick={() => setCreating(true)}>Создать инициативу</Button>}
          </Variant>
        )} />}
        mainSlot={<Fields>
          <FiltersActions
            mainBlock={<>
              <Select size="s" items={STATUS_ITEMS} value={status} placeholder="Выберите статус"
                onChange={(value: string) => filterBy(value as Status | '')} />
              <FiltersActions.ResetAllFiltersButton isVisible={!!status || !!query} onClick={resetFilters} />
            </>}
            mainBlockElementsWidth="240px auto"
          />
          <TableCanvas rows={visible} columnConfig={columns} tableConfig={{
            containerStyle: { height: 'max(450px, calc(100vh - 264px))' },
            highlightActiveType: 'row',
            searching: { enabled: true, searchQueryState: [query, setQuery], onChange: () => selection[1](new Set()) },
            sorting: { state: sorting },
            selecting: { state: selection, rowKeyGetter: row => row.id, showDefault: true },
            controlBlock: { massActionPanel: { buttons: [{ type: 'button', view: 'negative', text: 'Удалить', onClick: () => setDeleting(true) }] } },
            // enabled: true — таблица сама покажет состояние, когда после поиска и фильтров не осталось строк.
            emptyState: rows.length === 0
              ? { enabled: true, size: 'm', variant: 'no-content', title: 'Инициатив пока нет', subtitle: 'Создайте первую, чтобы она появилась в списке' }
              : { enabled: true, size: 'm', variant: 'not-found', title: 'Ничего не нашлось', subtitle: 'Измените запрос или сбросьте фильтры',
                buttons: [{ type: 'button', props: { text: 'Сбросить фильтры', view: 'secondary', onClick: resetFilters } }] },
            // Клик по чекбоксу тоже приходит сюда: панель открывают только колонки с данными.
            onCellClicked: (_cell, info) => {
              if (info.row && columns.some(column => column.key === info.column?.key)) setOpened(info.row as Initiative);
            },
          }} />
        </Fields>}
      />}
      sidebar={{
        isOpened: !!opened,
        content: opened && <Widget containerType="splitView">
          <Widget.Header title={opened.name} subTitle={opened.id} onClose={() => setOpened(null)}
            titleRightSlot={<Variant id={'registry.status.' + opened.id} component="Badge"
              initial={{ view: STATUS[opened.status].view, appearance: 'transparent' }}>
              {props => <Badge text={STATUS[opened.status].text} {...props} />}
            </Variant>} />
          <Widget.Content><Fields>
            <div><BodyS color={textSecondary}>Автор</BodyS><BodyS>{opened.owner}</BodyS></div>
            <div><BodyS color={textSecondary}>Бюджет</BodyS><BodyS>{money(opened.budget)}</BodyS></div>
          </Fields></Widget.Content>
        </Widget>,
      }}
    />
    <ModalDF opened={creating} onClose={closeCreate} closeOnEsc contentContainerProps={{ css: { width: '480px' } }}>
      <ModalDF.Main>
        <ModalDF.Header title="Создание инициативы" />
        <ModalDF.Content><Fields>
          <TextField size="s" label="Название" placeholder="Введите название" value={name} required
            onChange={event => setName(event.target.value)}
            view={submitted && !name.trim() ? 'negative' : 'default'} leftHelper={submitted && !name.trim() ? 'Обязательное поле' : undefined} />
          <NumberFormat size="s" label="Бюджет" placeholder="Введите сумму" value={budget} textAfter="₽" required
            thousandSeparator=" " decimalSeparator="," decimalScale={2}
            onChange={event => setBudget(event?.target.value ?? '')}
            view={submitted && !budget ? 'negative' : 'default'} leftHelper={submitted && !budget ? 'Обязательное поле' : undefined} />
        </Fields></ModalDF.Content>
        <ModalDF.Footer rightBlock={<Flow mainAxisGap={s.x4}>
          <Button size="s" view="secondary" onClick={closeCreate}>Отменить</Button>
          <Button size="s" view="accent" onClick={create}>Создать</Button>
        </Flow>} />
      </ModalDF.Main>
    </ModalDF>
    {/* Без icon над заголовком остаётся пустое место. */}
    <ModalDFConfirmation opened={deleting} onClose={() => setDeleting(false)} view="negative" icon={<IconTrashOutline />}
      contentContainerProps={{ css: { maxWidth: '500px' } }}
      content={{
        header: 'Удалить инициативы?', body: 'Восстановить их будет невозможно',
        mainButton: { text: 'Удалить', view: 'negative', onClick: remove },
        secondaryButton: { text: 'Отменить', onClick: () => setDeleting(false) },
      }} />
  </NotificationsProvider>;
}
