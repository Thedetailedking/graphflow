import { createAdminClient, createClient } from "@insforge/sdk";
import { z } from "zod";

export const leadSubmissionSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, "Please enter your full name.")
    .max(120, "Name is too long."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Please enter a valid email address.")
    .max(160),
  phone: z
    .string()
    .trim()
    .min(7, "Please enter a valid phone number.")
    .max(32)
    .refine(
      (val) => val.replace(/\D/g, "").length >= 7,
      "Please enter a valid phone number with at least 7 digits.",
    ),
  source: z.string().trim().max(64).default("web-register"),
});

export type LeadSubmission = z.infer<typeof leadSubmissionSchema>;

export interface LeadSaveResult {
  saved: boolean;
  storage: "insforge" | "webhook" | "insforge+webhook" | "local-dev-noop";
}

export interface LeadEnvConfig {
  insforgeBaseUrl?: string;
  insforgeApiKey?: string;
  webhookUrl?: string;
}

export async function saveLeadSubmission(
  rawInput: unknown,
  envOverride?: LeadEnvConfig,
): Promise<LeadSaveResult> {
  const lead = leadSubmissionSchema.parse(rawInput);

  const baseUrl = (
    envOverride?.insforgeBaseUrl ?? process.env.INSFORGE_BASE_URL ?? ""
  ).trim();
  const apiKey = (
    envOverride?.insforgeApiKey ?? process.env.INSFORGE_API_KEY ?? ""
  ).trim();
  const webhookUrl = (
    envOverride?.webhookUrl ?? process.env.LEADS_WEBHOOK_URL ?? ""
  ).trim();

  let savedToInsForge = false;
  let savedToWebhook = false;

  if (baseUrl && apiKey) {
    const client = apiKey.startsWith("ik_")
      ? createAdminClient({ baseUrl, apiKey })
      : createClient({ baseUrl, anonKey: apiKey });

    const { error } = await client.database.from("leads").insert([
      {
        full_name: lead.fullName,
        email: lead.email,
        phone: lead.phone,
        source: lead.source,
      },
    ]);

    if (error) {
      throw new Error(
        `Could not save registration details: ${error.message || "database error"}`,
      );
    }
    savedToInsForge = true;
  }

  if (webhookUrl) {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: lead.fullName,
        email: lead.email,
        phone: lead.phone,
        source: lead.source,
        createdAt: new Date().toISOString(),
      }),
    });

    if (!response.ok) {
      throw new Error("Lead webhook endpoint returned an error.");
    }
    savedToWebhook = true;
  }

  if (savedToInsForge && savedToWebhook) {
    return { saved: true, storage: "insforge+webhook" };
  }
  if (savedToInsForge) {
    return { saved: true, storage: "insforge" };
  }
  if (savedToWebhook) {
    return { saved: true, storage: "webhook" };
  }

  // Graceful fallback when running on localhost before INSFORGE_* env vars are added
  return { saved: true, storage: "local-dev-noop" };
}
