import styled from 'styled-components';
import { DonutCard } from '@daisforge/ui/components/Charts/ChartCards/DonutCard';
import { KpiCard } from '@daisforge/ui/components/Charts/ChartCards/KpiCard';
import { PeriodPlanCard } from '@daisforge/ui/components/Charts/ChartCards/PeriodPlanCard';
import { ShareBarsCard } from '@daisforge/ui/components/Charts/ChartCards/ShareBarsCard';
import { TrendCard } from '@daisforge/ui/components/Charts/ChartCards/TrendCard';
import type { Report } from './data';
import { titles, type ChartId, type Item } from './widgets';

const Metrics = styled.div`
  display: grid;
  height: 100%;
  grid-auto-rows: 1fr;
  gap: 10px;
`;

type Props = Item & { report: Report; hidden: ChartId[] };

export function Charts({ id, type, report, hidden }: Props) {
  const { series, total, previousTotal, comparison, label } = report;
  const common = { stretch: true, periodLabel: '' };
  const small = type === 's' ? 's' : 'm';
  switch (id) {
    case 'channels':
      return <TrendCard {...common} variant="ends" size={type} data={{
        title: titles.channels, shortTitle: 'По каналам', unit: 'шт.', year: 2026,
        periods: series.map(point => point.label),
        series: [
          { id: 'chat', label: 'Чат', values: series.map(point => point.chat) },
          { id: 'phone', label: 'Телефон', values: series.map(point => point.phone) },
        ],
        totalLabel: 'Все обращения',
      }} />;
    case 'metrics': {
      const size = hidden.includes('total') || hidden.includes('onTime') ? 's' : 'xs';
      return <Metrics>
        {!hidden.includes('total') && <KpiCard stretch size={size} title={titles.total} value={total}
          unit="шт." compare={{ base: previousTotal, label: comparison }} accent="electric-blue" />}
        {!hidden.includes('onTime') && <KpiCard stretch size={size} title={titles.onTime} value={report.onTime}
          unit="%" compare={report.previousOnTime == null ? undefined : { base: report.previousOnTime, label: comparison }}
          better="up" accent="malachite" />}
      </Metrics>;
    }
    case 'response':
      return <TrendCard {...common} size={type} variant="scale" valueDigits={1} accent="malachite"
        currentMonth={series.length} data={{
          title: titles.response, shortTitle: titles.response, unit: 'мин', year: 2026, label: 'Среднее время',
          months: series.map(({ month, response }) => ({ month, value: response })),
        }} />;
    case 'score':
      return <KpiCard stretch size="s" title={titles.score} value={report.score} valueDigits={1}
        unit="из 5" accent="orchid" subtitle={label}
        series={series.map(({ label, score }) => ({ label, value: score }))} />;
    case 'statuses':
      return <ShareBarsCard {...common} size={small} data={{
        title: titles.statuses, shortTitle: titles.statuses, unit: 'шт.', previousTotal, comparisonLabel: comparison,
        items: [
          { id: 'resolved', name: 'Решены', value: report.resolved },
          { id: 'active', name: 'В работе', value: total - report.resolved - report.waiting },
          { id: 'waiting', name: 'Ждут ответа', value: report.waiting },
        ],
      }} />;
    case 'topics':
      return <DonutCard {...common} size={small} layout={small === 's' ? 'caps' : 'list'} data={{
        title: titles.topics, shortTitle: titles.topics, unit: 'шт.',
        items: [
          { id: 'payments', name: 'Платежи', value: report.payments },
          { id: 'access', name: 'Доступ', value: report.access },
          { id: 'delivery', name: 'Доставка', value: total - report.payments - report.access },
        ],
      }} />;
    case 'plan':
      return <PeriodPlanCard {...common} size={type} better="up" data={{
        title: titles.plan, shortTitle: 'План обработки', unit: 'шт.', targetPerPeriod: 700,
        currentPeriodId: String(series.length),
        periods: series.map(({ id, label, resolved }) => ({ id, label, actual: resolved })),
      }} />;
  }
}
