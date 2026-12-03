import { consumeEnglishAlgebra } from './consume-english-algebra.mjs';
import { isReading, isTruthTop } from '@red-cup-engineering/metrologic/four';

export const lexical = /^[\p{L}\p{M}]+(?:['’\-][\p{L}\p{M}]+)*$/u;

function classifyGateFailure(diagnostics) {
  if (diagnostics.some(x => ['MALFORMED_RELATION', 'MALFORMED_ROLE_FRAME', 'ROLE_PREDICATE_MISSING',
    'UNSUPPORTED_ROLE_FIELD', 'UNSUPPORTED_ROLE_VALUE', 'NATIVE_SOURCE_BINDING_INVALID', 'NATIVE_WORD_SPAN_INVALID',
    'INVALID_OCCURRENCE_MAP', 'INVALID_ARC_OCCURRENCE', 'INVALID_ROLE_OCCURRENCE'].includes(x.code))) return 'invalid';
  if (diagnostics.some(x => ['AMBIGUOUS_RELATION_REFERENT', 'UNRESOLVED_ROLE_REFERENT'].includes(x.code))) return 'ambiguous';
  return 'unparsed';
}

function hasTag(word, tag) {
  return Array.isArray(word?.tags) && word.tags.includes(tag);
}

// The native grammar omits progressive copula heads while retaining will.
export function svoArcs({ subject, predicate, object, subjectDeterminer, objectDeterminer, auxiliary, aspectAuxiliary }, aspect) {
  const argumentHeads = [predicate, ...[auxiliary, aspectAuxiliary]
    .filter(token => token && (aspect !== 'progressive' || token.text === 'will'))];
  return [
    ...argumentHeads.flatMap(head => [['nsubj', head, subject], ['dobj', head, object]]),
    ['det', object, objectDeterminer], ...(subjectDeterminer ? [['det', subject, subjectDeterminer]] : []),
  ];
}

export function matchesSvoArcs(grammarRelations, expected) {
  return grammarRelations.length === expected.length && expected.every(([rel, head, dependent]) =>
    grammarRelations.filter(arc => arc.rel === rel && arc.head === head.tokenId
      && arc.dependent === dependent.tokenId && arc.parserStatus === 'decided'
      && isReading(arc.parserValue, 'knowledge') && isTruthTop(arc.parserValue)).length === 1);
}

export function bindToken(binding, offset, words) {
  if (binding === null) return null;
  const [start, end] = binding.sourceSpan.map(position => position + offset);
  const original = words.find(word => word.text === binding.text
    && word.sourceSpan?.[0] === start && word.sourceSpan[1] === end);
  return original ? { tokenId: original.tokenId, text: original.text, sourceSpan: [start, end] } : undefined;
}

export function bindClause(clause, offset, words) {
  return Object.fromEntries(Object.entries(clause.sourceBindings)
    .map(([role, binding]) => [role, bindToken(binding, offset, words)]));
}

export function matchesSvoFrame(roleBindings, { subject, predicate, object }) {
  return roleBindings.filter(({ status, bindings }) => status === 'source-bound'
    && bindings.agent?.tokenId === subject.tokenId && bindings.verb?.tokenId === predicate.tokenId
    && bindings.patient?.tokenId === object.tokenId
    && ['instrument', 'recipient', 'location'].every(role => bindings[role] == null)).length === 1;
}

const finiteProductions = {
  progressive: { prefixLengths: [1, 2], auxiliaries: ['is', 'was'], auxiliaryTag: 'cop', aspect: 'progressive',
    message: 'Use a subject, is or was with optional not, a present participle, then the definite object' },
  simple: { prefixLengths: [0, 2], auxiliaries: ['does', 'did'],
    message: 'Use a subject, one finite verb or does/did not plus a base verb, then the definite object' },
  future: { prefixLengths: [1, 2], auxiliaries: ['will'],
    message: 'Use a subject, will with optional not, a base verb, then the definite object' },
  futurePerfect: { prefixLengths: [2, 3], auxiliaries: ['will'], aspect: 'perfect', aspectAuxiliary: ['have', 'aux'],
    message: 'Use a subject, will with optional not, have and a past participle, then the definite object' },
  futureProgressive: { prefixLengths: [2, 3], auxiliaries: ['will'], aspect: 'progressive', aspectAuxiliary: ['be', 'cop'],
    message: 'Use a subject, will with optional not, be and a present participle, then the definite object' },
  presentPerfect: { prefixLengths: [1, 2], auxiliaries: ['has'],
    message: 'Use a subject, has with optional not, a past participle, then the definite object' },
  pastPerfect: { prefixLengths: [1, 2], auxiliaries: ['had'],
    message: 'Use a subject, had with optional not, a past participle, then the definite object' },
};

export function checkSourceBoundSvo(input, { finite = false, construction = 'simple', subjectArticle = 'The' } = {}) {
  const received = consumeEnglishAlgebra(input);
  const fail = (status, code, message) => ({ received, failure: { status, diagnostics: [{ code, message }] } });
  if (received.status !== 'candidate') {
    return {
      received,
      failure: { status: classifyGateFailure(received.diagnostics), diagnostics: structuredClone(received.diagnostics) },
    };
  }
  if (received.sentences.length !== 1) {
    return fail('unsupported', 'PROFILE_SINGLE_CLAUSE', 'This PTGAE edition accepts exactly one English sentence');
  }
  const sentence = received.sentences[0];
  const { words, sourceSpan, roleBindings, grammarRelations } = sentence;
  const { sourceText } = input;
  if (!finite && ![4, 5].includes(words.length)) {
    return fail('unsupported', 'PROFILE_WORD_COUNT', 'Only a single direct SVO clause with an object determiner is supported');
  }
  if (finite && sentence.occurrenceBinding !== 'communicating.source-occurrences.v1') {
    return fail('invalid', 'PROFILE_NATIVE_OCCURRENCES', 'The finite profile requires the English supplier’s native occurrence map');
  }
  const surface = words.map(word => word.text).join(' ') + '.';
  if (sourceText !== surface || sourceSpan?.[0] !== 0 || sourceSpan?.[1] !== sourceText.length
    || words.some(word => !lexical.test(word.text))) {
    return fail('unsupported', 'PROFILE_CANONICAL_SURFACE',
      'The fragment requires a single period, one ASCII space between words, and source-preserved lexical tokens');
  }
  let cursor = 0;
  for (const word of words) {
    if (!word.sourceSpan || word.sourceSpan[0] !== cursor || word.sourceSpan[1] !== cursor + word.text.length) {
      return fail('invalid', 'PROFILE_SOURCE_SPAN', 'Canonical words do not match their source occurrences');
    }
    cursor += word.text.length + 1;
  }
  const subjectIndex = finite ? Number(words[0]?.text === subjectArticle) : words.length - 4;
  const subjectDeterminer = subjectIndex === 1 ? words[0] : null;
  const subject = words[subjectIndex];
  const [predicate, objectDeterminer, object] = words.slice(-3);
  const prefix = words.slice(subjectIndex + 1, -3);
  const production = finiteProductions[construction];
  if (finite && (words.length < subjectIndex + 4 || !production.prefixLengths.includes(prefix.length))) {
    return fail('unsupported', 'PROFILE_FINITE_PRODUCTION', production.message);
  }
  const [auxiliary = null, ...following] = prefix;
  const aspectAuxiliary = production.aspectAuxiliary ? following.pop() : null;
  const [negator = null] = following;
  if (auxiliary && (!production.auxiliaries.includes(auxiliary.text) || !hasTag(auxiliary, production.auxiliaryTag ?? 'aux')
    || (negator && (negator.text !== 'not' || !hasTag(negator, 'neg')))
    || (production.aspectAuxiliary && (aspectAuxiliary?.text !== production.aspectAuxiliary[0]
      || !hasTag(aspectAuxiliary, production.aspectAuxiliary[1]))))) {
    return fail('unsupported', 'PROFILE_FINITE_PRODUCTION', production.message);
  }
  if (!(hasTag(subject, 'noun') && hasTag(predicate, 'verb') && hasTag(objectDeterminer, 'det')
    && hasTag(object, 'noun') && (!subjectDeterminer || hasTag(subjectDeterminer, 'det')))) {
    return fail('unsupported', 'PROFILE_POS', 'The English tags do not witness direct SVO noun, verb and determiner positions');
  }
  if ((!subjectDeterminer && !/^\p{Lu}/u.test(words[0].text)) || objectDeterminer.text !== 'the'
    || (subjectDeterminer && subjectDeterminer.text !== subjectArticle)) {
    return fail('unsupported', 'PROFILE_DETERMINERS',
      'Use a capitalized proper subject or The + noun, and the + object noun');
  }
  if (roleBindings.length !== 1 || roleBindings[0].status !== 'source-bound') {
    return fail('ambiguous', 'PROFILE_ROLE_FRAME', 'Exactly one source-bound upstream SVO frame is required');
  }
  const { bindings } = roleBindings[0];
  const sameWord = (binding, word) => binding?.tokenId === word.tokenId
    && binding.sourceSpan[0] === word.sourceSpan[0] && binding.sourceSpan[1] === word.sourceSpan[1];
  if (!sameWord(bindings.agent, subject) || !sameWord(bindings.verb, predicate) || !sameWord(bindings.patient, object)) {
    return fail('invalid', 'PROFILE_ROLE_MISMATCH', 'The upstream agent/verb/patient frame disagrees with source positions');
  }
  if (['instrument', 'recipient', 'location'].some(key => bindings[key] != null)) {
    return fail('unsupported', 'PROFILE_ADJUNCT', 'This PTGAE edition allows no instrument, recipient or location complements');
  }
  const clause = { words, subject, predicate, object, subjectDeterminer, objectDeterminer, auxiliary, negator, sourceSpan,
    ...(aspectAuxiliary ? { aspectAuxiliary } : {}) };
  if (!matchesSvoArcs(grammarRelations, svoArcs(clause, production.aspect))) {
    return fail('unsupported', 'PROFILE_ARCS',
      'Decided, positive-only English nsubj, dobj and det observations must match the production exactly');
  }
  return { received, clause };
}
