import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'widget',
          include: ['tests/slug.test.js', 'tests/store.test.js', 'tests/api.test.js', 'tests/issue-url.test.js', 'tests/match.test.js', 'tests/jwt.test.js', 'tests/fb.test.js', 'tests/claim.test.js', 'tests/profile.test.js', 'tests/vouch.test.js', 'tests/warrant-lib.test.js', 'tests/warrant-sync.test.js'],
          environment: 'node',
          setupFiles: ['./tests/setup-widget.js']
        }
      },
      {
        extends: true,
        test: {
          name: 'worker',
          include: ['tests/worker.test.js', 'tests/engagement.test.js', 'tests/api-v1.test.js'],
          fileParallelism: false
        },
        // JWT_SECRET is a Worker secret in prod/staging, and since #1391
        // the Worker refuses to run without one (or with a value that is
        // public in git history). Test-only value, never deployed.
        plugins: [
          cloudflareTest({
            wrangler: { configPath: './worker/wrangler.toml' },
            miniflare: { bindings: { JWT_SECRET: 'vitest-only-' + 'jwt-secret' } }
          })
        ]
      }
    ]
  }
});
