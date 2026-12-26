const bars = new Map<Element, number>();

const publish = () => {
  const height = Math.max(0, ...bars.values());
  if (height > 0) document.documentElement.style.setProperty("--admin-bar-h", `${height}px`);
  else document.documentElement.style.removeProperty("--admin-bar-h");
};

/**
 * The `ref` of a bar at the foot of the screen. While one is mounted, `--admin-bar-h` on `<html>` is
 * the height of the tallest with its 1rem margin: the toaster is never a bar's neighbour in the tree,
 * and stands above it by this.
 */
export function barHeightRef(node: HTMLElement | null) {
  if (!node) return;
  const observer = new ResizeObserver(() => {
    bars.set(node, node.offsetHeight + 16);
    publish();
  });
  observer.observe(node);
  return () => {
    observer.disconnect();
    bars.delete(node);
    publish();
  };
}
