// The station of one's own as a real place: no weight in space, and its pictures of goods.
import test from 'node:test'; import assert from 'node:assert/strict';
import { change, clean, fresh } from '../src/home/site.js';
import { ORDER, picture } from '../src/game/pictures.js';
import { GOODS, GEAR, SYSTEMS } from '../src/game/goods.js';
test('a station in space is weightless: a switch of an older save does nothing', () => { const s = fresh('space'); assert.equal(change(s, { k: 'grav', on: true }, null), 'Not here'); assert.ok(!clean({ ...s, grav: true }).grav); });
test('every material, tool and part of the ship has its picture', () => { for (const k of [...Object.keys(GOODS), ...Object.keys(GEAR), ...Object.keys(SYSTEMS)]) assert.ok(ORDER.includes(k) && picture(k), k); assert.equal(picture('nothing'), ''); });
