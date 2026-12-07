// The first-visit screen runs before the application. Its preview contains
// no links, scripts, fonts, account state, or assistant components.
export const previewPhotos = {
  desktop: '/images/our-ground/entry-courtyard-desktop-v1.webp',
  mobile: '/images/our-ground/entry-courtyard-mobile-v1.webp',
} as const;

export const homepagePreview = `<div class="preview" inert aria-hidden="true">
  <div class="preview-header"><span>Our Ground</span><div>Find Support　　 Give Support　　 For Organizations　　 About　　 Sign in</div></div>
  <div class="preview-hero">
    <picture><source media="(max-width: 800px)" srcset="${previewPhotos.mobile}"><img src="${previewPhotos.desktop}" alt="" width="1672" height="941" fetchpriority="high" referrerpolicy="no-referrer"></picture>
    <div class="preview-copy"><div class="preview-headline">Stronger<br>communities<br>grow here.</div>
      <p>Connecting people with local food, healthcare, and essential support — and the people and organizations who make it possible.</p>
      <div class="preview-actions"><span>Find support near you</span><span>Give support</span></div>
    </div>
    <div class="preview-values"><span>People<br>Real help. Real neighbors.</span><span>Places<br>Stronger communities.</span><span>Possibilities<br>A healthier, more connected tomorrow.</span></div>
  </div>
</div>`;

// Inlined in the pre-entry response and bundled as CSS for the account route.
export const homepagePreviewStyle = `
.preview { color:#252a28; font:1rem/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif; --edge:clamp(1.25rem,4.2vw,5rem); position:fixed; inset:-3px; overflow:hidden; pointer-events:none; user-select:none; filter:blur(15px); transform:scale(1.025); background:#202222; }
.preview-header { background:#fcfcfa; height:5rem; padding-inline:var(--edge); display:flex; justify-content:space-between; align-items:center; }
.preview-header > span { font-size:1.875rem; letter-spacing:-.055em; }
.preview-hero { position:relative; isolation:isolate; min-height:calc(100svh - 5rem); display:grid; grid-template-rows:1fr auto; align-items:center; color:white; background:linear-gradient(110deg,#202222 25%,#494c39 70%,#79694f); }
.preview-hero picture { position:absolute; inset:0; z-index:-1; }
.preview-hero img { width:min(92%,1400px); height:100%; display:block; margin-left:auto; object-fit:cover; object-position:right 45%; mask-image:linear-gradient(90deg,transparent,#000 26%); }
.preview-hero picture::after { content:""; position:absolute; inset:0; background:linear-gradient(90deg,#202222ed,#202222bb 38%,transparent 76%),linear-gradient(0deg,#20222299,transparent 38%); }
.preview-copy { margin:2.5rem var(--edge) 1.5rem; }
.preview-headline { font-size:clamp(3.5rem,4.8vw,4.5rem); letter-spacing:-.055em; line-height:1.02; }
.preview-copy p { max-width:25rem; margin:1.5rem 0; }
.preview-actions, .preview-values { display:flex; gap:1rem; }
.preview-actions span { border:1px solid #fff; padding:.75rem 1.25rem; border-radius:2rem; }
.preview-actions span:first-child { background:white; color:#252a28; }
.preview-values { margin:1rem var(--edge) 3rem; max-width:35rem; }
@media(max-width:1023px) {
  .preview-hero { display:flex; flex-direction:column; align-items:stretch; }
  .preview-copy { order:-1; }
  .preview-hero picture, .preview-hero img { position:relative; width:100%; height:auto; mask-image:none; }
  .preview-hero picture::after { background:linear-gradient(0deg,#202222,transparent 24%); }
  .preview-headline { font-size:clamp(2.5rem,6.25vw,3rem); }
  .preview-header div { display:none; }
  .preview-header::after { content:"Menu"; }
}
@media(max-width:480px) { .preview-actions { flex-wrap:wrap; } }
@media(prefers-reduced-transparency:reduce), (forced-colors:active) { .preview { display:none; } }
.preview-headline, .preview-header > span { font-family:Georgia,"Times New Roman",serif; font-weight:400; }
`;
