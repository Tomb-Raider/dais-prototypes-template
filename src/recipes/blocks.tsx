import type { ComponentPropsWithoutRef } from 'react';
import { Card } from '@daisforge/ui';
import styled from 'styled-components';
import { br, breakP, s } from '@daisforge/ui/constants';
import { shadowDownSoftS, surfaceSolidCard } from '@daisforge/ui/tokens';

/** Единая белая поверхность раздела. Отступы содержимого задаёт Widget. */
export function SectionCard({ style, ...props }: ComponentPropsWithoutRef<'div'>) {
  return <Card backgroundType="solid" orientation="vertical" {...props}
    style={{ width: '100%', minHeight: 0, padding: 0, borderRadius: br.m, boxShadow: shadowDownSoftS, ...style }} />;
}

export const actionPanelHeight = 72;
// В UI 1.32.0 сам NotificationsProvider оставляет 24 px от края окна.
export const actionPanelNotificationMargin = 110 - 24;

/** Локальный каркас формы до появления ActionBotPanel в DAIS UI. Снаружи только заголовок. */
export const ActionBotPanelPage = styled.div`
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  gap: ${s.x12};
  height: calc(100dvh - var(--page-layout-padding-top) - var(--page-layout-padding-bottom));
  min-height: 280px;
  padding-top: ${s.x8};

  @media (max-width: ${breakP.l}px) { gap: ${s.x8}; }
`;

/** Последний элемент SectionCard. Прокручивается только содержимое над панелью. */
export const ActionBotPanel = styled.div`
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: ${s.x4};
  min-height: ${actionPanelHeight}px;
  padding: ${s.x8};
  margin-top: auto;
  background: ${surfaceSolidCard};
  border-radius: 0 0 ${br.m} ${br.m};
`;
