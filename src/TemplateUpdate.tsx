import { useEffect, useState } from 'react';
import { Button } from '@daisforge/ui';
import version from '../template-version.json';

type Update = { revision: number; summary: string };
let dismissed: number | undefined;

export function TemplateUpdate() {
  const [update, setUpdate] = useState<Update | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/__dais/version', { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(value => {
        if (!controller.signal.aborted && Number.isSafeInteger(value?.revision) && value.revision !== dismissed) {
          setUpdate(value);
        }
      })
      .catch(() => { /* Каталог доступен и без сети. */ });
    return () => controller.abort();
  }, []);
  if (!update) return null;
  return <aside className="template-update" aria-label="Обновление шаблона">
    <div>
      <strong>Доступна версия {update.revision} шаблона DAIS</strong>
      {update.summary && <p>{update.summary}</p>}
      <details>
        <summary>Как обновить</summary>
        <p>Сохраните изменения. Если проект клонирован из репозитория шаблона, попросите агента «Обнови DAIS».
          Для копии из ZIP или собственного репозитория попросите перенести обновления с сохранением ваших прототипов.</p>
        <a href={version.history} target="_blank" rel="noreferrer">История изменений ↗</a>
      </details>
    </div>
    <Button size="xs" view="clear" onClick={() => { dismissed = update.revision; setUpdate(null); }}>Скрыть</Button>
  </aside>;
}
