import { NextResponse } from "next/server";
import { z } from "zod";
import { aiProviderIdSchema } from "@/ai/providers";
import { agentTargetIdSchema, builderProfileIdSchema } from "@/domain";
import {
  getInsForgeAdminClient,
  requireAuthSession,
  syncUserProfileAndLead,
  UnauthorizedError,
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
    const admin = getInsForgeAdminClient();

    await syncUserProfileAndLead({
      userId: session.user.id,
      fullName: d.fullName ?? session.profile?.full_name ?? session.user.email,
      email: session.user.email,
      phone: d.phone ?? session.profile?.phone ?? "",
      source: "profile-update",
    });

    const patchFields: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (d.fullName !== undefined) patchFields.full_name = d.fullName;
    if (d.phone !== undefined) patchFields.phone = d.phone;
    if (d.builderProfile !== undefined)
      patchFields.builder_profile = d.builderProfile;
    if (d.defaultAgentTargets !== undefined)
      patchFields.default_agent_targets = d.defaultAgentTargets;
    if (d.preferredProvider !== undefined)
      patchFields.preferred_provider = d.preferredProvider;
    if (d.onboardingCompleted !== undefined)
      patchFields.onboarding_completed = d.onboardingCompleted;

    const { data, error } = await admin.database
      .from("user_profiles")
      .update(patchFields)
      .eq("user_id", session.user.id)
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: error.message || "Could not update profile." },
        { status: 500 },
      );
    }

    return NextResponse.json({ profile: data }, { status: 200 });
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
