const ALLOWED_FORWARD_HEADERS = [
  'accept',
  'authorization',
  'content-type',
  'if-none-match',
  'if-modified-since',
];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/v1')) {
      const backendOrigin = (
        env.FABLE_BACKEND_ORIGIN || 'https://fable-api-eosin.vercel.app'
      ).replace(/\/+$/, '');
      const targetUrl = backendOrigin + url.pathname + url.search;
      const headers = new Headers();
      for (const name of ALLOWED_FORWARD_HEADERS) {
        const val = request.headers.get(name);
        if (val) headers.set(name, val);
      }
      try {
        const upstream = await fetch(targetUrl, {
          method: request.method,
          headers,
          body:
            request.method !== 'GET' && request.method !== 'HEAD'
              ? request.body
              : undefined,
          signal: AbortSignal.timeout(15000),
        });
        const respHeaders = new Headers(upstream.headers);
        respHeaders.set('Access-Control-Allow-Origin', url.origin);
        respHeaders.set('X-Content-Type-Options', 'nosniff');
        return new Response(upstream.body, {
          status: upstream.status,
          statusText: upstream.statusText,
          headers: respHeaders,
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
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Not Found', { status: 404 });
  },
};
