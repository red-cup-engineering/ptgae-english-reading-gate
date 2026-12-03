import assert from 'node:assert/strict';
import test from 'node:test';
import { truthTop, knowledgeTop } from '@red-cup-engineering/metrologic/four';
import { rationalOfBigInts } from '@red-cup-engineering/metrologic/number/exact-number';
import { assayPtgaeContextReading } from '@red-cup-engineering/ptgae-english-reading-gate/context-reading';

const englishBundle = {
  package: '@lenticule-science/english-language-algebra',
  version: 'fixture',
  sourceCommit: '0'.repeat(40),
};
const sourceText = 'The teacher graded the exam.';
const spans = [[0, 3], [4, 11], [12, 18], [19, 22], [23, 27]];
const words = ['The', 'teacher', 'graded', 'the', 'exam'];
const tags = ['det', 'noun', 'verb', 'det', 'noun'];

function taggedReading(value = truthTop('knowledge')) {
  return {
    meta: { code: 'en' },
    sentences: [{
      text: sourceText,
      sourceBinding: 'native-exact',
      sourceSpan: [0, sourceText.length],
      wordSourceSpans: spans,
      words: words.map((text, index) => ({ text, tags: [tags[index]] })),
      arcs: [
        ['nsubj', 'graded', 'teacher'],
        ['dobj', 'graded', 'exam'],
        ['det', 'teacher', 'The'],
        ['det', 'exam', 'the'],
      ].map(([rel, head, dependent]) => ({ rel, head, dependent, status: 'decided', value })),
      roles: [{ verb: 'graded', agent: 'teacher', patient: 'exam' }],
    }],
  };
}

const binding = (object, subject = 'person:teacher') => ({
  subject: { span: spans[1], referent: subject },
  predicate: { span: spans[2], referent: 'event:grading' },
  object: { span: spans[4], referent: object },
});
const context = (id, ...alternatives) => ({
  id, sourceText, sourceRevision: 'document@1#' + id, bindingSource: 'annotation@1#' + id, alternatives,
});
const overlap = (from, to) => ({ from, to, sourceRef: 'overlap@1#' + from + '/' + to });
const assay = (contexts, overlaps = [overlap('first', 'second')], tagText = () => taggedReading()) =>
  assayPtgaeContextReading({ contexts, overlaps, englishBundle, tagText });

test('compatible source-bound readings lift through the exact SignGraph extension', () => {
  const local = binding('exam:1');
  const seen = [];
  const result = assay([context('first', local), context('second', local)], undefined, text => {
    seen.push(text);
    return taggedReading();
  });
  assert.deepEqual(seen, [sourceText, sourceText]);
  assert.equal(result.status, 'compatible');
  assert.deepEqual(result.contexts[0].predication.object.sourceSpan, spans[4]);
  assert.match(result.contexts[0].source.sha256, /^[0-9a-f]{64}$/u);
  assert.deepEqual(result.branches[0].assay.exactSection, [rationalOfBigInts(1n, 1n), rationalOfBigInts(1n, 1n)]);
  assert.equal(result.overlaps[0].sourceRef, 'overlap@1#first/second');
  assert.equal(result.truthCharge, null);
  assert.deepEqual(result.signCellsAdmitted, []);
  assert.deepEqual(result.executableEffects, []);
});

test('an incompatibility traces to both source observations and the declared overlap', () => {
  const result = assay([context('first', binding('exam:1')), context('second', binding('exam:2'))]);
  assert.equal(result.status, 'obstructed');
  const failure = result.branches[0].assay;
  assert.equal(failure.status, 'mathematically-obstructed');
  assert.equal(failure.sourceRows[0].edge, result.overlaps[0].id);
  assert.deepEqual(failure.sourceRows.slice(1).map(row => JSON.parse(row.sourceRecord).at(-2)),
    ['annotation@1#first', 'annotation@1#second']);
  assert.ok(failure.obstruction);
  assert.equal(result.truthCharge, null);
});

test('alternative complete tuples survive independently and retain correlated role choices', () => {
  const first = binding('exam:1', 'person:a');
  const second = binding('exam:2', 'person:b');
  const result = assay([context('first', first, second), context('second', first, second)]);
  assert.equal(result.status, 'ambiguous');
  assert.equal(result.branches.length, 4);
  assert.deepEqual(result.branches.filter(branch => branch.assay.status === 'mathematically-liftable')
    .map(branch => branch.selection.map(item => item.alternative)), [[0, 0], [1, 1]]);
  assert.equal(result.truthCharge, null);
  assert.equal(assay([context('first', first, second), context('second', binding('exam:2', 'person:a'))]).status, 'obstructed');
  assert.equal(assay([context('first', first, second), context('second', second)]).status, 'compatible');
});

test('missing bindings make no observations and remain incomplete even if mathematically extendible', () => {
  const result = assay([context('first', binding('exam:1')), context('second')]);
  assert.equal(result.status, 'incomplete');
  assert.deepEqual(result.unresolvedContexts, ['second']);
  assert.deepEqual(result.contexts[1].alternatives, []);
  assert.equal(result.branches[0].assay.observedCoordinateCount, 1);
  const unknown = assay([context('first'), context('second')]);
  assert.equal(unknown.status, 'incomplete');
  assert.equal(unknown.branches[0].assay.observedCoordinateCount, 0);
  assert.equal(unknown.branches[0].assay.freeDimensions, 1);
});

test('context incompatibility can propagate through an unobserved bridge without charging truth', () => {
  const result = assay([context('first', binding('exam:1')), context('second'), context('third', binding('exam:2'))],
    [overlap('first', 'second'), overlap('second', 'third')]);
  assert.equal(result.status, 'obstructed');
  assert.deepEqual(result.unresolvedContexts, ['second']);
  assert.equal(result.branches[0].assay.sourceRows.length, 4);
  assert.equal(result.truthCharge, null);
});

test('conflicting grammatical witnesses are withheld before context mathematics', () => {
  const result = assay([context('first', binding('exam:1')), context('second', binding('exam:1'))],
    undefined, () => taggedReading(knowledgeTop('knowledge')));
  assert.equal(result.status, 'grammar-withheld');
  assert.equal(result.contexts[0].diagnostics[0].code, 'PROFILE_ARCS');
  assert.deepEqual(result.branches, []);
  assert.equal(result.truthCharge, null);
});

test('source overlap coverage, exact role spans and inert records are enforced', () => {
  const local = binding('exam:1');
  assert.throws(() => assay([context('first', local), context('second', local)], []), /explicit overlap/);
  assert.throws(() => assay([context('first', local), context('second', local)],
    [overlap('first', 'second'), overlap('second', 'first')]), /same context pair/);
  const bad = { ...local, subject: { ...local.subject, span: spans[4] } };
  assert.throws(() => assay([context('first', local), context('second', bad)]), /exact admitted source/);
  assert.throws(() => assay([context('first', local, local), context('second', local)]), /repeats a complete/);
  const active = { ...local, get subject() { assert.fail('getter executed'); } };
  assert.throws(() => assay([context('first', local), context('second', active)]), /must be inert own data/);
});

test('alternative-product work bound abstains before building a partial selection', () => {
  const candidates = Array.from({ length: 6 }, (_, index) => binding('exam:' + index));
  const result = assay([context('first', ...candidates), context('second', ...candidates)]);
  assert.equal(result.status, 'not-evaluated');
  assert.deepEqual(result.branches, []);
  assert.equal(result.contexts[0].alternatives.length, 6);
});


test('separate connected components only constrain their declared overlaps', () => {
  const first = binding('exam:1');
  const second = binding('exam:2');
  const result = assay([
    context('first', first), context('second', first),
    context('third', second), context('fourth', second),
  ], [overlap('first', 'second'), overlap('third', 'fourth')]);
  assert.equal(result.status, 'compatible');
  assert.deepEqual(result.branches[0].assay.exactSection, [1n, 1n, 2n, 2n].map(n => rationalOfBigInts(n, 1n)));
});

test('literal source content and binding identities stay separate across sources', () => {
  const local = binding('exam:1');
  const anotherSource = 'The tutor graded the quiz.';
  const otherSpans = [[0, 3], [4, 9], [10, 16], [17, 20], [21, 25]];
  const other = {
    subject: { ...local.subject, span: otherSpans[1] },
    predicate: { ...local.predicate, span: otherSpans[2] },
    object: { ...local.object, span: otherSpans[4] },
  };
  const result = assay([context('first', local), { ...context('second', other), sourceText: anotherSource }],
    undefined, text => {
      const reading = taggedReading();
      if (text === sourceText) return reading;
      const sentence = reading.sentences[0];
      const rename = word => ({ teacher: 'tutor', exam: 'quiz' })[word] ?? word;
      sentence.words = sentence.words.map(word => ({ ...word, text: rename(word.text) }));
      sentence.arcs = sentence.arcs.map(arc => ({ ...arc, head: rename(arc.head), dependent: rename(arc.dependent) }));
      sentence.roles[0] = { verb: 'graded', agent: 'tutor', patient: 'quiz' };
      sentence.text = text;
      sentence.sourceSpan = [0, text.length];
      sentence.wordSourceSpans = otherSpans;
      return reading;
    });
  assert.equal(result.status, 'compatible');
  assert.notEqual(result.contexts[0].source.sha256, result.contexts[1].source.sha256);
  assert.equal(result.contexts[1].predication.subject.text, 'tutor');
  assert.equal(result.contexts[1].predication.object.text, 'quiz');
});
