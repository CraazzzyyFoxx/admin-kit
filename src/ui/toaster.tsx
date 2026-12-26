"use client";

import { useEffect, type CSSProperties } from "react";
import { Check, CircleAlert, Info, TriangleAlert, X } from "lucide-react";
import { DismissableLayer } from "radix-ui/internal";
import { Toaster as Sonner } from "sonner";

import { useTranslations } from "../lib/intl.js";
import { focusedToast, setToaster } from "../lib/toaster-reach.js";
import { cn } from "../lib/utils.js";
import { buttonVariants } from "./button.js";
import { Spinner } from "./spinner.js";
import { TONE_HUE, TONE_TEXT } from "./tone.js";

/** One step lighter than the floating panels, which it lies over. */
const SURFACE =
  "border bg-admin-toast text-foreground [--admin-control-border:var(--admin-toast-border,--theme(--color-input))] shadow-[inset_0_1px_0_var(--admin-edge,transparent),0_14px_30px_-14px_rgb(0_0_0/0.7)]";

/** A confirmation: as wide as its text, full width on a phone (Sonner's own rule). */
const LINE =
  "mx-auto flex min-h-10 w-fit max-w-full items-center gap-2 rounded-[10px] border-admin-toast py-2 ps-3 pe-4 has-[[data-description]]:items-start max-[601px]:mx-0";

/** A problem: icon, text, close; its buttons under the text. */
const CARD =
  "grid w-full grid-cols-[1.125rem_minmax(0,1fr)_auto] gap-x-2.5 rounded-xl border-[color:color-mix(in_srgb,var(--tone-hue)_38%,transparent)] p-3.5 [&_[data-button]]:col-start-2 [&_[data-button]]:mt-3 [&_[data-button]]:justify-self-start [&_[data-content]]:col-start-2 [&_[data-content]]:row-start-1 [&_[data-icon]]:col-start-1 [&_[data-icon]]:row-start-1 [&_[data-title]]:font-semibold";

/** The distance from the foot of the window, above whatever bar stands there. */
const BOTTOM = "calc(20px + var(--admin-bar-h, 0px) + var(--admin-toast-lift, 0px))";

/**
 * The app's one toaster; mount it once, inside `AdminKitProvider`. `notify` (`kit/notify`) fills it, and
 * a bare Sonner `toast.*` gets the same two shapes by its type.
 *
 * At the foot, centred on the window or, with `--admin-toast-start`, on the area beside a sidebar. It
 * stands above a `SaveBar` or a `DataTable`'s bulk bar by itself (`--admin-bar-h`); an app adds
 * the height of its own bottom chrome as `--admin-toast-lift`.
 *
 * It is a branch of Radix's layers: over a modal a toast can be pressed, and pressing it does not
 * close the modal under it. By keyboard Alt+T goes to the toasts and Escape back.
 *
 * `theme="light"` at all times: Sonner's dark rules are unlayered and recolour the description and the
 * close button over any utility, its light ones only set variables nothing here reads.
 */
export function Toaster() {
  const t = useTranslations("adminKit");
  useEffect(() => {
    // Before Radix hears it on the document and closes the modal under the toast.
    const leaveToast = (event: KeyboardEvent) => {
      const toast = event.key === "Escape" ? focusedToast() : null;
      if (!toast) return;
      event.stopPropagation();
      // Sonner gives the focus back to where it came from.
      toast.blur();
    };
    window.addEventListener("keydown", leaveToast, true);
    return () => window.removeEventListener("keydown", leaveToast, true);
  }, []);
  return (
    <DismissableLayer.Branch asChild ref={setToaster}>
      <Sonner
        theme="light"
        position="bottom-center"
        expand
        gap={8}
        duration={3000}
        offset={{ bottom: BOTTOM }}
        mobileOffset={{ bottom: BOTTOM }}
        containerAriaLabel={t("toast.region")}
        className="[font-family:inherit]! transition-[bottom]! duration-200! min-[601px]:left-[calc(50%+var(--admin-toast-start,0px)/2)]!"
        style={{ "--width": "420px" } as CSSProperties}
        icons={{
          success: <Check className={cn("size-4", TONE_TEXT.success)} strokeWidth={2.5} />,
          info: <Info className={cn("size-4", TONE_TEXT.info)} />,
          warning: <TriangleAlert className={cn("size-4.5", TONE_TEXT.warning)} />,
          error: <CircleAlert className={cn("size-4.5", TONE_TEXT.danger)} />,
          loading: <Spinner className="size-4" />,
          close: <X className="size-4" aria-hidden />
        }}
        toastOptions={{
          unstyled: true,
          closeButtonAriaLabel: t("common.close"),
          classNames: {
            toast: cn(
              SURFACE,
              // Over a modal the page takes no pointer events, and a toast would inherit that.
              "pointer-events-auto inset-x-0 text-body",
              "data-[swiping=false]:duration-250! data-[swiping=false]:ease-[cubic-bezier(0.23,1,0.32,1)]!"
            ),
            default: LINE,
            success: LINE,
            info: LINE,
            loading: LINE,
            error: cn(CARD, TONE_HUE.danger),
            warning: cn(CARD, TONE_HUE.warning),
            content: "flex min-w-0 flex-col gap-0.5",
            title: "font-medium",
            description: "text-caption whitespace-pre-line text-admin-muted",
            icon: "grid h-[1lh] shrink-0 place-items-center",
            closeButton:
              "col-start-3 row-start-1 -me-1 -mt-0.5 grid size-6 cursor-pointer place-items-center rounded-md text-admin-dim transition-colors hover:bg-admin-raised-hover hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring",
            actionButton: buttonVariants({ variant: "outline", size: "sm" }),
            cancelButton: buttonVariants({ variant: "ghost", size: "sm" })
          }
        }}
      />
    </DismissableLayer.Branch>
  );
}
