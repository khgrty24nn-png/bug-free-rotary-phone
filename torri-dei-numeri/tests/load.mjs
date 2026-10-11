// Carica i file "puri" di src/ senza DOM, esattamente come sono nel gioco.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const read = f => readFileSync(join(root, f), 'utf8');

export function loadPure() {
  const src = '"use strict";\n' + read('40-rules.js') + '\n' + read('41-questions.js') + '\nreturn { Rules, Questions };';
  return new Function(src)();
}
