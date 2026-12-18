import { Button, Flow, ModalDF, ModalDFConfirmation } from '@daisforge/ui';
import { s } from '@daisforge/ui/constants';
import { IconTrashOutline } from '@daisforge/ui/icons';
import { useDemoState } from '../../review/phoneState';
import { emptyDraft, hasCreationChanges, readDraft, type Initiative } from './initiatives';
import { InitiativeFields } from './InitiativeFields';

type Props = {
  opened: boolean;
  onClose: () => void;
  onCreate: (data: Pick<Initiative, 'name' | 'area' | 'budget'>) => void;
};

export function CreateInitiative({ opened, onClose, onCreate }: Props) {
  const [draft, setDraft] = useDemoState('registry.create.draft', () => emptyDraft);
  const [submitted, setSubmitted] = useDemoState('registry.create.submitted', () => false);
  const [discarding, setDiscarding] = useDemoState('registry.create.discarding', () => false);

  function close() {
    setDiscarding(false);
    setDraft(emptyDraft);
    setSubmitted(false);
    onClose();
  }

  function cancel() {
    if (hasCreationChanges(draft)) setDiscarding(true);
    else close();
  }

  function create() {
    setSubmitted(true);
    const data = readDraft(draft);
    if (!data) return;
    onCreate(data);
    close();
  }

  return <>
    <ModalDF opened={opened && !discarding} onClose={cancel} closeOnEsc
      contentContainerProps={{ css: { width: 'min(480px, calc(100vw - 32px))' } }}>
      <ModalDF.Main>
        <ModalDF.Header title="Создание инициативы" />
        <ModalDF.Content>
          <InitiativeFields draft={draft} onChange={setDraft} submitted={submitted} />
        </ModalDF.Content>
        <ModalDF.Footer rightBlock={<Flow mainAxisGap={s.x4}>
          <Button size="s" view="secondary" onClick={cancel}>Отменить</Button>
          <Button size="s" view="accent" onClick={create}>Создать</Button>
        </Flow>} />
      </ModalDF.Main>
    </ModalDF>
    <ModalDFConfirmation opened={opened && discarding} closeOnEsc onClose={() => setDiscarding(false)}
      view="negative" icon={<IconTrashOutline />}
      content={{
        header: 'Отменить изменения?', body: 'Введённые данные будут потеряны',
        mainButton: { text: 'Отменить изменения', view: 'negative', onClick: close },
        secondaryButton: { text: 'Продолжить редактирование', onClick: () => setDiscarding(false) },
      }} />
  </>;
}
