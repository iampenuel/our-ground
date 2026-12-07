import { mountOpportunityWorkspace } from './opportunity-workspace';
import { signInDialog, hideAccountPreview } from './focused-dialog';
import { emailAccountPanel } from './email-account';
import { phoneLayout } from './phone-layout';
import { phoneEntryExplanation, entryExplanation } from '../shared/account-entry.ts';
import { renderPersonalAccount, clearPersonalAccount } from './personal-account';
import { validateAccountIntent, type AccountIntent } from '../shared/account-intent.ts';
import { queuedAccountIntent } from './personal-saves';
import type { PersonalAccount } from '../shared/personal-account.ts';
import type { V2Features } from '../shared/v2-release.ts';
import './styles.css';
import './account.css';
import { photograph, initializePhotographs } from './photography';
import { arrow, element, header, escapeHtml as esc } from './ui';
import { footer } from './navigation';
import { apiRequest, BackendError } from './api-client';
import { authClient, finishAuthCallback, isSignInConfigured, requestEmailCode, verifyEmailCode, signOutAccount, onSessionChange, isGoogleSignInConfigured, signInWithGoogle } from './backend-client';
import { claimCards, listingCards, revisionCards } from './organization-ui';
import type { OrganizationAccount } from '../shared/organization-accounts';

// Scrub callback credentials before rendering images or account content.
const callbackCompletion=finishAuthCallback();
let initializing = true;
document.title = 'My Account — Our Ground';
element<HTMLDivElement>('#app').innerHTML = `<div class="page-shell">${header('account')}
  <main class="account-main og-container" id="main" tabindex="-1">
    <div class="account-hero"><div class="account-intro"><span class="page-eyebrow">YOUR COMMUNITY</span><h1>My Account.</h1><p>Keep useful resources close, shape your preferences, and care for your community.</p></div><div id="accountPhotograph"></div></div>
    <div id="personalWorkspace"></div>
    <div class="account-layout">
      <section class="account-panel" aria-labelledby="accessTitle"><h2 id="accessTitle" tabindex="-1">Sign in</h2><p id="accountStatus" class="account-status" role="status" aria-live="polite" data-state="loading">Loading account…</p>
        <form id="emailForm" class="record-form account-auth-form" hidden><label>Email address<input name="email" type="email" required maxlength="254" autocomplete="email" /></label><button class="search-button" id="sendCode" type="submit">Email a sign-in code ${arrow}</button><p class="field-hint">Use an email you can access. Signing in verifies your email; organization access is reviewed separately.</p></form>
        <form id="codeForm" class="record-form account-auth-form" hidden><label>Verification code<input name="code" type="text" required inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,8}" minlength="6" maxlength="8" aria-describedby="codeHelp" /></label><p class="field-hint" id="codeHelp">Enter the code from your email in this browser.</p><div class="account-actions"><button class="search-button" id="verifyCode" type="submit">Verify and sign in</button><button class="secondary-button" id="changeEmail" type="button">Use another email</button></div></form>
        <div class="account-actions"><button class="google-signin" id="googleSignIn" type="button" hidden><img src="/attribution/google-signin-g.png" width="20" height="20" alt="">Continue with Google</button><button class="secondary-button" id="signOut" type="button" hidden>Sign out</button><button class="secondary-button" id="refreshAccount" type="button" hidden>Try again</button><a class="secondary-button" id="adminLink" href="/account/administration" hidden>Review organization requests</a></div>
        <ul class="account-memberships" id="memberships" aria-label="Your organizations"></ul>
      </section>
      <aside class="account-aside" hidden><span class="page-eyebrow">NEW REPRESENTATIVE?</span><h2>Access is reviewed.</h2><p>Use your own account to request access for a specific organization and location. An administrator checks the request before assigning a listing.</p><a class="og-text-link" href="/organizations#listing-corrections">Check a public listing ${arrow}</a></aside>
    </div>
    <div id="opportunityWorkspace"></div>
    <div id="accountWorkspace" hidden>
      <section class="account-records" aria-labelledby="recordsTitle"><div class="account-record-heading"><span class="page-eyebrow">YOUR ORGANIZATIONS</span><h2 id="recordsTitle">Care for your listings.</h2><p>Open an assigned listing to propose an update. Published information changes after administrator approval.</p></div><div id="serviceList"></div></section>
      <section class="account-records" aria-labelledby="requestsTitle"><div class="account-record-heading"><h2 id="requestsTitle">Your access requests</h2><p>Each request identifies one organization and location.</p></div><div id="claimList" class="account-card-list"></div></section>
      <section class="account-records" aria-labelledby="claimTitle"><div class="account-record-heading"><h2 id="claimTitle" tabindex="-1">Request organization access.</h2><p>Tell us how you work with the organization. Please leave out identification documents, financial details, and information about people using its services.</p></div>
        <form id="claimForm" class="record-form account-claim-form">
          <div class="account-form-grid"><label>Organization name<input name="organization_name" required minlength="2" maxlength="160" autocomplete="organization" /></label><label>Official website <span class="field-hint">Optional</span><input name="website_url" type="url" maxlength="500" placeholder="https://" /></label></div>
          <label>Organization location <span class="field-hint">Include the address or site name, city and state. Submit separate requests for separate locations.</span><input name="location" required minlength="3" maxlength="300" autocomplete="street-address" /></label>
          <div class="account-form-grid"><label>Your role at the organization<input name="applicant_role" required minlength="2" maxlength="100" autocomplete="organization-title" /></label><label>Organization-related contact email<input name="contact_email" type="email" required maxlength="254" autocomplete="email" /></label></div>
          <label>Organization-related contact phone <span class="field-hint">Optional</span><input name="contact_phone" type="tel" maxlength="80" autocomplete="tel" /></label>
          <label>Supporting explanation <span class="field-hint">Optional · up to 1,000 characters</span><textarea name="explanation" rows="4" maxlength="1000"></textarea></label>
          <p id="claimStatus" class="account-status" role="status" aria-live="polite"></p><button class="search-button" id="submitClaim" type="submit">Submit access request ${arrow}</button>
        </form>
      </section>
      <section class="account-records" aria-labelledby="updatesTitle"><h2 id="updatesTitle">Your proposed updates</h2><div id="revisionList" class="account-card-list"></div></section>
    </div>
  </main>${footer()}</div>`;
function revealWorkspace() {
  const frame = element('#accountPhotograph');
  if (!frame.firstChild) {
    frame.innerHTML = photograph('account-community-approved','account-photo',true);
    initializePhotographs(frame);
  }
  hideAccountPreview();
}
const status = element<HTMLElement>('#accountStatus'), emailForm = element<HTMLFormElement>('#emailForm'), codeForm = element<HTMLFormElement>('#codeForm');
const google = element<HTMLButtonElement>('#googleSignIn');
const logout = element<HTMLButtonElement>('#signOut'), retry = element<HTMLButtonElement>('#refreshAccount');
const requestAccess = () => new URLSearchParams(location.search).get('intent') === 'request';
let features:V2Features={personal:false,claims:false,management:false,opportunities:false,review:false};
let onboardingAfterSignIn=false;
const entryViewport=phoneLayout();
function resizeEntry(){
  const dialog=document.querySelector<HTMLDialogElement>('.account-entry-dialog:has(#dialogGoogle)');
  if(!dialog)return;
  const viewport=window.visualViewport;
  if(viewport && entryViewport.matches){
    dialog.style.setProperty('--entry-visible-height',viewport.height+'px');
    dialog.style.setProperty('--entry-keyboard-inset',Math.max(0,innerHeight-viewport.offsetTop-viewport.height)+'px');
  }
  const description=dialog.querySelector<HTMLElement>('.entry-description');
  if(description?.dataset.wideCopy && description.dataset.phoneCopy) {
    description.textContent=entryViewport.matches?description.dataset.phoneCopy:description.dataset.wideCopy;
  }
  const title=dialog.querySelector('h2');
  if(title&&!dialog.dataset.emailMode&&['Sign in','Welcome back'].includes(title.textContent??''))title.textContent=entryViewport.matches?'Welcome back':'Sign in';
}
window.visualViewport?.addEventListener('resize',resizeEntry);
window.visualViewport?.addEventListener('scroll',resizeEntry);
entryViewport.addEventListener('change',resizeEntry);

let managementEnabled = false, requestFocused = false, accountReady = false, currentUser: string | undefined;
let generation = 0, controller: AbortController | null = null, disposed = false, email = '', signingIn = false, emailEnabled=false;
const setStatus = (text: string, state = 'info') => { status.textContent = text; status.dataset.state = state; const dialogStatus=document.querySelector('#dialogSignInStatus');if(dialogStatus)dialogStatus.textContent=text; };
function invalidate() { generation++; controller?.abort(); controller = null; return generation; }
function clearPrivate() {
  retrySave = undefined;
  clearPersonalAccount();
  element('#opportunityWorkspace').replaceChildren();
  element('#accountWorkspace').hidden = true; element('#memberships').replaceChildren(); element('#serviceList').replaceChildren();
  element('#claimList').replaceChildren(); element('#revisionList').replaceChildren(); element('#adminLink').hidden = true;
}
const unavailableMessage = 'Organization sign-in and access requests are unavailable on this site. Try again later.';
function guestDestination() {
  const intent = queuedAccountIntent();
  let destination = requestAccess() ? '/organizations' : '/';
  if (intent?.save) destination = intent.destination;
  else if (!requestAccess() && document.referrer) {
    const from = new URL(document.referrer);
    if (from.origin === location.origin) {
      const safe = validateAccountIntent({destination: from.pathname + from.search});
      if (safe && !safe.destination.startsWith('/account')) destination = safe.destination;
      else if (['/support','/discover','/give','/organizations','/about'].includes(from.pathname)) destination = from.pathname;
    }
  }
  return destination;
}
function continueAsGuest() {
  const destination = guestDestination();
  queuedAccountIntent(true);
  location.replace(destination);
}

async function afterPasswordSignIn(){
  await completeAccountIntent(queuedAccountIntent() ?? {destination:'/account'});
}
async function completeAccountIntent(intent:AccountIntent|void){
  if (intent?.save) {
    const current = generation;
    const save = async () => {
      if (disposed || current !== generation) return;
      retry.disabled = true;
      try {
        await apiRequest('org/personal/save',{method:'POST',body:JSON.stringify(intent.save)},true);
        if (disposed || current !== generation) return;
        queuedAccountIntent(true);
        location.replace(intent.destination);
      } catch (error) {
        if (!disposed && current === generation) {
          if (document.querySelector('.account-entry')) {
            const dialog=signInDialog(continueAsGuest);
            const form=dialog.querySelector<HTMLFormElement>('[data-password-form]');
            if(form){form.reset();form.hidden=true;delete dialog.dataset.emailMode;}
            updateEntry('unavailable','You are signed in. Your item could not be saved. Retry to save it or return to browsing.');
          }
          else showError(error);
          retrySave = save;
        }
      } finally { retry.disabled = false; }
    };
    await save();
    return;
  }
  if (intent) queuedAccountIntent(true);
  if(intent&& !['/account','/account?intent=request'].includes(intent.destination)){location.replace(intent.destination);return;}
  onboardingAfterSignIn=intent?.destination==='/account';await refresh();
}
type EntryState = 'checking' | 'ready' | 'unavailable';
function updateEntry(state:EntryState, message = '') {
  const dialog = signInDialog(continueAsGuest);
  resizeEntry();
  const title = dialog.querySelector('h2')!;
  const description = dialog.querySelector<HTMLElement>('.entry-description')!;
  if (state !== 'checking' || title.textContent !== 'Returning to your account') {
    title.textContent = entryViewport.matches ? 'Welcome back' : 'Sign in';
    const pendingSave = queuedAccountIntent()?.save;
    description.dataset.phoneCopy = pendingSave ? 'Sign in to save this item to your account.' : phoneEntryExplanation;
    description.dataset.wideCopy = pendingSave ? 'Continue with Google to save this item to your account.'
      : requestAccess() && managementEnabled ? 'Continue with Google to request access for your organization.' : entryExplanation;
    description.textContent = entryViewport.matches ? description.dataset.phoneCopy : description.dataset.wideCopy;
  }
  const button = dialog.querySelector<HTMLButtonElement>('#dialogGoogle')!;
  button.hidden = state === 'unavailable';
  button.disabled = state !== 'ready';
  button.onclick = beginGoogle;
  emailAccountPanel(dialog,state==='ready',afterPasswordSignIn);
  const retryButton = dialog.querySelector<HTMLButtonElement>('[data-entry-retry]')!;
  retryButton.hidden = state !== 'unavailable';
  retryButton.onclick = () => { retryButton.disabled = true; void (retrySave ?? refresh)().finally(() => {retryButton.disabled = false;}); };
  const guest = dialog.querySelector<HTMLAnchorElement>('[data-guest]')!;
  guest.href = guestDestination();
  guest.onclick = event => { event.preventDefault(); continueAsGuest(); };
  dialog.querySelector('#dialogSignInStatus')!.textContent = message;
}

function showSignedOut(message?: string, state = 'info') {
  const googleEnabled = accountReady && isGoogleSignInConfigured();
  clearPrivate();
  element<HTMLFormElement>('#claimForm').reset();
  codeForm.reset(); emailForm.reset(); email = ''; currentUser = undefined;
  google.disabled = false;
  logout.hidden = true; google.hidden = !googleEnabled; emailForm.hidden = !emailEnabled; codeForm.hidden = true;
  element('#accessTitle').textContent = 'Sign in';
  if (!message && (emailEnabled || googleEnabled)) {
    message = requestAccess() && managementEnabled ? 'Sign in to request access for your organization.'
      : emailEnabled ? 'Sign in with a code sent to your email.' : 'Continue with Google to sign in.';
  }
  setStatus(message ?? unavailableMessage, state);
  if (googleEnabled && features.personal) {
    google.hidden = true;
    updateEntry('ready', state === 'error' || state === 'warning' ? message : '');
  } else revealWorkspace();
}
function showError(error: unknown) {
  const text = error instanceof Error ? error.message : 'Your account could not be loaded. Please try again.';
  if (error instanceof BackendError && error.status === 401) { showSignedOut('Your session expired. Sign in again to continue.', 'warning'); return; }
  if (isGoogleSignInConfigured() && document.querySelector('.account-entry')) {
    updateEntry('unavailable', 'Sign-in is temporarily unavailable. You can try again or continue as a guest.');
  } else {
    setStatus(text, 'error'); retry.hidden = false;
  }
}
async function refresh(entryError?: string) {
  const current = invalidate(); controller = new AbortController(); const signal = controller.signal;
  accountReady = false; emailEnabled = false;
  clearPrivate(); retry.hidden = true; google.hidden=true; logout.hidden = true; emailForm.hidden = true; codeForm.hidden = true;
  if (!isSignInConfigured()) { revealWorkspace(); setStatus(entryError ?? unavailableMessage, entryError ? 'error' : 'info'); return; }
  if (isGoogleSignInConfigured()&&!currentUser) updateEntry('checking', 'Checking your account…');
  setStatus('Checking your account…', 'loading');
  try {
    const availability = await apiRequest<{ configured: boolean; email_enabled:boolean; management_enabled?:boolean; features?:V2Features }>('org/status', { signal });
    if (disposed || current !== generation) return;
    features=availability.features??features;
    const aside = element<HTMLElement>('.account-aside');
    aside.hidden = availability.management_enabled === false && !features.claims;
    managementEnabled = availability.management_enabled !== false || features.claims || features.management || features.review;
    accountReady = availability.configured === true;
    emailEnabled = accountReady && availability.email_enabled === true;
    if (!availability.configured) {
      if (isGoogleSignInConfigured()) updateEntry('unavailable', entryError ?? 'Sign-in is temporarily unavailable. Please try again.');
      else { revealWorkspace(); setStatus(entryError ?? unavailableMessage, entryError ? 'error' : 'info'); }
      return;
    }
    const { data, error } = await authClient().auth.getSession();
    if (disposed || current !== generation) return;
    if (error) throw new Error('Your session could not be read. Please try again.');
    if (!data.session) { showSignedOut(entryError, entryError ? 'error' : 'info'); return; }
    const account = await apiRequest<OrganizationAccount>('org/account', { signal }, true);
    if (disposed || current !== generation) return;
    if (currentUser !== data.session.user.id) {
      element<HTMLFormElement>('#claimForm').reset();
      element('#claimStatus').textContent = '';
      requestFocused = false;
    }
    currentUser = data.session.user.id;
    element('#accessTitle').textContent = 'Your account';
    logout.hidden = false;
    if(features.personal){
      const personal=await apiRequest<PersonalAccount>('org/personal',{signal},true);
      if(disposed||current!==generation)return;
      const onboarding = onboardingAfterSignIn && !requestAccess() && !personal.preferences;
      if (!onboarding) revealWorkspace();
      renderPersonalAccount(element('#personalWorkspace'),personal,refresh,onboarding,signal,managementEnabled);
      onboardingAfterSignIn=false;
    }
    if (!features.personal) revealWorkspace();
    if (!managementEnabled) {
      setStatus('You are signed in. Your saved listings and preferences are available here.', 'success');
      return;
    }
    element('#accountWorkspace').hidden = false; element('#adminLink').hidden = account.role !== 'admin'||!features.review&&availability.management_enabled===false;
    element('#claimForm').closest<HTMLElement>('section')!.hidden=availability.management_enabled===false&&!features.claims;
    element('#serviceList').closest<HTMLElement>('section')!.hidden=availability.management_enabled===false&&!features.management;
    setStatus(account.listings.length ? 'You are signed in. Your assigned listings are ready below.' : account.claims.some(claim => claim.status === 'pending') ? 'Your access request is pending review. You can check its status below.' : 'You are signed in. Request organization access below to get started.', 'success');
    element('#memberships').innerHTML = account.organizations.map(org => `<li>${esc(org.name)} — assigned organization</li>`).join('');
    element('#serviceList').innerHTML = listingCards(account.listings);
    element('#claimList').innerHTML = claimCards(account.claims);
    element('#revisionList').innerHTML = revisionCards(account.revisions, account.listings);
    if(features.opportunities&&features.management)await mountOpportunityWorkspace(element('#opportunityWorkspace'),account.listings,refresh,signal,()=>!disposed&&current===generation);
    if (!requestFocused && requestAccess()) {
      requestFocused = true;
      element('#claimTitle').focus();
    }

  } catch (error) { if (!disposed && current === generation && !signal.aborted) showError(error); }
}
function beginGoogle() {
  if (google.disabled || signingIn) return;
  const button = document.querySelector<HTMLButtonElement>('#dialogGoogle') ?? google;
  google.disabled = button.disabled = true;
  const current = generation;
  setStatus('Opening Google sign-in…', 'loading');
  void signInWithGoogle(requestAccess() || queuedAccountIntent() || false, controller?.signal).catch(error => {
    if (disposed || generation !== current) return;
    google.disabled = button.disabled = false;
    setStatus(error instanceof Error ? error.message : 'Sign-in is temporarily unavailable. Please try again.', 'error');
    button.focus();
  });
}
google.addEventListener('click', beginGoogle);
emailForm.addEventListener('submit', event => {
  event.preventDefault(); if (signingIn||!emailEnabled) return;
  signingIn = true; const current = generation; email = (emailForm.elements.namedItem('email') as HTMLInputElement).value.trim();
  const button = element<HTMLButtonElement>('#sendCode'); button.disabled = true; setStatus('Requesting a sign-in code…', 'loading');
  void requestEmailCode(email).then(() => {
    if (disposed || current !== generation) return;
    emailForm.hidden = true; codeForm.hidden = false; setStatus('If email sign-in is available for this address, a code will arrive shortly. Check your inbox and spam folder.');
    (codeForm.elements.namedItem('code') as HTMLInputElement).focus();
  }).catch(error => { if (!disposed && current === generation) showError(error); }).finally(() => { signingIn = false; button.disabled = false; });
});
codeForm.addEventListener('submit', event => {
  event.preventDefault(); if (signingIn) return;
  signingIn = true; const button = element<HTMLButtonElement>('#verifyCode'); button.disabled = true; setStatus('Verifying your email…', 'loading');
  const code = (codeForm.elements.namedItem('code') as HTMLInputElement).value.trim();
  void verifyEmailCode(email, code).then(() => { codeForm.reset(); return refresh(); }).catch(() => { setStatus('The code could not be verified. It may be incorrect or expired. Request a new code and try again.', 'error'); }).finally(() => { signingIn = false; button.disabled = false; });
});
element('#changeEmail').addEventListener('click', () => { codeForm.reset(); codeForm.hidden = true; emailForm.hidden = !emailEnabled; setStatus('Enter your email to request another code.'); });
logout.addEventListener('click', () => {
  invalidate(); clearPrivate(); emailForm.hidden = true; codeForm.hidden = true; logout.disabled = true; setStatus('Signing out…', 'loading');
  void signOutAccount().then(() => refresh()).catch(showError).finally(() => { logout.disabled = false; });
});
let retrySave: (() => Promise<void>) | undefined;
retry.addEventListener('click', () => void (retrySave ?? refresh)());
const claimForm = element<HTMLFormElement>('#claimForm');
claimForm.addEventListener('submit', event => {
  event.preventDefault(); const current = generation, button = element<HTMLButtonElement>('#submitClaim'), message = element<HTMLElement>('#claimStatus');
  const values = Object.fromEntries(new FormData(claimForm).entries());
  for (const key of Object.keys(values)) values[key] = String(values[key]).trim();
  for (const key of ['website_url', 'contact_phone', 'explanation']) if (!values[key]) delete values[key];
  button.disabled = true; message.textContent = 'Submitting your access request…'; message.dataset.state = 'loading';
  void apiRequest('org/claims', { method: 'POST', body: JSON.stringify(values), signal: controller?.signal }, true).then(async () => {
    if (disposed || current !== generation) return;
    claimForm.reset(); message.textContent = 'Your request was submitted for review. It does not grant editing access.'; message.dataset.state = 'success'; await refresh();
    element('#requestsTitle').scrollIntoView({ block: 'start' });
  }).catch(error => {
    if (disposed || current !== generation) return;
    message.textContent = error instanceof Error ? error.message : 'Your request could not be submitted.'; message.dataset.state = 'error';
    if (error instanceof BackendError && error.status === 401) { clearPrivate(); showSignedOut('Your session expired. Sign in again to submit your request.'); }
  }).finally(() => { button.disabled = false; });
});
const unsubscribe = isSignInConfigured() ? onSessionChange((event, session) => {
  if (disposed) return;
  if (event === 'SIGNED_OUT' || (event === 'TOKEN_REFRESHED' && !session)) {
    const message = 'Your session ended. Sign in again to continue.';
    if (!accountReady) { void refresh(message); return; }
    invalidate(); clearPrivate(); showSignedOut(message, 'warning');
  }
  else if (event === 'SIGNED_IN' && !initializing && !signingIn && !document.querySelector('[data-password-form][aria-busy="true"]') && session?.user.id !== currentUser) void refresh();
}) : () => {};
window.addEventListener('pagehide', () => { disposed = true;entryViewport.removeEventListener('change',resizeEntry);window.visualViewport?.removeEventListener('resize',resizeEntry);window.visualViewport?.removeEventListener('scroll',resizeEntry); invalidate(); clearPrivate(); emailForm.reset(); codeForm.reset(); claimForm.reset(); email=''; google.hidden=true; logout.hidden=true; unsubscribe(); });
window.addEventListener('pageshow', event => { if (event.persisted) window.location.reload(); });
if (isGoogleSignInConfigured()) updateEntry('checking','Checking your account…');
void callbackCompletion.then(async intent => {
  initializing = false;
  if (disposed) return;
  if(intent==='password-recovery'){
    const dialog=signInDialog(continueAsGuest);emailAccountPanel(dialog,true,afterPasswordSignIn,true);return;
  }
  await completeAccountIntent(intent);
}).catch(error => {
  initializing = false;
  if (!disposed) return refresh(error instanceof Error ? error.message : 'Sign-in could not be completed. Please try again.');
});
if (location.hash === '#accessTitle') element('#accessTitle').focus();
