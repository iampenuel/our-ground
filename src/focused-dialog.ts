import 'virtual:homepage-preview.css';
import './focused-dialog.css';
import { homepagePreview } from '../shared/homepage-preview.ts';

let preview: HTMLElement | undefined;
export function showAccountPreview() {
  if (preview) return;
  preview = document.createElement('div');
  preview.className = 'account-entry';
  preview.innerHTML = homepagePreview + '<p class="entry-loading" role="status">Checking your account…</p>';
  document.body.append(preview);
  document.getElementById('app')!.hidden = true;
}

export function hideAccountPreview() {
  preview?.remove();
  preview = undefined;
  document.getElementById('app')!.hidden = false;
}

/** A native dialog owns focus and scrolling for its entire lifetime. */
export function focusedDialog(title: string, content: string, options: { entry?: boolean; onDismiss?: () => void } = {}) {
  const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const dialog = document.createElement('dialog');
  dialog.className = 'og-focused-dialog';
  if (options.entry) {
    showAccountPreview();
    preview!.querySelector<HTMLElement>('.entry-loading')!.hidden = true;
    dialog.classList.add('account-entry-dialog');
  }
  const id = 'dialog-' + crypto.randomUUID();
  dialog.setAttribute('aria-labelledby', id);
  dialog.innerHTML = `<p class="og-dialog-brand">Our Ground</p><h2 id="${id}" tabindex="-1">${title}</h2>${content}`;
  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector('h2')!.focus();

  function close() {
    if (!dialog.isConnected) return;
    dialog.close();
    dialog.remove();
    if (options.entry) hideAccountPreview();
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
