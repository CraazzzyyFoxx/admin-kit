import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";

import { reportFailure } from "../lib/failures.js";
import { AdminKitProvider, useDescribeError, type ErrorDescription } from "../provider.js";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "../ui/dialog.js";
import { Toaster } from "../ui/toaster.js";
import { notify } from "./notify.js";

class HttpError extends Error {
  constructor(
    message: string,
    readonly described: ErrorDescription
  ) {
    super(message);
  }
}
const describeError = (error: unknown): ErrorDescription =>
  error instanceof HttpError ? error.described : { detail: String(error) };

const mount = (onSignIn?: () => void) =>
  render(
    <AdminKitProvider describeError={describeError} onSignIn={onSignIn}>
      <Toaster />
    </AdminKitProvider>
  );
const card = (text: string) => screen.findByText(text).then((node) => node.closest("li") as HTMLElement);
const buttons = (node: HTMLElement) =>
  [...node.querySelectorAll("button")].map((button) => button.getAttribute("aria-label") ?? button.textContent);

const settled = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

afterEach(async () => {
  await act(async () => {
    toast.dismiss();
    await new Promise((resolve) => setTimeout(resolve, 300));
  });
});

describe("notify", () => {
  it("a new confirmation replaces the one on screen", async () => {
    mount();
    act(() => void notify.success("Stage saved"));
    await screen.findByText("Stage saved");
    act(() => void notify.success("Order saved"));
    await screen.findByText("Order saved");
    await waitFor(() => expect(screen.queryByText("Stage saved")).toBeNull());
  });

  it("the same problem counts up, another reason of it takes the card's place, and a closed one starts over", async () => {
    mount();
    const locked = new HttpError("locked", { status: 409, message: "The stage is locked." });
    act(() => void notify.apiError(locked, { title: "Could not save" }));
    act(() => void notify.apiError(locked, { title: "Could not save" }));
    expect(await screen.findByText("×2")).toBeInTheDocument();
    expect(screen.getAllByText("The stage is locked.")).toHaveLength(1);

    act(() => void notify.apiError(new HttpError("gone", { status: 404 }), { title: "Could not save" }));
    await screen.findByText("This no longer exists. Refresh the data and check.");
    await waitFor(() => expect(screen.queryByText("The stage is locked.")).toBeNull());

    fireEvent.click((await card("Could not save")).querySelector('[aria-label="Close"]')!);
    // Within Sonner's exit: an update to the closing toast would be lost with it.
    act(() => void notify.apiError(new HttpError("gone", { status: 404 }), { title: "Could not save" }));
    await settled(300);
    expect(screen.getAllByText("Could not save")).toHaveLength(1);
    expect(screen.queryByText("×2")).toBeNull();
  });

  it("offers the one button that helps", async () => {
    const signIn = vi.fn();
    mount(signIn);
    const refresh = vi.fn();
    const report = (title: string, described: ErrorDescription, retry?: () => void) =>
      act(() => reportFailure({ error: new HttpError(title, described), title, refresh, retry }));

    report("A write without an answer", { status: 503, write: true, detail: "service unavailable" });
    const unanswered = await card("A write without an answer");
    expect(unanswered).toHaveTextContent("The change may have gone through.");
    expect(buttons(unanswered)).toEqual(["Close", "Refresh data", "Details"]);

    report("A write that can repeat", { kind: "network", write: true }, () => {});
    const repeatable = await card("A write that can repeat");
    expect(repeatable).not.toHaveTextContent("may have gone through");
    expect(buttons(repeatable)).toEqual(["Close", "Retry"]);

    report("A known refusal", { status: 409, message: "5 matches have started." }, () => {});
    expect(buttons(await card("A known refusal"))).toEqual(["Close"]);

    const blocked = new HttpError("blocked", { status: 409, message: "A step before it is open." });
    act(() => void notify.apiError(blocked, { title: "Could not start", description: "First: close registration" }));
    expect(await card("Could not start")).toHaveTextContent("A step before it is open.First: close registration");

    report("An ended session", { status: 401 });
    await screen.findByText("An ended session");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(signIn).toHaveBeenCalledOnce();
  });

  it("a refusal the app has no words for keeps the server's text: under Details, or in line where there are none", async () => {
    const refused = new HttpError("x", { status: 422, write: true, detail: "must be an https link" });
    const Field = () => <output>{useDescribeError()(refused).message}</output>;
    mount();
    render(
      <AdminKitProvider describeError={describeError}>
        <Field />
      </AdminKitProvider>
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "The server did not accept these values. Check them and try again. Server said: must be an https link"
    );

    act(() => void notify.apiError(refused, { title: "Could not save" }));
    expect(await card("Could not save")).not.toHaveTextContent("https");
  });

  it("without a title the reason is the heading, said once", async () => {
    mount();
    act(() => void notify.apiError(new HttpError("x", { status: 403 })));
    await screen.findByText("You do not have permission for this.");
    expect(screen.getAllByText("You do not have permission for this.")).toHaveLength(1);
  });

  it("keeps the server's text and the request id under Details", async () => {
    mount();
    act(
      () =>
        void notify.apiError(new HttpError("x", { status: 500, detail: "boom", requestId: "9f1c" }), {
          title: "Could not save"
        })
    );
    const node = await card("Could not save");
    expect(node).not.toHaveTextContent("boom");
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    await screen.findByText("boom");
    expect(screen.getByText("9f1c")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy details" })).toBeInTheDocument();
  });

  /** A toast over an open modal; returns the toast's close button. */
  const overModal = async () => {
    render(
      <AdminKitProvider describeError={describeError}>
        <Toaster />
        <Dialog defaultOpen>
          <DialogContent>
            <DialogTitle>Edit</DialogTitle>
            <DialogDescription>Fields</DialogDescription>
            <input aria-label="Name" />
          </DialogContent>
        </Dialog>
      </AdminKitProvider>
    );
    // Radix listens for a press outside from the next task on.
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
    act(() => void notify.error("Could not upload"));
    return (await card("Could not upload")).querySelector<HTMLElement>('[aria-label="Close"]')!;
  };

  it("the keyboard goes to a toast over a modal, and Escape brings it back to the modal", async () => {
    const close = await overModal();
    const field = screen.getByRole("textbox", { name: "Name" });
    act(() => field.focus());
    fireEvent.keyDown(field, { key: "t", code: "KeyT", altKey: true });
    act(() => close.focus());
    expect(close).toHaveFocus();

    fireEvent.keyDown(close, { key: "Escape", code: "Escape" });
    expect(field).toHaveFocus();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(field, { key: "Escape", code: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("pressing a toast over a modal leaves the modal open", async () => {
    const close = await overModal();
    fireEvent.pointerDown(close, { button: 0, pointerType: "mouse" });
    fireEvent.click(close);
    await waitFor(() => expect(screen.queryByText("Could not upload")).toBeNull());
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
