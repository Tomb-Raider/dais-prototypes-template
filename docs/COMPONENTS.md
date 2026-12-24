# API компонентов установленной версии

Это короткие примеры композиции, а не замена API установленных пакетов. Перед применением сверяйте экспорты и свойства с локальными типами; используемые версии смотрите в package.json, package-lock.json и установленном пакете. После обновления зависимостей перепроверьте примеры.

## Где искать

Начинайте с публичных экспортов `node_modules/@daisforge/ui/index.d.ts`, `icons/index.d.ts` и `tokens/index.d.ts`. Реэкспорт может вести в `node_modules/@salutejs/sdds-finai/types/components/<Component>/`; базовые типы — в `@salutejs/plasma-new-hope/types/components/`. Читать эти файлы можно, импортировать в приложение следует через публичные модули Dais.

## Segment

В MCP запроси свойства `SegmentProvider`, `SegmentGroup` и `SegmentItem` отдельно. В UI MCP 0.2.18 запрос только по имени Segment может завершиться ошибкой. В светлой теме UI 1.32.0 для белого выбора без подложки под всей группой используй следующий вариант.

```tsx
import { useState } from 'react';
import { SegmentProvider, SegmentGroup, SegmentItem } from '@daisforge/ui';

export function TaskSegments() {
  const [section, setSection] = useState('all');
  return <SegmentProvider selected={[section]} onChangeSelected={setSection} singleSelectedRequired>
    <SegmentGroup selectionMode="single">
      <SegmentItem value="all" label="Все" contentRight="11" view="secondary" />
      <SegmentItem value="archive" label="Архив" contentRight="0" view="secondary" />
    </SegmentGroup>
  </SegmentProvider>;
}
```

- `selected` получает массив, `onChangeSelected` возвращает значение одного пункта. Тем же состоянием переключай данные. Пример с фильтрацией есть в `src/recipes/Registry.tsx`.
- У `SegmentItem` значение `secondary` даёт белое выделение, `primary` даёт почти чёрное, `none` убирает заливку. Укажи одинаковый `view` на всех пунктах. У `SegmentGroup` собственный `view` со значениями `filled` и `clear`. За общую подложку отвечает `hasBackground`. Значения `transparent` у этих двух `view` нет.
- При запросе «прозрачный» сверь отдельно подложку группы и заливку выбранного пункта. Проверь выбор обеих сторон и наведение на каждую после завершения анимации. При расхождении сверь тему и props. Сохрани Segment без ручного трека, CSS для внутренних состояний и имитации кнопками.

## Бейджи и типографика по PNG

Сначала увеличь исходник. Сверь роль, фон **относительно поверхности**, цвет текста, высоту, скругление и иконку. Один статус на одинаковом фоне оформляй единообразно.

| Место | Что проверить |
| --- | --- |
| Статус вне таблицы | `Badge` с `view`, `size`, `pilled`. У `appearance` есть плотная заливка `default`, полупрозрачная `transparent` и `clear` без заливки |
| Статус в ячейке | `Canvas.Badge` с `view`, `size`, `pilled` и флагом `transparent` или `clear` по макету |
| Заголовок виджета | `Widget.Header titleRightSlot={<Badge … />}` для управления оформлением |
| Число у пункта Segment | `contentRight` элемента |
| Фильтр или подпись | Для кликабельного тега проверь `Chip`, для обычной подписи используй текстовый слот |

Перед сравнением дождись `await document.fonts.ready`. На узле с самим текстом сравни `fontFamily`, `fontWeight`, `fontSize` и `lineHeight` через `getComputedStyle`. Проверь загрузку нужного начертания, роль текста, масштаб и переносы. Удали лишнюю вложенную типографику или `strong`, если слот уже задаёт нужный стиль. Для canvas проверяй параметры отрисовки его ячеек. Не подгоняй всю страницу под один фрагмент.

## Варианты в режиме правок

Для ключевых кнопок, статусов и групп сегментов в новых экранах используй `Variant` из `src/review/Variant.tsx`. Задай уникальный стабильный ID в пределах экрана. В повторяющихся карточках включи ключ записи. В `initial` передай исходный вид. Состояние выбора, обработчики и текст оставь у экрана.

```tsx
<Variant id="tasks.create" component="Button" initial={{ view: 'accent' }}>
  {props => <Button {...props} size="s" onClick={createTask}>Создать задачу</Button>}
</Variant>
```

У `Badge` передай `view` и `appearance`. У `Segment` оберни группу целиком, передай `hasBackground` группе и `view` каждому пункту. Используй примеры в `src/recipes/Registry.tsx` и `src/prototypes/initiative/index.tsx`. Для состояний, где внешний вид определяется бизнес-логикой, и для ячеек canvas оставь обычные компоненты. В списке правок ищи ID, применяй только указанные изменения.

## TableCanvas и MCP

Для таблицы используй `get_component_props(TableCanvas)`, пример «Инициативы» в `src/recipes/Registry.tsx` и локальные типы: `@daisforge/ui/components/TableCanvas/TableCanvas.d.ts`, `TableCanvas/types/column-config.type.d.ts`. Для Canvas.* смотри `TableGlide/lib/canvas/components/index.d.ts` внутри пакета. `npm run mcp:check` проверяет, что ответ содержит `columnConfig` и `rows`. В версии MCP 0.2.10 карточка возвращала свойства фильтров журнала. Если справка расходится с установленными типами, используй типы проекта.

### Как устроены «Инициативы»

- [Registry.tsx](../src/recipes/Registry.tsx) связывает поиск, фильтры, выбор, группировку и панель просмотра. Для массовых действий передавай в `rows` уже отфильтрованные записи. Для поиска используй `manualSearching`, для фильтров колонок — `manualFiltering`. «Выбрать всё» работает по переданным строкам.
- [initiatives.ts](../src/recipes/registry/initiatives.ts) содержит демоданные и общие правила фильтрации и расчёта сумм. Итог и выбор относятся к одной выдаче.
- [columns.tsx](../src/recipes/registry/columns.tsx) задаёт редакторы, статусы, фильтры заголовков и итоги групп. Правки накапливаются в копии данных. Обновляй только изменённые строки по ID из `onRowsChange`. Применяй фильтры к сохранённым значениям, чтобы редактируемая строка оставалась видна до сохранения.

Если задаёшь `tableConfig.rowSize`, укажи и `default`, и обязательный `showInControl`.
Вариант `rowSize: { default: 'big', showInControl: false }` задаёт крупный размер без переключателя.

### Настройка таблицы

- Со `SplitView` задавай колонкам `width` и ставь важные первыми: остальные уйдут в прокрутку.
  Без `SplitView` главной колонке можно дать `minWidth` вместо `width`, она займёт свободное
  место. При открытии панели такая колонка не сжимается.
- Сортировке нужны и `sortingType` у колонки, и `tableConfig.sorting`.
- В одном столбце оставляй одинаковое число знаков после запятой.
- Ищи по видимому тексту («Черновик» для кода `draft`). Для встроенного поиска по такой
  колонке задай `searching.valueInRow`.
- По умолчанию «Выбрать всё» в `TableCanvas` учитывает все переданные `rows`. Для массовых действий
  по текущей выдаче примени поиск и фильтры до передачи `rows`, как в `Registry.tsx`.
  Для встроенного поиска включи `manualSearching`, для фильтров в заголовках — `manualFiltering`. При смене запроса или фильтра сбрасывай выбор.
  Перед действием оставь только выбранные ID из текущей выдачи.
- При правке ячеек не открывай карточку и не запускай массовые действия. Сохраняй изменения
  по ID, чтобы не потерять строки за пределами выборки.
- Всегда задавай `emptyState` с `enabled: true`: таблица покажет его, когда строк не
  осталось, в том числе после поиска. Тексты «данных нет» и «ничего не нашлось» разные.
- `pagination` отключает встроенные поиск, сортировку и фильтры: обработай их сам или не
  включай пагинацию.

### Дочерние строки и начальное состояние

Для дерева запроси `get_feature(TableCanvas, SubRows)`. В `rows` передай все уровни, включая детей, которые при старте скрыты. Вынеси стабильные функции за пределы компонента.

```tsx
type Row = { id: string; name: string; amount: number; children?: Row[] };
const rowKeyGetter = (row: Row) => row.id;
const getSubRows = (row: Row) => row.children;
const columnConfig = [
  { key: 'name', name: 'Задача', subRow: { parentKeyAsDefault: true, isColumnWithArrow: true } },
  { key: 'amount', name: 'Сумма', subRow: { parentKeyAsDefault: true } },
];

function Tasks({ rows }: { rows: Row[] }) {
  const expandedIdsState = useState(() => new Set<string | number>());
  return <TableCanvas rows={rows} columnConfig={columnConfig}
    tableConfig={{ subRows: { getSubRows, rowKeyGetter, expandedIdsState } }} />;
}
```

У всех строк должны быть уникальные ID. Пустое множество задаёт свёрнутый старт. Стрелку раскрытия включает `isColumnWithArrow` у одной колонки. Настрой `subRow` для **каждой** колонки с данными детей, `renderCell` на них не действует. Без сопоставления шеврон и строки могут появиться с пустыми ячейками. Если имена полей различаются по уровням, используй `keyOfColumnInSubRow` с ключом или функцией от уровня. Свой вывод, в том числе статусы, задай в `renderSubRowCell`. `RowsGrouping` группирует строки по значениям, `Collapsing` сворачивает всю таблицу.

### Дата, суммы и сортировка

Для свойств поиска и сортировки запрашивай фичи `Searching` и `Sorting` через `get_feature`. В строке храни дату в формате `YYYY-MM-DD` и сортируй по этому полю. Для отображения верни форматированную строку из `renderCell`. Для суммы храни число и форматируй его через `contentFormat`. Если поиск должен находить `18 240` и `18240`, добавь оба представления через `searching.valueInRow`. При формировании `valueInRow` замени неразрывные пробелы, которые может вернуть `Intl`.

```tsx
import type { ColumnConfig } from '@daisforge/ui/components/TableCanvas';

type Report = { uploadedOn: string; revenue: number };

const formatDate = (isoDate: string) => {
  const [year, month, day] = isoDate.split('-');
  return `${day}.${month}.${year}`;
};
const formatRevenue = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

const columns: ColumnConfig<Report>[] = [
  {
    key: 'uploadedOn',
    name: 'Дата загрузки',
    sortingType: 'stringSort',
    renderCell: ({ row }) => formatDate(row.uploadedOn),
    searching: { valueInRow: row => formatDate(row.uploadedOn) },
  },
  {
    key: 'revenue',
    name: 'Выручка',
    sortingType: 'numberSort',
    contentFormat: { type: 'number', thousandSeparator: ' ', decimalSeparator: ',', maximumFractionDigits: 2 },
    searching: { valueInRow: row => `${row.revenue} ${formatRevenue.format(row.revenue).replace(/[\u00a0\u202f]/g, ' ')}` },
  },
];
```

Для проверки сортировки кликни по маркеру в заголовке столбца. Сравни порядок нескольких значений после каждого клика для поддерживаемых состояний. Для проверки поиска введи строку в том виде, в котором она видна в таблице, и проверь результат очистки.

## Карточка объекта и нижняя панель

[Карточка инициативы](../src/prototypes/initiative/index.tsx) использует [три блока](../src/recipes/blocks.tsx).
Для белой подложки под `Widget` в `SectionCard` настроен `Card` из DAIS UI. У него сплошной фон,
вертикальное расположение, ширина 100%, скругление `br.m` (16 px в теме проекта) и тень
`shadowDownSoftS`. За отступы полей отвечает `Widget`.

```tsx
<ActionBotPanelPage>
  <PageTitle title="Редактирование инициативы" />
  <SectionCard>
    <Widget>
      <Widget.Header title="Основные сведения" />
      <Widget.Content>{fields}</Widget.Content>
    </Widget>
    <ActionBotPanel>{actions}</ActionBotPanel>
  </SectionCard>
</ActionBotPanelPage>
```

Форма занимает доступную высоту внутри `PageLayout`. Прокручивается `Widget.Content`.
Окно подтверждения ставь рядом с `ActionBotPanelPage`. Для короткой страницы без нижней
панели используй `PageTitle.rightSlot` и размер `buttonSize` из аргумента слота.

Для просмотра и редактирования используй общие [поля](../src/recipes/registry/InitiativeFields.tsx).
При просмотре передавай `appearance="viewMode"` вместе с `readOnly`, без кнопки очистки.
Для редактирования убери оба свойства. У `NumberFormat` сохраняй число из `values.floatValue`,
а строку `values.formattedValue` используй для отображения.

В [SplitView из Storybook](https://github.com/daisforge/dais-ui/blob/ec2c02837aeffe50814838adc5e790552d04c632/packages/storybook/src/stories/SplitView/SplitView.stories.tsx#L254-L267) кнопки высотой 32 px стоят справа внизу с интервалом 8 px.
У `Widget.Footer` передача `children` обходит правый слот. При просмотре и редактировании используй `rightBlock`.

```tsx
<Widget.Footer rightBlock={
  <Flow mainAxisGap={s.x4}>
    <Button size="xs" view="secondary" onClick={cancel}>Отменить</Button>
    <Button size="xs" view="accent" onClick={save}>Сохранить</Button>
  </Flow>
} />
```

Для [нижней панели формы](https://github.com/daisforge/dais-ui/blob/0a717d83259365539c835c1c193e30bfec195ed0/packages/docs/design/organisms/ActionBotPanel/ActionBotPanel.design.mdx#L46-L54) используй кнопки `s` высотой 40 px прямо в `ActionBotPanel`. Выравнивание справа и зазор 8 px уже заданы в панели.

Когда справа внизу есть кнопки, в том числе в `Widget.Footer`, у `NotificationsProvider` задай `placement="bottom-right"`
и `defaultNotificationArgs={{ style: { marginBottom: actionPanelNotificationMargin } }}`.
Константа из `src/recipes/blocks.tsx` добавляет 86 px к встроенным 24 px. В сумме от низа окна
до уведомления получается 110 px. Без нижних кнопок оставь штатный отступ.

## GridDND и аналитические карточки

Начни с `get_chart_guide({})`, затем запроси выбранную карточку и режим, например
`get_chart_guide({ card: 'TrendCard', mode: 'ends' })`. Для сетки нужен `get_component_props` с именем `GridDND`.

- В [data.ts](../src/prototypes/dashboard/data.ts) один отчёт задаёт данные всех виджетов.
  Для частей единого итога используй `TrendCard variant="ends"`. Для двух независимых
  показателей в одной единице подходит `variant="pair"`.
- В [Charts.tsx](../src/prototypes/dashboard/Charts.tsx) карточки получают `stretch`,
  контейнер ячейки занимает всю высоту. Размер `type` слота совпадает с `size` карточки,
  кроме пары `KpiCard size="xs"` в слоте S. Если скрыть одну, оставшаяся займёт весь слот.
- В [widgets.ts](../src/prototypes/dashboard/widgets.ts) храни стабильные ID, порядок
  и доступные размеры. В [index.tsx](../src/prototypes/dashboard/index.tsx) ширину области
  измеряет `ResizeObserver`. При сужении области вычисляй компактные размеры отдельно, чтобы после
  расширения окна восстановить выбор пользователя.
- Для перетаскивания в этом примере задано `dragActivationDelay={200}`. Свободное
  растягивание выключено. В `onItemsChange` обновляй порядок по ID, оставляя настройки
  скрытых виджетов. Размеры задаёт [меню виджета](../src/prototypes/dashboard/Controls.tsx).
  При смене числа колонок, порядка или размеров ключ сетки меняется для пересчёта ячеек.

### Дашборд с общим фильтром

Пример — [«Дашборд обращений»](../src/prototypes/dashboard/index.tsx) с раскладкой
[«Главный график в сетке»](https://daisforge.github.io/dais-ui/?path=/story/графики-сетка-дашборда--main-chart-layout).

- Выбери главный вопрос для большого графика. Рядом размести короткие показатели и
  сравнения, ниже — подробную разбивку и выполнение плана. Состав зависит от задачи.
- Для этой сетки ширина колонки от 250 px, высота ряда 280 px, зазор 10 px.
  По ширине контейнера помещается от двух до шести колонок. Максимальная ширина 1850 px.
  Если места меньше 510 px, покажи одну колонку и компактные варианты карточек.
- S занимает 1 × 1, M — 2 × 1, L — 2 × 2. Два связанных показателя XS помещаются
  в одну ячейку S друг над другом. Предлагай только размеры, доступные карточке.
- Период в `FiltersActions` меняет данные всех виджетов. При смене периода сохраняй
  их состав и расположение. Для графика динамики показывай историю по выбранный месяц.
- Если нужна настройка, дай пользователю выбрать виджеты и восстановить исходную сетку.
  Для перестановки с клавиатуры добавь команды в меню виджета. При скрытии последнего
  виджета покажи `EmptyState` с действием для возврата.

## Окружение, цвета и размеры

- `src/AppProviders.tsx` подключает светлую тему и PopupProvider для обычного приложения и HTML. Повторная обёртка PopupProvider в прототипах не нужна; ToastProvider добавляется отдельно при использовании toast.
- Импорт токена проверяет его имя, но не назначение. Для светлого фона выбирай подходящий backgroundPrimary/surfaceSolidCard/surfaceSolidSecondary; surfaceSolidDefault не означает белый фон.
- Если рамка выглядит почти чёрной, выбери элемент, который её рисует. В DevTools сравни значение переменной на нём (`getComputedStyle($0).getPropertyValue('--outline-solid-primary')` для этого токена), итоговый `borderTopColor` и `color`. В панели Styles проверь, какое объявление победило и задан ли fallback у `var(...)`. Одинаковый вид двух рамок сам по себе не доказывает, что переменные отсутствуют. Светлый контур подбирай по исходнику и активной теме.
- Если в дереве подсвечена вся ветка, отдельно осмотри фон выбранного узла, его родителя и соседнего листа. Проверь публичные props и стили на элементе, где задана компонентная переменная. Значение, заданное на самом компоненте, имеет приоритет над унаследованным от обёртки.
- В canvas передавай вычисленный цвет через `getTokenValue` из `@daisforge/ui/utils`, а не строку `var(...)`. Вычисляй после применения темы в браузере; при смене темы обновляй значение.
- Для явной пиксельной высоты TextArea передавай строку с единицей, например height="72px". Не предполагай, что числовой размер любого компонента означает пиксели; сверяй его контракт и результат.

## Дополнительный предпросмотр «Телефон»

Рабочие экраны рассчитаны на ширину от 960 px. Этот режим нужен только по отдельному запросу.

Редактор открывает отдельный экземпляр текущего прототипа при ширине 390 px. Для фильтра или вкладки, чей выбор должен сохраниться в этом просмотре, используйте `useDemoState` из `src/review/phoneState.ts` с уникальным для экрана ключом. В `src/prototypes/dashboard/index.tsx` так передаются месяц, порядок виджетов и их настройки. Размеры и брейкпоинты вычисляйте по новому окну. Состояние остаётся в памяти вкладки.

## Переключатель «Все» и «Мои»

В [«Инициативах»](../src/recipes/Registry.tsx) фильтр по автору собран по примеру [FiltersActions в Storybook](https://daisforge.github.io/dais-ui/?path=/story/layout-organisms-filtersactions--simple-filters-actions-story).
Передавай в `SegmentProvider` выбранный ID в массиве `selected` и обрабатывай `onChangeSelected`.
Включи `singleSelectedRequired`, чтобы повторное нажатие оставляло один вариант выбранным.
Для `SegmentGroup` используй `hasBackground` и `size="xs"`. Подложка относится ко всей группе. Если её нет на макете, опусти `hasBackground`.
Каждому `SegmentItem` и `FiltersActions.SegmentItem` явно задай `view="secondary"`, чтобы при
переключении выбранный элемент оставался белым в светлой теме. Без `view` обёртка
`FiltersActions.SegmentItem` подставляет `primary`. Выбирай другой вид только по явному запросу
или макету. Передавай ID в `value`, текст в `label`, счётчик строкой в `contentRight` (включая «0»).
Учитывай ширину самого блока фильтров через `FiltersActions.onResize`. При открытии
`SplitView` эта ширина меняется даже без изменения окна. Если действия не помещаются,
перенеси их на следующую строку. Для переноса полей используй `mainBlockProps`.

## Tabs

Управляй выбранной вкладкой и клавиатурным индексом явно. `value` у `TabItem` отображается рядом с текстом.
Для белой активной вкладки на серой подложке, как в [загрузке файлов](references/file-upload.md),
задай `view="filled"` группе `Tabs` и `view="secondary"` каждому `TabItem`. В 1.32.0
`TabItem view="default"` даёт чёрную заливку, а `filled` для самого элемента недопустим.

```tsx
const [index, setIndex] = useState(0);
<Tabs index={index} size="s" view="filled" hasDivider={false}>
  {['Общее', 'Детали'].map((label, itemIndex) => (
    <TabItem key={label} size="s" view="secondary" itemIndex={itemIndex}
      onIndexChange={setIndex} selected={index === itemIndex}
      aria-selected={index === itemIndex} onClick={() => setIndex(itemIndex)}>
      {label}
    </TabItem>
  ))}
</Tabs>
```

Контент активной панели переключайте тем же состоянием; свяжите вкладки с панелями через доступные ARIA-атрибуты. Проверьте клики, фокус и клавиатуру в готовом экране.

## NumberFormat

У `NumberFormat` второй аргумент `onChange` содержит `formattedValue` для поля и `floatValue`
для расчётов. Перед сохранением проверь `Number.isFinite(floatValue)`. Ноль допустим,
если сценарий не задаёт других ограничений. Различай пустое поле и незавершённый ввод
вроде одиночной запятой. После очистки сбрасывай и текст, и число. Пример — общие поля карточки и окна создания в
[InitiativeFields.tsx](../src/recipes/registry/InitiativeFields.tsx). Для редактора `inputNumber` в таблице задай `fixedDecimalScale: false`, если одиночная запятая не должна превращаться в ноль.

Для запятой задай `decimalSeparator=","` и `decimalScale={2}`. Проверь ввод `12,5`, очистку и повторное открытие формы.

## DatePicker

Для строкового состояния и формата даты:

```tsx
const [date, setDate] = useState<string | undefined>();
<DatePicker label="Дата" value={date} format="DD.MM.YYYY"
  onChangeValue={(_event, value) => setDate(value)} />
```

Для новых сценариев используйте onChangeValue; onChange отмечен в базовых типах как устаревший. Проверьте ручной ввод и выбор даты календарём, если они нужны макету.

## Списки и календари в окне

`ModalDF`, `Widget` и ячейки `Layout` обрезают содержимое по краю, поэтому выпадающий список видно частично. Выводите его в `body`:

```tsx
const PORTAL = { current: document.body };

<Select label="Ответственный" items={items} value={owner} onChange={setOwner}
  portal={PORTAL} zIndex="10000" />
```

У `DatePickerRange` — `usePortal`, `zIndex="10000"` и явные `calendarContainerWidth` и `calendarContainerHeight`: иначе со `stretched` календарь растянется на весь экран. Задайте `preserveInvalidOnBlur`, если проверяете период сами. Без него окончание раньше начала молча заменится датой начала. Ошибки — `firstValueError`, `secondValueError` и `leftHelper`.

## Toast

Используй `ToastProvider` и `useToast` для короткого технического статуса. После успешной записи в буфер вызови `showToast({ text: 'Скопировано', timeout: 3000, fade: false })`. При ошибке не сообщай об успехе. Без `fade: false` затемнение перехватывает клики.

Для сохранения объекта обнови данные и вызови `addNotification` внутри `NotificationsProvider` как в [карточке инициативы](../src/prototypes/initiative/index.tsx).

## Иконки, кнопки и оформление

Ищите экспорт по смыслу в установленном наборе, не угадывайте суффиксы Mini/Fill/Outline. Например, IconSearch доступен через `@daisforge/ui/icons`; отсутствие IconSearchMini не означает отсутствия поиска. В примере Button используется view="accent"; его доступность, допустимые размеры и остальные значения сверяйте с типами установленного компонента. Не переносите варианты другого компонента.

Для кнопки с одной иконкой проверьте `IconButton` и подсказку. Сверяйте результат в браузере.
