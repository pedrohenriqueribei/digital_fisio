import 'dotenv/config';
import { createServer } from 'node:http';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkMysqlHealth, closeMysqlPool, initializeMysqlSchema } from './src/db/mysql.ts';
import { registerApiRoutes } from './server/routes/api.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number.parseInt(process.env.PORT || '3000', 10) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function startServer() {
  if (process.env.MYSQL_HOST || process.env.DATABASE_URL) {
    try {
      const schemaResult = await initializeMysqlSchema();
      console.log(
        `MySQL schema ready on "${schemaResult.database}" (${schemaResult.tablesCount} tables).`
      );
    } catch (error) {
      console.error(
        'MySQL schema initialization warning:',
        error instanceof Error ? error.message : String(error)
      );
    }
  }

  const app = express();
  const httpServer = createServer(app);
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'digital-fisio',
    });
  });

  app.get('/api/db/health', async (_req, res) => {
    try {
      const health = await checkMysqlHealth();
      if (!health.connected) {
        return res.status(503).json({
          connected: false,
          host: health.host,
          port: health.port,
          database: health.database,
          sslEnabled: health.sslEnabled,
          errorCode: health.errorCode || 'UNAVAILABLE',
        });
      }
      return res.json({
        connected: true,
        host: health.host,
        port: health.port,
        database: health.database,
        version: health.version,
        tablesCount: health.tablesCount,
        sslEnabled: health.sslEnabled,
      });
    } catch {
      return res.status(503).json({
        connected: false,
        errorCode: 'UNAVAILABLE',
      });
    }
  });

  registerApiRoutes(app);

  if (!isProd) {
    if (process.env.K_SERVICE && process.env.DISABLE_HMR === undefined) {
      process.env.DISABLE_HMR = 'true';
    }
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: !hmrDisabled,
        ws: hmrDisabled ? false : { server: httpServer },
        watch: hmrDisabled ? null : {},
      },
      appType: 'spa',
    });
    if (hmrDisabled) {
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript').send(`
const sheetsMap = new Map();
let lastInsertedStyle;
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement('afterend', style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Digital Fisio server listening on http://0.0.0.0:${PORT}`);
  });

  const shutdown = async () => {
    httpServer.close(async () => {
      await closeMysqlPool();
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start Digital Fisio server:', err);
  process.exit(1);
});
