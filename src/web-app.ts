import './web-app.css';
import { phoneLayout, phoneQuery } from './phone-layout';
/** No service worker: network access and server-side age/session checks remain required. */
export function initializeWebApp() {
  const phone = phoneLayout();
  const app = document.getElementById('app')!;
  const updateChrome = () => {
    const photo = Boolean(document.querySelector('.og-home,.account-entry:has(#dialogGoogle)')) ||
      (!app.childElementCount && document.documentElement.hasAttribute('data-photo-page'));
    document.documentElement.toggleAttribute('data-photo-page', photo);
    let theme = document.querySelector<HTMLMetaElement>('meta[data-photo-theme]');
    if (photo && !theme) {
      theme = document.createElement('meta');
      theme.name = 'theme-color'; theme.content = '#202222'; theme.media = phoneQuery; theme.dataset.photoTheme = '';
      document.head.prepend(theme);
    } else if (!photo) theme?.remove();
    const statusBar = document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (photo && phone.matches && !statusBar) {
      const meta = document.createElement('meta');
      meta.name = 'apple-mobile-web-app-status-bar-style'; meta.content = 'black-translucent'; document.head.append(meta);
    } else if (!photo || !phone.matches) statusBar?.remove();
  };
  updateChrome();
  const routeObserver = new MutationObserver(updateChrome);
  routeObserver.observe(app,{childList:true});
  routeObserver.observe(document.body,{childList:true});
  phone.addEventListener('change',updateChrome);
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
