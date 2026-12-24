# Загрузка файлов

Подходит для формы, которая зависит от выбранного слева процесса.

[PNG](images/file-upload.png) · [JSON](json/file-upload.json)

## Структура

```text
PageTitle showBackButton, onBackClick
Ряд до низа окна, без gap
  LeftPanel widthState 360, showToggleButton={false}, showResizeable={false}
    expandedContent: Widget
      Widget.Header titleSize="H5"
      Widget.Content, gap 24
        TextFieldSearch
        Tree size="s", 7 пунктов без вложенности
  Колонка, gap 8
    Tabs size="s" view="filled" → TabItem × 2, view="secondary"
    SectionCard на всю высоту, padding 16
      EmptyState size="m" variant="no-content", по центру
```

- Зазор 24 px справа от себя даёт сама `LeftPanel`, у ряда `gap` не нужен.
- Список собран из `Tree`, как в Pixso: он выделяет выбранный процесс и обрезает длинное название многоточием. У `ListItem` такого состояния нет.
- `EmptyState` на макете размера `m`. Для новой формы, где размер не задан, действует общее правило `size="l"` из [DESIGN.md](../DESIGN.md#7-состояния).

## Состояние на снимке

Процесс не выбран, открыта вкладка «Загрузка файлов». Заголовок панели в одну строку, длинные названия процессов обрезаны.

## Связи

- До выбора процесса справа `EmptyState` с подсказкой. После выбора на его месте загрузка этого процесса через `Dropzone` или `Attach`.
- Выбор и историю храни по ID процесса, названия могут совпадать. После загрузки проверь, что файл виден в истории только этого процесса.
- Поиск сужает список, очистка возвращает все варианты.

Активная вкладка белая, см. [пример Tabs](../COMPONENTS.md#tabs). Отступы внутри вкладок на PNG больше, чем у `TabItem`, сверь их с макетом.
