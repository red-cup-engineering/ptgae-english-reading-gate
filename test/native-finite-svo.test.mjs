import assert from 'node:assert/strict';
import test from 'node:test';
import manifest from '@lenticule-science/english-language-algebra/package.json' with { type: 'json' };
import { tagText } from '@lenticule-science/english-language-algebra/tag';
import { receiveEnglishReading } from '@red-cup-engineering/ptgae-english-reading-gate';
import { compilePtgaeDirectSvo } from '@red-cup-engineering/ptgae-english-reading-gate/direct-svo';
import { compilePtgaeFiniteSvo, realizePtgaeFiniteSvo } from '@red-cup-engineering/ptgae-english-reading-gate/finite-svo';

const englishBundle = {
  package: manifest.name, version: manifest.version, sourceCommit: process.env.PTGAE_ENGLISH_SOURCE_COMMIT,
};
assert.match(englishBundle.sourceCommit ?? '', /^[0-9a-f]{40}$/u, 'Set PTGAE_ENGLISH_SOURCE_COMMIT to the received source revision');

const admitted = [
  ['The teacher graded the exam.', 'grade', 'past', false],
  ['The teacher grades the teacher.', 'grade', 'present', false],
  ['The teacher did not grade the exam.', 'grade', 'past', true],
  ['The teacher does not grade the teacher.', 'grade', 'present', true],
  ['The café graded the exam.', 'grade', 'past', false],
  ['Mary reads the book.', 'read', 'present', false],
  ['Mary read the book.', 'read', 'past', false],
  ['Mary did not read the book.', 'read', 'past', true],
  ['Mary does not read the book.', 'read', 'present', true],
  ['Mary writes the book.', 'write', 'present', false],
  ['Mary wrote the book.', 'write', 'past', false],
  ['Mary did not write the book.', 'write', 'past', true],
  ['Mary saw the exam.', 'see', 'past', false],
  ['Mary sees the exam.', 'see', 'present', false],
  ['Mary does not see the exam.', 'see', 'present', true],
  ['Mary builds the house.', 'build', 'present', false],
  ['Mary built the house.', 'build', 'past', false],
  ['Mary does not build the house.', 'build', 'present', true],
];

for (const [sourceText, verb, tense, negated] of admitted) {
  test('finite AST and canonical roundtrip for ' + sourceText, () => {
    const sourceRevision = 'native-fixtures.v1';
    const compiled = compilePtgaeFiniteSvo({ sourceText, sourceRevision, englishBundle });
    assert.equal(compiled.status, 'admitted');
    assert.equal(compiled.source.sourceRevision, sourceRevision);
    assert.deepEqual(compiled.readings.map(ast => [ast.verb, ast.tense, ast.negated]), [[verb, tense, negated]]);
    assert.equal(realizePtgaeFiniteSvo(compiled.readings[0], { englishBundle }), sourceText);
    for (const binding of Object.values(compiled.sourceBindings)) {
      if (binding !== null) assert.equal(sourceText.slice(...binding.sourceSpan), binding.text);
    }
    assert.deepEqual([compiled.truthCharge, compiled.signCellsAdmitted, compiled.executableEffects], [null, [], []]);
    assert.equal(compiled.upstreamIdentityVerified, false);
  });
}

const withheld = [
  ['Mary reads a book.', 'unsupported', 'PROFILE_DETERMINERS'],
  ['Mary graded every exam.', 'unsupported', 'PROFILE_DETERMINERS'],
  ['Mary grades no exam.', 'unsupported', 'PROFILE_DETERMINERS'],
  ['The difficult exam', 'unsupported', 'PROFILE_CANONICAL_SURFACE'],
  ['The teacher saw the student with the telescope.', 'unsupported', 'PROFILE_FINITE_PRODUCTION'],
  ['The teacher said Mary graded the exam.', 'unsupported', 'PROFILE_FINITE_PRODUCTION'],
  ['Mary did not reads the book.', 'unsupported', 'PROFILE_CANONICAL_FINITE_FORM'],
  ['Mary do not grade the exam.', 'unsupported', 'PROFILE_FINITE_PRODUCTION'],
  ['Mary will grade the exam.', 'unsupported', 'PROFILE_FINITE_PRODUCTION'],
  ['Mary must grade the exam.', 'unsupported', 'PROFILE_FINITE_PRODUCTION'],
  ['Mary never graded the exam.', 'unsupported', 'PROFILE_FINITE_PRODUCTION'],
  ['The teachers graded the exam.', 'ambiguous', 'PROFILE_ROLE_FRAME'],
  ['Mary graded the exams.', 'ambiguous', 'PROFILE_ROLE_FRAME'],
  ['Mary goed the book.', 'unsupported', 'PROFILE_CANONICAL_FINITE_FORM'],
  ['Teacher graded the exam.', 'unsupported', 'PROFILE_PROPER_NAME'],
  ['Mary graded the exam. Mary graded the exam.', 'unsupported', 'PROFILE_SINGLE_CLAUSE'],
  ['“Mary graded the exam.”', 'unsupported', 'PROFILE_CANONICAL_SURFACE'],
  ['Mary  graded the exam.', 'unsupported', 'PROFILE_CANONICAL_SURFACE'],
  ['Mary graded the exam?', 'unsupported', 'PROFILE_CANONICAL_SURFACE'],
  ['Mary', 'unparsed', 'NO_GRAMMATICAL_RELATIONS'],
  ['', 'invalid', 'PROFILE_SOURCE_TEXT'],
  ['Mary read the \uD800book.', 'invalid', 'PROFILE_SOURCE_TEXT'],
];

for (const [sourceText, status, code] of withheld) {
  test(code + ' for ' + JSON.stringify(sourceText), () => {
    const compiled = compilePtgaeFiniteSvo({ sourceText, englishBundle });
    assert.equal(compiled.status, status);
    assert.equal(compiled.diagnostics[0].code, code);
    assert.ok(compiled.diagnostics[0].message.length > 0);
    assert.deepEqual([compiled.readings, compiled.truthCharge, compiled.signCellsAdmitted, compiled.executableEffects], [[], null, [], []]);
    if (status === 'ambiguous') assert.ok(compiled.grammarAlternatives.length > 1);
  });
}

test('native identity and original UTF-8 source digest are independently checked', () => {
  const sourceText = 'The café graded the exam.';
  const obviousMismatch = '0'.repeat(64);
  assert.equal(compilePtgaeFiniteSvo({ sourceText, englishBundle: { ...englishBundle, version: '1.0.0' } })
    .diagnostics[0].code, 'PROFILE_ENGLISH_IDENTITY');
  assert.equal(compilePtgaeFiniteSvo({ sourceText, englishBundle, expectedSourceSha256: obviousMismatch })
    .diagnostics[0].code, 'PROFILE_SOURCE_DIGEST');
  const { source } = compilePtgaeFiniteSvo({ sourceText, englishBundle });
  assert.equal(compilePtgaeFiniteSvo({ sourceText, englishBundle, expectedSourceSha256: source.sha256 }).status, 'admitted');
  assert.equal(compilePtgaeFiniteSvo({ sourceText: sourceText.normalize('NFD'), englishBundle, expectedSourceSha256: source.sha256 })
    .diagnostics[0].code, 'PROFILE_SOURCE_DIGEST');
});

test('realizer refuses a malformed AST, a modal lookalike, and extra fields', () => {
  const { readings: [ast] } = compilePtgaeFiniteSvo({ sourceText: 'Mary does not grade the exam.', englishBundle });
  assert.throws(() => realizePtgaeFiniteSvo({ ...ast, tense: 'future' }, { englishBundle }), /typed PTGAE/);
  assert.throws(() => realizePtgaeFiniteSvo({ ...ast, subject: 'Teacher' }, { englishBundle }), /cannot reproduce/);
  assert.throws(() => realizePtgaeFiniteSvo({ ...ast, modality: 'required' }, { englishBundle }), /typed PTGAE/);
});

test('native occurrence projection binds repeated tokens without guessing from spelling', () => {
  const sourceText = 'The teacher graded the teacher.';
  const compiled = compilePtgaeDirectSvo({ sourceText, englishBundle, tagText });
  assert.equal(compiled.status, 'admitted');
  const [predication] = compiled.predications;
  assert.deepEqual(predication.subject.sourceSpan, [4, 11]);
  assert.deepEqual(predication.object.sourceSpan, [23, 30]);
  assert.notEqual(predication.subject.tokenId, predication.object.tokenId);
  const legacy = compilePtgaeDirectSvo({ sourceText, englishBundle, tagText: text => tagText(text) });
  assert.equal(legacy.status, 'ambiguous');
});

test('malformed occurrence data is rejected without spelling fallback', () => {
  const sourceText = 'The teacher graded the exam.';
  const read = () => tagText(sourceText, { sourceOccurrences: true });
  const badArc = read();
  badArc.sentences[0].occurrences.arcs[0][0] = 99;
  const badRole = read();
  badRole.sentences[0].occurrences.roles[0].agent = 4;
  const badVersion = read();
  badVersion.sentences[0].occurrences.kind = 'future-occurrence-contract';
  for (const [reading, code] of [[badArc, 'INVALID_ARC_OCCURRENCE'], [badRole, 'INVALID_ROLE_OCCURRENCE'],
    [badVersion, 'INVALID_OCCURRENCE_MAP']]) {
    const received = receiveEnglishReading({ sourceText, englishBundle, reading });
    assert.equal(received.status, 'abstained');
    assert.equal(received.diagnostics[0].code, code);
  }
});
