import { copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
for (const [source, target] of [
  ['miniprogram/data/knowledge.js', 'cloudfunctions/ask/knowledge.js'],
  ['miniprogram/utils/retrieval.js', 'cloudfunctions/ask/retrieval.js']
]) {
  copyFileSync(resolve(root, source), resolve(root, target));
  console.log(`已同步 ${target}`);
}
