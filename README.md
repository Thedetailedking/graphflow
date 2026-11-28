<p align="left">
  <img src="assets/icon.svg" width="56" height="56" alt="GraphFlow logo">
</p>

# GraphFlow — AI-Powered Development Workflow Generator

An **open-source, login-free, Bring-Your-Own-Key (BYOK) web application** that transforms any project specification—from a rough 1-paragraph idea to a full `.docx` / `.pdf` / `.md` PRD—into a **complete, interconnected Graph Engineering development setup** ready to open in **T3 Code, Codex, Antigravity, or Claude Code**.

---

## Why GraphFlow Exists

Coding agents ship code fast—but without coherent project context, explicit boundaries, and independent verification, they quickly create drifted rules, duplicated skills, and unverified progress claims.

Instead of forcing every builder to become an expert in context engineering and multi-skill orchestration manually, **GraphFlow** synthesizes one canonical `ProjectBlueprint` from your specification and deterministically renders a self-verifying project folder tailored to your app, stack, and experience level.

---

## Key Features

- **Adaptive Builder Profiles:** Tailors both the web app and the generated `AGENTS.md` / skills to *First-Time Builders* (Plain-English Teaching Rule), *Intermediate Developers*, or *Experienced Engineers*.
- **Zero-Friction, Zero-Database BYOK:** Supports **Google Gemini** (free API key via Google AI Studio, accompanied by an inline 60-second guide), **OpenAI**, and **Anthropic**. Keys stay strictly in browser `sessionStorage` and are never stored or logged.
- **Flexible Spec Input:** Paste text directly, try 3 built-in sample specs, or drag-and-drop `.docx`, `.pdf`, `.md`, or `.txt` files.
- **Bounded Clickable Clarification Cards:** Asks at most 1–2 short rounds of clickable choice cards with plain-English *"Why this matters"* notes and a 1-click **"Accept all recommendations & generate"** fast track.
- **Hybrid Blueprint Engine + Static Validator:**
  - **Stage A:** Structured `ProjectBlueprint` JSON validated by Zod.
  - **Stage B:** Deterministic TypeScript templates render `START-HERE.md`, `AGENTS.md`, `CLAUDE.md` (`@AGENTS.md` pointer), `context/*`, `.agents/skills/*`, and `.claude/skills/*`.
  - **Stage C:** Static validator checks every local file cross-reference, skill directory, Claude/T3 mirror, UI consistency rule, and stack contradiction before export.
- **Compulsory Zero-Credit Graphify + Ponytail Discipline:**
  - `START-HERE.md` includes a **single copy-paste Agent Bootstrap Prompt** so the user's coding agent installs `safishamsi/graphify` and `DietrichGebert/ponytail` automatically, uses zero-credit local AST updates (`graphify update .`), and gates `context/progress-tracker.md` on `graphify query` + fresh-context `/review` (with an Anti-Falsification audit).

---

## Local Development

```bash
# Install dependencies
pnpm install

# Start development server
pnpm dev

# Run verification suite
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

Open `http://localhost:3000` in your browser. You can click **Preview Sample Workspace** immediately without an API key, or paste a free Google Gemini API key in Step 1 to generate custom workflows from your own specs.
