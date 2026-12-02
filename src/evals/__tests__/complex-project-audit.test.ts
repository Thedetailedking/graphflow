import { MockLanguageModelV1 } from "ai/test";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import {
  analyzeSpecification,
  generateProjectBlueprint,
  tweakProjectBlueprint,
} from "@/ai";
import type { ClarificationRound, ProjectBlueprint } from "@/domain";
import { packageBundleAsZip } from "@/export";

function mockJsonModel(payload: unknown): MockLanguageModelV1 {
  return new MockLanguageModelV1({
    defaultObjectGenerationMode: "json",
    doGenerate: async () => ({
      rawCall: { rawPrompt: null, rawSettings: {} },
      finishReason: "stop",
      usage: { promptTokens: 520, completionTokens: 1400 },
      text: JSON.stringify(payload),
    }),
  });
}

describe("Complex Multi-Tenant Enterprise Project Stress-Test (REGI-Grade Audit)", () => {
  it("generates a cohesive, connected, multi-branch Hospital SaaS setup with Day-0 living ledgers and full skill invariants", async () => {
    const complexHospitalSpec = `
# MedCore Multi-Branch Hospital & Pharmacy Operating System

## Complex Domain Requirements
- Multi-tenant organization hierarchy: Hospital Group -> Campus/Branch -> Department/Ward.
- Roles: Group SuperAdmin, Branch Medical Director, Doctor, Triage Nurse, Pharmacist, Cashier, and Patient Portal user.
- Strict branch-level & confidential medical chart isolation (user_id alone never grants access across branches; confidential psychiatric/HIV notes require explicit care-team clearance).
- Offline-resilient Triage Kiosk queue + Real-time Doctor Consultation room board.
- Split Billing: Corporate HMO insurance pre-authorization vs. Patient out-of-pocket Paystack checkout + Pharmacy inventory stock deduction with idempotency.
- Outbound notifications: Transactional OTP/receipts via Resend; appointment SMS reminders via Termii.
`;

    // Round 1 -> Round 2 bounded clarification simulation
    const round1Fixture: ClarificationRound = {
      roundNumber: 1,
      summary: "Identified multi-branch tenancy, confidential records, and split HMO/Paystack billing.",
      detectedDecisions: [
        "Paystack for patient checkout",
        "Resend for transactional email & Termii for SMS",
      ],
      questions: [
        {
          id: "backend-platform",
          topic: "Backend & RLS",
          question: "Which Postgres platform should enforce multi-branch Row Level Security?",
          whyItMatters: "Controls how branch_id and confidential chart policies are enforced.",
          options: [
            {
              id: "insforge",
              label: "InsForge (Recommended)",
              description: "Postgres + RLS + Auth + Edge Functions + Realtime.",
              recommended: true,
            },
            {
              id: "supabase",
              label: "Supabase",
              description: "Managed Postgres with RLS and Realtime.",
              recommended: false,
            },
          ],
          allowCustomInput: true,
        },
      ],
    };

    const round2Fixture: ClarificationRound = {
      roundNumber: 2,
      summary: "One final check on offline triage conflict resolution.",
      detectedDecisions: ["InsForge selected for Postgres + RLS"],
      questions: [
        {
          id: "offline-sync",
          topic: "Offline Triage Sync",
          question: "How should offline triage check-ins reconcile when connectivity returns?",
          whyItMatters: "Prevents duplicate patient queue tickets when a kiosk reconnects.",
          options: [
            {
              id: "idempotent-append",
              label: "Client UUID idempotency key + chronological append (Recommended)",
              description: "Zero lost triage vitals and zero duplicate queue entries.",
              recommended: true,
            },
            {
              id: "online-only",
              label: "Require live connection for triage",
              description: "Simpler v1, no offline queue.",
              recommended: false,
            },
          ],
          allowCustomInput: false,
        },
      ],
    };

    const r1 = await analyzeSpecification({
      modelOverride: mockJsonModel(round1Fixture),
      specText: complexHospitalSpec,
      builderProfile: "experienced",
      agentTargets: ["t3-code", "codex", "antigravity", "claude-code"],
      roundNumber: 1,
    });

    const r2 = await analyzeSpecification({
      modelOverride: mockJsonModel(round2Fixture),
      specText: complexHospitalSpec,
      builderProfile: "experienced",
      agentTargets: ["t3-code", "codex", "antigravity", "claude-code"],
      roundNumber: 2,
      previousAnswers: [
        {
          questionId: r1.questions[0]!.id,
          topic: r1.questions[0]!.topic,
          question: r1.questions[0]!.question,
          selectedOptionLabel: "InsForge (Recommended)",
        },
      ],
    });
    expect(r2.roundNumber).toBe(2);

    // Rich canonical blueprint for complex multi-branch hospital system
    const complexBlueprint: ProjectBlueprint = {
      schemaVersion: "1.0",
      project: {
        name: "MedCore Hospital OS",
        slug: "medcore-hospital-os",
        tagline: "Multi-branch clinical, pharmacy, and split-billing operating system",
        overview:
          "Unified modular-monolith hospital platform supporting Hospital Group -> Branch -> Ward hierarchy, confidential clinical charting, pharmacy stock ledger, and HMO/Paystack billing.",
        problemStatement:
          "Eliminate fragmented clinic spreadsheets, prevent cross-branch chart leaks, and guarantee idempotent billing and pharmacy dispensing.",
        targetUsers: [
          {
            role: "Doctor & Triage Nurse",
            description: "Clinical staff managing vitals, consultations, and prescriptions",
            primaryGoals: ["Zero-latency queue board", "Confidential chart safety"],
          },
          {
            role: "Pharmacist & Cashier",
            description: "Dispensing and billing operators",
            primaryGoals: ["Atomic stock deduction", "Split HMO + Paystack settlement"],
          },
        ],
        coreWorkflows: [
          {
            name: "Offline-Safe Triage to Consultation to Pharmacy Dispense",
            trigger: "Patient arrives at branch triage kiosk",
            steps: [
              "Record vitals with client idempotency UUID",
              "Doctor records diagnosis and signed prescription",
              "Cashier settles HMO + Paystack co-pay",
              "Pharmacist dispenses medication and decrements branch batch stock",
            ],
            outcome: "Audited clinical visit with reconciled billing and inventory",
            edgeCases: [
              "Kiosk reconnects twice with identical triage UUID — server deduplicates without creating two queue tickets",
              "Two pharmacists dispense the final batch unit simultaneously — atomic DB lock rejects the second dispense cleanly",
            ],
            acceptanceChecks: [
              "Duplicate triage UUID replay returns existing ticket ID with HTTP 200",
              "Cross-branch doctor query for another branch's confidential note returns 0 rows",
            ],
          },
        ],
        businessRules: [
          "Confidential psychiatric/HIV notes require explicit care.confidential role clearance in addition to branch membership.",
          "All monetary amounts are stored in integer minor units (kobo) — never floating-point numbers.",
        ],
        assumptionsAndUnknowns: [
          "Assumes each hospital branch operates in a single currency (NGN) in v1.",
        ],
        inScope: [
          "Hospital Group -> Branch -> Ward RBAC & RLS",
          "Confidential clinical notes clearance",
          "Split HMO + Paystack billing ledger",
          "Idempotent offline triage check-in queue",
        ],
        nonGoals: ["DICOM radiology PACS viewer in v1"],
      },
      builderProfile: "experienced",
      agentTargets: ["t3-code", "codex", "antigravity", "claude-code"],
      stack: {
        presetId: "nextjs-insforge",
        hasUi: true,
        language: "TypeScript (strict)",
        framework: "Next.js (App Router)",
        styling: "Tailwind CSS + shadcn/ui",
        database: "InsForge (PostgreSQL + RLS + RPCs)",
        auth: "InsForge Auth with branch-scoped RBAC",
        deployment: "Vercel + InsForge",
        additionalServices: ["Paystack", "Resend", "Termii"],
        packages: [
          { name: "next", purpose: "App Router & Server Actions" },
          { name: "@insforge/sdk", purpose: "Database, Auth, Realtime & Edge Functions" },
          { name: "zod", purpose: "Boundary schema validation" },
        ],
      },
      architecture: {
        summary:
          "Modular monolith with server-enforced Hospital -> Branch -> Ward scope and isolated provider adapters for Paystack, Resend, and Termii.",
        architecturalStyle: "Modular monolith with strict domain modules",
        workspaceAndAuthModel:
          "Authenticated User -> Active Hospital Org -> Active Branch / Ward Scope -> Role & Confidential Chart Clearance -> SECURITY DEFINER RPC / RLS check (`user_id` alone never grants clinical access).",
        folderStructure: [
          "src/app/ — Thin App Router routes, persistent clinical shell, and webhook handlers",
          "src/features/ — Clinical, triage, pharmacy, billing, and authorization modules",
          "src/services/ — Provider adapters (insforge, paystack, resend, termii)",
          "migrations/ — Idempotent SQL schema, RLS policies, and transactional RPCs",
        ],
        systemBoundaries: [
          {
            name: "Clinical & Charting Domain",
            responsibility: "Triage vitals, encounters, confidential note clearance",
            ownsData: ["encounters", "clinical_notes", "triage_tickets"],
            forbiddenDependencies: ["Direct Paystack/Termii SDK calls", "UI components"],
          },
          {
            name: "Billing & Pharmacy Ledger",
            responsibility: "Split HMO/Paystack invoices and atomic batch stock deduction",
            ownsData: ["invoices", "payment_intents", "pharmacy_stock_ledger"],
            forbiddenDependencies: ["Unauthenticated client mutations"],
          },
        ],
        dataModelEntities: [
          {
            name: "Encounter",
            description: "Branch-scoped patient visit lifecycle",
            keyFields: ["id", "org_id", "branch_id", "patient_id", "is_confidential", "status"],
            ownershipRule: "Scoped to active branch_id; confidential notes require care.confidential permission",
          },
        ],
        securityInvariants: [
          "Cross-organization or cross-branch clinical data leakage is a Critical blocker.",
          "Paystack webhooks verify HMAC signatures and process idempotently before crediting invoices.",
          "Pharmacy stock decrements execute inside atomic database transactions to prevent negative stock.",
        ],
        externalIntegrations: [
          {
            name: "Paystack",
            purpose: "Patient co-pay checkout & signed webhook settlement",
            adapterBoundary: "src/services/billing/paystack-adapter.ts",
          },
          {
            name: "Resend",
            purpose: "Transactional receipts and staff invitations",
            adapterBoundary: "src/services/email/resend-adapter.ts",
          },
          {
            name: "Termii",
            purpose: "Appointment SMS reminders",
            adapterBoundary: "src/services/sms/termii-adapter.ts",
          },
        ],
      },
      buildPlan: {
        phases: [
          {
            id: "phase-1",
            title: "Foundation, Multi-Branch Auth & Graphify Bootstrap",
            dependsOn: [],
            goal: "Scaffold Next.js + InsForge workspace, org/branch RBAC, and initial zero-credit Graphify AST index.",
            deliverables: [
              "App Router persistent shell & InsForge session resolver",
              "Org/Branch schema + RLS + initial Vitest suite",
              "Initial `graphify update .` AST index",
            ],
            acceptanceChecks: [
              "Session resolver enforces active org_id and branch_id",
              "graphify-out/graph.json exists after scaffold",
            ],
            verificationGate: "pnpm tsc --noEmit, pnpm test, pnpm build pass and graphify-out/graph.json exists.",
          },
          {
            id: "phase-2",
            title: "Offline-Safe Triage & Confidential Clinical Charting",
            dependsOn: ["phase-1"],
            goal: "Deliver idempotent triage queue and confidential encounter charting.",
            deliverables: ["Triage UUID sync endpoint", "Encounter & confidential RLS policies"],
            acceptanceChecks: [
              "Duplicate triage UUID sync creates zero duplicate tickets",
              "Confidential notes return 0 rows without care.confidential permission",
            ],
            verificationGate: "Cross-branch & confidentiality integration tests pass /review with 0 issues.",
          },
          {
            id: "phase-3",
            title: "Split HMO/Paystack Billing & Atomic Pharmacy Stock",
            dependsOn: ["phase-2"],
            goal: "Deliver idempotent webhook settlement and atomic stock dispensing.",
            deliverables: ["Paystack adapter + HMAC webhook", "Atomic pharmacy dispense RPC"],
            acceptanceChecks: [
              "Replayed Paystack webhook does not double-credit invoice",
              "Concurrent pharmacy dispense never produces negative stock",
            ],
            verificationGate: "Concurrent stock & replay webhook tests pass /review.",
          },
        ],
      },
      codeStandards: {
        namingConventions: ["kebab-case folders, PascalCase React components, domain-explicit identifiers"],
        typingAndValidationRules: ["Strict TypeScript, Zod schemas on every Server Action and webhook"],
        errorHandlingRules: ["Structured domain errors; never leak clinical PII or SQL errors"],
        testingRules: ["Integration tests for branch isolation, confidentiality, and webhook idempotency"],
        definitionOfDone: [
          "All verification commands pass",
          "graphify update . executed",
          "Fresh-context /review returns PASS before updating context/progress-tracker.md",
        ],
        verificationCommands: {
          install: "pnpm install",
          dev: "pnpm dev",
          typecheck: "pnpm tsc --noEmit",
          lint: "pnpm lint",
          test: "pnpm test",
          build: "pnpm build",
        },
      },
      ui: {
        designDirection: "Calm, high-clarity clinical workspace inspired by Notion restraint",
        componentLibrary: "Tailwind CSS + shadcn/ui",
        tokens: {
          primaryColor: "Calm clinical teal-emerald (#2F855A)",
          neutralPalette: "Clean neutral slate surfaces",
          accentColor: "Semantic triage urgency badges (emerald, amber, rose)",
          fontSans: "Geist Sans",
          fontMono: "Geist Mono",
          radiusScale: "0.75rem cards, 0.5rem controls",
        },
        interactionRules: [
          "Zero frozen screens: instant layout-matched skeletons on route switches",
          "Explicit confirmation modal on prescription sign-off and stock write-offs",
        ],
        responsiveBreakpoints: [
          "Desktop multi-pane consultation board (1280px+); tablet/mobile triage kiosk (>= 44px targets)",
        ],
        accessibilityRules: ["WCAG AA contrast and full keyboard navigation across forms and queues"],
      },
      workflowConfig: {
        graphifyMode: "ast-zero-credit",
        requireFreshSubagentReview: true,
        requireAntiFalsificationAudit: true,
        sharedContentionPaths: [
          "migrations/ SQL schema & RLS policies",
          "src/features/authorization/branch-session.ts",
          "src/app/app/layout.tsx clinical shell",
        ],
        domainRiskChecks: [
          {
            area: "Confidential Chart & Branch RLS",
            failureMode: "Cross-branch or unauthorized staff reading confidential clinical notes",
            requiredCheck: "Run integration tests verifying zero-row RLS isolation across branches and roles.",
          },
          {
            area: "Atomic Pharmacy Stock & Split Billing",
            failureMode: "Race condition allowing negative stock or duplicate Paystack webhook credit",
            requiredCheck: "Verify transactional row locking on stock dispense and HMAC + idempotency key on webhooks.",
          },
        ],
        companionSkills: [
          {
            id: "graphify",
            name: "Graphify",
            installCommand: "npx skills add safishamsi/graphify",
            purpose: "Zero-credit local AST codebase graph",
            required: true,
          },
          {
            id: "ponytail",
            name: "Ponytail",
            installCommand: "npx skills add DietrichGebert/ponytail",
            purpose: "Anti-bloat minimalist code discipline",
            required: true,
          },
        ],
      },
      gitignoreExtras: ["node_modules/", ".next/", ".insforge/"],
    };

    const generated = await generateProjectBlueprint({
      modelOverride: mockJsonModel(complexBlueprint),
      specText: complexHospitalSpec,
      builderProfile: "experienced",
      agentTargets: ["t3-code", "codex", "antigravity", "claude-code"],
      clarificationAnswers: [],
    });

    expect(generated.validation.valid).toBe(true);
    expect(generated.validation.errorCount).toBe(0);
    expect(generated.validation.passedChecks.length).toBeGreaterThanOrEqual(6);

    // Verify Living Ledgers vs Durable Context files
    const byPath = new Map(generated.bundle.files.map((f) => [f.path, f.content]));

    // 1. Living ledgers start clean on Day 0 (not pre-stuffed with fake data)
    expect(byPath.get("context/ui-registry.md")).toContain(
      "No patterns registered yet (Day 0",
    );
    expect(byPath.get("context/progress-tracker.md")).toContain(
      "Day 0 — Workflow Initialized (Pre-Implementation)",
    );
    expect(byPath.get("context/lessons.md")).toContain(
      "No lessons recorded yet (Day 0",
    );
    expect(byPath.get("memory.md")).toContain("Day 0 (Initialized");
    expect(byPath.get("memory.md")).not.toContain("Paystack"); // memory.md does not duplicate architecture!

    // 2. /graph is the front-door entry spine in START-HERE.md and AGENTS.md
    expect(byPath.get("START-HERE.md")).toContain("enter `/graph` for **Phase 1**");
    expect(byPath.get("AGENTS.md")).toContain(
      "`/graph` is the primary entry point for development",
    );

    // 3. Dynamically scaled context files preserve rich domain rules, edge cases & acceptance checks
    expect(byPath.get("context/project-overview.md")).toContain(
      "integer minor units (kobo)",
    );
    expect(byPath.get("context/project-overview.md")).toContain(
      "Two pharmacists dispense the final batch unit simultaneously",
    );
    expect(byPath.get("context/architecture.md")).toContain(
      "src/services/billing/paystack-adapter.ts",
    );
    expect(byPath.get("context/architecture.md")).toContain(
      "Active Branch / Ward Scope",
    );
    expect(byPath.get("context/library-docs.md")).toContain("Termii");
    expect(byPath.get("context/build-plan.md")).toContain(
      "implementation specifications",
    );

    // 4. Project-dynamic skills inject contention paths & domain risk checks + repair contracts
    expect(byPath.get(".agents/skills/graph/SKILL.md")).toContain(
      "src/features/authorization/branch-session.ts",
    );
    expect(byPath.get(".agents/skills/graph/SKILL.md")).toContain(
      "Permitted Repair Scope",
    );
    expect(byPath.get(".agents/skills/architect/SKILL.md")).toContain(
      "Confidential Chart & Branch RLS",
    );
    expect(byPath.get(".agents/skills/review/SKILL.md")).toContain(
      "Atomic Pharmacy Stock & Split Billing",
    );
    expect(byPath.get(".agents/skills/review/SKILL.md")).toContain(
      "PASS WITH ISSUES",
    );
    expect(byPath.get(".agents/skills/remember/SKILL.md")).toContain(
      "/remember restore",
    );
    expect(byPath.get(".agents/skills/remember/SKILL.md")).toContain(
      "/remember rule",
    );
    expect(byPath.get(".agents/skills/imprint/SKILL.md")).toContain(
      "Audit Mode",
    );
    expect(byPath.get(".agents/skills/ui-refine/SKILL.md")).toContain(
      "Pass 1 — Information Architecture",
    );
    expect(byPath.get(".agents/skills/design-system/SKILL.md")).toContain(
      "8 UI/UX Craft Layers",
    );
    expect(byPath.get(".agents/skills/design-system/SKILL.md")).toContain(
      "Screenshot",
    );
    expect(byPath.get(".agents/skills/diagnose/SKILL.md")).toContain(
      "Revert immediately",
    );
    expect(byPath.get(".agents/skills/diagnose/SKILL.md")).toContain(
      "Red-Capable",
    );
    expect(byPath.get(".agents/skills/verify/SKILL.md")).toContain(
      "Unit Tests Alone Never Count",
    );
    expect(byPath.get(".agents/skills/verify/SKILL.md")).toContain(
      "Auto-Sync Feature Map",
    );
    expect(byPath.get(".agents/skills/verify/features/README.md")).toContain(
      "Mapped Features",
    );
    expect(byPath.get("AGENTS.md")).toContain("Compounding Trust Ratchet");
    expect(byPath.get("context/code-standards.md")).toContain(
      "Cut Narration & Slop Comments",
    );
    expect(byPath.has(".agents/skills/performance-review/SKILL.md")).toBe(
      false,
    );

    // 4. Package as real ZIP and verify archive integrity
    const zip = await packageBundleAsZip(generated.bundle);
    const loaded = await JSZip.loadAsync(zip.bytes);
    expect(
      Object.keys(loaded.files).some((k) =>
        k.endsWith(".claude/skills/ui-refine/SKILL.md"),
      ),
    ).toBe(true);

    // 5. Simulate Quick-Tweak on complex project (adding DICOM viewer scope in Phase 4)
    const tweakedModel = {
      ...complexBlueprint,
      buildPlan: {
        phases: [
          ...complexBlueprint.buildPlan.phases,
          {
            id: "phase-4",
            title: "Radiology Attachment Links",
            dependsOn: ["phase-2"],
            goal: "Allow attaching external signed imaging links to encounters.",
            deliverables: ["Signed radiology link attachment field"],
            acceptanceChecks: ["Only authorized branch doctors can read signed radiology URLs"],
            verificationGate: "Attachment permission tests pass /review.",
          },
        ],
      },
    };
    const tweaked = await tweakProjectBlueprint({
      modelOverride: mockJsonModel(tweakedModel),
      currentBlueprint: generated.blueprint,
      tweakRequest: "Add Phase 4 for signed radiology attachment links",
    });
    expect(tweaked.validation.valid).toBe(true);
  });
});
