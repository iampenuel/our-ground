import { authClient, isGoogleSignInConfigured, beginEmailLink } from './backend-client';
import { phoneLayout } from './phone-layout';

type Mode = 'signin' | 'register' | 'recover' | 'update';
const titles: Record<Mode,string> = {signin:'Sign in with email',register:'Create an account',recover:'Reset your password',update:'Choose a new password'};

export function emailAccountPanel(dialog:HTMLDialogElement, ready:boolean, signedIn:()=>Promise<void>, recovery=false) {
  const entry = dialog.querySelector<HTMLButtonElement>('[data-email-entry]')!;
  entry.disabled = !ready;
  const form = dialog.querySelector<HTMLFormElement>('[data-password-form]')!;
  const title=dialog.querySelector<HTMLElement>('h2')!;
  const mail=form.elements.namedItem('email') as HTMLInputElement;
  const password=form.elements.namedItem('password') as HTMLInputElement;
  const submit=form.querySelector<HTMLButtonElement>('[type=submit]')!;
  const reveal=form.querySelector<HTMLButtonElement>('[data-show-password]')!;
  const notice=dialog.querySelector<HTMLElement>('#dialogSignInStatus')!;
  let busy=false;
  const change=(mode:Mode)=>{
    form.dataset.mode=mode;form.hidden=false;dialog.dataset.emailMode=mode;title.textContent=titles[mode];notice.textContent='';
    password.value='';password.type='password';reveal.textContent='Show';reveal.setAttribute('aria-pressed','false');
    mail.disabled=mode==='update';mail.closest('label')!.hidden=mail.disabled;
    password.disabled=mode==='recover';form.querySelector<HTMLElement>('[data-password-field]')!.hidden=password.disabled;
    password.autocomplete=mode==='signin'?'current-password':'new-password';password.minLength=mode==='signin'?1:8;
    submit.textContent=mode==='recover'?'Send recovery email':mode==='update'?'Save password':mode==='register'?'Create account':'Sign in';
    form.querySelectorAll<HTMLElement>('[data-email-mode]').forEach(b=>b.hidden=mode!=='signin');
    title.focus({preventScroll:true});
  };
  const reset=()=>{form.reset();form.hidden=true;delete dialog.dataset.emailMode;title.textContent=phoneLayout().matches?'Welcome back':'Sign in';notice.textContent='';entry.focus({preventScroll:true});};
  entry.onclick=()=>change('signin');
  form.querySelectorAll<HTMLButtonElement>('[data-email-mode]').forEach(b=>b.onclick=()=>change(b.dataset.emailMode as Mode));
  form.querySelector<HTMLButtonElement>('[data-email-back]')!.onclick=reset;
  reveal.onclick=()=>{const show=password.type==='password';password.type=show?'text':'password';reveal.textContent=show?'Hide':'Show';reveal.setAttribute('aria-pressed',String(show));};
  form.onsubmit=async event=>{
    event.preventDefault();if(busy||!isGoogleSignInConfigured()||!form.reportValidity())return;
    busy=true;form.setAttribute('aria-busy','true');const mode=form.dataset.mode as Mode, address=mail.value.trim();
    form.querySelectorAll<HTMLButtonElement>('button').forEach(b=>b.disabled=true);notice.textContent='Please wait…';
    try {
      if(mode==='signin'||mode==='update'){
        const response=mode==='signin'?await authClient().auth.signInWithPassword({email:address,password:password.value}):await authClient().auth.updateUser({password:password.value});
        if(response.error)throw response.error;
        password.value='';await signedIn();return;
      }
      const session=await beginEmailLink(mode,address,password.value);
      password.value='';
      if(session){await signedIn();return;}
      notice.textContent=mode==='recover'?'If the address is eligible, a recovery link will arrive. Open it in this browser.':'Check your email for a confirmation link. Open it in this browser.';
    }catch(error){
      const status=(error as {status?:number}).status;
      notice.textContent=status===429?'Too many attempts. Please wait before trying again.':mode==='signin'?'Sign-in failed. Check your email and password, or reset your password.':mode==='update'?'Your password could not be updated. Try a different password or request a new link.':'The email request could not be completed. Please try again.';
    }finally{busy=false;form.removeAttribute('aria-busy');form.querySelectorAll<HTMLButtonElement>('button').forEach(b=>b.disabled=false);}
  };
  if(recovery)change('update');
}
