import type { ProjectBlueprint } from "@/domain";
import type { GeneratedFile } from "../types";

function bullets(items: readonly string[]): string {
  return items.map((item) => `- ${item}`).join("\n");
}

export function generateUiContextFiles(
  blueprint: ProjectBlueprint,
): GeneratedFile[] {
  if (!blueprint.stack.hasUi || !blueprint.ui) {
    return [];
  }

  const { ui } = blueprint;

  const uiTokensMd = `# ${blueprint.project.name} — UI Tokens

Foundational visual primitives for **${blueprint.project.name}**. Use these tokens consistently instead of inventing ad-hoc colors, font sizes, or border radii screen by screen.

\`\`\`text
context/ui-tokens.md   → visual primitives
context/ui-rules.md    → how interfaces compose those primitives
context/ui-registry.md → reusable patterns proven in implementation
\`\`\`

---

## 1. Design Direction & Surface Restraint
${ui.designDirection}

- **Neutral-First Rule:** Keep most operational application surfaces clean and neutral (\`${ui.tokens.neutralPalette}\`), using the primary brand accent (\`${ui.tokens.primaryColor}\`) selectively for primary actions, active navigation, focus rings, and key highlights—never drenching entire screens in accent color.
- **Component Foundation:** ${ui.componentLibrary}

## 2. Color & Surface Tokens
- **Primary Brand Accent:** ${ui.tokens.primaryColor}
- **Neutral Surface Scale:** ${ui.tokens.neutralPalette}
- **Semantic / Status Accents:** ${ui.tokens.accentColor}

## 3. Typography & Operational Scale
- **Primary UI Sans:** ${ui.tokens.fontSans}
- **Monospace (IDs, code, metrics, shortcuts):** ${ui.tokens.fontMono}

| Role | Size | Weight | Line Height |
|---|---:|---:|---:|
| Caption / Metadata | 12px | 400–500 | 16px |
| Compact Operational UI | 14px | 400–500 | 20px |
| Body | 16px | 400 | 24px |
| Section Subheading | 18px | 600 | 26px |
| Page Heading | 24–28px | 600–700 | 1.2 |
| Marketing / Hero Display | 36–52px | 700 | 1.08 |

## 4. Radius & Spacing Rhythm
- **Border Radius Scale:** ${ui.tokens.radiusScale}
- Use whitespace and alignment to establish grouping before wrapping everything in nested bordered cards.
`;

  const uiRulesMd = `# ${blueprint.project.name} — UI Rules

Concise composition, interaction, responsive, and accessibility rules for **${blueprint.project.name}**. Sits above \`ponytail\` and external design skills in authority so approved UI foundations (${ui.componentLibrary}) remain consistent.

---

## 1. Screen Clarity & Reading Order
Every screen must immediately answer four questions for the user:
1. *Where am I?* (clear page/workspace context)
2. *What matters here?* (unmistakable visual hierarchy)
3. *What is the primary action?* (one clear primary CTA per view; secondary actions subordinated)
4. *What happens next?* (immediate feedback on every interaction)

Keep application shells and navigation mounted across route transitions; avoid jarring full-page reloads for local state updates.

## 2. Interaction & Required States
${bullets(ui.interactionRules)}

Never build only the "happy populated state." Every data-driven view or form must handle its applicable states cleanly:
- \`loading\` (layout-matched skeletons or non-blocking spinners—zero layout jump)
- \`empty\` (human copy explaining why it is empty + clear primary action)
- \`populated\` (clean truncation/wrapping for long names and datasets)
- \`validation / error\` (field-level actionable guidance + safe retry)
- \`permission-limited\` (graceful read-only or hidden controls backed by server-side auth)

## 3. Intentional Responsive Composition
${bullets(ui.responsiveBreakpoints)}
- Do not build mobile screens merely by squeezing multi-column desktop tables until they overflow; adapt dense actions into sheets, drawers, or concise stacked rows with >= 44px touch targets.

## 4. Accessibility
${bullets(ui.accessibilityRules)}

## 5. Pattern Reuse & Refinement Lifecycle
1. Check \`context/ui-registry.md\` before creating a new shared UI pattern.
2. Build functional features first (\`/architect\` → \`/graph\` → \`/review\`).
3. Use \`/ui-refine\` when dedicated post-functional layout/visual polish is requested.
4. Use \`/imprint\` to record a pattern in \`context/ui-registry.md\` **only after** it is implemented, reviewed, and approved.
`;

  const uiRegistryMd = `# ${blueprint.project.name} — UI Registry

> **Living Ledger — Starts Empty on Day 0 (Managed Exclusively by \`/imprint\`)**
>
> Living record of reusable UI patterns that have **actually been implemented, reviewed, and approved** in **${blueprint.project.name}**.
> Do **not** use this file to brainstorm or pre-design speculative components before code exists.

---

## How to Use
1. Before building reusable UI, check whether an active pattern below already solves the need.
2. If one exists, reuse or extend it rather than creating a competing variant.
3. If none exists, build using \`context/ui-tokens.md\` and \`context/ui-rules.md\`.
4. After implementation passes \`/review\` and receives user approval, run \`/imprint\` to record the pattern if it will be reused across multiple screens. (\`No imprint needed\` is the right answer for one-off UI.)

## What Does Not Belong Here
- Unbuilt or speculative component ideas
- One-off feature screens
- Duplicated copies of \`context/ui-tokens.md\`, \`context/ui-rules.md\`, or domain rules

## Entry Format (Used by \`/imprint\`)

\`\`\`markdown
### [Pattern Name]

**Status:** Active | Experimental | Deprecated
**Implementation:** \`path/to/Component.tsx\`
**Introduced:** [Phase or Feature]

| Property | Implementation |
|---|---|
| Surface & Border | [classes / tokens] |
| Typography & Spacing | [classes / layout] |
| Interactive States | [hover, focus, loading, empty, disabled] |
| Responsive Behavior | [desktop vs. mobile adaptation] |

**Use for:** [Where this pattern should be reused]
**Notes:** [Important accessibility or composition constraints]
\`\`\`

---

## Registered Patterns

_No patterns registered yet (Day 0 — pre-implementation). Populate via \`/imprint\` once the first reusable UI components are implemented, reviewed, and approved._
`;

  return [
    {
      path: "context/ui-tokens.md",
      content: uiTokensMd,
      kind: "ui-context",
      description:
        "Durable visual primitives, neutral-first surface hierarchy, and operational type scale.",
    },
    {
      path: "context/ui-rules.md",
      content: uiRulesMd,
      kind: "ui-context",
      description:
        "Screen reading order, required UI states, intentional mobile responsiveness, and accessibility rules.",
    },
    {
      path: "context/ui-registry.md",
      content: uiRegistryMd,
      kind: "ui-context",
      description:
        "Day-0 living UI pattern registry populated exclusively by /imprint after implementation and review.",
    },
  ];
}
