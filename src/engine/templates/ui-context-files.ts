import { resolveStackSurface, type ProjectBlueprint } from "@/domain";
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
  const surface = resolveStackSurface(blueprint.stack);
  const inspirationBlock =
    ui.inspirationSources && ui.inspirationSources.length > 0
      ? `\n## 5. Reference Inspiration & Style Sources\n${bullets(ui.inspirationSources)}\n\n> **Deep Craft Mandate:** When building or updating foundational UI, run \`/design-system\` against the inspiration sources above so **${blueprint.project.name}** captures all 8 craft layers (dual-theme contrast, custom non-native controls, persistent-shell skeletons, fluid motion curves, platform ergonomics, typography rhythm, complete states, and originality)—not just hex colors.\n`
      : "";

  const mobileErgonomicsRule =
    surface === "desktop"
      ? "- Design native-feeling desktop window chrome, keyboard-first navigation (`Escape`, arrow keys, command shortcuts), resizable split panes, and crisp focus rings."
      : "- On mobile viewports, use fixed bottom navigation bars, bottom sheets, or custom popover menus (`>= 44px` touch targets and `>= 16px` input font size on mobile to prevent iOS auto-zoom) rather than squeezing multi-item desktop top navbars.";

  const uiTokensMd = `# ${blueprint.project.name} — UI Tokens

Foundational visual primitives for **${blueprint.project.name}**. Reference this single token source across screens so colors, contrast ratios, radii, and type scales stay unified.

\`\`\`text
context/ui-tokens.md   → visual primitives & dual-theme contrast
context/ui-rules.md    → zero-native-control rules, skeleton choreography & motion
context/ui-registry.md → reusable patterns proven in implementation
\`\`\`

---

## 1. Design Direction & Dual-Theme Contrast
${ui.designDirection}

- **Neutral-First Rule:** Keep operational surfaces clean and stepped (\`${ui.tokens.neutralPalette}\`), using the primary brand accent (\`${ui.tokens.primaryColor}\`) selectively for primary CTAs, active navigation, focus rings, and key status highlights.
- **High-Contrast Light & Dark Modes:** If supporting both dark and light themes, step the canvas background clearly apart from elevated card and popover surfaces, double border/input opacity in light mode, and maintain WCAG AA+ contrast on secondary/muted copy.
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
- Establish visual grouping with whitespace and alignment first before adding nested card borders.${inspirationBlock}`;

  const uiRulesMd = `# ${blueprint.project.name} — UI Rules

Mandatory composition, custom-control, loading-choreography, motion, and responsive rules for **${blueprint.project.name}**. Sits above \`ponytail\` and external design skills in authority so approved UI foundations (${ui.componentLibrary}) stay consistent.

---

## 1. Screen Clarity & Reading Order
Every screen must immediately answer four questions:
1. *Where am I?* (clear workspace context without redundant breadcrumb clutter)
2. *What matters here?* (unmistakable visual hierarchy)
3. *What is the primary action?* (one clear primary CTA per view; secondary actions subordinated)
4. *What happens next?* (immediate \`<16ms\` visual feedback on every tap or click)

## 2. Custom Design-System Controls (Zero Browser/OS Defaults)
Build every interactive control to match \`context/ui-tokens.md\`:
- Replace native \`<select>\` / \`<option>\` dropdowns with custom accessible popover/sheet select components supporting keyboard \`Escape\`, outside-click close, and active checkmarks.
- Replace raw browser checkboxes, radios, \`type="search"\` clear widgets, and \`window.alert()\`/\`confirm()\` dialogs with themed design-system components.
- Set \`color-scheme\` per theme and style slim, unobtrusive scrollbars matching \`--border\`.

## 3. Loading Choreography, Skeletons & Fluid Motion
- **Persistent App Shell:** Keep already-mounted top headers and bottom navigation bars solid across route switches—**only** skeletonize the dynamic content region that is actually loading.
- **Layout-Accurate Shimmer Skeletons:** Match each route's real card/list/editor geometry so transitions happen with zero layout shift.
- **Fluid Motion Curves:** Use crisp entrance/press transitions (e.g., \`cubic-bezier(0.22, 1, 0.36, 1)\`, \`active:scale-[0.98]\`, route progress indicator) and honor \`prefers-reduced-motion: reduce\`.

## 4. Required Interactive States
${bullets(ui.interactionRules)}

Every data-driven view or form must implement:
- \`loading\` (layout-matched shimmer skeletons or inline pending indicators)
- \`empty\` (plain-language explanation + single primary CTA)
- \`populated\` (clean truncation/wrapping for long titles, emails, and paths)
- \`validation / error\` (field-level actionable guidance + safe retry)
- \`permission-limited\` (graceful read-only or hidden controls backed by server-side auth)

## 5. Platform-True Responsive Ergonomics & Accessibility
${bullets(ui.responsiveBreakpoints)}
${mobileErgonomicsRule}
${bullets(ui.accessibilityRules)}

## 6. Reference Inspiration & Refinement Lifecycle
1. When the user provides inspiration URLs or brand references, run \`/design-system\` to codify tokens, custom controls, skeleton choreography, and motion before scaling screens.
2. Check \`context/ui-registry.md\` before creating a new shared UI primitive.
3. Build functional features first (\`/architect\` → \`/graph\` → \`/review\`), use \`/ui-refine\` for dedicated 5-pass polish, and record proven reusable patterns via \`/imprint\`.
`;

  const uiRegistryMd = `# ${blueprint.project.name} — UI Registry

> **Living Ledger — Starts Empty on Day 0 (Managed Exclusively by \`/imprint\`)**
>
> Living record of reusable UI patterns that have **actually been implemented, reviewed, and approved** in **${blueprint.project.name}**.
> Keep unbuilt or speculative component ideas out of this file.

---

## How to Use
1. Check whether an active pattern below already solves your UI need before creating a new shared component.
2. Reuse or extend existing registered patterns rather than introducing competing variants.
3. Build new components from \`context/ui-tokens.md\` and \`context/ui-rules.md\`.
4. Run \`/imprint\` after implementation passes \`/review\` and user approval if the component is reused across multiple screens (\`No imprint needed\` for one-off screens).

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
        "Durable visual primitives, dual-theme contrast hierarchy, operational type scale, and inspiration sources.",
    },
    {
      path: "context/ui-rules.md",
      content: uiRulesMd,
      kind: "ui-context",
      description:
        "Zero-native-control mandate, persistent-shell skeletons, fluid motion, mobile ergonomics, and UI states.",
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
