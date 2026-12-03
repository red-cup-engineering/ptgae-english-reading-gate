import assert from 'node:assert/strict';
import test from 'node:test';
import { tagText } from '@lenticule-science/english-language-algebra/tag';
import manifest from '@lenticule-science/english-language-algebra/package.json' with { type: 'json' };
import { assayPtgaeContextReading } from '@red-cup-engineering/ptgae-english-reading-gate/context-reading';

const englishBundle = {
  package: manifest.name,
  version: manifest.version,
  sourceCommit: process.env.PTGAE_ENGLISH_SOURCE_COMMIT,
};
assert.match(englishBundle.sourceCommit ?? '', /^[0-9a-f]{40}$/u,
  'Set PTGAE_ENGLISH_SOURCE_COMMIT to the installed English algebra source revision');

const sourceText = 'The teacher graded the exam.';
const context = (id, exam, text = sourceText) => ({
  id, sourceText: text, sourceRevision: 'native-receiving#' + id, bindingSource: 'test-annotation#' + id,
  alternatives: exam ? [{
    subject: { span: [4, 11], referent: 'person:teacher' },
    predicate: { span: [12, 18], referent: 'event:grade' },
    object: { span: [23, 27], referent: exam },
  }] : [],
});
const run = (secondExam, secondText) => assayPtgaeContextReading({
  contexts: [context('first', 'exam:1'), context('second', secondExam, secondText)],
  overlaps: [{ from: 'first', to: 'second', sourceRef: 'native-receiving#overlap' }],
  englishBundle,
  tagText,
});

test('native English supplies source spans for an exact SignGraph lift and obstruction', () => {
  const compatible = run('exam:1');
  assert.equal(compatible.status, 'compatible');
  assert.deepEqual(compatible.contexts[0].predication.object.sourceSpan, [23, 27]);
  assert.equal(compatible.truthCharge, null);
  const obstructed = run('exam:2');
  assert.equal(obstructed.status, 'obstructed');
  assert.ok(obstructed.branches[0].assay.obstruction);
});

test('native English recognizes an indefinite sentence while the bounded profile withholds it', () => {
  const result = run(null, 'Mary reads a book.');
  assert.equal(result.status, 'grammar-withheld');
  assert.equal(result.contexts[1].diagnostics[0].code, 'PROFILE_DETERMINERS');
  assert.deepEqual(result.branches, []);
});
