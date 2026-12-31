import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Writable } from 'node:stream';
import { pinoHttp, type Options } from 'pino-http';
import { loggerOptions } from './logger.options.js';

it('keeps credentials and query strings out of the logs', async () => {
  const lines: string[] = [];
  const logger = pinoHttp(
    loggerOptions.pinoHttp as Options,
    new Writable({
      write(chunk, _encoding, done) {
        lines.push(String(chunk));
        done();
      },
    }),
  );
  const server = createServer((req, res) => {
    logger(req, res);
    logger.logger.info({ password: 'leak-1', body: { apiKey: 'leak-2' } }, 'app log');
    res.setHeader('set-cookie', 'sf_session=leak-3');
    res.end();
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const { port } = server.address() as AddressInfo;
  await fetch(`http://127.0.0.1:${port}/path?token=leak-4`, {
    headers: {
      authorization: 'Bearer leak-5',
      cookie: 'sf_session=leak-6',
      'x-shopify-hmac-sha256': 'leak-7',
      'x-wc-webhook-signature': 'leak-8',
    },
  });
  await new Promise((resolve) => server.close(resolve));

  const output = lines.join('');
  expect(output).toContain('/path');
  expect(output).toContain('[REDACTED]');
  expect(output).not.toMatch(/leak-\d/);
});
