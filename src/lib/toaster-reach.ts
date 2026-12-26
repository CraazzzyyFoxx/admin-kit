"use client";

import { FocusScope } from "radix-ui/internal";

/** The toaster's element while it is mounted. */
let toaster: HTMLElement | null = null;

export const setToaster = (element: HTMLElement | null) => {
  toaster = element;
};

export const focusedToast = () => {
  const focused = document.activeElement as HTMLElement | null;
  return toaster?.contains(focused) ? focused : null;
};

/** Inside a modal's content: Alt+T takes the keyboard to the toasts over it, which the modal's focus trap would take back. */
export function ToastsInReach() {
  FocusScope.useFocusScopeBranch(toaster);
  return null;
}
