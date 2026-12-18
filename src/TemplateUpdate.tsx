import { useEffect, useState } from 'react';
import styled from 'styled-components';
import { BodyM, BodyS, Button } from '@daisforge/ui';
import { br, s } from '@daisforge/ui/constants';
import { IconBellOutline } from '@daisforge/ui/icons';
import { bodyS, shadowDownSoftM, surfaceAccentMinor, surfaceSolidCard, textAccent, textSecondary } from '@daisforge/ui/tokens';
import version from '../template-version.json';

type Update = { revision: number; summary: string };
const retryInterval = 48 * 60 * 60 * 1000;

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

const Strip = styled(Notice)`
  position: fixed;
  inset: 0 0 auto;
  z-index: 21;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 0;
  padding: 0 ${s.x12};
  > div { display: flex; gap: ${s.x10}; align-items: center; }
  header, details { margin: 0; }
  details > div {
    position: absolute;
    top: 100%;
    left: 50%;
    transform: translateX(-50%);
    width: min(560px, 90vw);
    padding: ${s.x8} ${s.x10};
    background: ${surfaceSolidCard};
    box-shadow: ${shadowDownSoftM};
    border-radius: 0 0 ${br.m} ${br.m};
  }
  details p:first-child { margin-top: 0; }
`;

// Один таймер на вкладку. Переходы между экранами не перезапускают проверку.
export function useTemplateUpdate(enabled: boolean) {
  const [update, setUpdate] = useState<Update | null>(null);
  const [dismissed, setDismissed] = useState<number>();
  useEffect(() => {
    if (!import.meta.env.DEV || !enabled) return;
    const controller = new AbortController();
    async function check() {
      let delay = retryInterval;
      try {
        const response = await fetch('/__dais/version', { signal: controller.signal });
        if (response.ok) {
          const result = await response.json();
          if (controller.signal.aborted || !result) return;
          const { update, checkInMs } = result;
          setUpdate(Number.isSafeInteger(update?.revision) && update.revision > version.revision ? update : null);
          if (Number.isSafeInteger(checkInMs) && checkInMs > 0 && checkInMs <= retryInterval) delay = checkInMs;
        }
      } catch { /* Прототипы доступны и без сети. */ }
      if (!controller.signal.aborted) timer = window.setTimeout(check, delay);
    }
    // В StrictMode пробный эффект будет отменён до первого запроса.
    let timer = window.setTimeout(check, 0);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [enabled]);

  if (!update || update.revision === dismissed) return null;
  return { update, onDismiss: () => setDismissed(update.revision) };
}

export function TemplateUpdate({ compact, update, onDismiss }: {
  compact: boolean; update: Update; onDismiss: () => void;
}) {
  const Container = compact ? Strip : Notice;
  return <Container className={compact ? 'template-update-strip' : undefined} aria-label="Обновление шаблона" aria-live="polite">
    <IconBellOutline color={textAccent} size="s" />
    <div>
      <header>
        <BodyM bold>Доступно обновление шаблона DAIS</BodyM>
        <BodyS color={textSecondary}>Версия {version.revision} → {update.revision}</BodyS>
      </header>
      {!compact && update.summary && <p>{update.summary}</p>}
      <details onBlur={event => {
        if (compact && !event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false;
      }} onKeyDown={event => {
        if (compact && event.key === 'Escape') {
          event.currentTarget.open = false;
          event.currentTarget.querySelector('summary')?.focus();
        }
      }}>
        <summary>Как обновить</summary>
        <div>
          {compact && update.summary && <p><strong>{update.summary}</strong></p>}
          <p>Сохраните изменения в проекте. Если вы клонировали шаблон с GitHub, напишите агенту «Обнови DAIS».</p>
          <p>Если вы скачали ZIP или создали свой репозиторий, попросите агента перенести изменения из шаблона DAIS
            и сохранить ваши прототипы и настройки.</p>
          <a href={version.history} target="_blank" rel="noopener noreferrer">История изменений ↗</a>
        </div>
      </details>
    </div>
    <Button size="xs" view="clear" onClick={onDismiss}>Скрыть</Button>
  </Container>;
}
