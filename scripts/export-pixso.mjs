/**
 * Снимает экран с запущенного localhost в JSON для плагина Pixso «Экран из JSON».
 * CLI: npm run export:pixso -- <slug>
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { root, writeLocalFile } from './lib.mjs';
import { selectPrototype } from './prototypes.mjs';
import { check } from './check-preview.mjs';

// Выполняется в странице прототипа тем же кодом, что и пункт меню «Скачать для Pixso».
async function capture() {
  const { capturePrototype } = await import('/src/pixso/capture.ts');
  const { text, report } = await capturePrototype(location.hash.slice(2));
  return { text, report };
}

export async function exportPixso(slug, outDir = path.join(root, 'dist-pixso')) {
  slug = selectPrototype(root, slug);
  // Плагин собирает экран шириной 1920, поэтому и снимаем в этой ширине.
  const { text, report } = await check(slug, false, capture, { width: 1920 });
  const file = path.join(outDir, slug + '.json');
  writeLocalFile(file, text);
  return { file, report };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2);
    if (args.length > 1) throw new Error('Укажите один ID: npm run export:pixso -- <slug>');
    const { file, report } = await exportPixso(args[0]);
    console.log('Файл для Pixso: ' + file);
    console.log(`Компоненты: ${report.components}, таблицы: ${report.tables}, окна: ${report.windows}, заглушки: ${report.placeholders}`);
    if (report.errors.length) console.log('Не удалось прочитать:\n' + report.errors.map(text => '- ' + text).join('\n'));
    if (report.lost.length) console.log('Не перенеслось: ' + [...new Set(report.lost)].join(', '));
    if (report.unlabeled.length) console.log('Заглушки в файле: ' + [...new Set(report.unlabeled)].join(', '));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
