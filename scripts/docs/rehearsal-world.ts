import { fakeUpstream } from '../../backend/test/fakes/fake-upstream.js';

const fake = await fakeUpstream({
  port: Number(process.env.WEATHERWISE_REHEARSAL_WORLD_PORT),
  world: true,
});
console.log('Fixture weather is ready.');
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.once(signal, () => {
    void fake.close();
  });
