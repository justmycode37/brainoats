import { cp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

await rm('dist', { recursive: true, force: true });
await cp('public', 'dist', { recursive: true });
const files = (await readdir('dist', { recursive: true, withFileTypes: true }))
  .filter((f) => f.isFile() && f.name !== 'sw.js' && f.name !== 'og.png' && !f.name.startsWith('.'))
  .map((f) => `${f.parentPath ?? f.path}/${f.name}`.replace(/^dist/, '')).sort();
const hash = createHash('sha256').update(await readFile('vercel.json')); // the cache keeps headers too
for (const f of files) hash.update(f).update(await readFile(`dist${f}`));
const list = files.map((f) => (f === '/index.html' ? '/' : f));
const sw = await readFile('dist/sw.js', 'utf8');
await writeFile('dist/sw.js', sw.replace('__VERSION__', hash.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(list)));
console.log(`dist: ${files.length} files`);
