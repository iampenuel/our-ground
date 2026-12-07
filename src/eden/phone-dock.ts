/** The phone controls operate the same microphone, player and transcript as the full panel. */
export function mountPhoneDock(host:HTMLElement,phone:MediaQueryList,open:()=>void,minimize:()=>void){
  const launcher=host.querySelector<HTMLButtonElement>('.eden-launch')!;
  const panel=host.querySelector<HTMLElement>('#eden-panel')!;
  const strip=host.querySelector<HTMLElement>('.eden-live-strip');
  const cue=host.querySelector<HTMLElement>('.eden-intro-cue')!;
  const more=document.createElement('div');more.className='phone-eden compact-call';more.hidden=true;
  more.innerHTML='<button type="button" data-dock-call>Open call</button><button type="button" data-dock-mute>Mute</button><button type="button" data-dock-end>End</button>';
  host.append(more);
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
  const label = host.querySelector<HTMLElement>('.eden-introduction')!;
  let frame = 0, lift = 0;

  function measure() {
    frame = 0;
    if (!phone.matches || !panel.hidden) {
      lift = 0;
      host.style.removeProperty('--phone-dock-lift');
      host.removeAttribute('data-compact-invitation');
      return;
    }
    const avatar = launcher.getBoundingClientRect();
    if (!avatar.width) return;
    const side = !more.hidden ? more : !label.hidden ? label : launcher;
    const row = side.getBoundingClientRect();
    const viewport = window.visualViewport;
    const top = (viewport?.offsetTop ?? 0) + 8;
    const restingBottom = avatar.bottom + lift;
    const bottom = Math.min(restingBottom, (viewport?.offsetTop ?? 0) + (viewport?.height ?? innerHeight) - 4);
    const height = Math.max(avatar.height, row.height);
    const controls: DOMRect[] = [], copy: DOMRect[] = [];
    const relevant = (box: DOMRect) => box.width && box.right > row.left - 6 && box.left < avatar.right + 6 && box.top < bottom + 6 && box.bottom > top;
    const app = document.getElementById('app');
    const actions = 'a, button, input, select, textarea, summary, label, nav, .phone-place, .maplibregl-ctrl-bottom-right, .og-hero-actions';
    const concealed = 'details:not([open]) > :not(summary), [hidden], [inert]';
    for (const element of app?.querySelectorAll(actions) ?? []) {
      if (element.closest(concealed)) continue;
      const box = element.getBoundingClientRect();
      if (relevant(box)) controls.push(box);
    }
    // Measure printed lines so the unoccupied end of a paragraph can still hold the portrait.
    const lines = document.createRange();
    for (const element of app?.querySelectorAll('p, h1, h2, h3, h4, .og-hero-values > div > span') ?? []) {
      if (element.closest(concealed) || !relevant(element.getBoundingClientRect())) continue;
      lines.selectNodeContents(element);
      for (const rect of lines.getClientRects()) if (relevant(rect)) copy.push(rect);
    }
    function clearBottom(left: number, obstacles: DOMRect[]) {
      let edge = bottom;
      for (const rect of obstacles) {
        if (rect.right > left - 6 && rect.top < edge + 6 && rect.bottom > edge - height - 6) edge = rect.top - 6;
      }
      return edge;
    }
    const descending = (a: DOMRect, b: DOMRect) => b.bottom - a.bottom;
    const obstacles = [...controls, ...copy].sort(descending);
    let edge = clearBottom(row.left, obstacles);
    const compact = side === label && edge - height < top;
    if (compact) edge = clearBottom(avatar.left, obstacles);
    // On very short screens prioritize reaching every control, including a minimized call.
    if (edge - height < top) edge = clearBottom(compact ? avatar.left : row.left, controls.sort(descending));
    host.toggleAttribute('data-compact-invitation', compact);
    lift = Math.max(0, Math.ceil(restingBottom - Math.max(edge, top + height)));
    host.style.setProperty('--phone-dock-lift', lift + 'px');
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(measure);}
  const changed=()=>{sync();schedule();};
  const observer = new ResizeObserver(schedule);
  const app = document.getElementById('app');
  if (app) observer.observe(app);
  observer.observe(label);
  observer.observe(more);
  phone.addEventListener('change',changed);
  window.addEventListener('scroll',schedule,{passive:true,capture:true});
  window.visualViewport?.addEventListener('resize',schedule);
  document.addEventListener('toggle',schedule,true);
  document.addEventListener('eden:presentation',changed);
  document.addEventListener('ourground:place-sheet',schedule);
  function placeOpened(){if(phone.matches&&!panel.hidden)minimize();schedule();}
  document.addEventListener('ourground:place-selected',placeOpened);
  changed();
  return {sync,dispose(){cancelAnimationFrame(frame);observer.disconnect();document.removeEventListener('toggle',schedule,true);phone.removeEventListener('change',changed);window.removeEventListener('scroll',schedule,true);window.visualViewport?.removeEventListener('resize',schedule);document.removeEventListener('eden:presentation',changed);document.removeEventListener('ourground:place-sheet',schedule);document.removeEventListener('ourground:place-selected',placeOpened);more.remove();}};
}
