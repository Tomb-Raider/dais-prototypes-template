import { useState } from 'react';
import { IconDownload } from '@daisforge/ui/icons';
import { Button } from '@daisforge/ui';
import { textSecondary } from '@daisforge/ui/tokens';

const formats = ['HTML', 'JSX'] as const;
type Format = typeof formats[number];

export function PrototypeDownloads({ slug, onMessage }: { slug: string; onMessage: (message: string) => void }) {
  const [building, setBuilding] = useState<Format>();

  async function download(format: Format) {
    setBuilding(format);
    onMessage('');
    try {
      const suffix = format === 'JSX' ? '.jsx' : '';
      const response = await fetch(`/__dais/export/${encodeURIComponent(slug)}${suffix}`, { method: 'POST' });
      if (response.status === 409) {
        onMessage('Уже готовится другой файл. Повторите чуть позже.');
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = `${slug}.${format.toLowerCase()}`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
      onMessage('Файл скачан');
    } catch {
      onMessage(`Не удалось собрать ${format}. Подробности в терминале проекта.`);
    } finally {
      setBuilding(undefined);
    }
  }

  return formats.map(format => (
    <Button key={format} stretching="filled" contentPlacing="relaxed" className="tools-action" size="s" view="clear"
      disabled={!!building} onClick={() => download(format)} contentLeft={<IconDownload size="xs" color={textSecondary} />}
      text={building === format ? `Готовим ${format}…` : `Скачать ${format}`} />
  ));
}
