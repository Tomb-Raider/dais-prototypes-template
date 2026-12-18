import styled from 'styled-components';
import { NumberFormat, Select, TextField } from '@daisforge/ui';
import { s } from '@daisforge/ui/constants';
import { areas, owners, type BudgetInput, type InitiativeDraft } from './initiatives';

const Fields = styled.div`
  display: grid;
  gap: ${s.x8};
`;

type Props = { draft: InitiativeDraft } & (
  | { readOnly: true; onChange?: never; submitted?: never }
  | { readOnly?: false; onChange: (draft: InitiativeDraft) => void; submitted: boolean }
);

const areaItems = areas.map(value => ({ value, label: value }));
const ownerItems = owners.map(value => ({ value, label: value }));

export function InitiativeFields({ draft, onChange, submitted, readOnly = false }: Props) {
  const { name, area, owner, budget } = draft;
  const field = readOnly
    ? { size: 's', appearance: 'viewMode', readOnly: true } as const
    : { size: 's' } as const;
  const nameError = submitted && !name.trim() ? 'Обязательное поле' : undefined;
  const budgetError = submitted && !Number.isFinite(budget?.floatValue)
    ? (budget?.formattedValue ? 'Некорректное значение' : 'Обязательное поле')
    : undefined;

  return <Fields>
    <TextField {...field} label="Название" placeholder="Введите название" value={name} required={!readOnly}
      onChange={event => onChange?.({ ...draft, name: event.target.value })}
      view={nameError ? 'negative' : 'default'} leftHelper={nameError} />
    <Select {...field} label="Направление" items={areaItems} value={area}
      onChange={area => onChange?.({ ...draft, area })} portal={{ current: document.body }} zIndex="10000" />
    {owner !== undefined && <Select {...field} label="Автор" items={ownerItems} value={owner}
      onChange={owner => onChange?.({ ...draft, owner })} portal={{ current: document.body }} zIndex="10000" />}
    <NumberFormat {...field} label="Бюджет" placeholder="Введите сумму" value={budget?.formattedValue ?? ''} textAfter="₽" required={!readOnly}
      thousandSeparator=" " decimalSeparator="," decimalScale={2}
      onChange={(event, values?: BudgetInput) => {
        // При потере фокуса NumberFormat очищает одиночную запятую. Проверяем именно ввод.
        if (event?.type === 'change') onChange?.({ ...draft, budget: values });
      }} onClear={onChange && (() => onChange({ ...draft, budget: undefined }))}
      view={budgetError ? 'negative' : 'default'} leftHelper={budgetError} />
  </Fields>;
}
