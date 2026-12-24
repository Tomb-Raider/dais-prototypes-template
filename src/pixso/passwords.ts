const passwords = new WeakSet<HTMLInputElement>();

// Глазок меняет type на text. До первого экспорта запоминаем только сами поля, без значений.
export function watchPasswordFields() {
  const observer = new MutationObserver(changes => {
    for (const { target, oldValue } of changes) {
      if (target instanceof HTMLInputElement && oldValue?.toLowerCase() === 'password') {
        passwords.add(target);
      }
    }
  });
  observer.observe(document.body, { subtree: true, attributeFilter: ['type'], attributeOldValue: true });
  return () => observer.disconnect();
}

export function isPasswordField(input: HTMLInputElement | HTMLTextAreaElement) {
  return input.type === 'password' || /password/i.test(input.autocomplete) ||
    (input instanceof HTMLInputElement && passwords.has(input));
}
