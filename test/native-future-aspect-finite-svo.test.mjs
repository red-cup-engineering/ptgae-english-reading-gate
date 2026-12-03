import assert from 'node:assert/strict';
import test from 'node:test';
import manifest from '@lenticule-science/english-language-algebra/package.json' with { type: 'json' };
import { knowledgeBottom } from '@red-cup-engineering/metrologic/four';
import { cell, knowledgeReading, sameCell } from '@red-cup-engineering/signcell';
import { settlementAdmits } from '@red-cup-engineering/signcraft/settle';
import {
  compilePtgaeFuturePerfectFiniteSvo as perfect, compilePtgaeFutureProgressiveFiniteSvo as progressive,
  realizePtgaeFuturePerfectFiniteSvo as realizePerfect, realizePtgaeFutureProgressiveFiniteSvo as realizeProgressive,
} from '@red-cup-engineering/ptgae-english-reading-gate/finite-svo';
import {
  compilePtgaeReportedCoordinatedFiniteSvo as compileReport, realizePtgaeReportedCoordinatedFiniteSvo as realizeReport,
} from '@red-cup-engineering/ptgae-english-reading-gate/reported-finite-svo';
import {
  assayPtgaeMixedFiniteContextReading as assay,
  assayPtgaeFuturePerfectFiniteContextReading as assayPerfect,
  assayPtgaeFutureProgressiveFiniteContextReading as assayProgressive,
} from '@red-cup-engineering/ptgae-english-reading-gate/finite-context-reading';
import {
  projectPtgaeFuturePerfectFiniteSignReading as projectPerfect, projectPtgaeFutureProgressiveFiniteSignReading as projectProgressive,
  projectPtgaeReportedCoordinatedFiniteSignReading as projectReport, settlePtgaeFuturePerfectFiniteSignReading as settlePerfect,
  settlePtgaeFutureProgressiveFiniteSignReading as settleProgressive,
} from '@red-cup-engineering/ptgae-english-reading-gate/finite-sign-reading';

const englishBundle = { package: manifest.name, version: manifest.version, sourceCommit: process.env.PTGAE_ENGLISH_SOURCE_COMMIT };
assert.match(englishBundle.sourceCommit ?? '', /^[0-9a-f]{40}$/u);

function read(sourceText, compile) {
  const reading = { sourceText, sourceRevision: 'fixture:future-aspect', englishBundle };
  const compilation = compile(reading);
  assert.equal(compilation.status, 'admitted', JSON.stringify({ sourceText, diagnostics: compilation.diagnostics }));
  return { reading, compilation };
}

function bindingFor(clause) {
  return Object.fromEntries(['subject', 'predicate', 'object'].map(role =>
    [role, { span: clause[role].sourceSpan, referent: 'fixture:' + role }]));
}

test('future perfect and future progressive retain both auxiliary occurrences and round-trip independently', () => {
  for (const [aspect, aspectAuxiliary, compile, realize, verbs] of [
    ['perfect', 'have', perfect, realizePerfect, [['grade', 'graded'], ['read', 'read'], ['write', 'written']]],
    ['progressive', 'be', progressive, realizeProgressive, [['grade', 'grading'], ['write', 'writing']]],
  ]) {
    for (const [verb, form] of verbs) {
      for (const negated of [false, true]) {
        const sourceText = 'The teacher will ' + (negated ? 'not ' : '') + aspectAuxiliary + ' ' + form + ' the record.';
        const { compilation } = read(sourceText, compile);
        const [ast] = compilation.readings;
        assert.deepEqual([ast.verb, ast.tense, ast.aspect, ast.negated], [verb, 'future', aspect, negated]);
        assert.equal(realize(ast, { englishBundle }), sourceText);
        const { auxiliary, aspectAuxiliary: aspectOccurrence, predicate, negator } = compilation.sourceBindings;
        assert.deepEqual([auxiliary.text, aspectOccurrence.text, predicate.text], ['will', aspectAuxiliary, form]);
        assert.equal(negator?.text, negated ? 'not' : undefined);
        const tokens = Object.values(compilation.sourceBindings).filter(Boolean);
        assert.equal(new Set(tokens.map(({ tokenId }) => tokenId)).size, tokens.length);
        for (const token of tokens) assert.equal(sourceText.slice(...token.sourceSpan), token.text);
        assert.deepEqual([compilation.truthCharge, compilation.signCellsAdmitted, compilation.executableEffects], [null, [], []]);
        assert.throws(() => realize({ ...ast, tense: 'past' }, { englishBundle }), TypeError);
      }
    }
  }
});

test('future aspect profiles withhold misplaced negation, agreement, and malformed chains', () => {
  for (const [compile, surfaces] of [
    [perfect, ['Mary will have not written the record.', 'Mary will has written the record.',
      'Mary will have wrote the record.', 'Mary would have written the record.', 'Mary will have been writing the record.']],
    [progressive, ['Mary will be not writing the record.', 'Mary will is writing the record.',
      'Mary will be written the record.', 'Mary will be, writing the record.', 'Mary will not write the record.']],
  ]) {
    for (const sourceText of surfaces) {
      const result = compile({ sourceText, englishBundle });
      assert.notEqual(result.status, 'admitted', sourceText);
      assert.deepEqual(result.readings, []);
    }
  }
});

test('mixed future aspect preserves attribution, coordination and original document spans', () => {
  const sourceText = 'James said, “Mary will have graded the exam and the teacher will not be grading the exam.”';
  const { reading, compilation } = read(sourceText, compileReport);
  const [ast] = compilation.readings;
  assert.equal(realizeReport(ast, { englishBundle }), sourceText);
  const { speaker, embedded: { left, right, conjunction } } = compilation.sourceBindings;
  assert.equal(speaker.text, 'James');
  assert.equal(sourceText.slice(...conjunction.sourceSpan), 'and');
  assert.deepEqual([left.aspectAuxiliary.text, right.aspectAuxiliary.text], ['have', 'be']);
  assert.notEqual(left.auxiliary.tokenId, right.auxiliary.tokenId);
  for (const occurrence of [...Object.values(left), ...Object.values(right)].filter(Boolean)) {
    assert.equal(sourceText.slice(...occurrence.sourceSpan), occurrence.text);
  }
  const bindings = [bindingFor(left), bindingFor(right)];
  const projection = projectReport({ reading, bindings, bindingSource: 'fixture:quote-roles' });
  assert.deepEqual(projection.quotedPropositions.map(({ candidate }) => [candidate.predicate.tense, candidate.predicate.aspect]),
    [['future', 'perfect'], ['future', 'progressive']]);
  assert.ok(projection.quotedPropositions.every(({ candidate }) => knowledgeReading(candidate) === knowledgeBottom()));
});

test('mixed restricted overlaps compare future aspects across the selected roles', () => {
  const contexts = [
    ['perfect', 'Mary will have written the book.', perfect],
    ['progressive', 'Mary will be writing the book.', progressive],
  ].map(([id, sourceText, compile]) => {
    const { compilation } = read(sourceText, compile);
    return {
      id, sourceText, sourceRevision: 'fixture:' + id, bindingSource: 'fixture:roles',
      alternatives: [bindingFor(compilation.sourceBindings)],
    };
  });
  const compare = roles => assay({
    englishBundle, contexts, overlaps: [{ from: 'perfect', to: 'progressive', roles, sourceRef: 'fixture:declared-overlap' }],
  });
  const argumentsOnly = compare(['subject', 'object']);
  assert.equal(argumentsOnly.status, 'compatible');
  assert.deepEqual(argumentsOnly.coordinateCodes.tense, ['future']);
  assert.deepEqual(argumentsOnly.coordinateCodes.aspect, ['perfect', 'progressive']);
  const predicates = compare(['predicate']);
  assert.equal(predicates.status, 'obstructed');
  assert.equal(predicates.truthCharge, null);
  const input = {
    englishBundle, contexts,
    overlaps: [{ from: 'perfect', to: 'progressive', roles: ['subject', 'object'], sourceRef: 'fixture:declared-overlap' }],
  };
  for (const [assaySingleAspect, kind] of [
    [assayPerfect, 'ptgae.future-perfect-finite-svo-context.v1'],
    [assayProgressive, 'ptgae.future-progressive-finite-svo-context.v1'],
  ]) {
    const result = assaySingleAspect(input);
    assert.equal(result.kind, kind);
    assert.equal(result.status, 'grammar-withheld');
    assert.deepEqual([result.truthCharge, result.signCellsAdmitted, result.executableEffects], [null, [], []]);
  }
});

test('future aspect is part of settlement identity and grammatical negation never charges a lane', () => {
  const source = (text, compile) => {
    const { reading, compilation } = read(text, compile);
    return { reading, binding: bindingFor(compilation.sourceBindings), bindingSource: 'fixture:roles' };
  };
  const eventual = source('Mary will not have written the book.', perfect);
  const ongoing = source('Mary will be writing the book.', progressive);
  const { candidate } = projectPerfect(eventual);
  const { candidate: distinct } = projectProgressive(ongoing);
  assert.ok(!sameCell(candidate, distinct));
  assert.equal(knowledgeReading(candidate), knowledgeBottom());
  const evidence = [cell(candidate.subject, candidate.predicate, candidate.object, {
    for: [{ source: 'fixture:independent-completion-record' }],
  })];
  const verifyAuthority = () => 'fixture:reviewed-evidence';
  assert.equal(settlePerfect({ ...eventual, evidence }).status, 'authority-withheld');
  const result = settlePerfect({ ...eventual, evidence, verifyAuthority });
  assert.equal(result.observation.value, 'potential');
  assert.equal(result.observation.supportingWitnesses[0].source, 'fixture:independent-completion-record');
  assert.deepEqual(result.observation.opposingWitnesses, []);
  assert.ok(settlementAdmits(structuredClone(result.settlement)).admitted);
  assert.equal(settleProgressive({ ...ongoing, evidence, verifyAuthority }).observation.value, knowledgeBottom());
});
