import pino from 'pino';

export function createLogger(environment: string): pino.Logger {
  return pino({
    level: environment === 'production' ? 'info' : 'debug',
    redact: {
      paths: [
        'req.headers.authorization',
        'request.headers.authorization',
        'response.headers.authorization',
        'authorization',
        'clientSecret',
        'token',
        'accessToken'
      ],
      censor: '[REDACTED]'
    },
    ...(environment === 'production'
      ? {}
      : {
          transport: {
            target: 'pino-pretty',
            options: {
              colorize: true,
              ignore: 'pid,hostname'
            }
          }
        })
  });
}
