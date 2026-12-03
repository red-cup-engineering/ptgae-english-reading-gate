import manifest from '@lenticule-science/english-language-algebra/package.json' with { type: 'json' };
import { sha256Hex } from '@red-cup-engineering/semiotic-content-address-system';

export function finiteSourceReceipt({ sourceText, sourceRevision = null, expectedSourceSha256 = null, englishBundle }) {
  const source = typeof sourceText === 'string' && sourceText.isWellFormed()
    ? { sha256: sha256Hex(sourceText), utf16Length: sourceText.length, sourceRevision, coordinates: 'utf16-half-open' }
    : null;
  const receipt = { source, upstream: englishBundle ?? null, upstreamIdentityVerified: false, diagnostics: [] };
  function invalid(code, message) {
    return { ...receipt, diagnostics: [{ code, message }] };
  }
  if (!source || !sourceText.trim()) {
    return invalid('PROFILE_SOURCE_TEXT', 'Supply a nonempty, well-formed Unicode source string');
  }
  if (sourceRevision !== null && (typeof sourceRevision !== 'string' || !sourceRevision.trim())) {
    return invalid('PROFILE_SOURCE_REVISION', 'Supply a nonempty source locator or null');
  }
  if (expectedSourceSha256 !== null && expectedSourceSha256 !== source.sha256) {
    return invalid('PROFILE_SOURCE_DIGEST', 'The expected SHA-256 does not match the original UTF-8 source');
  }
  if (englishBundle?.package !== manifest.name || englishBundle.version !== manifest.version
    || !/^[a-f0-9]{40}$/u.test(englishBundle.sourceCommit ?? '')) {
    return invalid('PROFILE_ENGLISH_IDENTITY', 'Declare the installed English package, version and original source commit');
  }
  return { ...receipt, upstream: structuredClone(englishBundle) };
}
