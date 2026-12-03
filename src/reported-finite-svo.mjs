import { rawBundle } from '@lenticule-science/english-language-algebra/bundle';
import { tagText } from '@lenticule-science/english-language-algebra/tag';
import { receiveEnglishReading } from './admit-english-reading.mjs';
import { isReading, isTruthTop } from '@red-cup-engineering/metrologic/four';
import { hasFields, readSourceRecord } from '@red-cup-engineering/semiotic-content-address-system';
import { compileEmbeddedFiniteSvo, realizeEmbeddedFiniteSvo } from './compile-finite-svo.mjs';
import {
  compilePtgaeCoordinatedFiniteSvo, realizePtgaeCoordinatedFiniteSvo,
  compilePtgaeDisjunctiveFiniteSvo, realizePtgaeDisjunctiveFiniteSvo,
} from './coordinated-finite-svo.mjs';
import { finiteSourceReceipt } from './finite-source.mjs';
import { bindClause, bindToken, lexical, matchesSvoArcs, matchesSvoFrame, svoArcs } from './source-bound-svo.mjs';

export const REPORTED_FINITE_SVO_PROFILE = 'ptgae.reported-finite-svo.v1';
export const REPORTED_COORDINATED_FINITE_SVO_PROFILE = 'ptgae.reported-coordinated-finite-svo.v1';
export const REPORTED_DISJUNCTIVE_FINITE_SVO_PROFILE = 'ptgae.reported-disjunctive-finite-svo.v1';
const atomic = {
  profile: REPORTED_FINITE_SVO_PROFILE, astKind: 'ptgae.reported-finite-svo-ast.v1',
  compilationKind: 'ptgae.reported-finite-svo-compilation.v1',
  compileQuote: compileEmbeddedFiniteSvo, realizeQuote: realizeEmbeddedFiniteSvo, bindQuote: bindAtomicQuote,
};
const coordinated = {
  profile: REPORTED_COORDINATED_FINITE_SVO_PROFILE, astKind: 'ptgae.reported-coordinated-finite-svo-ast.v1',
  compilationKind: 'ptgae.reported-coordinated-finite-svo-compilation.v1',
  compileQuote: compilePtgaeCoordinatedFiniteSvo, realizeQuote: realizePtgaeCoordinatedFiniteSvo,
  bindQuote: bindClausePair, connectiveBinding: 'conjunction',
};
const disjunctive = {
  profile: REPORTED_DISJUNCTIVE_FINITE_SVO_PROFILE, astKind: 'ptgae.reported-disjunctive-finite-svo-ast.v1',
  compilationKind: 'ptgae.reported-disjunctive-finite-svo-compilation.v1',
  compileQuote: compilePtgaeDisjunctiveFiniteSvo, realizeQuote: realizePtgaeDisjunctiveFiniteSvo,
  bindQuote: bindClausePair, connectiveBinding: 'disjunction',
};

function isName(text) {
  return typeof text === 'string' && lexical.test(text) && /^\p{Lu}/u.test(text)
    && Object.hasOwn(rawBundle.reference.nameGender, text.toLowerCase());
}

function render(speaker, quote) {
  return speaker + ' said, “' + quote + '”';
}

function hasSettledSpeaker(sentence, speaker, cue) {
  if (sentence.occurrences?.kind !== 'communicating.source-occurrences.v1') return false;
  const indexOf = ({ sourceSpan }) => sentence.wordSourceSpans.findIndex(span =>
    span[0] === sourceSpan[0] && span[1] === sourceSpan[1]);
  const speakerIndex = indexOf(speaker);
  const cueIndex = indexOf(cue);
  if (speakerIndex < 0 || cueIndex < 0) return false;
  const subjects = sentence.arcs.flatMap((arc, index) => {
    const [head, dependent] = sentence.occurrences.arcs[index];
    return arc.rel === 'nsubj' && head === cueIndex ? [{ ...arc, dependent }] : [];
  });
  return subjects.length === 1 && subjects[0].dependent === speakerIndex && subjects[0].status === 'decided'
    && isReading(subjects[0].value, 'knowledge') && isTruthTop(subjects[0].value);
}

export function compilePtgaeReportedFiniteSvo(input = {}) {
  return compile(input, atomic);
}

export function compilePtgaeReportedCoordinatedFiniteSvo(input = {}) {
  return compile(input, coordinated);
}

export function compilePtgaeReportedDisjunctiveFiniteSvo(input = {}) {
  return compile(input, disjunctive);
}

function compile(input, edition) {
  const { profile, astKind, compilationKind, compileQuote, bindQuote } = edition;
  const { sourceText, sourceRevision, englishBundle } = input;
  const output = {
    kind: compilationKind, profile, status: 'invalid',
    ...finiteSourceReceipt(input),
    readings: [], sourceBindings: null, embeddedSource: null,
    interpretationAuthority: 'grammatical-attribution-candidate-only',
    truthCharge: null, signCellsAdmitted: [], executableEffects: [],
  };
  if (output.diagnostics.length) return output;
  const fail = (status, code, message) => ({ ...output, status, diagnostics: [{ code, message }] });
  const nativeReading = tagText(sourceText, { sourceAttributions: true, sourceOccurrences: true });
  const { sentences } = nativeReading;
  const [sentence] = sentences;
  if (sentences.length !== 1 || sentence.text !== sourceText
    || sentence.sourceSpan?.[0] !== 0 || sentence.sourceSpan?.[1] !== sourceText.length) {
    return fail('unsupported', 'REPORT_SINGLE_SENTENCE', 'Use one canonical quoted report covering the entire source');
  }
  const attributions = sentence.attributions;
  if (attributions?.kind !== 'communicating.source-attributions.v1') {
    return fail('invalid', 'REPORT_NATIVE_ATTRIBUTIONS', 'The report requires native document attribution spans');
  }
  const entries = attributions.entries;
  if (entries.length === 0) {
    return fail('unparsed', 'REPORT_UNPARSED_ATTRIBUTION', 'The English supplier identified no attributed source');
  }
  if (entries.length > 1) {
    return fail('ambiguous', 'REPORT_AMBIGUOUS_ATTRIBUTION', 'The English supplier identified more than one attributed source');
  }
  const [{ kind, speaker, cue, content }] = entries;
  if (kind !== 'reporting-verb' || !isName(speaker.text) || cue.text !== 'said'
    || !content.text.startsWith('“') || !content.text.endsWith('”')) {
    return fail('unsupported', 'REPORT_CANONICAL_FRAME', 'Use a listed speaker name followed by said, and a curly-quoted clause');
  }
  const quote = content.text.slice(1, -1);
  if (render(speaker.text, quote) !== sourceText || speaker.sourceSpan[0] !== 0
    || cue.sourceSpan[0] !== speaker.sourceSpan[1] + 1 || content.sourceSpan[0] !== cue.sourceSpan[1] + 2
    || content.sourceSpan[1] !== sourceText.length) {
    return fail('unsupported', 'REPORT_CANONICAL_FRAME', 'The reported frame must exactly reproduce the original source and punctuation');
  }
  if (!hasSettledSpeaker(sentence, speaker, cue)) {
    return fail('ambiguous', 'REPORT_SPEAKER_ROLE', 'The finite report requires exactly one decided native speaker occurrence');
  }

  const embedded = compileQuote({ sourceText: quote, sourceRevision, englishBundle });
  const offset = content.sourceSpan[0] + 1;
  output.embeddedSource = { ...embedded.source, sourceSpan: [offset, content.sourceSpan[1] - 1] };
  if (embedded.status !== 'admitted') return { ...output, status: embedded.status, diagnostics: embedded.diagnostics };
  const received = receiveEnglishReading({ sourceText, sourceRevision, englishBundle, reading: nativeReading });
  if (received.status !== 'candidate') {
    return fail('unparsed', 'REPORT_NATIVE_OCCURRENCES', 'The complete document must have one native occurrence map');
  }
  const { words, grammarRelations, roleBindings } = received.sentences[0];
  const quotedWords = words.filter(word => word.sourceSpan?.[0] >= offset && word.sourceSpan[1] < content.sourceSpan[1]);
  const quotedTokenIds = new Set(quotedWords.map(word => word.tokenId));
  const quoteArcs = grammarRelations.filter(arc => quotedTokenIds.has(arc.head) && quotedTokenIds.has(arc.dependent));
  const rebound = bindQuote(embedded, offset, quotedWords, quoteArcs, roleBindings, edition.connectiveBinding);
  if (rebound.failure) return fail(...rebound.failure);

  return {
    ...output, status: 'admitted',
    sourceBindings: { speaker, cue, quote: content, embedded: rebound.bindings },
    readings: [{ kind: astKind, speaker: speaker.text, quote: embedded.readings[0] }],
  };
}

function bindAtomicQuote(embedded, offset, words, arcs, roles) {
  const original = bindClause(embedded, offset, words);
  if (Object.values(original).includes(undefined)) {
    return { failure: ['unparsed', 'REPORT_SOURCE_SPANS', 'All quoted role bindings must match original source tokens'] };
  }
  if (!matchesSvoArcs(arcs, svoArcs(original, embedded.readings[0].aspect)) || !matchesSvoFrame(roles, original)) {
    return { failure: ['unsupported', 'REPORT_EMBEDDED_GRAMMAR', 'The full document must attest the quoted clause dependency arcs and role frame'] };
  }
  return { bindings: original };
}

function bindClausePair(embedded, offset, words, arcs, roles, connectiveBinding) {
  const { left, right, [connectiveBinding]: connective } = embedded.sourceBindings;
  const original = {
    [connectiveBinding]: bindToken(connective, offset, words),
    left: bindClause({ sourceBindings: left }, offset, words),
    right: bindClause({ sourceBindings: right }, offset, words),
  };
  const sides = [original.left, original.right];
  if (!original[connectiveBinding] || sides.some(clause => Object.values(clause).includes(undefined))) {
    return { failure: ['unparsed', 'REPORT_SOURCE_SPANS', 'Both quoted clauses and the connective must match original source tokens'] };
  }
  const [reading] = embedded.readings;
  const expectedArcs = [...svoArcs(original.left, reading.left.aspect), ...svoArcs(original.right, reading.right.aspect)];
  const tokenIds = new Set(words.map(word => word.tokenId));
  const quoteRoles = roles.filter(role => tokenIds.has(role.bindings?.verb?.tokenId));
  if (!matchesSvoArcs(arcs, expectedArcs) || quoteRoles.length !== 2
    || sides.some(clause => !matchesSvoFrame(quoteRoles, clause))) {
    return { failure: ['unsupported', 'REPORT_EMBEDDED_GRAMMAR', 'The full document must attest exactly two quoted clause frames and their dependency arcs'] };
  }
  return { bindings: original };
}

export function realizePtgaeReportedFiniteSvo(input, options) {
  return realize(input, options, atomic);
}

export function realizePtgaeReportedCoordinatedFiniteSvo(input, options) {
  return realize(input, options, coordinated);
}

export function realizePtgaeReportedDisjunctiveFiniteSvo(input, options) {
  return realize(input, options, disjunctive);
}

function realize(input, { englishBundle } = {}, edition) {
  const ast = readSourceRecord(input, 'reported finite SVO AST');
  if (!hasFields(ast, ['kind', 'speaker', 'quote']) || ast.kind !== edition.astKind || !isName(ast.speaker)) {
    throw new TypeError('Expected one typed PTGAE quoted report');
  }
  const source = render(ast.speaker, edition.realizeQuote(ast.quote, { englishBundle }));
  const rereading = compile({ sourceText: source, englishBundle }, edition);
  if (rereading.status !== 'admitted') throw new RangeError('The English supplier cannot reproduce this PTGAE attribution');
  return source;
}
