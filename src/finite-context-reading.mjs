import { cellularSheaf, sheafSourceArray, sheafSourceField } from '@red-cup-engineering/signgraph/cellular-sheaf';
import { assaySourceBoundContexts } from './context-assay.mjs';
import { compilePtgaeFiniteSvo, compilePtgaeFutureFiniteSvo } from './compile-finite-svo.mjs';

export const FINITE_CONTEXT_READING_PROFILE = 'ptgae.finite-svo-context.v1';
export const FUTURE_FINITE_CONTEXT_READING_PROFILE = 'ptgae.future-finite-svo-context.v1';
const coordinateNames = ['subject', 'predicate', 'object', 'verb', 'tense', 'negated'];
const roleColumns = new Map([['subject', [0]], ['predicate', [1, 3, 4, 5]], ['object', [2]]]);

function projectOverlap(edge) {
  const supplied = sheafSourceField(edge, 'roles', true);
  const roles = supplied === undefined ? [...roleColumns.keys()] : readOverlapRoles(supplied);
  return { roles, coordinates: roles.flatMap(role => roleColumns.get(role).map(index => coordinateNames[index])) };
}

function readOverlapRoles(source) {
  if (!Array.isArray(source) || source.length === 0 || source.length > roleColumns.size) {
    throw new TypeError('Each finite overlap requires one or more known roles');
  }
  const roles = sheafSourceArray(source, 'overlap roles');
  if (new Set(roles).size !== roles.length || roles.some(role => !roleColumns.has(role))) {
    throw new TypeError('Finite overlap roles must be known and unique');
  }
  return [...roleColumns.keys()].filter(role => roles.includes(role));
}

function encode(vertices, edges, tuples) {
  const columns = coordinateNames.map((name, index) => {
    const entries = [...new Map(tuples.map(tuple => [JSON.stringify(tuple[index]), tuple[index]])).entries()]
      .sort(([one], [two]) => one < two ? -1 : one > two ? 1 : 0);
    return { name, values: entries.map(([, value]) => value), codes: new Map(entries.map(([key], offset) => [key, offset + 1])) };
  });
  const chart = cellularSheaf({
    vertices: vertices.map(id => ({ id, dim: columns.length })),
    edges: edges.map(({ id, from, to, roles }) => {
      const indices = roles.flatMap(role => roleColumns.get(role));
      const matrix = indices.map(index => columns.map((_, column) => Number(column === index)));
      return { id, from, to, dim: indices.length, restrict: { from: matrix, to: matrix } };
    }),
  });
  return {
    chart,
    coordinateCodes: Object.fromEntries(columns.map(({ name, values }) => [name, values])),
    observe({ id, key, sourceRecord }) {
      const tuple = JSON.parse(key);
      const [, textSha256, , , alternative] = sourceRecord;
      return columns.map(({ name, codes }, coordinate) => ({
        vertex: id, coordinate, value: codes.get(JSON.stringify(tuple[coordinate])),
        sourceRecord: JSON.stringify([id, textSha256, alternative, name]),
      }));
    },
  };
}

function compileContext(compile, source) {
  const compilation = compile(source);
  if (compilation.status !== 'admitted') return { ...compilation, predications: [] };
  const [{ verb, tense, negated }] = compilation.readings;
  return {
    ...compilation,
    predications: [{ ...compilation.sourceBindings, verb, tense, negated }],
  };
}

/**
 * Compare the selected roles over each declared overlap. Predicate
 * identification includes lemma, tense and negation.
 */
export function assayPtgaeFiniteContextReading(input) {
  return assay(input, FINITE_CONTEXT_READING_PROFILE, compilePtgaeFiniteSvo);
}

export function assayPtgaeFutureFiniteContextReading(input) {
  return assay(input, FUTURE_FINITE_CONTEXT_READING_PROFILE, compilePtgaeFutureFiniteSvo);
}

function assay(input, profile, compile) {
  return assaySourceBoundContexts(input, {
    profile,
    compile: source => compileContext(compile, source),
    coordinates: ({ verb, tense, negated }) => [verb, tense, negated],
    projectOverlap,
    encode,
  });
}
