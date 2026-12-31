// A small, local traffic loop for the landing page, so it needs no server. It has the same
// `advance` and `current` as Playback. It is only decoration: no figures come from it.

import { STOP_LINE, VEHICLE_LENGTH } from '../simulation/roads.js';
import { approaches } from './views.js';

const ENTER = -170; // metres from the middle of the junction
const LEAVE = 190;
const STEP = 0.05; // seconds
const YELLOW = 3;
const ALL_RED = 2;
const ACCELERATION = 2.2;
const BRAKING = 4;
const GAP = 2.2;

const ROADS = [['north', 'south'], ['east', 'west']];
const EVERY = [4.6, 24]; // seconds between vehicles on a lane of each road
const TIMER = [13, 15]; // seconds of green on the fixed timer

/** `mode` is 'timer', or 'smart' for a signal that looks at the roads. */
export class DemoTraffic {
  constructor(map) {
    this.at = Object.fromEntries(approaches(map).map(({ lane, at }) => [lane, at]));
    this.lanes = Object.fromEntries(ROADS.flat().map((lane, i) => [lane, { cars: [], next: i }]));
    this.mode = 'timer';
    this.time = 0;
    this.phase = 1;
    this.state = 'green';
    this.since = 0;
    this.count = 0;
    this.seed = 4;
    // Begin just before the busy road turns green, with a queue
    while (this.time < 60 || !(this.phase === 1 && this.state === 'yellow')) this.step();
    this.current = this.picture();
  }

  setMode(mode) {
    this.mode = mode;
  }

  random() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  advance(seconds) {
    this.owed = Math.min((this.owed ?? 0) + seconds, 0.25);
    while (this.owed >= STEP) {
      this.step();
      this.owed -= STEP;
    }
    this.current = this.picture();
    return this.current;
  }

  step() {
    this.time += STEP;
    this.changeSignal();
    ROADS.forEach((lanes, road) => {
      for (const id of lanes) {
        const lane = this.lanes[id];
        const last = lane.cars.at(-1);
        if (this.time >= lane.next && !(last && last.position < ENTER + 14)) {
          this.count += 1;
          // Spread out, because the look of a vehicle comes from its id
          const number = Math.floor(this.random() * 0xffffff);
          lane.cars.push({
            id: number.toString(16), position: ENTER, speed: 11, wish: 9.5 + this.random() * 3,
          });
          lane.next = this.time + EVERY[road] * (0.5 + this.random());
        }
        this.drive(lane, road);
      }
    });
  }

  drive(lane, road) {
    const canGo = this.phase === road && this.state === 'green';
    let ahead = null;
    for (const car of lane.cars) {
      let room = ahead ? ahead.position - VEHICLE_LENGTH - GAP - car.position : Infinity;
      let target = ahead ? ahead.speed : 0;
      const toLine = -STOP_LINE - 0.5 - car.position;
      const mustStop = !canGo && toLine > 0 && toLine > car.speed ** 2 / (2 * BRAKING) - 1;
      if (mustStop && toLine < room) [room, target] = [toLine, 0];
      const safe = Math.sqrt(Math.max(0, target ** 2 + 2 * BRAKING * 0.6 * Math.max(0, room)));
      const wish = Math.min(car.wish, safe);
      const change = Math.max(-BRAKING * 1.6 * STEP, Math.min(ACCELERATION * STEP, wish - car.speed));
      car.speed = room <= 0.05 ? 0 : Math.max(0, car.speed + change);
      car.position += Math.min(car.speed * STEP, Math.max(0, room));
      ahead = car;
    }
    if (lane.cars[0]?.position > LEAVE) lane.cars.shift();
  }

  waiting(road) {
    return ROADS[road].some((id) =>
      this.lanes[id].cars.some((car) => car.speed < 1 && car.position < -STOP_LINE));
  }

  near(road) {
    return ROADS[road].some((id) =>
      this.lanes[id].cars.some((car) => car.position < -STOP_LINE && car.position > -STOP_LINE - 30));
  }

  changeSignal() {
    this.since += STEP;
    const { state, since, phase } = this;
    let next = null;
    if (state === 'green') {
      const isOver =
        this.mode === 'timer'
          ? since >= TIMER[phase]
          : since >= 5 && this.waiting(1 - phase) && (!this.near(phase) || since >= 30);
      if (isOver) next = 'yellow';
    } else if (state === 'yellow') {
      if (since >= YELLOW) next = 'red';
    } else if (since >= ALL_RED) {
      this.phase = 1 - phase;
      next = 'green';
    }
    if (next) {
      this.state = next;
      this.since = 0;
    }
  }

  picture() {
    const signals = {};
    const seen = {};
    const vehicles = [];
    ROADS.forEach((lanes, road) => {
      for (const id of lanes) {
        signals[id] = road === this.phase ? this.state : 'red';
        seen[id] = 0;
        for (const { id: car, position, speed } of this.lanes[id].cars) {
          const place = this.at[id](position - VEHICLE_LENGTH / 2);
          const fromEnd = Math.min(position - ENTER, LEAVE - position) / VEHICLE_LENGTH;
          vehicles.push({
            id: car, kind: 'car', speed, size: Math.min(1, Math.max(0, fromEnd)), ...place,
          });
        }
      }
    });
    return { time: this.time, intersections: { main: { signals, seen } }, vehicles };
  }
}
