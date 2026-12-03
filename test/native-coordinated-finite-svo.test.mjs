import assert from 'node:assert/strict';
import test from 'node:test';
import manifest from '@lenticule-science/english-language-algebra/package.json' with { type: 'json' };
import { knowledgeBottom, knowledgeTop } from '@red-cup-engineering/metrologic/four';
import { address, cell, knowledgeReading, sameCell } from '@red-cup-engineering/signcell';
import { compilePtgaeCoordinatedFiniteSvo as compile, realizePtgaeCoordinatedFiniteSvo as realize,
  compilePtgaeDisjunctiveFiniteSvo as compileDisjunction, realizePtgaeDisjunctiveFiniteSvo as realizeDisjunction } from '@red-cup-engineering/ptgae-english-reading-gate/coordinated-finite-svo';
import { rule } from '@red-cup-engineering/signchain/rules';
import { settlementAdmits } from '@red-cup-engineering/signcraft/settle';
import { projectPtgaeCoordinatedFiniteSignReading as project, settlePtgaeCoordinatedFiniteSignReading as settle,
  projectPtgaeDisjunctiveFiniteSignReading as projectDisjunction } from '@red-cup-engineering/ptgae-english-reading-gate/finite-sign-reading';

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
  for (const second of ['Mary will reads the book.', 'Mary might read the book.', 'Mary will have reads the book.']) {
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

function settlementSource(sourceText) {
  const reading = { sourceText, sourceRevision: 'fixture:settlement', englishBundle };
  const { left, right } = compile(reading).sourceBindings;
  const bindings = [left, right].map(clause => Object.fromEntries(['subject', 'predicate', 'object']
    .map(role => [role, { span: clause[role].sourceSpan, referent: 'fixture:' + role }])));
  return { reading, bindings, bindingSource: 'fixture:annotated-coordination' };
}

test('settles a repeated coordinate once while preserving both original occurrences', () => {
  const source = settlementSource('Mary read the book and Mary did not read the book.');
  const { candidates: [{ candidate }] } = project(source);
  const evidence = [cell(candidate.subject, candidate.predicate, candidate.object, {
    for: [{ source: 'fixture:reading-record' }],
    against: [{ source: 'fixture:correction' }],
  })];
  const bottom = settle(source);
  assert.equal(bottom.authorizationRef, null);
  assert.deepEqual(bottom.observations.map(({ value }) => value), [knowledgeBottom(), knowledgeBottom()]);
  assert.equal(bottom.settlement.settled.length, 1);
  assert.ok(settlementAdmits(structuredClone(bottom.settlement)).admitted);

  const withheld = settle({ ...source, evidence });
  assert.deepEqual([withheld.status, withheld.settlement, withheld.observations], ['authority-withheld', null, []]);
  let authorizations = 0;
  const result = settle({ ...source, evidence, verifyAuthority(input) {
    authorizations += 1;
    assert.ok(Object.isFrozen(input.sourceBindings.right.predicate.sourceSpan));
    assert.deepEqual(input.sourceBindings.right.predicate.sourceSpan, source.bindings[1].predicate.span);
    assert.notDeepEqual(input.sourceBindings.left.predicate.sourceSpan, input.sourceBindings.right.predicate.sourceSpan);
    assert.deepEqual(input.occurrences.map(({ grammaticalPolarity }) => grammaticalPolarity), ['affirmative', 'negative']);
    assert.equal(input.occurrences.every(({ candidate }) => knowledgeReading(candidate) === knowledgeBottom()), true);
    assert.equal(input.source.sourceRevision, 'fixture:settlement');
    assert.equal(input.evidence[0].against[0].source, 'fixture:correction');
    return 'fixture:approved-testimony';
  } });
  assert.equal(authorizations, 1);
  assert.equal(result.status, 'settled');
  assert.equal(result.authorizationRef, 'fixture:approved-testimony');
  assert.equal(result.settlement.settled.length, 1);
  assert.deepEqual(result.observations.map(({ side, value, supportingWitnesses, opposingWitnesses }) =>
    [side, value, supportingWitnesses[0].source, opposingWitnesses[0].source]), [
    ['left', knowledgeTop(), 'fixture:reading-record', 'fixture:correction'],
    ['right', knowledgeTop(), 'fixture:reading-record', 'fixture:correction'],
  ]);
  assert.ok(settlementAdmits(structuredClone(result.settlement)).admitted);
  assert.deepEqual(result.executableEffects, []);
});

test('a native rule can connect distinct conjunct coordinates only with an independent premise', () => {
  const source = settlementSource('Mary read the book and Mary will not read the book.');
  const [past, future] = project(source).candidates.map(({ candidate }) => candidate);
  const bridge = rule('independent-schedule-policy', [{ cell: past, atLeast: 'potential' }], {
    cell: future, reading: 'potential',
  });
  const reviewedPast = cell(past.subject, past.predicate, past.object, { for: [{ source: 'fixture:review' }] });
  const verifyAuthority = () => 'fixture:rule-review';
  const noProof = settle({ ...source, rules: [bridge], verifyAuthority });
  assert.deepEqual(noProof.observations.map(({ value }) => value), [knowledgeBottom(), knowledgeBottom()]);
  const onlyPast = settle({ ...source, evidence: [reviewedPast], verifyAuthority });
  assert.deepEqual(onlyPast.observations.map(({ value }) => value), ['potential', knowledgeBottom()]);
  const result = settle({ ...source, evidence: [reviewedPast], rules: [bridge], verifyAuthority });
  assert.deepEqual(result.observations.map(({ value }) => value), ['potential', 'potential']);
  assert.deepEqual(result.observations[1].supportingWitnesses[0].from, [address(past)]);
  assert.match(result.observations[1].supportingWitnesses[0].ruleId, /^ni:/u);
  assert.deepEqual(result.observations[1].opposingWitnesses, []);
  assert.ok(settlementAdmits(structuredClone(result.settlement)).admitted);

  const wrongSource = { ...source.reading, expectedSourceSha256: '0'.repeat(64) };
  const invalid = settle({ ...source, reading: wrongSource, rules: [bridge], verifyAuthority: assert.fail });
  assert.deepEqual([invalid.status, invalid.observations, invalid.settlement], ['grammar-withheld', [], null]);
});


test('disjunctive finite clauses round-trip through a distinct operator and AST', () => {
  const reading = {
    sourceText: 'Mary was not writing the record or the teacher has written the record.',
    sourceRevision: 'fixture:disjunctive-source',
    englishBundle,
  };
  const result = compileDisjunction(reading);
  assert.equal(result.status, 'admitted');
  assert.equal(result.source.sourceRevision, reading.sourceRevision);
  assert.equal(result.profile, 'ptgae.disjunctive-finite-svo.v1');
  const [ast] = result.readings;
  assert.deepEqual([ast.left.aspect, ast.left.tense, ast.left.negated, ast.right.aspect, ast.right.tense, ast.rightArticle],
    ['progressive', 'past', true, 'perfect', 'present', 'the']);
  assert.equal(realizeDisjunction(ast, { englishBundle }), reading.sourceText);
  assert.throws(() => realize(ast, { englishBundle }), TypeError);
  assert.equal(compile(reading).status, 'unsupported');
  const { left, right, disjunction } = result.sourceBindings;
  assert.equal(disjunction.text, 'or');
  assert.equal(reading.sourceText.slice(...disjunction.sourceSpan), 'or');
  assert.equal(left.negator.text, 'not');
  assert.equal(right.subjectDeterminer.text, 'the');
  assert.notEqual(left.object.tokenId, right.object.tokenId);
  for (const node of [...Object.values(left), ...Object.values(right)].filter(Boolean)) {
    assert.equal(reading.sourceText.slice(...node.sourceSpan), node.text);
  }
  assert.deepEqual([result.truthCharge, result.signCellsAdmitted, result.executableEffects], [null, [], []]);
});

test('disjunction does not select either grammatical alternative or charge a SignCell', () => {
  const reading = { sourceText: 'Mary read the book or Mary did not read the book.', englishBundle };
  const { left, right } = compileDisjunction(reading).sourceBindings;
  const bindings = [left, right].map(clause => Object.fromEntries(['subject', 'predicate', 'object']
    .map(role => [role, { span: clause[role].sourceSpan, referent: 'fixture:' + role }])));
  const bindingSource = 'fixture:disjunction-role-annotations';
  const result = projectDisjunction({ reading, bindings, bindingSource });
  assert.equal(result.status, 'candidate');
  assert.deepEqual(result.candidates.map(item => [item.side, item.grammaticalPolarity]),
    [['left', 'affirmative'], ['right', 'negative']]);
  const [first, second] = result.candidates.map(({ candidate }) => candidate);
  assert.ok(sameCell(first, second));
  assert.ok([first, second].every(candidate => knowledgeReading(candidate) === knowledgeBottom()));
  assert.deepEqual(result.executableEffects, []);
  assert.throws(() => projectDisjunction({ reading, bindings: bindings.toReversed(), bindingSource }), /exact admitted source occurrence/);
});

test('a disjunctive finite reading requires exactly two native complete clauses and one literal or', () => {
  for (const sourceText of [
    'Either Mary read the book or Mary wrote the book.',
    'Mary read or wrote the book.',
    'Mary read the book, or Mary wrote the book.',
    'Mary read the book or Mary wrote the book or Mary will read the book.',
    'Mary read the book or Mary must write the book.',
    'Mary read the book and Mary wrote the book.',
  ]) {
    const reading = { sourceText, englishBundle };
    const result = compileDisjunction(reading);
    assert.notEqual(result.status, 'admitted', sourceText);
    assert.deepEqual([result.readings, result.sourceBindings, result.signCellsAdmitted, result.executableEffects],
      [[], null, [], []]);
    assert.deepEqual(projectDisjunction({ reading }).candidates, []);
  }
  const conjunction = compile({ sourceText: 'Mary read the book and Mary wrote the book.', englishBundle }).readings[0];
  assert.throws(() => realizeDisjunction(conjunction, { englishBundle }), TypeError);
  const withheld = compileDisjunction({ sourceText: 'Mary read the book or Mary must write the book.', englishBundle });
  assert.equal(withheld.diagnostics[0].disjunct, 1);
});
