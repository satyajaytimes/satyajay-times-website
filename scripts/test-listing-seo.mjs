import test from 'node:test';
import assert from 'node:assert/strict';
import { servePublicPage } from '../page-response.mjs';
import { onRequestGet } from '../functions/index.js';

const template = '<html lang="hi"><head><title>Home</title><script type="application/ld+json">{"@type":"NewsMediaOrganization"}</script><script type="module" src="/app.js"></script></head><body><div id="root"></div></body></html>';

test('listing responses preserve the app root without flashing an alternate news layout', async (t) => {
  const database = t.mock.method(globalThis, 'fetch', async () => { throw new Error('Database unavailable'); });
  for (const path of ['/', '/category/faridabad', '/category/haryana/', '/videos']) {
    const response = await servePublicPage({
      request: new Request('https://satyajaytimes.com' + path),
      env: { ASSETS: { fetch: async () => new Response(template) } },
    });
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.equal(html.match(/<body>([\s\S]*)<\/body>/)[1], '<div id="root"></div>');
    assert.ok(html.includes('/app.js'));
    if (path === '/') assert.ok(html.includes('NewsMediaOrganization'));
    else assert.ok(html.includes(`href="https://satyajaytimes.com${path.replace(/\/$/, '')}"`));
  }
  assert.equal(database.mock.callCount(), 0, 'listing HTML must not wait for the news database');
  assert.equal(onRequestGet, servePublicPage);
});

test('missing templates preserve the asset error response', async () => {
  const response = await servePublicPage({ request: new Request('https://satyajaytimes.com/'), env: { ASSETS: { fetch: async () => new Response('Unavailable', { status: 503 }) } } });
  assert.equal(response.status, 503);
});
