import { PerspectiveCamera, Vector3 } from 'three';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { World } from '../src/core/module.ts';
import { BikeCamera, LOOK_SPEED } from '../src/modules/bike/camera.ts';
import { Controls, LOOKS_INSTEAD } from '../src/modules/bike/controls.ts';
import type { BikePose } from '../src/modules/bike/physics.ts';

const WIDTH = 390;

/** Just enough of a page for fingers on a phone. */
function phone() {
  const canvas = Object.assign(new EventTarget(), {
    style: {}, setPointerCapture: () => {}, getBoundingClientRect: () => ({ left: 0, width: WIDTH }),
  });
  const world: Pick<World, 'groundAt' | 'blockersNear'> = { groundAt: () => null, blockersNear: () => [] };
  const camera = new PerspectiveCamera();
  const view = new BikeCamera(camera, world);
  const pose: BikePose = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, lean: 0, steer: 0, speed: 0, yawRate: 0 };
  view.snap(pose);
  const controls = new Controls(canvas as unknown as HTMLElement, {
    toggleView: () => {}, reset: () => {}, bell: () => {},
    look: (dx, dy) => view.look(dx, dy),
    lookAhead: () => view.lookAhead(),
    standing: () => Math.abs(pose.speed) < 0.35,
  });
  let now = 1000;
  const send = (type: string, id: number, x: number, y: number) => {
    const event = Object.assign(new Event(type), { pointerId: id, pointerType: 'touch', clientX: x, clientY: y });
    Object.defineProperty(event, 'timeStamp', { value: now });
    canvas.dispatchEvent(event);
  };
  const wait = (seconds: number) => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      now += 1000 / 60;
      const input = controls.read();
      view.turnHead(1 / 60, pose, input.pedal > 0);
      view.update(1 / 60, pose, new Vector3());
    }
  };
  const drag = (id: number, from: [number, number], to: [number, number], letGo = true) => {
    send('pointerdown', id, ...from);
    for (let i = 1; i <= 10; i++) {
      wait(1 / 60);
      send('pointermove', id, from[0] + ((to[0] - from[0]) * i) / 10, from[1] + ((to[1] - from[1]) * i) / 10);
    }
    wait(1 / 60);
    if (letGo) send('pointerup', id, ...to);
  };
  const tap = (x: number, y: number) => {
    send('pointerdown', 9, x, y);
    wait(0.05);
    send('pointerup', 9, x, y);
  };
  return { canvas, controls, pose, view, drag, tap, send, wait };
}

beforeEach(() => {
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('navigator', { getGamepads: () => [] });
});
afterEach(() => vi.unstubAllGlobals());

it('looks half way round with one sweep on either side of a bike that stands still', () => {
  const { controls, view, drag, canvas } = phone();
  const taken: number[] = [];
  canvas.addEventListener(LOOKS_INSTEAD, (e) => taken.push((e as CustomEvent<number>).detail));
  drag(1, [20, 400], [WIDTH - 20, 410]);
  // The city follows the finger, so a sweep to the right looks left.
  expect(view.looking.yaw).toBeLessThan(-2.4);
  expect(controls.read()).toMatchObject({ steer: 0, pedal: 0, back: false });
  // The drawing of the thumb stick is told to go away.
  expect(taken).toEqual([1]);
  const before = view.looking.yaw;
  drag(2, [380, 400], [200, 400]);
  expect(view.looking.yaw).toBeGreaterThan(before + 1.3);
});

it('keeps the view where it was left, until a tap', () => {
  const { view, drag, tap, wait } = phone();
  drag(1, [100, 400], [300, 400]);
  const { yaw } = view.looking;
  wait(20);
  expect(view.looking.yaw).toBe(yaw);
  tap(100, 300);
  wait(3);
  expect(view.looking.yaw).toBe(0);
});

it('rides off when the thumb pushes up, and looks ahead again', () => {
  const { controls, view, drag, wait } = phone();
  drag(1, [300, 400], [120, 400]);
  expect(view.looking.yaw).toBeGreaterThan(1);
  drag(2, [100, 600], [110, 540], false);
  expect(controls.read().pedal).toBeGreaterThan(0.9);
  wait(2);
  expect(Math.abs(view.looking.yaw)).toBeLessThan(0.01);
});

it('still steers on the left while riding, and rolls back when pulled down', () => {
  const { controls, view, drag, send, pose } = phone();
  drag(1, [100, 600], [100, 650], false);
  expect(controls.read().back).toBe(true);
  send('pointerup', 1, 100, 650);
  pose.speed = 6;
  drag(2, [100, 600], [160, 600], false);
  expect(controls.read().steer).toBe(1);
  expect(view.looking.yaw).toBe(0);
});

it('goes back the short way round, no faster than one can follow', () => {
  const { view, wait } = phone();
  view.look((Math.PI * 1.9) / LOOK_SPEED, 0);
  view.lookAhead();
  let last = -Math.PI * 0.1;
  for (let i = 0; i < 60; i++) {
    wait(1 / 60);
    expect(Math.abs(view.looking.yaw - last)).toBeLessThan(0.13);
    last = view.looking.yaw;
  }
  expect(last).toBeCloseTo(0, 1);
});
