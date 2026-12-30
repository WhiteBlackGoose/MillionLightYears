// The station of one's own as a real place: its gravity switch, and its pictures of goods.
import test from 'node:test'; import assert from 'node:assert/strict';
import { change, fresh } from '../src/home/site.js';
import { ORDER, picture } from '../src/game/pictures.js';
import { GOODS, GEAR, SYSTEMS } from '../src/game/goods.js';
test('the switch turns the plates in the floors on and off', () => { const s = fresh('space'); assert.ok(!s.grav); assert.equal(change(s, { k: 'grav', on: true }, null), null); assert.equal(s.grav, true); change(s, { k: 'grav', on: false }, null); assert.equal(s.grav, false); });
test('every material, tool and part of the ship has its picture', () => { for (const k of [...Object.keys(GOODS), ...Object.keys(GEAR), ...Object.keys(SYSTEMS)]) assert.ok(ORDER.includes(k) && picture(k), k); assert.equal(picture('nothing'), ''); });
