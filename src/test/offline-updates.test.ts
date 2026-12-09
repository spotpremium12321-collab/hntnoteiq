import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

function worker(network: () => Promise<Response>) {
  const handlers = new Map<string, (event: unknown) => void>();
  const entries = new Map<string, Response>();
  const removed: string[] = [];
  const key = (request: string | Request) => typeof request === 'string' ? request : request.url;
  runInNewContext(readFileSync('public/sw.js', 'utf8'), {
    URL, Response,
    fetch: network,
    self: { location: { origin: 'https://noteiq.test' }, addEventListener: (type: string, handler: (event: unknown) => void) => handlers.set(type, handler), clients: { claim: async () => {} } },
    caches: {
      keys: async () => ['noteiq-shell-v14', 'unrelated-cache', 'noteiq-shell-v16', 'noteiq-shell-v17', 'noteiq-shell-v18', 'noteiq-shell-v19'],
      delete: async (name: string) => { removed.push(name); return true; },
      open: async () => ({ match: async (request: string | Request) => entries.get(key(request)), put: async (request: string | Request, response: Response) => { entries.set(key(request), response); } }),
    },
  });
  return { handlers, entries, removed };
}

describe('Offline app updates', () => {
  it('replaces cached migrated scripts with the current network copy', async () => {
    const app = worker(async () => new Response('current-template-code'));
    const request = new Request('https://noteiq.test/_next/static/immutable/chunks/workspace.js');
    app.entries.set(request.url, new Response('broken-template-code'));
    let pending: Promise<Response> | undefined;
    app.handlers.get('fetch')?.({ request, respondWith: (response: Promise<Response>) => { pending = response; } });
    expect(pending).toBeDefined();
    expect(await (await pending)?.text()).toBe('current-template-code');
    expect(await app.entries.get(request.url)?.text()).toBe('current-template-code');
  });

  it('keeps scripts available offline', async () => {
    const app = worker(async () => { throw new Error('offline'); });
    const request = new Request('https://noteiq.test/_next/static/immutable/chunks/workspace.js');
    app.entries.set(request.url, new Response('saved-template-code'));
    let pending: Promise<Response> | undefined;
    app.handlers.get('fetch')?.({ request, respondWith: (response: Promise<Response>) => { pending = response; } });
    expect(pending).toBeDefined();
    expect(await (await pending)?.text()).toBe('saved-template-code');
  });

  it('deletes obsolete app caches without touching unrelated caches', async () => {
    const app = worker(async () => new Response());
    let pending: Promise<void> | undefined;
    app.handlers.get('activate')?.({ waitUntil: (promise: Promise<void>) => { pending = promise; } });
    expect(pending).toBeDefined();
    await pending;
    expect(app.removed).toEqual(['noteiq-shell-v14', 'noteiq-shell-v16', 'noteiq-shell-v17', 'noteiq-shell-v18']);
  });
});
