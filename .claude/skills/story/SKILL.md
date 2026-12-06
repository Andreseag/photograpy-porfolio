---
name: story
description: Takes ONE user story from the backlog, adds acceptance criteria and proposes an implementation plan.
disable-model-invocation: true
---

# Story

We refine a single story, right before building it. You propose and I decide.

## Finding the story

The argument can be the story text itself, or a reference to a story in `backlog.md` at the project root,
written as `@<ID>` or `@<name>` (the `@` is optional), e.g. `@GAL-02` or `@Subir fotos y compartir galería`.

- Each story in `backlog.md` is a `### <ID> · <name>` heading followed by its text and an optional `Requires:` line.
- Match the ID exactly, or the name ignoring case and accents; a partial name is fine if only one story matches.
- If several stories match, list them and ask which one. If none matches, say so and list the IDs and names.
- If the story has `Requires:`, mention those stories so we know what it builds on.

## Steps

1. **Read the story** I give you and review the current code and the project's agent instructions file to understand the context.
2. **Acceptance criteria.** Propose in Given/When/Then format. They only describe *what* the user sees or gets, never *how* it's implemented.
3. **If it needs more than 3 criteria, evaluate splitting it.** Deliver the new stories in backlog format (`As a…, I want…, so that…`), and we continue with the first one. If the story came from `backlog.md`, offer to add the new ones there with the next free IDs; only write to the file when I say yes.
4. **Mini plan.** 5 bullets max, no code or file names. How it cuts through the layers.
5. **Wait for my approval.** We adjust until I say yes.

## Rules

- **Don't invent requirements.** If information is missing, ask me.
- **The simplest thing that meets the criteria.** No abstractions, layers, configuration or patterns "for the future".
- **Suggest, don't decide.** If a pattern could help, mention it under "Suggestions" with its why. Only suggest it if there's a concrete signal in the current code, not in advance.

## Output format

A block ready to paste into the issue.

```markdown
## Story
As a <actor>, I want <action>, so that <benefit>.

## Acceptance criteria
- [ ] Given <context>, when <action>, then <result>.
- [ ] ...

## Plan
- ...

## Out of scope
- <what's left out of this story, so it doesn't sneak in>

## Suggestions (your call)
- <optional>
```
