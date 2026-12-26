import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
import { mutationFailures, queryFailures, type MutationFailureMeta } from "./request-failures.js";

const outage = () => Object.assign(new Error("service unavailable"), { status: 503 });
const describeError = (error: unknown) => ({ status: (error as { status?: number }).status, write: true });

const mount = (ui: React.ReactNode) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          mutationCache: new MutationCache(mutationFailures),
          queryCache: new QueryCache(queryFailures()),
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

  /** One switch per row, all under one title: the server answers each request in turn. */
  function Rows({ run }: { run: (id: number) => Promise<unknown> }) {
    const enable = useMutation({
      mutationFn: ({ id }: { id: number; enabled: boolean }) => run(id),
      meta: { errorTitle: "Could not switch on", retrySafe: true }
    });
    return [1, 2].map((id) => (
      <button key={id} onClick={() => enable.mutate({ id, enabled: true })}>
        Row {id}
      </button>
    ));
  }

  it("rows that failed alike share a card: one retry repeats each, and a row that works leaves the other on it", async () => {
    let down = true;
    const run = vi.fn(async (id: number) => (down ? Promise.reject(outage()) : id));
    mount(<Rows run={run} />);
    press("Row 1");
    press("Row 2");
    expect(await screen.findByText("×2")).toBeInTheDocument();

    down = false;
    press("Row 2");
    await waitFor(() => expect(screen.queryByText("×2")).toBeNull());
    expect(screen.getByText("Could not switch on")).toBeInTheDocument();

    run.mockClear();
    press("Retry");
    await waitFor(() => expect(screen.queryByText("Could not switch on")).toBeNull());
    expect(run.mock.calls).toEqual([[1]]);
  });

  it("a repeat refused for another reason changes the card, and its details are of the last attempt", async () => {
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

  it("the repeat stays on the page it was offered on", async () => {
    mount(<Rows run={() => Promise.reject(outage())} />);
    press("Row 1");
    await screen.findByRole("button", { name: "Retry" });

    const page = window.location.href;
    act(() => browserAdapter.useRouter().push("/elsewhere"));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Retry" })).toBeNull());
    expect(screen.getByText("Could not switch on")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Refresh data" })).toBeInTheDocument();
    act(() => browserAdapter.useRouter().replace(page));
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
