import { NextResponse } from "next/server";
import { z } from "zod";
import {
  generateProjectBlueprint,
  parseInspirationSources,
  sanitizeAiError,
} from "@/ai";
import { agentTargetIdSchema, builderProfileIdSchema } from "@/domain";
import { createUserProject } from "@/lib/insforge/projects";
import { requireAuthSession, UnauthorizedError } from "@/lib/insforge/server";
import {
  credentialInputSchema,
  resolveUserAiCredentials,
  VaultKeyNotFoundError,
} from "@/lib/insforge/vault";

export const runtime = "nodejs";
export const maxDuration = 120;

const clarificationAnswerSchema = z.object({
  questionId: z.string().min(1),
  topic: z.string().min(1),
  question: z.string().min(1),
  selectedOptionLabel: z.string().min(1),
  customAnswer: z.string().optional(),
  rejectedOptions: z.array(z.string()).optional(),
  isCustomOverride: z.boolean().optional(),
});

const generateRequestSchema = z.object({
  credentials: credentialInputSchema,
  specText: z
    .string()
    .trim()
    .min(20, "Please provide a project specification before generating."),
  builderProfile: builderProfileIdSchema,
  agentTargets: z.array(agentTargetIdSchema).min(1),
  clarificationAnswers: z.array(clarificationAnswerSchema).default([]),
  inspirationText: z.string().trim().max(2000).optional(),
  sourceFileName: z.string().trim().max(240).optional().nullable(),
  sourceFileKey: z.string().trim().max(500).optional().nullable(),
  sourceFileSize: z.number().int().nonnegative().optional().nullable(),
});

export async function POST(request: Request) {
  let rawApiKey: string | undefined;

  try {
    const session = await requireAuthSession();
    const body: unknown = await request.json();
    const parsed = generateRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid generate request payload.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const credentials = await resolveUserAiCredentials(
      session.user.id,
      parsed.data.credentials,
    );
    rawApiKey = credentials.apiKey;

    const result = await generateProjectBlueprint({
      credentials,
      specText: parsed.data.specText,
      builderProfile: parsed.data.builderProfile,
      agentTargets: parsed.data.agentTargets,
      clarificationAnswers: parsed.data.clarificationAnswers,
      inspirationSources: parseInspirationSources(parsed.data.inspirationText),
    });

    let projectId: string | null = null;
    try {
      const saved = await createUserProject({
        userId: session.user.id,
        blueprint: result.blueprint,
        rawSpecText: parsed.data.specText,
        sourceFileName: parsed.data.sourceFileName ?? null,
        sourceFileKey: parsed.data.sourceFileKey ?? null,
        sourceFileSize: parsed.data.sourceFileSize ?? null,
      });
      projectId = saved.id;
    } catch {
      // Non-fatal: never discard a generated blueprint if persistence transiently fails
      projectId = null;
    }

    return NextResponse.json(
      {
        ...result,
        projectId,
      },
      { status: 200 },
    );
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    if (error instanceof VaultKeyNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: sanitizeAiError(error, rawApiKey) },
      { status: 502 },
    );
  }
}
