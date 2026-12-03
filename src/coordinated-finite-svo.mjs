import { tagText } from '@lenticule-science/english-language-algebra/tag';
import { hasFields, readSourceRecord } from '@red-cup-engineering/semiotic-content-address-system';
import { compilePtgaeFiniteSvo, realizePtgaeFiniteSvo } from './compile-finite-svo.mjs';
import { consumeEnglishAlgebra } from './consume-english-algebra.mjs';
import { finiteSourceReceipt } from './finite-source.mjs';
import { matchesSvoArcs, svoArcs } from './source-bound-svo.mjs';

export const COORDINATED_FINITE_SVO_PROFILE = 'ptgae.coordinated-finite-svo.v1';
const astKind = 'ptgae.coordinated-finite-svo-ast.v1';
const separator = ' and ';

function bindClause(clause, offset, words) {
  return Object.fromEntries(Object.entries(clause.sourceBindings).map(([role, binding]) => {
    if (binding === null) return [role, null];
    const [start, end] = binding.sourceSpan.map(position => position + offset);
    const original = words.find(word => word.text === binding.text
      && word.sourceSpan?.[0] === start && word.sourceSpan[1] === end);
    return [role, original ? { tokenId: original.tokenId, text: original.text, sourceSpan: [start, end] } : undefined];
  }));
}

export function compilePtgaeCoordinatedFiniteSvo(input = {}) {
  const { sourceText, sourceRevision, englishBundle } = input;
  const output = {
    kind: 'ptgae.coordinated-finite-svo-compilation.v1', profile: COORDINATED_FINITE_SVO_PROFILE,
    status: 'invalid', ...finiteSourceReceipt(input), readings: [], sourceBindings: null,
    interpretationAuthority: 'grammatical-candidate-only', truthCharge: null, signCellsAdmitted: [], executableEffects: [],
  };
  if (output.diagnostics.length) return output;
  const fail = (status, code, message) => ({ ...output, status, diagnostics: [{ code, message }] });

  const parts = sourceText.split(separator);
  if (parts.length !== 2 || parts[0].endsWith('.') || !parts[1].endsWith('.')) {
    return fail('unsupported', 'COORDINATION_SURFACE', 'Use two finite clauses joined by one literal and with one final period');
  }
  const clauses = [parts[0] + '.', parts[1]].map(clauseText =>
    compilePtgaeFiniteSvo({ sourceText: clauseText, englishBundle }));
  const withheld = clauses.findIndex(clause => clause.status !== 'admitted');
  if (withheld !== -1) {
    const { status, diagnostics } = clauses[withheld];
    return { ...output, status, diagnostics: diagnostics.map(item => ({ ...item, conjunct: withheld })) };
  }

  const received = consumeEnglishAlgebra({ sourceText, sourceRevision, englishBundle, tagText });
  const [sentence] = received.sentences;
  if (received.status !== 'candidate' || received.sentences.length !== 1
    || sentence.occurrenceBinding !== 'communicating.source-occurrences.v1'
    || sentence.sourceSpan?.[0] !== 0 || sentence.sourceSpan[1] !== sourceText.length) {
    return fail('unparsed', 'COORDINATION_NATIVE_OCCURRENCES', 'The complete document must have one native occurrence map');
  }
  const { words, grammarRelations, roleBindings } = sentence;
  const offset = parts[0].length + separator.length;
  const conjunction = words.find(word => word.text === 'and' && word.tags.includes('conj')
    && word.sourceSpan?.[0] === parts[0].length + 1 && word.sourceSpan[1] === offset - 1);
  const conjuncts = [bindClause(clauses[0], 0, words), bindClause(clauses[1], offset, words)];
  if (!conjunction || conjuncts.some(clause => Object.values(clause).includes(undefined))) {
    return fail('unparsed', 'COORDINATION_SOURCE_SPANS', 'All role spans and the conjunction must match original source tokens');
  }
  if (!matchesSvoArcs(grammarRelations, conjuncts.flatMap(svoArcs))) {
    return fail('unsupported', 'COORDINATION_ARCS', 'The full document must attest exactly the two clauses’ decided dependency arcs');
  }
  if (roleBindings.length !== 2 || conjuncts.some(({ subject, predicate, object }) =>
    roleBindings.filter(({ status, bindings }) => status === 'source-bound'
      && bindings.agent?.tokenId === subject.tokenId && bindings.verb?.tokenId === predicate.tokenId
      && bindings.patient?.tokenId === object.tokenId
      && ['instrument', 'recipient', 'location'].every(role => bindings[role] == null)).length !== 1)) {
    return fail('ambiguous', 'COORDINATION_ROLE_FRAMES', 'The full document must attest exactly one role frame for each conjunct');
  }

  return {
    ...output, status: 'admitted', readings: [{ kind: astKind, left: clauses[0].readings[0], right: clauses[1].readings[0] }],
    sourceBindings: {
      conjunction: { tokenId: conjunction.tokenId, text: conjunction.text, sourceSpan: [...conjunction.sourceSpan] },
      left: conjuncts[0], right: conjuncts[1],
    },
  };
}

export function realizePtgaeCoordinatedFiniteSvo(input, { englishBundle } = {}) {
  const ast = readSourceRecord(input, 'coordinated finite SVO AST');
  if (!hasFields(ast, ['kind', 'left', 'right']) || ast.kind !== astKind) {
    throw new TypeError('Expected one typed PTGAE finite coordination');
  }
  const left = realizePtgaeFiniteSvo(ast.left, { englishBundle });
  const right = realizePtgaeFiniteSvo(ast.right, { englishBundle });
  const sourceText = left.slice(0, -1) + separator + right;
  if (compilePtgaeCoordinatedFiniteSvo({ sourceText, englishBundle }).status !== 'admitted') {
    throw new RangeError('The English supplier cannot reproduce these coordinated clauses uniquely');
  }
  return sourceText;
}
