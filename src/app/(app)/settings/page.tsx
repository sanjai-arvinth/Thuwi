"use client";

import { useQueryClient } from "@tanstack/react-query";
import { Cloud, CloudDownload, CloudOff, DatabaseBackup, Download, FileJson, KeyRound, LogOut, Play, RefreshCw, RotateCcw, Settings, Trash, Upload, UserRound, Volume2 } from "lucide-react";
import { useRef, useState, useSyncExternalStore } from "react";
import { PageHeader } from "@/components/ui/PageHeader";
import {
  qk,
  useBackups,
  useLabelMutations,
  useLabels,
  useOnboard,
  usePlayer,
  useProjectMutations,
  useProjects,
  useSettings,
  useUpdateSettings,
} from "@/hooks/data";
import { toastError } from "@/lib/fx";
import type { BackupStatusDTO } from "@/lib/types";
import { useFx } from "@/stores/fx";
import { PROJECT_COLORS } from "@/lib/constants";
import { Switch } from "@/components/ui/Switch";
import { cn } from "@/lib/utils";
import { rankStorageKey } from "@/components/game/RankUp";
import { sfx } from "@/sfx/sound-engine";

function Section({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-4 border-b border-line-soft py-7 md:grid-cols-[220px_minmax(0,1fr)]">
      <div>
        <h2 className="text-[13px] font-medium text-fg">{title}</h2>
        {desc && <p className="mt-1 text-xs leading-relaxed text-muted">{desc}</p>}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function NumberField({ label, value, onSave, suffix }: { label: string; value: number; onSave: (n: number) => void; suffix?: string }) {
  return (
    <label className="flex items-center justify-between gap-4 text-[13px] text-fg-2">
      {label}
      <span className="flex items-center gap-2">
        <input
          key={value}
          defaultValue={value}
          onBlur={(e) => {
            const n = Number(e.target.value);
            if (Number.isFinite(n) && n !== value) onSave(n);
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
          className="h-7 w-20 rounded-md border border-line bg-bg/50 px-2 text-right font-mono text-xs text-fg outline-none focus:border-[#33364a]"
        />
        {suffix && <span className="w-8 text-xs text-faint">{suffix}</span>}
      </span>
    </label>
  );
}

export default function SettingsPage() {
  const { data: s } = useSettings();
  const save = useUpdateSettings();
  const { data: labels = [] } = useLabels();
  const labelsM = useLabelMutations();
  const { data: projects = [] } = useProjects();
  const projectsM = useProjectMutations();
  const [label, setLabel] = useState("");
  const volume = useSyncExternalStore((cb) => sfx().subscribe(cb), () => sfx().volume, () => 0.6);
  const muted = useSyncExternalStore((cb) => sfx().subscribe(cb), () => sfx().muted, () => false);

  if (!s) return <div className="p-6 text-faint">Loading…</div>;

  return (
    <div>
      <PageHeader>
        <Settings className="size-4 text-muted" />
        <span className="font-medium text-fg">Settings</span>
      </PageHeader>
      <div className="mx-auto max-w-3xl px-8 pb-24">
        <Profile />

        <Section title="Daily goal" desc="A day counts toward your streak when you hit the focus goal, or finish every daily that's due.">
          <NumberField label="Focus minutes per day" value={s.dailyGoalMin} suffix="min" onSave={(n) => save.mutate({ dailyGoalMin: n })} />
          <label className="flex items-center justify-between text-[13px] text-fg-2">
            HP penalty for missed dailies
            <Toggle on={s.hpPenalty} onChange={(v) => save.mutate({ hpPenalty: v })} />
          </label>
        </Section>

        <Section title="Pomodoro" desc="Default lengths for focus timers. 50/10 is always available from the timer menu.">
          <NumberField label="Focus" value={s.pomodoroFocusMin} suffix="min" onSave={(n) => save.mutate({ pomodoroFocusMin: n })} />
          <NumberField label="Break" value={s.pomodoroBreakMin} suffix="min" onSave={(n) => save.mutate({ pomodoroBreakMin: n })} />
          <button
            onClick={() => typeof Notification !== "undefined" && Notification.requestPermission()}
            className="text-xs text-accent-2 hover:underline"
          >
            Enable desktop notifications when a round ends
          </button>
        </Section>

        <Section
          title="Spaced repetition"
          desc="Revise what you've studied at growing intervals. Add any issue from its page, or let finished issues join the schedule on their own."
        >
          <label className="flex items-center justify-between gap-4 text-[13px] text-fg-2">
            Schedule a review when I finish an issue
            <Toggle on={s.autoReview} onChange={(v) => save.mutate({ autoReview: v })} />
          </label>
        </Section>

        <Section title="Sound" desc="All sounds are synthesized in your browser — nothing is downloaded.">
          <label className="flex items-center justify-between text-[13px] text-fg-2">
            Sound effects
            <Toggle on={!muted} onChange={(v) => sfx().setMuted(!v)} />
          </label>
          <label className="flex items-center justify-between gap-4 text-[13px] text-fg-2">
            Volume
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => sfx().setVolume(Number(e.target.value))}
              onMouseUp={() => sfx().coin()}
              className="w-40 accent-[#5e6ad2]"
            />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["Click", () => sfx().click()],
                ["Check", () => sfx().check()],
                ["Timer", () => sfx().chimeStart()],
                ["Coin", () => sfx().coin()],
                ["Swoosh", () => sfx().swoosh()],
                ["Crit", () => sfx().crit()],
                ["Level up", () => sfx().levelUp()],
                ["Streak", () => sfx().streak()],
                ["Rank up", () => sfx().rankUp()],
                ["League up", () => sfx().leagueUp()],
              ] as const
            ).map(([n, fn]) => (
              <button key={n} onClick={fn} className="flex h-7 items-center gap-1.5 rounded-md border border-line px-2 text-xs text-muted hover:text-fg">
                <Volume2 className="size-3" /> {n}
              </button>
            ))}
          </div>
        </Section>

        <Section
          title="Rank-up sounds"
          desc="Play your own clip when you climb a rank (Silver I → II) or a whole league (Silver → Gold). Files are stored in your database, so backups include them."
        >
          <SoundSlot slot="tier" label="Rank up (same league)" current={s.sounds.tier} />
          <SoundSlot slot="league" label="League up (new league)" current={s.sounds.league} />
        </Section>

        <Section title="Activity history" desc="The Changes tab keeps only the most recent automatic entries. Your progress notes are never trimmed.">
          <NumberField
            label="Changes kept per issue / project"
            value={s.changeLogLimit}
            onSave={(n) => save.mutate({ changeLogLimit: Math.max(5, Math.min(1000, Math.round(n))) })}
          />
        </Section>

        <Backups />

        <Section title="Issues" desc="Prefix used for issue identifiers, e.g. STU-101.">
          <label className="flex items-center justify-between text-[13px] text-fg-2">
            Identifier prefix
            <input
              key={s.issuePrefix}
              defaultValue={s.issuePrefix}
              maxLength={6}
              onBlur={(e) => {
                const v = e.target.value.trim().toUpperCase();
                if (/^[A-Z]+$/.test(v) && v !== s.issuePrefix) save.mutate({ issuePrefix: v });
              }}
              onKeyDown={(e) => e.stopPropagation()}
              className="h-7 w-20 rounded-md border border-line bg-bg/50 px-2 text-right font-mono text-xs uppercase text-fg outline-none"
            />
          </label>
        </Section>

        <Section title="Labels">
          <div className="flex flex-wrap gap-1.5">
            {labels.map((l) => (
              <span key={l.id} className="group inline-flex h-6 items-center gap-1.5 rounded-full border border-line pl-2 pr-1 text-xs text-fg-2">
                <span className="size-2 rounded-full" style={{ background: l.color }} />
                {l.name}
                <button onClick={() => labelsM.remove.mutate(l.id)} className="rounded-full p-0.5 text-faint hover:text-hp">
                  <Trash className="size-3" />
                </button>
              </span>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!label.trim()) return;
              labelsM.create.mutate({ name: label.trim(), color: PROJECT_COLORS[labels.length % PROJECT_COLORS.length] });
              setLabel("");
            }}
          >
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              onKeyDown={(e) => e.stopPropagation()}
              placeholder="New label + Enter"
              className="h-7 w-56 rounded-md border border-line bg-bg/50 px-2 text-xs text-fg outline-none placeholder:text-faint"
            />
          </form>
        </Section>

        <Section title="Archived projects">
          {projects.filter((p) => p.archived).length === 0 && <div className="text-xs text-faint">None</div>}
          {projects
            .filter((p) => p.archived)
            .map((p) => (
              <div key={p.id} className="flex items-center justify-between text-[13px] text-fg-2">
                <span>
                  <span style={{ color: p.color }}>{p.icon}</span> {p.name}
                </span>
                <button onClick={() => projectsM.update.mutate({ id: p.id, patch: { archived: false } })} className="text-xs text-accent-2 hover:underline">
                  Restore
                </button>
              </div>
            ))}
        </Section>

        <DangerZone />

      </div>
    </div>
  );
}

function Toggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <Switch
      on={on}
      onChange={(v) => {
        sfx().click();
        onChange(v);
      }}
    />
  );
}

const inputCls = "h-7 rounded-md border border-line bg-bg/50 px-2 text-xs text-fg outline-none placeholder:text-faint focus:border-[#33364a]";

async function logOut(everywhere = false) {
  await fetch("/api/auth/logout", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ everywhere }),
  });
  window.location.href = "/login";
}

function Profile() {
  const { data: p } = usePlayer();
  const onboard = useOnboard();
  const [pw, setPw] = useState<{ open: boolean; current: string; next: string; busy: boolean }>({ open: false, current: "", next: "", busy: false });
  if (!p) return null;

  const changePassword = async () => {
    setPw((x) => ({ ...x, busy: true }));
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ current: pw.current, next: pw.next }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Couldn't change the password");
      sfx().coin();
      useFx.getState().toast({ tone: "neutral", title: "Password changed", detail: "Other devices were signed out" });
      setPw({ open: false, current: "", next: "", busy: false });
    } catch (e) {
      toastError(e instanceof Error ? e.message : String(e));
      setPw((x) => ({ ...x, busy: false }));
    }
  };

  return (
    <Section title="Account" desc="Your data belongs to this account. Sign in with it on any device that shares your cloud storage to get everything back.">
      <div className="flex items-center justify-between text-[13px] text-fg-2">
        <span className="flex items-center gap-1.5">
          <UserRound className="size-3.5 text-faint" /> Signed in as
        </span>
        <span className="font-mono text-xs text-fg">{p.username}</span>
      </div>
      <label className="flex items-center justify-between text-[13px] text-fg-2">
        Your name
        <input
          key={p.name}
          defaultValue={p.name}
          maxLength={40}
          onBlur={(e) => {
            const v = e.target.value.trim();
            if (v && v !== p.name) onboard.mutate({ name: v });
          }}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
          className={cn(inputCls, "w-48")}
        />
      </label>
      {pw.open ? (
        <form
          className="flex flex-wrap items-center gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            void changePassword();
          }}
        >
          <input
            type="password"
            autoComplete="current-password"
            placeholder="Current password"
            value={pw.current}
            onChange={(e) => setPw((x) => ({ ...x, current: e.target.value }))}
            onKeyDown={(e) => e.stopPropagation()}
            className={cn(inputCls, "w-40")}
          />
          <input
            type="password"
            autoComplete="new-password"
            placeholder="New password (8+)"
            value={pw.next}
            onChange={(e) => setPw((x) => ({ ...x, next: e.target.value }))}
            onKeyDown={(e) => e.stopPropagation()}
            className={cn(inputCls, "w-40")}
          />
          <button
            disabled={pw.busy || !pw.current || pw.next.length < 8}
            className="flex h-7 items-center rounded-md bg-accent px-2.5 text-xs font-medium text-white hover:bg-[#6b77e0] disabled:opacity-50"
          >
            {pw.busy ? "Saving…" : "Save"}
          </button>
          <button type="button" onClick={() => setPw({ open: false, current: "", next: "", busy: false })} className="px-1.5 text-xs text-faint hover:text-fg">
            Cancel
          </button>
        </form>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setPw((x) => ({ ...x, open: true }))}
            className="flex h-7 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs text-fg-2 hover:text-fg"
          >
            <KeyRound className="size-3.5" /> Change password
          </button>
          <button onClick={() => void logOut()} className="flex h-7 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs text-fg-2 hover:text-fg">
            <LogOut className="size-3.5" /> Log out
          </button>
          <button onClick={() => void logOut(true)} className="flex h-7 items-center px-1.5 text-xs text-faint hover:text-fg">
            Log out everywhere
          </button>
        </div>
      )}
    </Section>
  );
}

function SoundSlot({ slot, label, current }: { slot: "tier" | "league"; label: string; current: string | null }) {
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: qk.settings });
  const upload = async (f: File) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/media/${slot}`, {
        method: "PUT",
        headers: { "content-type": f.type || "audio/mpeg", "x-file-name": encodeURIComponent(f.name) },
        body: f,
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Upload failed");
      sfx().pop();
      await refresh();
    } catch (e) {
      toastError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex items-center justify-between gap-3 text-[13px] text-fg-2">
      <div className="min-w-0">
        <div>{label}</div>
        <div className="truncate text-2xs text-faint">{current ? `Custom: ${current}` : "Built-in fanfare"}</div>
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <button
          onClick={() => {
            if (current) {
              if (!sfx().playFile(`/api/media/${slot}?v=${encodeURIComponent(current)}`)) toastError("Sounds are muted");
            } else if (slot === "league") sfx().leagueUp();
            else sfx().rankUp();
          }}
          className="flex h-7 items-center gap-1 rounded-md border border-line px-2 text-xs text-muted hover:text-fg"
          title="Preview"
        >
          <Play className="size-3" />
        </button>
        <button
          disabled={busy}
          onClick={() => input.current?.click()}
          className="flex h-7 items-center gap-1.5 rounded-md border border-line px-2 text-xs text-muted hover:text-fg disabled:opacity-50"
        >
          <Upload className="size-3" /> {busy ? "Uploading…" : current ? "Replace" : "Upload"}
        </button>
        {current && (
          <button
            onClick={async () => {
              await fetch(`/api/media/${slot}`, { method: "DELETE" });
              await refresh();
            }}
            className="flex h-7 items-center rounded-md px-1.5 text-xs text-faint hover:text-hp"
            title="Back to the built-in sound"
          >
            <Trash className="size-3" />
          </button>
        )}
        <input
          ref={input}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void upload(f);
          }}
        />
      </div>
    </div>
  );
}

function fmtBytes(n: number) {
  return n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function afterRestore(username?: string) {
  if (username) localStorage.removeItem(rankStorageKey(username));
  window.location.href = "/";
}

function Backups() {
  const qc = useQueryClient();
  const { data: b } = useBackups();
  const { data: p } = usePlayer();
  const [busy, setBusy] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const backupNow = async () => {
    setBusy("backup");
    try {
      const res = await fetch("/api/backups", { method: "POST" });
      const j = (await res.json()) as { status?: BackupStatusDTO; error?: string };
      if (!res.ok) throw new Error(j.error ?? "Backup failed");
      qc.setQueryData(qk.backups, j.status);
      sfx().coin();
      useFx.getState().toast({ tone: "neutral", title: "Backed up", detail: j.status?.backups[0]?.file });
    } catch (e) {
      toastError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const restore = async (body: BodyInit, json: boolean, what: string) => {
    if (!confirm(`Restore ${what}? Your current data is backed up first, then replaced.`)) return;
    setBusy("restore");
    try {
      const res = await fetch("/api/backups/restore", {
        method: "POST",
        headers: { "content-type": json ? "application/json" : "application/octet-stream" },
        body,
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Restore failed");
      afterRestore(p?.username);
    } catch (e) {
      toastError(e instanceof Error ? e.message : String(e));
      setBusy(null);
    }
  };

  const cloud = async (action: "sync" | "pull") => {
    if (action === "pull" && !confirm("Replace the data on this device with your cloud copy? Your current data is backed up first.")) return;
    setBusy(action);
    try {
      const res = await fetch("/api/sync", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) });
      const j = (await res.json()) as { result?: string; status?: BackupStatusDTO; error?: string };
      if (!res.ok) throw new Error(j.error ?? "Sync failed");
      if (j.result === "pulled") return afterRestore(p?.username);
      qc.setQueryData(qk.backups, j.status);
      sfx().coin();
      const detail = { pushed: "Your latest changes are in the cloud", unchanged: "Already up to date", none: "Nothing in the cloud yet" }[j.result ?? ""] ?? j.result;
      useFx.getState().toast({ tone: "neutral", title: "Synced", detail });
    } catch (e) {
      toastError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const last = b?.backups[0];
  return (
    <Section
      title="Backups"
      desc="Everything in your account (projects, issues, time logs, habits, notes, XP, sounds) is one database. Back up now saves a compressed snapshot of it right away. Restore puts a snapshot back; your current data is backed up first, so nothing is lost."
    >
      {b && (
        <div className="rounded-lg border border-line bg-bg/40 p-3 text-xs">
          <div className="flex items-start gap-2">
            <DatabaseBackup className="mt-0.5 size-4 shrink-0 text-accent-2" />
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="text-fg-2">
                {last ? (
                  <>
                    Last backup <b className="font-medium text-fg">{new Date(last.createdAt).toLocaleString()}</b> · {fmtBytes(last.sizeGz)}{" "}
                    <span className="text-faint">(from {fmtBytes(last.sizeRaw)})</span>
                  </>
                ) : (
                  "No backups yet"
                )}
              </div>
              <div className="text-faint">
                {b.intervalHours ? `Automatic every ${b.intervalHours}h when something changed` : "Automatic backups off"} · saved to{" "}
                <span className="break-all font-mono text-2xs text-muted">{b.dir}</span>
              </div>
              <div className={cn("flex items-center gap-1", b.offsite.configured ? (b.offsite.lastError ? "text-hp" : "text-ok") : "text-faint")}>
                {b.offsite.configured ? <Cloud className="size-3 shrink-0" /> : <CloudOff className="size-3 shrink-0" />}
                <span className="min-w-0 truncate">
                  {b.offsite.configured
                    ? b.offsite.lastError
                      ? `Cloud sync failing: ${b.offsite.lastError}`
                      : b.offsite.syncedAt
                        ? `Cloud synced ${new Date(b.offsite.syncedAt).toLocaleString()} · changes go up within ${b.offsite.intervalMin || "–"} min`
                        : `Cloud storage ready (${b.offsite.target})`
                    : "Only on this device: add cloud storage to sign in elsewhere (README → Cloud backup & sync)"}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={backupNow}
          disabled={!!busy}
          className="flex h-7 items-center gap-1.5 rounded-md bg-accent px-2.5 text-xs font-medium text-white hover:bg-[#6b77e0] disabled:opacity-50"
        >
          <DatabaseBackup className="size-3.5" /> {busy === "backup" ? "Backing up…" : "Back up now"}
        </button>
        <button
          onClick={() => last && void restore(JSON.stringify({ latest: true }), true, `your latest backup (${new Date(last.createdAt).toLocaleString()})`)}
          disabled={!!busy || !last}
          className="flex h-7 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs text-fg-2 hover:text-fg disabled:opacity-50"
        >
          <RotateCcw className="size-3.5" /> {busy === "restore" ? "Restoring…" : "Restore latest"}
        </button>
        {b?.offsite.configured && (
          <>
            <button
              onClick={() => void cloud("sync")}
              disabled={!!busy}
              className="flex h-7 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs text-fg-2 hover:text-fg disabled:opacity-50"
            >
              <RefreshCw className={cn("size-3.5", busy === "sync" && "animate-spin")} /> Sync now
            </button>
            <button
              onClick={() => void cloud("pull")}
              disabled={!!busy}
              className="flex h-7 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs text-fg-2 hover:text-fg disabled:opacity-50"
            >
              <CloudDownload className="size-3.5" /> {busy === "pull" ? "Restoring…" : "Restore from cloud"}
            </button>
          </>
        )}
        {last && (
          <a href={`/api/backups/${last.file}`} className="flex h-7 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs text-fg-2 hover:text-fg">
            <Download className="size-3.5" /> Download latest
          </a>
        )}
        <a href="/api/export" className="flex h-7 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs text-fg-2 hover:text-fg">
          <FileJson className="size-3.5" /> Export JSON
        </a>
        <button
          onClick={() => file.current?.click()}
          disabled={!!busy}
          className="flex h-7 items-center gap-1.5 rounded-md border border-line px-2.5 text-xs text-fg-2 hover:text-fg disabled:opacity-50"
        >
          <Upload className="size-3.5" /> Restore from file…
        </button>
        <input
          ref={file}
          type="file"
          accept=".gz,.db,application/gzip"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void restore(f, false, f.name);
          }}
        />
      </div>
      {b && b.backups.length > 0 && (
        <div className="max-h-56 overflow-y-auto rounded-lg border border-line-soft">
          {b.backups.map((x) => (
            <div key={x.file} className="group flex items-center gap-3 border-b border-line-soft px-3 py-1.5 text-xs last:border-0">
              <span className="w-36 shrink-0 text-fg-2">{new Date(x.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</span>
              <span className="w-20 shrink-0 text-faint">{x.reason}</span>
              <span className="flex-1 font-mono text-2xs text-muted">{fmtBytes(x.sizeGz)}</span>
              {x.offsite === "ok" && <Cloud className="size-3 text-ok" aria-label="Uploaded" />}
              <a href={`/api/backups/${x.file}`} className="text-faint hover:text-fg" title="Download">
                <Download className="size-3.5" />
              </a>
              <button
                onClick={() => void restore(JSON.stringify({ file: x.file }), true, `the backup from ${new Date(x.createdAt).toLocaleString()}`)}
                className="text-faint opacity-0 hover:text-fg group-hover:opacity-100"
                title="Restore this backup"
              >
                <RotateCcw className="size-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

function DangerZone() {
  const { data: p } = usePlayer();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <Section title="Start fresh" desc="Wipe every project, issue, time log, habit, note and stat in this account and start over. A full backup is saved first, so this can be undone from Backups. Other accounts aren't touched.">
      <div className="flex items-center gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder="Type RESET"
          className="h-7 w-32 rounded-md border border-line bg-bg/50 px-2 font-mono text-xs text-fg outline-none placeholder:text-faint focus:border-hp/50"
        />
        <button
          disabled={text !== "RESET" || busy}
          onClick={async () => {
            setBusy(true);
            try {
              const res = await fetch("/api/reset", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ confirm: "RESET" }),
              });
              const j = await res.json();
              if (!res.ok) throw new Error(j.error ?? "Reset failed");
              afterRestore(p?.username);
            } catch (e) {
              toastError(e instanceof Error ? e.message : String(e));
              setBusy(false);
            }
          }}
          className="flex h-7 items-center gap-1.5 rounded-md border border-hp/40 px-2.5 text-xs text-hp hover:bg-hp/10 disabled:opacity-40"
        >
          <Trash className="size-3.5" /> {busy ? "Resetting…" : "Erase everything"}
        </button>
      </div>
    </Section>
  );
}
