import assert from 'node:assert/strict';
import test from 'node:test';
import manifest from '@lenticule-science/english-language-algebra/package.json' with { type: 'json' };
import { assayPtgaeFiniteContextReading } from '@red-cup-engineering/ptgae-english-reading-gate/finite-context-reading';
import { compilePtgaeFiniteSvo } from '@red-cup-engineering/ptgae-english-reading-gate/finite-svo';

const englishBundle = {
  package: manifest.name, version: manifest.version, sourceCommit: process.env.PTGAE_ENGLISH_SOURCE_COMMIT,
};
assert.match(englishBundle.sourceCommit ?? '', /^[0-9a-f]{40}$/u, 'Set PTGAE_ENGLISH_SOURCE_COMMIT to the received source revision');

function context(id, sourceText, objects) {
  const sourceRevision = 'native-context#' + id;
  const bindingSource = 'annotation#' + id;
  const { sourceBindings } = compilePtgaeFiniteSvo({ sourceText, englishBundle });
  return {
    id, sourceText, sourceRevision, bindingSource,
    alternatives: objects.map(object => Object.fromEntries(
      Object.entries({ subject: 'person:mary', predicate: 'action:review', object })
        .map(([role, referent]) => [role, { span: sourceBindings[role].sourceSpan, referent }]),
    )),
  };
}

const run = (left, right) => assayPtgaeFiniteContextReading({
  englishBundle, contexts: [left, right],
  overlaps: [{ from: left.id, to: right.id, sourceRef: 'native-context#agreement' }],
});

test('different source descriptions can agree on an exact typed context', () => {
  const result = run(context('a', 'Mary graded the test.', ['exam:1']),
    context('b', 'The teacher graded the exam.', ['exam:1']));
  assert.equal(result.status, 'compatible');
  assert.deepEqual(result.tuples, [['person:mary', 'action:review', 'exam:1', 'grade', 'past', false]]);
  assert.deepEqual(result.contexts[1].predication.object.sourceSpan, [23, 27]);
  assert.equal(result.branches[0].assay.status, 'mathematically-liftable');
});

for (const sourceText of ['Mary grades the test.', 'Mary did not grade the test.', 'Mary wrote the test.']) {
  test('lemma, tense or polarity obstruct identification for ' + sourceText, () => {
    const result = run(context('a', 'Mary graded the test.', ['exam:1']), context('b', sourceText, ['exam:1']));
    assert.equal(result.status, 'obstructed');
    assert.ok(result.branches[0].assay.obstruction);
    assert.deepEqual([result.truthCharge, result.signCellsAdmitted, result.executableEffects], [null, [], []]);
  });
}

test('alternative bindings and missing observations keep their respective statuses', () => {
  const sourceText = 'Mary did not grade the exam.';
  const result = run(context('a', sourceText, ['exam:1', 'exam:2']), context('b', sourceText, ['exam:1', 'exam:2']));
  assert.equal(result.status, 'ambiguous');
  assert.equal(result.branches.filter(branch => branch.assay.status === 'mathematically-liftable').length, 2);
  assert.equal(run(context('a', sourceText, ['exam:1']), context('b', sourceText, [])).status, 'incomplete');
});

test('negated reading binds its lexical predicate and resists auxiliary span substitution', () => {
  const sourceText = 'Mary did not grade the exam.';
  const first = context('a', sourceText, ['exam:1']);
  const second = context('b', sourceText, ['exam:1']);
  second.alternatives[0].predicate.span = [5, 8]; // "did", not "grade"
  assert.throws(() => run(first, second), /predicate binding must identify its exact admitted source occurrence/);
});

test('an overlap can select only one role without collapsing the other coordinates', () => {
  const left = context('a', 'Mary graded the exam.', ['exam:1']);
  const right = context('b', 'The teacher did not write the book.', ['book:1']);
  const overlap = roles => ({
    englishBundle, contexts: [left, right],
    overlaps: [{ from: left.id, to: right.id, sourceRef: 'native-context#projected', roles }],
  });
  const sameSubject = assayPtgaeFiniteContextReading(overlap(['subject']));
  assert.equal(sameSubject.status, 'compatible');
  assert.deepEqual(sameSubject.overlaps[0].coordinates, ['subject']);
  assert.deepEqual(sameSubject.coordinateCodes.object, ['book:1', 'exam:1']);
  assert.equal(sameSubject.tuples.length, 2);
  assert.equal(sameSubject.branches[0].assay.observedCoordinateCount, 12);

  const incompatiblePredicate = assayPtgaeFiniteContextReading(overlap(['predicate']));
  assert.equal(incompatiblePredicate.status, 'obstructed');
  assert.deepEqual(incompatiblePredicate.overlaps[0].coordinates, ['predicate', 'verb', 'tense', 'negated']);
  assert.ok(incompatiblePredicate.branches[0].assay.sourceRows.some(row =>
    row.origin === 'source-observation' && JSON.parse(row.sourceRecord).at(-1) === 'verb'));
  assert.equal(assayPtgaeFiniteContextReading(overlap(['object'])).status, 'obstructed');
  assert.throws(() => assayPtgaeFiniteContextReading(overlap(['predicate', 'predicate'])), /known and unique/);
  assert.throws(() => assayPtgaeFiniteContextReading(overlap(['negation'])), /known and unique/);
  assert.throws(() => assayPtgaeFiniteContextReading(overlap([])), /one or more/);
});

test('partial overlaps preserve correlated referent alternatives at the bridge', () => {
  const first = context('a', 'Mary graded the exam.', ['exam:1']);
  const bridge = context('b', 'The teacher graded the test.', ['exam:1', 'exam:2']);
  const last = context('c', 'Mary wrote the book.', ['exam:2']);
  const overlaps = [
    { from: 'a', to: 'b', roles: ['predicate', 'subject'], sourceRef: 'native-context#first-edge' },
    { from: 'b', to: 'c', roles: ['object'], sourceRef: 'native-context#second-edge' },
  ];
  const output = assayPtgaeFiniteContextReading({ contexts: [first, bridge, last], englishBundle, overlaps });
  assert.equal(output.status, 'compatible');
  assert.deepEqual(output.overlaps[0].roles, ['subject', 'predicate']);
  const selected = output.branches.find(branch => branch.assay.status === 'mathematically-liftable');
  assert.equal(selected.selection.find(value => value.context === 'b').alternative, 1);
  const withheld = assayPtgaeFiniteContextReading({
    contexts: [first, { ...bridge, alternatives: [] }, last], englishBundle, overlaps,
  });
  assert.equal(withheld.status, 'incomplete');
  assert.equal(withheld.branches[0].assay.observedCoordinateCount, 12);
  assert.deepEqual(withheld.unresolvedContexts, ['b']);
});
