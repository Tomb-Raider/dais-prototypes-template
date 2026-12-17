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

### Дочерние строки и начальное состояние

Для дерева запроси `get_feature(TableCanvas, SubRows)`. В `rows` передай все уровни, включая детей, которые при старте скрыты. Вынеси стабильные функции за пределы компонента.

```tsx
type Row = { id: string; name: string; amount: number; children?: Row[] };
const rowKeyGetter = (row: Row) => row.id;
const getSubRows = (row: Row) => row.children;
const columnConfig = [
  { key: 'name', name: 'Задача', subRow: { parentKeyAsDefault: true } },
  { key: 'amount', name: 'Сумма', subRow: { parentKeyAsDefault: true } },
];

function Tasks({ rows }: { rows: Row[] }) {
  const expandedIdsState = useState(() => new Set<string | number>());
  return <TableCanvas rows={rows} columnConfig={columnConfig}
    tableConfig={{ subRows: { getSubRows, rowKeyGetter, expandedIdsState } }} />;
}
```

У всех строк должны быть уникальные ID. Пустое множество задаёт свёрнутый старт. Настрой `subRow` для **каждой** колонки с данными детей. Без сопоставления шеврон и строки могут появиться с пустыми ячейками. Если имена полей различаются по уровням, используй `keyOfColumnInSubRow` с ключом или функцией от уровня. Свой вывод, в том числе статусы, задай в `renderSubRowCell`. `RowsGrouping` группирует строки по значениям, `Collapsing` сворачивает всю таблицу.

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

### Ввод суммы в форме

У `NumberFormat` второй аргумент `onChange` содержит `formattedValue` для поля и `floatValue`
для расчётов. Перед сохранением проверь `Number.isFinite(floatValue)`. Ноль допустим,
если сценарий не задаёт других ограничений. Различай пустое поле и незавершённый ввод
вроде одиночной запятой. После очистки сбрасывай и текст, и число. Пример — общие поля карточки и окна создания в
[InitiativeFields.tsx](../src/recipes/registry/InitiativeFields.tsx). Для редактора `inputNumber` в таблице задай `fixedDecimalScale: false`, если одиночная запятая не должна превращаться в ноль.

## Карточка объекта и нижняя панель

[Карточка инициативы](../src/prototypes/initiative/index.tsx) использует [три блока](../src/recipes/blocks.tsx).
Для белой подложки под `Widget` в `SectionCard` настроен `Card` из DAIS UI. У него сплошной фон,
вертикальное расположение, ширина 100% и нулевой внутренний отступ. За отступы отвечает `Widget`.

Внутри `ActionBotPanelPage` первым идёт `Layout`, последней — `ActionBotPanel`.
Окно подтверждения размести рядом с этой обёрткой. На странице с панелью задай у
`NotificationsProvider` свойство `placement="bottom-right"` и
`defaultNotificationArgs={{ style: { marginBottom: actionPanelHeight } }}`, чтобы сообщение
не заслоняло кнопки. Высоту бери из того же файла, что и панель.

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

В [«Инициативах»](../src/recipes/Registry.tsx) фильтр по автору собран по примеру [FiltersActions в Storybook](https://daisforge.github.io/dais-ui/?path=/story/композиции-filtersactions--simple-filters-actions-story).
Передавай в `SegmentProvider` выбранный ID в массиве `selected` и обрабатывай `onChangeSelected`.
Включи `singleSelectedRequired`, чтобы повторное нажатие оставляло один вариант выбранным.
В этом примере у `SegmentGroup` есть `hasBackground` и `size="xs"`. Если на макете нет общей подложки, опусти `hasBackground`. Для белого выбора передай `view="secondary"` обоим пунктам. В `FiltersActions.SegmentItem`
передавай ID в `value`, текст в `label`, счётчик строкой в `contentRight` (включая «0»).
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

Разделитель задавайте явно по формату экрана. Пример для десятичной запятой:

```tsx
const [amount, setAmount] = useState('');
<NumberFormat label="План" value={amount}
  decimalSeparator="," decimalScale={2}
  onChange={event => setAmount(event?.target.value ?? '')} />
```

Строка ввода с запятой не является числом JavaScript. Перед расчётами отдельно нормализуйте разрешённые разделители. Проверьте сценарий `12,5`, очистку и нужное количество знаков. Не переносите правила числового поля в другие поля автоматически.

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

Состояние показа и таймаут задаёт ToastProvider/useToast. timeout относится к showToast, а не к произвольному свойству самого Toast:

```tsx
function SaveAction() {
  const { showToast } = useToast();
  return <Button view="accent" size="s"
    onClick={() => showToast({ text: 'Сохранено', timeout: 3000, fade: false })}>
    Сохранить
  </Button>;
}
<ToastProvider><SaveAction /></ToastProvider>
```

По умолчанию `fade` затемняет страницу и перехватывает клики, поэтому задавайте `fade: false`. Используйте это сообщение после фактического изменения состояния, а не вместо реализации сохранения.

## Иконки, кнопки и оформление

Ищите экспорт по смыслу в установленном наборе, не угадывайте суффиксы Mini/Fill/Outline. Например, IconSearch доступен через `@daisforge/ui/icons`; отсутствие IconSearchMini не означает отсутствия поиска. В примере Button используется view="accent"; его доступность, допустимые размеры и остальные значения сверяйте с типами установленного компонента. Не переносите варианты другого компонента.

Правила styled-components, токенов, типографики и пример IconButton находятся в dais-prototype. Проверяйте применение примеров через TypeScript в текущем проекте; браузерную работоспособность конкретного экрана проверяйте отдельно.
