import test from 'node:test';
import assert from 'node:assert/strict';
import {
  areas, emptyDraft, emptyFilters, filterInitiatives, hasCreationChanges, initialRows, readDraft, selectedInView, totalBudget,
} from '../src/recipes/registry/initiatives.ts';

const allIds = new Set(initialRows.map(row => row.id));
const search = (query, status = '') => filterInitiatives(initialRows, query, false, status, emptyFilters);

test('выход из создания требует подтверждения только при изменениях в полях', () => {
  assert.equal(hasCreationChanges(emptyDraft), false);
  assert.equal(hasCreationChanges({ ...emptyDraft, budget: { formattedValue: '' } }), false);
  assert.equal(hasCreationChanges({ ...emptyDraft, name: 'Проект' }), true);
  assert.equal(hasCreationChanges({ ...emptyDraft, area: areas[1] }), true);
  for (const formattedValue of ['0', ',', '12 345,67']) {
    assert.equal(hasCreationChanges({ ...emptyDraft, budget: { formattedValue } }), true);
  }
});

test('массовое действие охватывает только найденные строки даже при прежнем выборе всех ID', () => {
  for (const [query, status, expected] of [
    ['IN-19000', '', []],
    ['IN-1044', '', ['IN-1044']],
    ['Аналитика', '', ['IN-1044', 'IN-1039', 'IN-1034']],
    ['аналитика', 'Черновик', ['IN-1044']],
    ['960 000 ₽', 'Согласована', []],
    ['960 000 ₽', 'Черновик', ['IN-1044']],
  ]) {
    assert.deepEqual([...selectedInView(search(query, status), allIds)], expected);
  }
  assert.deepEqual([...selectedInView(search('Аналитика'), new Set(['IN-1039', 'IN-1043']))], ['IN-1039']);
});

test('выбор по автору и фильтру колонки совпадает с итогом выдачи', () => {
  const rows = filterInitiatives(initialRows, '', true, '', { ...emptyFilters, area: ['Аналитика'] });
  assert.deepEqual([...selectedInView(rows, allIds)], ['IN-1039']);
  assert.equal(totalBudget(rows), 1275000);
  assert.ok(Number.isNaN(totalBudget([...rows, { ...rows[0], budget: NaN }])));
});

test('форма отличает ноль и копейки от пустого и незавершённого ввода', () => {
  const draft = { name: '  Отчёт  ', area: 'Аналитика' };
  for (const budget of [undefined, { formattedValue: ',' }, { floatValue: NaN }, { floatValue: Infinity }]) {
    assert.equal(readDraft({ ...draft, budget }), undefined);
  }
  for (const [formattedValue, floatValue] of [['0', 0], ['12 345,67', 12345.67]]) {
    const budget = { formattedValue, floatValue };
    assert.deepEqual(readDraft({ ...draft, budget }), { ...draft, name: 'Отчёт', budget: floatValue });
    assert.equal(readDraft({ ...draft, budget, name: '  ' }), undefined);
  }
});
