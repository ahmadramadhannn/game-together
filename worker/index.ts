/**
 * Togetherland on Cloudflare Workers.
 *
 * Static assets (the Vite build in `dist/`) are served by the ASSETS
 * binding; `/ws` and `/api/status` are forwarded to the single `Park`
 * Durable Object that owns the shared multiplayer state (see park.ts).
 */
import { Park } from './park';
import { MAINTENANCE_HTML } from './maintenance';

export { Park };

export interface Env {
  ASSETS: Fetcher;
  PARK: DurableObjectNamespace<Park>;
  /** "true" closes the park: every route serves the maintenance page. */
  MAINTENANCE?: string;
}

const PARK_NAME = 'togetherland-park';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (env.MAINTENANCE === 'true') {
      if (url.pathname === '/api/status' || url.pathname === '/api/health') {
        return Response.json(
          { ok: false, maintenance: true, park: 'Togetherland', message: 'The park is closed for maintenance. Please check back soon.' },
          { status: 503, headers: { 'cache-control': 'no-store', 'retry-after': '3600' } },
        );
      }
      return new Response(MAINTENANCE_HTML, {
        status: 503,
        headers: {
          'content-type': 'text/html; charset=utf-8',
          'cache-control': 'no-store',
          'retry-after': '3600',
          'x-robots-tag': 'noindex',
        },
      });
    }

    if (url.pathname === '/ws') {
      if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
        return new Response('This gate only speaks WebSocket.', { status: 426 });
      }
      const stub = env.PARK.get(env.PARK.idFromName(PARK_NAME));
      return stub.fetch(request);
    }

    if (url.pathname === '/api/status' || url.pathname === '/api/health') {
      const stub = env.PARK.get(env.PARK.idFromName(PARK_NAME));
      return stub.fetch('https://park.internal/api/status');
    }

    return env.ASSETS.fetch(request);
  },
};
