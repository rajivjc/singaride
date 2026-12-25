/** Milliseconds within which a second tap still belongs to the first one. */
const DOUBLE_TAP = 350;

/**
 * Lets taps and clicks do nothing in here for a moment. Call it when something opens or closes
 * under the finger. Many people tap twice, and the second tap would press what has just appeared.
 */
export function settle(node: HTMLElement): void {
  node.classList.add('settling');
  // Counted from the first picture, because a slow phone may take a while to show one.
  requestAnimationFrame(() => {
    const at = performance.now();
    node.dataset.settling = `${at}`;
    setTimeout(() => {
      // It may have opened and closed again since.
      if (node.dataset.settling === `${at}`) node.classList.remove('settling');
    }, DOUBLE_TAP);
  });
}
