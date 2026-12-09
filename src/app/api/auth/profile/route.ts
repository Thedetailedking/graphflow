import { NextResponse } from "next/server";
import { z } from "zod";
import { aiProviderIdSchema } from "@/ai/providers";
import { agentTargetIdSchema, builderProfileIdSchema } from "@/domain";
import {
  requireAuthSession,
  syncUserProfileAndLead,
  UnauthorizedError,
  updateUserProfileById,
} from "@/lib/insforge/server";

export const runtime = "nodejs";

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z
    .string()
    .trim()
    .min(7, "Please enter a valid phone number.")
    .max(32)
    .refine(
      (v) => v.replace(/\D/g, "").length >= 7,
      "Please enter at least 7 digits.",
    )
    .optional(),
  builderProfile: builderProfileIdSchema.optional(),
  defaultAgentTargets: z.array(agentTargetIdSchema).min(1).optional(),
  preferredProvider: aiProviderIdSchema.optional(),
  onboardingCompleted: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  try {
    const session = await requireAuthSession();
    const body: unknown = await request.json();
    const parsed = updateProfileSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid profile update data.",
        },
        { status: 400 },
      );
    }

    const d = parsed.data;

    await syncUserProfileAndLead({
      userId: session.user.id,
      fullName: d.fullName ?? session.profile?.full_name ?? session.user.email,
      email: session.user.email,
      phone: d.phone ?? session.profile?.phone ?? "",
      source: "profile-update",
    });

    const updated = await updateUserProfileById({
      userId: session.user.id,
      fullName: d.fullName,
      phone: d.phone,
      builderProfile: d.builderProfile,
      defaultAgentTargets: d.defaultAgentTargets,
      preferredProvider: d.preferredProvider,
      onboardingCompleted: d.onboardingCompleted,
    });

    if (!updated) {
      return NextResponse.json(
        { error: "Could not update profile." },
        { status: 500 },
      );
    }

    return NextResponse.json({ profile: updated }, { status: 200 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Could not update profile right now." },
      { status: 500 },
    );
  }
}
