# Примеры компоновки

- Дерево слева, объекты и версии справа — [объекты](objects.md).
- Таблица и редактирование выбранной версии в боковой панели — [дистрибутив](distribution.md).
- Выбор процесса и пустое состояние формы — [загрузка файлов](file-upload.md).
- Рабочий стол с показателями, задачами и датами — [виджеты](dashboard.md).

## Как собрать экран по примеру

1. До кода открой MD и PNG одного ближайшего примера.
2. Сопоставь области примера с задачей. Компоненты и вложенность возьми из раздела «Структура», поведение — из раздела «Связи».
3. Состав определяют запрос и макет пользователя. Чего в них нет, то из примера не переноси. Каркас страницы и заголовок бери из [DESIGN.md](../DESIGN.md#2-каркас-экрана).
4. В JSON загляни за одной деталью: размером, иконкой, шириной колонки, отступом. Целиком читать его не нужно.

Например, задача «слева дерево проектов, справа таблица объектов с версиями, без пагинации». Ближайший пример — «Объекты». Слева возьми `LeftPanel` → `Widget` → `Tree`, справа `SectionCard` → `BlockTitle` и `TableCanvas`. Выбор проекта обновляет таблицу, раскрытие строки показывает версии именно этого объекта. Пагинацию пропусти.

## Что где лежит

- MD — состав в компонентах `@daisforge/ui` 1.32.0, размеры и связи. Схемы проверены сборкой, кроме графика на рабочем столе.
- PNG — вид.
- JSON — выгрузка из макета Pixso. Тексты и числа вымышленные и местами отличаются от PNG. Повторяющиеся строки таблиц сокращены, сколько их на макете, указано в `rowCount`.

Размеры в MD и JSON указаны для окна 1920 px.

## Как перевести JSON в код

JSON описывает слои макета, поэтому не копируй его поля в JSX. Отличия:

| В JSON | В коде |
| --- | --- |
| `stack` с `gap` и `padding` | Свой контейнер на токенах, значения в px. Если такого шага в `s` нет, возьми ближайший |
| `width: "fill"` | Растянуть в своём контейнере, например `style={{ flex: 1 }}` у `TextFieldSearch` |
| Имя иконки `InfoCircleOutline` | `IconInfoCircleOutline` из `@daisforge/ui/icons` |
| `surface: "SectionCard"` | `SectionCard` из `src/recipes/blocks.tsx`. Другие значения `surface` — токен фона или рамка |
| `Tabs` с `itemView="secondary"` | `view="filled"` у `Tabs`, `view="secondary"` у каждого `TabItem` |
| `transparent: true` у `Badge` и `Chip` | `appearance="transparent"`. В ячейке таблицы — флаг `transparent` у `Canvas.Badge` |
| `back: true` | `showBackButton` и `onBackClick` у `PageTitle`, `onBackButtonClick` у `BlockTitle` |
| `texts` и `badge` у `Widget` | `title`, `subTitle` и `titleRightSlot` у `Widget.Header` |
| `slots.content` и `slots.footer` у `Widget` | `Widget.Content` и `Widget.Footer`. Кнопки — в `rightBlock` футера |
| `IconButton` с иконкой `Close` в `rightBlock` | `onClose` у `Widget.Header`, крестик появится сам |
| `GridDND` из вложенных рядов и колонок | Плоский список `items` с размерами `s`, `m`, `l` |
| `AnalyticalWidget.DotsIconButton` в `rightSlot` | Кнопка с `absolute` в ячейке сетки, см. [виджеты](dashboard.md) |
| `level` у строки таблицы | [Дочерние строки](../COMPONENTS.md#дочерние-строки-и-начальное-состояние) через `tableConfig.subRows` |
| `IconButton size="xs"` в ячейке | `Canvas.IconButton buttonSize="s"`: в таблице `xs` это 24 px, `s` — 32 px |
| `pageCount` у `Pagination` | `count`. Если задан `perPage`, это число строк: 15 страниц по 50 — `count: 750`, `perPage: 50`. С `hasPerPage={false}` и без `perPage` это число страниц |
| `rowSize: "big"` | `rowSize: { default: 'big', showInControl: false }` |
