import { useState } from 'react';
import { Button } from '@daisforge/ui';
import { textSecondary } from '@daisforge/ui/tokens';
import { IconCopyOutline, IconDownload } from '@daisforge/ui/icons';
import type { PixsoCapture } from './capture';

/** Открытый экран для плагина Pixso «Экран из JSON»: файлом или в буфер обмена. */

function count(n: number, one: string, few: string, many: string) {
  const form = new Intl.PluralRules('ru').select(n);
  return `${n} ${form === 'one' ? one : form === 'few' ? few : many}`;
}

function summary({ report }: PixsoCapture) {
  return [
    count(report.components, 'компонент', 'компонента', 'компонентов'),
    report.tables && count(report.tables, 'таблица', 'таблицы', 'таблиц'),
    report.windows && count(report.windows, 'окно', 'окна', 'окон'),
    report.placeholders && count(report.placeholders, 'заглушка', 'заглушки', 'заглушек'),
  ].filter(Boolean).join(', ');
}

function download({ text, fileName }: PixsoCapture) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export default function PixsoActions({ slug }: { slug: string }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function run(kind: 'file' | 'copy') {
    setBusy(true);
    setMessage('');
    try {
      const { capturePrototype } = await import('./capture');
      const result = await capturePrototype(slug);
      let copied = false;
      if (kind === 'copy') {
        try {
          await navigator.clipboard.writeText(result.text);
          copied = true;
        } catch { /* Буфер недоступен: отдаём файлом. */ }
      }
      if (!copied) download(result);
      setMessage(copied
        ? `Скопировано: ${summary(result)}. Вставьте в плагин Pixso «Экран из JSON»`
        : `${kind === 'copy' ? 'Буфер обмена недоступен, скачан файл' : 'Скачано'}: ${summary(result)}. Загрузите файл в плагин Pixso «Экран из JSON»`);
    } catch (error) {
      console.error(error);
      setMessage('Не удалось собрать экран для Pixso. Подробности в консоли браузера');
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="tools-list">
      <Button stretching="filled" contentPlacing="relaxed" className="tools-action" size="s" view="clear" disabled={busy} onClick={() => run('file')}
        contentLeft={<IconDownload size="xs" color={textSecondary} />} text="Скачать для Pixso" />
      <Button stretching="filled" contentPlacing="relaxed" className="tools-action" size="s" view="clear" disabled={busy} onClick={() => run('copy')}
        contentLeft={<IconCopyOutline size="xs" color={textSecondary} />} text="Скопировать для Pixso" />
    </div>
    <div className="tools-feedback" role="status">{message}</div>
  </>;
}
