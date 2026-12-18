import styled from 'styled-components';
import {
  type StepItemProps, BodyM, BodyS, Button, Card, EmptyState, H4, PageTitle, SegmentGroup, SegmentItem, SegmentProvider, Steps,
} from '@daisforge/ui';
import { br, breakP, s } from '@daisforge/ui/constants';
import { IconArrowRight, IconChatOutline, IconClip } from '@daisforge/ui/icons';
import { backgroundPrimary, shadowDownSoftM, shadowDownSoftS, textAccent, textSecondary } from '@daisforge/ui/tokens';

type Item = { id: string; preview?: string; meta: { title: string; description: string; category: string } };

const steps = [
  { title: 'Откройте чат с ИИ-агентом в проекте', content: 'Выберите любую модель ИИ-агента' },
  { title: 'Отправьте запрос', content: 'Опишите задачу или приложите макет' },
  { title: 'Перейдите по ссылке из чата', content: 'Новый прототип появится в разделе «Ваши прототипы»' },
];
// Крайние индикаторы занимают ширину кружка, средний получает всё место между ними.
const indicators: StepItemProps[] = steps.map((_, index) => ({
  status: 'active', indicator: index + 1,
  width: index === 0 || index === steps.length - 1 ? 'max-content' : undefined,
}));
const issueUrl = 'https://github.com/daisforge/prototype-template/issues/new?body=' + encodeURIComponent(
  'Опишите проблему без персональных данных и закрытой информации.\n\nШаги для повторения\n1. \n\nЧто ожидали\n\nЧто произошло\n\nБраузер и размер окна\n',
);

function SectionCard({ children }: { children: React.ReactNode }) {
  return <Card backgroundType="solid" orientation="vertical"
    style={{ width: '100%', minHeight: 0, padding: 0, borderRadius: br.m, boxShadow: shadowDownSoftS }}>
    {children}
  </Card>;
}

const Page = styled.main`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: ${s.x12};
  max-width: 1376px;
  margin: 0 auto;
  padding-top: ${s.x8};
  @media (max-width: ${breakP.l}px) { gap: ${s.x8}; }
`;
const Guide = styled.div`
  display: grid;
  gap: ${s.x8};
  padding: ${s.x12};
  @media (max-width: ${breakP.l}px) { padding: ${s.x8}; }
`;
const Instructions = styled.ol`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: ${s.x8};
  margin: ${s.x4} 0 0;
  padding: 0;
  list-style: none;
  li { display: grid; align-content: start; gap: ${s.x2}; text-align: center; text-wrap: balance; }
  li:first-child { text-align: left; }
  li:last-child { text-align: right; }
`;
const Row = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: ${s.x6};
`;
const Tips = styled.div`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: ${s.x8};
`;
const Tip = styled.div`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: start;
  gap: ${s.x6};
  padding: ${s.x8};
  background: ${backgroundPrimary};
  border-radius: ${br.s};
`;
const TipText = styled.div`
  display: grid;
  align-self: stretch;
  grid-template-rows: auto 1fr auto;
  gap: ${s.x2};
`;
const List = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  @media (min-width: ${breakP.m}px) {
    &:has(> :nth-child(2):last-child) { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
  gap: ${s.x12};
  @media (max-width: ${breakP.l}px) { gap: ${s.x8}; }
  @media (max-width: ${breakP.m - 1}px) { grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr)); }
`;
const PrototypeLink = styled.a`
  display: flex;
  min-width: 0;
  border-radius: ${br.m};
  overflow-wrap: anywhere;
  transition: box-shadow 150ms ease;
  &:hover { box-shadow: ${shadowDownSoftM}; }
`;
const Preview = styled.div`
  margin: ${s.x6} ${s.x6} 0;
  aspect-ratio: 1.95;
  border-radius: ${br.s};
  background: ${backgroundPrimary};
  overflow: hidden;
  display: grid;
  place-items: center;
  img { display: block; width: 100%; height: 100%; object-fit: contain; }
`;
const Caption = styled.div`
  display: grid;
  gap: ${s.x4};
  padding: ${s.x8} ${s.x10} ${s.x10};
`;

function QuickStart() {
  return <SectionCard>
    <Guide>
      <div>
        <Steps aria-hidden="true" items={indicators} orientation="horizontal" contentAlign="center"
          hasContent="none" hasLoader={false} size="m" view="accent" />
        <Instructions>
          {steps.map(({ title, content }) => <li key={title}>
            <BodyM>{title}</BodyM>
            <BodyS color={textSecondary}>{content}</BodyS>
          </li>)}
        </Instructions>
      </div>
      <Tips>
        <Tip>
          <IconClip color={textAccent} size="s" />
          <TipText>
            <BodyS bold>Прикрепите файлы</BodyS>
            <BodyS>Добавьте в чат макет, описание задачи или таблицу с данными. Доступные форматы зависят от ИИ-агента</BodyS>
            <BodyS color={textSecondary}>Точный макет помогает сохранить детали дизайна</BodyS>
          </TipText>
        </Tip>
        <Tip>
          <IconChatOutline color={textAccent} size="s" />
          <TipText>
            <BodyS bold>Опишите действия</BodyS>
            <BodyS>Расскажите, что должно происходить при нажатии на кнопки, какие поля обязательны и что показать после сохранения</BodyS>
            <BodyS color={textSecondary}>Так прототип будет работать, как вы ожидаете</BodyS>
          </TipText>
        </Tip>
      </Tips>
    </Guide>
  </SectionCard>;
}

type GalleryProps = {
  children?: React.ReactNode;
  prototypes: Item[];
  examples: Item[];
  showExamples: boolean;
  onShowExamples: (show: boolean) => void;
};

export function Gallery({ prototypes, examples, showExamples, onShowExamples, children }: GalleryProps) {
  const visible = showExamples ? examples : prototypes;
  return <Page className="gallery">
    {children}
    <PageTitle title="Как создать прототип" rightSlot={({ buttonSize }) =>
      <Button as="a" size={buttonSize} view="secondary" href={issueUrl} target="_blank" rel="noopener noreferrer"
        title="Откроется публичная форма GitHub Issues" text="Сообщить об ошибке" />} />
    <QuickStart />
    <div>
      <SegmentProvider selected={[showExamples ? 'examples' : 'personal']} singleSelectedRequired
        onChangeSelected={value => onShowExamples(value === 'examples')}>
        <SegmentGroup hasBackground size="xs" role="group" aria-label="Разделы галереи">
          <SegmentItem value="personal" label="Ваши прототипы" size="s" view="secondary"
            aria-pressed={!showExamples} contentRight={String(prototypes.length)} />
          <SegmentItem value="examples" label="Примеры" size="s" view="secondary"
            aria-pressed={showExamples} contentRight={String(examples.length)} />
        </SegmentGroup>
      </SegmentProvider>
    </div>
    {visible.length ? <List className="prototype-grid">
      {visible.map(({ id, meta, preview }) => <PrototypeLink className="prototype-card" key={id} href={`#/${id}`}>
        <SectionCard>
          <Preview aria-hidden="true">
            {preview ? <img src={preview} alt="" /> : <BodyM color={textSecondary}>{meta.category}</BodyM>}
          </Preview>
          <Caption>
            <Row><H4 as="h3">{meta.title}</H4><IconArrowRight size="s" color={textSecondary} /></Row>
            <BodyS color={textSecondary}>{meta.description}</BodyS>
          </Caption>
        </SectionCard>
      </PrototypeLink>)}
    </List> : <EmptyState size="m" variant="no-content"
      title={showExamples ? 'Примеров пока нет' : 'Здесь появятся ваши прототипы'}
      subtitle={showExamples ? undefined : 'Попросите ИИ-агента собрать первый прототип в чате проекта'} />}
  </Page>;
}
