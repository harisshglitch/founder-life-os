// @vitest-environment node
import { describe, it, expect, afterEach } from 'vitest';
import net from 'node:net';
import { createAppServer } from './server.mjs';

function sendRawHttp(port, rawRequest) {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host: '127.0.0.1', port }, () => {
      socket.write(rawRequest);
    });
    let data = '';
    socket.on('data', (chunk) => {
      data += chunk.toString('utf8');
    });
    socket.on('end', () => resolve(data));
    socket.on('error', reject);
  });
}

describe('server.mjs hardening (Finding #9)', () => {
  let server = null;

  afterEach(async () => {
    if (server) {
      await new Promise((resolve) => server.close(() => resolve()));
      server = null;
    }
  });

  it('survives malformed Host header without crashing and blocks path traversal', async () => {
    server = createAppServer();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Expected TCP port');

    const badHostResp = await sendRawHttp(
      addr.port,
      'GET /health HTTP/1.1\r\nHost: invalid host:::99999\r\nConnection: close\r\n\r\n'
    );
    expect(badHostResp).toContain('200 OK');
    expect(badHostResp).toContain('"ok":true');

    const traversalResp = await sendRawHttp(
      addr.port,
      'GET /../package.json HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n'
    );
    expect(traversalResp).not.toContain('"vitest"');
    expect(traversalResp).toMatch(/HTTP\/1\.1 (400|404)/);

    const swKillResp = await sendRawHttp(
      addr.port,
      'GET /sw.js HTTP/1.1\r\nHost: localhost:4173\r\nConnection: close\r\n\r\n'
    );
    expect(swKillResp).toContain('200 OK');
    expect(swKillResp).toContain('self.registration.unregister()');
    expect(swKillResp).toContain('no-cache, no-store, must-revalidate');
  });
});
