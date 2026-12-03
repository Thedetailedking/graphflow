import { NextResponse } from "next/server";
import { z } from "zod";
import {
  analyzeSpecification,
  parseInspirationSources,
  sanitizeAiError,
} from "@/ai";
import { agentTargetIdSchema, builderProfileIdSchema } from "@/domain";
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

const analyzeRequestSchema = z.object({
  credentials: credentialInputSchema,
  specText: z
    .string()
    .trim()
    .min(20, "Please provide at least a short description of your project."),
  builderProfile: builderProfileIdSchema,
  agentTargets: z.array(agentTargetIdSchema).min(1),
  roundNumber: z.union([z.literal(1), z.literal(2)]).default(1),
  previousAnswers: z.array(clarificationAnswerSchema).optional(),
  inspirationText: z.string().trim().max(2000).optional(),
});

export async function POST(request: Request) {
  let rawApiKey: string | undefined;

  try {
    const session = await requireAuthSession();
    const body: unknown = await request.json();
    const parsed = analyzeRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid analyze request payload.",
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

    const round = await analyzeSpecification({
      credentials,
      specText: parsed.data.specText,
      builderProfile: parsed.data.builderProfile,
      agentTargets: parsed.data.agentTargets,
      roundNumber: parsed.data.roundNumber,
      previousAnswers: parsed.data.previousAnswers,
      inspirationSources: parseInspirationSources(parsed.data.inspirationText),
    });

    return NextResponse.json(round, { status: 200 });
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
