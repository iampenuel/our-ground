import { homepagePreview } from './homepage-preview.ts';

// Reopen self-service only after qualifying the corresponding Supabase delivery hook.
export const emailSelfServiceEnabled = false;
export const emailAvailabilityNotice = 'New email registration and password recovery are temporarily unavailable. You can continue with Google or browse as a guest.';

export const phoneEntryExplanation = 'Save resources for later.';
export const entryExplanation = 'Save resources and discover ways to give.';

// This document fragment is identical for every visitor. No callback or session data enters the HTML.
export function accountEntryPanel(callback = false) {
  return `<dialog open class="og-focused-dialog account-entry-dialog" aria-labelledby="entry-title">
      <p class="og-dialog-brand">Our Ground</p>
      <h2 id="entry-title" tabindex="-1">${callback ? 'Returning to your account' : '<span class="wide-copy">Sign in</span><span class="phone-copy">Welcome back</span>'}</h2>
      <p class="entry-description">${callback ? 'Please wait while we check your sign-in.' : `<span class="wide-copy">${entryExplanation}</span><span class="phone-copy">${phoneEntryExplanation}</span>`}</p>
      <div class="dialog-actions">
        <button class="google-signin" id="dialogGoogle" type="button" disabled><img src="/attribution/google-signin-g.png" width="20" height="20" alt="">Continue with Google</button>
        <button class="secondary-button" data-email-entry type="button" disabled>Sign in with email</button>
        <button class="search-button" data-entry-retry type="button" hidden>Try again</button>
        <a class="entry-guest" data-guest href="/">Continue as guest</a>
      </div>
      <form class="password-entry" data-password-form hidden>
        <label>Email address<input type="email" name="email" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="254"></label>
        <label hidden>Verification code<input type="text" name="verification" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" minlength="6" maxlength="10" required disabled></label>
        <div data-password-field><label for="entry-password">Password</label><div class="password-control"><input id="entry-password" name="password" type="password" autocomplete="current-password" required><button type="button" data-show-password aria-label="Show or hide password" aria-pressed="false">Show</button></div></div>
        <button class="search-button" type="submit">Sign in</button>
        ${emailSelfServiceEnabled ? '' : '<p data-email-availability>' + emailAvailabilityNotice + '</p>'}
        <div class="password-links">${emailSelfServiceEnabled ? '<button type="button" data-email-mode="recover">Forgot password?</button><button type="button" data-email-mode="register">Create account</button>' : ''}<button type="button" data-email-back>Back to sign-in</button></div>
      </form>
      <p id="dialogSignInStatus" role="status">Checking your account…</p>
      <nav class="entry-policies" aria-label="Site policies"><a href="/terms">Terms</a><span aria-hidden="true">·</span><a href="/privacy">Privacy</a></nav>
    </dialog>`;
}


export function accountEntry(callback = false) {
  return `<div class="account-entry">${homepagePreview.replace('<picture>','<picture><source media="(max-width: 767px), (orientation: landscape) and (max-height: 500px) and (max-width: 932px) and (pointer: coarse)" srcset="/images/our-ground/entry-courtyard-phone-group.webp">')}${accountEntryPanel(callback)}</div>`;
}
