import { z } from "zod";

export const STACK_PRESET_IDS = [
  "nextjs-supabase",
  "nextjs-insforge",
  "python-fastapi",
  "expo-supabase",
  "go-api",
  "custom",
] as const;

export const stackPresetIdSchema = z.enum(STACK_PRESET_IDS);
export type StackPresetId = z.infer<typeof stackPresetIdSchema>;

export interface CompanionSkillSpec {
  id: string;
  name: string;
  installCommand: string;
  purpose: string;
  required: boolean;
}

export const UNIVERSAL_COMPANION_SKILLS: readonly CompanionSkillSpec[] = [
  {
    id: "graphify",
    name: "Graphify",
    installCommand: "npx skills add safishamsi/graphify",
    purpose:
      "Builds a zero-credit local AST knowledge graph of the codebase so agents verify actual code truth before updating progress-tracker.md.",
    required: true,
  },
  {
    id: "ponytail",
    name: "Ponytail",
    installCommand: "npx skills add DietrichGebert/ponytail",
    purpose:
      "Enforces minimalist anti-bloat engineering discipline (YAGNI -> reuse -> stdlib -> installed packages -> minimal clean code) underneath project-specific context/code-standards.md.",
    required: true,
  },
];

export interface StackVerificationCommands {
  install: string;
  dev: string;
  typecheck: string | null;
  lint: string | null;
  test: string;
  build: string;
}

export interface StackPackageRef {
  name: string;
  purpose: string;
  officialDocsUrl?: string;
}

export interface StackPreset {
  id: StackPresetId;
  name: string;
  summary: string;
  whyRecommended: string;
  bestFor: string;
  hasUi: boolean;
  language: string;
  framework: string;
  styling?: string;
  database: string;
  auth: string;
  deployment: string;
  verificationCommands: StackVerificationCommands;
  defaultPackages: readonly StackPackageRef[];
  gitignorePatterns: readonly string[];
  companionSkills: readonly CompanionSkillSpec[];
  defaultCodeStandards: {
    namingConventions: readonly string[];
    typingAndValidationRules: readonly string[];
    errorHandlingRules: readonly string[];
    testingRules: readonly string[];
  };
}

export const STACK_PRESETS: Record<StackPresetId, StackPreset> = {
  "nextjs-supabase": {
    id: "nextjs-supabase",
    name: "Next.js + TypeScript + Tailwind/shadcn + Supabase",
    summary:
      "Full-stack TypeScript web app with App Router, Tailwind CSS, shadcn/ui, and Supabase Postgres + Auth.",
    whyRecommended:
      "AI coding agents write exceptionally reliable TypeScript + Next.js code, and Supabase + Vercel offer generous free tiers so you can launch without paying upfront.",
    bestFor: "SaaS apps, dashboards, marketplaces, portals, and full-stack web apps",
    hasUi: true,
    language: "TypeScript (strict)",
    framework: "Next.js (App Router)",
    styling: "Tailwind CSS + shadcn/ui + Lucide icons",
    database: "Supabase (PostgreSQL + Row Level Security)",
    auth: "Supabase Auth (server-verified sessions)",
    deployment: "Vercel + Supabase",
    verificationCommands: {
      install: "pnpm install",
      dev: "pnpm dev",
      typecheck: "pnpm tsc --noEmit",
      lint: "pnpm lint",
      test: "pnpm test",
      build: "pnpm build",
    },
    defaultPackages: [
      {
        name: "next",
        purpose: "Full-stack React framework with App Router and Server Actions",
        officialDocsUrl: "https://nextjs.org/docs",
      },
      {
        name: "@supabase/supabase-js",
        purpose: "Database, Auth, and Storage client for Supabase",
        officialDocsUrl: "https://supabase.com/docs",
      },
      {
        name: "zod",
        purpose: "Runtime schema validation at every API and form boundary",
        officialDocsUrl: "https://zod.dev",
      },
      {
        name: "tailwindcss",
        purpose: "Utility-first styling aligned with ui-tokens.md",
        officialDocsUrl: "https://tailwindcss.com/docs",
      },
    ],
    gitignorePatterns: [
      "node_modules/",
      ".next/",
      "out/",
      ".env",
      ".env.*",
      "!.env.example",
      "*.tsbuildinfo",
    ],
    companionSkills: [...UNIVERSAL_COMPANION_SKILLS],
    defaultCodeStandards: {
      namingConventions: [
        "Use kebab-case for filenames and folders; PascalCase for React components and TypeScript types; camelCase for functions and variables.",
        "Keep database column names in snake_case and map cleanly at the data-access boundary.",
      ],
      typingAndValidationRules: [
        "Enable strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`); ban `any` unless justified with a narrow type guard.",
        "Validate all untrusted inputs (route handlers, Server Actions, query params, webhooks) with Zod schemas before touching the database.",
      ],
      errorHandlingRules: [
        "Never leak raw database errors, stack traces, or secrets to client responses; return structured error codes with safe user-facing messages.",
        "Enforce authentication and Row Level Security / server-side authorization checks on every mutation and private read.",
      ],
      testingRules: [
        "Write automated tests for domain logic, permission boundaries, and critical user flows using Vitest.",
        "Never fake passing tests with hardcoded return values or skipped assertions.",
      ],
    },
  },
  "nextjs-insforge": {
    id: "nextjs-insforge",
    name: "Next.js + TypeScript + Tailwind/shadcn + InsForge",
    summary:
      "Full-stack TypeScript web app paired with InsForge backend-as-a-service (database, auth, functions, storage).",
    whyRecommended:
      "Combines Next.js + shadcn/ui with InsForge's AI-native backend platform for fast schema, auth, and edge function iteration.",
    bestFor: "Full-stack web apps built specifically on InsForge",
    hasUi: true,
    language: "TypeScript (strict)",
    framework: "Next.js (App Router)",
    styling: "Tailwind CSS + shadcn/ui + Lucide icons",
    database: "InsForge (PostgreSQL + RLS)",
    auth: "InsForge Auth",
    deployment: "Vercel + InsForge",
    verificationCommands: {
      install: "pnpm install",
      dev: "pnpm dev",
      typecheck: "pnpm tsc --noEmit",
      lint: "pnpm lint",
      test: "pnpm test",
      build: "pnpm build",
    },
    defaultPackages: [
      {
        name: "next",
        purpose: "Full-stack React framework with App Router",
        officialDocsUrl: "https://nextjs.org/docs",
      },
      {
        name: "@insforge/sdk",
        purpose: "InsForge database, auth, storage, and edge function SDK",
        officialDocsUrl: "https://docs.insforge.dev",
      },
      {
        name: "zod",
        purpose: "Runtime schema validation at every API and form boundary",
        officialDocsUrl: "https://zod.dev",
      },
    ],
    gitignorePatterns: [
      "node_modules/",
      ".next/",
      "out/",
      ".env",
      ".env.*",
      "!.env.example",
      "*.tsbuildinfo",
    ],
    companionSkills: [...UNIVERSAL_COMPANION_SKILLS],
    defaultCodeStandards: {
      namingConventions: [
        "Use kebab-case for filenames; PascalCase for React components and types; camelCase for functions and variables.",
      ],
      typingAndValidationRules: [
        "Enforce strict TypeScript with zero unguarded `any`.",
        "Validate all external requests and InsForge payloads with Zod schemas.",
      ],
      errorHandlingRules: [
        "Wrap InsForge SDK calls behind clean service adapters so UI components never couple directly to raw backend queries.",
        "Enforce server-side auth and tenant ownership checks on every mutation.",
      ],
      testingRules: [
        "Cover service adapters, auth guards, and critical business rules with Vitest tests.",
      ],
    },
  },
  "python-fastapi": {
    id: "python-fastapi",
    name: "Python + FastAPI + PostgreSQL",
    summary:
      "Typed Python backend API or data/AI service with FastAPI, Pydantic v2, SQLAlchemy/SQLModel, and pytest.",
    whyRecommended:
      "FastAPI provides automatic OpenAPI docs, strict Pydantic validation, and first-class compatibility with Python AI/data libraries.",
    bestFor: "REST APIs, AI/ML backends, automation engines, and headless services",
    hasUi: false,
    language: "Python 3.12+ (strict typing)",
    framework: "FastAPI",
    database: "PostgreSQL (SQLAlchemy 2.0 + Alembic migrations)",
    auth: "JWT / OAuth2 bearer auth with server-side RBAC",
    deployment: "Docker / Railway / Fly.io",
    verificationCommands: {
      install: "uv sync",
      dev: "uv run fastapi dev app/main.py",
      typecheck: "uv run mypy app tests",
      lint: "uv run ruff check app tests",
      test: "uv run pytest",
      build: "uv run python -m compileall app",
    },
    defaultPackages: [
      {
        name: "fastapi",
        purpose: "Async Python web framework with OpenAPI generation",
        officialDocsUrl: "https://fastapi.tiangolo.com",
      },
      {
        name: "pydantic",
        purpose: "Strict request/response and settings validation",
        officialDocsUrl: "https://docs.pydantic.dev",
      },
      {
        name: "pytest",
        purpose: "Automated unit and API integration test runner",
        officialDocsUrl: "https://docs.pytest.org",
      },
    ],
    gitignorePatterns: [
      "__pycache__/",
      ".venv/",
      ".pytest_cache/",
      ".mypy_cache/",
      ".ruff_cache/",
      ".env",
      ".env.*",
      "!.env.example",
    ],
    companionSkills: [...UNIVERSAL_COMPANION_SKILLS],
    defaultCodeStandards: {
      namingConventions: [
        "Use snake_case for modules, functions, and variables; PascalCase for classes and Pydantic models; UPPER_SNAKE_CASE for constants.",
      ],
      typingAndValidationRules: [
        "Annotate all function parameters and return types; validate all request, response, and config boundaries with Pydantic v2.",
      ],
      errorHandlingRules: [
        "Raise domain-specific exceptions mapped to clean HTTP status codes; never expose raw SQL tracebacks or secrets in responses.",
      ],
      testingRules: [
        "Test routes, domain services, and authorization guards with pytest and isolated test fixtures.",
      ],
    },
  },
  "expo-supabase": {
    id: "expo-supabase",
    name: "Expo (React Native) + TypeScript + Supabase",
    summary:
      "Cross-platform iOS and Android mobile app using Expo Router, TypeScript, and Supabase.",
    whyRecommended:
      "Lets you ship both iOS and Android from one TypeScript codebase with fast live previews on your phone via Expo Go.",
    bestFor: "Mobile apps for iOS and Android",
    hasUi: true,
    language: "TypeScript (strict)",
    framework: "Expo (React Native + Expo Router)",
    styling: "NativeWind / StyleSheet tokens aligned with ui-tokens.md",
    database: "Supabase (PostgreSQL + RLS)",
    auth: "Supabase Auth + Expo SecureStore",
    deployment: "EAS Build & Submit + Supabase",
    verificationCommands: {
      install: "pnpm install",
      dev: "pnpm expo start",
      typecheck: "pnpm tsc --noEmit",
      lint: "pnpm lint",
      test: "pnpm test",
      build: "pnpm expo export",
    },
    defaultPackages: [
      {
        name: "expo",
        purpose: "Cross-platform React Native framework and toolchain",
        officialDocsUrl: "https://docs.expo.dev",
      },
      {
        name: "expo-router",
        purpose: "File-based native navigation for iOS and Android",
        officialDocsUrl: "https://docs.expo.dev/router/introduction/",
      },
      {
        name: "@supabase/supabase-js",
        purpose: "Backend database, auth, and realtime sync",
        officialDocsUrl: "https://supabase.com/docs",
      },
    ],
    gitignorePatterns: [
      "node_modules/",
      ".expo/",
      "dist/",
      "ios/",
      "android/",
      ".env",
      ".env.*",
      "!.env.example",
    ],
    companionSkills: [...UNIVERSAL_COMPANION_SKILLS],
    defaultCodeStandards: {
      namingConventions: [
        "Use kebab-case for route files and helpers; PascalCase for screens and components; camelCase for hooks and utilities.",
      ],
      typingAndValidationRules: [
        "Enforce strict TypeScript and validate all API payloads with Zod.",
      ],
      errorHandlingRules: [
        "Store auth tokens only in Expo SecureStore; handle offline and poor-network states gracefully.",
      ],
      testingRules: [
        "Test business logic, offline queues, and state reducers with automated unit tests.",
      ],
    },
  },
  "go-api": {
    id: "go-api",
    name: "Go + Standard HTTP/Chi + PostgreSQL",
    summary:
      "Lean, fast, statically compiled Go backend service or CLI with minimal dependencies.",
    whyRecommended:
      "Produces a single fast binary with a strong standard library, strict compile-time checks, and low hosting costs.",
    bestFor: "High-throughput APIs, microservices, worker daemons, and developer CLIs",
    hasUi: false,
    language: "Go 1.23+",
    framework: "Go net/http (or Chi router)",
    database: "PostgreSQL (pgx + SQL migrations)",
    auth: "Token / JWT middleware with context-scoped identity",
    deployment: "Docker / Fly.io / Cloud Run",
    verificationCommands: {
      install: "go mod tidy",
      dev: "go run ./cmd/server",
      typecheck: "go vet ./...",
      lint: "golangci-lint run",
      test: "go test -race ./...",
      build: "go build ./...",
    },
    defaultPackages: [
      {
        name: "net/http",
        purpose: "Go standard library HTTP server and routing",
        officialDocsUrl: "https://pkg.go.dev/net/http",
      },
      {
        name: "github.com/jackc/pgx/v5",
        purpose: "High-performance PostgreSQL driver for Go",
        officialDocsUrl: "https://pkg.go.dev/github.com/jackc/pgx/v5",
      },
    ],
    gitignorePatterns: ["bin/", "tmp/", "*.exe", ".env", ".env.*", "!.env.example"],
    companionSkills: [...UNIVERSAL_COMPANION_SKILLS],
    defaultCodeStandards: {
      namingConventions: [
        "Follow Effective Go naming: short package names, MixedCaps for exported identifiers, unexported camelCase for internal helpers.",
      ],
      typingAndValidationRules: [
        "Keep structs explicit and validate incoming JSON/CLI inputs at the handler boundary before calling services.",
      ],
      errorHandlingRules: [
        "Wrap errors with context (`fmt.Errorf(\"...: %w\", err)`), never ignore returned errors, and map domain errors cleanly to HTTP status codes.",
      ],
      testingRules: [
        "Write table-driven tests with `go test -race ./...` covering happy paths, edge cases, and failure handling.",
      ],
    },
  },
  custom: {
    id: "custom",
    name: "Custom Stack",
    summary: "Bring your own language, framework, database, and deployment target.",
    whyRecommended:
      "Use this when your specification explicitly requires a stack outside the curated presets.",
    bestFor: "Specialized stacks, existing team standards, or niche runtimes",
    hasUi: true,
    language: "TypeScript",
    framework: "Custom",
    database: "Custom",
    auth: "Custom",
    deployment: "Custom",
    verificationCommands: {
      install: "npm install",
      dev: "npm run dev",
      typecheck: null,
      lint: null,
      test: "npm test",
      build: "npm run build",
    },
    defaultPackages: [],
    gitignorePatterns: [".env", ".env.*", "!.env.example"],
    companionSkills: [...UNIVERSAL_COMPANION_SKILLS],
    defaultCodeStandards: {
      namingConventions: [
        "Follow the primary language's idiomatic naming conventions consistently across the repository.",
      ],
      typingAndValidationRules: [
        "Validate all external inputs at system boundaries before persisting or acting on data.",
      ],
      errorHandlingRules: [
        "Return safe, actionable errors and never leak secrets or internal stack traces.",
      ],
      testingRules: [
        "Write real automated tests that assert behavior against actual code paths—never stubbed or hardcoded passes.",
      ],
    },
  },
};

export const STACK_PRESET_LIST: readonly StackPreset[] = STACK_PRESET_IDS.map(
  (id) => STACK_PRESETS[id],
);
