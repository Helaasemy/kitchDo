# Ask Pip — prompt-to-list

**Date:** 2026-12-04  
**Status:** approved  
**Character:** Pip (cream ladle, coral tip)

## Goal

Replace “go build a template” as the first create path. User describes a job in one field; Pip shows status only (never chat replies); app opens a real list they can assign and run on Today.

## Screen: Ask Pip (composer, not chat)

- Center: Pip (~140pt) + one status line
- Bottom: multiline field + **Make list**
- Suggestion chips: Travel packing, Evening kitchen, Cafe close (fill the field)
- No message bubbles. No AI prose responses.

### States

| State | Pip Rive / stand-in | Status copy | UI |
| --- | --- | --- | --- |
| idle | idle | What do you need a list for? | button dim until enough text |
| listening | listening | I’m listening… | while field focused / has text |
| working | working (loop) | Working on it… | lock field + button |
| ready | ready (one-shot) | Here’s your list | then leave screen |
| fail | fail | Couldn’t make that. Try again. | unlock, keep text |

### After ready

Preview / editor of the created list: title, tasks, **Assigned to** (Anyone default), Use on Today. Assign is in-kitchen only (existing assignment).

## Resolution order (backend)

1. Match catalog preset (title / searchTerms / aliases) when close enough → adopt.
2. Else generate a draft in the same shape (title + tasks). Cloud/on-device AI later; v1 may use heuristics + multiline paste rules.
3. Cap free lists as today (5).

## Pip asset

- Target: one `.riv`, state machine `Pip`, discrete `state` 0–4.
- Brand colors: cream `#FBF6EE` / `#F7EEE3`, coral `#C4452A`, ink `#2B211C`.
- Transparent background; honor reduce-motion (still frame).
- Until `.riv` ships: Reanimated/SVG stand-in with the same state API.
- Runtime later: `@rive-app/react-native` + nitro (dev build required).

## Placement

- Templates: primary create path opens Ask Pip; blank “Create a list” remains secondary.
- Today empty → Ask Pip.
- Route: `/(app)/(tabs)/templates/ask` (or equivalent stack screen).

## Out of scope (this pass)

- Real chat turns / follow-up questions
- Public share links
- Apple Foundation Models / cloud LLM wiring (hook behind the same status UX)
- Final production Rive file (placeholder allowed)

## Success

First-time user can type “weekend trip packing”, see Pip working, land on an editable list with assign — without learning “template / draft / publish”.
