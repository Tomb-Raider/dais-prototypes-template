# Дистрибутив

Подходит для таблицы с редактором записи в боковой панели.

[PNG](images/distribution.png) · [JSON](json/distribution.json)

## Структура

```text
SplitView insidePageLayout, sidebar.isOpened — выбрана версия
  mainContent, gap 24
    Breadcrumbs size="m"
    SectionCard до низа окна, padding 16, gap 16
      BlockTitle titleSize="H3", description, onBackButtonClick
        topSlot, ряд gap 4: Badge size="m" view="positive", Chip size="xs" × 2
        rightSlot, ряд gap 8: Button view="secondary", Button view="accent"
      TableCanvas containerStyle.height 100%
  sidebar.content: Widget containerType="splitView"
    Widget.Header title, subTitle, onClose
      titleRightSlot: Badge size="s" view="positive"
      rightBlock: IconButton size="xs" view="secondary" × 2, «Предыдущая» и «Следующая»
    Widget.Content, gap 12
      Ряд, gap 12: Select size="s" × 2, поровну
      TextArea size="s" labelPlacement="outer" height="100px" maxLength={1000}, rightHelper — счётчик
      TextField size="s"
    Widget.Footer
      rightBlock: Flow, gap 8: Button size="xs" view="secondary", Button size="xs" view="accent"
```

Заголовок стоит внутри белой карточки, поэтому это `BlockTitle`, а не `PageTitle`. Бейджи и чипы с `appearance="transparent"`, у чипов `hasClear={false}`. У кнопки «О дистрибутиве» слева иконка `InfoCircleOutline`.

## Таблица

`rowHeight: 52`, `headerRowHeight: 32`. Над таблицей поиск и полноэкранный режим.

| Колонка | Ширина | Ячейка |
| --- | --- | --- |
| Стенды | 140 | `Canvas.Badge size="l" view="positive" transparent` |
| Версия | 263 | Дата, время и версия одной строкой |
| Тип | 180 | Текст |
| Имя | 180 | Текст |
| Внешний идентификатор | 220 | Текст |
| Сервис | 180 | Текст |

- Включены `searching`, `fullScreenEnabled`, `pagination` с выбором страницы и числа строк. С `pagination` встроенный поиск не работает: задай `manualSearching: true` и передавай в `rows` уже найденные строки.
- Шестерёнку справа дают `rightSidebarConfig` и `columnsControl` с `pinning: false` и `reorderingHeader: false`.

Панель шире 600 px не нужна, это её размер по умолчанию. На узком окне уменьши `sidebar.minWidthPx`, как в [«Инициативах»](../../src/recipes/Registry.tsx).

## Состояние на снимке

15 строк одного вида. Выбрана ячейка «Версия» в четвёртой строке, справа открыта эта версия. Селекты заполнены, описание и ссылка пустые. Открыта первая страница из 15.

## Связи

- Клик по версии открывает её в `SplitView`. Стрелки переключают запись, подсветка в таблице идёт вслед за ними.
- «Отменить» отбрасывает черновик, «Сохранить» обновляет выбранную версию и строку в таблице. Проверь это повторным открытием.
- Кнопки панели относятся только к выбранной версии, поэтому они в `Widget.Footer`. Высота 32 px, промежуток 8 px, отступ снизу 16 px. Для действий над всей страницей см. [правила размещения кнопок](../DESIGN.md#3-кнопки).
- У действий панели и служебной шестерёнки отдельные области нажатия.

## Отличия от макета

- На PNG подсвечена ячейка версии. Для выбранной строки по [правилам таблицы](../DESIGN.md#4-фильтры-и-таблица) задай `highlightActiveType: 'row'`.
- Заполненные селекты на PNG серые, в библиотеке белые с рамкой. Оставь вид из библиотеки.
- Вторая колонка на PNG подписана «Тип», хотя в ней версия. В описании и JSON она названа «Версия».
- На PNG две синие кнопки, «Пересобрать дистрибутив» и «Сохранить». На новом экране оставь одну `accent`, для «Сохранить» возьми `view="dark"` по [правилу просмотра объекта](../DESIGN.md#4-фильтры-и-таблица).
