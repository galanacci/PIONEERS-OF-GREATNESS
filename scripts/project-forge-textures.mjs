import sharp from 'sharp';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const scratch = await mkdtemp(join(tmpdir(), 'forge-projection-'));
try {
    await Promise.all(['front', 'back'].map((side) => sharp(resolve(root,
        `src/collections/products/forge-denim-jacket-${side}-cutout.webp`))
        .png().toFile(join(scratch, `${side}.png`))));
    const blender = process.env.BLENDER_PATH || (process.platform === 'win32'
        ? 'C:\\Program Files\\Blender Foundation\\Blender 5.2\\blender.exe' : 'blender');
    const result = spawnSync(blender, ['-b', '-t', '2', '--python-exit-code', '1', '--python',
        resolve(root, 'scripts/build-forge-model.py'), '--', scratch], { stdio: 'inherit' });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`Projection failed: exit ${result.status}`);
} finally {
    const temporaryRelative = relative(resolve(tmpdir()), resolve(scratch));
    if (!temporaryRelative || temporaryRelative.startsWith('..') || isAbsolute(temporaryRelative)
        || !basename(scratch).startsWith('forge-projection-')) {
        throw new Error('Refusing to remove an unexpected temporary directory');
    }
    await rm(scratch, { recursive: true, force: true });
}
