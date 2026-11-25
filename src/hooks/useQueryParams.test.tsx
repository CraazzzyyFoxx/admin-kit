// Two writes before the first navigation renders (Next: the second drops the first) must both land.
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AdminKitProvider, browserAdapter, type AdminKitAdapter } from "../provider.js";
import { pendingCount, useQueryParams } from "./useQueryParams.js";

let rendered = "";
let path = "/q";
const replace = vi.fn();
// A router that never commits, as Next's is until the RSC response lands.
const adapter: AdminKitAdapter = {
  ...browserAdapter,
  usePathname: () => path,
  useSearchParams: () => new URLSearchParams(rendered),
  useRouter: () => ({ push: vi.fn(), replace })
};

let api!: ReturnType<typeof useQueryParams>;
const Probe = () => {
  api = useQueryParams();
  return null;
};
// A fresh element each call: rerender with the same one bails out.
const tree = () => (
  <AdminKitProvider adapter={adapter}>
    <Probe />
  </AdminKitProvider>
);
const lastUrl = () => replace.mock.lastCall![0] as string;

afterEach(() => {
  cleanup();
  replace.mockClear();
  path = "/q";
});

describe("useQueryParams pending writes", () => {
  it("merges a second write made before the first renders", () => {
    rendered = "a=1&b=2&page=3";
    render(tree());

    act(() => {
      api.setParams({ a: null });
      api.setParams({ b: null });
    });

    expect(lastUrl()).toBe("/q"); // both removed, page reset
  });

  it("builds from the rendered query once it changed, even to one equal to an intermediate write", () => {
    rendered = "a=1&b=2&c=3";
    const view = render(tree());
    act(() => {
      api.setParams({ a: null }); // -> b=2&c=3
      api.setParams({ b: null }); // -> c=3
    });

    rendered = "b=2&c=3"; // Back to the first write's query
    view.rerender(tree());
    act(() => api.setParams({ d: 1 }));

    expect(lastUrl()).toBe("/q?b=2&c=3&d=1");
  });

  it("does not revive a pending write after leaving the pathname and returning", () => {
    rendered = "k=1&l=2";
    const view = render(tree());
    act(() => api.setParams({ k: null }));

    path = "/other";
    view.rerender(tree());
    path = "/q"; // the pending navigation was superseded elsewhere; same query is rendered again
    view.rerender(tree());
    act(() => api.setParams({ m: 1 }));

    expect(lastUrl()).toBe("/q?k=1&l=2&m=1");
  });

  it("drops the pending write when the last instance unmounts", () => {
    rendered = "k=1&l=2";
    const first = render(tree());
    const second = render(tree());
    act(() => api.setParams({ k: null }));
    expect(pendingCount()).toBe(1);

    first.unmount();
    expect(pendingCount()).toBe(1); // another instance still shows the page
    second.unmount();
    expect(pendingCount()).toBe(0);
  });

  it("does not record a write that changes nothing", () => {
    rendered = "k=1";
    render(tree());

    act(() => {
      api.setParams({ k: 1 });
      api.setParams({ zzz: null });
    });

    expect(pendingCount()).toBe(0);
  });
});
