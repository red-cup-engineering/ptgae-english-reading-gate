import { admitCell, admitCellSequence, cell, knowledgeReading, measured, sameCell } from '@red-cup-engineering/signcell';
import { readSourceArray, retainedCarrier } from '@red-cup-engineering/semiotic-content-address-system';
import { admitRules } from '@red-cup-engineering/signchain/rules';
import { settleCells } from '@red-cup-engineering/signcraft/settle';
import { knowledgeBottom, readingAs } from '@red-cup-engineering/metrologic/four';
import { readRoleReferents } from './context-assay.mjs';
import { compilePtgaeFiniteSvo, compilePtgaeFutureFiniteSvo, compilePtgaePresentPerfectFiniteSvo, compilePtgaePastPerfectFiniteSvo, compilePtgaeProgressiveFiniteSvo, compilePtgaeFuturePerfectFiniteSvo, compilePtgaeFutureProgressiveFiniteSvo } from './compile-finite-svo.mjs';
import { compilePtgaeCoordinatedFiniteSvo, compilePtgaeDisjunctiveFiniteSvo } from './coordinated-finite-svo.mjs';
import {
  compilePtgaeReportedFiniteSvo, compilePtgaeReportedCoordinatedFiniteSvo, compilePtgaeReportedDisjunctiveFiniteSvo,
} from './reported-finite-svo.mjs';

export const FINITE_SIGN_READING_PROFILE = 'ptgae.finite-svo-sign.v1';
export const FUTURE_PERFECT_FINITE_SIGN_READING_PROFILE = 'ptgae.future-perfect-finite-svo-sign.v1';
export const FUTURE_PROGRESSIVE_FINITE_SIGN_READING_PROFILE = 'ptgae.future-progressive-finite-svo-sign.v1';
export const FUTURE_FINITE_SIGN_READING_PROFILE = 'ptgae.future-finite-svo-sign.v1';
export const PRESENT_PERFECT_FINITE_SIGN_READING_PROFILE = 'ptgae.present-perfect-finite-svo-sign.v1';
export const PAST_PERFECT_FINITE_SIGN_READING_PROFILE = 'ptgae.past-perfect-finite-svo-sign.v1';
export const PROGRESSIVE_FINITE_SIGN_READING_PROFILE = 'ptgae.progressive-finite-svo-sign.v1';
export const REPORTED_DISJUNCTIVE_FINITE_SIGN_READING_PROFILE = 'ptgae.reported-disjunctive-finite-svo-sign.v1';
export const REPORTED_COORDINATED_FINITE_SIGN_READING_PROFILE = 'ptgae.reported-coordinated-finite-svo-sign.v1';
export const DISJUNCTIVE_FINITE_SIGN_READING_PROFILE = 'ptgae.disjunctive-finite-svo-sign.v1';
export const COORDINATED_FINITE_SIGN_READING_PROFILE = 'ptgae.coordinated-finite-svo-sign.v1';
export const REPORTED_FINITE_SIGN_READING_PROFILE = 'ptgae.reported-finite-svo-sign.v1';

function projectBoundClause(ast, sourceBindings, binding, bindingSource) {
  if (typeof bindingSource !== 'string' || !bindingSource.trim() || bindingSource.length > 256) {
    throw new TypeError('A source locator for the role binding is required');
  }
  const [subject, relation, object] = readRoleReferents(binding, sourceBindings);
  const { verb, tense, negated, aspect } = ast;
  const predicate = aspect ? { kind: 'ptgae.aspectual-predicate.v1', relation, verb, tense, aspect }
    : { kind: 'ptgae.finite-predicate.v1', relation, verb, tense };
  return {
    bindingSource, candidate: cell(subject, predicate, object),
    grammaticalPolarity: negated ? 'negative' : 'affirmative',
  };
}

/**
 * Construct a native, unwitnessed SignCell coordinate from an admitted clause
 * and separately supplied referents. Polarity describes the grammar outside
 * the coordinate. Opposite utterances can therefore concern the same cell.
 */
export function projectPtgaeFiniteSignReading(source) {
  return projectSimpleClause(source, compilePtgaeFiniteSvo, FINITE_SIGN_READING_PROFILE);
}

export function projectPtgaeFutureFiniteSignReading(source) {
  return projectSimpleClause(source, compilePtgaeFutureFiniteSvo, FUTURE_FINITE_SIGN_READING_PROFILE);
}

export function projectPtgaePresentPerfectFiniteSignReading(source) {
  return projectSimpleClause(source, compilePtgaePresentPerfectFiniteSvo, PRESENT_PERFECT_FINITE_SIGN_READING_PROFILE);
}

export function projectPtgaePastPerfectFiniteSignReading(source) {
  return projectSimpleClause(source, compilePtgaePastPerfectFiniteSvo, PAST_PERFECT_FINITE_SIGN_READING_PROFILE);
}

export function projectPtgaeProgressiveFiniteSignReading(source) {
  return projectSimpleClause(source, compilePtgaeProgressiveFiniteSvo, PROGRESSIVE_FINITE_SIGN_READING_PROFILE);
}

export function projectPtgaeFuturePerfectFiniteSignReading(source) {
  return projectSimpleClause(source, compilePtgaeFuturePerfectFiniteSvo, FUTURE_PERFECT_FINITE_SIGN_READING_PROFILE);
}

export function projectPtgaeFutureProgressiveFiniteSignReading(source) {
  return projectSimpleClause(source, compilePtgaeFutureProgressiveFiniteSvo, FUTURE_PROGRESSIVE_FINITE_SIGN_READING_PROFILE);
}

function projectSimpleClause({ reading, binding, bindingSource }, compile, profile) {
  const grammar = compile(reading);
  const result = { kind: profile, grammar, candidate: null, bindingSource: null };
  if (grammar.status !== 'admitted') return { ...result, status: 'grammar-withheld' };
  return { ...result, status: 'candidate',
    ...projectBoundClause(grammar.readings[0], grammar.sourceBindings, binding, bindingSource) };
}

/** Preserve two original occurrences even when they concern the same SignCell. */
export function projectPtgaeCoordinatedFiniteSignReading({ reading, bindings, bindingSource }) {
  return projectCompoundClauses({ reading, bindings, bindingSource }, compilePtgaeCoordinatedFiniteSvo, COORDINATED_FINITE_SIGN_READING_PROFILE);
}

/** Project the two alternatives without selecting either or asserting their disjunction. */
export function projectPtgaeDisjunctiveFiniteSignReading({ reading, bindings, bindingSource }) {
  return projectCompoundClauses({ reading, bindings, bindingSource }, compilePtgaeDisjunctiveFiniteSvo, DISJUNCTIVE_FINITE_SIGN_READING_PROFILE);
}

function projectCompoundClauses({ reading, bindings, bindingSource }, compile, profile) {
  const grammar = compile(reading);
  const output = { kind: profile, grammar, candidates: [], executableEffects: [] };
  if (grammar.status !== 'admitted') return { ...output, status: 'grammar-withheld' };
  const candidates = projectClausePair(grammar.readings[0], grammar.sourceBindings, bindings, bindingSource);
  return { ...output, status: 'candidate', candidates };
}

/** Project both quoted conjuncts with document offsets, retaining attribution as grammar. */
export function projectPtgaeReportedCoordinatedFiniteSignReading({ reading, bindings, bindingSource }) {
  return projectReportedClausePair({ reading, bindings, bindingSource }, compilePtgaeReportedCoordinatedFiniteSvo,
    REPORTED_COORDINATED_FINITE_SIGN_READING_PROFILE);
}

/** Project both original quoted alternatives with no evidence of either branch or the speech act. */
export function projectPtgaeReportedDisjunctiveFiniteSignReading({ reading, bindings, bindingSource }) {
  return projectReportedClausePair({ reading, bindings, bindingSource }, compilePtgaeReportedDisjunctiveFiniteSvo,
    REPORTED_DISJUNCTIVE_FINITE_SIGN_READING_PROFILE);
}

function projectReportedClausePair({ reading, bindings, bindingSource }, compile, profile) {
  const grammar = compile(reading);
  const output = { kind: profile, grammar, quotedPropositions: [], executableEffects: [] };
  if (grammar.status !== 'admitted') return { ...output, status: 'grammar-withheld' };
  const quotedPropositions = projectClausePair(
    grammar.readings[0].quote, grammar.sourceBindings.embedded, bindings, bindingSource,
  );
  return { ...output, status: 'candidate', quotedPropositions };
}

function projectClausePair(ast, sourceBindings, bindings, bindingSource) {
  const pair = readSourceArray(bindings, 'compound role bindings', 2);
  if (pair.length !== 2) throw new RangeError('A compound reading requires exactly two sets of role bindings');
  return ['left', 'right'].map((side, index) => ({
    side, ...projectBoundClause(ast[side], sourceBindings[side], pair[index], bindingSource),
  }));
}

/** Project the quoted proposition using original document offsets and explicit referents. */
export function projectPtgaeReportedFiniteSignReading({ reading, binding, bindingSource }) {
  const grammar = compilePtgaeReportedFiniteSvo(reading);
  const output = {
    kind: REPORTED_FINITE_SIGN_READING_PROFILE, grammar, quotedProposition: null, executableEffects: [],
  };
  if (grammar.status !== 'admitted') return { ...output, status: 'grammar-withheld' };
  return {
    ...output, status: 'candidate',
    quotedProposition: projectBoundClause(grammar.readings[0].quote, grammar.sourceBindings.embedded, binding, bindingSource),
  };
}

/**
 * Project again from original grammar. The caller-owned verifier must admit
 * any independently issued testimony or rule before native closure runs.
 * The candidate contributes a coordinate with both witness lanes empty.
 */
export function settlePtgaeFiniteSignReading(input) {
  return settle(input, projectPtgaeFiniteSignReading);
}

export function settlePtgaeFutureFiniteSignReading(input) {
  return settle(input, projectPtgaeFutureFiniteSignReading);
}

export function settlePtgaePresentPerfectFiniteSignReading(input) {
  return settle(input, projectPtgaePresentPerfectFiniteSignReading);
}

export function settlePtgaePastPerfectFiniteSignReading(input) {
  return settle(input, projectPtgaePastPerfectFiniteSignReading);
}

export function settlePtgaeProgressiveFiniteSignReading(input) {
  return settle(input, projectPtgaeProgressiveFiniteSignReading);
}

export function settlePtgaeFuturePerfectFiniteSignReading(input) {
  return settle(input, projectPtgaeFuturePerfectFiniteSignReading);
}

export function settlePtgaeFutureProgressiveFiniteSignReading(input) {
  return settle(input, projectPtgaeFutureProgressiveFiniteSignReading);
}

/** Settle both occurrences against one authorized family of independent evidence. */
export function settlePtgaeCoordinatedFiniteSignReading(input) {
  const { evidence, rules, verifyAuthority, ...source } = input;
  const projection = projectPtgaeCoordinatedFiniteSignReading(source);
  const output = { ...projection, settlement: null, authorizationRef: null, observations: [] };
  if (projection.status !== 'candidate') return output;

  const { candidates, grammar } = projection;
  const closure = closeEvidence({ evidence, rules, verifyAuthority }, candidates.map(item => item.candidate), {
    source: grammar.source,
    englishBundle: grammar.upstream,
    sourceBindings: grammar.sourceBindings,
    occurrences: candidates,
  });
  if (closure.status !== 'settled') return { ...output, ...closure };
  const observations = candidates.map(({ side, candidate }) => ({
    side, ...observe(closure.settlement, candidate),
  }));
  return { ...output, ...closure, observations };
}

function settle({ evidence, rules, verifyAuthority, ...source }, project) {
  const projection = project(source);
  const output = { ...projection, settlement: null, authorizationRef: null, observation: null, executableEffects: [] };
  if (projection.status !== 'candidate') return output;

  const closure = closeEvidence({ evidence, rules, verifyAuthority }, [projection.candidate], {
    source: projection.grammar.source,
    englishBundle: projection.grammar.upstream,
    bindingSource: projection.bindingSource,
    candidate: projection.candidate,
    grammaticalPolarity: projection.grammaticalPolarity,
  });
  if (closure.status !== 'settled') return { ...output, ...closure };
  return { ...output, ...closure, observation: observe(closure.settlement, projection.candidate) };
}

function closeEvidence({ evidence = [], rules = [], verifyAuthority }, candidates, authorizationScope) {
  const seed = admitCellSequence(evidence, { maxItems: 32, maxWitnesses: 32 });
  if (seed.some(at => !measured(at) || (at.for.length === 0 && at.against.length === 0))) {
    throw new TypeError('Settlement evidence must contain native witnesses matching its reading');
  }
  const admittedRules = admitRules(readSourceArray(rules, 'PTGAE rule family', 32));
  if (admittedRules.some(rule => rule.antecedent.length === 0 || rule.antecedent.length > 32
    || rule.antecedent.some(({ atLeast }) => readingAs('knowledge', atLeast) === knowledgeBottom()))) {
    throw new TypeError('A PTGAE rule requires between one and 32 independently witnessed premises');
  }

  let authorizationRef = null;
  if (seed.length || admittedRules.length) {
    if (typeof verifyAuthority !== 'function') return { status: 'authority-withheld' };
    const authorityInput = retainedCarrier({ ...authorizationScope, evidence: seed, rules: admittedRules });
    authorizationRef = verifyAuthority(authorityInput);
    if (typeof authorizationRef !== 'string' || !authorizationRef.trim() || authorizationRef.length > 256) {
      return { status: 'authority-withheld' };
    }
  }

  return { status: 'settled', authorizationRef, settlement: settleCells([...candidates, ...seed], admittedRules) };
}

function observe(settlement, candidate) {
  const found = settlement.settled.find(at => sameCell(at, candidate));
  const at = admitCell(found);
  return { value: knowledgeReading(at), supportingWitnesses: at.for, opposingWitnesses: at.against };
}
