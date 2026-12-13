import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from './server-app.ts';

let cachedApp: ReturnType<typeof createApp> | null = null;

export default function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    if (!cachedApp) {
      cachedApp = createApp();
    }
    return cachedApp(req as never, res as never);
  } catch (error) {
    console.error('Serverless handler initialization error:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error:
          error instanceof Error
            ? `Server initialization failed: ${error.message}`
            : 'Server initialization failed.',
      })
    );
  }
}
