import './focused-dialog.css';
/** Native modal provides focus containment and inert background, including Eden. */
export function focusedDialog(title:string,content:string,onDismiss:()=>void=()=>{}) {
 const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
 const dialog=document.createElement('dialog');dialog.className='og-focused-dialog';
 const id='dialog-'+crypto.randomUUID();dialog.setAttribute('aria-labelledby',id);
 dialog.innerHTML=`<p class="og-dialog-brand">Our Ground</p><h2 id="${id}" tabindex="-1">${title}</h2>${content}`;
 const overflow=document.documentElement.style.overflow;document.documentElement.style.overflow='hidden';
 document.body.append(dialog);dialog.showModal();dialog.querySelector<HTMLElement>('h2')?.focus();
 let closed=false;
 const close=()=>{if(closed)return;closed=true;dialog.close();dialog.remove();document.documentElement.style.overflow=overflow;if(previous?.isConnected)previous.focus();};
 dialog.addEventListener('cancel',event=>{event.preventDefault();close();onDismiss();});
 return {dialog,close};
}
