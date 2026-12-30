import { downloads } from '../../core/download.ts';
import type { AppContext, AppModule } from '../../core/module.ts';
import { steadyView } from '../../core/steady.ts';
import { boost } from '../boost/boost.ts';
import { gapTo, NearMiss } from '../boost/close.ts';
import { BikeAudio } from './audio.ts';
import { BikeCamera } from './camera.ts';
import { Controls } from './controls.ts';
import modelUrl from './bike.model?url';
import { littleMemory } from '../../core/device.ts';
import photoUrl from './photo.model?url';
import { BikeModel } from './model.ts';
import { BikePhysics, NO_INPUT } from './physics.ts';
import { TUNING } from './tuning.ts';
import { RiderNote, SteeringHint, WalkingNote } from './notes.ts';
import { WalkingPlaces } from './walking.ts';
import walking from './walking.json' with { type: 'json' };

/** Asked for before anything else, because the ride can't start without it and it is the largest file. */
const modelFile = downloads.file(modelUrl);
// `BikeModel.load` reports it. Without this the browser would too.
modelFile.catch(() => {});

/** Metres from the rider's eyes at which a photo camera is outside their head and shoulders. */
const OUTSIDE = 0.6;

/** Metres a second. Slower than this, a thumb that moves sideways looks around instead of steering. */
const STANDING = 0.35;
const AHEAD = { yaw: 0, round: 0 };
/** Past a bus or along a wall, from the ends of the handlebar. Faster than cruising along a footpath. */
const CLOSE = { near: 0.7, clear: 1.6, fast: 7 };
const CLOSE_REACH = 3;

async function createBike(app: AppContext) {
  const physics = new BikePhysics(app.world);
  const model = await BikeModel.load(modelFile, app.renderer);
  const view = new BikeCamera(app.camera, app.world);
  const audio = new BikeAudio(app.sound);
  const controls = new Controls(app.renderer.domElement, {
    toggleView: () => {
      view.view = view.view === 'chase' ? 'rider' : 'chase';
      model.riderView = view.view === 'rider';
    },
    reset: () => {
      physics.reset();
      settle();
    },
    bell: () => {
      audio.bell();
      app.rider.bell += 1;
    },
    look: (dx, dy) => view.look(dx, dy),
    lookAhead: () => view.lookAhead(),
    standing: () => Math.abs(physics.pose.speed) < STANDING,
  });

  const walkingPlaces = new WalkingPlaces(walking);
  const note = new RiderNote();
  const walkingNote = new WalkingNote(note);
  const steeringHint = new SteeringHint(note);
  app.slot('top').append(note.element);

  const settle = (): void => {
    view.snap(physics.pose);
    model.motion.settle();
  };
  model.riderView = view.view === 'rider';

  const nearMiss = new NearMiss(CLOSE);
  let placed = false;
  let posing = false;
  /** A camera that has left the rider sees all of them. */
  const showPhoto = (): void => {
    const now = app.still && app.camera.position.distanceTo(model.eyes) > OUTSIDE;
    if (now === posing) return;
    posing = now;
    if (posing) model.showAll(littleMemory() ? null : () => downloads.file(photoUrl));
    else model.riderView = view.view === 'rider';
  };
  model.group.visible = false;
  app.scene.add(model.group);
  app.events.on('spawn', ({ x, y, z, heading }) => {
    if (!physics.spawn(x, y, z, heading)) {
      console.warn(`Nowhere to put the bike near ${x.toFixed(0)}, ${z.toFixed(0)}`);
      return;
    }
    placed = true;
    nearMiss.forget();
    model.group.visible = true;
    settle();
  });

  return (dt: number) => {
    if (!placed) return;
    // Before the camera goes back to the rider below.
    showPhoto();
    const input = app.controlsHeld ? NO_INPUT : controls.read();
    const noCycling = walkingPlaces.at(physics.pose.x, physics.pose.z);
    note.update(dt);
    walkingNote.update(noCycling, dt);
    physics.pace = noCycling ? TUNING.walkingPace : Infinity;
    physics.boost = boost.level;
    physics.update(dt, input);

    const pose = physics.renderPose();
    app.rider.position.set(pose.x, pose.y, pose.z);
    app.rider.heading = pose.heading;
    app.rider.speed = pose.speed;

    const braking = input.brake > 0 || input.back;
    const effort = braking ? 0 : input.pedal * (input.sprint && !noCycling ? 2 : 1);
    steeringHint.update(input.steer !== 0 && effort === 0 && !braking, Math.abs(pose.speed) < STANDING, dt);
    model.reflect(app.scene);
    model.steady = steadyView.on;
    view.turnHead(dt, pose, effort > 0);
    model.looking = view.view === 'rider' ? view.looking : AHEAD;
    model.update(dt, pose, effort, braking, physics.surface.name);
    audio.update(dt, pose, effort === 0, physics.surface.drag > 2);

    if (app.controlsHeld || boost.rests) nearMiss.forget();
    else {
      const quick = pose.speed >= CLOSE.fast;
      const mid = TUNING.wheelbase / 2;
      const [x, z] = [pose.x + Math.sin(pose.heading) * mid, pose.z - Math.cos(pose.heading) * mid];
      const gap = quick ? gapTo(app.world.blockersNear(x, z, CLOSE_REACH), x, pose.y, z) - TUNING.armRadius : Infinity;
      if (nearMiss.update(dt, gap, pose.speed, physics.touches)) boost.start('near miss');
    }

    const impact = physics.takeImpact();
    if (impact > 0.5) {
      view.bump(impact);
      audio.knock(impact);
    }
    view.update(dt, pose, model.eyes, model.steady ? null : model.motion.view, boost.level);
  };
}

let update: ((dt: number) => void) | null = null;

export default {
  id: 'bike',
  order: 100,
  async init(app) {
    update = await createBike(app);
  },
  update(dt) {
    update?.(dt);
  },
} satisfies AppModule;
