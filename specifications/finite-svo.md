# PTGAE finite SVO profile v1

The public `./finite-svo` entry uses the installed English supplier’s `./tag`
and `./realizing` exports. The existing `./direct-svo` edition continues to
check its original affirmative surface. It can also receive the new native
occurrence map when its caller supplies a provider that emits it.

## Productions

~~~ebnf
clause   = subject, SP, finite, SP, "the", SP, noun, "." ;
subject  = properName | "The", SP, noun ;
finite   = present3sg | simplePast | ("does" | "did"), SP, "not", SP, base ;
SP       = " " ;
~~~

The production’s verb inventory is `build`, `grade`, `read`, `see`, and
`write`. The native English realizer supplies the finite forms. The shared
tagging provider supplies original UTF-16 spans, settled grammar arcs and a
role frame. Both nouns require singular number evidence. A proper name must
appear in the English bundle’s reference table. The supplied noun text and
original source digest remain exact. Canonical tokens use one ASCII space
between them and one final period.

The allowed arcs are a decided positive subject and direct object for the
lexical predicate, plus the applicable determiner arcs. The current supplier
also emits subject and direct-object arcs on a do-support auxiliary, and the
negative production requires those to agree on the same source occurrences.
The predicate role refers to the lexical verb. Its auxiliary and negator have
separate source bindings.

A compilation returns `admitted`, `ambiguous`, `unparsed`, `unsupported` or
`invalid`. An admitted result has one AST. Adjuncts, reported clauses,
quotations, aspect, modals, quantifiers, indefinite objects and plural
agreement fall outside this edition. Ambiguity retains the supplier’s
alternative role bindings without choosing a finite AST. The parser does
not infer a discourse source from the optional `sourceRevision` locator.

~~~js
const reading = compilePtgaeFiniteSvo({ sourceText, sourceRevision, englishBundle });
const surface = realizePtgaeFiniteSvo(reading.readings[0], { englishBundle });
~~~

Supply the installed English package name and version, along with its
independently established Git revision, in `englishBundle`. The compiler
checks the installed name and version and the form of the commit identifier.
An optional `expectedSourceSha256` must match the original UTF-8 source.
Realization checks `compile(realize(AST))` for a unique matching typed AST.

## Context agreement and independent evidence

`./finite-context-reading` compares caller-declared bindings using SignGraph’s
exact rational cellular-sheaf extension. Every vertex has six named coordinates
for subject, predicate, object, verb, tense and negation. The default overlap
requires agreement across all six. Supply an overlap’s optional `roles` array
to select subject, predicate or object. A predicate selection includes verb,
tense and negation. The same coordinate projection applies at both endpoints.

Every alternative stays a complete tuple, and empty binding sets add no
observations. Coordinate codes are equality labels listed in `coordinateCodes`.
The edge’s `coordinates` array names the rows in its exact restriction
equations. Observation rows identify the original context ID, source digest,
alternative index and coordinate name. The original revision and binding
locators remain in that context’s receipt.

`./finite-sign-reading` builds an unwitnessed native SignCell from an admitted
clause and exact, caller-declared referent bindings. The predicate coordinate
includes the verb, tense and separately identified relation. Grammatical
polarity stays on the reading, so opposite utterances with the same referents
and tense can concern one coordinate. The grammar never adds a witness.

A trusted caller can give the settlement entry independently issued native
SignCell evidence and finite SignChain rules. The caller’s synchronous
`verifyAuthority` must inspect the immutable request and return the source
locator of its authorization. Native SignCell validation checks the witness
lanes against the declared knowledge reading. Rules require witnessed
premises and cannot fire at knowledge bottom by themselves. SignCraft
settles the resulting SignGraph site and returns the original rule proof
and witness lanes. Unsupported grammar or absent authority withholds
settlement. With no evidence and no rules, the candidate remains at knowledge
bottom. Two genuinely authorized opposing witnesses yield the native
contradictory reading. The adapter has no operational effects.

The native package tests use original authored fixtures and exercise the
English realization, exact SignGraph obstruction, native contradiction and
conditional SignChain closure under SignCraft.

## Direct quotation

`./reported-finite-svo` accepts one listed name, the literal `said,`, and one
canonical finite clause enclosed in curly double quotes. For example,
`Mary said, “The café read the book.”` carries a separate attribution AST.
It retains the full quote span, speaker and cue spans, and the embedded
clause’s digest and role spans in the original document coordinates. The
grammar reads the actual English provider’s attribution and requires a
single settled speaker relation to the reporting verb. The realizer uses
the finite realizer for the quoted clause and reproduces the prescribed
quotation punctuation. This profile leaves attribution and the quoted
proposition as grammatical candidates, with empty witness and effect lists.

## Coordination

`./coordinated-finite-svo` accepts two complete clauses separated by the
literal ` and `, with one period at the end. Each clause must independently
satisfy the finite profile. The complete document must also supply exactly
those two native role frames and their decided dependency arcs. The output
keeps left and right ASTs, the conjunction occurrence, and original document
token IDs and UTF-16 spans for both clauses. The realizer checks the resulting
full-source roundtrip. Shared-subject reduction, other conjunctions, and more
than two clauses fall outside this profile.

`projectPtgaeCoordinatedFiniteSignReading` in `./finite-sign-reading` takes
one exact role-to-referent binding record for each conjunct and its binding
source locator. It yields two occurrence-labeled, unwitnessed SignCell
candidates. Equal coordinates can occur twice. The conjunction and individual
grammatical polarities add no witnesses, evidence, or executable effects.

## SignCell projection of direct quotation

`projectPtgaeReportedFiniteSignReading` in `./finite-sign-reading`
takes explicit subject, predicate and object referents for the embedded
clause. Each binding must use the occurrence span in the original reporting
document. The output carries the complete attribution and quoted-source
receipts, plus an unwitnessed coordinate for the quoted proposition.
The speaker's name supplies no embedded referent, source authorization
or witness. A directly stated clause and a quoted clause can concern the same
coordinate when their separately supplied referents, verb and tense agree.

## Future with will

The `./finite-svo` export also offers a distinct `ptgae.future-finite-svo.v1`
profile through `compilePtgaeFutureFiniteSvo` and `realizePtgaeFutureFiniteSvo`.
It accepts the same noun phrases and five lexical predicates with `will` or
`will not` followed by the verb's base form. Native dependency and role
observations must match both the auxiliary and lexical positions. Canonical
realization checks the base form, including spellings such as `read` that
can occur in other tense constructions. Other modals, questions and perfect
aspect fall outside this production.

`projectPtgaeFutureFiniteSignReading` in `./finite-sign-reading` uses the
future tense in its unwitnessed SignCell coordinate. Affirmative and negative
utterances can concern the same future coordinate. This profile makes no
prediction, promise or evidence claim.

A definite subject in the right conjunct can begin with lowercase `the`.
The coordination AST retains that spelling for realization. The original
capitalized variant still round-trips. Both spellings require the native
determiner occurrence and the same decided role and dependency checks.

The reported coordination profile admits one directly quoted coordination
under the existing `said` frame. Both conjuncts and their conjunction must
rebind to the report's native document occurrences. Its Sign projection
returns two unwitnessed quoted propositions with document offsets. The
speaker's attribution stays in the grammar receipt.
