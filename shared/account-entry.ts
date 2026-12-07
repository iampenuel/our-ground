import { homepagePreview } from './homepage-preview.ts';

export const entryExplanation = 'Save resources and discover ways to give. Continue with Google to sign in or create an account.';

// This document fragment is identical for every visitor. No callback or session data enters the HTML.
export function accountEntryPanel(callback = false) {
  return `<dialog open class="og-focused-dialog account-entry-dialog" aria-labelledby="entry-title">
      <p class="og-dialog-brand">Our Ground</p>
      <h2 id="entry-title" tabindex="-1">${callback ? 'Returning to your account' : 'Sign in'}</h2>
      <p class="entry-description">${callback ? 'Please wait while we check your sign-in.' : entryExplanation}</p>
      <div class="dialog-actions">
        <button class="google-signin" id="dialogGoogle" type="button" disabled><img src="/attribution/google-signin-g.png" width="20" height="20" alt="">Continue with Google</button>
        <button class="search-button" data-entry-retry type="button" hidden>Try again</button>
        <a class="entry-guest" data-guest href="/">Continue as guest</a>
      </div>
      <p id="dialogSignInStatus" role="status">Checking your account…</p>
      <nav class="entry-policies" aria-label="Site policies"><a href="/terms">Terms</a><span aria-hidden="true">·</span><a href="/privacy">Privacy</a></nav>
    </dialog>`;
}


export function accountEntry(callback = false) {
  return `<div class="account-entry">${homepagePreview}${accountEntryPanel(callback)}</div>`;
}
