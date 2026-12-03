import assert from 'node:assert/strict';
import test from 'node:test';
import manifest from '@lenticule-science/english-language-algebra/package.json' with { type: 'json' };
import { compilePtgaeReportedFiniteSvo, realizePtgaeReportedFiniteSvo } from '@red-cup-engineering/ptgae-english-reading-gate/reported-finite-svo';

const englishBundle = {
  package: manifest.name, version: manifest.version, sourceCommit: process.env.PTGAE_ENGLISH_SOURCE_COMMIT,
};
assert.match(englishBundle.sourceCommit ?? '', /^[0-9a-f]{40}$/u, 'Set PTGAE_ENGLISH_SOURCE_COMMIT to the received source revision');

for (const sourceText of [
  'Mary said, “Mary graded the exam.”',
  'Alice said, “The café read the book.”',
  'Mary said, “The teacher did not grade the teacher.”',
]) {
  test('accepted direct attribution preserves every original occurrence in ' + sourceText, () => {
    const result = compilePtgaeReportedFiniteSvo({ sourceText, englishBundle, sourceRevision: 'report-fixture.v1' });
    assert.equal(result.status, 'admitted');
    const { speaker, cue, quote, embedded } = result.sourceBindings;
    for (const binding of [speaker, cue, quote, ...Object.values(embedded)].filter(Boolean)) {
      assert.equal(binding.text, sourceText.slice(...binding.sourceSpan));
    }
    assert.equal(result.embeddedSource.sourceRevision, 'report-fixture.v1');
    assert.equal(sourceText.slice(...result.embeddedSource.sourceSpan), quote.text.slice(1, -1));
    assert.notEqual(result.embeddedSource.sha256, result.source.sha256);
    assert.equal(result.readings[0].speaker, speaker.text);
    assert.equal(realizePtgaeReportedFiniteSvo(result.readings[0], { englishBundle }), sourceText);
    assert.deepEqual([result.truthCharge, result.signCellsAdmitted, result.executableEffects], [null, [], []]);
  });
}

for (const [sourceText, code] of [
  ['Mary said “Mary graded the exam.”', 'REPORT_CANONICAL_FRAME'],
  ['Mary said, "Mary graded the exam."', 'REPORT_CANONICAL_FRAME'],
  ['Mary said that Mary graded the exam.', 'REPORT_CANONICAL_FRAME'],
  ['According to Mary, the teacher graded the exam.', 'REPORT_CANONICAL_FRAME'],
  ['Mary said, “Mary must grade the exam.”', 'PROFILE_FINITE_PRODUCTION'],
  ['Mary said, “Mary reads a book.”', 'PROFILE_DETERMINERS'],
  ['Mary said, “Mary read the book. Mary graded the exam.”', 'PROFILE_SINGLE_CLAUSE'],
  ['Mary read the book.', 'REPORT_UNPARSED_ATTRIBUTION'],
]) {
  test('quoted profile withholds ' + sourceText, () => {
    const result = compilePtgaeReportedFiniteSvo({ sourceText, englishBundle });
    assert.notEqual(result.status, 'admitted');
    assert.equal(result.diagnostics[0].code, code);
    assert.deepEqual(result.readings, []);
    assert.equal(result.truthCharge, null);
  });
}
