import { homepagePreviewStyle } from '../shared/homepage-preview.ts';
// Served through the existing same-origin /eligibility.css endpoint under production CSP.
export const agePageStyle = `
:root { color-scheme:light; font:100%/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; color:#252a28; background:#fff; }
*, *::before, *::after { box-sizing:border-box; }
body { margin:0; }
h1, .brand { font-family:Georgia,"Times New Roman",serif; font-weight:400; }
.policy { max-width:34rem; margin:8vh auto; padding:1.5rem; font-size:1.125rem; }
a { color:inherit; }
${homepagePreviewStyle}
.entrance { position:relative; display:grid; place-items:center; min-height:100vh; min-height:100svh; background:rgba(23,29,25,.24);
  padding:max(1.25rem,env(safe-area-inset-top)) max(20px,env(safe-area-inset-right)) max(1.25rem,env(safe-area-inset-bottom)) max(20px,env(safe-area-inset-left)); }
.panel {
  width:min(100%,27.5rem);
  min-width:0;
  padding:clamp(1.25rem,5.5vw,2.125rem);
  overflow-wrap:anywhere;
  border:1px solid #d6d8d1;
  border-radius:12px;
  background:#fff;
  box-shadow:0 6px 24px #171d191a;
  font-size:.9375rem;
}
.panel--policy { width:min(100%,35rem); }
.panel--policy > a { display:inline-flex; align-items:center; min-height:44px; margin-top:.75rem; text-underline-offset:.18em; }
.panel--policy > .support-email { display:flex; width:fit-content; max-width:100%; overflow-wrap:anywhere; }
.panel p { margin:0; }
.demo-entry, .panel--demo > a {
  display:inline-flex;
  align-items:center;
  min-height:44px;
  margin-top:.5rem;
  color:#252a28;
  font-weight:600;
  text-underline-offset:.18em;
}
.panel--demo { width:min(100%,35rem); }
.panel .demo-notice {
  margin:.875rem 0;
  padding:.75rem 1rem;
  border:1px solid #b3c3b4;
  border-radius:6px;
  background:#edf2e9;
  color:#252a28;
  font-weight:600;
}
.panel--demo .demo-note { font-weight:600; }
.panel--demo .demo-note + p { margin-top:.5rem; }
.panel--demo .demo-actions {
  display:flex;
  flex-wrap:wrap;
  gap:.5rem;
  margin:.875rem 0 .5rem;
}
.demo-actions a {
  display:flex;
  flex:1 1 10em;
  align-items:center;
  justify-content:center;
  min-height:44px;
  padding:.625em .75em;
  border:1px solid #252a28;
  border-radius:6px;
  background:#252a28;
  color:white;
  text-align:center;
  font:600 .875rem/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
  text-decoration:none;
}
.demo-actions a:hover { background:#363b39; text-decoration:underline; }
.panel--demo .demo-card {
  margin:.75rem 0;
  padding:.875rem;
  border:1px solid #d6d8d1;
  border-radius:6px;
}
.demo-card h2 { margin:0 0 .25rem; font-size:1rem; }
.panel--demo .demo-card .demo-actions { margin-bottom:0; }
.demo-actions a[href="/"], .demo-actions a[href$="/success"]:only-child {
  border-color:#757e78;
  background:#fff;
  color:#252a28;
}
.demo-actions a[href="/"]:hover, .demo-actions a[href$="/success"]:only-child:hover { background:#edeeea; }
.panel .brand { font-size:.9375rem; letter-spacing:-.02em; }
.panel h1 {
  margin:.625rem 0 .5rem;
  font-size:2rem;
  letter-spacing:-.035em;
  line-height:1.125;
}
.panel form {
  display:flex;
  flex-wrap:wrap;
  gap:.5rem;
  margin:1.125rem 0 .75rem;
}
.panel button {
  flex:1 1 10em;
  min-width:0;
  min-height:44px;
  padding:.625em .75em;
  border:1px solid #252a28;
  border-radius:6px;
  background:#252a28;
  color:white;
  font:600 .875rem/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
  cursor:pointer;
}
.panel button[value=under19] { border-color:#757e78; color:#252a28; background:#fff; }
.panel button:hover { background:#363b39; }
.panel button[value=under19]:hover { background:#edeeea; }
.note, nav { font-size:.8125rem; color:#515b54; }
nav { display:flex; flex-wrap:wrap; align-items:center; gap:.25rem; margin-top:.25rem; }
nav a { display:inline-flex; align-items:center; min-width:44px; min-height:44px; text-underline-offset:.18em; }
:focus-visible { outline:3px solid #254f5b; outline-offset:3px; }
@media (max-width: 767px), (orientation: landscape) and (max-height: 500px) and (max-width: 932px) and (pointer: coarse) {
  .panel { padding:24px 20px; border-radius:16px; background:#f8f7f4; }
  .panel h1 { font-size:clamp(2rem,9vw,2.375rem); line-height:1.12; }
  .panel form { display:grid; grid-template-columns:1fr; gap:8px; }
  .panel button { width:100%; min-height:48px; border-radius:12px; font-size:1rem; }
  .policy { padding:20px; margin:24px auto; overflow-wrap:anywhere; }
}
@media(prefers-reduced-transparency:reduce), (prefers-contrast:more) { .panel { background:#fff; border-color:#626965; box-shadow:none; } }
@media(forced-colors:active) { .panel { border:1px solid CanvasText; } }
`;
