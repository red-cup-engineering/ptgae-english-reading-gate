import { assaySourceBoundContexts } from './context-assay.mjs';
import { compilePtgaeDirectSvo } from './compile-direct-svo.mjs';

export const CONTEXT_READING_PROFILE = 'ptgae.direct-svo-context.v1';

/**
 * Compare caller-declared cross-context coreference over live, source-bound
 * direct-SVO readings. Each explicit edge requires the same ordered typed SPO
 * tuple. A stalk uses a rational coordinate whose integer code identifies one
 * tuple; the code's magnitude has no grammatical or semantic interpretation.
 */
export function assayPtgaeContextReading(input) {
  return assaySourceBoundContexts(input, {
    profile: CONTEXT_READING_PROFILE,
    compile: compilePtgaeDirectSvo,
    coordinates: () => [],
  });
}
