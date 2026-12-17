import { useState } from 'react';
import styled from 'styled-components';
import {
  addNotification, Badge, BodyS, Button, Layout, ModalDFConfirmation, NotificationsProvider, PageTitle, Widget,
} from '@daisforge/ui';
import { s } from '@daisforge/ui/constants';
import { IconTrashOutline } from '@daisforge/ui/icons';
import { textSecondary } from '@daisforge/ui/tokens';
import { ActionBotPanel, ActionBotPanelPage, actionPanelHeight, SectionCard } from '../../recipes/blocks';
import { InitiativeFields } from '../../recipes/registry/InitiativeFields';
import { initialRows, money, readDraft, statusViews, type InitiativeDraft } from '../../recipes/registry/initiatives';
import { Variant } from '../../review/Variant';
import { useDemoState } from '../../review/phoneState';

export const meta = {
  title: 'Карточка инициативы',
  description: 'Измените сведения, сохраните черновик и отправьте инициативу на согласование.',
  category: 'Форма',
  order: 2,
};

const Details = styled.div`
  display: grid;
  gap: ${s.x8};
  overflow-wrap: anywhere;
`;

const hasGallery = location.protocol !== 'file:' && new URLSearchParams(location.search).get('standalone') !== '1';

export default function Prototype() {
  const [row, setRow] = useDemoState('initiative.row', () => initialRows[0]);
  const [draft, setDraft] = useDemoState<InitiativeDraft | undefined>('initiative.draft', () => undefined);
  const [submitted, setSubmitted] = useDemoState('initiative.submitted', () => false);
  const [discarding, setDiscarding] = useState(false);
  const pending = row.status === 'На согласовании';

  function edit() {
    const budget = { floatValue: row.budget, formattedValue: String(row.budget).replace('.', ',') };
    setDraft({ name: row.name, area: row.area, owner: row.owner, budget });
  }

  function closeEditor() {
    setDraft(undefined);
    setSubmitted(false);
    setDiscarding(false);
  }

  function cancel() {
    if (draft && (draft.name !== row.name || draft.area !== row.area ||
      draft.owner !== row.owner || draft.budget?.floatValue !== row.budget)) {
      setDiscarding(true);
    } else closeEditor();
  }

  function save() {
    if (!draft) return;
    setSubmitted(true);
    const values = readDraft(draft);
    if (!values) return;
    setRow({ ...row, ...values, owner: draft.owner ?? row.owner });
    closeEditor();
    addNotification({ view: 'positive', title: 'Изменения сохранены' });
  }

  function toggleApproval() {
    setRow({ ...row, status: pending ? 'Черновик' : 'На согласовании' });
    addNotification({ view: 'positive', title: pending ? 'Инициатива отозвана с согласования' : 'Инициатива отправлена на согласование' });
  }

  return <NotificationsProvider placement="bottom-right" defaultNotificationArgs={{ style: { marginBottom: actionPanelHeight } }}>
    <ActionBotPanelPage>
      <Layout variant="V1_1" headerSlot={<PageTitle
        title={draft ? 'Редактирование инициативы' : `Инициатива ${row.id}`}
        showBackButton={!!draft || hasGallery} onBackClick={draft ? cancel : () => { location.hash = '#/'; }}
        titleSlot={!draft && <Variant id="initiative.status" component="Badge"
          initial={{ appearance: 'transparent', view: statusViews[row.status] }}>
          {props => <Badge text={row.status} {...props} />}
        </Variant>}
        rightSlot={!draft && !pending ? ({ buttonSize }) => (
          <Variant id="initiative.edit" component="Button" initial={{ view: 'secondary' }}>
            {props => <Button size={buttonSize} {...props} onClick={edit}>Редактировать</Button>}
          </Variant>
        ) : undefined} />}
        mainSlot={<SectionCard role="region" aria-label="Основные сведения"><Widget>
          <Widget.Header title="Основные сведения" />
          <Widget.Content>
            {draft ? <InitiativeFields draft={draft} onChange={setDraft} submitted={submitted} /> : <Details>
              {[['Название', row.name], ['Направление', row.area], ['Автор', row.owner], ['Бюджет', money(row.budget)]]
                .map(([label, value]) => <div key={label}><BodyS color={textSecondary}>{label}</BodyS><BodyS>{value}</BodyS></div>)}
            </Details>}
          </Widget.Content>
        </Widget></SectionCard>} />
      <ActionBotPanel>
        {draft ? <>
          <Button size="s" view="secondary" onClick={cancel}>Отменить</Button>
          <Variant id="initiative.save" component="Button" initial={{ view: 'accent' }}>
            {props => <Button size="s" {...props} onClick={save}>Сохранить</Button>}
          </Variant>
        </> : <Button size="s" view={pending ? 'secondary' : 'accent'} onClick={toggleApproval}>
          {pending ? 'Отозвать с согласования' : 'Отправить на согласование'}
        </Button>}
      </ActionBotPanel>
    </ActionBotPanelPage>
    <ModalDFConfirmation opened={discarding} onClose={() => setDiscarding(false)} view="negative" icon={<IconTrashOutline />}
      content={{
        header: 'Отменить изменения?', body: 'Несохранённые изменения будут потеряны',
        mainButton: { text: 'Отменить изменения', view: 'negative', onClick: closeEditor },
        secondaryButton: { text: 'Продолжить редактирование', onClick: () => setDiscarding(false) },
      }} />
  </NotificationsProvider>;
}
