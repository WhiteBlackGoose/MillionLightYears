// The drones the hover rover carries: the large one over the tail, small ones on the sides and the nose.
import * as T from 'three';
import { buildDrone } from './drone-models.js';
export const SEATS = { small: [[-1.32, .34, .55], [1.32, .34, .55], [0, .62, 1.05]], large: [[0, .98, 2.05]] };
export class RoverRack {
  constructor(rover) {
    this.root = new T.Group(); this.root.name = 'Drone rack'; rover.add(this.root); this.sets = {};
    for (const kind of ['small', 'large']) this.sets[kind] = SEATS[kind].map(([x, y, z]) => { const d = buildDrone(kind).root; d.position.set(x, y, z); if (kind === 'large') d.scale.setScalar(.8); this.root.add(d); return d; });
    const steel = new T.MeshStandardMaterial({ color: 0x33404f, metalness: .6, roughness: .4 }), bar = (w, h, d, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), steel); m.position.set(x, y, z); this.root.add(m); };
    bar(1.1, .06, .1, 0, .54, 1.75); bar(1.1, .06, .1, 0, .54, 2.35); bar(.08, .06, .9, -.5, .5, 2.05); bar(.08, .06, .9, .5, .5, 2.05); bar(2.5, .05, .1, 0, .22, .55);
  }
  show(n) { for (const k in this.sets) this.sets[k].forEach((d, i) => { d.visible = i < n[k]; }); }
}
