import { element } from './element.ts';
import { placeNear } from './places.ts';
import type { StreetLine, Streets } from './streets.ts';
import type { AppContext } from '../../core/module.ts';

const LOOK_EVERY = 0.25;
/** Metres. A place's own name says more than the name of the path beside it, but not than a road's. */
const PLACE_REACH = { onPath: 40, elsewhere: 90 };

/**
 * The name of the street, on a plate in the colours of Singapore's road signs:
 * green for a street, brown for a place of interest.
 */
export class StreetSign {
  readonly plate = element('div', 'screens-sign screens-street', { hidden: true });
  private readonly app: AppContext;
  private readonly streets: Streets;
  private wait = 0;

  constructor(app: AppContext, streets: Streets) {
    this.app = app;
    this.streets = streets;
    app.events.on('tile-loaded', (tile) => {
      if (tile.layer === 'ground') streets.add(tile.tx, tile.ty, (tile.data?.lines ?? []) as StreetLine[]);
    });
    app.events.on('tile-unloaded', ({ layer, tx, ty }) => {
      if (layer === 'ground') streets.remove(tx, ty);
    });
  }

  update(dt: number): void {
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = LOOK_EVERY;
    const { position: { x, y, z }, heading } = this.app.rider;
    const street = this.streets.at(x, y, z, heading);
    const place = street?.road ? null : placeNear(x, z, street ? PLACE_REACH.onPath : PLACE_REACH.elsewhere);
    const name = place?.name ?? street?.name ?? null;
    this.plate.hidden = name === null;
    if (name === null || name === this.plate.textContent) return;
    this.plate.textContent = name;
    this.plate.classList.toggle('screens-brown', place !== null);
    // Starts the turn-over animation again.
    for (const animation of this.plate.getAnimations()) {
      animation.cancel();
      animation.play();
    }
  }
}
