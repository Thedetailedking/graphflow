import { NextResponse } from "next/server";
import { z } from "zod";
import {
  byokCredentialsSchema,
  generateProjectBlueprint,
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

const generateRequestSchema = z.object({
  credentials: byokCredentialsSchema,
  specText: z
    .string()
    .trim()
    .min(20, "Please provide a project specification before generating."),
  builderProfile: builderProfileIdSchema,
  agentTargets: z.array(agentTargetIdSchema).min(1),
  clarificationAnswers: z.array(clarificationAnswerSchema).default([]),
});

export async function POST(request: Request) {
  let rawApiKey: string | undefined;

  try {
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

    rawApiKey = parsed.data.credentials.apiKey;

    const result = await generateProjectBlueprint({
      credentials: parsed.data.credentials,
      specText: parsed.data.specText,
      builderProfile: parsed.data.builderProfile,
      agentTargets: parsed.data.agentTargets,
      clarificationAnswers: parsed.data.clarificationAnswers,
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    return NextResponse.json(
      { error: sanitizeAiError(error, rawApiKey) },
      { status: 502 },
    );
  }
}
