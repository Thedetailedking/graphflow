"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Check,
  ExternalLink,
  KeyRound,
  Loader2,
  Lock,
  Save,
  SlidersHorizontal,
  Trash2,
  User,
} from "lucide-react";
import {
  AI_PROVIDER_IDS,
  AI_PROVIDER_LIST,
  type AiProviderId,
} from "@/ai/providers";
import {
  AGENT_TARGET_LIST,
  BUILDER_PROFILE_LIST,
  type AgentTargetId,
  type BuilderProfileId,
} from "@/domain";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { SavedApiKeySummary } from "@/lib/insforge/vault";

interface SettingsClientProps {
  initialProfile: {
    fullName: string;
    email: string;
    phone: string;
    builderProfile: BuilderProfileId;
    defaultAgentTargets: AgentTargetId[];
    preferredProvider: AiProviderId;
  };
  initialSavedKeys: SavedApiKeySummary[];
}

export function SettingsClient({
  initialProfile,
  initialSavedKeys,
}: SettingsClientProps) {
  const router = useRouter();
  // Profile & preferences state
  const [fullName, setFullName] = useState(initialProfile.fullName);
  const [phone, setPhone] = useState(initialProfile.phone);
  const [builderProfile, setBuilderProfile] = useState<BuilderProfileId>(
    initialProfile.builderProfile,
  );
  const [agentTargets, setAgentTargets] = useState<AgentTargetId[]>(
    initialProfile.defaultAgentTargets.length > 0
      ? initialProfile.defaultAgentTargets
      : ["t3-code", "codex"],
  );
  const [preferredProvider, setPreferredProvider] = useState<AiProviderId>(
    initialProfile.preferredProvider,
  );

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Encrypted Vault state
  const [savedKeys, setSavedKeys] =
    useState<SavedApiKeySummary[]>(initialSavedKeys);
  const [keyDrafts, setKeyDrafts] = useState<Record<AiProviderId, string>>(
    () =>
      Object.fromEntries(AI_PROVIDER_IDS.map((id) => [id, ""])) as Record<
        AiProviderId,
        string
      >,
  );
  const [modelDrafts, setModelDrafts] = useState<Record<AiProviderId, string>>(
    () =>
      Object.fromEntries(
        AI_PROVIDER_IDS.map((id) => [
          id,
          initialSavedKeys.find((k) => k.provider === id)?.preferredModel ?? "",
        ]),
      ) as Record<AiProviderId, string>,
  );
  const [vaultBusy, setVaultBusy] = useState<AiProviderId | null>(null);
  const [vaultNotice, setVaultNotice] = useState<string | null>(null);
  const [vaultError, setVaultError] = useState<string | null>(null);

  function toggleAgentTarget(id: AgentTargetId) {
    setAgentTargets((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      return [...prev, id];
    });
  }

  async function handleSaveProfileAndPrefs(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setProfileNotice(null);
    setProfileError(null);

    try {
      const res = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          ...(phone.trim() ? { phone: phone.trim() } : {}),
          builderProfile,
          defaultAgentTargets: agentTargets,
          preferredProvider,
          onboardingCompleted: true,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Could not save settings.");
      }
      setProfileNotice("Account & default preferences saved.");
      router.refresh();
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : "Could not save settings.",
      );
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveVaultKey(provider: AiProviderId) {
    const apiKey = keyDrafts[provider].trim();
    if (apiKey.length < 8) {
      setVaultError("Please paste a valid API key before saving.");
      return;
    }

    setVaultBusy(provider);
    setVaultNotice(null);
    setVaultError(null);

    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          apiKey,
          preferredModel: modelDrafts[provider].trim() || null,
        }),
      });
      const data = (await res.json()) as {
        key?: SavedApiKeySummary;
        error?: string;
      };
      if (!res.ok || !data.key) {
        throw new Error(data.error || "Could not save API key.");
      }
      setSavedKeys((prev) => [
        data.key!,
        ...prev.filter((k) => k.provider !== provider),
      ]);
      setKeyDrafts((prev) => ({ ...prev, [provider]: "" }));
      setVaultNotice("Key encrypted and saved to your account vault.");
    } catch (err) {
      setVaultError(
        err instanceof Error ? err.message : "Could not save API key.",
      );
    } finally {
      setVaultBusy(null);
    }
  }

  async function handleDeleteVaultKey(provider: AiProviderId) {
    setVaultBusy(provider);
    setVaultNotice(null);
    setVaultError(null);

    try {
      const res = await fetch(`/api/keys/${provider}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Could not delete saved key.");
      }
      setSavedKeys((prev) => prev.filter((k) => k.provider !== provider));
      setVaultNotice("Saved API key permanently deleted.");
    } catch (err) {
      setVaultError(
        err instanceof Error ? err.message : "Could not delete saved key.",
      );
    } finally {
      setVaultBusy(null);
    }
  }

  return (
    <div className="animate-step-in mx-auto max-w-3xl space-y-8">
      <div className="space-y-1.5">
        <p className="font-mono text-xs uppercase tracking-widest text-primary">
          Settings
        </p>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
          Account, API Key Vault &amp; Defaults
        </h1>
        <p className="text-sm text-muted-foreground">
          Configure your preferences once so every new project starts clean and
          fast.
        </p>
      </div>

      {/* Section 1: Encrypted API Key Vault */}
      <Card className="bg-card">
        <CardContent className="space-y-5 p-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <KeyRound className="h-4 w-4 text-primary" />
              <h2>Encrypted API Key Vault (Optional)</h2>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Keys are encrypted with AES-256-GCM on the server and never sent
              back to your browser. You can delete any key anytime or paste
              keys per session instead.
            </p>
          </div>

          {vaultError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive">
              {vaultError}
            </div>
          )}
          {vaultNotice && (
            <div className="rounded-lg border border-primary/30 bg-accent/60 px-3.5 py-2.5 text-xs text-accent-foreground">
              {vaultNotice}
            </div>
          )}

          <div className="space-y-3">
            {AI_PROVIDER_LIST.map((item) => {
              const saved = savedKeys.find((k) => k.provider === item.id);
              const isBusy = vaultBusy === item.id;

              return (
                <div
                  key={item.id}
                  className="space-y-3 rounded-xl border border-border bg-background/60 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {item.name}
                      </span>
                      {saved ? (
                        <Badge variant="default" className="font-mono text-[10px]">
                          <Lock className="h-2.5 w-2.5" />
                          {saved.keyHint}
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px]">
                          Not saved
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={item.docsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                      >
                        Get key
                        <ExternalLink className="h-3 w-3" />
                      </a>

                      {saved && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => handleDeleteVaultKey(item.id)}
                          className="h-8 px-2 text-xs text-muted-foreground hover:text-destructive"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <>
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </>
                          )}
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      type="password"
                      value={keyDrafts[item.id]}
                      onChange={(e) =>
                        setKeyDrafts((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      placeholder={
                        saved
                          ? `Replace saved key (${item.keyPrefixHint})`
                          : `Paste ${item.name} API key (${item.keyPrefixHint})`
                      }
                      autoComplete="off"
                      className="h-11 flex-1 rounded-lg border border-input bg-background px-3 font-mono text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:h-9 sm:text-xs"
                    />
                    <input
                      type="text"
                      value={modelDrafts[item.id]}
                      onChange={(e) =>
                        setModelDrafts((prev) => ({
                          ...prev,
                          [item.id]: e.target.value,
                        }))
                      }
                      placeholder={`Model (${item.defaultModel})`}
                      className="h-11 rounded-lg border border-input bg-background px-3 font-mono text-base text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:h-9 sm:w-44 sm:text-xs"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={isBusy || keyDrafts[item.id].trim().length < 8}
                      onClick={() => handleSaveVaultKey(item.id)}
                      className="h-11 shrink-0 sm:h-9"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <>
                          <Save className="h-3.5 w-3.5" />
                          Save
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Section 2 & 3: Profile + Default Project Preferences */}
      <form onSubmit={handleSaveProfileAndPrefs} className="space-y-6">
        <Card className="bg-card">
          <CardContent className="space-y-5 p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <User className="h-4 w-4 text-primary" />
              <h2>Account Profile</h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="h-11 w-full rounded-lg border border-input bg-background px-3.5 text-base text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:h-10 sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Phone Number
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 (555) 123-4567"
                  className="h-11 w-full rounded-lg border border-input bg-background px-3.5 text-base text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring sm:h-10 sm:text-sm"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Email Address
              </label>
              <input
                type="email"
                readOnly
                value={initialProfile.email}
                className="h-10 w-full cursor-not-allowed rounded-lg border border-border bg-secondary/40 px-3.5 text-sm text-muted-foreground"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card">
          <CardContent className="space-y-5 p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <SlidersHorizontal className="h-4 w-4 text-primary" />
              <h2>Default Project Preferences</h2>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-medium text-muted-foreground">
                Builder Experience Level
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                {BUILDER_PROFILE_LIST.map((profile) => {
                  const active = builderProfile === profile.id;
                  return (
                    <button
                      key={profile.id}
                      type="button"
                      onClick={() => setBuilderProfile(profile.id)}
                      className={cn(
                        "interactive-card cursor-pointer rounded-xl border p-3.5 text-left",
                        active
                          ? "interactive-card-selected"
                          : "border-border bg-background/60",
                      )}
                    >
                      <div className="text-sm font-semibold text-foreground">
                        {profile.shortLabel}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {profile.tagline}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-medium text-muted-foreground">
                Default AI Coding Tools
              </p>
              <div className="flex flex-wrap gap-2">
                {AGENT_TARGET_LIST.map((tool) => {
                  const active = agentTargets.includes(tool.id);
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => toggleAgentTarget(tool.id)}
                      className={cn(
                        "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors",
                        active
                          ? "border-primary bg-accent text-accent-foreground"
                          : "border-border bg-background/60 text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {active && <Check className="h-3.5 w-3.5" />}
                      <span>{tool.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-medium text-muted-foreground">
                Default AI Provider
              </p>
              <div className="flex flex-wrap gap-2">
                {AI_PROVIDER_LIST.map((item) => {
                  const active = preferredProvider === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPreferredProvider(item.id)}
                      className={cn(
                        "cursor-pointer rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors",
                        active
                          ? "border-primary bg-accent text-accent-foreground"
                          : "border-border bg-background/60 text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {item.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {profileError && (
          <div className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
            {profileError}
          </div>
        )}
        {profileNotice && (
          <div className="rounded-xl border border-primary/30 bg-accent/60 px-4 py-3 text-xs text-accent-foreground">
            {profileNotice}
          </div>
        )}

        <div className="flex justify-end">
          <Button
            type="submit"
            size="lg"
            disabled={savingProfile}
            className="h-11 w-full sm:w-auto"
          >
            {savingProfile ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving…
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Save Changes
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
