import { Button, Flow, ModalDF } from '@daisforge/ui';
import { s } from '@daisforge/ui/constants';
import { useDemoState } from '../../review/phoneState';
import { areas, readDraft, type Initiative, type InitiativeDraft } from './initiatives';
import { InitiativeFields } from './InitiativeFields';

type Props = {
  opened: boolean;
  onClose: () => void;
  onCreate: (data: Pick<Initiative, 'name' | 'area' | 'budget'>) => void;
};
const emptyDraft: InitiativeDraft = { name: '', area: areas[0] };

export function CreateInitiative({ opened, onClose, onCreate }: Props) {
  const [draft, setDraft] = useDemoState('registry.create.draft', () => emptyDraft);
  const [submitted, setSubmitted] = useDemoState('registry.create.submitted', () => false);

  function close() {
    setDraft(emptyDraft);
    setSubmitted(false);
    onClose();
  }

  function create() {
    setSubmitted(true);
    const data = readDraft(draft);
    if (!data) return;
    onCreate(data);
    close();
  }

  return <ModalDF opened={opened} onClose={close} closeOnEsc
    contentContainerProps={{ css: { width: 'min(480px, calc(100vw - 32px))' } }}>
    <ModalDF.Main>
      <ModalDF.Header title="Создание инициативы" />
      <ModalDF.Content>
        <InitiativeFields draft={draft} onChange={setDraft} submitted={submitted} />
      </ModalDF.Content>
      <ModalDF.Footer rightBlock={<Flow mainAxisGap={s.x4}>
        <Button size="s" view="secondary" onClick={close}>Отменить</Button>
        <Button size="s" view="accent" onClick={create}>Создать</Button>
      </Flow>} />
    </ModalDF.Main>
  </ModalDF>;
}
