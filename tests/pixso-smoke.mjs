/** Значения, которые снимок для Pixso обязан взять с экрана, а не из начальных настроек. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { check as checkPreview } from '../scripts/check-preview.mjs';

const secret = 'Секрет-9471';
const tableIn = blocks => blocks.flatMap(block => (block.type === 'table' ? [block] : tableIn(block.children ?? [])));
const screen = `import { useState } from 'react';
import { Button, Combobox, Flow, Select, TextField } from '@daisforge/ui';
import { TableCanvas, type ColumnConfig } from '@daisforge/ui/components/TableCanvas';
export const meta = { title: 'Проверка значений', description: '', category: 'Прототип', status: 'Черновик' };
type Row = { id: string; area: string };
const items = [{ value: '1', label: 'Первый' }, { value: '2', label: 'Второй' }, { value: '3', label: 'Третий' }];
const columns: ColumnConfig<Row>[] = [
  { key: 'id', name: 'Номер' },
  { key: 'area', name: 'Направление', renderCell: ({ row, ctxs }) => (ctxs.rowCtx as { areas: Record<string, string> }).areas[row.area] },
  { key: 'note', name: 'Пометка', renderCell: ({ row }) => {
    if ('breakCells' in window) throw new Error('нет данных');
    return 'Строка ' + row.id;
  } },
];
export default function PilotSmoke() {
  const [chosen, setChosen] = useState(['2']);
  const [revealed, setRevealed] = useState(false);
  const selection = useState<ReadonlySet<string>>(() => new Set());
  return <Flow orientation="vertical" mainAxisGap="16px">
    <TextField size="s" label="Пароль" type={revealed ? 'text' : 'password'} defaultValue="${secret}" />
    <Button id="reveal" size="s" onClick={() => setRevealed(!revealed)}>Показать или скрыть пароль</Button>
    <TextField size="s" label="Логин" defaultValue="Алексей" />
    <Select size="s" label="Направления" multiselect items={items} value={chosen} onChange={(value: string[]) => setChosen(value)} />
    <Combobox size="s" label="Авторы" multiple isTargetAmount items={items} defaultValue={['1', '3']} />
    <Button id="choose-first" size="s" onClick={() => setChosen(['1'])}>Выбрать первый</Button>
    <TableCanvas rows={[{ id: '1', area: 'a' }, { id: '2', area: 'f' }]} columnConfig={columns}
      rowContextValue={{ areas: { a: 'Аналитика', f: 'Финансы' } }}
      tableConfig={{ containerStyle: { height: 240 },
        selecting: { state: selection, rowKeyGetter: row => row.id, showDefault: false, showInControl: true } }} />
  </Flow>;
}
`;

/** Экран с полями и справочником в таблице. Файл прототипа возвращает на место вызывающий тест. */
export async function checkPixsoValues(slug, screenFile) {
  fs.writeFileSync(screenFile, screen);
  const [before, after, broken] = await checkPreview(slug, false, async () => {
    const pause = () => new Promise(resolve => setTimeout(resolve, 300));
    const root = document.querySelector('[data-prototype]');
    root.querySelector('#reveal').click();
    await pause();
    if (root.querySelector('input').type !== 'text') throw new Error('Пароль не раскрылся');
    const { capturePrototype } = await import('/src/pixso/capture.ts');
    const capture = () => capturePrototype(location.hash.slice(2));
    const shots = [await capture()];
    root.querySelector('#reveal').click();
    root.querySelector('#choose-first').click();
    root.querySelector('button[aria-label="Настройки"]').click();
    await pause();
    const label = [...root.querySelectorAll('label')].find(node => node.innerText.trim() === 'Выбор строк');
    label.querySelector('input').click();
    await pause();
    shots.push(await capture());
    window.breakCells = true;
    shots.push(await capture());
    return shots;
  });
  const field = (shot, label) => shot.json.body.find(block => block.texts?.label === label);
  const table = shot => tableIn(shot.json.body)[0];

  for (const shot of [before, after]) {
    assert.equal(field(shot, 'Пароль').props.value, '••••••••');
    assert.ok(!shot.text.includes(secret), 'Введённого пароля нет во всём JSON');
    assert.equal(field(shot, 'Логин').props.value, 'Алексей');
  }

  assert.deepEqual(field(before, 'Направления').items, ['Первый', 'Второй', 'Третий']);
  assert.deepEqual(field(before, 'Направления').selected, ['Второй']);
  assert.deepEqual(field(after, 'Направления').selected, ['Первый']);
  assert.deepEqual(field(before, 'Авторы').selected, ['Первый', 'Третий']);
  assert.equal(field(before, 'Авторы').props.value, 'Выбрано 2');

  assert.deepEqual(table(before).rows.map(row => row.area), ['Аналитика', 'Финансы']);
  assert.equal(table(before).tableConfig.selecting, undefined);
  assert.equal(table(after).tableConfig.selecting.showDefault, true);
  assert.deepEqual(before.report.errors, []);
  assert.deepEqual(broken.report.errors, ['Таблица, столбец «Пометка», ячейка: нет данных']);
  assert.deepEqual(table(broken).rows.map(row => row.area), ['Аналитика', 'Финансы']);
}

/** «Инициативы»: итоги, выбор строк и высота строк после переключения в самой таблице. */
export async function checkPixsoTableState() {
  const bodies = await checkPreview('collection', false, async () => {
    const { capturePrototype } = await import('/src/pixso/capture.ts');
    const waitFor = async find => {
      for (let i = 0; i < 50; i++) {
        const found = find();
        if (found) return found;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      throw new Error('Нет элемента: ' + find);
    };
    const toggle = async label => {
      (await waitFor(() => [...document.querySelectorAll('[data-prototype] label')].find(node => node.innerText.trim() === label)))
        .querySelector('input').click();
      await new Promise(resolve => setTimeout(resolve, 300));
    };
    const capture = async () => (await capturePrototype('collection')).json.body;
    (await waitFor(() => document.querySelector('[data-prototype] button[aria-label="Настройки"]'))).click();
    await toggle('Итоговые строки');
    await toggle('Выбор строк');
    [...document.querySelectorAll('[data-prototype] button')].find(node => node.innerText.startsWith('Мои')).click();
    await new Promise(resolve => setTimeout(resolve, 300));
    const shots = [await capture()];
    await toggle('Итоговые строки');
    await toggle('Выбор строк');
    return [...shots, await capture()];
  });
  const [hidden, shown] = bodies.map(body => tableIn(body)[0]);
  assert.equal(hidden.rows.length, 4);
  assert.doesNotMatch(JSON.stringify(hidden), /Итого|summaryRows|"selecting"/);
  assert.equal(shown.rows.length, 5);
  assert.equal(shown.rows.at(-1).name, 'Итого (4)');
  assert.equal(shown.tableConfig.selecting.showDefault, true);
}
