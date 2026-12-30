// Write the channel blocklist into src/blocked-channels.ts before the build. That file is gitignored, so no
// channel id lives in this repository, and nothing compiles without it: a missing list can't pass for an empty one.
// The list is JSON: {"channels": [{"id": "C...", "name": "..."}]}, at $SLACK_BLOCKLIST or
// ~/.local/share/slack-blocklist/channels.json. No readable list, no build.
import { readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const path = process.env.SLACK_BLOCKLIST ?? join(homedir(), '.local/share/slack-blocklist/channels.json');
const { channels } = JSON.parse(readFileSync(path, 'utf8'));
if (!Array.isArray(channels)) throw new Error(`${path}: "channels" is not a list`);
const list = channels.map(({ id, name }) => {
  if (!/^[CGD][A-Z0-9]{6,}$/.test(id ?? '') || !name) {
    throw new Error(`${path}: bad entry ${JSON.stringify({ id, name })}`);
  }
  return { id, name };
});
writeFileSync(
  new URL('../src/blocked-channels.ts', import.meta.url),
  `import type { BlockedChannel } from './channel-blocklist.js';\n\nexport const BLOCKED_CHANNELS: readonly BlockedChannel[] = ${JSON.stringify(list)};\n`,
);
console.log(`blocklist stamped: ${list.length} channel(s)`);
