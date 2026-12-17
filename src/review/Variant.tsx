import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { useDemoState } from './phoneState';

const choices = {
  Button: { view: ['accent', 'secondary', 'clear', 'default', 'positive', 'negative', 'warning', 'white', 'black', 'dark', 'gradient'] },
  Badge: {
    view: ['default', 'accent', 'positive', 'warning', 'negative', 'light', 'dark'],
    appearance: ['default', 'transparent', 'clear'],
  },
  Segment: { view: ['secondary', 'primary', 'none'], hasBackground: [false, true] },
} as const;

type Component = keyof typeof choices;
type Values<K extends Component> = {
  [P in keyof typeof choices[K]]: typeof choices[K][P] extends readonly (infer V extends string | boolean)[] ? V : never;
};
export type ValuesMap = Record<string, string | boolean>;
type Instance = {
  component: Component;
  initial: ValuesMap;
  choices: Record<string, readonly (string | boolean)[]>;
  set: (values: ValuesMap) => void;
};

// Явная регистрация сохраняет исходные props без доступа к внутреннему устройству React.
export const variants = new WeakMap<Element, Instance>();

export function Variant<K extends Component>({ id, component, initial, children }: {
  id: string;
  component: K;
  initial: Values<K>;
  children: (props: Values<K>) => ReactNode;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [values, set] = useDemoState<Values<K> | null>('variant.' + id, () => null);
  useLayoutEffect(() => {
    const element = ref.current!;
    variants.set(element, {
      component, initial, choices: choices[component],
      set: next => set(next === initial ? null : next as Values<K>),
    });
    return () => { variants.delete(element); };
  }, [component, initial, set]);
  return <span ref={ref} style={{ display: 'contents' }} data-dais-variant={id}>
    {children(values ?? initial)}
  </span>;
}
