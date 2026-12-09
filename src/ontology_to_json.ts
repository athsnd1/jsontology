import * as fs from 'node:fs';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as $rdf from 'rdflib';
import type { Literal, NamedNode } from 'rdflib';

export type JsonValue = string | number | boolean;
export type PropertyValue = JsonValue | JsonValue[];

// One individual from the ontology: its id plus one key per property it has
export interface OntologyIndividual {
  id: string;
  [property: string]: PropertyValue;
}

// Individuals grouped by class name, e.g. { Lecturer: [...], Student: [...] }
export type OntologyJson = Record<string, OntologyIndividual[]>;

export interface OntologyToJsonOptions {
  /** MIME type of the file. If left out, it is guessed from the file extension. */
  format?: string;
  /** Base URI for relative names in the file. Defaults to the file's own location. */
  baseUri?: string;
  /** Turn underscores into spaces in text values: Emmanuel_Ambrose -> Emmanuel Ambrose */
  replaceUnderscores?: boolean;
}

const FORMATS: Record<string, string> = {
  '.rdf': 'application/rdf+xml',
  '.owl': 'application/rdf+xml',
  '.xml': 'application/rdf+xml',
  '.ttl': 'text/turtle',
  '.n3': 'text/n3',
  '.nt': 'application/n-triples',
};

const NUMERIC_TYPES = new Set([
  'integer', 'int', 'long', 'short', 'byte', 'decimal', 'double', 'float',
  'nonNegativeInteger', 'positiveInteger', 'negativeInteger', 'nonPositiveInteger',
  'unsignedInt', 'unsignedLong', 'unsignedShort', 'unsignedByte',
]);

const RDF_TYPE: NamedNode = $rdf.sym('http://www.w3.org/1999/02/22-rdf-syntax-ns#type');
const NAMED_INDIVIDUAL: NamedNode = $rdf.sym('http://www.w3.org/2002/07/owl#NamedIndividual');

// Last part of a URI: ...#Ambrose -> Ambrose, or .../Ambrose -> Ambrose
const local = (term: { value: string }): string => term.value.split(/[#/]/).pop() ?? term.value;

export function ontologyToJson(filePath: string, options: OntologyToJsonOptions = {}): OntologyJson {
  const resolved = path.resolve(filePath);
  const format = options.format ?? FORMATS[path.extname(resolved).toLowerCase()];
  if (!format) {
    throw new Error(`Cannot tell the format of "${filePath}". Pass options.format, e.g. "text/turtle".`);
  }

  const store = $rdf.graph();
  const baseUri = options.baseUri ?? pathToFileURL(resolved).href;
  $rdf.parse(fs.readFileSync(resolved, 'utf8'), store, baseUri, format);

  const clean = (text: string): string => (options.replaceUnderscores ? text.replace(/_/g, ' ') : text);

  // Convert one value from the graph into a plain JSON value
  const convert = (term: { termType: string; value: string }): { value: JsonValue; isLink: boolean } => {
    if (term.termType === 'Literal') {
      const datatype = (term as Literal).datatype?.value ?? '';
      const typeName = datatype.split('#').pop() ?? '';
      if (NUMERIC_TYPES.has(typeName)) return { value: Number(term.value), isLink: false };
      if (typeName === 'boolean') return { value: term.value === 'true' || term.value === '1', isLink: false };
      return { value: clean(term.value), isLink: false };
    }
    // A link to another individual: keep just its id
    return { value: term.termType === 'NamedNode' ? local(term) : term.value, isLink: true };
  };

  const result: OntologyJson = {};

  for (const subject of store.each(null, RDF_TYPE, NAMED_INDIVIDUAL) as NamedNode[]) {
    const classNames = (store.each(subject, RDF_TYPE, null) as NamedNode[])
      .filter((t) => t.value !== NAMED_INDIVIDUAL.value)
      .map(local);

    // Collect every value of every property
    const collected = new Map<string, { values: JsonValue[]; isLink: boolean }>();
    for (const st of store.statementsMatching(subject, null, null)) {
      if (st.predicate.value === RDF_TYPE.value) continue;
      const key = local(st.predicate);
      const { value, isLink } = convert(st.object);
      const entry = collected.get(key) ?? { values: [], isLink };
      entry.values.push(value);
      collected.set(key, entry);
    }

    const individual: OntologyIndividual = { id: local(subject) };
    for (const [key, { values, isLink }] of collected) {
      // Links are always lists; plain data is a single value unless there are several
      individual[key] = isLink || values.length > 1 ? values : values[0]!;
    }

    // An individual with no class goes under "Thing"
    for (const className of classNames.length > 0 ? classNames : ['Thing']) {
      (result[className] ??= []).push(individual);
    }
  }

  return result;
}