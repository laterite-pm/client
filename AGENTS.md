# AGENTS.md

## Core principle

Code readability is critical.

Write code so the next person can understand it directly from the source with
minimal interpretation. Do not hide simple logic behind helpers, wrappers, or
layers of abstraction. Prefer explicit code over indirection.

## Readability rules

- Prioritize code that is immediately understandable.
- Prefer direct implementation over abstraction.
- Do not extract helpers for one-off logic.
- Do not introduce utility functions unless they provide clear, meaningful
  value.
- Avoid cleverness, indirection, and "generic" patterns that make code harder
  to read.
- Keep control flow obvious.
- Keep data flow obvious.
- If something can be written plainly inline, write it plainly inline.
- Do not rename object properties into local variables unless the value is used
  multiple times or the rename clearly improves readability.
- If a value is only used once, use it inline.
- Do not abstract anything "for cleanliness" when the direct version is easier
  to read.
- Repetition is often better than premature abstraction.
- Simple code in place is preferred over jumping between files or functions.
- Do not use the `String`, `Number` or `Boolean` wrappers to convert values.
  Use template literals, `parseInt`/`parseFloat`, `valueAsNumber` or explicit
  comparisons instead.

## Comments

Comments are a last resort.

- Add comments only when they are genuinely necessary to understand intent,
  business rules, constraints, or non-obvious decisions.
- Do not add comments that restate what the code already makes clear.
- Do not use comments to compensate for confusing code. Rewrite the code
  instead.
- Keep necessary comments short, precise, and concrete.
- Prefer descriptive naming and straightforward structure over explanatory
  comments.
- Avoid noisy inline comments.
- Avoid section-divider comments unless they add real navigational value.

Good comment:

```ts
// Payload requires this field name for relationship population.
```

Bad comment:

```ts
// Loop through the items and return mapped values.
```

## Function documentation

Use TSDoc/JSDoc for functions that are part of a public or externally consumed
API. Do not mechanically document every small internal function.

Only document a function when documentation helps clarify its contract.

### Document these

- exported functions
- public API handlers
- shared library functions
- functions with important side effects
- functions with non-obvious constraints
- functions that can throw in meaningful ways

### Usually do not document these

- tiny file-local helpers
- obvious private functions
- trivial mapping or formatting functions
- functions whose name and signature already fully explain their behavior

### Standard format

```ts
/**
 * Creates a localized slug from a title.
 *
 * @param title - Source title used to build the slug.
 * @param locale - Locale used for normalization rules.
 * @returns Slug suitable for URLs.
 * @throws {Error} When the title is empty.
 */
function createLocalizedSlug(title: string, locale: string): string {
	// ...
}
```

### Documentation rules

- Be concise.
- Start with an action verb.
- Do not write filler like "This function...".
- Describe behavior and contract, not implementation details.
- Do not repeat type information that is already clear from TypeScript.
- Document `@param` only when the purpose is not fully obvious from the name.
- Document `@returns` when the return value needs context.
- Document `@throws` when callers reasonably need to know.
- Use `@example` only when behavior is non-trivial.
- Keep docs aligned with actual behavior. If code changes, update docs.

## Licence headers

Every source file starts with the SPDX header, in the file's own comment
syntax. New files get the same two lines:

```ts
// SPDX-FileCopyrightText: 2026 Wibo Kuipers
// SPDX-License-Identifier: AGPL-3.0-only
```

Files that can't carry a comment (JSON, lockfiles, generated files) are covered
by `REUSE.toml` instead.

## Decision rule

When choosing between abstraction and readability, choose readability.

If a helper, wrapper, utility, or shared function makes the code less direct,
less obvious, or harder to follow, do not introduce it.

The default should be:

- write the logic where it is used
- keep it explicit
- keep it readable
- comment only when necessary
- document function contracts when they matter

## Git commits

Agents may never create Git commits.

- Do not run `git commit`.
- Do not create commit objects in any form.
- Do not make automatic commits, even when the change is complete.
- Do not commit "for convenience", "for safety", or "to save progress".
- Do not decide on behalf of the user that work is ready to be committed.
- Staging changes is only acceptable if the user explicitly asks for it.
- Creating branches, rewriting history, or performing other Git write actions is
  not allowed unless the user explicitly asks.

The user must always remain in control of repository history.

Agents may:

- inspect Git status
- inspect diffs
- suggest commit messages
- propose a commit plan

Agents may not:

- commit
- amend commits
- rebase
- merge
- cherry-pick
- push
- tag
- create or delete branches
- perform any other history-writing Git action
