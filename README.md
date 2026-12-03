# PTGAE English Reading Gate

<!-- 561-group-standards:badges:start -->
[![Red Cup Engineering](https://img.shields.io/badge/561%20Group-Red%20Cup%20Engineering-c0392b)](https://github.com/red-cup-engineering)
[![License: MIT](https://img.shields.io/badge/license-MIT-c0392b)](LICENSE)
[![Indigenous data: CARE](https://img.shields.io/badge/Indigenous%20data-CARE-4b6f44)](https://github.com/red-cup-engineering/.github/blob/main/GOVERNANCE.md)
[![Tips welcome](https://img.shields.io/badge/tips-welcome-d4a017)](https://github.com/561-group/.github/blob/main/TIPS.md)
<!-- 561-group-standards:badges:end -->

**Status:** tested source-admission *boundary*, not an installed English parser, full constrained-language compiler, evidence validator, or SignStack integration. Package: @red-cup-engineering/ptgae-english-reading-gate (0.1.0). Joint program: PlainEng / PTGAE.

## Actual upstream

[Lenticule Linguistics English language algebra](https://github.com/lenticule-science/linguistics-science-services-section/tree/main/services/english-language-algebra) provides an English-specific parser/tagger and semantic-role candidates. Its tagText() result contains English metadata and sentence records with word tags, arcs, role frames, folding and cohomology. A second package tree in [Lenticule Science](https://github.com/lenticule-science/science-services-section/tree/main/services/english-language-algebra) declares the same package identity at a different version and dependency graph; no package is deemed canonical by version number alone. See [Linguistics #6](https://github.com/lenticule-science/linguistics-science-services-section/issues/6).

This module accepts a **caller-provided** result shaped like the actual English tagText response and a purported pinned package version/source commit. Its caller must independently run and verify an installed English package and bind the exact result to the supplied source. The current gate **does not do** either of those steps and must not be represented as live end-to-end integration.

## Input and output contract

~~~js
import { receiveEnglishReading } from './src/admit-english-reading.mjs';

const received = receiveEnglishReading({
  sourceText: 'The teacher graded the exam.',
  sourceRevision: 'an-actual-source-revision-or-null',
  englishBundle: {
    package: '@lenticule-science/english-language-algebra',
    version: '0.1.2',
    sourceCommit: '40-real-hex-characters-required'
  },
  reading: actualEnglishTagTextResult
});
~~~

The example's sourceCommit is an intentionally invalid placeholder and cannot be used as-is. The gate checks that the supplied commit has the shape of a 40-hex Git revision, **not** that an installed package matches it. The caller must obtain an independent receipt for that match.

Output includes source SHA-256 and UTF-16 length, source-span-linked grammatical candidate relations, role candidates and the upstream cohomology reading, followed by explicit diagnostic codes. Candidate relation strings are anchored to unique token **instances**, not merged simply because two words have the same spelling. A missing/ambiguous binding, no usable arcs, an ungrounded role frame, or non-whitespace source content omitted by the returned sentence spans produces an **abstained** result. `source.coverage.uncoveredSpans` records excluded UTF-16 intervals; `source.coverage.complete` is true only when all non-whitespace source was covered by sentences. `roleCandidates` preserves the original upstream role frames, while `roleBindings` separately resolves the supported `verb`, `agent`, `patient`, `instrument`, `recipient` and `location` slots to unique source-word token IDs and spans. Null optional roles stay absent; repeated surface names, unsupported fields and missing predicates remain unresolved. These checks do not validate logical forms or certify the entire parser output.

The gate always returns empty signCellsAdmitted and executableEffects. Its interpretationAuthority is candidate-only. The parser's candidate relations cannot create positive/negative truth witnesses, approve a publication, or authorize a machine effect.

## Verified narrow tests

From this package directory: node --test test/*.test.mjs

The original twelve native Node tests cover a successful English-shaped past-tense parse, deterministic receipts, source text mismatch, missing pin, wrong language, bare-present-verb failure, repeated-token ambiguity, UTF-16 astral positions, malformed inputs. They were run locally under **Node v22.16.0** with twelve passes and no failures. This count includes three tests of the injected English tagText consumer, using fixtures rather than a resolved package. Six new local regression fixtures test exact role occurrence binding, repeated-token ambiguity, unknown fields, missing referents and incomplete sentence coverage. These fixtures exercise the receiver only, **not an installed Lenticule English parser**. The upstream English package itself has not been executed here. The upstream English package currently requests Node >=22.18; native upstream integration needs a compatible environment.

## Next typed stages

1. **Resolve the English package identity and source revision**: compare the science/linguistics variants, exports, morphology, parser/realizer tests and runtime consumers. Never silently use the larger version.
2. **Attach an independently verified source-level adapter**: call the exact admitted English parser in its matching environment, test source hash, compare candidate spans, and preserve uncertainty/alternatives.
3. **Construct typed propositions** with grounded referents and source testimony; admit witnesses via the real [SignCell](https://github.com/red-cup-engineering/computer-data-engineering-services-section/tree/main/apps/signcell) only when their predicates and sources are defensible. Candidate grammar is not world evidence.
4. **Compose SignChain derivations** under their typed rules and witnesses; **SignGraph** contextual restrictions/fibers for local readings; **SignCraft** settlement and provenance when their necessary inputs exist. Do not implement a second bilattice or sheaf Laplacian here.
5. **Constrain English grammar** with a versioned supported fragment, typed conditions and refusal/repair. Test roundtrip properties on that **bounded** fragment, and run human-reader task evaluation independently.

Sources: [English Science #59](https://github.com/lenticule-science/science-services-section/issues/59), [PlainEng theory #61](https://github.com/lenticule-science/science-services-section/issues/61), [PTGAE adapter #6](https://github.com/red-cup-engineering/ptgae-engineering-services-section/issues/6), [grammar compiler #7](https://github.com/red-cup-engineering/ptgae-engineering-services-section/issues/7), [sheaf semantics #8](https://github.com/red-cup-engineering/ptgae-engineering-services-section/issues/8).

## Direct English-package consumer interface

[consume-english-algebra.mjs](src/consume-english-algebra.mjs) provides a small adapter that calls an injected, synchronous English algebra `tagText(sourceText)` function and passes its result through this gate. For example, once the owner resolves and independently verifies the source package and version, a consuming service may import the selected package's public `./tag` subpath and supply its `tagText` function. This adapter **does not** resolve or authenticate packages, inject an English grammar, or certify a source hash. Its callback is caller-owned and must be trusted/pure; the adapter cannot prevent effects that an untrusted callback would perform on its own.

The direct-adapter tests verify invocation, response anchoring and refusal of an absent/asynchronous provider or source mismatch. The resulting gate still returns *candidate* relations, never witnessed SignCell claims or permission to act.

## Executable PTGAE direct-SVO profile

This package now exports `./direct-svo` with `compilePtgaeDirectSvo({sourceText, sourceRevision, englishBundle, tagText})` and `realizePtgaeDirectSvo(compilation)`. The compiler consumes this gate's returned source-bound tokens, role bindings, and grammatical arcs, then admits only the bounded canonical SVO pattern specified in [the PTGAE fragment contract](../../docs/ptgae-direct-svo-fragment-v0.md). It requires settled grammar observations, complete source coverage, unique token occurrences, and matching `nsubj`/`dobj`/`det` roles. It never invents semantics, world evidence, or authority. The realizer reconstructs only the exact admitted surface.

The focused local regression suite includes 35 synthetic upstream-shaped cases; these do not authenticate or execute the upstream package. A grammar/role result labeled `admitted` is syntactic and source-scoped, not a factual or logical proof.

### Compare direct-SVO readings across contexts

`@red-cup-engineering/ptgae-english-reading-gate/context-reading` exports
`assayPtgaeContextReading({ contexts, overlaps, englishBundle, tagText })`.
It runs the existing direct-SVO compiler on each exact input before comparing
caller-supplied referent bindings. Each context has these fields:

- `id`, `sourceText`, `sourceRevision` and a `bindingSource` locator.
- `alternatives`, an array of complete `{ subject, predicate, object }` tuples.
  Each role gives `{ span: [start, end], referent }`. The span must match the
  original admitted role's half-open UTF-16 occurrence. Supply an empty
  array when the source has no referent bindings.

Each overlap gives `{ from, to, sourceRef }`. The endpoints are distinct
context IDs. Supply each pair once and include every context in at least one
pair. The declaration should mean that both readings must agree on the complete
typed tuple. The caller supplies the interpretation and authority of each
locator and referent identity. Surface word equality supplies no coreference
and different surface words can bind to the same referent.

For example, two copies of “The teacher graded the exam.” can bind their
subject at `[4, 11]`, predicate at `[12, 18]` and object at `[23, 27]`.
A shared teacher, grading event and exam lift to an exact section. Changing
only one exam identifier yields an obstruction involving that overlap and both
binding sources. A source that offers two complete tuples contributes two
separate branches. A source with no tuple contributes no observed coordinate.

| Status | Result |
| --- | --- |
| `compatible` | Exactly one complete assignment has an exact global extension. |
| `obstructed` | Every assignment has an exact incompatibility certificate. |
| `ambiguous` | Multiple complete assignments extend. |
| `incomplete` | An assignment can extend and at least one context supplied no binding. |
| `grammar-withheld` | A source did not pass the direct-SVO compiler. See its grammar diagnostics. |
| `not-evaluated` | The number of possible assignments exceeded the 32-branch bound. |

Each context is one vertex of a SignGraph constant cellular sheaf. Each overlap
has two identity restrictions to its rational edge stalk. On each branch an
observed vertex receives the one-based integer code for a source tuple in
`tuples`, ordered subject, predicate, object. Codes serve as equality labels.
Their differences, distances and averages have no interpretive meaning. The
assay calls SignGraph's exact rational extension and retains its source
equations and obstruction certificates. Match an edge equation's `edge` to
the returned overlap `id`; observation equations carry a JSON source tuple
`[contextId, textSha256, sourceRevision, bindingSource, alternativeIndex]`.
All calculations are exact and use no numerical tolerance. In an incomplete
branch, the solver's particular extension and free directions certify the
equations only. A value at an unobserved vertex supplies no new source binding.

The profile supports two to eight contexts and compares explicit whole-SPO
bindings. It leaves parser ambiguity to the upstream gate and preserves
ambiguity among supplied referent tuples. Truth charge stays null, and the
receipt carries empty SignCell and executable-effect lists. For an obstruction,
check the cited overlap and both binding sources. For incomplete readings,
add a source-bound binding. For a withheld grammar, consult the original
compiler diagnostics.

Run `npm test` for the exact compatibility tests with supplied grammar fixtures.
Run `npm run test:native-english` with the installed English peer and
`PTGAE_ENGLISH_SOURCE_COMMIT` set to the corresponding source commit to
exercise its actual tagger through the public export. The caller verifies
that the source commit identifies the installed peer.

## Finite present, past and negation

The [finite SVO profile](specifications/finite-svo.md) exports
`./finite-svo`, `./finite-context-reading`, `./finite-sign-reading` and
`./reported-finite-svo`.
It uses native English reading and realization for a bounded singular SVO
grammar. Context agreement uses exact SignGraph extensions. The optional
settlement entry accepts separately authorized native evidence and rules and
keeps grammar, evidence, authority and effects distinct.

Use `assayPtgaeFutureFiniteContextReading` to compare future readings over
declared source-bound role overlaps. Use `settlePtgaeFutureFiniteSignReading`
to admit independently verified witnesses for the future SignCell coordinate.
Grammatical polarity remains outside the coordinate, and evidence for a
present or past coordinate cannot settle it.

Finite coordination and direct quotation also accept canonical future
clauses. Each embedded clause must separately round-trip through its simple
profile and match the full document's native arcs, role frame, and token
occurrences.

The separate present-perfect profile accepts `has` with an optional
`not` and an attested participle, as in `Mary has not written the record.`.
The AST records present tense and perfect aspect separately. Its SignCell
projection preserves aspect as part of the predicate coordinate.

The separate past-perfect profile accepts `had` with optional `not` and
the same attested past participles. Exact overlaps and SignCell settlement
retain perfect aspect and the clause's tense. Coordination and quotation
can embed both perfect profiles and retain the original auxiliary occurrence.

The mixed finite context assay selects the original atomic grammar profile
for each passage. Predicate overlaps compare lemma, tense, aspect and
negation. Subject- and object-only overlaps compare only their selected roles.

The progressive profile accepts singular `is` or `was` with optional `not`
and a native present participle. The lexical participle owns the argument
dependencies. The auxiliary retains its original occurrence in standalone
clauses, coordination, and quotation. The mixed assay compares progressive
aspect with simple and perfect aspect.

`settlePtgaeCoordinatedFiniteSignReading` reparses the original coordination,
then admits an independently authorized evidence and rule family into one
SignCraft closure. The authorization input includes both source occurrences,
their polarity and exact document bindings. The output reports each side
separately even when both sides identify the same cell. Neither an affirmative
nor a negative conjunct contributes a witness, and the pair contributes no
witness for a compound assertion.

`compilePtgaeDisjunctiveFiniteSvo` and `realizePtgaeDisjunctiveFiniteSvo`
read and write two complete finite clauses joined by one literal `or`.
The disjunction has its own AST and retains the original connective and each
clause's native role occurrences. `projectPtgaeDisjunctiveFiniteSignReading`
returns the two unwitnessed alternatives. It supplies no choice of branch or
assertion of exclusive or inclusive truth.

The future-perfect and future-progressive profiles accept `will`, optional
`not`, and `have` or `be` with its attested participle. Both auxiliary
occurrences retain document offsets through coordination and quotation. The
mixed context assay compares future aspect on predicate overlaps. SignCell
settlement retains aspect as part of the coordinate and receives testimony
through the same authority check as the other finite profiles.

`compilePtgaeReportedDisjunctiveFiniteSvo` receives a direct quotation
containing two complete finite clauses joined by `or`. It preserves the
document coordinates of the speaker, reporting verb, connective and quoted
roles. The corresponding realizer reproduces the quotation. The SignCell
projection returns two unwitnessed quoted alternatives.

Use the profile-specific context assays to require progressive, future-perfect,
or future-progressive grammar in every passage of a comparison. Predicate
overlaps include lemma, tense, polarity, and aspect. Use the mixed assay to
compare passages across profiles.
