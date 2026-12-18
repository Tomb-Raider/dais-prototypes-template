import { useEffect, useState, type ComponentType } from 'react';
import { PrototypeShell } from './PrototypeShell';
import { Gallery } from './Gallery';
import { TemplateUpdate, useTemplateUpdate } from './TemplateUpdate';
import { PrototypeMenu } from './PrototypeMenu';

type PrototypeModule = { meta: { title: string; description: string; category: string }; default: ComponentType };
const modules = import.meta.glob<PrototypeModule>('./prototypes/*/index.tsx', { eager: true });
const previews = import.meta.glob<string>('./prototypes/*/preview.webp', { eager: true, import: 'default' });
const prototypes = Object.entries(modules).map(([file, module]) => ({
  id: file.split('/')[2], preview: previews[file.replace('index.tsx', 'preview.webp')], ...module,
}));

// Копия примера с новым ID попадает в «Ваши прототипы».
const exampleIds = new Set(['collection', 'dashboard']);
const examples = prototypes.filter(p => exampleIds.has(p.id));
const personal = prototypes.filter(p => !exampleIds.has(p.id));

export function App() {
  const localDev = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const [route, setRoute] = useState(() => location.hash.slice(2));
  const standalone = new URLSearchParams(location.search).get('standalone') === '1';
  useEffect(() => { const change = () => { setRoute(location.hash.slice(2)); }; addEventListener('hashchange', change); return () => removeEventListener('hashchange', change); }, []);
  const current = prototypes.find(p => p.id === route);
  const [showExamples, setShowExamples] = useState(personal.length === 0 && examples.length > 0);
  // Встроенный предпросмотр редактора получает только сам макет.
  const update = useTemplateUpdate(localDev && !(standalone && window.self !== window.top));
  const notice = localDev && update && <TemplateUpdate compact={Boolean(route)} {...update} />;
  const Screen = current?.default;
  return <PrototypeShell key={route} slug={current?.id} tools={<>
    {route && notice}
    {current && !standalone && location.protocol !== 'file:' &&
      <PrototypeMenu slug={route} title={current.meta.title} canDownload={localDev} />}
  </>}>
    {Screen ? <Screen /> : route
      ? <main className="empty-state"><h1>Такого варианта пока нет</h1><a href="#/">Открыть галерею</a></main>
      : <Gallery prototypes={personal} examples={examples} showExamples={showExamples} onShowExamples={setShowExamples}>
          {notice}
        </Gallery>}
  </PrototypeShell>;
}
