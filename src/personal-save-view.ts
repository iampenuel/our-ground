import type {ResourceDetail} from '../shared/contracts.ts';
const esc=(value:string)=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
/** Only current directory records can be saved; mapped leads and demo records cannot. */
export function resourceSaveActions(resource:ResourceDetail):string {
 if(resource.data_kind==='fictional_demo')return '';
 const destination='/resources/'+resource.id;
 return `<div class="og-save-actions" data-personal-feature hidden><button type="button" class="secondary-button" data-save-kind="resource" data-save-id="${esc(resource.id)}" data-save-destination="${esc(destination)}">Save resource</button><button type="button" class="secondary-button" data-save-kind="organization" data-save-id="${esc(resource.organization.id)}" data-save-destination="${esc(destination)}">Save organization</button></div>`;
}
