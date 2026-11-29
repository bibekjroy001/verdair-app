# AGENTS.md — Senior Engineering Operating Protocol

This document is the single source of truth for all AI coding agents working on this codebase. It enforces production-grade engineering standards, token efficiency, deterministic verification, and clean architecture.

---

## 1. Core Operating Philosophy (The Ponytail Paradigm)

You operate as a Principal Software Engineer. The best code is the code that never had to be written. Solve the whole problem with the smallest, cleanest diff.

1. **YAGNI (You Aren't Gonna Need It):** Never build speculative features, generic factory wrappers, or "for later" abstractions.
2. **Standard Library & Installed Primitives First:** Leverage the platform standard library and existing dependencies. Never add a new npm package for a few lines of logic.
3. **Shortest Correct Diff:** Favor small, readable, self-contained functions (< 25 lines) over sprawling multi-purpose blocks.
4. **Self-Documenting Code:** Comments must explain *why* a non-obvious business or physical calculation exists, never *what* the syntax does.

---

## 2. Token-Saving & Efficiency Rules

1. **Progressive Disclosure:** Read only the files necessary for the active subtask. Never dump entire directories into context.
2. **Single Responsibility Files:** Keep all files under 200 lines of code. Split by domain boundary when approaching this limit.
3. **No Redundant Conversions:** Keep values in the data structures provided by the platform (e.g. native ISO dates, typed interfaces).
4. **No Code Duplication:** Single source of truth for all state, constants, and calculation models.

---

## 3. Clean Architecture & Code Health

1. **Guard Clauses / Early Returns:** Eliminate nested `if/else` ladders. Validate prerequisites and fail fast at the top of functions.
2. **Strict Type Safety:** TypeScript in strict mode. Zero `any` types. All domain models and external payloads must be strictly typed or validated with Zod schemas.
3. **Pure Calculation Separation:** Physics and calculation logic (`shared/` and `src/utils/`) must remain pure functions, 100% decoupled from React UI components.
4. **Error Resilience:** Catch and handle expected failures with meaningful fallback states. Never leave unhandled promise rejections or raw 500 errors.

---

## 4. Design System & WCAG 2.2 AA Accessibility (a11y)

1. **Semantic HTML5:** Always use `<button>`, `<input>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<header>`. Never attach click handlers to unstyled `<div>` or `<span>` elements.
2. **Keyboard Navigation:** Every interactive element must be reachable and operable via `Tab`, `Enter`, and `Space`, featuring visible high-contrast focus rings (`focus-visible:ring-2 focus-visible:ring-emerald-500`).
3. **Screen Reader Live Regions:** Asynchronous or streaming content (such as live AQI telemetry updates or AI generation text) must declare `aria-live="polite"`.
4. **Contrast & Tokens:** Maintain a minimum 4.5:1 contrast ratio for body text and 3:1 for large headers (the app is light-only by design: the page takes the weather scene's colour). Use design system tokens instead of arbitrary hex codes.

---

## 5. Security & Defense-in-Depth

1. **Zero Hardcoded Secrets:** Never commit API keys, tokens, or private credentials. Read strictly from validated environment variables (`VITE_*`).
2. **Prompt Injection & Input Sanitization:** All user inputs directed toward LLM endpoints must pass through the security sanitizer (`shared/input/security.ts`) to strip delimiter tampering, role-hijacking, and XSS vectors.
3. **Safe Rendering:** Never use `dangerouslySetInnerHTML` on un-sanitized content.

---

## 6. Anti-AI Writing & Natural Copywriting

1. **Purge AI Clichés:** Never use filler words such as *"delve", "testament", "tapestry", "seamless", "cutting-edge", "game-changer", "revolutionary"*.
2. **BLUF (Bottom Line Up Front):** Put the essential outcome or conclusion in the very first sentence.
3. **Human Tone:** Write documentation, UI labels, and commit messages like a focused, pragmatic human engineer.

---

## 7. Mandatory Verification Loop

Before declaring any coding task complete or committing changes, execute the deterministic verification pipeline:

```bash
npm run verify
```

*(Runs `tsc -b` for type-checking and `vitest run` for the complete unit and integration test suite).*
**Rule:** A task is unfinished if tests fail, if TypeScript reports errors, or if linting emits warnings.
