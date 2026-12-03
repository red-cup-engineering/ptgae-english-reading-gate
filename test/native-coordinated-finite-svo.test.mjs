import assert from 'node:assert/strict';
import test from 'node:test';
import manifest from '@lenticule-science/english-language-algebra/package.json' with { type: 'json' };
import { knowledgeBottom } from '@red-cup-engineering/metrologic/four';
import { knowledgeReading, sameCell } from '@red-cup-engineering/signcell';
import { compilePtgaeCoordinatedFiniteSvo as compile, realizePtgaeCoordinatedFiniteSvo as realize } from '@red-cup-engineering/ptgae-english-reading-gate/coordinated-finite-svo';
import { projectPtgaeCoordinatedFiniteSignReading as project } from '@red-cup-engineering/ptgae-english-reading-gate/finite-sign-reading';

const englishBundle = {
  package: manifest.name, version: manifest.version, sourceCommit: process.env.PTGAE_ENGLISH_SOURCE_COMMIT,
};
assert.match(englishBundle.sourceCommit ?? '', /^[0-9a-f]{40}$/u, 'Set PTGAE_ENGLISH_SOURCE_COMMIT to the received source revision');

test('coordinates complete finite clauses and retains unique native document occurrences', () => {
  const sourceText = 'The café graded the exam and Mary did not grade the exam.';
  const sourceRevision = 'fixture:coordinate';
  const result = compile({ sourceText, sourceRevision, englishBundle });
  assert.equal(result.status, 'admitted');
  assert.equal(result.source.sourceRevision, sourceRevision);
  const [ast] = result.readings;
  assert.equal(ast.left.subject, 'café');
  assert.equal(ast.right.negated, true);
  assert.equal(realize(ast, { englishBundle }), sourceText);
  const { conjunction, left, right } = result.sourceBindings;
  const tokens = [conjunction, ...Object.values(left), ...Object.values(right)].filter(token => token !== null);
  assert.equal(new Set(tokens.map(token => token.tokenId)).size, tokens.length);
  for (const token of tokens) assert.equal(sourceText.slice(...token.sourceSpan), token.text);
  assert.notEqual(left.object.tokenId, right.object.tokenId);
  assert.equal(compile({ sourceText, englishBundle, expectedSourceSha256: '0'.repeat(64) }).diagnostics[0].code, 'PROFILE_SOURCE_DIGEST');
  assert.throws(() => realize({ ...ast, left: { ...ast.left, verb: 'sing' } }, { englishBundle }), TypeError);
});

test('requires two complete clauses and withholds the whole reading when either fails', () => {
  for (const sourceText of [
    'Mary reads and writes the book.',
    'Mary reads the book or Mary writes the book.',
    'Mary reads the book, and Mary writes the book.',
    'Mary reads the book. and Mary writes the book.',
    'Mary reads the book and Mary writes the book and Mary grades the exam.',
    'Mary reads the book and Mary must write the book.',
  ]) {
    const result = compile({ sourceText, englishBundle });
    assert.notEqual(result.status, 'admitted', sourceText);
    assert.deepEqual([result.readings, result.sourceBindings, result.signCellsAdmitted, result.executableEffects], [[], null, [], []]);
  }
  assert.deepEqual(project({
    reading: { sourceText: 'Mary reads and writes the book.', englishBundle },
  }).candidates, []);
});

test('opposite conjuncts retain original occurrences and produce only unwitnessed coordinates', () => {
  const reading = { sourceText: 'Mary read the book and Mary did not read the book.', englishBundle };
  const { left, right } = compile(reading).sourceBindings;
  const bindings = [left, right].map(clause => ({
    subject: { span: clause.subject.sourceSpan, referent: 'person:mary' },
    predicate: { span: clause.predicate.sourceSpan, referent: 'action:read' },
    object: { span: clause.object.sourceSpan, referent: 'book:1' },
  }));
  const bindingSource = 'fixture:role-annotations';
  const result = project({ reading, bindings, bindingSource });
  assert.equal(result.status, 'candidate');
  assert.deepEqual(result.candidates.map(item => [item.side, item.grammaticalPolarity, item.bindingSource]),
    [['left', 'affirmative', bindingSource], ['right', 'negative', bindingSource]]);
  const [a, b] = result.candidates.map(item => item.candidate);
  assert.ok(sameCell(a, b));
  for (const candidate of [a, b]) {
    assert.equal(knowledgeReading(candidate), knowledgeBottom());
    assert.deepEqual([candidate.for, candidate.against], [[], []]);
  }
  assert.deepEqual(result.executableEffects, []);
  assert.throws(() => project({ reading, bindings: bindings.toReversed(), bindingSource }), /exact admitted source occurrence/);
});

test('mixed-tense coordination retains separate occurrences and SignCell coordinates', () => {
  const sourceText = 'Mary read the book and Mary will not read the book.';
  const reading = { sourceText, englishBundle };
  const result = compile(reading);
  assert.equal(result.status, 'admitted');
  const [ast] = result.readings;
  assert.deepEqual([ast.left.tense, ast.right.tense, ast.right.negated], ['past', 'future', true]);
  assert.equal(realize(ast, { englishBundle }), sourceText);
  const { left, right } = result.sourceBindings;
  assert.equal(left.auxiliary, null);
  assert.equal(right.auxiliary.text, 'will');
  assert.notEqual(left.predicate.tokenId, right.predicate.tokenId);
  const bindings = [left, right].map(clause => Object.fromEntries(['subject', 'predicate', 'object']
    .map(role => [role, { span: clause[role].sourceSpan, referent: 'fixture:' + role }])));
  const projected = project({ reading, bindings, bindingSource: 'fixture:mixed-annotation' });
  assert.deepEqual(projected.candidates.map(({ candidate }) => candidate.predicate.tense), ['past', 'future']);
  assert.ok(!sameCell(projected.candidates[0].candidate, projected.candidates[1].candidate));
  assert.ok(projected.candidates.every(({ candidate }) => knowledgeReading(candidate) === knowledgeBottom()));
  for (const second of ['Mary will reads the book.', 'Mary might read the book.', 'Mary will have read the book.']) {
    const refused = compile({ ...reading, sourceText: 'Mary read the book and ' + second });
    assert.notEqual(refused.status, 'admitted');
    assert.deepEqual(refused.readings, []);
  }
});

test('binds a lowercase definite subject article to the right conjunct as written', () => {
  const reading = { sourceText: 'Mary will grade the exam and the teacher has read the book.', englishBundle };
  const result = compile(reading);
  assert.equal(result.status, 'admitted');
  const [ast] = result.readings;
  assert.equal(realize(ast, { englishBundle }), reading.sourceText);
  const { left, right } = result.sourceBindings;
  assert.equal(right.subjectDeterminer.text, 'the');
  assert.equal(reading.sourceText.slice(...right.subjectDeterminer.sourceSpan), 'the');
  assert.equal(right.auxiliary.text, 'has');
  const bindings = [left, right].map(clause => Object.fromEntries(['subject', 'predicate', 'object']
    .map(role => [role, { span: clause[role].sourceSpan, referent: 'fixture:' + role }])));
  const resultSigns = project({ reading, bindings, bindingSource: 'fixture:right-definite' });
  assert.equal(resultSigns.status, 'candidate');
  assert.equal(resultSigns.candidates[1].candidate.predicate.aspect, 'perfect');
  assert.ok(resultSigns.candidates.every(({ candidate }) => knowledgeReading(candidate) === knowledgeBottom()));

  const legacy = { ...reading, sourceText: reading.sourceText.replace('and the ', 'and The ') };
  assert.equal(realize(compile(legacy).readings[0], { englishBundle }), legacy.sourceText);
  for (const sourceText of [
    reading.sourceText.replace('Mary will grade', 'mary will grade'),
    reading.sourceText.replace('the teacher has', 'the teacher have'),
    reading.sourceText.replace('and the teacher', 'and a teacher'),
  ]) assert.notEqual(compile({ ...reading, sourceText }).status, 'admitted', sourceText);
});
