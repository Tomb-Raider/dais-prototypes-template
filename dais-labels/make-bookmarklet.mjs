#!/usr/bin/env node
/*
 * Собирает закладку из copy-for-pixso.js: сжимает код и кладёт ссылку javascript:
 * на страницу «Закладка Скопировать для Pixso.html», её перетаскивают на панель
 * закладок браузера. Запуск из корня шаблона: node dais-labels/make-bookmarklet.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(HERE, '..', 'package.json'));
const esbuild = require('esbuild');

const src = fs.readFileSync(path.join(HERE, 'copy-for-pixso.js'), 'utf8');
const min = esbuild.transformSync(src, { minify: true, target: 'es2017', charset: 'utf8' }).code.trim();
const href = 'javascript:' + encodeURIComponent(min);

const page = `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Скопировать для Pixso</title>
<style>
  body { margin: 0; padding: 48px 16px; background: #fff; color: #080808; font: 16px/24px "SB Sans Text", -apple-system, "Segoe UI", Roboto, sans-serif; }
  main { max-width: 560px; margin: 0 auto; }
  h1 { font-size: 28px; line-height: 36px; margin: 0 0 16px; font-weight: 600; }
  p, li { color: rgba(8, 8, 8, .72); }
  a.bm { display: inline-block; margin: 16px 0 24px; padding: 10px 20px; border-radius: 8px; background: #1F9EEB; color: #fff; text-decoration: none; cursor: grab; }
  ol { padding-left: 20px; }
  small { color: rgba(8, 8, 8, .48); }
</style>
</head>
<body>
<main>
  <h1>Скопировать для Pixso</h1>
  <p>Закладка снимает открытую страницу на DAIS в JSON для плагина «Экран из JSON»</p>
  <a class="bm" href="${href}">Скопировать для Pixso</a>
  <ol>
    <li>Перетащите синюю кнопку на панель закладок</li>
    <li>Откройте прототип, собранный на DAIS с метками</li>
    <li>Нажмите закладку, JSON окажется в буфере обмена</li>
    <li>В Pixso в плагине «Экран из JSON» вставьте его и нажмите «Собрать экран»</li>
  </ol>
  <p>Страница никуда не отправляется, всё происходит в вашем браузере</p>
  <small>Сборка ${new Date().toISOString().slice(0, 10)}, код ${Math.round(min.length / 1024)} КБ</small>
</main>
</body>
</html>
`;
const out = path.join(HERE, 'Закладка Скопировать для Pixso.html');
fs.writeFileSync(out, page);
console.log('закладка ' + Math.round(href.length / 1024) + ' КБ в ссылке: ' + path.basename(out));
