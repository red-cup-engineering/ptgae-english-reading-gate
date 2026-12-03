import { rawBundle } from '@lenticule-science/english-language-algebra/bundle';
import { tagText } from '@lenticule-science/english-language-algebra/tag';
import { receiveEnglishReading } from './admit-english-reading.mjs';
import { isReading, isTruthTop } from '@red-cup-engineering/metrologic/four';
import { hasFields, readSourceRecord } from '@red-cup-engineering/semiotic-content-address-system';
import { compileEmbeddedFiniteSvo, realizeEmbeddedFiniteSvo } from './compile-finite-svo.mjs';
import { finiteSourceReceipt } from './finite-source.mjs';
import { bindClause, lexical, matchesSvoArcs, matchesSvoFrame, svoArcs } from './source-bound-svo.mjs';

export const REPORTED_FINITE_SVO_PROFILE = 'ptgae.reported-finite-svo.v1';
const astKind = 'ptgae.reported-finite-svo-ast.v1';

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
  const { sourceText, sourceRevision, englishBundle } = input;
  const output = {
    kind: 'ptgae.reported-finite-svo-compilation.v1', profile: REPORTED_FINITE_SVO_PROFILE, status: 'invalid',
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

  const embedded = compileEmbeddedFiniteSvo({ sourceText: quote, sourceRevision, englishBundle });
  const offset = content.sourceSpan[0] + 1;
  output.embeddedSource = { ...embedded.source, sourceSpan: [offset, content.sourceSpan[1] - 1] };
  if (embedded.status !== 'admitted') return { ...output, status: embedded.status, diagnostics: embedded.diagnostics };
  const received = receiveEnglishReading({ sourceText, sourceRevision, englishBundle, reading: nativeReading });
  if (received.status !== 'candidate') {
    return fail('unparsed', 'REPORT_NATIVE_OCCURRENCES', 'The complete document must have one native occurrence map');
  }
  const { words, grammarRelations, roleBindings } = received.sentences[0];
  const original = bindClause(embedded, offset, words);
  if (Object.values(original).includes(undefined)) {
    return fail('unparsed', 'REPORT_SOURCE_SPANS', 'All quoted role bindings must match original source tokens');
  }
  const quotedTokenIds = new Set(words
    .filter(word => word.sourceSpan?.[0] >= offset && word.sourceSpan[1] < content.sourceSpan[1])
    .map(word => word.tokenId));
  const quoteArcs = grammarRelations.filter(arc => quotedTokenIds.has(arc.head) && quotedTokenIds.has(arc.dependent));
  if (!matchesSvoArcs(quoteArcs, svoArcs(original, embedded.readings[0].aspect)) || !matchesSvoFrame(roleBindings, original)) {
    return fail('unsupported', 'REPORT_EMBEDDED_GRAMMAR', 'The full document must attest the quoted clause dependency arcs and role frame');
  }
  output.sourceBindings = { speaker, cue, quote: content, embedded: original };
  return {
    ...output, status: 'admitted',
    readings: [{ kind: astKind, speaker: speaker.text, quote: embedded.readings[0] }],
  };
}

export function realizePtgaeReportedFiniteSvo(input, { englishBundle } = {}) {
  const ast = readSourceRecord(input, 'reported finite SVO AST');
  if (!hasFields(ast, ['kind', 'speaker', 'quote']) || ast.kind !== astKind || !isName(ast.speaker)) {
    throw new TypeError('Expected one typed PTGAE quoted report');
  }
  const source = render(ast.speaker, realizeEmbeddedFiniteSvo(ast.quote, { englishBundle }));
  const rereading = compilePtgaeReportedFiniteSvo({ sourceText: source, englishBundle });
  if (rereading.status !== 'admitted') throw new RangeError('The English supplier cannot reproduce this PTGAE attribution');
  return source;
}
