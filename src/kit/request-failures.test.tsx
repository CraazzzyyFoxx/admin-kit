import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery
} from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminKitProvider, browserAdapter } from "../provider.js";
import { Toaster } from "../ui/toaster.js";
import { LoadErrorNote } from "./EmptyNote.js";
import { notify } from "./notify.js";
import { mutationFailures, queryFailures, type MutationFailureMeta } from "./request-failures.js";

const outage = () => Object.assign(new Error("service unavailable"), { status: 503 });
const describeError = (error: unknown) => {
  const { status, requestId } = error as { status?: number; requestId?: string };
  return { status, requestId, write: true, detail: requestId && "boom" };
};

const signedOut = (error: unknown) => (error as { status?: number }).status === 401;
const mount = (ui: React.ReactNode) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          mutationCache: new MutationCache(mutationFailures),
          queryCache: new QueryCache(queryFailures(signedOut)),
          defaultOptions: { queries: { retry: false } }
        })
      }
    >
      <AdminKitProvider describeError={describeError}>
        <Toaster />
        {ui}
      </AdminKitProvider>
    </QueryClientProvider>
  );
const settle = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

afterEach(async () => {
  act(() => void toast.dismiss());
  await settle(300);
});

function Save({ run, meta, onError }: { run: () => Promise<unknown>; meta: MutationFailureMeta; onError?: () => void }) {
  const save = useMutation({ mutationFn: run, meta: { ...meta }, onError });
  return <button onClick={() => save.mutate()}>Save</button>;
}
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

describe("mutationFailures", () => {
  it("one toast per failure, taken away when the same action works", async () => {
    const run = vi.fn().mockRejectedValueOnce(outage()).mockResolvedValueOnce(undefined);
    const rollBack = vi.fn();
    mount(<Save run={run} meta={{ errorTitle: "Could not save" }} onError={rollBack} />);
    press("Save");
    await screen.findByText("Could not save");
    expect(rollBack).toHaveBeenCalledOnce();
    expect(document.querySelectorAll("[data-sonner-toast]")).toHaveLength(1);
    // Nobody said a repeat is harmless.
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    expect(screen.getByRole("button", { name: "Refresh data" })).toBeInTheDocument();

    press("Save");
    await waitFor(() => expect(screen.queryByText("Could not save")).toBeNull());
  });

  it("a retry-safe mutation runs again with what it was sent", async () => {
    const run = vi.fn().mockRejectedValueOnce(outage()).mockResolvedValueOnce(undefined);
    mount(<Save run={run} meta={{ errorTitle: "Could not reorder", retrySafe: true }} />);
    press("Save");
    fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.queryByText("Could not reorder")).toBeNull());
    expect(run).toHaveBeenCalledTimes(2);
  });

  /** One switch per row, all under one title, and one more control on the page. */
  function Rows({ run, details }: { run: (id: number) => Promise<unknown>; details?: boolean }) {
    const enable = useMutation({
      mutationFn: ({ id }: { id: number; enabled: boolean }) => run(id),
      meta: { errorTitle: "Could not switch on", errorRow: ({ id }: { id: number }) => id, retrySafe: true }
    });
    const other = useMutation({ mutationFn: async () => "saved" });
    return (
      <>
        {[1, 2].map((id) => (
          <button key={id} onClick={() => enable.mutate({ id, enabled: true })}>
            Row {id}
          </button>
        ))}
        <button onClick={() => other.mutate()}>Other</button>
        {details ? "details" : null}
      </>
    );
  }

  it("rows that failed alike share a card: one retry repeats each, and a row that works leaves the other on it", async () => {
    let down = true;
    const run = vi.fn(async (id: number) => (down ? Promise.reject(outage()) : id));
    mount(<Rows run={run} />);
    press("Row 1");
    press("Row 2");
    expect(await screen.findByText("×2")).toBeInTheDocument();

    run.mockClear();
    press("Retry");
    await waitFor(() => expect(run.mock.calls).toEqual([[1], [2]]));
    // Both failed again, and both can still be repeated.
    expect(await screen.findByText("×4")).toBeInTheDocument();

    down = false;
    press("Row 2");
    await waitFor(() => expect(screen.queryByText(/×/)).toBeNull());
    expect(screen.getByText("Could not switch on")).toBeInTheDocument();
    // Row 2 has gone through since: a repeat of the older request is not offered any more.
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();

    press("Row 1");
    await waitFor(() => expect(screen.queryByText("Could not switch on")).toBeNull());
  });

  it("one retry brings every row back, and a success elsewhere on the page takes the offer away", async () => {
    let down = true;
    const run = vi.fn(async (id: number) => (down ? Promise.reject(outage()) : id));
    mount(<Rows run={run} />);
    press("Row 1");
    press("Row 2");
    await screen.findByText("×2");
    down = false;
    press("Retry");
    await waitFor(() => expect(screen.queryByText("Could not switch on")).toBeNull());

    down = true;
    press("Row 1");
    await screen.findByRole("button", { name: "Retry" });
    press("Other");
    await waitFor(() => expect(screen.queryByRole("button", { name: "Retry" })).toBeNull());
    expect(screen.getByRole("button", { name: "Refresh data" })).toBeInTheDocument();
  });

  it("a failure that comes after something else has gone through offers no repeat", async () => {
    const late = Promise.withResolvers<never>();
    mount(<Rows run={() => late.promise} />);
    press("Row 1");
    press("Other");
    await settle(0);
    await act(async () => late.reject(outage()));
    expect(await screen.findByText("Could not switch on")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  });

  it("a repeat that works takes the offer off other actions, and leaves it to the rows sent along with it", async () => {
    const answers: Record<number, (Error | null)[]> = { 1: [outage(), null], 2: [outage(), outage()] };
    const answer = async (id: number) => {
      const error = answers[id].shift();
      if (error) throw error;
    };
    mount(
      <>
        <Rows run={answer} />
        <Save run={() => Promise.reject(outage())} meta={{ errorTitle: "Could not save", retrySafe: true }} />
      </>
    );
    press("Save");
    await screen.findByText("Could not save");
    press("Row 1");
    press("Row 2");
    await screen.findByText("×2");
    const rows = screen.getByText("Could not switch on").closest<HTMLElement>("[data-sonner-toast]")!;
    const save = screen.getByText("Could not save").closest<HTMLElement>("[data-sonner-toast]")!;
    fireEvent.click(within(rows).getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(within(save).queryByRole("button", { name: "Retry" })).toBeNull());
    expect(await within(rows).findByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("two reasons of one action are two offers: a repeat of one takes the other away", async () => {
    const locked = () => Object.assign(new Error("gateway"), { status: 502 });
    const answers: Record<number, (Error | null)[]> = { 1: [outage(), null], 2: [locked()] };
    const answer = async (id: number) => {
      const error = answers[id].shift();
      if (error) throw error;
    };
    mount(<Rows run={answer} />);
    press("Row 1");
    await screen.findByText("Could not switch on");
    press("Row 2");
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Retry" })).toHaveLength(2));
    const cards = [...document.querySelectorAll<HTMLElement>("[data-sonner-toast]")];
    const first = cards.find((node) => node.textContent?.includes("The service is unavailable right now."))!;
    fireEvent.click(within(first).getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.getAllByText("Could not switch on")).toHaveLength(1));
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
  });

  it("the details are those of a failure still on the card", async () => {
    const answers: Record<number, Error[]> = {
      1: [Object.assign(new Error("boom"), { status: 500, requestId: "first" })],
      2: [Object.assign(new Error("boom"), { status: 500, requestId: "second" })]
    };
    mount(<Rows run={async (id) => { const error = answers[id].shift(); if (error) throw error; }} />);
    press("Row 1");
    press("Row 2");
    await screen.findByText("×2");
    press("Row 2");
    await waitFor(() => expect(screen.queryByText("×2")).toBeNull());
    press("Details");
    expect(await screen.findByText("first")).toBeInTheDocument();
  });

  it("without rows a success of the action takes its failure away, whatever was sent", async () => {
    const run = vi.fn().mockRejectedValueOnce(Object.assign(new Error("taken"), { status: 409 })).mockResolvedValueOnce(undefined);
    function Rename() {
      const rename = useMutation({ mutationFn: (name: string) => run(name), meta: { errorTitle: "Could not rename" } });
      return ["A", "B"].map((name) => <button key={name} onClick={() => rename.mutate(name)}>{name}</button>);
    }
    mount(<Rename />);
    press("A");
    await screen.findByText("Could not rename");
    press("B");
    await waitFor(() => expect(screen.queryByText("Could not rename")).toBeNull());
  });

  it("a repeat refused for another reason changes the card", async () => {
    const answers = [outage(), outage(), Object.assign(new Error("locked by another"), { status: 409 })];
    mount(<Rows run={() => Promise.reject(answers.shift())} />);
    press("Row 1");
    fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
    await screen.findByText("×2");
    await waitFor(() => expect(screen.getByRole("button", { name: "Retry" })).toBeEnabled());

    press("Retry");
    await screen.findByText("The data has changed. Refresh it and check.");
    await waitFor(() => expect(document.querySelectorAll("[data-sonner-toast]")).toHaveLength(1));
    expect(screen.queryByText("×2")).toBeNull();
  });

  it("the repeat stays on the page the action was done on", async () => {
    const page = window.location.href;
    const router = browserAdapter.useRouter();
    const late = Promise.withResolvers<never>();
    const answers = [Promise.reject(outage()), late.promise];
    mount(<Rows run={() => answers.shift()!} />);
    press("Row 1");
    await screen.findByRole("button", { name: "Retry" });

    act(() => router.push("/elsewhere"));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Retry" })).toBeNull());
    expect(screen.getByText("Could not switch on")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh data" })).toBeInTheDocument();

    // Asked for here, refused after the reader has gone back.
    press("Row 2");
    act(() => router.push("/"));
    await act(async () => late.reject(outage()));
    expect(await screen.findByText("×2")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retry" })).toBeNull();
    act(() => router.replace(page));
  });

  it("a success takes away the toast the mutation's own handler showed under its title", async () => {
    const run = vi.fn().mockRejectedValueOnce(outage()).mockResolvedValueOnce(undefined);
    mount(
      <Save
        run={run}
        meta={{ suppressErrorToast: true, errorTitle: "Could not send" }}
        onError={() => notify.apiError(outage(), { title: "Could not send" })}
      />
    );
    press("Save");
    await screen.findByText("Could not send");
    press("Save");
    await waitFor(() => expect(screen.queryByText("Could not send")).toBeNull());
  });

  it("a request that was called off is not a failure", async () => {
    mount(<Save run={() => Promise.reject(new DOMException("closed", "AbortError"))} meta={{ errorTitle: "Could not save" }} />);
    press("Save");
    await settle(100);
    expect(document.querySelector("[data-sonner-toast]")).toBeNull();
  });

  it("says nothing for a failure the screen shows itself", async () => {
    mount(<Save run={() => Promise.reject(outage())} meta={{ suppressErrorToast: true }} />);
    press("Save");
    await settle(100);
    expect(document.querySelector("[data-sonner-toast]")).toBeNull();
  });
});

describe("queryFailures", () => {
  const reads: Record<string, () => Promise<string>> = {};
  function Read({ name, inline = false }: { name: string; inline?: boolean }) {
    const query = useQuery({ queryKey: [name], queryFn: () => reads[name]() });
    if (query.data) return <p>{query.data}</p>;
    return inline && query.isError ? (
      <LoadErrorNote error={query.error} onRetry={() => void query.refetch()} />
    ) : null;
  }

  it("leaves the failure to the screen that shows it", async () => {
    reads.table = () => Promise.reject(outage());
    mount(<Read name="table" inline />);
    expect(await screen.findByRole("alert")).toHaveTextContent("The service is unavailable right now.");
    await settle(400);
    expect(document.querySelector("[data-sonner-toast]")).toBeNull();
  });

  it("a note over several reads keeps every one of them out of the toasts", async () => {
    reads.teams = () => Promise.reject(outage());
    reads.stages = () => Promise.reject(outage());
    function Both() {
      const teams = useQuery({ queryKey: ["teams"], queryFn: () => reads.teams() });
      const stages = useQuery({ queryKey: ["stages"], queryFn: () => reads.stages() });
      return teams.isError || stages.isError ? <LoadErrorNote error={[teams.error, stages.error]} /> : null;
    }
    mount(<Both />);
    expect(await screen.findByRole("alert")).toHaveTextContent("The service is unavailable right now.");
    await settle(400);
    expect(document.querySelector("[data-sonner-toast]")).toBeNull();
  });

  it("a read that failed the way the page already says gets no toast, and comes back with the page's retry", async () => {
    let down = true;
    reads.table = async () => (down ? Promise.reject(outage()) : "table");
    reads.counts = async () => (down ? Promise.reject(outage()) : "counts");
    mount(
      <>
        <Read name="table" inline />
        <Read name="counts" />
      </>
    );
    await screen.findByRole("alert");
    await settle(400);
    expect(document.querySelector("[data-sonner-toast]")).toBeNull();

    down = false;
    press("Retry");
    await screen.findByText("table");
    await screen.findByText("counts");
  });

  it("the toast leaves when the page starts to say the same, and another failure keeps its own", async () => {
    reads.table = () => {
      const { promise, reject } = Promise.withResolvers<string>();
      setTimeout(() => reject(outage()), 500);
      return promise;
    };
    reads.counts = () => Promise.reject(outage());
    reads.owner = () => Promise.reject(Object.assign(new Error("no permission"), { status: 403 }));
    const { unmount } = mount(
      <>
        <Read name="table" inline />
        <Read name="counts" />
      </>
    );
    await screen.findByText("Part of this page did not load");
    await screen.findByRole("alert");
    await waitFor(() => expect(document.querySelector("[data-sonner-toast]")).toBeNull());
    unmount();

    mount(
      <>
        <Read name="table" inline />
        <Read name="owner" />
      </>
    );
    await screen.findByRole("alert");
    expect(await screen.findByText("You do not have permission for this.")).toBeInTheDocument();
  });

  it("a read that works again before the toast is due says nothing", async () => {
    const answers = [Promise.reject(outage()), Promise.resolve("teams")];
    reads.teams = () => answers.shift()!;
    function Again() {
      const query = useQuery({ queryKey: ["teams"], queryFn: () => reads.teams() });
      return query.data ? <p>{query.data}</p> : <button onClick={() => void query.refetch()}>Again {String(query.isError)}</button>;
    }
    mount(<Again />);
    fireEvent.click(await screen.findByRole("button", { name: "Again true" }));
    await screen.findByText("teams");
    await settle(400);
    expect(document.querySelector("[data-sonner-toast]")).toBeNull();
  });

  it("reads that failed for different reasons keep a card each, until each of them works", async () => {
    let down = true;
    reads.teams = async () => (down ? Promise.reject(outage()) : "teams");
    reads.owner = () => Promise.reject(Object.assign(new Error("no permission"), { status: 403 }));
    mount(
      <>
        <Read name="teams" />
        <Read name="owner" />
      </>
    );
    await screen.findByText("The service is unavailable right now.");
    await screen.findByText("You do not have permission for this.");

    down = false;
    press("Retry");
    await screen.findByText("teams");
    await waitFor(() => expect(document.querySelectorAll("[data-sonner-toast]")).toHaveLength(1));
    expect(screen.getByText("You do not have permission for this.")).toBeInTheDocument();
  });

  it("one text under two statuses is two reasons", async () => {
    reads.teams = () => Promise.reject(Object.assign(new Error("An error occurred"), { status: 503 }));
    reads.owner = () => Promise.reject(Object.assign(new Error("An error occurred"), { status: 403 }));
    mount(
      <>
        <Read name="teams" />
        <Read name="owner" inline />
      </>
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("You do not have permission for this.");
    expect(await screen.findByText("The service is unavailable right now.")).toBeInTheDocument();
  });

  it("a read that ends in a failure nobody toasts takes its older toast away", async () => {
    const answers = [outage(), Object.assign(new Error("signed out"), { status: 401 })];
    reads.teams = () => Promise.reject(answers.shift());
    mount(<Read name="teams" />);
    fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
    await waitFor(() => expect(document.querySelector("[data-sonner-toast]")).toBeNull());
    await settle(400);
    expect(document.querySelector("[data-sonner-toast]")).toBeNull();
  });

  it("a closed card forgets its reads: the next one's retry asks only its own", async () => {
    const asked: string[] = [];
    for (const name of ["teams", "stages"]) {
      reads[name] = async () => {
        asked.push(name);
        throw outage();
      };
    }
    function Later() {
      const [more, setMore] = useState(false);
      return (
        <>
          <Read name="teams" />
          {more ? <Read name="stages" /> : <button onClick={() => setMore(true)}>More</button>}
        </>
      );
    }
    mount(<Later />);
    fireEvent.click(await screen.findByRole("button", { name: "Close" }));
    await waitFor(() => expect(document.querySelector("[data-sonner-toast]")).toBeNull());

    press("More");
    const retry = await screen.findByRole("button", { name: "Retry" });
    asked.length = 0;
    fireEvent.click(retry);
    // Long enough for this attempt's own report, which would otherwise land in the next test.
    await settle(400);
    expect(asked).toEqual(["stages"]);
  });

  it("shares one card between the reads nobody shows, and one retry brings them all back", async () => {
    let down = true;
    reads.teams = async () => (down ? Promise.reject(outage()) : "teams");
    reads.stages = async () => (down ? Promise.reject(outage()) : "stages");
    mount(
      <>
        <Read name="teams" />
        <Read name="stages" />
      </>
    );
    await screen.findByText("Part of this page did not load");
    expect(document.querySelectorAll("[data-sonner-toast]")).toHaveLength(1);

    down = false;
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await screen.findByText("teams");
    await screen.findByText("stages");
    await waitFor(() => expect(document.querySelector("[data-sonner-toast]")).toBeNull());
  });
});
