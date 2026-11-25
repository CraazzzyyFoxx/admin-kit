// Two writes before the first navigation renders (Next: the second drops the first) must both land.
import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminKitProvider, browserAdapter, type AdminKitAdapter } from "../provider.js";
import { useQueryParams } from "./useQueryParams.js";

let rendered = "";
const replace = vi.fn();
// A router that never commits, as Next's is until the RSC response lands.
const adapter: AdminKitAdapter = {
  ...browserAdapter,
  usePathname: () => "/q",
  useSearchParams: () => new URLSearchParams(rendered),
  useRouter: () => ({ push: vi.fn(), replace })
};

let api!: ReturnType<typeof useQueryParams>;
const Probe = () => {
  api = useQueryParams();
  return null;
};
const mount = () =>
  render(
    <AdminKitProvider adapter={adapter}>
      <Probe />
    </AdminKitProvider>
  );
const lastUrl = () => new URL(replace.mock.lastCall![0], "http://x").searchParams;

afterEach(() => replace.mockClear());

describe("useQueryParams pending writes", () => {
  it("merges a second write made before the first renders", () => {
    rendered = "a=1&b=2&page=3";
    mount();

    act(() => {
      api.setParams({ a: null });
      api.setParams({ b: null });
    });

    expect(replace).toHaveBeenLastCalledWith("/q", { scroll: false });
    expect(lastUrl().has("a")).toBe(false);
  });

  it("does not reuse a pending query once the rendered one changed", () => {
    rendered = "c=1&d=2";
    const view = mount();
    act(() => api.setParams({ c: null }));
    expect(lastUrl().get("d")).toBe("2");

    rendered = "d=2&e=5"; // Back to an unrelated query
    view.rerender(
      <AdminKitProvider adapter={adapter}>
        <Probe />
      </AdminKitProvider>
    );
    act(() => api.setParams({ d: null }));

    expect(lastUrl().toString()).toBe("e=5");
  });

  it("keeps the pending chain when an intermediate navigation commits", () => {
    rendered = "x=1&y=2&z=3";
    const view = mount();
    act(() => {
      api.setParams({ x: null });
      api.setParams({ y: null });
    });

    rendered = "y=2&z=3"; // the first navigation rendered; the second is still pending
    view.rerender(
      <AdminKitProvider adapter={adapter}>
        <Probe />
      </AdminKitProvider>
    );
    act(() => api.setParams({ z: null }));

    expect(replace).toHaveBeenLastCalledWith("/q", { scroll: false });
  });
});
