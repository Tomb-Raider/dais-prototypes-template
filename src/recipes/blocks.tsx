/** Блоки, которых нет в @daisforge/ui 1.32.0. Появится готовый компонент — замените на него. */
import styled from 'styled-components';
import { br, breakP, s } from '@daisforge/ui/constants';
import { surfaceSolidCard } from '@daisforge/ui/tokens';

/** Белая карточка раздела: у Widget нет своего фона. Внутрь кладите Widget. */
export const SectionCard = styled.section`
  display: flow-root;
  border-radius: ${br.m};
  background: ${surfaceSolidCard};
`;

/** Страница с нижней панелью: прижимает ActionBotPanel к низу окна, даже если содержимого мало. */
export const ActionBotPanelPage = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100%;

  > :first-child { flex: 1 0 auto; }
`;

/**
 * Нижняя панель действий: последний элемент внутри ActionBotPanelPage.
 * Отрицательные поля выводят её за отступы PageLayout на всю ширину окна.
 */
export const ActionBotPanel = styled.div`
  position: sticky;
  bottom: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: ${s.x4};
  height: 72px;
  margin: 0 calc(-1 * ${s.x16}) calc(-1 * ${s.x16});
  padding: ${s.x8} ${s.x16};
  background: ${surfaceSolidCard};

  @media (max-width: ${breakP.l}px) {
    margin: 0 calc(-1 * ${s.x12}) calc(-1 * ${s.x12});
    padding-inline: ${s.x12};
  }
`;
