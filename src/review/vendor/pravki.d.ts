import type { createVariantEditor } from '../variantEditor';
import type { canvasNotes } from '../canvasNotes';

export function mountPravki(frame: Window, options: {
  slug: string;
  title: string;
  storage: Map<string, string>;
  variants: ReturnType<typeof createVariantEditor>;
  canvas: ReturnType<typeof canvasNotes>;
  renderPhone: (target: HTMLIFrameElement, signal: AbortSignal) => Promise<ReturnType<typeof canvasNotes> | undefined>;
  onClose: () => void;
}): () => void;
