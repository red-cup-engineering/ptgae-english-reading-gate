import { sha256Hex } from "@red-cup-engineering/semiotic-content-address-system";
import { checkSourceBoundSvo, lexical } from './source-bound-svo.mjs';

export const DIRECT_SVO_PROFILE = 'ptgae.direct-svo.v0.1';

/**
 * Admit only the PTGAE v0 direct SVO surface, as witnessed by an injected
 * English algebra reading. This is a grammatical SPO candidate, NOT a truth
 * valuation, semantic equivalence proof, or operational action.
 */
export function compilePtgaeDirectSvo(input) {
  const { received, failure, clause } = checkSourceBoundSvo(input);
  const output = {
    kind: 'ptgae.direct-svo-compilation.v0', profile: DIRECT_SVO_PROFILE,
    status: 'unsupported', source: structuredClone(received.source),
    upstream: structuredClone(received.upstream),
    diagnostics: [], predications: [],
    readingStatus: received.status,
    interpretationAuthority: 'grammatical-candidate-only',
    truthCharge: null, signCellsAdmitted: [], executableEffects: [],
    upstreamIdentityVerified: false,
  };
  if (failure) return { ...output, ...failure };
  const { words, subject, predicate, object, subjectDeterminer, objectDeterminer, sourceSpan } = clause;
  const node = w => ({ tokenId: w.tokenId, text: w.text, sourceSpan: [...w.sourceSpan] });
  const predication = {
    kind: 'ptgae.source-bound-spo-candidate.v0',
    subject: node(subject), predicate: node(predicate), object: node(object),
    surfaceTokens: words.map(node), sourceSpan: [...sourceSpan],
    subjectDeterminer: subjectDeterminer ? node(subjectDeterminer) : null,
    objectDeterminer: node(objectDeterminer),
    syntacticRoleSource: 'english-algebra:role-frame+dependency-arcs',
    tense: 'uninterpreted', assertion: 'uninterpreted', evidenceForWorldClaim: false,
  };
  output.predications = [predication];
  output.status = 'admitted';
  return output;
}

/** Realize an admitted PTGAE fragment from preserved tokens. Does not inflect. */
export function realizePtgaeDirectSvo(compilation) {
  if (compilation?.kind !== 'ptgae.direct-svo-compilation.v0' || compilation.profile !== DIRECT_SVO_PROFILE
    || compilation.status !== 'admitted' || compilation.predications?.length !== 1) {
    throw new TypeError('Expected an admitted PTGAE direct-SVO compilation');
  }
  const words = compilation.predications[0].surfaceTokens;
  if (!Array.isArray(words) || !words.every(w => typeof w.text === 'string' && lexical.test(w.text))) {
    throw new TypeError('PTGAE surface tokens are invalid');
  }
  const text = words.map(w => w.text).join(' ') + '.';
  if (sha256Hex(text) !== compilation.source?.sha256 || text.length !== compilation.source?.utf16Length) {
    throw new RangeError('PTGAE realization does not preserve the certified source bytes');
  }
  let offset=0;
  for (const w of words) {
    if (!Array.isArray(w.sourceSpan) || w.sourceSpan[0] !== offset || w.sourceSpan[1] !== offset+w.text.length) {
      throw new RangeError('PTGAE realization has inconsistent source spans');
    }
    offset += w.text.length+1;
  }
  return text;
}
