/**
 * Phones, tablets and computers with little memory. They close pages that use too much of it,
 * so the largest pictures are kept at half their size there. The screens are small enough
 * that it hardly shows.
 */
export function littleMemory(): boolean {
  // Only some browsers say how many gigabytes there are.
  const { deviceMemory = 8 } = navigator as { deviceMemory?: number };
  return deviceMemory <= 4 || matchMedia('(pointer: coarse)').matches;
}
