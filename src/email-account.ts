import { authClient, isGoogleSignInConfigured, beginEmailLink, clearCompletedEmailRequest } from './backend-client';
import { emailSelfServiceEnabled } from '../shared/account-entry.ts';
import { phoneLayout } from './phone-layout';

type Mode = 'signin' | 'register' | 'recover' | 'confirm-code' | 'recovery-code' | 'update';
const titles: Record<Mode, string> = {
  signin: 'Sign in with email', register: 'Create an account', recover: 'Reset your password',
  'confirm-code': 'Confirm your email', 'recovery-code': 'Verify your recovery code', update: 'Choose a new password',
};
const actions: Record<Mode, string> = {
  signin: 'Sign in', register: 'Create account', recover: 'Send recovery email',
  'confirm-code': 'Confirm email', 'recovery-code': 'Verify code', update: 'Save password',
};

export function emailAccountPanel(dialog: HTMLDialogElement, ready: boolean, signedIn: () => Promise<void>, recovery = false) {
  const entry = dialog.querySelector<HTMLButtonElement>('[data-email-entry]')!;
  entry.disabled = !ready;
  const form = dialog.querySelector<HTMLFormElement>('[data-password-form]')!;
  const title = dialog.querySelector<HTMLElement>('h2')!;
  const mail = form.elements.namedItem('email') as HTMLInputElement;
  const password = form.elements.namedItem('password') as HTMLInputElement;
  const code = form.elements.namedItem('verification') as HTMLInputElement;
  const submit = form.querySelector<HTMLButtonElement>('[type=submit]')!;
  const reveal = form.querySelector<HTMLButtonElement>('[data-show-password]')!;
  const notice = dialog.querySelector<HTMLElement>('#dialogSignInStatus')!;
  let busy = false;
  const change = (mode: Mode) => {
    const verifying = mode === 'confirm-code' || mode === 'recovery-code';
    form.dataset.mode = mode;
    form.hidden = false;
    dialog.dataset.emailMode = mode;
    title.textContent = titles[mode];
    notice.textContent = '';
    password.value = '';
    password.type = 'password';
    reveal.textContent = 'Show';
    reveal.setAttribute('aria-pressed', 'false');
    mail.disabled = verifying || mode === 'update';
    mail.closest('label')!.hidden = mail.disabled;
    code.value = '';
    code.disabled = !verifying;
    code.closest('label')!.hidden = !verifying;
    password.disabled = verifying || mode === 'recover';
    form.querySelector<HTMLElement>('[data-password-field]')!.hidden = password.disabled;
    password.autocomplete = mode === 'signin' ? 'current-password' : 'new-password';
    password.minLength = mode === 'signin' ? 1 : 8;
    submit.textContent = actions[mode];
    form.querySelectorAll<HTMLElement>('[data-email-mode]').forEach(button => button.hidden = mode !== 'signin');
    if (verifying) code.focus({ preventScroll: true });
    else title.focus({ preventScroll: true });
  };
  const reset = () => {
    form.reset();
    form.hidden = true;
    delete dialog.dataset.emailMode;
    title.textContent = phoneLayout().matches ? 'Welcome back' : 'Sign in';
    notice.textContent = '';
    entry.focus({ preventScroll: true });
  };
  entry.onclick = () => change('signin');
  form.querySelectorAll<HTMLButtonElement>('[data-email-mode]').forEach(button => button.onclick = () => change(button.dataset.emailMode as Mode));
  form.querySelector<HTMLButtonElement>('[data-email-back]')!.onclick = reset;
  reveal.onclick = () => {
    const show = password.type === 'password';
    password.type = show ? 'text' : 'password';
    reveal.textContent = show ? 'Hide' : 'Show';
    reveal.setAttribute('aria-pressed', String(show));
  };
  form.onsubmit = async event => {
    event.preventDefault();
    if (busy || !isGoogleSignInConfigured() || !form.reportValidity()) return;
    busy = true;
    form.setAttribute('aria-busy', 'true');
    const mode = form.dataset.mode as Mode;
    const address = mail.value.trim();
    form.querySelectorAll<HTMLButtonElement>('button').forEach(button => button.disabled = true);
    notice.textContent = 'Please wait…';
    try {
      if (mode === 'confirm-code' || mode === 'recovery-code') {
        const { data, error } = await authClient().auth.verifyOtp({
          email: address, token: code.value.trim(), type: mode === 'recovery-code' ? 'recovery' : 'signup',
        });
        if (error || !data.session || !data.user?.email_confirmed_at || data.user.email?.toLowerCase() !== address.toLowerCase()) {
          throw error ?? Error('Verification failed');
        }
        code.value = '';
        clearCompletedEmailRequest();
        if (mode === 'recovery-code') change('update');
        else await signedIn();
        return;
      }
      if (mode === 'signin' || mode === 'update') {
        const result = mode === 'signin'
          ? await authClient().auth.signInWithPassword({ email: address, password: password.value })
          : await authClient().auth.updateUser({ password: password.value });
        if (result.error) throw result.error;
        password.value = '';
        await signedIn();
        return;
      }
      const session = await beginEmailLink(mode, address, password.value);
      password.value = '';
      if (session) { await signedIn(); return; }
      change(mode === 'recover' ? 'recovery-code' : 'confirm-code');
      notice.textContent = mode === 'recover'
        ? 'If the address is eligible, a recovery code will arrive. Enter it here.'
        : 'Check your email for a confirmation code. Enter it here.';
    } catch (error) {
      const messages: Partial<Record<Mode, string>> = {
        signin: emailSelfServiceEnabled ? 'Sign-in failed. Check your email and password, or reset your password.' : 'Sign-in failed. Check your email and password.',
        update: 'Your password could not be updated. Try a different password or request a new code.',
        'confirm-code': 'That code could not be verified. Check the code or request another.',
        'recovery-code': 'That code could not be verified. Check the code or request another.',
      };
      notice.textContent = (error as { status?: number }).status === 429
        ? 'Too many attempts. Please wait before trying again.'
        : messages[mode] ?? 'The email request could not be completed. Please try again.';
    } finally {
      busy = false;
      form.removeAttribute('aria-busy');
      form.querySelectorAll<HTMLButtonElement>('button').forEach(button => button.disabled = false);
    }
  };
  if (recovery) change('update');
}
