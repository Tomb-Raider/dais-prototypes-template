/** Когда в DAIS UI появятся готовые блоки страницы, замени эти заготовки. */
import type { ComponentPropsWithoutRef } from 'react';
import { Card } from '@daisforge/ui';
import styled from 'styled-components';
import { br, breakP, s } from '@daisforge/ui/constants';
import { backgroundPrimary } from '@daisforge/ui/tokens';

/** Белая карточка раздела: у Widget нет своего фона. Внутрь кладите Widget. */
export function SectionCard({ style, ...props }: ComponentPropsWithoutRef<'div'>) {
  return <Card backgroundType="solid" orientation="vertical" {...props}
    style={{ width: '100%', padding: 0, borderRadius: br.m, ...style }} />;
}

export const actionPanelHeight = 72;

/** Страница с нижней панелью: прижимает ActionBotPanel к низу окна, даже если содержимого мало. */
export const ActionBotPanelPage = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100%;

  > :first-child { flex: 1 0 auto; }
`;

/**
 * Нижняя панель действий: последний элемент внутри ActionBotPanelPage.
 * Кнопки остаются по сетке формы. За пределами PageLayout продолжается только фон.
 */
export const ActionBotPanel = styled.div`
  position: sticky;
  bottom: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: ${s.x4};
  height: ${actionPanelHeight}px;
  margin: 0 calc(-1 * ${s.x16}) calc(-1 * ${s.x16});
  padding: ${s.x8} ${s.x16};
  background: ${backgroundPrimary};

  /* Расширяем заливку без изменения ширины страницы и без обрезки меню кнопок. */
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    box-shadow: 0 0 0 100vw ${backgroundPrimary};
    clip-path: inset(0 -100vw);
  }

  @media (max-width: ${breakP.l}px) {
    margin: 0 calc(-1 * ${s.x12}) calc(-1 * ${s.x12});
    padding-inline: ${s.x12};
  }
`;
