import { useMemo, useState, useSyncExternalStore } from 'react';
import styled from 'styled-components';
import {
  addNotification, Badge, BodyS, Button, FiltersActions, Flow, Layout, ModalDFConfirmation,
  NotificationsProvider, PageTitle, SegmentGroup, SegmentProvider, Select, SplitView, Widget,
} from '@daisforge/ui';
import { TableCanvas, type SortColumn } from '@daisforge/ui/components/TableCanvas';
import { s } from '@daisforge/ui/constants';
import { IconTrashOutline } from '@daisforge/ui/icons';
import { textSecondary } from '@daisforge/ui/tokens';
import { Variant } from '../review/Variant';
import { useDemoState } from '../review/phoneState';
import { columns } from './registry/columns';
import { CreateInitiative } from './registry/CreateInitiative';
import {
  areas, currentUser, emptyFilters, filterInitiatives, firstFreeNumber, initialRows, money, selectedInView,
  statusItems, statusViews, totalBudget, type Initiative, type Status,
} from './registry/initiatives';

const narrowScreen = window.matchMedia('(max-width: 767px)');
function subscribeToWidth(update: () => void) {
  narrowScreen.addEventListener('change', update);
  return () => narrowScreen.removeEventListener('change', update);
}

const Fields = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${s.x8};
  --registry-offset: 296px;
  @media (max-width: 1280px) { --registry-offset: 272px; }
  @media (max-width: 767px) { --registry-offset: 336px; }
`;

function Details({ row, onClose }: { row: Initiative; onClose: () => void }) {
  return <Widget containerType="splitView">
    <Widget.Header title={row.name} subTitle={row.id} onClose={onClose}
      titleRightSlot={<Variant id={'registry.status.' + row.id} component="Badge"
        initial={{ view: statusViews[row.status], appearance: 'transparent' }}>
        {props => <Badge text={row.status} {...props} />}
      </Variant>} />
    <Widget.Content><Fields>
      <div><BodyS color={textSecondary}>Направление</BodyS><BodyS>{row.area}</BodyS></div>
      <div><BodyS color={textSecondary}>Автор</BodyS><BodyS>{row.owner}</BodyS></div>
      <div><BodyS color={textSecondary}>Бюджет</BodyS><BodyS>{money(row.budget)}</BodyS></div>
    </Fields></Widget.Content>
  </Widget>;
}

/** Основной пример TableCanvas. В конкретный экран переноси только нужные ему функции. */
export function Registry() {
  const [rows, setRows] = useDemoState('registry.rows', () => structuredClone(initialRows));
  const [nextNumber, setNextNumber] = useDemoState('registry.nextNumber', () => firstFreeNumber);
  const [draft, setDraft] = useDemoState<Initiative[] | null>('registry.draft', () => null);
  const [status, setStatus] = useDemoState('registry.status', () => '');
  const [mine, setMine] = useDemoState('registry.mine', () => false);
  const [query, setQuery] = useDemoState('registry.query', () => '');
  const [filters, setFilters] = useDemoState('registry.filters', () => emptyFilters);
  const [openedId, setOpenedId] = useDemoState<string | null>('registry.opened', () => null);
  const [creating, setCreating] = useDemoState('registry.creating', () => false);
  const [deleting, setDeleting] = useDemoState('registry.deleting', () => false);
  const [discard, setDiscard] = useState<() => void>();
  const fullscreen = useState(false);
  const sorting = useDemoState<readonly SortColumn[]>('registry.sorting', () => []);
  const grouping = useDemoState<string[]>('registry.grouping', () => []);
  const selection = useDemoState<ReadonlySet<string>>('registry.selection', () => new Set());
  const [tableEpoch, setTableEpoch] = useState(0);
  const compact = useSyncExternalStore(subscribeToWidth, () => narrowScreen.matches);
  const [narrowFilters, setNarrowFilters] = useState(false);
  const stackActions = compact || narrowFilters;

  // До сохранения фильтруем по исходным значениям, чтобы строка не исчезла из-под редактора.
  const matches = useMemo(() => filterInitiatives(rows, query, mine, status, filters), [rows, query, mine, status, filters]);
  const visible = useMemo(() => {
    if (!draft) return matches;
    const ids = new Set(matches.map(row => row.id));
    return draft.filter(row => ids.has(row.id));
  }, [draft, matches]);
  const opened = visible.find(row => row.id === openedId);
  const selectedIds = selectedInView(visible, selection[0]);
  const filtered = !!(mine || status || query || filters.name || filters.area.length || filters.owner.length);
  const clearSelection = () => selection[1](new Set());
  function clearContext() {
    clearSelection();
    setOpenedId(null);
  }
  function resetFilters() {
    clearContext();
    setStatus('');
    setMine(false);
    setQuery('');
    setFilters(emptyFilters);
  }
  function resetDemo() {
    resetFilters();
    setRows(structuredClone(initialRows));
    setNextNumber(firstFreeNumber);
    grouping[1]([]);
    sorting[1]([]);
    setTableEpoch(value => value + 1);
    addNotification({ view: 'positive', title: 'Исходные данные восстановлены' });
  }
  function create(data: Pick<Initiative, 'name' | 'area' | 'budget'>) {
    const row: Initiative = { ...data, id: `IN-${nextNumber}`, owner: currentUser, status: 'Черновик' };
    if (filterInitiatives([row], query, mine, status, filters).length) clearSelection();
    else resetFilters();
    setNextNumber(nextNumber + 1);
    setRows([row, ...rows]);
    setOpenedId(row.id);
    addNotification({ view: 'positive', title: 'Инициатива создана' });
  }
  function changeStatus(value: Status) {
    if (!selectedIds.size || draft) return;
    setRows(rows.map(row => selectedIds.has(row.id) ? { ...row, status: value } : row));
    clearSelection();
    addNotification({ view: 'positive', title: `Статус изменён на «${value}»` });
  }
  function remove() {
    setDeleting(false);
    if (!selectedIds.size || draft) return;
    setRows(rows.filter(row => !selectedIds.has(row.id)));
    clearSelection();
    if (openedId && selectedIds.has(openedId)) setOpenedId(null);
    addNotification({ view: 'positive', title: `Удалено инициатив: ${selectedIds.size}` });
  }
  function save(disable: () => void) {
    if (!draft) return;
    const invalid = draft.find(row => !row.name?.trim() || !Number.isFinite(row.budget) || !areas.includes(row.area));
    if (invalid) {
      if (!visible.includes(invalid)) resetFilters();
      addNotification({ view: 'negative', title: `Проверьте поля ${invalid.id}` });
      return;
    }
    setRows(draft.map(row => ({ ...row, name: row.name.trim() })));
    setDraft(null);
    disable();
    addNotification({ view: 'positive', title: 'Изменения сохранены' });
  }

  function cancel(disable: () => void) {
    const finish = () => { setDraft(null); setDiscard(undefined); disable(); };
    const changed = draft?.some(({ name, area, budget }, i) =>
      name !== rows[i].name || area !== rows[i].area || budget !== rows[i].budget);
    if (changed) setDiscard(() => finish);
    else finish();
  }

  const reset = <FiltersActions.ResetAllFiltersButton isVisible={filtered} onClick={resetFilters} />;
  const demo = <Variant id="registry.reset" component="Button" initial={{ view: 'secondary' }}>
    {props => <Button size="s" {...props} disabled={!!draft} onClick={resetDemo}>Сбросить демо</Button>}
  </Variant>;
  return <NotificationsProvider placement="bottom-right">
    <SplitView insidePageLayout
      mainContent={<Layout
        variant="V1_1"
        headerSlot={<PageTitle title="Инициативы" rightSlot={({ buttonSize }) => (
          <Variant id="registry.create" component="Button" initial={{ view: 'accent' }}>
            {props => <Button size={buttonSize} {...props} disabled={!!draft} onClick={() => setCreating(true)}>
              {compact ? 'Создать' : 'Создать инициативу'}
            </Button>}
          </Variant>
        )} />}
        mainSlot={<Fields>
          <FiltersActions
            // При открытом SplitView ширина таблицы может быть намного меньше ширины окна.
            onResize={({ containerWidth }) => setNarrowFilters(containerWidth < 720)}
            mainBlock={<>
              <Variant id="registry.author" component="Segment" initial={{ view: 'secondary', hasBackground: true }}>
                {({ view, hasBackground }) => <SegmentProvider selected={[mine ? 'mine' : 'all']} singleSelectedRequired
                  onChangeSelected={value => { setMine(value === 'mine'); clearContext(); }}>
                  <SegmentGroup hasBackground={hasBackground} size="xs" selectionMode="single" role="group" aria-label="Инициативы по автору"
                    style={{ marginRight: stackActions ? 0 : s.x4 }}>
                    <FiltersActions.SegmentItem view={view} value="all" label="Все" aria-pressed={!mine}
                      contentRight={String(rows.length)} />
                    <FiltersActions.SegmentItem view={view} value="mine" label="Мои" aria-pressed={mine}
                      contentRight={String(rows.filter(row => row.owner === currentUser).length)} />
                  </SegmentGroup>
                </SegmentProvider>}
              </Variant>
              <Select size="s" items={statusItems} value={status} placeholder="Выберите статус"
                style={stackActions ? { flex: '1 0 176px' } : undefined}
                onChange={(value: string) => { setStatus(value); clearContext(); }} />
              {!stackActions && reset}
            </>}
            mainBlockProps={stackActions ? { style: { flexWrap: 'wrap', maxHeight: 'none' } } : undefined}
            mainBlockElementsWidth={stackActions ? 'max-content auto' : 'max-content 220px auto'}
            activeButtonsBlock={!stackActions && demo}
          />
          {stackActions && <Flow mainAxisGap={s.x4}>{demo}{reset}</Flow>}
          <TableCanvas key={tableEpoch} rows={visible} columnConfig={columns}
            bottomSummaryRows={[{ count: visible.length, budget: totalBudget(visible) }]}
            tableConfig={{
              containerStyle: { minWidth: 0, height: stackActions && !compact
                ? 'max(400px, calc(100dvh - var(--registry-offset) - 56px))'
                : 'max(400px, calc(100dvh - var(--registry-offset)))' },
              rowSize: { default: 'big', showInControl: true },
              rowMarkers: compact ? undefined : { startIndex: 1 },
              resizableColumn: true,
              fullScreenEnabled: { state: fullscreen },
              cellsSelection: { mode: 'range-cell' },
              cellTransfer: { enabled: true },
              highlightActiveType: 'row',
              summaryRows: { showDefault: true, showInControl: true },
              columnsControl: {
                enable: true, hiding: true, pinning: true, reorderingAside: true, reorderingHeader: true,
                disableHiding: ['id'], pinnedDefault: compact ? [] : ['id'],
              },
              rowsGrouping: { groupByState: grouping, rowKeyGetter: row => row.id },
              sorting: { state: sorting },
              searching: {
                enabled: true, manualSearching: true, searchQueryState: [query, setQuery],
                onChange: value => { setQuery(value); clearContext(); },
              },
              filtering: {
                manualFiltering: true,
                state: [filters, update => { setFilters(update); clearContext(); }],
                filtersInfo: {
                  name: { label: 'Название', clearedValue: '' },
                  area: { label: 'Направление', clearedValue: [] },
                  owner: { label: 'Автор', clearedValue: [] },
                },
              },
              editing: {
                defaultEnabled: !!draft, rowKeyGetter: row => row.id,
                onEnableEditing: enable => { clearContext(); setDraft(structuredClone(rows)); enable(); },
                onRowsChange: (_, changes) => {
                  // Обновляем по ID, не заменяя весь набор отфильтрованными строками.
                  const updates = new Map(changes.rows.map(({ after }) => [after.id, after]));
                  setDraft(previous => previous?.map(row => {
                    const next = updates.get(row.id);
                    return next ? { ...row, name: next.name, area: next.area, budget: next.budget } : row;
                  }) ?? null);
                },
                onCancel: cancel,
                onSave: save,
              },
              selecting: draft ? undefined : { state: selection, rowKeyGetter: row => row.id, showDefault: true },
              controlBlock: { enableAdaptiveCompress: true, massActionPanel: { size: compact ? 'xs' : 's', buttons: [
                { type: 'button', view: 'secondary', text: 'Изменить статус',
                  dropdown: { items: statusItems, onItemSelect: item => changeStatus(item.value as Status) } },
                { type: 'button', view: 'negative', text: 'Удалить', onClick: () => setDeleting(true) },
              ] } },
              emptyState: rows.length === 0
                ? { enabled: true, size: 'm', variant: 'no-content', title: 'Инициатив пока нет', subtitle: 'Создайте первую, чтобы она появилась в списке' }
                : { enabled: true, size: 'm', variant: 'not-found', title: 'Ничего не нашлось', subtitle: 'Измените запрос или сбросьте фильтры',
                  buttons: [{ type: 'button', props: { text: 'Сбросить фильтры', view: 'secondary', onClick: resetFilters } }] },
              onCellClicked: (_cell, info) => {
                if (draft || !columns.some(column => column.key === info.column?.key)) return;
                const row = visible.find(item => item.id === info.row?.id);
                if (row) {
                  fullscreen[1](false);
                  setOpenedId(row.id);
                }
              },
            }} />
        </Fields>}
      />}
      sidebar={{
        isOpened: !!opened, isFullScreened: compact && !!opened, minWidthPx: 360,
        fullScreenedModalDFProps: { onClose: () => setOpenedId(null), closeOnEsc: true },
        content: opened && <Details row={opened} onClose={() => setOpenedId(null)} />,
      }}
    />
    <CreateInitiative opened={creating} onClose={() => setCreating(false)} onCreate={create} />
    <ModalDFConfirmation opened={!!discard} onClose={() => setDiscard(undefined)} view="negative" icon={<IconTrashOutline />}
      content={{
        header: 'Отменить изменения?', body: 'Несохранённые правки в таблице будут потеряны',
        mainButton: { text: 'Отменить изменения', view: 'negative', onClick: discard },
        secondaryButton: { text: 'Продолжить редактирование', onClick: () => setDiscard(undefined) },
      }} />
    <ModalDFConfirmation opened={deleting} onClose={() => setDeleting(false)} view="negative" icon={<IconTrashOutline />}
      contentContainerProps={{ css: { maxWidth: '500px' } }}
      content={{
        header: selectedIds.size === 1 ? 'Удалить инициативу?' : 'Удалить инициативы?',
        body: selectedIds.size === 1
          ? `Восстановить инициативу ${[...selectedIds][0]} будет невозможно`
          : `Выбрано инициатив: ${selectedIds.size}. Восстановить их будет невозможно`,
        mainButton: { text: 'Удалить', view: 'negative', onClick: remove },
        secondaryButton: { text: 'Отменить', onClick: () => setDeleting(false) },
      }} />
  </NotificationsProvider>;
}
