# Рабочий стол

Подходит для страницы показателей с вкладками рабочих столов.

[PNG](images/dashboard.png) · [JSON](json/dashboard.json)

## Структура

```text
FiltersActions
  mainBlock: IconButton «Добавить рабочий стол»
             Tabs size="s" view="filled" → TabItem × 6, view="secondary"
             Button view="secondary" «Фильтры», contentLeft — SettingsFilter
  activeButtonsBlock: Button view="accent" «Добавить сервис»
GridDND, 6 колонок, ряд 248 px, margin 16
  s  Численность            topSlot: фильтр
  s  Бюджет                 topSlot: фильтр
  s  У вас на согласовании
  s  Мои задачи
  l  Ключевые даты          Steps size="s" orientation="vertical"
  m  Бюджет по кварталам    rightSlot: Select
  m  Пилоты                 rightSlot: Select
```

Такой порядок `items` даёт раскладку с PNG: «Ключевые даты» справа на два ряда. На 1920 px `s` занимает 296 × 248, `m` 608 × 248, `l` 608 × 512.

Каждая ячейка собрана одинаково:

```text
Контейнер, position: relative
  AnalyticalWidget size — как тип ячейки
    headerSlot: AnalyticalWidget.Header title, subtitle, rightSlot — фильтр виджета
    topSlot, contentSlot
  AnalyticalWidget.DotsIconButton absolute — меню
```

В шапке уже оставлено место под меню, поэтому в `rightSlot` передавай только фильтр. Вокруг перетаскиваемой ячейки `GridDND` рисует голубую рамку. Её нет при `isDraggable={false}` или `dragActivationDelay={200}`, как в [дашборде обращений](../../src/prototypes/dashboard/index.tsx).

## Содержимое виджетов

| Виджет | Состав |
| --- | --- |
| Численность, Бюджет | `topSlot` — `AnalyticalWidget.Chips opened`, у чипа `hasClear: false`, `pilled: true` и стрелка в `contentRight`. По центру число `H2` и единица `TextS`, gap 2. Внизу `TextXS` и `TextS bold` цвета `textPositive`, gap 8 |
| У вас на согласовании | То же без фильтра и сравнения, внизу общее число |
| Мои задачи | 2 карточки с рамкой, gap 4, padding 8. Внутри `Badge size="xs"` × 2, срок справа, текст `BodyXXS bold`. Ниже точки перелистывания |
| Бюджет по кварталам | В `title` разметка: `BodyM bold` с названием и `BodyM` цвета `textTertiary` с единицей «млн руб.», gap 4. `Select size="xs"` 100 px. Четыре столбца с подписями значений, область 584 × 148 |
| Пилоты | `Select size="xs"` 125 px. Сетка 2 × 2, gap и padding 4, фон `surfaceSolidSecondary`. В белой ячейке `BodyS bold`, `Badge size="xs" pilled` с иконкой статуса и `BodyXXS` |
| Ключевые даты | 6 шагов, у каждого название и срок |

- Срок срочной задачи цвета `textNegative` с иконкой `FireFill`, остальные с `CalendarEventFill`.
- Иконки статусов пилотов: `TimerOutline`, `PlayCircleOutline`, `ClockCircleOutline`, `DoneCircleOutline`.
- `middleSlot` у `AnalyticalWidget` виден только в размере `l`. Фильтр маленького виджета клади в `topSlot`.
- Показатель без своего фильтра можно собрать на `KpiCard`. Карточку для столбцов подбери через `get_chart_guide`.
- Задачи листай через `Carousel fullWidth swipeEnabled controlArrowsDisabled` с `paginationOptions={{ visibleDots: 9, centered: true }}`: на макете девять точек и нет стрелок.

## Состояние на снимке

Открыт «Рабочий стол 2», у его вкладки меню. Активен первый шаг таймлайна. В «Бюджете по кварталам» значение фильтра не выбрано, в «Пилотах» выбрано.

## Связи

- Вкладка меняет набор виджетов, «Фильтры» обновляют все связанные показатели.
- Фильтр и меню внутри виджета относятся только к нему.
- Перелистывание меняет задачи в карточке.

Используй вымышленные значения и адаптируй сетку к составу виджетов из запроса.
