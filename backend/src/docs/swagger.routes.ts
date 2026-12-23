import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';

import { API_PREFIX } from '../config/constants.js';
import { apiVersion, buildOpenApiDocument } from './openapi.js';

const options = {
  customSiteTitle: `WeatherWise AI API · ${apiVersion}`,
  swaggerOptions: { url: `${API_PREFIX}/docs.json`, validatorUrl: null },
};

// Resolve Swagger's relative assets from both /api/docs and /api/docs/.
const html = swaggerUi
  .generateHTML(undefined, options)
  .replace('<head>', `<head>\n<base href="${API_PREFIX}/docs/">`);

export const swaggerRouter = Router();

swaggerRouter.get('/docs.json', (_req, res) => {
  res.json(buildOpenApiDocument());
});

swaggerRouter.get('/docs', (_req, res) => {
  res.type('html').send(html);
});

swaggerRouter.use('/docs', ...swaggerUi.serveFiles(undefined, options));
