export interface PlaceName {
  name: string;
  /** A place of interest, which has a brown sign. Streets have a green one. */
  special: boolean;
}

/** What the street sign on the screen says now. The world stands still, so it stays right. */
export function placeOnSign(): PlaceName | null {
  const plate = document.querySelector<HTMLElement>('.screens-street');
  if (!plate || plate.hidden || !plate.textContent) return null;
  return { name: plate.textContent, special: plate.classList.contains('screens-brown') };
}
