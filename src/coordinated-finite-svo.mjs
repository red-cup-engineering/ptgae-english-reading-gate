import { tagText } from '@lenticule-science/english-language-algebra/tag';
import { hasFields, readSourceRecord } from '@red-cup-engineering/semiotic-content-address-system';
import { compileEmbeddedFiniteSvo, realizeEmbeddedFiniteSvo } from './compile-finite-svo.mjs';
import { consumeEnglishAlgebra } from './consume-english-algebra.mjs';
import { finiteSourceReceipt } from './finite-source.mjs';
import { bindClause, matchesSvoArcs, matchesSvoFrame, svoArcs } from './source-bound-svo.mjs';

export const COORDINATED_FINITE_SVO_PROFILE = 'ptgae.coordinated-finite-svo.v1';
export const DISJUNCTIVE_FINITE_SVO_PROFILE = 'ptgae.disjunctive-finite-svo.v1';

const conjunction = {
  profile: COORDINATED_FINITE_SVO_PROFILE, astKind: 'ptgae.coordinated-finite-svo-ast.v1',
  compilationKind: 'ptgae.coordinated-finite-svo-compilation.v1', connective: 'and', bindingName: 'conjunction',
};
const disjunction = {
  profile: DISJUNCTIVE_FINITE_SVO_PROFILE, astKind: 'ptgae.disjunctive-finite-svo-ast.v1',
  compilationKind: 'ptgae.disjunctive-finite-svo-compilation.v1', connective: 'or', bindingName: 'disjunction',
};

export function compilePtgaeCoordinatedFiniteSvo(input = {}) {
  return compile(input, conjunction);
}

export function compilePtgaeDisjunctiveFiniteSvo(input = {}) {
  return compile(input, disjunction);
}

function compile(input, edition) {
  const { profile, astKind, compilationKind, connective, bindingName } = edition;
  const separator = ' ' + connective + ' ';
  const { sourceText, sourceRevision, englishBundle } = input;
  const output = {
    kind: compilationKind, profile,
    status: 'invalid', ...finiteSourceReceipt(input), readings: [], sourceBindings: null,
    interpretationAuthority: 'grammatical-candidate-only', truthCharge: null, signCellsAdmitted: [], executableEffects: [],
  };
  if (output.diagnostics.length) return output;
  const fail = (status, code, message) => ({ ...output, status, diagnostics: [{ code, message }] });

  const parts = sourceText.split(separator);
  if (parts.length !== 2 || parts[0].endsWith('.') || !parts[1].endsWith('.')) {
    return fail('unsupported', 'COORDINATION_SURFACE', 'Use two finite clauses joined by one literal ' + connective + ' with one final period');
  }
  const lowercaseRightArticle = parts[1].startsWith('the ');
  const clauses = [
    compileEmbeddedFiniteSvo({ sourceText: parts[0] + '.', englishBundle }),
    compileEmbeddedFiniteSvo({ sourceText: parts[1], englishBundle }, lowercaseRightArticle ? 'the' : 'The'),
  ];
  const withheld = clauses.findIndex(clause => clause.status !== 'admitted');
  if (withheld !== -1) {
    const { status, diagnostics } = clauses[withheld];
    return { ...output, status, diagnostics: diagnostics.map(item => ({ ...item, [connective === 'and' ? 'conjunct' : 'disjunct']: withheld })) };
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
  const operator = words.find(word => word.text === connective && word.tags.includes('conj')
    && word.sourceSpan?.[0] === parts[0].length + 1 && word.sourceSpan[1] === offset - 1);
  const clausesInDocument = [bindClause(clauses[0], 0, words), bindClause(clauses[1], offset, words)];
  if (!operator || clausesInDocument.some(clause => Object.values(clause).includes(undefined))) {
    return fail('unparsed', 'COORDINATION_SOURCE_SPANS', 'All role spans and the connective must match original source tokens');
  }
  if (!matchesSvoArcs(grammarRelations, clausesInDocument.flatMap((clause, index) => svoArcs(clause, clauses[index].readings[0].aspect)))) {
    return fail('unsupported', 'COORDINATION_ARCS', 'The full document must attest exactly the two clauses’ decided dependency arcs');
  }
  if (roleBindings.length !== 2 || clausesInDocument.some(clause => !matchesSvoFrame(roleBindings, clause))) {
    return fail('ambiguous', 'COORDINATION_ROLE_FRAMES', 'The full document must attest exactly one role frame for each clause');
  }

  return {
    ...output, status: 'admitted', readings: [{
      kind: astKind, left: clauses[0].readings[0], right: clauses[1].readings[0],
      ...(lowercaseRightArticle ? { rightArticle: 'the' } : {}),
    }],
    sourceBindings: {
      [bindingName]: { tokenId: operator.tokenId, text: operator.text, sourceSpan: [...operator.sourceSpan] },
      left: clausesInDocument[0], right: clausesInDocument[1],
    },
  };
}

export function realizePtgaeCoordinatedFiniteSvo(input, options) {
  return realize(input, options, conjunction);
}

export function realizePtgaeDisjunctiveFiniteSvo(input, options) {
  return realize(input, options, disjunction);
}

function realize(input, { englishBundle } = {}, edition) {
  const { astKind, connective } = edition;
  const ast = readSourceRecord(input, 'compound finite SVO AST');
  const fields = ['kind', 'left', 'right'];
  if (Object.hasOwn(ast, 'rightArticle')) fields.push('rightArticle');
  if (!hasFields(ast, fields) || ast.kind !== astKind
    || (fields.includes('rightArticle') && ast.rightArticle !== 'the')) {
    throw new TypeError('Expected one typed PTGAE finite coordination');
  }
  const left = realizeEmbeddedFiniteSvo(ast.left, { englishBundle });
  const right = realizeEmbeddedFiniteSvo(ast.right, { englishBundle }, ast.rightArticle);
  const sourceText = left.slice(0, -1) + ' ' + connective + ' ' + right;
  const rereading = compile({ sourceText, englishBundle }, edition);
  if (rereading.status !== 'admitted' || rereading.readings[0].rightArticle !== ast.rightArticle) {
    throw new RangeError('The English supplier cannot reproduce these coordinated clauses uniquely');
  }
  return sourceText;
}
