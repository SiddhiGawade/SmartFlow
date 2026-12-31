// Smooth movement between the backend's updates.
//
// The backend sends about ten updates a second. Playback runs slightly behind the newest
// one, so there are always two updates to move between and nothing has to be guessed.

const DELAY = 0.18; // seconds behind the newest update
const MAX_FRAMES = 40;

const mix = (from, to, amount) => from + (to - from) * amount;

export class Playback {
  constructor() {
    this.roads = null;
    this.reset();
  }

  reset() {
    this.frames = [];
    this.current = null; // what to draw now
    this.time = 0;
    this.age = 0; // seconds since the newest update arrived
    this.turns = new Map(); // vehicle id -> the left turn it has made
  }

  /** Add an update from the backend. */
  push(frame) {
    const newest = this.frames.at(-1);
    // Time only goes backwards when a new run begins
    if (newest && (frame.time < newest.time || frame.status === 'stopped')) this.reset();
    if (!this.frames.length) this.time = frame.time;

    for (const [id, vehicle] of Object.entries(frame.vehicles)) {
      if (vehicle.turning_from && !this.turns.has(id)) {
        const turn = this.roads?.turn(vehicle.turning_from, vehicle.lane, vehicle.position);
        if (turn) this.turns.set(id, turn);
      }
    }
    if (this.frames.at(-1)?.time === frame.time) this.frames.pop();
    this.frames.push(frame);
    this.age = 0;
    if (this.frames.length > MAX_FRAMES) this.frames.shift();
  }

  /** Move `seconds` of real time forward. Returns what to draw, or null. */
  advance(seconds) {
    this.current = this._next(seconds);
    return this.current;
  }

  _next(seconds) {
    const newest = this.frames.at(-1);
    if (!newest || !this.roads) return null;

    const speed = newest.speed_multiplier;
    this.age += seconds;
    if (newest.status === 'running') {
      const target = newest.time + (this.age - DELAY) * speed;
      const next = this.time + seconds * speed;
      const behind = target - next;
      // Correct small differences gently, and jump after a long gap such as a hidden tab
      this.time = Math.abs(behind) > speed ? target : next + behind * Math.min(1, seconds * 2);
    } else {
      this.time += seconds * speed; // run up to the exact moment it was paused
    }
    this.time = Math.min(Math.max(this.time, this.frames[0].time), newest.time);

    while (this.frames.length > 2 && this.frames[1].time <= this.time) this.frames.shift();
    const [from, to = from] = this.frames;
    const span = to.time - from.time;
    const amount = span > 0 ? Math.min(1, (this.time - from.time) / span) : 1;
    const current = amount >= 1 ? to : from;

    for (const id of this.turns.keys()) {
      if (!(id in from.vehicles) && !(id in newest.vehicles)) this.turns.delete(id);
    }
    return {
      time: this.time,
      intersections: current.intersections,
      vehicles: this._vehicles(from, to, amount),
    };
  }

  _vehicles(from, to, amount) {
    const drawn = [];
    for (const [id, now] of Object.entries(to.vehicles)) {
      const before = from.vehicles[id];
      if (!before && amount < 1) continue; // not here yet

      const turn = this.turns.get(id);
      const hasTurned = turn && now.lane !== turn.from;
      let start = (before ?? now).position;
      if (before && before.lane !== now.lane) {
        if (!turn) continue;
        start += turn.start - turn.fromStop; // the same place, measured on the new lane
      }
      const position = mix(start, now.position, amount);
      drawn.push({
        id,
        kind: now.kind ?? 'car',
        speed: mix((before ?? now).speed, now.speed, amount),
        size: this.roads.visibility(now.lane, position),
        ...this.roads.vehicle(now.lane, position, hasTurned ? turn : null),
      });
    }
    return drawn;
  }
}
