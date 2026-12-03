import assert from 'node:assert/strict';
import test from 'node:test';
import { knowledgeBottom } from '@red-cup-engineering/metrologic/four';
import { knowledgeReading, sameCell } from '@red-cup-engineering/signcell';
import { projectPtgaeFiniteSignReading, projectPtgaeReportedFiniteSignReading, projectPtgaeReportedCoordinatedFiniteSignReading } from '@red-cup-engineering/ptgae-english-reading-gate/finite-sign-reading';
import manifest from '@lenticule-science/english-language-algebra/package.json' with { type: 'json' };
import { compilePtgaeReportedFiniteSvo, realizePtgaeReportedFiniteSvo, compilePtgaeReportedCoordinatedFiniteSvo, realizePtgaeReportedCoordinatedFiniteSvo } from '@red-cup-engineering/ptgae-english-reading-gate/reported-finite-svo';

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

test('the quote projects an unwitnessed clause with document offsets and no speaker substitution', () => {
  const reading = { sourceText: 'Mary said, “Mary graded the exam.”', sourceRevision: 'fixture:quoted', englishBundle };
  const embedded = compilePtgaeReportedFiniteSvo(reading).sourceBindings.embedded;
  const binding = {
    subject: { span: embedded.subject.sourceSpan, referent: 'person:separately-resolved-mary' },
    predicate: { span: embedded.predicate.sourceSpan, referent: 'action:grade' },
    object: { span: embedded.object.sourceSpan, referent: 'exam:1' },
  };
  const bindingSource = 'fixture:quote-annotation';
  const result = projectPtgaeReportedFiniteSignReading({ reading, binding, bindingSource });
  assert.equal(result.status, 'candidate');
  assert.equal(result.grammar.source.sourceRevision, reading.sourceRevision);
  assert.equal(result.grammar.sourceBindings.speaker.text, 'Mary');
  assert.notDeepEqual(result.grammar.sourceBindings.speaker.sourceSpan, binding.subject.span);
  const { candidate, grammaticalPolarity } = result.quotedProposition;
  assert.equal(result.quotedProposition.bindingSource, bindingSource);
  assert.equal(grammaticalPolarity, 'affirmative');
  assert.equal(knowledgeReading(candidate), knowledgeBottom());
  assert.deepEqual([candidate.for, candidate.against, result.executableEffects], [[], [], []]);

  const quoteStart = result.grammar.embeddedSource.sourceSpan[0];
  const localBinding = Object.fromEntries(Object.entries(binding).map(([role, { span, referent }]) =>
    [role, { span: span.map(position => position - quoteStart), referent }]));
  const standalone = projectPtgaeFiniteSignReading({
    reading: { sourceText: 'Mary graded the exam.', englishBundle }, binding: localBinding, bindingSource,
  });
  assert.ok(sameCell(candidate, standalone.candidate));
  assert.throws(() => projectPtgaeReportedFiniteSignReading({ reading, binding: localBinding, bindingSource }),
    /exact admitted source occurrence/);
  assert.throws(() => projectPtgaeReportedFiniteSignReading({ reading, binding }), /source locator/);
});

test('withheld attribution produces no quoted proposition', () => {
  const result = projectPtgaeReportedFiniteSignReading({
    reading: { sourceText: 'Mary said that Mary graded the exam.', englishBundle },
  });
  assert.equal(result.status, 'grammar-withheld');
  assert.equal(result.quotedProposition, null);
  assert.deepEqual(result.executableEffects, []);
});

test('a future quotation binds the original document tokens and supplies no testimony', () => {
  const reading = { sourceText: 'Mary said, “Mary will not grade the exam.”', englishBundle };
  const result = compilePtgaeReportedFiniteSvo(reading);
  assert.equal(result.status, 'admitted');
  const [ast] = result.readings;
  assert.deepEqual([ast.quote.tense, ast.quote.negated], ['future', true]);
  assert.equal(realizePtgaeReportedFiniteSvo(ast, { englishBundle }), reading.sourceText);
  const { embedded, speaker } = result.sourceBindings;
  assert.deepEqual([embedded.subject.tokenId, embedded.auxiliary.tokenId, embedded.predicate.tokenId], ['0:2', '0:3', '0:5']);
  const binding = Object.fromEntries(['subject', 'predicate', 'object'].map(role =>
    [role, { span: embedded[role].sourceSpan, referent: 'fixture:' + role }]));
  const bindingSource = 'fixture:report-annotation';
  const projected = projectPtgaeReportedFiniteSignReading({ reading, binding, bindingSource });
  assert.equal(projected.quotedProposition.candidate.predicate.tense, 'future');
  assert.equal(knowledgeReading(projected.quotedProposition.candidate), knowledgeBottom());
  assert.throws(() => projectPtgaeReportedFiniteSignReading({
    reading, binding: { ...binding, subject: { ...binding.subject, span: speaker.sourceSpan } }, bindingSource,
  }), /exact admitted source occurrence/);
  for (const quote of ['Mary might grade the exam.', 'Mary will have graded the exam.', 'Mary will grades the exam.']) {
    const refused = compilePtgaeReportedFiniteSvo({ ...reading, sourceText: 'Mary said, “' + quote + '”' });
    assert.notEqual(refused.status, 'admitted');
    assert.deepEqual(refused.readings, []);
  }
});

test('a quotation can retain two original clause occurrences and project their unwitnessed coordinates', () => {
  const sourceText = 'James said, “Mary read the book and the teacher is reading the book.”';
  const reading = { sourceText, sourceRevision: 'quote:coordination', englishBundle };
  const grammar = compilePtgaeReportedCoordinatedFiniteSvo(reading);
  assert.equal(grammar.status, 'admitted');
  assert.equal(grammar.source.sourceRevision, reading.sourceRevision);
  assert.equal(grammar.truthCharge, null);
  assert.equal(realizePtgaeReportedCoordinatedFiniteSvo(grammar.readings[0], { englishBundle }), sourceText);
  const { speaker, embedded: { left, right, conjunction } } = grammar.sourceBindings;
  assert.equal(speaker.text, 'James');
  assert.equal(sourceText.slice(...conjunction.sourceSpan), 'and');
  assert.notEqual(left.object.tokenId, right.object.tokenId);
  for (const token of [...Object.values(left), ...Object.values(right)].filter(Boolean)) {
    assert.equal(sourceText.slice(...token.sourceSpan), token.text);
  }

  const bindings = [left, right].map((clause, index) => ({
    subject: { span: clause.subject.sourceSpan, referent: ['person:mary', 'person:teacher'][index] },
    predicate: { span: clause.predicate.sourceSpan, referent: 'action:read' },
    object: { span: clause.object.sourceSpan, referent: 'book:1' },
  }));
  const project = projectPtgaeReportedCoordinatedFiniteSignReading;
  const bindingSource = 'fixture:quoted-conjuncts';
  const projection = project({ reading, bindings, bindingSource });
  assert.equal(projection.status, 'candidate');
  assert.deepEqual(projection.quotedPropositions.map(item => item.side), ['left', 'right']);
  const [a, b] = projection.quotedPropositions.map(item => item.candidate);
  assert.ok(!sameCell(a, b));
  assert.deepEqual([a.predicate.tense, b.predicate.tense, b.predicate.aspect], ['past', 'present', 'progressive']);
  for (const cell of [a, b]) {
    assert.equal(knowledgeReading(cell), knowledgeBottom());
    assert.deepEqual([cell.for, cell.against], [[], []]);
  }
  assert.throws(() => project({ reading, bindings: bindings.toReversed(), bindingSource }), /exact admitted source occurrence/);
  assert.notEqual(compilePtgaeReportedFiniteSvo(reading).status, 'admitted');

  for (const unsupported of [
    sourceText.replace('and the teacher is reading the book', 'or the teacher is reading the book'),
    sourceText.replace('is reading', 'might read'),
    'James said, “Mary read the book.”',
  ]) {
    const withheld = project({ reading: { ...reading, sourceText: unsupported } });
    assert.equal(withheld.status, 'grammar-withheld');
    assert.deepEqual(withheld.quotedPropositions, []);
  }
});
