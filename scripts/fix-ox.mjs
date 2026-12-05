// Postinstall guard for a broken upstream type file.
//
// `@base-org/account` may install a nested `ox@0.6.x` whose
// `_types/core/Log.d.ts` is truncated, which breaks `tsc` ("'*/' expected").
// We don't use the Coinbase connector, and the hoisted `ox` (0.14.x) is valid,
// so if the nested 0.6.x copy exists we remove it and let Node resolve the
// hoisted version. Also pinned via package.json "overrides".
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const nested = join(process.cwd(), 'node_modules', '@base-org', 'account', 'node_modules', 'ox');
const pkg = join(nested, 'package.json');

try {
  if (existsSync(pkg)) {
    const { version } = JSON.parse(readFileSync(pkg, 'utf8'));
    if (String(version).startsWith('0.6.')) {
      rmSync(nested, { recursive: true, force: true });
      console.log(`[fix-ox] removed broken nested ox@${version}; using hoisted ox instead.`);
    }
  }
} catch (err) {
  console.warn('[fix-ox] skipped:', err?.message ?? err);
}
