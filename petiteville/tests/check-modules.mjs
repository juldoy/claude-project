#!/usr/bin/env node
// Vérifie les règles d'architecture de src/ (voir « Standards » dans CLAUDE.md) :
//  1. un module n'exécute rien au chargement : au niveau supérieur, seulement des imports, des fonctions
//     et des constantes simples (littéraux, tableaux/objets littéraux, fonctions fléchées). Le reste va dans init().
//  2. chaque PV.xxx utilisé est déclaré dans src/core/state.js (attrape les fautes de frappe, ex. PV.insdie).
//  3. un nom de fonction/variable de premier niveau n'existe que dans un seul module (pas de doublon type buildPark).
import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'acorn';

const SRC = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'src');
const files = [];
(function walk(d) {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f);
    fs.statSync(p).isDirectory() ? walk(p) : p.endsWith('.js') && files.push(p);
  }
})(SRC);

const errs = [];
const pure = n => {
  if (!n) return true;
  switch (n.type) {
    case 'Literal':
    case 'ArrowFunctionExpression':
    case 'FunctionExpression':
      return true;
    case 'TemplateLiteral':
      return n.expressions.length === 0;
    case 'UnaryExpression':
      return pure(n.argument);
    case 'BinaryExpression':
      return pure(n.left) && pure(n.right);
    case 'ArrayExpression':
      return n.elements.every(e => e && e.type !== 'SpreadElement' && pure(e));
    case 'ObjectExpression':
      return n.properties.every(p => p.type === 'Property' && !p.computed && pure(p.value));
    case 'MemberExpression':
      return n.object.type === 'Identifier' && n.object.name === 'Math' && !n.computed;
    case 'Identifier':
      return n.name === 'undefined' || n.name === 'Infinity';
    default:
      return false;
  }
};
const owners = new Map();
const pvUsed = new Map();
let pvKeys = null;
for (const f of files) {
  const rel = path.relative(SRC, f),
    code = fs.readFileSync(f, 'utf8');
  const ast = parse(code, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
  for (let st of ast.body) {
    const line = st.loc.start.line;
    if (st.type === 'ImportDeclaration') continue;
    if (st.type === 'ExportNamedDeclaration' && st.declaration) st = st.declaration;
    const names =
      st.type === 'FunctionDeclaration'
        ? [st.id.name]
        : st.type === 'VariableDeclaration'
          ? st.declarations.map(d => d.id.name).filter(Boolean)
          : [];
    for (const n of names.filter(n => n !== 'init')) {
      if (owners.has(n)) errs.push(`${rel}:${line} « ${n} » existe déjà dans ${owners.get(n)}`);
      else owners.set(n, rel);
    }
    if (rel === 'main.js') continue;
    if (st.type === 'FunctionDeclaration') continue;
    if (st.type === 'VariableDeclaration' && st.declarations.every(d => d.id.type === 'Identifier' && pure(d.init))) {
      if (rel === path.join('core', 'state.js')) {
        const o = st.declarations[0].init;
        if (st.declarations[0].id.name === 'PV' && o)
          pvKeys = new Set(o.properties.map(p => p.key.name ?? p.key.value));
      }
      continue;
    }
    errs.push(
      `${rel}:${line} code exécuté au chargement du module (${st.type}) : le mettre dans init() ou dans une fonction`,
    );
  }
  for (const m of code.matchAll(/\bPV\.([A-Za-z_$][\w$]*)/g)) {
    const ln = code.slice(0, m.index).split('\n').length;
    if (!pvUsed.has(m[1])) pvUsed.set(m[1], `${rel}:${ln}`);
  }
}
if (!pvKeys) errs.push('core/state.js : objet PV introuvable');
else
  for (const [k, where] of pvUsed)
    if (!pvKeys.has(k)) errs.push(`${where} PV.${k} n'est pas déclaré dans core/state.js`);
if (errs.length) {
  console.error(errs.join('\n'));
  console.error(`\n${errs.length} problème(s).`);
  process.exit(1);
}
console.log(`Modules OK (${files.length} fichiers, ${pvKeys.size} clés PV).`);
