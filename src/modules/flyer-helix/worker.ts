import { build, buildArea, type Area, type AreaShapes, type Name, type Shapes } from './pieces.ts';

/** Builds models beside the app, so that riding up to them never drops a frame. */
export type Order = { name: Name; close: boolean } | { area: Area };
export type Delivery = { name: Name; close: boolean; shapes: Shapes } | { area: Area; shapes: AreaShapes };

addEventListener('message', ({ data }: MessageEvent<Order>) => {
  const delivery: Delivery = 'area' in data ? { ...data, shapes: buildArea(data.area) } : { ...data, shapes: build(data.name, data.close) };
  const buffers = Object.values(delivery.shapes).flatMap((s) => [s.position, s.normal, s.colour, s.thin, s.index].map((a) => a.buffer as ArrayBuffer));
  postMessage(delivery, { transfer: buffers });
});
