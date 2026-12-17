import { useState } from 'react';
import styled from 'styled-components';
import { Button, Checkbox, Dropdown, Flow, IconButton, ModalDF } from '@daisforge/ui';
import { s } from '@daisforge/ui/constants';
import { IconMoreHorizontal } from '@daisforge/ui/icons';
import { textSecondary } from '@daisforge/ui/tokens';
import { sizes, titles, type ChartId, type Item, type Size } from './widgets';

const List = styled.div`
  display: grid;
  gap: ${s.x8};
`;

type SettingsProps = {
  hidden: ChartId[];
  onSave: (hidden: ChartId[]) => void;
  onClose: () => void;
};

export function WidgetSettings({ hidden, onSave, onClose }: SettingsProps) {
  const [draft, setDraft] = useState(hidden);
  return <ModalDF opened onClose={onClose} closeOnEsc
    contentContainerProps={{ css: { minWidth: 0, width: 'min(440px, calc(100vw - 32px))' } }}>
    <ModalDF.Main>
      <ModalDF.Header title="Виджеты дашборда" />
      <ModalDF.Content><List>
        {(Object.keys(titles) as ChartId[]).map(id => (
          <Checkbox key={id} size="s" label={titles[id]} checked={!draft.includes(id)}
            onChange={event => setDraft(event.target.checked ? draft.filter(item => item !== id) : [...draft, id])} />
        ))}
      </List></ModalDF.Content>
      <ModalDF.Footer rightBlock={<Flow mainAxisGap={s.x4}>
        <Button size="s" view="secondary" onClick={onClose}>Отменить</Button>
        <Button size="s" view="accent" onClick={() => onSave(draft)}>Сохранить</Button>
      </Flow>} />
    </ModalDF.Main>
  </ModalDF>;
}

const Actions = styled.div`
  position: absolute;
  top: ${s.x4};
  right: ${s.x4};
  z-index: 1;
`;

type MenuProps = {
  item: Item;
  charts: ChartId[];
  index: number;
  count: number;
  phone: boolean;
  onResize: (type: Size) => void;
  onMove: (offset: number) => void;
  onHide: () => void;
};

export function WidgetMenu({ item, charts, index, count, phone, onResize, onMove, onHide }: MenuProps) {
  const name = charts.map(id => titles[id]).join('» и «');
  const actions: { label: string; value: string; run: () => void }[] = [];
  for (const type of sizes[item.id]) {
    if (phone || type === item.type) continue;
    actions.push({ label: 'Размер ' + type.toUpperCase(), value: type, run: () => onResize(type) });
  }
  if (index > 0) actions.push({ label: 'На позицию выше', value: 'back', run: () => onMove(-1) });
  if (index < count - 1) actions.push({ label: 'На позицию ниже', value: 'next', run: () => onMove(1) });
  actions.push({ label: charts.length > 1 ? 'Скрыть оба показателя' : 'Скрыть', value: 'hide', run: onHide });
  if (actions.length === 1) return null;
  return <Actions>
    <Dropdown size="s" items={actions} listWidth="224px" placement="bottom-end" closeOnSelect
      portal={{ current: document.body }} onItemSelect={action => action.run()}>
      <IconButton view="clear" size="xs" aria-label={'Действия с виджетом «' + name + '»'}
        title="Действия с виджетом"><IconMoreHorizontal size="s" color={textSecondary} /></IconButton>
    </Dropdown>
  </Actions>;
}
