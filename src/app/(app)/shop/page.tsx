"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Coins, Gift, Pencil, Plus, ShoppingBag, Trash, Undo2 } from "lucide-react";
import { useState } from "react";
import { ActivityFeed } from "@/components/activity/ActivityFeed";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { PageHeader } from "@/components/ui/PageHeader";
import { usePlayer, useRewardMutations, useRewards, useTreatMutations, useTreats } from "@/hooks/data";
import type { RewardDTO } from "@/lib/types";
import { cn } from "@/lib/utils";
import { sfx } from "@/sfx/sound-engine";

const EMOJI = ["🎁", "🎮", "🍛", "🎬", "😴", "📚", "☕", "🍕", "🎧", "🛍️", "🏖️", "🍦"];

export default function ShopPage() {
  const { data: rewards = [] } = useRewards();
  const { data: player } = usePlayer();
  const { create, update, remove, redeem } = useRewardMutations();
  const [form, setForm] = useState<{ id?: number; title: string; cost: string; icon: string } | null>(null);
  const gold = player?.gold ?? 0;

  const submit = () => {
    if (!form || !form.title.trim() || !(Number(form.cost) > 0)) return;
    sfx().pop();
    const payload = { title: form.title, cost: Math.round(Number(form.cost)), icon: form.icon };
    if (form.id) update.mutate({ id: form.id, patch: payload });
    else create.mutate(payload);
    setForm(null);
  };

  return (
    <div>
      <PageHeader>
        <ShoppingBag className="size-4 text-muted" />
        <span className="font-medium text-fg">Rewards shop</span>
      </PageHeader>
      <div className="mx-auto max-w-5xl px-6 py-8">
        <div className="flex items-end justify-between">
          <div>
            <div className="text-xs text-muted">Your purse</div>
            <div className="mt-1 flex items-center gap-2">
              <Coins className="size-6 text-gold" />
              <AnimatedNumber value={gold} format={(v) => Math.floor(v).toString()} className="font-mono text-3xl font-semibold text-fg tabular" />
              <span className="text-sm text-muted">gold</span>
            </div>
            <div className="mt-1 text-xs text-faint">Earn gold by finishing issues, dailies, habits and focus time. Spend it guilt-free.</div>
          </div>
          <button
            onClick={() => setForm({ title: "", cost: "50", icon: "🎁" })}
            className="flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-line bg-surface px-3 text-xs text-fg-2 hover:text-fg"
          >
            <Plus className="size-3.5" /> New reward
          </button>
        </div>

        <AnimatePresence>
          {form && (
            <motion.form
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === "Escape") setForm(null);
              }}
              className="overflow-hidden"
            >
              <div className="mt-6 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface p-3">
                <div className="flex gap-0.5">
                  {EMOJI.map((e) => (
                    <button
                      type="button"
                      key={e}
                      onClick={() => setForm((f) => f && { ...f, icon: e })}
                      className={cn("size-7 rounded-md text-base", form.icon === e ? "bg-surface-3" : "opacity-60 hover:opacity-100")}
                    >
                      {e}
                    </button>
                  ))}
                </div>
                <input
                  autoFocus
                  value={form.title}
                  onChange={(e) => setForm((f) => f && { ...f, title: e.target.value })}
                  placeholder="e.g. Order biryani"
                  className="h-8 min-w-48 flex-1 rounded-md border border-line bg-bg/50 px-3 text-[13px] text-fg outline-none placeholder:text-faint focus:border-[#33364a]"
                />
                <div className="flex h-8 items-center gap-1.5 rounded-md border border-line bg-bg/50 px-2">
                  <Coins className="size-3.5 text-gold" />
                  <input
                    value={form.cost}
                    onChange={(e) => setForm((f) => f && { ...f, cost: e.target.value.replace(/[^\d]/g, "") })}
                    className="w-14 bg-transparent font-mono text-[13px] text-fg outline-none"
                  />
                </div>
                <button type="submit" className="h-8 rounded-md bg-accent px-3 text-xs font-medium text-white hover:bg-[#6b77e0]">
                  {form.id ? "Save" : "Add"}
                </button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>

        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence initial={false}>
            {rewards.map((r) => (
              <RewardCard
                key={r.id}
                r={r}
                gold={gold}
                onBuy={() => redeem.mutate(r.id)}
                onEdit={() => setForm({ id: r.id, title: r.title, cost: String(r.cost), icon: r.icon })}
                onDelete={() => remove.mutate(r.id)}
              />
            ))}
          </AnimatePresence>
        </div>

        <Treats />

        <h2 className="mb-3 mt-12 text-[13px] font-medium text-fg">Recent activity</h2>
        <ActivityFeed limit={25} composer={false} showIssue compact />
      </div>
    </div>
  );
}

function RewardCard({ r, gold, onBuy, onEdit, onDelete }: { r: RewardDTO; gold: number; onBuy: () => void; onEdit: () => void; onDelete: () => void }) {
  const affordable = gold >= r.cost;
  const pct = Math.min(100, (gold / r.cost) * 100);
  const [shake, setShake] = useState(0);
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1, x: shake ? [0, -6, 6, -4, 4, 0] : 0 }}
      exit={{ opacity: 0, scale: 0.95 }}
      transition={{ type: "spring", stiffness: 400, damping: 30, x: { duration: 0.35 } }}
      className="group relative flex flex-col rounded-xl border border-line bg-surface p-4 hover:border-[#2e303a]"
    >
      <div className="flex items-start gap-3">
        <span className="flex size-10 items-center justify-center rounded-lg bg-surface-2 text-xl">{r.icon}</span>
        <div className="min-w-0 flex-1">
          <div className="text-[13.5px] font-medium text-fg">{r.title}</div>
          <div className="text-xs text-faint">
            {r.notes || (r.timesRedeemed ? `Redeemed ${r.timesRedeemed}×` : "Never redeemed")}
          </div>
        </div>
        {r.kind === "custom" && (
          <div className="flex opacity-0 transition-opacity group-hover:opacity-100">
            <button onClick={onEdit} className="rounded p-1 text-faint hover:bg-surface-2 hover:text-fg-2">
              <Pencil className="size-3.5" />
            </button>
            <button onClick={onDelete} className="rounded p-1 text-faint hover:bg-hp/10 hover:text-hp">
              <Trash className="size-3.5" />
            </button>
          </div>
        )}
      </div>
      <div className="mt-4 flex items-center gap-3">
        <div className="h-1 flex-1 overflow-hidden rounded-full bg-surface-3" title={affordable ? "Affordable" : `${Math.ceil(r.cost - gold)} gold to go`}>
          <motion.div className={cn("h-full rounded-full", affordable ? "bg-gold" : "bg-gold/40")} initial={false} animate={{ width: `${pct}%` }} />
        </div>
        <motion.button
          whileTap={{ scale: 0.92 }}
          onClick={() => {
            if (!affordable) {
              setShake((s) => s + 1);
              sfx().error();
              return;
            }
            onBuy();
          }}
          className={cn(
            "flex h-7 items-center gap-1.5 rounded-md px-2.5 font-mono text-xs font-medium transition-colors",
            affordable ? "bg-gold/15 text-gold hover:bg-gold/25" : "bg-surface-2 text-faint",
          )}
        >
          <Coins className="size-3.5" />
          {r.cost}
        </motion.button>
      </div>
    </motion.div>
  );
}

/** Real-life rewards unlocked by tasks that carry a custom reward. */
function Treats() {
  const { data: treats = [] } = useTreats();
  const { claim, remove } = useTreatMutations();
  const open = treats.filter((t) => !t.claimedAt);
  const enjoyed = treats.filter((t) => t.claimedAt);
  return (
    <section className="mt-12">
      <div className="mb-3 flex items-end justify-between">
        <div>
          <h2 className="text-[13px] font-medium text-fg">Unlocked treats</h2>
          <div className="text-xs text-muted">Rewards you picked for specific tasks. Finish the task, then enjoy it here.</div>
        </div>
        {open.length > 0 && <span className="font-mono text-xs text-gold">{open.length} waiting</span>}
      </div>
      {treats.length === 0 && (
        <div className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-xs text-faint">
          Give a to-do, daily or issue a reward (e.g. “Watch an episode”) — finishing it unlocks the treat here.
        </div>
      )}
      <div className="space-y-1.5">
        <AnimatePresence initial={false}>
          {open.map((t) => (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0 }}
              className="flex items-center gap-3 rounded-xl border border-gold/25 bg-gradient-to-r from-gold/10 to-transparent px-4 py-3"
            >
              <Gift className="size-4 shrink-0 text-gold" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-medium text-fg">{t.title}</div>
                <div className="truncate text-2xs text-faint">for {t.source}</div>
              </div>
              <button
                onClick={() => {
                  sfx().coin();
                  claim.mutate({ id: t.id, claimed: true });
                }}
                className="flex h-7 items-center gap-1.5 rounded-md bg-gold/15 px-2.5 text-xs font-medium text-gold hover:bg-gold/25"
              >
                <Check className="size-3.5" /> Enjoyed
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      {enjoyed.length > 0 && (
        <div className="mt-4">
          <div className="mb-1 text-2xs uppercase tracking-wider text-faint">Enjoyed</div>
          {enjoyed.slice(0, 12).map((t) => (
            <div key={t.id} className="group flex items-center gap-3 rounded-md px-2 py-1 text-xs text-muted hover:bg-surface-2">
              <Check className="size-3 text-ok" />
              <span className="min-w-0 flex-1 truncate">
                {t.title} <span className="text-faint">· {t.source}</span>
              </span>
              <span className="text-2xs text-faint">{new Date(t.claimedAt!).toLocaleDateString()}</span>
              <button onClick={() => claim.mutate({ id: t.id, claimed: false })} title="Not yet" className="text-faint opacity-0 hover:text-fg group-hover:opacity-100">
                <Undo2 className="size-3" />
              </button>
              <button onClick={() => remove.mutate(t.id)} title="Delete" className="text-faint opacity-0 hover:text-hp group-hover:opacity-100">
                <Trash className="size-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
