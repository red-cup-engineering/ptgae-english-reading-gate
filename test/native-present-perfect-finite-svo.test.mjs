import assert from 'node:assert/strict';
import test from 'node:test';
import { assayPtgaePresentPerfectFiniteContextReading as assay } from "@red-cup-engineering/ptgae-english-reading-gate/finite-context-reading";
import manifest from '@lenticule-science/english-language-algebra/package.json' with { type: 'json' };
import { knowledgeBottom } from '@red-cup-engineering/metrologic/four';
import { cell, knowledgeReading, sameCell } from '@red-cup-engineering/signcell';
import {
  compilePtgaeFiniteSvo, compilePtgaePresentPerfectFiniteSvo as compile, realizePtgaePresentPerfectFiniteSvo as realize,
  compilePtgaePastPerfectFiniteSvo as compilePast, realizePtgaePastPerfectFiniteSvo as realizePast,
} from '@red-cup-engineering/ptgae-english-reading-gate/finite-svo';
import {
  projectPtgaeFiniteSignReading, projectPtgaePresentPerfectFiniteSignReading as project, settlePtgaePresentPerfectFiniteSignReading as settle,
  projectPtgaePastPerfectFiniteSignReading as projectPast, settlePtgaePastPerfectFiniteSignReading as settlePast,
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
  const reading = { sourceText, sourceRevision: 'fixture:perfect', englishBundle };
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

test('perfect context retains aspect and respects selected overlap roles', () => {
  const contexts = ['Mary has written the record.', 'Mary has not written the record.'].map((text, index) => {
    const { reading, binding, bindingSource } = occurrence(text, compile);
    return { ...reading, id: 'voice-' + index, alternatives: [binding], bindingSource };
  });
  const chart = roles => assay({
    contexts, englishBundle, overlaps: [{ from: 'voice-0', to: 'voice-1', sourceRef: 'fixture:overlap', roles }],
  });
  const result = chart(['predicate']);
  assert.equal(result.status, 'obstructed');
  assert.deepEqual(result.coordinateCodes.aspect, ['perfect']);
  assert.equal(chart(['subject']).status, 'compatible');
});

test('perfect settlement requires independent evidence on the aspectual coordinate', () => {
  const source = occurrence('Mary has not written the record.', compile);
  const { candidate } = project(source);
  const witness = predicate => cell(candidate.subject, predicate, candidate.object, {
    for: [{ source: 'fixture:independent-review' }],
  });
  const evidence = [witness(candidate.predicate)];
  assert.equal(settle({ ...source, evidence }).status, 'authority-withheld');
  const verifyAuthority = ({ candidate, grammaticalPolarity }) => {
    assert.equal(candidate.predicate.aspect, 'perfect');
    assert.equal(grammaticalPolarity, 'negative');
    return 'fixture:authorization';
  };
  assert.equal(settle({ ...source, evidence, verifyAuthority }).observation.value, 'potential');
  const simple = projectPtgaeFiniteSignReading(occurrence('Mary writes the record.', compilePtgaeFiniteSvo));
  assert.equal(settle({ ...source, evidence: [witness(simple.candidate.predicate)], verifyAuthority }).observation.value,
    knowledgeBottom());
  assert.equal(settle(source).observation.value, knowledgeBottom());
});

test('past perfect round-trips independently from present perfect and simple past', () => {
  for (const [verb, form] of [['build', 'built'], ['grade', 'graded'], ['read', 'read'], ['see', 'seen'], ['write', 'written']]) {
    for (const prefix of ['had', 'had not']) {
      const sourceText = 'Mary ' + prefix + ' ' + form + ' the record.';
      const result = compilePast({ sourceText, englishBundle });
      assert.equal(result.status, 'admitted', sourceText);
      const [ast] = result.readings;
      assert.deepEqual([ast.verb, ast.tense, ast.aspect], [verb, 'past', 'perfect']);
      assert.equal(realizePast(ast, { englishBundle }), sourceText);
      for (const binding of Object.values(result.sourceBindings).filter(Boolean)) {
        assert.equal(sourceText.slice(...binding.sourceSpan), binding.text);
      }
    }
  }
  for (const sourceText of ['Mary has written the record.', 'Mary had wrote the record.', 'Mary had been writing the record.',
    'Mary had, written the record.', 'Mary wrote the record.']) {
    assert.notEqual(compilePast({ sourceText, englishBundle }).status, 'admitted', sourceText);
  }

  const annotation = occurrence('Mary had not read the record.', compilePast);
  const past = projectPast(annotation);
  const present = project(occurrence('Mary has read the record.', compile));
  const simple = projectPtgaeFiniteSignReading(occurrence('Mary read the record.', compilePtgaeFiniteSvo));
  assert.ok(!sameCell(past.candidate, present.candidate));
  assert.ok(!sameCell(past.candidate, simple.candidate));

  const { subject, object } = past.candidate;
  const witness = { against: [{ source: 'fixture:independent-review' }] };
  const verifyAuthority = () => 'fixture:authorization';
  assert.equal(settlePast({ ...annotation, evidence: [cell(subject, present.candidate.predicate, object, witness)],
    verifyAuthority }).observation.value, knowledgeBottom());
  assert.equal(settlePast({ ...annotation, evidence: [cell(subject, past.candidate.predicate, object, witness)],
    verifyAuthority }).observation.opposingWitnesses.length, 1);
});
