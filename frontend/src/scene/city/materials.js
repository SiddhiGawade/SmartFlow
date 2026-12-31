// Materials shared by the whole city. `setGlow` turns the lights on and off.

import {
  AdditiveBlending, CanvasTexture, Color, MeshBasicMaterial, MeshLambertMaterial, RepeatWrapping,
  SRGBColorSpace,
} from 'three';

import { randomFrom } from './plan.js';

const PICTURE = 512; // pixels, for 4 by 4 windows
const CELL = PICTURE / 4;

// Where the glass is in each window, in 128ths: [left, top, width, height]
const FACADES = {
  home: { glass: [[34, 34, 60, 54]], frame: '#ffffff', pane: '#4f6f86', lit: 0.5 },
  flats: { glass: [[14, 30, 46, 62], [68, 30, 46, 62]], frame: '#f5f1ea', pane: '#3f5a70', lit: 0.42, ledge: true },
  glass: { glass: [[4, 6, 58, 104], [66, 6, 58, 104]], frame: '#aebfcb', pane: '#5f8fae', lit: 0.36, wall: '#9fb3c1' },
};

function picture(draw, colour = true) {
  const canvas = document.createElement('canvas');
  canvas.width = PICTURE;
  canvas.height = PICTURE;
  draw(canvas.getContext('2d'));
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  if (colour) texture.colorSpace = SRGBColorSpace;
  return texture;
}

function facade({ glass, frame, pane, lit, ledge, wall = '#ffffff' }, seed) {
  const eachPane = (draw) => {
    const random = randomFrom(seed);
    for (let row = 0; row < 4; row += 1) {
      for (let column = 0; column < 4; column += 1) {
        const isLit = random() < lit;
        const warmth = random();
        for (const [x, y, w, h] of glass) {
          draw(column * CELL + x, row * CELL + y, w, h, isLit, warmth);
        }
      }
    }
  };
  const map = picture((pen) => {
    pen.fillStyle = wall;
    pen.fillRect(0, 0, PICTURE, PICTURE);
    if (ledge) {
      pen.fillStyle = 'rgba(70, 60, 50, 0.22)';
      for (let row = 0; row < 4; row += 1) pen.fillRect(0, row * CELL + 116, PICTURE, 8);
    }
    eachPane((x, y, w, h, _, tone) => {
      pen.fillStyle = frame;
      pen.fillRect(x - 5, y - 5, w + 10, h + 10);
      const shine = pen.createLinearGradient(x, y, x + w * 0.4, y + h);
      shine.addColorStop(0, tone < 0.5 ? '#a9cbe0' : '#8fb4cc');
      shine.addColorStop(1, pane);
      pen.fillStyle = shine;
      pen.fillRect(x, y, w, h);
    });
  });
  const emissiveMap = picture((pen) => {
    pen.fillStyle = '#000000';
    pen.fillRect(0, 0, PICTURE, PICTURE);
    eachPane((x, y, w, h, isLit, warmth) => {
      if (!isLit) return;
      pen.fillStyle = warmth < 0.75 ? '#ffcb7d' : '#dcecff';
      pen.fillRect(x, y, w, h);
    });
  });
  return new MeshLambertMaterial({
    map, emissiveMap, vertexColors: true, emissive: '#ffffff', emissiveIntensity: 0,
  });
}

function softSpot() {
  return picture((pen) => {
    const spot = pen.createRadialGradient(256, 256, 0, 256, 256, 256);
    spot.addColorStop(0, 'rgba(255,255,255,1)');
    spot.addColorStop(0.45, 'rgba(255,255,255,0.42)');
    spot.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = spot;
    pen.fillRect(0, 0, PICTURE, PICTURE);
  });
}

const lightOnRoad = (color, map) =>
  new MeshBasicMaterial({
    color, map, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending, fog: false,
  });

const spot = softSpot();

export const materials = {
  ground: new MeshLambertMaterial({ vertexColors: true }),
  plain: new MeshLambertMaterial({ vertexColors: true }),
  glow: new MeshBasicMaterial({ vertexColors: true }),
  home: facade(FACADES.home, 3),
  flats: facade(FACADES.flats, 5),
  glass: facade(FACADES.glass, 9),
  lampPool: lightOnRoad('#ffc47a', spot),
  headlightPool: lightOnRoad('#fff1cf', spot),
};

const off = new Color(0.42, 0.46, 0.52);
const on = new Color(1.7, 1.6, 1.45);

/** `amount` is 0 in daylight and 1 at night. */
export function setGlow(amount) {
  materials.glow.color.lerpColors(off, on, amount);
  for (const name of ['home', 'flats', 'glass']) materials[name].emissiveIntensity = amount * 1.1;
  materials.lampPool.opacity = amount ** 2 * 0.75;
  materials.headlightPool.opacity = amount ** 2 * 0.8;
  materials.lampPool.visible = amount > 0.02;
  materials.headlightPool.visible = amount > 0.02;
}
