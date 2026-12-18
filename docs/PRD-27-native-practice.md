# PRD 27 — optional native practice

Protected native originals and shared topic evidence now offer a capability-gated private practice sheet. It binds the same web-created attempt IDs to current-account scoped APIs and reuses existing QuestionOptions, progress and completed-only solution controls. Generation, resume, save, final submit and private server results are separate from personal quiz sheets. Keys are never shown before server completion. Processing-disabled, locked, expired/offline and failed generation states do not block originals.

Locked users can choose the existing subscriptions screen; no new SDK or price. Focus/checkout return/account changes refresh capability and eligibility; background/navigation closes the private sheet. Source/period failures clear attempt state and caches. The same failure cleanup was added to the web player with a regression test. Payment cancellation leaves originals accessible through their existing reader entry; no payment action is required to read.

Validation: native typecheck and fourteen offline tests passed; web typecheck and 49 tests passed. New native bindings prove web attempt resume/current credentials and ID/option-only submissions, complementing API period/privacy/idempotency tests. Real Android/iOS paid/expired/offline flows, signed binaries and actual checkout cancellation remain unverified; exports recorded in final handoff. No personal quiz/billing changes, schema/provider/application data operations. Recovery: disable paidPractice and retain personal readers and attempts.

Final PRD 29 verification: all fourteen native tests and full typecheck passed; offline Expo Android and iOS JavaScript/Hermes exports succeeded. This does not establish native binary or real-device readiness. Private original transfers and new practice data remain protected by disabled rollout and source/period checks. No new dependency or lockfile change in PRD 21–29.

Final compatibility guard: unknown capability versions fail closed before native catalogue or practice features are enabled. All fifteen native tests passed after this guard.
