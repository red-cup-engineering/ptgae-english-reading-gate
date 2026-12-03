import assert from 'node:assert/strict';
import test from 'node:test';
import manifest from '@lenticule-science/english-language-algebra/package.json' with { type: 'json' };
import { knowledgeBottom } from '@red-cup-engineering/metrologic/four';
import { knowledgeReading, sameCell } from '@red-cup-engineering/signcell';
import {
  compilePtgaeFiniteSvo, compilePtgaePresentPerfectFiniteSvo as compile, realizePtgaePresentPerfectFiniteSvo as realize,
} from '@red-cup-engineering/ptgae-english-reading-gate/finite-svo';
import {
  projectPtgaeFiniteSignReading, projectPtgaePresentPerfectFiniteSignReading as project,
} from '@red-cup-engineering/ptgae-english-reading-gate/finite-sign-reading';

const englishBundle = {
  package: manifest.name, version: manifest.version, sourceCommit: process.env.PTGAE_ENGLISH_SOURCE_COMMIT,
};
assert.match(englishBundle.sourceCommit ?? '', /^[0-9a-f]{40}$/u);

test('native present perfect round-trips regular, irregular and syncretic participles', () => {
  for (const [verb, form] of [['build', 'built'], ['grade', 'graded'], ['read', 'read'], ['see', 'seen'], ['write', 'written']]) {
    for (const negated of [false, true]) {
      const sourceText = 'The teacher has ' + (negated ? 'not ' : '') + form + ' the record.';
      const result = compile({ sourceText, englishBundle });
      assert.equal(result.status, 'admitted', sourceText);
      const [ast] = result.readings;
      assert.deepEqual([ast.verb, ast.tense, ast.aspect, ast.negated], [verb, 'present', 'perfect', negated]);
      assert.equal(realize(ast, { englishBundle }), sourceText);
      assert.equal(result.sourceBindings.predicate.text, form);
      assert.equal(result.sourceBindings.auxiliary.text, 'has');
      assert.equal(result.sourceBindings.negator?.text, negated ? 'not' : undefined);
      for (const binding of Object.values(result.sourceBindings).filter(Boolean)) {
        assert.equal(sourceText.slice(...binding.sourceSpan), binding.text);
      }
    }
  }
});

test('perfect declines wrong agreement, slots, aspect chains and noncanonical surfaces', () => {
  for (const sourceText of [
    'Mary have written the record.', 'Mary had written the record.', 'Mary will have written the record.',
    'Mary has wrote the record.', 'Mary has writing the record.', 'Mary has been writing the record.',
    'Mary has not, written the record.', 'Mary has written a record.', 'Mary wrote the record.',
  ]) {
    const result = compile({ sourceText, englishBundle });
    assert.notEqual(result.status, 'admitted', sourceText);
    assert.deepEqual(result.readings, []);
  }
  const sourceText = 'Mary has written the record.';
  const { readings: [ast] } = compile({ sourceText, englishBundle });
  assert.throws(() => realize({ ...ast, aspect: 'simple' }, { englishBundle }), TypeError);
  assert.notEqual(compilePtgaeFiniteSvo({ sourceText, englishBundle }).status, 'admitted');
});

function occurrence(sourceText, compiler) {
  const reading = { sourceText, englishBundle };
  const { sourceBindings } = compiler(reading);
  const binding = Object.fromEntries(['subject', 'predicate', 'object'].map(role =>
    [role, { span: sourceBindings[role].sourceSpan, referent: 'fixture:' + role }]));
  return { reading, binding, bindingSource: 'fixture:annotations' };
}

test('aspect distinguishes SignCell coordinates while polarity creates no evidence', () => {
  const affirmative = project(occurrence('Mary has written the record.', compile));
  const negativeSource = occurrence('Mary has not written the record.', compile);
  const negative = project(negativeSource);
  const simple = projectPtgaeFiniteSignReading(occurrence('Mary writes the record.', compilePtgaeFiniteSvo));
  assert.ok(sameCell(affirmative.candidate, negative.candidate));
  assert.ok(!sameCell(affirmative.candidate, simple.candidate));
  assert.equal(negative.candidate.predicate.aspect, 'perfect');
  assert.equal(negative.grammaticalPolarity, 'negative');
  assert.equal(knowledgeReading(negative.candidate), knowledgeBottom());
  assert.deepEqual([negative.candidate.for, negative.candidate.against], [[], []]);
  negativeSource.binding.predicate.span = [5, 8];
  assert.throws(() => project(negativeSource), /exact admitted source occurrence/);
});
