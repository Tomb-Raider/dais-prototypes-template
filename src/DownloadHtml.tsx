import { useState } from 'react';
import { IconDownload } from '@daisforge/ui/icons';
import { Button } from '@daisforge/ui';
import { textSecondary } from '@daisforge/ui/tokens';

export function DownloadHtml({ slug, onMessage }: { slug: string; onMessage: (message: string) => void }) {
  const [building, setBuilding] = useState(false);

  async function download() {
    setBuilding(true);
    onMessage('');
    try {
      const response = await fetch(`/__dais/export/${encodeURIComponent(slug)}`, { method: 'POST' });
      if (response.status === 409) {
        onMessage('Уже готовится другой HTML. Повторите чуть позже.');
        return;
      }
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = `${slug}.html`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
      onMessage('Файл скачан');
    } catch {
      onMessage('Не удалось собрать HTML. Подробности в терминале проекта.');
    } finally {
      setBuilding(false);
    }
  }

  return <Button stretching="filled" contentPlacing="relaxed" className="tools-action" size="s" view="clear" disabled={building} onClick={download}
    contentLeft={<IconDownload size="xs" color={textSecondary} />} text={building ? 'Готовим HTML…' : 'Скачать HTML'} />;
}
