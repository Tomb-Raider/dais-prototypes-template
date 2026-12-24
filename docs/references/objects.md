# Объекты продукта

Подходит для просмотра иерархии: слева дерево, справа содержимое выбранного узла.

[PNG](images/objects.png) · [JSON](json/objects.json)

## Структура

```text
Breadcrumbs size="m"
FiltersActions
  mainBlock: Tabs size="s" view="filled"
    TabItem × 5, view="secondary", contentLeft — иконка
Ряд до низа окна, без gap
  LeftPanel widthState 360, collapseState, showToggleButton={false}, showResizeable={false}
    expandedContent: Widget
      Widget.Content, gap 24
        Ряд, gap 8: TextFieldSearch, flex 1, и IconButton view="clear" «Свернуть панель»
        Tree size="l" fullWidthItemSelection
      Widget.Footer: Pagination size="xs" type="compact" hasQuickJump={false} hasPerPage={false}
    collapsedContent: IconButton «Развернуть панель»
  SectionCard на всю высоту, padding 16, gap 16
    BlockTitle titleSize="H3"
      topSlot, ряд gap 4: Badge size="m" × 2, Chip size="xs" view="accent"
    TableCanvas containerStyle.height 100%
```

- Зазор 24 px справа от себя даёт сама `LeftPanel`, у ряда `gap` не нужен.
- Без `widthState` панель шириной 540 px. Она считает себя свёрнутой, пока уже 240 px, поэтому меняй оба состояния вместе: `setCollapsed(next)` и `setWidth(next ? undefined : 360)`.
- Бейджи и чип в `topSlot` с `appearance="transparent"`. У чипа `hasClear={false}` и иконка `InfoCircleFill` справа.

## Таблица

`rowHeight: 56`, `headerRowHeight: 32`. Панели инструментов над таблицей нет.

| Колонка | Ширина | Ячейка | `subRow` |
| --- | --- | --- | --- |
| Название объекта / Версии объекта | свободное место | Текст | `parentKeyAsDefault`, `isColumnWithArrow` |
| Связи | 80 | `Canvas.IconButton buttonSize="s" view="secondary"`, иконка `OpenOutline` | `renderSubRowCell` |
| Стенды | 290 | 5 × `Canvas.Badge size="l" pilled transparent`, `positive` или `negative` | `renderSubRowCell` |
| Версия | 120 | Текст, заполнена только у версий | `parentKeyAsDefault` |
| Тип | 200 | Текст | `parentKeyAsDefault` |

- `renderCell` на строки версий не действует, без настройки `subRow` их ячейки пустые.
- Включены `selecting`, `subRows`, `pagination` с выбором страницы и числа строк.
- Шестерёнку справа дают `rightSidebarConfig` и `columnsControl`. Чтобы над таблицей не появилась панель, а в шапке ручки, задай `pinning: false` и `reorderingHeader: false`.
- Поля ячейки таблица задаёт сама, в `Canvas.Container` добавь только `gap={4}` между бейджами. Ширина «Стендов» рассчитана на подписи из трёх букв, для длинных расширь колонку.

## Состояние на снимке

В дереве раскрыта «Прикладная область 1», в ней выбрана и раскрыта «Проектная область 2». В таблице у третьего объекта видны четыре версии с отступом, остальные строки одного вида. Открыта первая страница из 15.

## Связи

- Стрелка раскрывает ветку, выбор узла обновляет заголовок, сведения и строки справа. Повторный клик не должен снимать выбор.
- Раскрытие строки показывает версии именно этого объекта. Чекбоксы есть и у объектов, и у версий.
- Сворачивание и возврат панели сохраняют выбор.
- Пагинация дерева и таблицы независимы.

## Отличия от макета

- Кнопка «Связи» на PNG круглая. У `Canvas.IconButton` в 1.32.0 такой формы нет, оставь стандартную.
- У фона раскрытой ветки на PNG скруглены углы, в `Tree` они прямые.
