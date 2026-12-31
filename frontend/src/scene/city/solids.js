import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three';

export const FACADE_TILE = 12; // metres covered by one copy of a facade picture

/**
 * Collects simple shapes into one geometry, so that a whole city is drawn in a few calls.
 * Shapes are measured in metres from the place last given to `from`. Their front is +z.
 */
export class Solids {
  constructor() {
    this.positions = [];
    this.normals = [];
    this.colours = [];
    this.uvs = [];
    this.from(0, 0);
  }

  from(x, z, angle = 0) {
    this.origin = [x, z];
    this.turn = [Math.cos(angle), Math.sin(angle)];
    return this;
  }

  _add(list, x, y, z, moved) {
    const [cos, sin] = this.turn;
    const [ox, oz] = moved ? this.origin : [0, 0];
    list.push(ox + x * cos + z * sin, y, oz - x * sin + z * cos);
  }

  /** Three or four corners, anticlockwise when seen from the front. */
  face(colour, corners, uvs) {
    const [a, b, c] = corners.map((corner) => new Vector3(...corner));
    const normal = b.sub(a).cross(c.sub(a)).normalize();
    paint.set(colour);
    const order = corners.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2];
    for (const i of order) {
      this._add(this.positions, ...corners[i], true);
      this._add(this.normals, normal.x, normal.y, normal.z, false);
      this.colours.push(paint.r, paint.g, paint.b);
      this.uvs.push(...(uvs?.[i] ?? [0, 0]));
    }
  }

  /**
   * A box standing at `[x, y, z]`, with its size as [width, height, depth].
   * `facade` leaves out the top and lays a facade picture on the walls, beginning at a
   * window chosen by that number.
   */
  box(colour, [x, y, z], [width, height, depth], facade = null) {
    const [l, r] = [x - width / 2, x + width / 2];
    const [back, front] = [z - depth / 2, z + depth / 2];
    const top = y + height;
    const wall = (from, to, length) => {
      const corners = [[...from], [...to], [to[0], top, to[2]], [from[0], top, from[2]]];
      if (facade === null) return this.face(colour, corners);
      const start = facade / 4;
      const end = start + length / FACADE_TILE;
      const up = height / FACADE_TILE;
      return this.face(colour, corners, [[start, 0], [end, 0], [end, up], [start, up]]);
    };
    wall([l, y, front], [r, y, front], width);
    wall([r, y, front], [r, y, back], depth);
    wall([r, y, back], [l, y, back], width);
    wall([l, y, back], [l, y, front], depth);
    if (facade === null) {
      this.face(colour, [[l, top, front], [r, top, front], [r, top, back], [l, top, back]]);
    }
  }

  /** A roof with two slopes. Its ridge runs from left to right. */
  gable(colour, [x, y, z], [width, height, depth], ends = colour) {
    const [l, r] = [x - width / 2, x + width / 2];
    const [back, front] = [z - depth / 2, z + depth / 2];
    const top = y + height;
    this.face(colour, [[l, y, front], [r, y, front], [r, top, z], [l, top, z]]);
    this.face(colour, [[r, y, back], [l, y, back], [l, top, z], [r, top, z]]);
    this.face(ends, [[r, y, front], [r, y, back], [r, top, z]]);
    this.face(ends, [[l, y, back], [l, y, front], [l, top, z]]);
  }

  /** Any shape from three.js, already in place. */
  shape(colour, geometry) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const { position, normal } = flat.attributes;
    paint.set(colour);
    for (let i = 0; i < position.count; i += 1) {
      this._add(this.positions, position.getX(i), position.getY(i), position.getZ(i), true);
      this._add(this.normals, normal.getX(i), normal.getY(i), normal.getZ(i), false);
      this.colours.push(paint.r, paint.g, paint.b);
      this.uvs.push(0, 0);
    }
  }

  geometry() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colours, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
    return geometry;
  }
}

const paint = new Color();
