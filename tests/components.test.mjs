import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { checkComponents } from '../scripts/check-components.mjs';
import { root } from '../scripts/lib.mjs';

function fixture(t, source, extras = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dais-components-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [file, text] of Object.entries({ 'src/prototypes/screen/index.tsx': source, ...extras })) {
    const target = path.join(dir, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
  }
  return dir;
}

test('показывает JSX-имена DAIS, не принимает строки данных и оформление на токенах за замены', t => {
  const dir = fixture(t, `
    import styled from 'styled-components';
    import { Button as Save, TabItem, TextFieldSearch, Widget } from '@daisforge/ui';
    import * as Grid from '@daisforge/ui/components/TableCanvas';
    import { textAccent } from '@daisforge/ui/tokens';
    const Details = styled.div\`color: \${textAccent}; background: url(#abc); /* color:#888; */\`;
    const data = { value: '#abc', component: 'input', title: '🚀' };
    const example = '<button role="tab">🚀</button>';
    export default () => <Details>
      <Widget.Header/><TextFieldSearch/><TabItem role="tab"/><Save as="button">Сохранить</Save>
      <Grid.TableCanvas/><input hidden type="file"/><input type={'hidden'}/>
    </Details>;
  `);
  const { components, warnings } = checkComponents(dir, 'screen');
  assert.deepEqual(components, ['Button', 'TabItem', 'TableCanvas', 'TextFieldSearch', 'Widget.Header']);
  assert.deepEqual(warnings, []);
});

test('подсказывает secondary для сегментов DAIS и пропускает динамические значения', t => {
  const dir = fixture(t, [
    "import { SegmentItem as Item, FiltersActions as Filters, TabItem } from '@daisforge/ui';",
    "import * as UI from '@daisforge/ui';",
    'const screen = <>',
    '  <Item/>',
    '  <Filters.SegmentItem/>',
    '  <UI.SegmentItem view="primary"/>',
    '  <UI.FiltersActions.SegmentItem view={"none"}/>',
    '  <Item view="secondary"/><Filters.SegmentItem view={"secondary"}/>',
    '  <Item view={primary}/><Filters.SegmentItem {...options}/>',
    '  <TabItem/><SegmentItem/>',
    '</>;',
  ].join('\n'));
  const { warnings } = checkComponents(dir, 'screen');
  assert.deepEqual(warnings.map(w => w.line), [4, 5, 6, 7]);
  assert.ok(warnings.every(w => w.code === 'segment' && w.message.includes('view="secondary"')));
});

test('выявляет самодельные панели, поля, вкладки, строки, эмодзи и цвета с номерами строк', t => {
  const dir = fixture(t, [
    "import s from 'styled-components';",
    "import { Button as Action } from '@daisforge/ui';",
    'const Search = s.input`background: #fafafa; color: #333`;',
    'const Tab = s.button<{active:boolean}>`background: ${p => p.active ? "#fff" : "transparent"};`;',
    'const Row = s.button`display:grid`;',
    'export default () => <Panel>',
    '  <Search/>',
    '  <Tab role="tab"/><Action role="tab"/>',
    '  {items.map(item => <Row key={item.id}/>)}',
    '  <div style={{ color: "rgb(0,0,0)" }}>🗂️</div>',
    '  <input type="file"/>',
    '</Panel>;',
    'const Panel = s.aside``;',
  ].join('\n'));
  const { warnings } = checkComponents(dir, 'screen');
  assert.deepEqual(warnings.map(w => [w.line, w.code]), [
    [3, 'color'], [4, 'color'], [6, 'panel'], [7, 'input'], [8, 'tabs'],
    [9, 'table'], [10, 'color'], [10, 'emoji'], [11, 'file'],
  ]);
  assert.ok(warnings.every(w => w.file === 'src/prototypes/screen/index.tsx' && w.message.length));
  assert.match(warnings.find(w => w.code === 'table').message, /TableCanvas/);
});

test('распознаёт DAIS за styled, включая псевдонимы, namespace и параметры типов', t => {
  const dir = fixture(t, [
    "import styled from 'styled-components';",
    "import { List as Items, Button, Widget } from '@daisforge/ui';",
    "import * as UI from '@daisforge/ui';",
    'const screen = <Rows><Head/><Filters/><Save/><Picker type="file"/></Rows>;',
    'const Rows = styled(Items)`display: grid;`;',
    'const Head = styled(Widget.Header)``;',
    'const Filters = styled(UI.Tabs)<{ active: boolean }>``;',
    'const Save = styled(Button)``;',
    'const Picker = styled("input")``;',
  ].join('\n'));
  const report = checkComponents(dir, 'screen');
  assert.deepEqual(report.components, ['Button', 'List', 'Tabs', 'Widget.Header']);
  assert.deepEqual(report.warnings.map(w => w.code), ['file']);
});

test('учитывает отступ у эмодзи и видимое поле с hidden={false}', t => {
  const dir = fixture(t, [
    'const screen = <div>',
    '    🗂️',
    '    <input type="file" hidden={false} />',
    '    <input type="file" hidden={true} />',
    '</div>',
  ].join('\n'));
  assert.deepEqual(checkComponents(dir, 'screen').warnings.map(w => [w.line, w.code]), [[2, 'emoji'], [3, 'file']]);
});

test('замечает статус из styled.span и риск перекрыть кнопки SplitView в другом файле', t => {
  const dir = fixture(t, [
    "import styled from 'styled-components';",
    "import { NotificationsProvider as Alerts, PageTitle, SplitView } from '@daisforge/ui';",
    "import { Details } from './Details';",
    'const Status = styled.span`font-size: 8px;`;',
    'const screen = <Alerts placement="bottom-right">',
    '  <PageTitle titleSlot={<Status>Черновик</Status>}/>',
    '  <SplitView sidebar={{ content: <Details/> }}/>',
    '</Alerts>;',
  ].join('\n'), {
    'src/prototypes/screen/Details.tsx': `
      import { Widget, Button } from '@daisforge/ui';
      export const Details = () => <Widget.Footer rightBlock={<Button/>}/>;
    `,
  });
  assert.deepEqual(checkComponents(dir, 'screen').warnings.map(w => [w.line, w.code]), [[5, 'notification'], [6, 'status']]);
});

test('замечает кнопки без правого слота и без интервала в Widget.Footer', t => {
  const dir = fixture(t, [
    "import { Widget as W, Button as Action, Flow } from '@daisforge/ui';",
    'const screen = <>',
    '  <W.Footer>{editing ? <><Action/><Action/></> : <Action/>}</W.Footer>',
    '  <W.Footer rightBlock={<><Action/><Action/></>}/>',
    '  <W.Footer rightBlock={<Flow><Action/><Action/></Flow>}/>',
    '  <W.Footer rightBlock={<Flow mainAxisGap={s.x4}><Action/><Action/></Flow>}/>',
    '  <W.Footer rightBlock={editing ? <Action/> : <Action/>}/>',
    '  <W.Footer leftBlock={<Action/>} rightBlock={<Action/>}/>',
    '  <W.Footer><CustomActions><Action/><Action/></CustomActions></W.Footer>',
    '</>;',
  ].join('\n'));
  const { warnings } = checkComponents(dir, 'screen');
  assert.deepEqual(warnings.map(w => [w.line, w.code]), [[3, 'footer'], [4, 'footer'], [5, 'footer']]);
});

test('учитывает отступ у нижней панели и пропускает обычный Badge и формы без панели', t => {
  const header = "import { Badge as Status, NotificationsProvider, PageTitle } from '@daisforge/ui';";
  for (const [attrs, child, expected] of [
    ['', '<ActionBotPanel/>', ['notification']],
    ['defaultNotificationArgs={options}', '<ActionBotPanel/>', []],
    ['{...options}', '<ActionBotPanel/>', []],
    ['', '<PageTitle titleSlot={<Status/>}/>', []],
    ['', '<NotificationsProvider defaultNotificationArgs={options}><ActionBotPanel/></NotificationsProvider>', []],
  ]) {
    const dir = fixture(t, header + `const screen = <NotificationsProvider ${attrs}>${child}</NotificationsProvider>;`);
    assert.deepEqual(checkComponents(dir, 'screen').warnings.map(w => w.code), expected);
  }
});

test('отличает содержимое LeftPanel от отдельной самодельной панели', t => {
  const dir = fixture(t, [
    "import { LeftPanel as Side, List } from '@daisforge/ui';",
    'const screen = <Side expandedContent={<aside><List/></aside>}/>;',
    'const extra = <aside><List/></aside>;',
  ].join('\n'));
  assert.deepEqual(checkComponents(dir, 'screen').warnings.map(w => [w.line, w.code]), [[3, 'panel']]);
});

test('предупреждает о видимой стрелке без возврата и пустом закрытии', t => {
  const dir = fixture(t, [
    "import { PageTitle as Title, Widget } from '@daisforge/ui';",
    'const screen = <>',
    '  <Title showBackButton/><Title showBackButton={false}/>',
    '  <Title showBackButton={true}/>',
    '  <Title showBackButton onBackClick={() => goBack()}/>',
    '  <Title showBackButton {...actions}/>',
    '  <Widget.Header onClose={() => undefined}/>',
    '  <Widget.Header onClose={() => {}}/>',
    '  <Widget.Header onClose={() => setOpened(undefined)}/>',
    '</>;',
  ].join('\n'));
  assert.deepEqual(checkComponents(dir, 'screen').warnings.map(w => [w.line, w.code]),
    [[3, 'back'], [4, 'back'], [7, 'handler'], [8, 'handler']]);
});

test('обходит импорты, реэкспорты и циклы только в каталоге экрана и recipes, не исполняет модули', t => {
  const dir = fixture(t, `
    import './styles.css';
    import { A } from '../../recipes/one';
    import { type Foo } from './unused';
    export { type Foo } from './unused';
    import '../other';
    import '../../review/tools';
    import './linked/outside';
    import './node_modules/fake';
    const load = () => import('./child.js');
  `, {
    'src/prototypes/screen/styles.css': '#abc:hover { background: url(#abc); }\n.item { color:#eeeeee; }',
    'src/prototypes/screen/child.tsx': 'throw Error("не исполнять"); const child = <select/>;',
    'src/prototypes/screen/unused.tsx': 'const unused = <table/>;',
    'src/prototypes/screen/node_modules/fake.tsx': 'const dep = <button/>;',
    'src/prototypes/other/index.tsx': 'const other = <table/>;',
    'src/recipes/one/index.ts': "export * from '../two';",
    'src/recipes/two.tsx': "import './one'; export const A = () => <textarea/>;",
    'src/review/tools.tsx': 'const tool = <input/>;',
    'outside.tsx': 'const external = <input/>;',
  });
  fs.symlinkSync(dir, path.join(dir, 'src/prototypes/screen/linked'), 'junction');
  const { files, warnings } = checkComponents(dir, 'screen');
  assert.deepEqual(files, [
    'src/prototypes/screen/child.tsx', 'src/prototypes/screen/index.tsx', 'src/prototypes/screen/styles.css',
    'src/recipes/one/index.ts', 'src/recipes/two.tsx',
  ]);
  assert.deepEqual(warnings.map(w => [w.line, w.code]), [[1, 'select'], [2, 'color'], [1, 'textarea']]);
  assert.throws(() => checkComponents(dir, '../other'), /ID/);
  assert.throws(() => checkComponents(dir, 'absent'), /Не найден/);
});

test('CLI выдаёт JSON без шума, подсказки не блокируют проверку, неизвестный ID отклоняется', t => {
  const dir = fixture(t, 'const element = <button/>;');
  fs.mkdirSync(path.join(dir, 'scripts'));
  for (const file of ['lib.mjs', 'prototypes.mjs', 'check-components.mjs']) {
    fs.copyFileSync(path.join(root, 'scripts', file), path.join(dir, 'scripts', file));
  }
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(dir, 'node_modules'), 'junction');
  const run = (...args) => spawnSync(process.execPath, ['scripts/check-components.mjs', ...args], { cwd: dir, encoding: 'utf8' });
  const json = run('screen', '--json');
  assert.equal(json.status, 0, json.stderr);
  assert.equal(json.stderr, '');
  assert.equal(JSON.parse(json.stdout).warnings[0].code, 'button');
  const text = run('screen');
  assert.equal(text.status, 0, text.stderr);
  assert.match(text.stderr, /index.tsx:1.*Button/);
  assert.equal(run('absent').status, 1);
});
