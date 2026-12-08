import {phoneLayout} from '../../phone-layout.ts';

type IntroductionOptions = { homepage?: boolean; launcher?: HTMLElement; reducedMotion?: boolean };
const dismissedKey = 'og.eden.intro-dismissed';
const shownKey = 'og.eden.intro-shown';

function readFlag(storage: 'localStorage' | 'sessionStorage', key: string) {
  try { return window[storage].getItem(key) === '1'; } catch { return false; }
}

function setFlag(storage: 'localStorage' | 'sessionStorage', key: string) {
  try { window[storage].setItem(key, '1'); } catch { /* In-memory state still works. */ }
}

/** The phone offers help once on Home. Remember explicit engagement or dismissal on this device. */
export function mountEdenIntroduction(card: HTMLElement, dismissButton: HTMLButtonElement, options: IntroductionOptions = {}) {
  const phone = typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? phoneLayout() : undefined;
  let allowed = options.homepage ?? true;
  let open = false, disposed = false, dismissed = false, presentedHere = false;
  let familiar = readFlag('localStorage', dismissedKey) || readFlag('sessionStorage', dismissedKey);
  let presentedInTab = readFlag('sessionStorage', shownKey);

  function render() {
    const onPhone = phone?.matches === true;
    card.hidden = disposed || dismissed || open || !allowed || (onPhone && (familiar || (presentedInTab && !presentedHere)));
    if (onPhone && !card.hidden && !presentedHere) {
      presentedHere = presentedInTab = true;
      setFlag('sessionStorage', shownKey);
    }
  }

  function remember() {
    if (!phone?.matches || familiar) return;
    familiar = true;
    setFlag('localStorage', dismissedKey);
    setFlag('sessionStorage', dismissedKey);
  }

  function onDismiss(event: Event) {
    event.stopPropagation();
    dismissed = true;
    remember();
    render();
    if (phone?.matches) options.launcher?.focus({preventScroll: true});
  }

  dismissButton.addEventListener('click', onDismiss);
  phone?.addEventListener('change', render);
  render();
  const animations: Animation[] = [];
  if (allowed && !phone?.matches && !options.reducedMotion && options.launcher && typeof options.launcher.animate === 'function') {
    const frames = [{transform:'translateX(14px)',opacity:0},{transform:'translateX(0)',opacity:1}];
    animations.push(options.launcher.animate(frames,{duration:300,easing:'cubic-bezier(.2,.7,.3,1)'}));
    if (!card.hidden) animations.push(card.animate(frames,{duration:180,delay:160,easing:'cubic-bezier(.2,.7,.3,1)',fill:'backwards'}));
  }
  const temporarilyHide = () => { open = true; render(); };
  return {
    engage() { remember(); temporarilyHide(); },
    temporarilyHide, hide:temporarilyHide, dismiss:temporarilyHide, collapse:temporarilyHide,
    restore() { open = false; render(); },
    setPageAllowed(value: boolean) { if (!value) presentedHere = false; allowed = value; render(); },
    dispose() {
      if (disposed) return;
      disposed = true;
      render();
      phone?.removeEventListener('change', render);
      dismissButton.removeEventListener('click', onDismiss);
      for (const animation of animations) animation.cancel();
    },
  };
}
