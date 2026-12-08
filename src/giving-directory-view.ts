import type {ResourceCard} from '../shared/contracts';
import type {Opportunity} from '../shared/opportunities';
import {escapeHtml as esc} from './ui';

function directions(address:string) {
  return 'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(address);
}
function link(url:string,label:string) {
  return `<a class="og-text-link" href="${esc(url)}" rel="external noopener noreferrer">${esc(label)}</a>`;
}
function save(kind:'opportunity'|'organization',id:string,destination:string) {
  return `<button class="og-button og-button--paper" type="button" data-save-kind="${kind}" data-save-id="${esc(id)}" data-save-destination="${esc(destination)}">Save ${kind}</button>`;
}
export function officialDetail(item:Opportunity,personal:boolean) {
  const dest='/give?opportunity='+item.id;
  return `<section class="giving-detail" aria-labelledby="opportunity-title"><button type="button" class="og-button og-button--paper" data-close-detail>Close opportunity</button>
    <p class="og-eyebrow">Organization-published instructions</p><h3 class="og-display" id="opportunity-title" tabindex="-1">${esc(item.title)}</h3>
    <p><strong>${esc(item.organization_name)}</strong><br>${esc(item.street_address??'')}</p>
    <h4>How to contribute</h4><p>${esc(item.instructions)}</p>
    <p>Source checked ${esc(item.reviewed_at.slice(0,10))}. Confirm availability directly before visiting.</p>
    ${link(item.source_url,'Read the official instructions')} ${item.website?link(item.website,'Organization website'):''}
    ${item.phone?link('tel:'+item.phone.replace(/[^0-9+]/g,''),item.phone):''}
    ${item.street_address?link(directions(item.street_address),'Directions'):''}
    ${personal?save('organization',item.organization_id,dest)+save('opportunity',item.id,dest):''}
    <p><a class="og-text-link" href="mailto:ourground-support@googlegroups.com">Report a correction</a></p></section>`;
}
export function directoryContacts(items:ResourceCard[],personal:boolean,unavailable:boolean) {
  if(!items.length)return `<p class="giving-note">${unavailable?'Nearby directory contacts could not be loaded.':'No additional directory contacts found in this area.'}</p>`;
  return `<section aria-label="Nearby organizations to contact"><h3 class="og-display">Contact to inquire</h3>
    <p>These organizations provide local services. Ask whether they can accept your contribution before bringing items or visiting.</p>
    ${items.map(r=>{
      const destination='/resources/'+r.id;
      const address=[r.location.address_label,r.location.city,r.location.state].filter(Boolean).join(', ');
      return `<article class="giving-result"><h4>${esc(r.organization.name)}</h4><p>${esc(r.title)} · ${r.distance_miles.toFixed(1)} miles</p><p>${esc(address)}</p>
        <div class="og-entry-actions">${r.contact?.phone?link('tel:'+r.contact.phone.replace(/[^0-9+]/g,''),r.contact.phone):''}
        ${r.contact?.website_url?link(r.contact.website_url,'Website'):''}
        ${link(directions(r.location.latitude+','+r.location.longitude),'Directions')}
        <a class="og-text-link" href="${esc(destination)}">Public listing</a>
        ${personal?save('organization',r.organization.id,destination):''}</div></article>`;
    }).join('')}</section>`;
}
