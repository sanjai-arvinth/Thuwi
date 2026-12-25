"use client";

import { useSyncExternalStore } from "react";

/** Live result of a CSS media query (false during server render). */
export function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Phone-sized screen (below Tailwind's `md`). */
export const usePhone = () => useMedia("(max-width: 767px)");
/** No hover, e.g. a phone or tablet touch screen. */
export const useTouch = () => useMedia("(hover: none)");
