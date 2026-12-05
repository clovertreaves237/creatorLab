"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, AlertTriangle } from "lucide-react";

/** Admin Overview: is the server's database admin key working? (src/app/api/admin/health) */
export function ServiceKeyStatus() {
  const [state, setState] = useState<{ serviceKey: "ok" | "missing" | "rejected"; detail: string; envName: string } | null>(null);
  useEffect(() => {
    fetch("/api/admin/health", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setState)
      .catch(() => {});
  }, []);
  if (!state) return null;
  if (state.serviceKey === "ok") {
    return (
      <p className="mb-6 flex items-center gap-2 text-sm text-ink">
        <CheckCircle2 className="h-4 w-4 text-score" /> Server database key: working. &ldquo;Why this worked&rdquo; analyses are saved and reused.
      </p>
    );
  }
  return (
    <div className="sk-card mb-6 bg-hl-yellow/40 p-4 text-sm text-ink" role="status">
      <p className="flex items-center gap-2 font-bold">
        <AlertTriangle className="h-4 w-4" />
        Server database key {state.serviceKey === "missing" ? "is not set" : "is rejected by Supabase"}
        {state.detail ? ` (${state.detail})` : ""}
      </p>
      <p className="mt-1 text-pencil">
        The site still works, but &ldquo;Why this worked&rdquo; is generated again every time (not saved) and some counts may be partial.
      </p>
      <ol className="mt-2 list-decimal space-y-1 pl-5">
        <li>Supabase &rarr; Project Settings &rarr; API Keys: copy the <strong>service_role</strong> (legacy) or a <strong>secret</strong> key.</li>
        <li>Vercel &rarr; creator-lab &rarr; Settings &rarr; Environment Variables: set <strong>{state.envName}</strong> to it (Production), Save.</li>
        <li>Vercel &rarr; Deployments &rarr; latest &rarr; Redeploy. Reopen this page: it should say &ldquo;working&rdquo;.</li>
      </ol>
    </div>
  );
}
