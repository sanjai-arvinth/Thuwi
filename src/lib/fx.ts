"use client";

import confetti from "canvas-confetti";
import { sfx } from "@/sfx/sound-engine";
import { useFx } from "@/stores/fx";
import type { GameEvent } from "./types";

const PALETTE = ["#5e6ad2", "#8b93ff", "#e5b54b", "#4cb782", "#f2f2f5"];

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function burst(kind: "small" | "big" = "small", origin?: { x: number; y: number }) {
  if (reducedMotion()) return;
  if (kind === "small") {
    void confetti({
      particleCount: 45,
      spread: 62,
      startVelocity: 32,
      gravity: 1.1,
      scalar: 0.8,
      ticks: 120,
      origin: origin ?? { x: 0.5, y: 0.75 },
      colors: PALETTE,
      disableForReducedMotion: true,
    });
    return;
  }
  const end = Date.now() + 700;
  const frame = () => {
    void confetti({ particleCount: 6, angle: 60, spread: 70, origin: { x: 0, y: 0.7 }, colors: PALETTE, scalar: 0.9 });
    void confetti({ particleCount: 6, angle: 120, spread: 70, origin: { x: 1, y: 0.7 }, colors: PALETTE, scalar: 0.9 });
    if (Date.now() < end) requestAnimationFrame(frame);
  };
  frame();
  void confetti({ particleCount: 120, spread: 100, startVelocity: 45, origin: { x: 0.5, y: 0.45 }, colors: PALETTE, scalar: 1 });
}

/** Turn server game events into sound, toasts, floaters and confetti. */
export function playEvents(events: GameEvent[], opts: { origin?: { x: number; y: number } } = {}) {
  if (!events?.length) return;
  const fx = useFx.getState();
  const s = sfx();
  let delay = 0;
  const later = (fn: () => void) => {
    setTimeout(fn, delay);
    delay += 140;
  };

  for (const e of events) {
    switch (e.kind) {
      case "reward": {
        later(() => {
          if (e.crit > 1) {
            s.crit();
            fx.toast({ tone: "crit", title: `Critical hit! ${e.crit}× XP`, detail: `+${e.xp} XP${goldPart(e.gold)} · ${e.reason}` }, 3600);
            burst("small", opts.origin);
          } else {
            s.coin();
            fx.toast({ tone: "xp", title: `+${e.xp} XP`, detail: `${e.gold ? `+${fmtGold(e.gold)} gold · ` : ""}${e.reason}` });
            if (e.big) burst("small", opts.origin);
          }
          if (e.xp) fx.float({ text: `+${e.xp} XP`, tone: "xp" });
          if (e.gold) fx.float({ text: `+${fmtGold(e.gold)}`, tone: "gold" });
          fx.bump("xp");
          fx.bump("gold");
        });
        break;
      }
      case "revoke":
        fx.toast({ tone: "neutral", title: `−${e.xp} XP`, detail: e.reason });
        fx.bump("xp");
        break;
      case "damage":
        later(() => {
          s.hurt();
          fx.toast({ tone: "hp", title: `−${e.hp} HP`, detail: e.reason });
          fx.float({ text: `−${e.hp} HP`, tone: "hp" });
          fx.bump("hp");
        });
        break;
      case "heal":
        later(() => {
          fx.toast({ tone: "heal", title: `+${e.hp} HP`, detail: e.reason });
          fx.float({ text: `+${e.hp} HP`, tone: "heal" });
          fx.bump("hp");
        });
        break;
      case "spend":
        later(() => {
          s.spend();
          fx.toast({ tone: "gold", title: `Redeemed · ${e.reason}`, detail: `−${e.gold} gold. Enjoy it — you earned it.` }, 3200);
          fx.bump("gold");
        });
        break;
      case "levelUp":
        delay += 250;
        later(() => {
          s.levelUp();
          burst("big");
          fx.showLevelUp(e.level);
        });
        break;
      case "streak":
        later(() => {
          fx.bump("streak");
          if (e.milestone) {
            s.streak();
            burst("big");
            fx.toast({ tone: "streak", title: `${e.streak}-day streak!`, detail: "Milestone reached — keep the flame alive." }, 4200);
          } else {
            s.check();
            fx.toast({ tone: "streak", title: `Streak extended · ${e.streak} days`, detail: "Today's goal is done." }, 3200);
          }
        });
        break;
      case "treat":
        delay += 200;
        later(() => {
          s.bell();
          burst("small", opts.origin);
          fx.toast({ tone: "gold", title: `🎁 Reward unlocked: ${e.title}`, detail: `${e.source} · find it in the Shop` }, 4600);
        });
        break;
      case "fainted":
        later(() => {
          s.hurt();
          fx.toast({ tone: "hp", title: "You fainted", detail: `HP refilled, lost ${e.goldLost} gold. Gentle restart.` }, 4500);
        });
        break;
    }
  }
}

function goldPart(g: number) {
  return g ? ` · +${fmtGold(g)} gold` : "";
}

function fmtGold(g: number) {
  return Number.isInteger(g) ? String(g) : g.toFixed(1);
}

export function toastError(message: string) {
  sfx().error();
  useFx.getState().toast({ tone: "error", title: message }, 3200);
}
