import { ConvexHttpClient } from "convex/browser";
import { z } from "zod";
import { api } from "../../convex/_generated/api";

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
  storage: "convex" | "webhook" | "convex+webhook" | "local-dev-noop";
}

export interface LeadEnvConfig {
  convexUrl?: string;
  convexServerSecret?: string;
  webhookUrl?: string;
}

export async function saveLeadSubmission(
  rawInput: unknown,
  envOverride?: LeadEnvConfig,
): Promise<LeadSaveResult> {
  const lead = leadSubmissionSchema.parse(rawInput);

  const convexUrl = (
    envOverride?.convexUrl ??
    process.env.CONVEX_URL ??
    process.env.NEXT_PUBLIC_CONVEX_URL ??
    ""
  ).trim();
  const serverSecret = (
    envOverride?.convexServerSecret ?? process.env.CONVEX_SERVER_SECRET ?? ""
  ).trim();
  const webhookUrl = (
    envOverride?.webhookUrl ?? process.env.LEADS_WEBHOOK_URL ?? ""
  ).trim();

  let savedToConvex = false;
  let savedToWebhook = false;

  if (convexUrl && serverSecret) {
    const client = new ConvexHttpClient(convexUrl);
    await client.mutation(api.backend.insertLead, {
      serverSecret,
      fullName: lead.fullName,
      email: lead.email,
      phone: lead.phone,
      source: lead.source,
    });
    savedToConvex = true;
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

  if (savedToConvex && savedToWebhook) {
    return { saved: true, storage: "convex+webhook" };
  }
  if (savedToConvex) {
    return { saved: true, storage: "convex" };
  }
  if (savedToWebhook) {
    return { saved: true, storage: "webhook" };
  }

  return { saved: true, storage: "local-dev-noop" };
}
