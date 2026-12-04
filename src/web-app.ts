import './web-app.css';
/** No service worker: network access and server-side age/session checks remain required. */
export function initializeWebApp() {
  const status = document.createElement('p');
  status.className = 'og-connection-state';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.hidden = navigator.onLine;
  status.textContent = 'Connection unavailable. Our Ground needs internet access for current resources, accounts, and Eden. Reconnect and try again.';
  document.body.append(status);
  window.addEventListener('offline', () => { status.hidden = false; });
  window.addEventListener('online', () => { status.hidden = true; });
}
export const installationGuide = `<details class="og-install-guide"><summary>Add Our Ground to your Home Screen</summary><p>On iPhone, open Our Ground in Safari, tap Share, then Add to Home Screen. If shown, keep Open as Web App enabled and tap Add. On supported desktop and Android browsers, use the browser’s install option.</p><p>The app uses this website and needs an internet connection. Age confirmation and sign-in still apply. Notifications stay inside My Account; this version does not request push permission.</p></details>`;
