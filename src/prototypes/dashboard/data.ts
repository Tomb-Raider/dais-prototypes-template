// Последние четыре месяца доступны в фильтре. Предыдущие нужны для динамики с января.
const months = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя'];
const history = [
  { chat: 285, phone: 350, resolved: 572, response: 6.2, score: 4.1 },
  { chat: 318, phone: 307, resolved: 563, response: 5.7, score: 4.3 },
  { chat: 296, phone: 366, resolved: 605, response: 6.5, score: 4.2 },
  { chat: 372, phone: 331, resolved: 643, response: 5.1, score: 4.4 },
  { chat: 402, phone: 358, resolved: 685, response: 4.6, score: 4.5 },
  { chat: 365, phone: 289, resolved: 601, response: 5.3, score: 4.3 },
  { chat: 456, phone: 320, resolved: 714, response: 4.2, score: 4.6, onTime: 89 },
];

const reports = [
  { label: 'Август 2026', value: '08', comparison: 'к июлю', chat: 412, phone: 305, resolved: 648, waiting: 24,
    payments: 260, access: 247, onTime: 87, response: 4.8, score: 4.4 },
  { label: 'Сентябрь 2026', value: '09', comparison: 'к августу', chat: 455, phone: 298, resolved: 703, waiting: 20,
    payments: 302, access: 238, onTime: 92, response: 3.9, score: 4.7 },
  { label: 'Октябрь 2026', value: '10', comparison: 'к сентябрю', chat: 498, phone: 287, resolved: 721, waiting: 26,
    payments: 295, access: 264, onTime: 90, response: 4.1, score: 4.6 },
  { label: 'Ноябрь 2026', value: '11', comparison: 'к октябрю', chat: 552, phone: 263, resolved: 772, waiting: 16,
    payments: 320, access: 270, onTime: 94, response: 3.2, score: 4.8 },
];

export const periods = reports.map(({ label, value }) => ({ label, value })).reverse();

export function getReport(period: string) {
  const index = reports.findIndex(item => item.value === period);
  const report = reports[index];
  const series = [...history, ...reports.slice(0, index + 1)].map((item, i) => ({
    ...item, id: String(i + 1), label: months[i], month: i + 1,
  }));
  const previous = series[series.length - 2];
  return {
    ...report, series, total: report.chat + report.phone, previousTotal: previous.chat + previous.phone,
    previousOnTime: previous.onTime,
  };
}

export type Report = ReturnType<typeof getReport>;
