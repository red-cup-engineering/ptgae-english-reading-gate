import { rawBundle } from '@lenticule-science/english-language-algebra/bundle';
import { realizeClause } from '@lenticule-science/english-language-algebra/realizing';
import { tagText } from '@lenticule-science/english-language-algebra/tag';
import { hasFields, readSourceRecord } from '@red-cup-engineering/semiotic-content-address-system';
import { finiteSourceReceipt } from './finite-source.mjs';
import { checkSourceBoundSvo, lexical } from './source-bound-svo.mjs';

export const FINITE_SVO_PROFILE = 'ptgae.finite-svo.v1';
export const FUTURE_FINITE_SVO_PROFILE = 'ptgae.future-finite-svo.v1';
export const PRESENT_PERFECT_FINITE_SVO_PROFILE = 'ptgae.present-perfect-finite-svo.v1';
export const PAST_PERFECT_FINITE_SVO_PROFILE = 'ptgae.past-perfect-finite-svo.v1';
export const FUTURE_PERFECT_FINITE_SVO_PROFILE = 'ptgae.future-perfect-finite-svo.v1';
export const FUTURE_PROGRESSIVE_FINITE_SVO_PROFILE = 'ptgae.future-progressive-finite-svo.v1';
export const PROGRESSIVE_FINITE_SVO_PROFILE = 'ptgae.progressive-finite-svo.v1';
const progressive = {
  profile: PROGRESSIVE_FINITE_SVO_PROFILE, astKind: 'ptgae.progressive-finite-svo-ast.v1',
  compilationKind: 'ptgae.progressive-finite-svo-compilation.v1',
  tenses: ['present', 'past'], aspect: 'progressive', construction: 'progressive',
};
const astFields = ['kind', 'subjectKind', 'subject', 'object', 'negated', 'verb', 'tense'];
const verbs = ['build', 'grade', 'read', 'see', 'write'];
const finite = {
  profile: FINITE_SVO_PROFILE, astKind: 'ptgae.finite-svo-ast.v1',
  compilationKind: 'ptgae.finite-svo-compilation.v1', tenses: ['past', 'present'], construction: 'simple',
};
const future = {
  profile: FUTURE_FINITE_SVO_PROFILE, astKind: 'ptgae.future-finite-svo-ast.v1',
  compilationKind: 'ptgae.future-finite-svo-compilation.v1', tenses: ['future'], construction: 'future',
};

const presentPerfect = {
  profile: PRESENT_PERFECT_FINITE_SVO_PROFILE, astKind: 'ptgae.present-perfect-finite-svo-ast.v1',
  compilationKind: 'ptgae.present-perfect-finite-svo-compilation.v1',
  tenses: ['present'], aspect: 'perfect', construction: 'presentPerfect',
};
const pastPerfect = {
  profile: PAST_PERFECT_FINITE_SVO_PROFILE, astKind: 'ptgae.past-perfect-finite-svo-ast.v1',
  compilationKind: 'ptgae.past-perfect-finite-svo-compilation.v1',
  tenses: ['past'], aspect: 'perfect', construction: 'pastPerfect',
};
const futurePerfect = {
  profile: FUTURE_PERFECT_FINITE_SVO_PROFILE, astKind: 'ptgae.future-perfect-finite-svo-ast.v1',
  compilationKind: 'ptgae.future-perfect-finite-svo-compilation.v1',
  tenses: ['future'], aspect: 'perfect', construction: 'futurePerfect',
};
const futureProgressive = {
  profile: FUTURE_PROGRESSIVE_FINITE_SVO_PROFILE, astKind: 'ptgae.future-progressive-finite-svo-ast.v1',
  compilationKind: 'ptgae.future-progressive-finite-svo-compilation.v1',
  tenses: ['future'], aspect: 'progressive', construction: 'futureProgressive',
};
const fieldsFor = edition => edition.aspect ? [...astFields, 'aspect'] : astFields;

const node = ({ tokenId, text, sourceSpan }) => ({ tokenId, text, sourceSpan: [...sourceSpan] });

function render(ast, subjectArticle) {
  const subject = ast.subjectKind === 'definite-noun' ? 'the ' + ast.subject : ast.subject;
  const { text } = realizeClause({
    subject, verb: ast.verb, object: 'the ' + ast.object, tense: ast.tense, negated: ast.negated, aspect: ast.aspect,
  });
  if (subjectArticle === 'the' && ast.subjectKind === 'definite-noun') return text + '.';
  return text[0].toUpperCase() + text.slice(1) + '.';
}

/** Read a canonical finite PTGAE clause through the installed English supplier. */
export function compilePtgaeFiniteSvo(input = {}) {
  return compile(input, finite);
}

/** Read canonical will or will not while retaining the auxiliary occurrence. */
export function compilePtgaeFutureFiniteSvo(input = {}) {
  return compile(input, future);
}

export function compilePtgaePresentPerfectFiniteSvo(input = {}) {
  return compile(input, presentPerfect);
}

export function compilePtgaePastPerfectFiniteSvo(input = {}) {
  return compile(input, pastPerfect);
}

export function compilePtgaeProgressiveFiniteSvo(input = {}) {
  return compile(input, progressive);
}

export function compilePtgaeFuturePerfectFiniteSvo(input = {}) {
  return compile(input, futurePerfect);
}

export function compilePtgaeFutureProgressiveFiniteSvo(input = {}) {
  return compile(input, futureProgressive);
}

function compile(input, edition, subjectArticle) {
  const { profile, astKind, compilationKind, tenses, construction, aspect } = edition;
  const { sourceText, sourceRevision, englishBundle } = input;
  const output = {
    kind: compilationKind, profile, status: 'invalid',
    ...finiteSourceReceipt(input),
    readings: [], sourceBindings: null, grammarAlternatives: [],
    interpretationAuthority: 'grammatical-candidate-only', truthCharge: null, signCellsAdmitted: [], executableEffects: [],
  };
  if (output.diagnostics.length) return output;
  const fail = (status, code, message) => ({ ...output, status, diagnostics: [{ code, message }] });

  const { received, failure, clause } = checkSourceBoundSvo({
    sourceText, sourceRevision, englishBundle, tagText,
  }, { finite: true, construction, subjectArticle });
  output.source = received.source;
  output.upstream = received.upstream;
  if (failure) {
    if (failure.status === 'ambiguous') {
      output.grammarAlternatives = received.sentences.flatMap(sentence => sentence.roleBindings);
    }
    return { ...output, ...failure };
  }

  const { subject, predicate, object, subjectDeterminer, objectDeterminer, auxiliary, negator, aspectAuxiliary } = clause;
  const isSingular = word => Array.isArray(word.features)
    && word.features.includes('sg') && !word.features.includes('pl');
  if (!isSingular(subject) || !isSingular(object)) {
    return fail('unsupported', 'PROFILE_SINGULAR_ARGUMENTS', 'Both noun phrases require native singular number evidence');
  }
  if (!subjectDeterminer && !Object.hasOwn(rawBundle.reference.nameGender, subject.text.toLowerCase())) {
    return fail('unsupported', 'PROFILE_PROPER_NAME', 'A bare subject must be listed as a name in the English supplier’s reference table');
  }
  if (aspect === 'perfect' && !predicate.features.some(feature => ['perfect', 'past'].includes(feature))) {
    return fail('unsupported', 'PROFILE_PERFECT_PARTICIPLE', 'The lexical predicate requires native past-participle evidence');
  }
  if (aspect === 'progressive' && !predicate.features.includes('nonfin')) {
    return fail('unsupported', 'PROFILE_PROGRESSIVE_PARTICIPLE', 'The lexical predicate requires native present-participle evidence');
  }
  const fields = {
    kind: astKind, subjectKind: subjectDeterminer ? 'definite-noun' : 'proper-name',
    subject: subject.text, object: object.text, negated: negator !== null, ...(aspect ? { aspect } : {}),
  };
  // This finite transitive inventory specifies the PTGAE production. The
  // English supplier owns every surface form, including irregular inflection.
  let readings;
  try {
    readings = verbs.flatMap(verb => tenses.map(tense => ({ ...fields, verb, tense })))
      .filter(ast => render(ast, subjectArticle) === sourceText);
  } catch (error) {
    if (aspect && tenses.includes('future') && error instanceof TypeError) {
      return fail('unsupported', 'PROFILE_ENGLISH_FUTURE_ASPECT',
        'The installed English supplier must realize future aspect to admit this construction');
    }
    throw error;
  }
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
    negator: negator ? node(negator) : null,
    ...(aspectAuxiliary ? { aspectAuxiliary: node(aspectAuxiliary) } : {}),
  };
  if (readings.length > 1) {
    return fail('ambiguous', 'PROFILE_FINITE_ALTERNATIVES', 'More than one finite reading realizes this source');
  }
  return { ...output, status: 'admitted' };
}

/** Realize only a well-typed AST whose native rereading reproduces its fields. */
export function realizePtgaeFiniteSvo(input, options) {
  return realize(input, options, finite);
}

export function realizePtgaeFutureFiniteSvo(input, options) {
  return realize(input, options, future);
}

export function realizePtgaePresentPerfectFiniteSvo(input, options) {
  return realize(input, options, presentPerfect);
}

export function realizePtgaePastPerfectFiniteSvo(input, options) {
  return realize(input, options, pastPerfect);
}

export function realizePtgaeProgressiveFiniteSvo(input, options) {
  return realize(input, options, progressive);
}

export function realizePtgaeFuturePerfectFiniteSvo(input, options) {
  return realize(input, options, futurePerfect);
}

export function realizePtgaeFutureProgressiveFiniteSvo(input, options) {
  return realize(input, options, futureProgressive);
}

function realize(input, { englishBundle } = {}, edition, subjectArticle) {
  const { astKind, tenses, aspect } = edition;
  const requiredFields = fieldsFor(edition);
  const ast = readSourceRecord(input, 'finite SVO AST');
  if (!hasFields(ast, requiredFields) || ast.kind !== astKind || ast.aspect !== aspect || !['definite-noun', 'proper-name'].includes(ast.subjectKind)
    || !verbs.includes(ast.verb) || !tenses.includes(ast.tense) || typeof ast.negated !== 'boolean'
    || ![ast.subject, ast.object].every(word => typeof word === 'string' && lexical.test(word))) {
    throw new TypeError('Expected one typed PTGAE finite-SVO AST');
  }
  const sourceText = render(ast, subjectArticle);
  const rereading = compile({ sourceText, englishBundle }, edition, subjectArticle);
  if (rereading.status !== 'admitted' || requiredFields.some(key => rereading.readings[0][key] !== ast[key])) {
    throw new RangeError('The English supplier cannot reproduce this PTGAE finite AST uniquely');
  }
  return sourceText;
}

// Embedding and mixed contexts select among the atomic clause productions.
export function compileEmbeddedFiniteSvo(input, subjectArticle = 'The') {
  // The discriminating prefix selects only the production to try. The
  // selected compiler still requires the full native attestation.
  const words = typeof input.sourceText === 'string' ? input.sourceText.split(' ', 5) : [];
  const auxiliaryIndex = words[0] === subjectArticle ? 2 : 1;
  const auxiliary = words[auxiliaryIndex];
  const following = words[auxiliaryIndex + 1] === 'not' ? words[auxiliaryIndex + 2] : words[auxiliaryIndex + 1];
  if (auxiliary === 'will' && following === 'have') return compile(input, futurePerfect, subjectArticle);
  if (auxiliary === 'will' && following === 'be') return compile(input, futureProgressive, subjectArticle);
  const edition = new Map([
    ['will', future], ['has', presentPerfect], ['had', pastPerfect],
    ['is', progressive], ['was', progressive],
  ]).get(auxiliary) ?? finite;
  return compile(input, edition, subjectArticle);
}

export function realizeEmbeddedFiniteSvo(input, options, subjectArticle) {
  const ast = readSourceRecord(input, 'embedded finite SVO AST');
  const edition = [finite, future, presentPerfect, pastPerfect, progressive, futurePerfect, futureProgressive].find(candidate => candidate.astKind === ast.kind) ?? finite;
  return realize(ast, options, edition, subjectArticle);
}
