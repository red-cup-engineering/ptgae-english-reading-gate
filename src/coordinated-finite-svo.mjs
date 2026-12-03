import { tagText } from '@lenticule-science/english-language-algebra/tag';
import { hasFields, readSourceRecord } from '@red-cup-engineering/semiotic-content-address-system';
import { compileEmbeddedFiniteSvo, realizeEmbeddedFiniteSvo } from './compile-finite-svo.mjs';
import { consumeEnglishAlgebra } from './consume-english-algebra.mjs';
import { finiteSourceReceipt } from './finite-source.mjs';
import { bindClause, matchesSvoArcs, matchesSvoFrame, svoArcs } from './source-bound-svo.mjs';

export const COORDINATED_FINITE_SVO_PROFILE = 'ptgae.coordinated-finite-svo.v1';
const astKind = 'ptgae.coordinated-finite-svo-ast.v1';
const separator = ' and ';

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
  const lowercaseRightArticle = parts[1].startsWith('the ');
  const clauses = [
    compileEmbeddedFiniteSvo({ sourceText: parts[0] + '.', englishBundle }),
    compileEmbeddedFiniteSvo({ sourceText: parts[1], englishBundle }, lowercaseRightArticle ? 'the' : 'The'),
  ];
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
  if (!matchesSvoArcs(grammarRelations, conjuncts.flatMap((clause, index) => svoArcs(clause, clauses[index].readings[0].aspect)))) {
    return fail('unsupported', 'COORDINATION_ARCS', 'The full document must attest exactly the two clauses’ decided dependency arcs');
  }
  if (roleBindings.length !== 2 || conjuncts.some(clause => !matchesSvoFrame(roleBindings, clause))) {
    return fail('ambiguous', 'COORDINATION_ROLE_FRAMES', 'The full document must attest exactly one role frame for each conjunct');
  }

  return {
    ...output, status: 'admitted', readings: [{
      kind: astKind, left: clauses[0].readings[0], right: clauses[1].readings[0],
      ...(lowercaseRightArticle ? { rightArticle: 'the' } : {}),
    }],
    sourceBindings: {
      conjunction: { tokenId: conjunction.tokenId, text: conjunction.text, sourceSpan: [...conjunction.sourceSpan] },
      left: conjuncts[0], right: conjuncts[1],
    },
  };
}

export function realizePtgaeCoordinatedFiniteSvo(input, { englishBundle } = {}) {
  const ast = readSourceRecord(input, 'coordinated finite SVO AST');
  const fields = ['kind', 'left', 'right'];
  if (Object.hasOwn(ast, 'rightArticle')) fields.push('rightArticle');
  if (!hasFields(ast, fields) || ast.kind !== astKind
    || (fields.includes('rightArticle') && ast.rightArticle !== 'the')) {
    throw new TypeError('Expected one typed PTGAE finite coordination');
  }
  const left = realizeEmbeddedFiniteSvo(ast.left, { englishBundle });
  const right = realizeEmbeddedFiniteSvo(ast.right, { englishBundle }, ast.rightArticle);
  const sourceText = left.slice(0, -1) + separator + right;
  const rereading = compilePtgaeCoordinatedFiniteSvo({ sourceText, englishBundle });
  if (rereading.status !== 'admitted' || rereading.readings[0].rightArticle !== ast.rightArticle) {
    throw new RangeError('The English supplier cannot reproduce these coordinated clauses uniquely');
  }
  return sourceText;
}
