// Supabase Send Email Hook. Credentials belong in the project's Edge Function secrets.
type Environment = 'https://hrmocmvdmshoghclxyjs.supabase.co' | 'https://amcqkonluwavilekgjww.supabase.co';
const projects = {
  'https://hrmocmvdmshoghclxyjs.supabase.co': {
    site: 'https://ourground-staging-git-eden10-penuels-projects-aa802b06.vercel.app',
    domain: 'ourground-staging.mailk.us',
  },
  'https://amcqkonluwavilekgjww.supabase.co': {
    site: 'https://ourground.vercel.app', domain: 'ourground.mailk.us',
  },
} as const;

type Message = { from: { name: string; address: string }; to: { address: string }; subject: string; text: string; html: string };
type Dependencies = { project: string; verify: (raw: string, headers: Record<string, string>) => unknown; deliver?: (message: Message) => Promise<void> };

function response(status: number) {
  return Response.json(status === 200 ? {} : { error: { http_code: status, message: 'Account email could not be sent.' } }, { status, headers: { 'Cache-Control': 'no-store' } });
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function accountMessage(event: unknown, project: string): Message | undefined {
  if (!Object.hasOwn(projects, project)) return;
  const config = projects[project as Environment];
  const { user, email_data } = record(event);
  const { email } = record(user);
  const { email_action_type: action, token, redirect_to } = record(email_data);
  if (action !== 'signup' && action !== 'recovery') return;
  // Auth supplies its external API host in site_url. Only the exact application callback is a return destination.
  if (redirect_to !== config.site + '/auth/callback') return;
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@<>,;:"\\]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(email)) return;
  if (typeof token !== 'string' || !/^\d{6,10}$/.test(token)) return;
  const subject = action === 'signup' ? 'Confirm your Our Ground account' : 'Reset your Our Ground password';
  const instruction = 'Enter this one-time code on the Our Ground screen where you requested it.';
  const ignore = 'If you did not request this email, you can ignore it.';
  // Only the validated digits enter the body. No URL, token hash, recipient or user metadata is rendered.
  return {
    from: { name: 'Our Ground', address: 'noreply@' + config.domain }, to: { address: email }, subject,
    text: [subject, instruction, token, ignore].join('\n\n'),
    html: '<main><h1>' + subject + '</h1><p>' + instruction + '</p><p><strong>' + token + '</strong></p><p>' + ignore + '</p></main>',
  };
}

async function boundedText(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw Error();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 32768) { await reader.cancel(); throw Error(); }
    chunks.push(value);
  }
  return new Blob(chunks as BlobPart[]).text();
}

export function handler(deps: Dependencies) {
  return async (request: Request) => {
    if (request.method !== 'POST') return response(405);
    if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return response(415);
    let raw: string;
    try { raw = await boundedText(request); } catch { return response(413); }
    let event: unknown;
    try { event = deps.verify(raw, Object.fromEntries(request.headers)); } catch { return response(401); }
    // A presentation hook has no delivery capability. Signed email requests stop here,
    // before constructing a message. Password grants and Google OAuth do not invoke this hook.
    if (!deps.deliver) {
      console.info('Presentation auth email blocked before delivery');
      return Response.json({error: {http_code: 403, message: 'Email registration and password recovery are temporarily unavailable.'}}, {
        status: 403, headers: {'Cache-Control': 'no-store'},
      });
    }
    const message = accountMessage(event, deps.project);
    if (!message) return response(422);
    try { await deps.deliver(message); } catch { return response(503); }
    return response(200);
  };
}

// A 202 acknowledges MailKite's handoff. Inbox receipt is checked independently.
function relayFailure(status: number, category: string): never {
  // These are internal categories. Never log provider text, message content, headers or addresses.
  console.warn('Account email handoff failed', { status, category });
  throw Error('Account email could not be sent.');
}

export function mailKiteDelivery(credential: string, send: typeof fetch = fetch) {
  return async (message: Message) => {
    const result = await send('https://api.mailkite.dev/v1/send', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(3500),
      headers: { Authorization: 'Bearer ' + credential, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: message.from.name + ' <' + message.from.address + '>', to: message.to.address, subject: message.subject,
        text: message.text, html: message.html, trackOpens: false, trackClicks: false,
      }),
    }).catch((error: unknown) => relayFailure(0, error instanceof DOMException && error.name === 'TimeoutError' ? 'timeout' : 'connection'));
    if (result.status !== 202) {
      const failure = record(await result.json().catch(() => ({})));
      const detail = typeof failure.error === 'string' ? failure.error : '';
      const category = /domain|sender|from/i.test(detail) ? 'sender'
        : /key|token|scope|permission/i.test(detail) ? 'credential'
        : /quota|rate|limit/i.test(detail) ? 'limit'
        : /header/i.test(detail) ? 'header' : 'provider';
      relayFailure(result.status, category);
    }
    const accepted = record(await result.json());
    if (accepted.status !== 'sent' || typeof accepted.id !== 'string' || !accepted.id.startsWith('msg_')) {
      relayFailure(result.status, 'receipt');
    }
  };
}

if (typeof Deno !== 'undefined') {
  const { Webhook } = await import('npm:standardwebhooks@1.4.2');
  const project = Deno.env.get('SUPABASE_URL') ?? '';
  const signing = Deno.env.get('OURGROUND_MAIL_HOOK_SIGNING_SECRET') ?? '';
  if (!Object.hasOwn(projects, project) || !signing.startsWith('v1,whsec_')) throw Error('Account email is unavailable.');
  const webhook = new Webhook(signing.slice('v1,'.length));
  Deno.serve(handler({
    project, verify: (raw, headers) => webhook.verify(raw, headers),
    // Supplying a transport requires a separately qualified release.
  }));
}
