import { createEnvSchema } from './env-schema.js';
import { productionConfigIssues } from './production-guards.js';

const production = process.env.NODE_ENV === 'production';
const deployment = productionConfigIssues(process.env);
if (deployment.errors.length)
  throw new Error(
    'Invalid production configuration:\n' +
      deployment.errors.map((error) => '- ' + error).join('\n'),
  );

const envSchema = createEnvSchema(production);
const result = envSchema.safeParse(process.env);

if (!result.success) {
  const issues = result.error.issues.map(({ path, message }) => `- ${path.join('.')}: ${message}`);
  throw new Error(`Invalid backend environment configuration:\n${issues.join('\n')}`);
}

export const env = {
  ...result.data,
  ENABLE_AI_DEV_ROUTES: result.data.NODE_ENV !== 'production' && result.data.ENABLE_AI_DEV_ROUTES,
};
export const productionWarnings = deployment.warnings;
