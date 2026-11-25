// `shallow` moves the filter write from the router to the History API; either way a filter write drops page and id.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminKitProvider, browserAdapter, type AdminKitAdapter } from "../provider.js";
import { useFilters, type FilterDef, type FilterState } from "./useFilters.js";

const replace = vi.fn();
const adapter: AdminKitAdapter = {
  ...browserAdapter,
  usePathname: () => "/filters",
  useSearchParams: () => new URLSearchParams("status=a&page=3&id=9"),
  useRouter: () => ({ push: vi.fn(), replace })
};
const defs: FilterDef[] = [
  { key: "status", label: "Status", kind: "single", options: [{ value: "a", label: "A" }, { value: "b", label: "B" }] }
];

let filters!: FilterState;
const Probe = ({ shallow }: { shallow?: boolean }) => {
  filters = useFilters(defs, { shallow });
  return null;
};
const mount = (shallow?: boolean) =>
  render(
    <AdminKitProvider adapter={adapter}>
      <Probe shallow={shallow} />
    </AdminKitProvider>
  );

afterEach(() => {
  cleanup();
  replace.mockClear();
  vi.restoreAllMocks();
});

describe("useFilters shallow", () => {
  it("writes through the History API, without the router, and still resets page and id", () => {
    window.history.replaceState(null, "", "/filters?status=a&page=3&id=9");
    const history = vi.spyOn(window.history, "replaceState");
    mount(true);

    act(() => filters.set("status", "b"));

    expect(history).toHaveBeenLastCalledWith(null, "", "/filters?status=b");
    expect(replace).not.toHaveBeenCalled();
  });

  it("builds from the address bar, which a native history write has already moved", () => {
    window.history.replaceState(null, "", "/filters?status=a&other=1"); // useSearchParams has not caught up
    const history = vi.spyOn(window.history, "replaceState");
    mount(true);

    act(() => filters.set("status", "b"));

    expect(history).toHaveBeenLastCalledWith(null, "", "/filters?status=b&other=1");
  });

  it("goes through the router by default", () => {
    const history = vi.spyOn(window.history, "replaceState");
    mount();

    act(() => filters.set("status", "b"));

    expect(replace).toHaveBeenLastCalledWith("/filters?status=b", { scroll: false });
    expect(history).not.toHaveBeenCalled();
  });
});
