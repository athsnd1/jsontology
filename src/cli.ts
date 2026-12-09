import * as fs from 'node:fs';
import { ontologyToJson } from './ontology_to_json.js';

const [input, output = 'output.json'] = process.argv.slice(2);

if (!input) {
  console.error('Usage: pnpm exec tsx cli.ts <ontology-file> [output-file]');
  process.exit(1);
}

const data = ontologyToJson(input, { replaceUnderscores: true });
fs.writeFileSync(output, JSON.stringify(data, null, 2));
console.log(`Wrote ${output} with classes: ${Object.keys(data).join(', ')}`);