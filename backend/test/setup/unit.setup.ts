import { afterAll } from 'vitest';
import { getGlobalDispatcher, MockAgent, setGlobalDispatcher } from 'undici';

delete process.env.GEMINI_API_KEY;
const previous = getGlobalDispatcher();
const agent = new MockAgent();
agent.disableNetConnect();
agent.enableNetConnect(/^(?:127\.0\.0\.1|localhost)(?::\d+)?$/);
setGlobalDispatcher(agent);
afterAll(async () => {
  setGlobalDispatcher(previous);
  await agent.close();
});
