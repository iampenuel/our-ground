import { mountOpportunityWorkspace } from './opportunity-workspace';
import { focusedDialog } from './focused-dialog';
import { renderPersonalAccount, clearPersonalAccount } from './personal-account';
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
document.title = 'My Account — Our Ground';
element<HTMLDivElement>('#app').innerHTML = `<div class="page-shell">${header('account')}
  <main class="account-main og-container" id="main" tabindex="-1">
    <div class="account-hero"><div class="account-intro"><span class="page-eyebrow">YOUR COMMUNITY</span><h1>My Account.</h1><p>Keep useful resources close, shape your preferences, and care for your community.</p></div>${photograph('account-community-approved','account-photo',true)}</div>
    <div id="personalWorkspace"></div>
    <div class="account-layout">
      <section class="account-panel" aria-labelledby="accessTitle"><h2 id="accessTitle" tabindex="-1">Sign in</h2><p id="accountStatus" class="account-status" role="status" aria-live="polite" data-state="loading">Loading account…</p>
        <form id="emailForm" class="record-form account-auth-form" hidden><label>Email address<input name="email" type="email" required maxlength="254" autocomplete="email" /></label><button class="search-button" id="sendCode" type="submit">Email a sign-in code ${arrow}</button><p class="field-hint">Use an email you can access. Signing in verifies your email; organization access is reviewed separately.</p></form>
        <form id="codeForm" class="record-form account-auth-form" hidden><label>Verification code<input name="code" type="text" required inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,8}" minlength="6" maxlength="8" aria-describedby="codeHelp" /></label><p class="field-hint" id="codeHelp">Enter the code from your email in this browser.</p><div class="account-actions"><button class="search-button" id="verifyCode" type="submit">Verify and sign in</button><button class="secondary-button" id="changeEmail" type="button">Use another email</button></div></form>
        <div class="account-actions"><button class="google-signin" id="googleSignIn" type="button" hidden><img src="/attribution/google-signin-g.png" width="20" height="20" alt="">Continue with Google</button><button class="secondary-button" id="signOut" type="button" hidden>Sign out</button><button class="secondary-button" id="refreshAccount" type="button" hidden>Try again</button><a class="secondary-button" id="adminLink" href="/account/administration" hidden>Review organization requests</a></div>
        <ul class="account-memberships" id="memberships" aria-label="Your organizations"></ul>
      </section>
      <aside class="account-aside"><span class="page-eyebrow">NEW REPRESENTATIVE?</span><h2>Access is reviewed.</h2><p>Use your own account to request access for a specific organization and location. An administrator checks the request before assigning a listing.</p><a class="og-text-link" href="/organizations#listing-corrections">Check a public listing ${arrow}</a></aside>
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
initializePhotographs();
const status = element<HTMLElement>('#accountStatus'), emailForm = element<HTMLFormElement>('#emailForm'), codeForm = element<HTMLFormElement>('#codeForm');
const google = element<HTMLButtonElement>('#googleSignIn');
const logout = element<HTMLButtonElement>('#signOut'), retry = element<HTMLButtonElement>('#refreshAccount');
const requestAccess = () => new URLSearchParams(location.search).get('intent') === 'request';
let features:V2Features={personal:false,claims:false,management:false,opportunities:false,review:false};
let onboardingAfterSignIn=false;
let signInModal:ReturnType<typeof focusedDialog>|undefined;
let managementEnabled = true, requestFocused = false, accountReady = false, currentUser: string | undefined;
let generation = 0, controller: AbortController | null = null, disposed = false, email = '', signingIn = false, emailEnabled=false;
const setStatus = (text: string, state = 'info') => { status.textContent = text; status.dataset.state = state; const dialogStatus=document.querySelector('#dialogSignInStatus');if(dialogStatus)dialogStatus.textContent=text; };
function invalidate() { generation++; controller?.abort(); controller = null; return generation; }
function clearPrivate() {
  clearPersonalAccount();
  element('#opportunityWorkspace').replaceChildren();
  signInModal?.close();signInModal=undefined;document.querySelector('.account-signin-background')?.remove();
  element('#accountWorkspace').hidden = true; element('#memberships').replaceChildren(); element('#serviceList').replaceChildren();
  element('#claimList').replaceChildren(); element('#revisionList').replaceChildren(); element('#adminLink').hidden = true;
}
const unavailableMessage = 'Organization sign-in and access requests are unavailable on this site. You can still check a public listing.';
function showSignedOut(message?: string) {
  const googleEnabled = accountReady && isGoogleSignInConfigured();
  clearPrivate();
  element<HTMLFormElement>('#claimForm').reset();
  codeForm.reset(); emailForm.reset(); email = ''; currentUser = undefined;
  logout.hidden = true; google.hidden = !googleEnabled; emailForm.hidden = !emailEnabled; codeForm.hidden = true;
  element('#accessTitle').textContent = 'Sign in';
  if (!message && (emailEnabled || googleEnabled)) {
    message = requestAccess() && managementEnabled ? 'Sign in to request access for your organization.'
      : emailEnabled ? 'Sign in with a code sent to your email.' : 'Continue with Google to sign in.';
  }
  setStatus(message ?? unavailableMessage);
  if(googleEnabled && features.personal && !signInModal){
    google.hidden=true;
    const background=document.createElement('div');background.className='account-signin-background';background.setAttribute('aria-hidden','true');document.body.append(background);
    signInModal=focusedDialog('Welcome to Our Ground.',`<p>Sign in to save community resources and make Our Ground yours. Finding support is always available without an account.</p><p id="dialogSignInStatus" role="status"></p><div class="dialog-actions"><button class="google-signin" id="dialogGoogle" type="button"><img src="/attribution/google-signin-g.png" width="20" height="20" alt="">Continue with Google</button><button class="secondary-button" data-cancel type="button">Keep browsing</button></div>`,()=>location.assign('/'));
    signInModal.dialog.querySelector<HTMLButtonElement>('#dialogGoogle')!.onclick=()=>google.click();
    signInModal.dialog.querySelector<HTMLButtonElement>('[data-cancel]')!.onclick=()=>location.assign('/');
  }
}
function showError(error: unknown) {
  const text = error instanceof Error ? error.message : 'Your account could not be loaded. Please try again.';
  if (error instanceof BackendError && error.status === 401) { showSignedOut('Your session expired. Sign in again to continue.'); return; }
  setStatus(text, 'error'); retry.hidden = false;
}
async function refresh() {
  const current = invalidate(); controller = new AbortController(); const signal = controller.signal;
  accountReady = false; emailEnabled = false;
  clearPrivate(); retry.hidden = true; google.hidden=true; logout.hidden = true; emailForm.hidden = true; codeForm.hidden = true;
  if (!isSignInConfigured()) { setStatus(unavailableMessage); return; }
  setStatus('Checking your account…', 'loading');
  try {
    const availability = await apiRequest<{ configured: boolean; email_enabled:boolean; management_enabled?:boolean; features?:V2Features }>('org/status', { signal });
    if (disposed || current !== generation) return;
    features=availability.features??features;
    managementEnabled = availability.management_enabled !== false || features.claims || features.management || features.review;
    accountReady = availability.configured === true;
    emailEnabled = accountReady && availability.email_enabled === true;
    if (!availability.configured) { setStatus(unavailableMessage); return; }
    const { data, error } = await authClient().auth.getSession();
    if (disposed || current !== generation) return;
    if (error) throw new Error('Your session could not be read. Please try again.');
    if (!data.session) { showSignedOut(); return; }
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
    signInModal?.close();signInModal=undefined;document.querySelector('.account-signin-background')?.remove();
    if(features.personal){
      const personal=await apiRequest<PersonalAccount>('org/personal',{signal},true);
      if(disposed||current!==generation)return;
      renderPersonalAccount(element('#personalWorkspace'),personal,refresh,onboardingAfterSignIn&&!requestAccess(),signal);onboardingAfterSignIn=false;
    }
    if (!managementEnabled) {
      setStatus('You are signed in. Organization management is not available at launch. You can still browse public listings.', 'success');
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
google.addEventListener('click',()=>{const current=invalidate();clearPrivate();google.disabled=true;setStatus('Opening Google sign-in…','loading');void signInWithGoogle(queuedAccountIntent(true)??requestAccess()).catch(error=>{if(!disposed&&current===generation)showError(error);}).finally(()=>{google.disabled=false;});});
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
retry.addEventListener('click', () => void refresh());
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
  if (event === 'SIGNED_OUT' || (event === 'TOKEN_REFRESHED' && !session)) { invalidate(); clearPrivate(); showSignedOut('Your session ended. Sign in again to continue.'); }
  else if (event === 'SIGNED_IN' && !signingIn) void refresh();
}) : () => {};
window.addEventListener('pagehide', () => { disposed = true; invalidate(); clearPrivate(); emailForm.reset(); codeForm.reset(); claimForm.reset(); email=''; google.hidden=true; logout.hidden=true; unsubscribe(); });
window.addEventListener('pageshow', event => { if (event.persisted) window.location.reload(); });
void callbackCompletion.then(async intent => {
  if(intent?.save){await apiRequest('org/personal/save',{method:'POST',body:JSON.stringify(intent.save)},true);location.replace(intent.destination);return;}
  if(intent&& !['/account','/account?intent=request'].includes(intent.destination)){location.replace(intent.destination);return;}
  onboardingAfterSignIn=intent?.destination==='/account';await refresh();
}).catch(error => {
  // A rejected callback cannot infer whether this site's account methods are enabled.
  if (!disposed) showError(error);
});
if (location.hash === '#accessTitle') element('#accessTitle').focus();
