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
    cue.textContent=phone.matches?'Tap to chat':oldCue;
    heading.textContent=phone.matches?(callView?'Voice call':active?'Call active':'Chat with Eden'):oldHeading;
  }
  // Reserve space only while actionable content overlaps the compact dock.
  let frame=0;
  function measure(){
    frame=0;
    if(!phone.matches||!panel.hidden){host.style.removeProperty('--phone-dock-lift');return;}
    const viewport=window.visualViewport;
    const bottom=(viewport?.offsetTop??0)+(viewport?.height??innerHeight);
    const obstacles=document.querySelectorAll<HTMLElement>('.phone-place:not([hidden]),.og-hero-actions,.maplibregl-ctrl-bottom-right');
    let lift=0;
    for(const element of obstacles){
      const box=element.getBoundingClientRect();
      if(box.width&&box.right>innerWidth-78&&box.top<bottom-8&&box.bottom>bottom-80)lift=Math.max(lift,bottom-box.top+4);
    }
    host.style.setProperty('--phone-dock-lift',Math.ceil(Math.min(lift,Math.max(0,bottom-75)))+'px');
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(measure);}
  const changed=()=>{sync();schedule();};
  phone.addEventListener('change',changed);window.addEventListener('scroll',schedule,{passive:true,capture:true});
  window.visualViewport?.addEventListener('resize',schedule);document.addEventListener('eden:presentation',changed);document.addEventListener('ourground:place-sheet',schedule);
  function placeOpened(){if(phone.matches&&!panel.hidden)minimize();schedule();}
  document.addEventListener('ourground:place-selected',placeOpened);
  changed();
  return {sync,dispose(){cancelAnimationFrame(frame);phone.removeEventListener('change',changed);window.removeEventListener('scroll',schedule,true);window.visualViewport?.removeEventListener('resize',schedule);document.removeEventListener('eden:presentation',changed);document.removeEventListener('ourground:place-sheet',schedule);document.removeEventListener('ourground:place-selected',placeOpened);more.remove();}};
}
