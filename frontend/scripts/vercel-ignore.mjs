import { spawnSync } from 'node:child_process';

const base = process.env.VERCEL_GIT_PREVIOUS_SHA;
const commit = process.env.VERCEL_GIT_COMMIT_SHA;
// Each verified release requires the frontend to publish the same commit as the API.
if (
  process.env.VERCEL_ENV === 'production' ||
  !base ||
  !commit ||
  ![base, commit].every((sha) => /^[a-f0-9]{40}$/iu.test(sha))
)
  process.exit(1);

const diff = spawnSync('git', ['diff', '--quiet', base, commit, '--', '.']);
process.exit(diff.status === 0 ? 0 : 1);
