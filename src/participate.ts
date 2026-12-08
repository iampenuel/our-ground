import './landing.css';
import { apiRequest } from './api-client';
import { mountGivingDiscovery } from './giving-discovery';
import { arrow, element } from './ui';
import { footer, header } from './navigation';
import { photograph, initializePhotographs } from './photography';
import { disposePublicPage, setPublicPageDisposer } from './public-page-lifecycle.ts';

const opportunities = [
  {
    title: 'Volunteer your time.',
    description: 'Find a food bank near you, then check its calendar for shifts and registration.',
    label: 'Find volunteer opportunities',
    href: 'https://www.feedingamerica.org/take-action/volunteer',
  },
  {
    title: 'Give food.',
    description: 'Ask a local food bank which items it can accept and where to bring them.',
    label: 'Plan a food donation',
    href: 'https://www.feedingamerica.org/ways-to-give/food-donations',
  },
];

function givePage() {
  return `
    <section class="og-entry-intro og-entry-intro--give" aria-labelledby="entry-title">
      <div><p class="og-eyebrow">Give support</p>
        <h1 class="og-display" id="entry-title">Put your generosity<br>to work.</h1>
        <p class="og-entry-lead"><span class="wide-copy">Find a local organization where you can contribute food, supplies, or time, individually or with a group.</span><span class="phone-copy">Find a local organization to support with food, supplies, or time.</span></p>
        <div class="og-entry-actions"><a class="og-button og-button--dark" href="#giving-discovery">Find places to give ${arrow}</a></div>
      </div><figure class="og-editorial-photo">${photograph('community-health-outreach-editorial', '', true)}</figure>
    </section>
    <div id="giving-discovery"></div>
    <section class="og-giving" aria-labelledby="ways-to-give">
      <h2 class="og-display" id="ways-to-give" tabindex="-1">National food bank resources.</h2>
      <p>Feeding America can also help you contact a food bank elsewhere in the United States.</p>
      <div class="og-giving-paths">${opportunities.map(item => `
        <article><h3 class="og-display">${item.title}</h3><p>${item.description}</p>
          <a class="og-text-link" href="${item.href}" rel="external noreferrer">${item.label} ${arrow}</a></article>`).join('')}</div>
    </section>`;
}

function organizationPage(enrollment = false) {
  if (!enrollment) return `
    <section class="og-entry-intro og-entry-intro--organizations" aria-labelledby="entry-title">
      <div><p class="og-eyebrow">For organizations</p><h1 class="og-display" id="entry-title">Care for your<br>public listing.</h1>
        <p class="og-entry-lead">Giving as a business, club, or community group? Search for an organization to support and contact it directly. You can also find your own service listing and request a correction.</p>
        <div class="og-entry-actions"><a class="og-button og-button--dark" href="/give#giving-discovery">Give as an organization ${arrow}</a><a class="og-button og-button--paper" href="/support">Find your public listing ${arrow}</a></div>
      </div><figure class="og-editorial-photo">${photograph('community-resource-exterior-editorial', '', true)}</figure>
    </section><section class="og-entry-sections" id="listing-corrections"><h2 class="og-display">Report a correction.</h2><p>Listing management requires verified, scoped access. New access requests and publication of community needs are currently closed.</p>
      <p>Send the listing URL and a public source for the change to <a href="mailto:ourground-support@googlegroups.com">ourground-support@googlegroups.com</a>.</p></section>`;
  return `
    <section class="og-entry-intro og-entry-intro--organizations" aria-labelledby="entry-title">
      <div><p class="og-eyebrow">For organizations</p>
        <h1 class="og-display" id="entry-title">Care for your<br>public listing.</h1>
        <p class="og-entry-lead">Help residents find your services and know what to expect. Sign in to see your assigned listings, propose changes, or check an access request.</p>
        <div class="og-entry-actions"><a class="og-button og-button--dark" href="/account?intent=request#accessTitle">Organization sign in ${arrow}</a>
          <a class="og-button og-button--paper" href="#organization-access">Request access ${arrow}</a></div>
      </div><figure class="og-editorial-photo">${photograph('community-resource-exterior-editorial', '', true)}</figure>
    </section>
    <div class="og-entry-sections">
      <section aria-labelledby="organization-access"><h2 class="og-display" id="organization-access" tabindex="-1">Request listing access.</h2>
        <p>Sign in and tell us which organization and location you represent. An administrator reviews the request. Once approved, you can propose updates to that listing and follow their review in your account.</p>
        <a class="og-text-link" href="/account?intent=request#accessTitle">Start an access request ${arrow}</a></section>
      <section aria-labelledby="listing-corrections"><h2 class="og-display" id="listing-corrections" tabindex="-1">Check a public listing.</h2>
        <p>Find your organization’s listing, review its source, and use the correction option when available. You can check public information without an account.</p>
        <a class="og-text-link" href="/support">Find your public listing ${arrow}</a></section>
    </div>`;
}

export function mountParticipationPage(root: HTMLElement = element('#app')) {
  disposePublicPage();
  const organizations = window.location.pathname.replace(/\/$/, '') === '/organizations';
  document.title = organizations ? 'For Organizations — Our Ground' : 'Give Support — Our Ground';
  root.innerHTML = `<div class="og-entry">${header(organizations ? 'organizations' : 'give')}
    <main class="og-container og-entry-main" id="main" tabindex="-1">${organizations ? organizationPage() : givePage()}</main>${footer()}</div>`;
  initializePhotographs();
  const controller = new AbortController();
  if (organizations) {
    void apiRequest<{ features?: { claims: boolean; management: boolean } }>('org/status', { signal: controller.signal }).then(status => {
      if (controller.signal.aborted || !status.features?.claims || !status.features.management) return;
      root.querySelector('main')!.innerHTML = organizationPage(true);
      initializePhotographs();
    }).catch(() => {});
  }
  const dispose = organizations ? () => controller.abort() : mountGivingDiscovery(root.querySelector('#giving-discovery')!);
  setPublicPageDisposer(dispose);
}
