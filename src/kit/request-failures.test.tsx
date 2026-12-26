import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery
} from "@tanstack/react-query";
import { toast } from "sonner";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminKitProvider } from "../provider.js";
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
    return inline && query.isError ? <LoadErrorNote error={query.error} /> : null;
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
