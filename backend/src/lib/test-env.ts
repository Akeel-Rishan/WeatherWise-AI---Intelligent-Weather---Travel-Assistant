export function isTestEnv(env: NodeJS.ProcessEnv = process.env) {
  return env.NODE_ENV === 'test';
}
