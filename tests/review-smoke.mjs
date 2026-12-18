// Выполняется в браузере на временном экране pilot-smoke.
export async function checkReview() {
  const waitFor = async (probe, reason) => {
    const end = Date.now() + 6_000;
    while (Date.now() < end) {
      const result = probe();
      if (result) return result;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    throw new Error(reason);
  };
  const button = '[data-dais-variant="test.save"] button';
  const color = el => getComputedStyle(el).backgroundColor;
  const original = document.querySelector(button);
  const initial = color(original);
  document.querySelector('.tools-trigger').click();
  const review = [...document.querySelectorAll('.tools-action')].find(el => el.textContent.includes('Режим правок'));
  review.click();
  const controls = await waitFor(() => document.querySelector('.review-dialog iframe')
    ?.contentDocument?.querySelector('pravki-ui')?.shadowRoot, 'Редактор не открылся');
  const copy = controls.ownerDocument.querySelector(button);
  const label = copy.querySelector('[data-pv-ce]');
  if (!label) throw new Error('Вместо подписи редактируется кнопка целиком');
  copy.click();
  const select = controls.querySelector('.variants select');
  select.value = 'secondary';
  select.dispatchEvent(new Event('change', { bubbles: true }));
  await waitFor(() => color(copy) !== initial && color(copy) === color(original), 'В снимке осталась старая заливка кнопки');
  controls.getElementById('undo').click();
  await waitFor(() => color(copy) === initial && controls.getElementById('cnt').textContent === '0', 'Отмена не вернула кнопку');
  controls.getElementById('redo').click();
  controls.getElementById('list').click();
  const list = controls.getElementById('items').textContent;
  if (!list.includes('test.save') || !list.includes('view=secondary')) throw new Error('В списке нет варианта кнопки');
  controls.getElementById('exit').click();
  await waitFor(() => !document.querySelector('.review-dialog') && color(original) === initial, 'После выхода изменился оригинал');
}
