import * as fs from 'node:fs';
import * as $rdf from 'rdflib';
import type { NamedNode } from 'rdflib';

const store = $rdf.graph();
const base = 'http://www.semanticweb.org/user/ontologies/2026/2/School-Ontology/';
$rdf.parse(fs.readFileSync('School-Ontology.rdf', 'utf8'), store, base, 'application/rdf+xml');

const RDF_TYPE: NamedNode = $rdf.sym('http://www.w3.org/1999/02/22-rdf-syntax-ns#type');
const NAMED_INDIVIDUAL: NamedNode = $rdf.sym('http://www.w3.org/2002/07/owl#NamedIndividual');

// Turn a full URI into just its last part, e.g. ...#Ambrose -> Ambrose
const local = (term: { value: string }): string => term.value.split('#').pop() ?? term.value;

const individuals = store.each(null, RDF_TYPE, NAMED_INDIVIDUAL) as NamedNode[];
console.log('Individuals found:', individuals.length, '\n');

for (const person of individuals) {
  const types: string[] = (store.each(person, RDF_TYPE, null) as NamedNode[])
    .filter((t) => t.value !== NAMED_INDIVIDUAL.value)
    .map(local);

  console.log(local(person), '->', types.join(', '));

  for (const st of store.statementsMatching(person, null, null)) {
    if (st.predicate.value === RDF_TYPE.value) continue;
    const obj = st.object;
    console.log('   ', local(st.predicate), ':', obj.termType === 'NamedNode' ? local(obj) : obj.value);
  }
}