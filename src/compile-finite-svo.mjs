import { rawBundle } from '@lenticule-science/english-language-algebra/bundle';
import { realizeClause } from '@lenticule-science/english-language-algebra/realizing';
import { tagText } from '@lenticule-science/english-language-algebra/tag';
import { hasFields, readSourceRecord } from '@red-cup-engineering/semiotic-content-address-system';
import { finiteSourceReceipt } from './finite-source.mjs';
import { checkSourceBoundSvo, lexical } from './source-bound-svo.mjs';

export const FINITE_SVO_PROFILE = 'ptgae.finite-svo.v1';
const astKind = 'ptgae.finite-svo-ast.v1';
const astFields = ['kind', 'subjectKind', 'subject', 'object', 'negated', 'verb', 'tense'];
const verbs = ['build', 'grade', 'read', 'see', 'write'];
const tenses = ['past', 'present'];

const node = ({ tokenId, text, sourceSpan }) => ({ tokenId, text, sourceSpan: [...sourceSpan] });

function render(ast) {
  const subject = ast.subjectKind === 'definite-noun' ? 'the ' + ast.subject : ast.subject;
  const { text } = realizeClause({
    subject, verb: ast.verb, object: 'the ' + ast.object, tense: ast.tense, negated: ast.negated,
  });
  return text[0].toUpperCase() + text.slice(1) + '.';
}

/** Read a canonical finite PTGAE clause through the installed English supplier. */
export function compilePtgaeFiniteSvo(input = {}) {
  const { sourceText, sourceRevision, englishBundle } = input;
  const output = {
    kind: 'ptgae.finite-svo-compilation.v1', profile: FINITE_SVO_PROFILE, status: 'invalid',
    ...finiteSourceReceipt(input),
    readings: [], sourceBindings: null, grammarAlternatives: [],
    interpretationAuthority: 'grammatical-candidate-only', truthCharge: null, signCellsAdmitted: [], executableEffects: [],
  };
  if (output.diagnostics.length) return output;
  const fail = (status, code, message) => ({ ...output, status, diagnostics: [{ code, message }] });

  const { received, failure, clause } = checkSourceBoundSvo({
    sourceText, sourceRevision, englishBundle, tagText,
  }, { finite: true });
  output.source = received.source;
  output.upstream = received.upstream;
  if (failure) {
    if (failure.status === 'ambiguous') {
      output.grammarAlternatives = received.sentences.flatMap(sentence => sentence.roleBindings);
    }
    return { ...output, ...failure };
  }

  const { subject, predicate, object, subjectDeterminer, objectDeterminer, auxiliary, words } = clause;
  const isSingular = word => Array.isArray(word.features)
    && word.features.includes('sg') && !word.features.includes('pl');
  if (!isSingular(subject) || !isSingular(object)) {
    return fail('unsupported', 'PROFILE_SINGULAR_ARGUMENTS', 'Both noun phrases require native singular number evidence');
  }
  if (!subjectDeterminer && !Object.hasOwn(rawBundle.reference.nameGender, subject.text.toLowerCase())) {
    return fail('unsupported', 'PROFILE_PROPER_NAME', 'A bare subject must be listed as a name in the English supplier’s reference table');
  }
  const fields = {
    kind: astKind, subjectKind: subjectDeterminer ? 'definite-noun' : 'proper-name',
    subject: subject.text, object: object.text, negated: auxiliary !== null,
  };
  // This finite transitive inventory specifies the PTGAE production. The
  // English supplier owns every surface form, including irregular inflection.
  const readings = verbs.flatMap(verb => tenses.map(tense => ({ ...fields, verb, tense })))
    .filter(ast => render(ast) === sourceText);
  if (readings.length === 0) {
    return fail('unsupported', 'PROFILE_CANONICAL_FINITE_FORM',
      'The verb form or subject agreement has no canonical realization in this finite profile');
  }
  output.readings = readings;
  output.sourceBindings = {
    subject: node(subject), predicate: node(predicate), object: node(object),
    subjectDeterminer: subjectDeterminer ? node(subjectDeterminer) : null,
    objectDeterminer: node(objectDeterminer),
    auxiliary: auxiliary ? node(auxiliary) : null,
    negator: auxiliary ? node(words[words.length - 4]) : null,
  };
  if (readings.length > 1) {
    return fail('ambiguous', 'PROFILE_FINITE_ALTERNATIVES', 'More than one finite reading realizes this source');
  }
  return { ...output, status: 'admitted' };
}

/** Realize only a well-typed AST whose native rereading reproduces its fields. */
export function realizePtgaeFiniteSvo(input, { englishBundle } = {}) {
  const ast = readSourceRecord(input, 'finite SVO AST');
  if (!hasFields(ast, astFields) || ast.kind !== astKind || !['definite-noun', 'proper-name'].includes(ast.subjectKind)
    || !verbs.includes(ast.verb) || !tenses.includes(ast.tense) || typeof ast.negated !== 'boolean'
    || ![ast.subject, ast.object].every(word => typeof word === 'string' && lexical.test(word))) {
    throw new TypeError('Expected one typed PTGAE finite-SVO AST');
  }
  const sourceText = render(ast);
  const rereading = compilePtgaeFiniteSvo({ sourceText, englishBundle });
  if (rereading.status !== 'admitted' || astFields.some(key => rereading.readings[0][key] !== ast[key])) {
    throw new RangeError('The English supplier cannot reproduce this PTGAE finite AST uniquely');
  }
  return sourceText;
}
