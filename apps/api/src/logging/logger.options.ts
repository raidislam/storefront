import type { Params } from 'nestjs-pino';

const secretKeys = [
  'password',
  'passwordHash',
  'apiKey',
  'secret',
  'token',
  'authorization',
  'cookie',
];

export const redactPaths = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-shopify-hmac-sha256"]',
  'req.headers["x-wc-webhook-signature"]',
  'res.headers["set-cookie"]',
  // Objects passed to the logger by application code, at the top or one level down.
  ...secretKeys,
  ...secretKeys.map((key) => `*.${key}`),
];

export const loggerOptions: Params = {
  pinoHttp: {
    redact: { paths: redactPaths, censor: '[REDACTED]' },
    serializers: {
      // Query strings can carry tokens, so only the path is logged.
      req: (req: { url?: string; query?: unknown; params?: unknown }) => {
        const { query: _query, params: _params, ...rest } = req;
        return { ...rest, url: req.url?.split('?')[0] };
      },
    },
  },
};
