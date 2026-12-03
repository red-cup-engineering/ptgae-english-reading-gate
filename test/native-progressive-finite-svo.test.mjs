import assert from 'node:assert/strict';
import test from 'node:test';
import manifest from '@lenticule-science/english-language-algebra/package.json' with { type: 'json' };
import { cell, sameCell } from '@red-cup-engineering/signcell';
import {
  compilePtgaePresentPerfectFiniteSvo, compilePtgaeProgressiveFiniteSvo as compile,
  realizePtgaeProgressiveFiniteSvo as realize,
} from '@red-cup-engineering/ptgae-english-reading-gate/finite-svo';
import {
  projectPtgaePresentPerfectFiniteSignReading, projectPtgaeProgressiveFiniteSignReading as project,
  settlePtgaeProgressiveFiniteSignReading as settle,
} from '@red-cup-engineering/ptgae-english-reading-gate/finite-sign-reading';

const englishBundle = {
  package: manifest.name, version: manifest.version, sourceCommit: process.env.PTGAE_ENGLISH_SOURCE_COMMIT,
};
assert.match(englishBundle.sourceCommit ?? '', /^[0-9a-f]{40}$/u);

test('native progressive clauses retain auxiliaries, participles, negators and lexical roles', () => {
  for (const [verb, form] of [['build', 'building'], ['grade', 'grading'], ['read', 'reading'], ['see', 'seeing'], ['write', 'writing']]) {
    for (const [auxiliary, tense, negated] of [['is', 'present', false], ['was', 'past', true]]) {
      const sourceText = 'The teacher ' + auxiliary + (negated ? ' not ' : ' ') + form + ' the record.';
      const result = compile({ sourceText, englishBundle });
      assert.equal(result.status, 'admitted', sourceText);
      const [ast] = result.readings;
      assert.deepEqual([ast.verb, ast.tense, ast.aspect, ast.negated], [verb, tense, 'progressive', negated]);
      assert.equal(realize(ast, { englishBundle }), sourceText);
      assert.equal(result.sourceBindings.auxiliary.text, auxiliary);
      assert.equal(result.sourceBindings.predicate.text, form);
      assert.equal(result.sourceBindings.negator?.text, negated ? 'not' : undefined);
      for (const occurrence of Object.values(result.sourceBindings).filter(Boolean)) {
        assert.equal(sourceText.slice(...occurrence.sourceSpan), occurrence.text);
      }
    }
  }
});

test('progressive does not turn similar surfaces into transitive clauses', () => {
  for (const sourceText of ['Mary are writing the record.', 'Mary was written the record.',
    'Mary was writing.', 'Mary is the teacher.', 'Mary was writing a record.',
    'Mary is writing the record and reading the book.', 'Mary has been writing the record.',
    'Mary is, writing the record.', 'Mary will be writing the record.', 'Is Mary writing the record?']) {
    const result = compile({ sourceText, englishBundle });
    assert.notEqual(result.status, 'admitted', sourceText);
    assert.deepEqual(result.readings, []);
  }
  const { readings: [ast] } = compile({ sourceText: 'Mary is writing the record.', englishBundle });
  assert.throws(() => realize({ ...ast, aspect: 'perfect' }, { englishBundle }), TypeError);
});

function annotation(sourceText, compiler = compile) {
  const reading = { sourceText, sourceRevision: 'fixture:progressive', englishBundle };
  const result = compiler(reading);
  assert.equal(result.status, 'admitted');
  const binding = Object.fromEntries(['subject', 'predicate', 'object'].map(role => [
    role, { span: result.sourceBindings[role].sourceSpan, referent: 'fixture:' + role },
  ]));
  return { reading, binding, bindingSource: 'fixture:annotation' };
}

test('progressive evidence distinguishes aspect and tense and excludes grammatical polarity', () => {
  const negative = annotation('Mary is not writing the record.');
  const { candidate } = project(negative);
  const affirmative = project(annotation('Mary is writing the record.'));
  const past = project(annotation('Mary was writing the record.'));
  const perfect = projectPtgaePresentPerfectFiniteSignReading(
    annotation('Mary has written the record.', compilePtgaePresentPerfectFiniteSvo));
  assert.ok(sameCell(candidate, affirmative.candidate));
  assert.ok(!sameCell(candidate, past.candidate));
  assert.ok(!sameCell(candidate, perfect.candidate));
  assert.deepEqual([candidate.for, candidate.against], [[], []]);
  const evidenceFor = predicate => cell(candidate.subject, predicate, candidate.object, {
    against: [{ source: 'fixture:independent-report' }],
  });
  const verifyAuthority = ({ grammaticalPolarity, candidate }) => {
    assert.equal(grammaticalPolarity, 'negative');
    assert.equal(candidate.predicate.aspect, 'progressive');
    return 'fixture:authorization';
  };
  const matching = [evidenceFor(candidate.predicate)];
  assert.equal(settle({ ...negative, evidence: matching }).status, 'authority-withheld');
  assert.equal(settle({ ...negative, evidence: matching, verifyAuthority }).observation.opposingWitnesses.length, 1);
  assert.equal(settle({ ...negative, verifyAuthority, evidence: [evidenceFor(perfect.candidate.predicate)] })
    .observation.value, 'absurd');
  negative.binding.predicate.span = [5, 7];
  assert.throws(() => project(negative), /exact admitted source occurrence/);
});
