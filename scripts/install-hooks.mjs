// Points git at the committed hooks. Does nothing outside a git checkout (for example on a deploy server).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

if (existsSync('.git')) {
  try {
    execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { stdio: 'ignore' });
  } catch {
    // git is not available: skip the hook, it is a convenience.
  }
}
