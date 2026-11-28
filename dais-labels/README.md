# Метки DAIS для «Скопировать для Pixso»

Каждый компонент DAIS в прототипе оставляет в разметке метку: какой это компонент и с какими настройками. Закладка «Скопировать для Pixso» обходит открытую страницу и по этим меткам собирает JSON для плагина Pixso «Экран из JSON». Агент для этого не нужен

```html
<button data-dais="Button" data-dais-props='{"contentLeft":"IconDownload","view":"secondary"}'>
```

В `data-dais-props` только то, что влияет на вид: включённые флажки, значения не по умолчанию, иконки по имени, короткие тексты. У таблицы TableCanvas в метке колонки, первые строки и включённые возможности

## Как это устроено

- `vite-plugin.mjs` плагин Vite. Импорт `@daisforge/ui` и `@daisforge/ui/components|formComponents|layouts/<Имя>` из кода прототипа он подменяет модулем, где те же компоненты в тонкой обёртке. Пакет в `node_modules` не меняется
- `spec.mjs` при старте строит таблицу пропсов и умолчаний из каталога внутри пакета (`mcp-data/component-index.json`) и конфигов `@salutejs/sdds-finai`. После обновления DAIS ничего пересобирать не нужно
- `runtime.mjs` сама обёртка
- `root-check.json` у кого из компонентов метка не доходит до разметки: им ставится `<dais-label style="display: contents">`, раскладку он не меняет
- `copy-for-pixso.js` закладка, `make-bookmarklet.mjs` собирает из неё страницу `Закладка Скопировать для Pixso.html`
- Слоты шаблонных компонентов (у FiltersActions `mainBlock`, `activeButtonsBlock`, `listOfFilters`): в метке слот виден только как заполненный, а что в нём, закладка берёт из дерева React страницы и снимает обычным порядком в `slots` блока. Разметка прототипа от этого не меняется
- Части шаблонов (`FiltersActions.SwitcherFilter`, `FiltersActions.ListOfFilters` …), которых нет в `root-check.json`, берут способ метки у своего двойника (`FiltersActionsListOfFilters`, `TextFieldSearch`), а без двойника метятся обёрткой. У `ListOfFilters` в метке группы с названием и пунктами

## Подключить

В `vite.config.ts` уже подключено:

```ts
import daisLabels from './dais-labels/vite-plugin.mjs';
// …
plugins: [daisLabels(), …],
esbuild: { keepNames: true },
```

`keepNames` нужен автономному HTML: без него имена иконок в сборке сжимаются, и метка знает только «иконка есть». При старте `npm run dev` в терминале строка `метки DAIS: @daisforge/ui …, компонентов с меткой …`

## Снять экран

1. Открыть `Закладка Скопировать для Pixso.html` в браузере и перетащить синюю кнопку на панель закладок
2. Открыть прототип (`npm run dev`) или его автономный HTML (`npm run export:html -- <slug>`)
3. Нажать закладку. JSON в буфере обмена, его вставляют в плагин «Экран из JSON»

Для проверки без закладки: подключить `copy-for-pixso.js` на странице и вызвать `window.daisCaptureForPixso()`, он вернёт JSON, ничего не копируя

Пересобрать страницу закладки после правки `copy-for-pixso.js`:

```bash
node dais-labels/make-bookmarklet.mjs
```

## Проверено

- Прототипы `collection` и `requests-registry` (тестовый «Реестр заявок», данные выдуманные) в dev и в автономном HTML: метки на месте, у таблицы колонки и строки, Badge в ячейке узнаётся, имя иконки `IconDownload` сохраняется
- `npm run build`, `npm test`
- Закладка снимает только размеченное. Оболочка галереи шаблона (шапка, крошки) в dev попадает в снимок заглушками, в автономном HTML её нет
