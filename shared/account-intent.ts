export type SaveKind = 'resource' | 'organization' | 'opportunity';
export type AccountIntent = { destination: string; save?: { kind: SaveKind; id: string } };
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
export function validSaveKind(value: unknown): value is SaveKind { return ['resource','organization','opportunity'].includes(String(value)); }
/** Exact path grammar, never a caller-supplied origin or arbitrary redirect. */
export function validateAccountIntent(value: unknown): AccountIntent | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (Object.keys(v).some(k => !['destination','save'].includes(k)) || typeof v.destination !== 'string') return null;
  const destination = v.destination;
  if (!['/account','/account?intent=request','/give','/organizations'].includes(destination)
    && !/^\/resources\/[a-f0-9-]{36}$/i.test(destination)
    && !/^\/give\?opportunity=[a-f0-9-]{36}$/i.test(destination)) return null;
  const record = /[a-f0-9-]{36}/i.exec(destination)?.[0];
  if (record && !uuid.test(record)) return null;
  if (v.save === undefined) return { destination };
  if (!v.save || typeof v.save !== 'object' || Array.isArray(v.save)) return null;
  const save = v.save as Record<string, unknown>;
  if (Object.keys(save).some(k => !['kind','id'].includes(k)) || !validSaveKind(save.kind) || typeof save.id !== 'string' || !uuid.test(save.id)) return null;
  if (save.kind === 'opportunity' && destination !== '/give?opportunity='+save.id) return null;
  if (save.kind === 'organization' && !destination.startsWith('/resources/') && !destination.startsWith('/give?opportunity=')) return null;
  if (save.kind === 'resource' && !destination.startsWith('/resources/')) return null;
  if (save.kind === 'resource' && record !== save.id) return null;
  return { destination, save: { kind: save.kind, id: save.id } };
}
