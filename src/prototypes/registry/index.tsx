import { Registry } from '../../recipes/Registry';

export const meta = {
  title: 'Инициативы',
  description: 'Создавайте инициативы, редактируйте бюджеты, группируйте строки и меняйте статусы сразу у нескольких записей.',
  category: 'Реестр',
  order: 1,
};

export default function Prototype() { return <Registry />; }
