import type { EdenGivingContext } from '../../shared/eden-giving.ts';
import type { EdenAction } from '../../shared/eden-assistant.ts';
import { publishEdenApplication, type EdenActionResult } from './application-bridge.ts';
export type GivingAction = Extract<EdenAction, { type: 'giving-search' | 'giving-open' }>;
type Adapter = { execute(action: GivingAction, signal: AbortSignal): Promise<EdenActionResult> };
let adapter: Adapter | undefined, view: EdenGivingContext | undefined;
const listeners = new Set<() => void>();
export function edenGivingContext() { return view ? structuredClone(view) : undefined; }
export function setEdenGivingContext(value?: EdenGivingContext) { view = value ? structuredClone(value) : undefined; publishEdenApplication(); }
export function registerEdenGiving(value: Adapter) {
  adapter = value; for (const ready of listeners) ready();
  return () => { if (adapter === value) { adapter = undefined; setEdenGivingContext(); } };
}
export async function executeEdenGiving(action: GivingAction, signal: AbortSignal): Promise<EdenActionResult> {
  if (!adapter) await new Promise<void>((resolve, reject) => {
    const cleanup = () => { clearTimeout(timer); listeners.delete(ready); signal.removeEventListener('abort', abort); };
    const ready = () => { cleanup(); resolve(); };
    const abort = () => { cleanup(); reject(Error('Giving action stopped.')); };
    const timer = setTimeout(abort, 6000); listeners.add(ready); signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
  });
  signal.throwIfAborted();
  if (!adapter) return { status: 'unavailable', message: 'Reviewed giving search is unavailable. Use the official pathways on Give Support.' };
  return adapter.execute(action, signal);
}
