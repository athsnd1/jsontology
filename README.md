# jsontology

Convert any OWL/RDF ontology file into clean, typed JSON, using [rdflib.js](https://github.com/linkeddata/rdflib.js) and TypeScript.

The converter reads the individuals (instances) in an ontology and groups them by class. Numbers and booleans come out as real JSON numbers and booleans, and links between individuals come out as lists of ids.

## Requirements

- Node.js 18 or newer
- [pnpm](https://pnpm.io)

## Setup

```bash
pnpm add rdflib
pnpm add -D typescript tsx @types/node
```

Add a `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "types": ["node"],
    "esModuleInterop": true,
    "skipLibCheck": true,
    "noEmit": true
  },
  "include": ["src"]
}
```

## Files

| File                  | Purpose                                                        |
| --------------------- | -------------------------------------------------------------- |
| `ontology_to_json.ts` | The reusable helper. Exports `ontologyToJson()` and its types. |
| `cli.ts`              | Command-line entry point for converting a file.                |

## Usage

### From the command line

```bash
pnpm exec tsx cli.ts <ontology-file> [output-file]
```

The output file is optional and defaults to `output.json`.

```bash
pnpm exec tsx cli.ts School-Ontology.rdf
pnpm exec tsx cli.ts School-Ontology.rdf my-output.json
```

The command line always turns underscores in text values into spaces (see `replaceUnderscores` below).

### From your own code

```ts
import { ontologyToJson } from './ontology_to_json.js';

const data = ontologyToJson('School-Ontology.rdf', { replaceUnderscores: true });
console.log(data.Lecturer);
```

The `.js` extension in the import is intentional. TypeScript's modern module setting expects it, and `tsx` maps it to the `.ts` file.

### Options

| Option               | Type      | Default                  | Description                                                                          |
| -------------------- | --------- | ------------------------ | ------------------------------------------------------------------------------------ |
| `format`             | `string`  | guessed from file extension | MIME type of the file, e.g. `"text/turtle"`. Needed only for unrecognised extensions. |
| `baseUri`            | `string`  | the file's own location  | Base URI used to resolve relative names in the file.                                 |
| `replaceUnderscores` | `boolean` | `false`                  | Turn underscores into spaces in text values: `Emmanuel_Ambrose` becomes `Emmanuel Ambrose`. |

## Supported formats

| Extension              | Format       |
| ---------------------- | ------------ |
| `.rdf`, `.owl`, `.xml` | RDF/XML      |
| `.ttl`                 | Turtle       |
| `.n3`                  | Notation3    |
| `.nt`                  | N-Triples    |

## Output shape

The result is an object keyed by class name. Each class holds a list of its individuals. Every individual has an `id` plus one key per property.

```json
{
  "Lecturer": [
    {
      "id": "Ambrose",
      "handles": ["CSC311"],
      "teaches": ["Geetee"],
      "lectAge": 35,
      "lectName": "Emmanuel Ambrose",
      "lectPosition": "Exams Officer"
    }
  ],
  "Student": [
    {
      "id": "Geetee",
      "offers": ["CSC314"],
      "stdAge": 22,
      "stdName": "Nnanna Geetee",
      "stdRegNumber": "055"
    }
  ],
  "Course": [
    {
      "id": "CSC311",
      "courseName": "Data Structures and Algorithms"
    }
  ]
}
```

### How values are converted

- **Numbers:** values declared with a numeric datatype (`xsd:integer`, `xsd:decimal`, `xsd:double` and similar) become JSON numbers.
- **Booleans:** values declared `xsd:boolean` become `true` or `false`.
- **Text:** everything else stays a string. Values such as `"055"` are kept as text, so leading zeros are preserved.
- **Links:** a property that points to another individual always becomes a list of ids, even when there is only one, so the shape stays predictable.
- **Plain data:** a data property becomes a single value, or a list if the individual has several values for it.
- **Ids:** names are shortened to the part after the last `#` or `/`, so `.../School-Ontology#Ambrose` becomes `Ambrose`.

## Types

`ontology_to_json.ts` exports these types:

```ts
type JsonValue = string | number | boolean;
type PropertyValue = JsonValue | JsonValue[];

interface OntologyIndividual {
  id: string;
  [property: string]: PropertyValue;
}

type OntologyJson = Record<string, OntologyIndividual[]>;
```

## Limitations

- Only individuals declared as `owl:NamedIndividual` are exported. This is what Protégé produces.
- No reasoning is applied. An individual is listed only under the classes it is directly declared as, not under parent classes. For example, a `Lecturer` does not also appear under `Person`.
- An individual with several classes appears under each of them.
- An individual with no class is listed under `Thing`.
- The class and property definitions themselves (the schema) are not exported, only the individuals.
- JSON-LD files are not supported.
- If an ontology has a property literally named `id`, it will overwrite the individual's `id` field.