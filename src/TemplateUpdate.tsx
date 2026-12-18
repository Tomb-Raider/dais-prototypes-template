import { useEffect, useState } from 'react';
import styled from 'styled-components';
import { BodyM, BodyS, Button } from '@daisforge/ui';
import { br, s } from '@daisforge/ui/constants';
import { IconBellOutline } from '@daisforge/ui/icons';
import { bodyS, surfaceAccentMinor, textAccent, textSecondary } from '@daisforge/ui/tokens';
import version from '../template-version.json';

type Update = { revision: number; summary: string };
const day = 24 * 60 * 60 * 1000;
// Сохраняем выбор при возврате из прототипа до перезагрузки вкладки.
let dismissed: number | undefined;

const Notice = styled.aside`
  ${bodyS}
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: start;
  gap: ${s.x6};
  padding: ${s.x10} ${s.x12};
  border-radius: ${br.m};
  background: ${surfaceAccentMinor};
  overflow-wrap: anywhere;
  header { display: flex; align-items: baseline; gap: ${s.x6}; margin-bottom: ${s.x2}; }
  summary, a { cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
  details, details p, details a { margin-top: ${s.x4}; }
  a { display: inline-block; }
`;

export function TemplateUpdate() {
  const [update, setUpdate] = useState<Update | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    let timer: number;
    async function check() {
      let delay = day;
      try {
        const response = await fetch('/__dais/version', { signal: controller.signal });
        if (response.ok) {
          const result = await response.json();
          if (controller.signal.aborted || !result) return;
          const { update, checkInMs } = result;
          setUpdate(update && update.revision > version.revision && update.revision !== dismissed ? update : null);
          // При повторном открытии галереи ждём только остаток суток.
          if (Number.isSafeInteger(checkInMs) && checkInMs > 0) delay = checkInMs;
        }
      } catch { /* Галерея доступна и без сети. */ }
      if (!controller.signal.aborted) timer = window.setTimeout(check, delay);
    }
    void check();
    return () => { controller.abort(); clearTimeout(timer); };
  }, []);

  if (!update) return null;
  return <Notice aria-label="Обновление шаблона" aria-live="polite">
    <IconBellOutline color={textAccent} size="s" />
    <div>
      <header>
        <BodyM bold>Доступно обновление шаблона DAIS</BodyM>
        <BodyS color={textSecondary}>Версия {version.revision} → {update.revision}</BodyS>
      </header>
      {update.summary && <p>{update.summary}</p>}
      <details>
        <summary>Как обновить</summary>
        <p>Сохраните изменения в проекте. Если вы клонировали шаблон с GitHub, напишите агенту «Обнови DAIS».</p>
        <p>Если вы скачали ZIP или создали свой репозиторий, попросите агента перенести изменения из шаблона DAIS
          и сохранить ваши прототипы и настройки.</p>
        <a href={version.history} target="_blank" rel="noopener noreferrer">История изменений ↗</a>
      </details>
    </div>
    <Button size="xs" view="clear" onClick={() => { dismissed = update.revision; setUpdate(null); }}>Скрыть</Button>
  </Notice>;
}
