/**
 * Cloudflare Pages Function (`functions/api/v1/[[path]].ts`):
 * Proxies same-origin `/api/v1/*` requests from the PWA to the shared Fable FastAPI backend
 * (`https://fable-api-cbo8.onrender.com/api/v1/*`).
 *
 * Benefits:
 * 1. Eliminates browser CORS failures even when `FABLE_CORS_ORIGINS` is unset on Render.
 * 2. Eliminates CORS preflight OPTIONS latency on mobile networks.
 */
const ALLOWED_FORWARD_HEADERS = [
  'accept',
  'authorization',
  'content-type',
  'if-none-match',
  'if-modified-since',
];

export async function onRequest(context: {
  request: Request;
  env?: { FABLE_BACKEND_ORIGIN?: string };
}): Promise<Response> {
  const backendOrigin =
    context.env?.FABLE_BACKEND_ORIGIN?.replace(/\/+$/, '') ||
    'https://fable-api-eosin.vercel.app';

  const incomingUrl = new URL(context.request.url);
  const targetUrl = `${backendOrigin}${incomingUrl.pathname}${incomingUrl.search}`;

  const headers = new Headers();
  for (const name of ALLOWED_FORWARD_HEADERS) {
    const val = context.request.headers.get(name);
    if (val) headers.set(name, val);
  }

  try {
    const upstreamResponse = await fetch(targetUrl, {
      method: context.request.method,
      headers,
      body:
        context.request.method !== 'GET' && context.request.method !== 'HEAD'
          ? context.request.body
          : undefined,
      signal: AbortSignal.timeout(15000),
    });

    const responseHeaders = new Headers(upstreamResponse.headers);
    responseHeaders.set('Access-Control-Allow-Origin', incomingUrl.origin);
    responseHeaders.set('X-Content-Type-Options', 'nosniff');

    return new Response(upstreamResponse.body, {
      status: upstreamResponse.status,
      statusText: upstreamResponse.statusText,
      headers: responseHeaders,
    });
  } catch {
    return new Response(JSON.stringify({ detail: 'Upstream API unavailable' }), {
      status: 502,
      headers: {
        'Content-Type': 'application/json',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }
}
