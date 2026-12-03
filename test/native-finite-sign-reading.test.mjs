import assert from 'node:assert/strict';
import test from 'node:test';
import manifest from '@lenticule-science/english-language-algebra/package.json' with { type: 'json' };
import { knowledgeBottom, knowledgeTop } from '@red-cup-engineering/metrologic/four';
import { address, cell, knowledgeReading, sameCell } from '@red-cup-engineering/signcell';
import { always, rule } from '@red-cup-engineering/signchain/rules';
import { settlementAdmits } from '@red-cup-engineering/signcraft/settle';
import { projectPtgaeFiniteSignReading, settlePtgaeFiniteSignReading } from '@red-cup-engineering/ptgae-english-reading-gate/finite-sign-reading';

const englishBundle = {
  package: manifest.name, version: manifest.version, sourceCommit: process.env.PTGAE_ENGLISH_SOURCE_COMMIT,
};
assert.match(englishBundle.sourceCommit ?? '', /^[0-9a-f]{40}$/u, 'Set PTGAE_ENGLISH_SOURCE_COMMIT to the received source revision');

const source = {
  reading: { sourceText: 'Mary graded the exam.', sourceRevision: 'native-fixture#positive', englishBundle },
  binding: {
    subject: { span: [0, 4], referent: 'person:mary' },
    predicate: { span: [5, 11], referent: 'action:grade' },
    object: { span: [16, 20], referent: 'exam:1' },
  },
  bindingSource: 'native-fixture#role-annotation',
};
const negativeSource = {
  ...source, reading: { ...source.reading, sourceText: 'Mary did not grade the exam.', sourceRevision: 'native-fixture#negative' },
  binding: {
    ...source.binding,
    predicate: { ...source.binding.predicate, span: [13, 18] },
    object: { ...source.binding.object, span: [23, 27] },
  },
};
const { candidate } = projectPtgaeFiniteSignReading(source);
const support = cell(candidate.subject, candidate.predicate, candidate.object, { for: [{ source: 'fixture:prepared-grade-record' }] });
const opposition = cell(candidate.subject, candidate.predicate, candidate.object, { against: [{ source: 'fixture:prepared-correction' }] });

test('opposite grammatical polarity identifies one native unwitnessed coordinate', () => {
  const negative = projectPtgaeFiniteSignReading(negativeSource);
  assert.equal(negative.grammaticalPolarity, 'negative');
  assert.equal(knowledgeReading(negative.candidate), knowledgeBottom());
  assert.ok(sameCell(candidate, negative.candidate));
  const result = settlePtgaeFiniteSignReading(negativeSource);
  assert.equal(result.status, 'settled');
  assert.deepEqual(result.observation, { value: knowledgeBottom(), supportingWitnesses: [], opposingWitnesses: [] });
  assert.equal(result.authorizationRef, null);
  assert.equal(result.grammar.truthCharge, null);
  assert.deepEqual(result.executableEffects, []);
});

test('independent corroboration and opposition make the native contradiction', () => {
  const result = settlePtgaeFiniteSignReading({
    ...negativeSource, evidence: [support, opposition],
    verifyAuthority(input) {
      assert.ok(Object.isFrozen(input));
      assert.ok(Object.isFrozen(input.evidence));
      assert.equal(input.source.sourceRevision, 'native-fixture#negative');
      assert.equal(input.bindingSource, source.bindingSource);
      assert.ok(sameCell(input.candidate, candidate));
      assert.equal(input.grammaticalPolarity, 'negative');
      assert.deepEqual(input.evidence.flatMap(at => [...at.for, ...at.against]).map(value => value.source),
        ['fixture:prepared-grade-record', 'fixture:prepared-correction']);
      return 'fixture:authorization-of-two-independent-witnesses';
    },
  });
  assert.equal(result.status, 'settled');
  assert.equal(result.observation.value, knowledgeTop());
  assert.equal(result.observation.supportingWitnesses.length, 1);
  assert.equal(result.observation.opposingWitnesses.length, 1);
  assert.equal(result.authorizationRef, 'fixture:authorization-of-two-independent-witnesses');
  assert.ok(settlementAdmits(structuredClone(result.settlement)).admitted);
});

test('native conditional SignChain rule and SignCraft pass retain proof or absence', () => {
  const record = cell('registry', 'contains-reviewed-grade', 'exam:1', { for: [{ source: 'fixture:registry-record-1' }] });
  const reviewedRecord = rule('independently-reviewed-grade-record', [{ cell: record, atLeast: 'potential' }],
    { cell: candidate, reading: 'potential' });
  const verifyAuthority = input => input.rules[0].name === reviewedRecord.name ? 'fixture:authority-for-review-rule' : null;
  const missing = settlePtgaeFiniteSignReading({ ...source, rules: [reviewedRecord], verifyAuthority });
  assert.equal(missing.observation.value, knowledgeBottom());
  const result = settlePtgaeFiniteSignReading({ ...source, evidence: [record], rules: [reviewedRecord], verifyAuthority });
  assert.equal(result.observation.value, 'potential');
  assert.equal(result.settlement.settledAt, 1);
  assert.deepEqual(result.observation.supportingWitnesses[0].from, [address(record)]);
  assert.match(result.observation.supportingWitnesses[0].ruleId, /^ni:/u);
  assert.ok(settlementAdmits(structuredClone(result.settlement)).admitted);

  // Tense belongs to the coordinate. An independent present-tense record
  // cannot charge the past-tense proposition even when all referents match.
  const present = cell(candidate.subject, { ...candidate.predicate, tense: 'present' }, candidate.object, {
    for: [{ source: 'fixture:present-record' }],
  });
  const wrongCoordinate = settlePtgaeFiniteSignReading({ ...source, evidence: [present], verifyAuthority: () => 'fixture:present-record-authority' });
  assert.equal(wrongCoordinate.observation.value, knowledgeBottom());
});

test('absence of authority and witnessless claims cannot become evidence', () => {
  const noAuthority = settlePtgaeFiniteSignReading({ ...source, evidence: [support] });
  assert.equal(noAuthority.status, 'authority-withheld');
  assert.equal(noAuthority.settlement, null);
  assert.equal(settlePtgaeFiniteSignReading({ ...source, evidence: [support], verifyAuthority: () => null })
    .status, 'authority-withheld');
  const falseWitness = cell(candidate.subject, candidate.predicate, candidate.object, { value: 'potential' });
  assert.throws(() => settlePtgaeFiniteSignReading({ ...source, evidence: [falseWitness] }), /native witnesses matching/);
  assert.throws(() => settlePtgaeFiniteSignReading({ ...source, rules: [always(candidate, 'potential')] }), /independently witnessed premises/);
  const sourceWithoutClause = { ...source, reading: { ...source.reading, sourceText: 'Mary must grade the exam.' } };
  assert.equal(settlePtgaeFiniteSignReading(sourceWithoutClause).status, 'grammar-withheld');
});
