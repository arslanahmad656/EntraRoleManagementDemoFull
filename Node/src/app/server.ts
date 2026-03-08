import { loadConfig } from '../config/env';
import { buildApp } from './build-app';

async function start(): Promise<void> {
  const config = loadConfig();
  const app = await buildApp({
    config
  });

  try {
    await app.listen({
      host: '0.0.0.0',
      port: config.PORT
    });
  } catch (error) {
    app.log.error({ err: error }, 'Failed to start server');
    process.exitCode = 1;
  }
}

void start();
