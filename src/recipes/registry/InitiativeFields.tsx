import styled from 'styled-components';
import { NumberFormat, Select, TextField } from '@daisforge/ui';
import { s } from '@daisforge/ui/constants';
import { areas, owners, type BudgetInput, type InitiativeDraft } from './initiatives';

const Fields = styled.div`
  display: grid;
  gap: ${s.x8};
`;

type Props = {
  draft: InitiativeDraft;
  onChange: (draft: InitiativeDraft) => void;
  submitted: boolean;
};

const areaItems = areas.map(value => ({ value, label: value }));
const ownerItems = owners.map(value => ({ value, label: value }));

export function InitiativeFields({ draft, onChange, submitted }: Props) {
  const { name, area, owner, budget } = draft;
  const nameError = submitted && !name.trim() ? 'Обязательное поле' : undefined;
  const budgetError = submitted && !Number.isFinite(budget?.floatValue)
    ? (budget?.formattedValue ? 'Некорректное значение' : 'Обязательное поле')
    : undefined;

  return <Fields>
    <TextField size="s" label="Название" placeholder="Введите название" value={name} required
      onChange={event => onChange({ ...draft, name: event.target.value })}
      view={nameError ? 'negative' : 'default'} leftHelper={nameError} />
    <Select size="s" label="Направление" items={areaItems} value={area}
      onChange={area => onChange({ ...draft, area })} portal={{ current: document.body }} zIndex="10000" />
    {owner !== undefined && <Select size="s" label="Автор" items={ownerItems} value={owner}
      onChange={owner => onChange({ ...draft, owner })} portal={{ current: document.body }} zIndex="10000" />}
    <NumberFormat size="s" label="Бюджет" placeholder="Введите сумму" value={budget?.formattedValue ?? ''} textAfter="₽" required
      thousandSeparator=" " decimalSeparator="," decimalScale={2}
      onChange={(event, values?: BudgetInput) => {
        // При потере фокуса NumberFormat очищает одиночную запятую. Проверяем именно ввод.
        if (event?.type === 'change') onChange({ ...draft, budget: values });
      }} onClear={() => onChange({ ...draft, budget: undefined })}
      view={budgetError ? 'negative' : 'default'} leftHelper={budgetError} />
  </Fields>;
}
