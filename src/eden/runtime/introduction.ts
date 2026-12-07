import {phoneLayout} from '../../phone-layout.ts';
type IntroductionOptions={homepage?:boolean;launcher?:HTMLElement;reducedMotion?:boolean};

/** A dismissed phone invitation stays dismissed for this tab. */
export function mountEdenIntroduction(card:HTMLElement,dismissButton:HTMLButtonElement,options:IntroductionOptions={}){
  let dismissed=false,open=false,disposed=false,allowed=options.homepage??true;
  const phone=typeof window!=='undefined'&&typeof window.matchMedia==='function'&&phoneLayout().matches;
  if(phone)try{dismissed=sessionStorage.getItem('og.eden.intro-dismissed')==='1';}catch{/* Optional tab storage. */}
  const render=()=>{card.hidden=disposed||dismissed||open||!allowed;};
  const onDismiss=(event:Event)=>{event.stopPropagation();dismissed=true;if(phone)try{sessionStorage.setItem('og.eden.intro-dismissed','1');}catch{/* Optional. */}render();};
  dismissButton.addEventListener('click',onDismiss);
  render();
  const animations:Animation[]=[];
  if(allowed&&!options.reducedMotion&&options.launcher&&typeof options.launcher.animate==='function'){
    const frames=[{transform:'translateX(14px)',opacity:0},{transform:'translateX(0)',opacity:1}];
    animations.push(options.launcher.animate(frames,{duration:300,easing:'cubic-bezier(.2,.7,.3,1)'}));
    animations.push(card.animate(frames,{duration:180,delay:160,easing:'cubic-bezier(.2,.7,.3,1)',fill:'backwards'}));
  }
  const temporarilyHide=()=>{open=true;render();};
  return {
    temporarilyHide,hide:temporarilyHide,dismiss:temporarilyHide,collapse:temporarilyHide,
    restore(){open=false;render();},
    setPageAllowed(value:boolean){allowed=value;render();},
    dispose(){if(disposed)return;disposed=true;render();dismissButton.removeEventListener('click',onDismiss);for(const animation of animations)animation.cancel();},
  };
}
