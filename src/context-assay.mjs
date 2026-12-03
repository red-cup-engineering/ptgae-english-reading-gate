import {
  constantSheaf,
  extendCellularSheafSection,
  sheafSourceArray,
  sheafSourceField,
} from '@red-cup-engineering/signgraph/cellular-sheaf';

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

export function readRoleReferents(alternative, predication) {
  return roles.map(role => {
    const { span, referent } = fields(sheafSourceField(alternative, role), ['span', 'referent']);
    const sourceSpan = predication[role].sourceSpan;
    const bindingSpan = boundedArray(span, role + ' span', 2);
    if (bindingSpan.length !== 2 || bindingSpan[0] !== sourceSpan[0] || bindingSpan[1] !== sourceSpan[1]) {
      throw new RangeError(role + ' binding must identify its exact admitted source occurrence');
    }
    return identifier(referent, role + ' referent');
  });
}

function readBindings(alternatives, predication, coordinates) {
  const seen = new Set();
  return alternatives.map(alternative => {
    const tuple = readRoleReferents(alternative, predication);
    const key = JSON.stringify([...tuple, ...coordinates(predication)]);
    if (seen.has(key)) throw new TypeError('context repeats a complete binding alternative');
    seen.add(key);
    return { key, referents: Object.fromEntries(roles.map((role, i) => [role, tuple[i]])) };
  });
}

function constantEncoding(vertices, edges, tuples) {
  const codes = new Map(tuples.map((tuple, index) => [JSON.stringify(tuple), index + 1]));
  return {
    chart: constantSheaf(vertices, edges.map(({ id, from, to }) => ({ id, from, to }))),
    observe({ id, key, sourceRecord }) {
      return [{ vertex: id, coordinate: 0, value: codes.get(key), sourceRecord: JSON.stringify(sourceRecord) }];
    },
  };
}

export function assaySourceBoundContexts({ contexts, overlaps, englishBundle, tagText }, {
  profile, compile, coordinates, projectOverlap, encode = constantEncoding,
}) {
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
    const compilation = compile({ sourceText, sourceRevision, englishBundle, tagText });
    return {
      id,
      source: compilation.source,
      upstream: compilation.upstream,
      bindingSource,
      grammarStatus: compilation.status,
      diagnostics: compilation.diagnostics,
      predication: compilation.predications[0] ?? null,
      alternatives: compilation.status === 'admitted' ? readBindings(supplied, compilation.predications[0], coordinates) : [],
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
    return {
      id: JSON.stringify(pair), from, to, sourceRef: identifier(sourceRef, 'overlap source', 256),
      ...(projectOverlap ? projectOverlap(edge) : {}),
    };
  });
  if (covered.size !== sources.length) throw new TypeError('each context requires an explicit overlap');

  const result = {
    kind: profile,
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

  const tuples = [...new Set(admitted.flatMap(context => context.alternatives.map(value => value.key)))].sort().map(key => JSON.parse(key));
  const { chart, observe, coordinateCodes } = encode(admitted.map(context => context.id), edges, tuples);
  let assignments = [{ selection: [], observations: [] }];
  for (const { id, source, bindingSource, alternatives } of admitted) {
    if (alternatives.length === 0) continue;
    assignments = assignments.flatMap(({ selection, observations }) =>
      alternatives.map(({ key }, alternative) => ({
        selection: [...selection, { context: id, alternative }],
        observations: [...observations, ...observe({
          id, key, sourceRecord: [id, source.sha256, source.sourceRevision, bindingSource, alternative],
        })],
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

  return { ...result, status, unresolvedContexts: missing, tuples, branches,
    ...(coordinateCodes ? { coordinateCodes } : {}) };
}
