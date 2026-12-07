import { homepagePreview } from '../shared/homepage-preview.ts';
export { previewPhotos } from '../shared/homepage-preview.ts';

export const adultHelpDemoPath = '/adult-help-demo';

const policies = '<nav aria-label="Site policies"><a href="/terms">Terms</a> <span aria-hidden="true">·</span> <a href="/privacy">Privacy</a></nav>';
export const escapeAttribute = (s:string) => s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');

function documentResponse(title:string, body:string, status:number, stylesheetVersion=8) {
  // strict-origin preserves Chrome's native POST Origin without disclosing a callback query.
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="referrer" content="strict-origin"><title>${title} · Our Ground</title><link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><meta name="theme-color" content="#1C332C"><link rel="stylesheet" href="/eligibility.css?v=${stylesheetVersion}"></head><body>${body}</body></html>`, {
    status, headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','Referrer-Policy':'strict-origin','X-Robots-Tag':'noindex'},
  });
}

export function page(title:string, content:string, status=200) {
  return documentResponse(title,`<main class="policy"><p>Our Ground</p><h1>${title}</h1>${content}${policies}</main>`,status);
}

function entrance(title:string, content:string, {status=200, policy=false, demo=false, stylesheetVersion=8} = {}) {
  return documentResponse(title,`${homepagePreview}<main class="entrance"><div class="panel${policy?' panel--policy':''}${demo?' panel--demo':''}">
    <p class="brand">Our Ground</p>
    <h1>${title}</h1>
    ${content}
    ${policies}
  </div></main>`,status,stylesheetVersion);
}

export function deniedEntrance() {
  return entrance('Our Ground is for adults 19 and older',
    '<p>An adult can help you find support. Explore a demonstration of how an adult handoff could work.</p>' +
    '<a class="demo-entry" href="' + adultHelpDemoPath + '">See how an adult can help</a>',
    {status:403, stylesheetVersion:8});
}

export function demoEntrance(title:string, content:string, status=200) {
  const response = entrance(title,
    '<p class="demo-notice">DEMO MODE — Age verification is simulated. No identity has been checked.</p>' + content,
    {status, demo:true, stylesheetVersion:8});
  response.headers.set('Content-Security-Policy',
    "default-src 'none'; style-src 'self'; img-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'");
  return response;
}

export function policyPage(title:'Terms'|'Privacy', copy:string, preEntry:boolean) {
  const content = `<p>${copy}</p><p>For privacy, account closure, listing corrections or security concerns, email Our Ground support. Please omit sensitive information.</p><a class="support-email" href="mailto:ourground-support@googlegroups.com">ourground-support@googlegroups.com</a><a href="/">Return to Our Ground</a>`;
  return preEntry ? entrance(title,content,{policy:true}) : page(title,content);
}

export function gate(back:string) {
  return entrance('Age confirmation',`
    <p>Our Ground is currently available to adults 19 and older. Please confirm your age to continue.</p>
    <form method="post" action="/eligibility"><input type="hidden" name="return" value="${escapeAttribute(back)}">
      <button name="age" value="19plus">I'm 19 or older</button><button name="age" value="under19">I'm under 19</button>
    </form>
    <p class="note">Your choice is remembered for this browser session. No ID or birth date required.</p>`);
}
