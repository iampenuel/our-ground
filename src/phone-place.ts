import type {SupportMap} from './maplibre-support-map';
import {phoneLayout} from './phone-layout';

/** The map summary reuses the published card's vetted text and contact actions. */
export function mountPhonePlace(root:HTMLElement,map:()=>SupportMap|null,backToList:()=>void){
  const phone=phoneLayout();
  const canvas=root.querySelector<HTMLElement>('#supportMap')!;
  const sheet=document.createElement('section');sheet.className='phone-place';sheet.hidden=true;sheet.setAttribute('aria-labelledby','phone-place-name');
  sheet.innerHTML='<div class="place-heading"><div><small data-place-category></small><h3 id="phone-place-name"></h3></div><button type="button" data-place-close aria-label="Dismiss selected place">×</button></div><p data-place-address></p><div data-place-extra hidden><p data-place-distance></p><p data-place-summary></p><div class="support-card-actions"></div><button type="button" data-place-list>View listing in results</button></div><button type="button" data-place-expand aria-expanded="false" aria-controls="phone-place-extra">Show details</button>';
  canvas.insertAdjacentElement('afterend',sheet);
  const el=<T extends HTMLElement=HTMLElement>(s:string)=>sheet.querySelector<T>(s)!;
  const extra=el('[data-place-extra]'),expand=el('[data-place-expand]');extra.id='phone-place-extra';
  let key:string|null=null,visible=false,lastPadding=-1,lastPhonePadding=0,lastMap:SupportMap|null=null;
  let attribution:HTMLElement|null=null;
  const onMap=()=>phone.matches&&canvas.closest<HTMLElement>('#supportMapFrame')?.hidden===false&&!canvas.hidden;
  function measure(){
    const credit=canvas.querySelector<HTMLElement>('.maplibregl-ctrl-attrib');
    if(credit!==attribution){
      if(attribution)resize.unobserve(attribution);
      attribution=credit;
      if(credit)resize.observe(credit);
    }
    if(phone.matches&&credit)sheet.style.setProperty('--place-credit-height',Math.ceil(credit.getBoundingClientRect().height)+'px');
    const area=canvas.getBoundingClientRect();
    const padding=sheet.hidden?0:Math.max(0,Math.min(Math.floor(area.height*.68),Math.ceil(area.bottom-sheet.getBoundingClientRect().top+6)));
    const current=map();
    if(padding!==lastPadding||current!==lastMap){lastPadding=padding;lastMap=current;if(current&&(phone.matches||lastPhonePadding))current.setSheetPadding?.(padding,key);lastPhonePadding=padding;document.dispatchEvent(new Event('ourground:place-sheet'));}
  }
  function show(){
    sheet.hidden=!(key&&visible&&onMap()&&!document.body.classList.contains('eden-assistant-open'));
    measure();
  }
  function expanded(value:boolean){
    extra.hidden=!value;expand.textContent=value?'Show less':'Show details';expand.setAttribute('aria-expanded',String(value));measure();
  }
  function select(next:string|null,explicit=false){
    if(next!==key){expanded(false);visible=Boolean(next);key=next;}
    if(explicit){visible=true;document.dispatchEvent(new Event('ourground:place-selected'));}
    const card=next?Array.from(root.querySelectorAll<HTMLElement>('[data-card-key]')).find(c=>c.dataset.cardKey===next):undefined;
    if(!card){sheet.hidden=true;measure();return;}
    const copy=(source:string,target:string)=>{el(target).textContent=card.querySelector(source)?.textContent??'';};
    copy('.discovery-select > span:not([class])','#phone-place-name');copy('.result-category','[data-place-category]');
    copy('.support-card-address','[data-place-address]');copy('.support-card-distance','[data-place-distance]');
    copy('.support-card-summary','[data-place-summary]');
    el('.support-card-actions').replaceChildren(...Array.from(card.querySelectorAll('.support-card-actions a'),a=>a.cloneNode(true)));
    show();
  }
  el('[data-place-close]').onclick=()=>{visible=false;show();const pin=Array.from(canvas.querySelectorAll<HTMLButtonElement>('[data-eden-map-key]')).find(p=>p.dataset.edenMapKey===key);(pin??root.querySelector<HTMLElement>('#mapTitle'))?.focus({preventScroll:true});};
  expand.onclick=()=>expanded(Boolean(extra.hidden));el('[data-place-list]').onclick=backToList;
  const resize=new ResizeObserver(measure);resize.observe(sheet);resize.observe(canvas);
  document.addEventListener('eden:presentation',show);phone.addEventListener('change',show);
  return {select,update:show,dispose(){resize.disconnect();phone.removeEventListener('change',show);document.removeEventListener('eden:presentation',show);sheet.remove();}};
}
