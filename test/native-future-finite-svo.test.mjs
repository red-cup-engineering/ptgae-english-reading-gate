import assert from 'node:assert/strict';
import test from 'node:test';
import manifest from '@lenticule-science/english-language-algebra/package.json' with { type: 'json' };
import { knowledgeBottom } from '@red-cup-engineering/metrologic/four';
import { cell, knowledgeReading, sameCell } from '@red-cup-engineering/signcell';
import { compilePtgaeFiniteSvo, compilePtgaeFutureFiniteSvo as compile, realizePtgaeFutureFiniteSvo as realize } from '@red-cup-engineering/ptgae-english-reading-gate/finite-svo';
import { projectPtgaeFiniteSignReading, projectPtgaeFutureFiniteSignReading as project, settlePtgaeFutureFiniteSignReading as settle } from '@red-cup-engineering/ptgae-english-reading-gate/finite-sign-reading';

import { assayPtgaeFutureFiniteContextReading as assay } from '@red-cup-engineering/ptgae-english-reading-gate/finite-context-reading';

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

function annotation(sourceText) {
  const reading = { sourceText, sourceRevision: 'fixture:forecast', englishBundle };
  const { sourceBindings } = compile(reading);
  const binding = Object.fromEntries(['subject', 'predicate', 'object'].map(role =>
    [role, { span: sourceBindings[role].sourceSpan, referent: 'fixture:' + role }]));
  return { reading, binding, bindingSource: 'fixture:annotation' };
}

test('future contexts preserve exact role restrictions and polarity disagreement', () => {
  const chart = (rightText, roles) => {
    const contexts = ['Mary will grade the exam.', rightText].map((text, index) => {
      const { reading, binding, bindingSource } = annotation(text);
      return { ...reading, id: 'voice-' + index, alternatives: [binding], bindingSource };
    });
    const overlaps = [{ from: 'voice-0', to: 'voice-1', sourceRef: 'fixture:overlap', roles }];
    return { contexts, overlaps, englishBundle };
  };
  const compatible = assay(chart('The teacher will grade the test.', ['predicate']));
  assert.equal(compatible.status, 'compatible');
  assert.deepEqual(compatible.coordinateCodes.tense, ['future']);
  assert.equal(assay(chart('Mary will not grade the exam.', ['predicate'])).status, 'obstructed');
  assert.equal(assay(chart('Mary will not grade the exam.', ['subject'])).status, 'compatible');

  const swapped = chart('Mary will not grade the exam.', ['predicate']);
  swapped.contexts[1].alternatives[0].predicate.span = [5, 9];
  assert.throws(() => assay(swapped), /exact admitted source occurrence/);
});

test('future settlement charges only independently authorized matching witnesses', () => {
  const annotated = annotation('Mary will not grade the exam.');
  const { candidate } = project(annotated);
  const evidenceFor = predicate => cell(candidate.subject, predicate, candidate.object, {
    for: [{ source: 'fixture:independent-review' }],
  });
  const evidence = [evidenceFor(candidate.predicate)];
  assert.equal(settle({ ...annotated, evidence }).status, 'authority-withheld');
  const verifyAuthority = input => {
    assert.equal(input.candidate.predicate.tense, 'future');
    assert.equal(input.grammaticalPolarity, 'negative');
    assert.equal(input.source.sourceRevision, 'fixture:forecast');
    assert.equal(input.bindingSource, 'fixture:annotation');
    assert.ok(Object.isFrozen(input.evidence));
    return 'fixture:authorization';
  };
  const result = settle({ ...annotated, evidence, verifyAuthority });
  assert.equal(result.status, 'settled');
  assert.equal(result.observation.value, 'potential');
  assert.equal(result.observation.opposingWitnesses.length, 0);
  assert.deepEqual(result.executableEffects, []);

  const pastEvidence = [evidenceFor({ ...candidate.predicate, tense: 'past' })];
  const mismatch = settle({ ...annotated, evidence: pastEvidence, verifyAuthority });
  assert.equal(mismatch.observation.value, knowledgeBottom());
  assert.equal(settle(annotated).observation.value, knowledgeBottom());
  assert.equal(settle({ reading: { ...annotated.reading, sourceText: 'Mary might grade the exam.' }, verifyAuthority })
    .status, 'grammar-withheld');
});
