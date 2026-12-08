/** The phone controls operate the same microphone, player and transcript as the full panel. */
export function mountPhoneDock(host:HTMLElement,phone:MediaQueryList,open:()=>void,minimize:()=>void){
  const launcher=host.querySelector<HTMLButtonElement>('.eden-launch')!;
  const panel=host.querySelector<HTMLElement>('#eden-panel')!;
  const strip=host.querySelector<HTMLElement>('.eden-live-strip');
  const cue=host.querySelector<HTMLElement>('.eden-intro-cue')!;
  const more=document.createElement('div');more.className='phone-eden compact-call';more.hidden=true;
  more.innerHTML='<button type="button" data-dock-call>Open call</button><button type="button" data-dock-mute>Mute</button><button type="button" data-dock-end>End</button>';
  const label = host.querySelector<HTMLElement>('.eden-introduction')!;
  const dock = document.createElement('div');
  dock.className = 'eden-corner';
  launcher.before(dock);
  dock.append(launcher, label, more);
  const returnChat=document.createElement('button');returnChat.type='button';returnChat.className='phone-eden call-back';returnChat.textContent='Back to chat';strip?.append(returnChat);
  const backToCall=document.createElement('button');backToCall.type='button';backToCall.className='phone-eden call-return';backToCall.textContent='Return to call';backToCall.hidden=true;strip?.prepend(backToCall);
  const btn=(s:string)=>host.querySelector<HTMLButtonElement>(s);
  const restoreCall=()=>{host.dataset.surface='call';if(panel.hidden)open();sync();};
  more.querySelector<HTMLButtonElement>('[data-dock-call]')!.onclick=restoreCall;
  more.querySelector<HTMLButtonElement>('[data-dock-mute]')!.onclick=()=>btn('[data-live-mute]')?.click();
  more.querySelector<HTMLButtonElement>('[data-dock-end]')!.onclick=()=>{btn('[data-live-end]')?.click();launcher.focus({preventScroll:true});};
  returnChat.onclick=()=>{host.dataset.surface='chat';sync();btn('[data-minimize]')?.focus();};
  backToCall.onclick=restoreCall;
  const oldCue=cue.textContent;
  const heading=host.querySelector<HTMLElement>('.eden-heading > span')!;
  const oldHeading=heading.textContent;
  function sync(){
    if(host.dataset.surface==='call'&&!strip)delete host.dataset.surface;
    const active=Boolean(strip?.querySelector('[data-live-actions]:not([hidden])'));
    const consent=Boolean(strip?.querySelector('[data-live-consent]:not([hidden])'));
    const callView=host.dataset.surface==='call';
    more.hidden=!phone.matches||!panel.hidden||!active;
    backToCall.hidden=!phone.matches||callView||!active&&!consent;
    more.querySelector('[data-dock-mute]')!.textContent=btn('[data-live-mute]')?.textContent||'Mute';
    more.querySelector('[data-dock-mute]')!.setAttribute('aria-pressed',btn('[data-live-mute]')?.getAttribute('aria-pressed')||'false');
    launcher.setAttribute('aria-label',active&&phone.matches?'Open Eden · call active':'Chat with Eden');
    launcher.classList.toggle('call-active',active&&phone.matches);
    const invitationText = phone.matches ? 'Chat with Eden' : oldCue;
    if (cue.textContent !== invitationText) cue.textContent = invitationText;
    heading.textContent=phone.matches?(callView?'Voice call':active?'Call active':'Chat with Eden'):oldHeading;
  }
  // The dock belongs to the viewport. If its footprint meets foreground content,
  // the page gets a shorter scrollport; the fixed control itself never moves.
  const app = document.getElementById('app');
  let frame = 0, mobileScrollTop = 0;
  // Both the phone scrollport and a late-mounted desktop page can miss native
  // restoration. Keep a coordinate on the entry alongside existing route state.
  const savedTop:unknown = history.state?.ogPublicScrollTop;
  let pendingTop = typeof savedTop === 'number' && Number.isFinite(savedTop) && savedTop > 0 ? savedTop : 0;
  let mountedPath = location.pathname;
  function rememberScroll() {
    if (!app || mountedPath !== location.pathname || pendingTop) return;
    const top = app.hasAttribute('data-eden-scrollport') ? app.scrollTop : window.scrollY;
    if (history.state?.ogPublicScrollTop !== top) {
      history.replaceState({...history.state, ogPublicScrollTop:top}, '');
    }
  }
  function cancelRestore(){ pendingTop = 0; }
  function restoreScroll(scroller:Element|null){
    if (!scroller || !pendingTop || scroller.scrollHeight <= scroller.clientHeight) return;
    scroller.scrollTo({top:pendingTop,behavior:'instant'});
    if (Math.abs(scroller.scrollTop - pendingTop) < 1) pendingTop = 0;
  }
  function measure() {
    frame = 0;
    if (!app) return;
    if (!phone.matches) {
      if (app.hasAttribute('data-eden-scrollport')) {
        app.removeAttribute('data-eden-scrollport');
        app.removeAttribute('data-eden-clearance');
        window.scrollTo({top:mobileScrollTop,behavior:'instant'});
      }
      restoreScroll(document.scrollingElement);
      return;
    }
    if (!app.hasAttribute('data-eden-scrollport')) {
      const previous = window.scrollY;
      app.setAttribute('data-eden-scrollport', '');
      app.scrollTop = previous;
    }
    restoreScroll(app);
    mobileScrollTop = app.scrollTop;
    const viewport = window.visualViewport;
    const bottomInset = viewport ? Math.max(0, innerHeight - viewport.offsetTop - viewport.height) : 0;
    const rightInset = viewport ? Math.max(0, innerWidth - viewport.offsetLeft - viewport.width) : 0;
    host.style.setProperty('--eden-visible-bottom', bottomInset + 'px');
    host.style.setProperty('--eden-visible-right', rightInset + 'px');
    app.style.setProperty('--eden-visible-bottom', bottomInset + 'px');
    if (!panel.hidden) { app.removeAttribute('data-eden-clearance'); return; }

    const area = dock.getBoundingClientRect();
    const overlaps = (box:DOMRect) => box.width && box.height && box.right > area.left - 6
      && box.left < area.right + 6 && box.top < area.bottom + 6 && box.bottom > area.top - 6;
    const targets = 'a,button,input,textarea,select,summary,label,h1,h2,h3,h4,p,.og-hero-values > div > span,.phone-place,.maplibregl-ctrl-attrib';
    const lines = document.createRange();
    let reserve = !more.hidden || (!label.hidden && label.getClientRects().length > 0);
    if (!reserve) for (const element of app.querySelectorAll(targets)) {
      if (element.closest('details:not([open]) > :not(summary),[hidden],[inert]') || !overlaps(element.getBoundingClientRect())) continue;
      if (element.matches('p,h1,h2,h3,h4,.og-hero-values > div > span')) {
        lines.selectNodeContents(element);
        if (![...lines.getClientRects()].some(overlaps)) continue;
      }
      reserve = true;
      break;
    }
    app.toggleAttribute('data-eden-clearance', reserve);
  }
  function schedule(){ if (!frame) frame = requestAnimationFrame(measure); }
  function changed(){ sync(); schedule(); }
  function placeOpened(){ if(phone.matches && !panel.hidden) minimize(); schedule(); }
  const resize = new ResizeObserver(schedule);
  resize.observe(dock);
  let content:Element|null=null;
  function observeContent(){
    if (mountedPath !== location.pathname) cancelRestore();
    mountedPath = location.pathname;
    if(content) resize.unobserve(content);
    content=app?.firstElementChild??null;
    if(content) resize.observe(content);
    schedule();
  }
  const mounts=new MutationObserver(observeContent);
  if(app){resize.observe(app);mounts.observe(app,{childList:true});app.addEventListener('load',schedule,true);observeContent();}
  app?.addEventListener('scrollend',rememberScroll);
  document.addEventListener('scrollend',rememberScroll);
  for (const type of ['pointerdown','touchstart','wheel','keydown']) app?.addEventListener(type,cancelRestore,{passive:true,capture:true});
  // WebKit can expose the incoming entry during the outgoing pagehide.
  app?.addEventListener('click',rememberScroll,true);
  phone.addEventListener('change',changed);
  document.addEventListener('scroll',schedule,{passive:true,capture:true});
  window.addEventListener('resize',schedule);
  window.visualViewport?.addEventListener('resize',schedule);
  window.visualViewport?.addEventListener('scroll',schedule);
  document.addEventListener('toggle',schedule,true);
  document.addEventListener('eden:presentation',changed);
  document.addEventListener('ourground:place-sheet',schedule);
  document.addEventListener('ourground:place-selected',placeOpened);
  changed();
  return {sync,dispose(){
    cancelAnimationFrame(frame);mounts.disconnect();resize.disconnect();app?.removeEventListener('load',schedule,true);
    app?.removeEventListener('scrollend',rememberScroll);
    document.removeEventListener('scrollend',rememberScroll);
    for (const type of ['pointerdown','touchstart','wheel','keydown']) app?.removeEventListener(type,cancelRestore,true);
    app?.removeEventListener('click',rememberScroll,true);
    phone.removeEventListener('change',changed);
    document.removeEventListener('scroll',schedule,true);
    window.removeEventListener('resize',schedule);
    window.visualViewport?.removeEventListener('resize',schedule);
    window.visualViewport?.removeEventListener('scroll',schedule);
    document.removeEventListener('toggle',schedule,true);
    document.removeEventListener('eden:presentation',changed);
    document.removeEventListener('ourground:place-sheet',schedule);
    document.removeEventListener('ourground:place-selected',placeOpened);
    app?.removeAttribute('data-eden-clearance');app?.removeAttribute('data-eden-scrollport');
    app?.style.removeProperty('--eden-visible-bottom');
    dock.before(launcher,label);dock.remove();
  }};
}
