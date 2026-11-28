import { NextResponse } from "next/server";
import { z } from "zod";
import {
  analyzeSpecification,
  byokCredentialsSchema,
  sanitizeAiError,
} from "@/ai";
import { agentTargetIdSchema, builderProfileIdSchema } from "@/domain";

export const runtime = "nodejs";
export const maxDuration = 60;

const clarificationAnswerSchema = z.object({
  questionId: z.string().min(1),
  topic: z.string().min(1),
  question: z.string().min(1),
  selectedOptionLabel: z.string().min(1),
  customAnswer: z.string().optional(),
});

const analyzeRequestSchema = z.object({
  credentials: byokCredentialsSchema,
  specText: z
    .string()
    .trim()
    .min(20, "Please provide at least a short description of your project."),
  builderProfile: builderProfileIdSchema,
  agentTargets: z.array(agentTargetIdSchema).min(1),
  roundNumber: z.union([z.literal(1), z.literal(2)]).default(1),
  previousAnswers: z.array(clarificationAnswerSchema).optional(),
});

export async function POST(request: Request) {
  let rawApiKey: string | undefined;

  try {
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

    rawApiKey = parsed.data.credentials.apiKey;

    const round = await analyzeSpecification({
      credentials: parsed.data.credentials,
      specText: parsed.data.specText,
      builderProfile: parsed.data.builderProfile,
      agentTargets: parsed.data.agentTargets,
      roundNumber: parsed.data.roundNumber,
      previousAnswers: parsed.data.previousAnswers,
    });

    return NextResponse.json(round, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { error: sanitizeAiError(error, rawApiKey) },
      { status: 502 },
    );
  }
}
