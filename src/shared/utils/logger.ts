import pino from 'pino';
import { config } from '../../config/env';

/**
 * Structured logger. Pretty-prints in development; emits JSON in production
 * so logs are machine-parseable by aggregators.
 */
export const logger = pino({
  level: config.LOG_LEVEL,
  ...(config.isProd
    ? {}
    : {
        transport: {
          target: 'pino-pretty',
          options: { colorize: true, translateTime: 'SYS:standard', ignore: 'pid,hostname' },
        },
      }),
});
