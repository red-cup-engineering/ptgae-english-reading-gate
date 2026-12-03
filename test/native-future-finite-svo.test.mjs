import assert from 'node:assert/strict';
import test from 'node:test';
import manifest from '@lenticule-science/english-language-algebra/package.json' with { type: 'json' };
import { knowledgeBottom } from '@red-cup-engineering/metrologic/four';
import { knowledgeReading, sameCell } from '@red-cup-engineering/signcell';
import { compilePtgaeFiniteSvo, compilePtgaeFutureFiniteSvo as compile, realizePtgaeFutureFiniteSvo as realize } from '@red-cup-engineering/ptgae-english-reading-gate/finite-svo';
import { projectPtgaeFiniteSignReading, projectPtgaeFutureFiniteSignReading as project } from '@red-cup-engineering/ptgae-english-reading-gate/finite-sign-reading';

const englishBundle = {
  package: manifest.name, version: manifest.version, sourceCommit: process.env.PTGAE_ENGLISH_SOURCE_COMMIT,
};
assert.match(englishBundle.sourceCommit ?? '', /^[0-9a-f]{40}$/u, 'Set PTGAE_ENGLISH_SOURCE_COMMIT to the received source revision');

test('native will clauses round-trip with distinct auxiliary, lexical and negator occurrences', () => {
  for (const [verb, noun] of [['grade', 'exam'], ['read', 'book'], ['write', 'book'], ['build', 'house'], ['see', 'café']]) {
    for (const negated of [false, true]) {
      const sourceText = 'Mary will ' + (negated ? 'not ' : '') + verb + ' the ' + noun + '.';
      const compiled = compile({ sourceText, englishBundle });
      assert.equal(compiled.status, 'admitted', sourceText);
      const [ast] = compiled.readings;
      assert.deepEqual([ast.verb, ast.tense, ast.negated], [verb, 'future', negated]);
      assert.equal(realize(ast, { englishBundle }), sourceText);
      assert.equal(compiled.sourceBindings.auxiliary.text, 'will');
      assert.equal(compiled.sourceBindings.negator?.text, negated ? 'not' : undefined);
      for (const binding of Object.values(compiled.sourceBindings).filter(Boolean)) {
        assert.equal(sourceText.slice(...binding.sourceSpan), binding.text);
      }
      assert.deepEqual([compiled.truthCharge, compiled.executableEffects], [null, []]);
    }
  }
});

test('other modals, noncanonical surfaces and wrong profile ASTs are withheld', () => {
  for (const sourceText of ['Mary may read the book.', 'Mary can read the book.', 'Mary would read the book.',
    'Mary shall read the book.', 'Mary will reads the book.', 'Mary will have read the book.', 'Mary will read a book.',
    'Mary read the book.', 'Mary will  read the book.', 'Will Mary read the book?', 'Mary will, read the book.']) {
    const result = compile({ sourceText, englishBundle });
    assert.notEqual(result.status, 'admitted', sourceText);
    assert.deepEqual(result.readings, []);
  }
  const sourceText = 'Mary will read the book.';
  assert.notEqual(compilePtgaeFiniteSvo({ sourceText, englishBundle }).status, 'admitted');
  const { readings: [past] } = compilePtgaeFiniteSvo({ sourceText: 'Mary read the book.', englishBundle });
  assert.throws(() => realize({ ...past, tense: 'future' }, { englishBundle }), TypeError);
  assert.equal(project({ reading: { sourceText: 'Mary can read the book.', englishBundle } }).status, 'grammar-withheld');
});

test('future polarity shares an unwitnessed coordinate and tense distinguishes it from past', () => {
  const from = (sourceText, compile, project) => {
    const reading = { sourceText, englishBundle };
    const { sourceBindings } = compile(reading);
    const binding = Object.fromEntries(['subject', 'predicate', 'object'].map(role =>
      [role, { span: sourceBindings[role].sourceSpan, referent: 'fixture:' + role }]));
    return project({ reading, binding, bindingSource: 'fixture:annotations' });
  };
  const affirmative = from('Mary will read the book.', compile, project);
  const negative = from('Mary will not read the book.', compile, project);
  const past = from('Mary read the book.', compilePtgaeFiniteSvo, projectPtgaeFiniteSignReading);
  assert.equal(affirmative.grammaticalPolarity, 'affirmative');
  assert.equal(negative.grammaticalPolarity, 'negative');
  assert.ok(sameCell(affirmative.candidate, negative.candidate));
  assert.ok(!sameCell(affirmative.candidate, past.candidate));
  assert.equal(knowledgeReading(negative.candidate), knowledgeBottom());
  assert.deepEqual([negative.candidate.for, negative.candidate.against], [[], []]);
});
