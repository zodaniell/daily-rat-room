import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';

const listSrc = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name === 'node_modules' || e.name.startsWith('.')) return [];
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return listSrc(p);
    return /\.m?js$/.test(e.name) ? [p] : [];
  });

export function registerThreeStub(srcFiles) {
  const threeNames = new Set(['Object3D']);
  for (const f of srcFiles) {
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/THREE\.([A-Za-z0-9_]+)/g)) threeNames.add(m[1]);
  }
  const stubSource = [...threeNames].map((n) => `export class ${n} { constructor() {} }`).join('\n') + '\nexport class RoundedBoxGeometry { constructor() {} }\n';
  const hooks = `
export async function resolve(specifier, context, next) {
  if (specifier === 'three' || specifier.startsWith('three/')) return { url: 'three-stub:' + specifier, shortCircuit: true };
  return next(specifier, context);
}
export async function load(url, context, next) {
  if (url.startsWith('three-stub:')) return { format: 'module', source: ${JSON.stringify(stubSource)}, shortCircuit: true };
  return next(url, context);
}
`;
  register(`data:text/javascript,${encodeURIComponent(hooks)}`);
}

export function registerThreeStubForRoot(root) {
  registerThreeStub(listSrc(path.join(root, 'src')));
}
