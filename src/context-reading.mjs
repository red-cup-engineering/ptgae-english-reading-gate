import {
  constantSheaf,
  extendCellularSheafSection,
  sheafSourceArray,
  sheafSourceField,
} from '@red-cup-engineering/signgraph/cellular-sheaf';
import { compilePtgaeDirectSvo } from './compile-direct-svo.mjs';

export const CONTEXT_READING_PROFILE = 'ptgae.direct-svo-context.v1';
const roles = ['subject', 'predicate', 'object'];
const maxContexts = 8;
const maxBranches = 32;

function boundedArray(value, label, limit) {
  if (!Array.isArray(value) || value.length > limit) {
    throw new RangeError(label + ' requires an array with at most ' + limit + ' entries');
  }
  return sheafSourceArray(value, label);
}

function fields(record, names) {
  return Object.fromEntries(names.map(name => [name, sheafSourceField(record, name)]));
}

function identifier(value, label, limit = 128) {
  if (typeof value !== 'string' || value.length > limit || !value.trim()) {
    throw new TypeError(label + ' requires a bounded nonempty identifier');
  }
  return value;
}

function readBindings(alternatives, predication) {
  const seen = new Set();
  return alternatives.map(alternative => {
    const tuple = roles.map(role => {
      const { span, referent } = fields(sheafSourceField(alternative, role), ['span', 'referent']);
      const sourceSpan = predication[role].sourceSpan;
      const bindingSpan = boundedArray(span, role + ' span', 2);
      if (bindingSpan.length !== 2 || bindingSpan[0] !== sourceSpan[0] || bindingSpan[1] !== sourceSpan[1]) {
        throw new RangeError(role + ' binding must identify its exact admitted source occurrence');
      }
      return identifier(referent, role + ' referent');
    });
    const key = JSON.stringify(tuple);
    if (seen.has(key)) throw new TypeError('context repeats a complete binding alternative');
    seen.add(key);
    return { key, referents: Object.fromEntries(roles.map((role, i) => [role, tuple[i]])) };
  });
}

/**
 * Compare caller-declared cross-context coreference over live, source-bound
 * direct-SVO readings. Each explicit edge requires the same ordered typed SPO
 * tuple. A stalk uses a rational coordinate whose integer code identifies one
 * tuple; the code's magnitude has no grammatical or semantic interpretation.
 */
export function assayPtgaeContextReading({ contexts, overlaps, englishBundle, tagText }) {
  const sources = boundedArray(contexts, 'contexts', maxContexts);
  if (sources.length < 2) throw new RangeError('a context assay needs at least two contexts');
  const byId = new Map();
  const admitted = sources.map(source => {
    const { id, sourceText, sourceRevision, bindingSource, alternatives } =
      fields(source, ['id', 'sourceText', 'sourceRevision', 'bindingSource', 'alternatives']);
    identifier(id, 'context');
    if (byId.has(id)) throw new TypeError('context identifiers must be unique');
    byId.set(id, byId.size);
    identifier(sourceRevision, 'source revision', 256);
    identifier(bindingSource, 'binding source', 256);
    const supplied = boundedArray(alternatives, 'binding alternatives', maxBranches);
    const compilation = compilePtgaeDirectSvo({ sourceText, sourceRevision, englishBundle, tagText });
    return {
      id,
      source: compilation.source,
      upstream: compilation.upstream,
      bindingSource,
      grammarStatus: compilation.status,
      diagnostics: compilation.diagnostics,
      predication: compilation.predications[0] ?? null,
      alternatives: compilation.status === 'admitted' ? readBindings(supplied, compilation.predications[0]) : [],
    };
  });
  const edgePairs = new Set();
  const covered = new Set();
  const edges = boundedArray(overlaps, 'overlaps', maxContexts * (maxContexts - 1) / 2).map(edge => {
    const { from, to, sourceRef } = fields(edge, ['from', 'to', 'sourceRef']);
    const fromIndex = byId.get(from);
    const toIndex = byId.get(to);
    if (fromIndex === undefined || toIndex === undefined || fromIndex === toIndex) {
      throw new TypeError('an overlap requires two distinct declared contexts');
    }
    const pair = [Math.min(fromIndex, toIndex), Math.max(fromIndex, toIndex)];
    const key = pair.join(':');
    if (edgePairs.has(key)) throw new TypeError('overlap repeats the same context pair');
    edgePairs.add(key);
    covered.add(from);
    covered.add(to);
    return { id: JSON.stringify(pair), from, to, sourceRef: identifier(sourceRef, 'overlap source', 256) };
  });
  if (covered.size !== sources.length) throw new TypeError('each context requires an explicit overlap');

  const result = {
    kind: CONTEXT_READING_PROFILE,
    contexts: admitted.map(({ alternatives, ...context }) => ({
      ...context,
      alternatives: alternatives.map(value => value.referents),
    })),
    overlaps: edges,
    unresolvedContexts: [],
    branches: [],
    interpretationAuthority: 'declared-referent-compatibility-only',
    truthCharge: null,
    signCellsAdmitted: [],
    executableEffects: [],
  };
  if (admitted.some(context => context.grammarStatus !== 'admitted')) {
    return { ...result, status: 'grammar-withheld' };
  }

  const missing = admitted.filter(context => context.alternatives.length === 0).map(context => context.id);
  const branchCount = admitted.reduce((count, context) => count * Math.max(1, context.alternatives.length), 1);
  if (branchCount > maxBranches) {
    return {
      ...result, status: 'not-evaluated', unresolvedContexts: missing, reason: 'binding-alternative budget exceeded',
    };
  }

  const tuples = [...new Set(admitted.flatMap(context => context.alternatives.map(value => value.key)))].sort();
  const codes = new Map(tuples.map((key, index) => [key, index + 1]));
  const chart = constantSheaf(admitted.map(context => context.id), edges.map(({ id, from, to }) => ({ id, from, to })));
  let assignments = [{ selection: [], observations: [] }];
  for (const { id, source, bindingSource, alternatives } of admitted) {
    if (alternatives.length === 0) continue;
    assignments = assignments.flatMap(({ selection, observations }) =>
      alternatives.map(({ key }, alternative) => ({
        selection: [...selection, { context: id, alternative }],
        observations: [...observations, {
          vertex: id,
          coordinate: 0,
          value: codes.get(key),
          sourceRecord: JSON.stringify([id, source.sha256, source.sourceRevision, bindingSource, alternative]),
        }],
      })));
  }

  const branches = assignments.map(({ selection, observations }) => ({
    selection,
    assay: extendCellularSheafSection(chart, observations),
  }));
  const liftable = branches.filter(branch => branch.assay.status === 'mathematically-liftable').length;
  let status;
  if (liftable === 0) status = 'obstructed';
  else if (missing.length > 0) status = 'incomplete';
  else if (liftable > 1) status = 'ambiguous';
  else status = 'compatible';

  return { ...result, status, unresolvedContexts: missing, tuples: tuples.map(key => JSON.parse(key)), branches };
}
