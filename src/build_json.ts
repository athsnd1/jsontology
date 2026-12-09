import * as fs from 'node:fs';
import * as $rdf from 'rdflib';
import type { NamedNode } from 'rdflib';

interface Course {
  id: string;
  courseName: string;
}

interface Lecturer {
  id: string;
  lectName: string;
  lectAge: number;
  lectPosition: string;
  handles: string[];
  teaches: string[];
}

interface Student {
  id: string;
  stdName: string;
  stdAge: number;
  stdRegNumber: string;
  offers: string[];
}

interface SchoolData {
  courses: Course[];
  lecturers: Lecturer[];
  students: Student[];
}

const store = $rdf.graph();
const base = 'http://www.semanticweb.org/user/ontologies/2026/2/School-Ontology/';
$rdf.parse(fs.readFileSync('School-Ontology.rdf', 'utf8'), store, base, 'application/rdf+xml');

const NS_URI = 'http://www.semanticweb.org/user/ontologies/2026/2/School-Ontology#';
const NS = (name: string): NamedNode => $rdf.sym(NS_URI + name);
const RDF_TYPE: NamedNode = $rdf.sym('http://www.w3.org/1999/02/22-rdf-syntax-ns#type');

const local = (term: { value: string }): string => term.value.split('#').pop() ?? term.value;

// All individuals of a given class, e.g. every Lecturer
const individualsOf = (cls: NamedNode): NamedNode[] => store.each(null, RDF_TYPE, cls) as NamedNode[];

// One value of a property, as text (empty string if missing)
const text = (subject: NamedNode, prop: NamedNode): string => store.any(subject, prop, null)?.value ?? '';

// One value of a property, as a number
const num = (subject: NamedNode, prop: NamedNode): number => Number(text(subject, prop));

// Every linked individual of a property, as a list of ids
const links = (subject: NamedNode, prop: NamedNode): string[] =>
  store.each(subject, prop, null).map(local);

const courses: Course[] = individualsOf(NS('Course')).map((c) => ({
  id: local(c),
  courseName: text(c, NS('courseName')),
}));

const lecturers: Lecturer[] = individualsOf(NS('Lecturer')).map((l) => ({
  id: local(l),
  lectName: text(l, NS('lectName')),
  lectAge: num(l, NS('lectAge')),
  lectPosition: text(l, NS('lectPosition')),
  handles: links(l, NS('handles')),
  teaches: links(l, NS('teaches')),
}));

const students: Student[] = individualsOf(NS('Student')).map((s) => ({
  id: local(s),
  stdName: text(s, NS('stdName')),
  stdAge: num(s, NS('stdAge')),
  stdRegNumber: text(s, NS('stdRegNumber')),
  offers: links(s, NS('offers')),
}));

const data: SchoolData = { courses, lecturers, students };

fs.writeFileSync('output.json', JSON.stringify(data, null, 2));
console.log('Wrote output.json:', courses.length, 'courses,', lecturers.length, 'lecturers,', students.length, 'students');