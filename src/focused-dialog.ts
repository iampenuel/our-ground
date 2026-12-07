import 'virtual:homepage-preview.css';
import './focused-dialog.css';
import { accountEntry, accountEntryPanel } from '../shared/account-entry.ts';

export function showAccountPreview() {
  let preview = document.querySelector<HTMLElement>('.account-entry');
  if (!preview) {
    document.body.insertAdjacentHTML('beforeend', accountEntry());
    preview = document.querySelector<HTMLElement>('.account-entry')!;
  }
  document.getElementById('app')!.hidden = true;
  return preview;
}

export function hideAccountPreview() {
  const preview = document.querySelector('.account-entry');
  const restoreFocus = preview?.contains(document.activeElement);
  preview?.remove();
  document.getElementById('app')!.hidden = false;
  if (restoreFocus) document.getElementById('main')?.focus({preventScroll:true});
}

// Enhance the parser-created panel in place. Opening the top layer is synchronous.
export function signInDialog(onDismiss: () => void) {
  const preview = showAccountPreview();
  if (!preview.querySelector('dialog')) preview.insertAdjacentHTML('beforeend', accountEntryPanel());
  const dialog = preview.querySelector<HTMLDialogElement>('dialog')!;
  if (!dialog.matches(':modal')) {
    dialog.close();
    dialog.showModal();
    dialog.querySelector<HTMLElement>('h2')!.focus({preventScroll:true});
  }
  dialog.oncancel = event => { event.preventDefault(); onDismiss(); };
  return dialog;
}

export function focusedDialog(title: string, content: string, options: { entry?: boolean; onDismiss?: () => void } = {}) {
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const dialog = document.createElement('dialog');
  dialog.className = 'og-focused-dialog';
  const container = options.entry ? showAccountPreview() : document.body;
  if (options.entry) {
    container.querySelector('dialog')?.remove();
    dialog.classList.add('account-entry-dialog');
  }
  const id = 'dialog-' + crypto.randomUUID();
  dialog.setAttribute('aria-labelledby', id);
  dialog.innerHTML = `<p class="og-dialog-brand">Our Ground</p><h2 id="${id}" tabindex="-1">${title}</h2>${content}`;
  container.append(dialog);
  dialog.showModal();
  dialog.querySelector('h2')!.focus({preventScroll:true});

  function close() {
    if (!dialog.isConnected) return;
    dialog.close();
    dialog.remove();
    if (options.entry) return;
    const target = previous?.isConnected && previous !== document.body ? previous : document.getElementById('main');
    target?.focus({preventScroll:true});
  }
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (options.onDismiss) options.onDismiss();
    else close();
  });
  return { dialog, close };
}
