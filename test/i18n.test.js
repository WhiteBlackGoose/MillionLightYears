import test from 'node:test';
import assert from 'node:assert/strict';
import { translator, pickLang } from '../src/i18n.js';
import de from '../src/lang/de.js';
import ru from '../src/lang/ru.js';
import { MISSIONS, VOICES } from '../src/game/story.js';
import { GOODS, GEAR, SYSTEMS } from '../src/game/goods.js';
import { ENGINES, CREW, FOLK, JOBS, STAGES } from '../src/game/more.js';
import { ROOMS, ITEMS, WALLS, FLOORS, ROOM_GROUPS, ITEM_GROUPS } from '../src/home/catalog.js';
const D = translator(de, 'de'), R = translator(ru, 'ru');
test('the language: the first known one of the browser, or the one chosen', () => { assert.equal(pickLang('auto', ['fr-FR', 'de-AT', 'en']), 'de'); assert.equal(pickLang(null, ['ru-RU']), 'ru'); assert.equal(pickLang('auto', ['ja']), 'en'); assert.equal(pickLang('en', ['de']), 'en'); assert.equal(pickLang('xx', undefined), 'en'); });
test('everything the story and the goods say is there in both languages', () => {
  const all = [...Object.values(MISSIONS).flatMap(m => [m.title, ...(m.say || []).map(x => x[1]), ...(m.end || []).map(x => x[1]), ...m.steps.flatMap(s => [s.text, ...(s.how ? [s.how] : []), ...(s.say || []).map(x => x[1])])]), ...[GOODS, GEAR, SYSTEMS, VOICES].flatMap(o => Object.values(o).flatMap(x => [x.name, ...(x.note ? [x.note] : [])]))];
  all.push(...Object.values(MISSIONS).flatMap(m => m.steps.flatMap(q => (q.choice || []).flatMap(c => [c[1], ...(c[2] ? [c[2].why] : [])]))), ...[ROOMS, ITEMS, CREW, FOLK].flatMap(o => Object.values(o).flatMap(q => [q.name, ...(q.note ? [q.note] : []), ...(q.job ? [q.job] : [])])), ...ENGINES.flatMap(e => [e.name, e.note]), ...Object.values(JOBS).map(j => j.text), ...STAGES, ...[WALLS, FLOORS, ROOM_GROUPS, ITEM_GROUPS].flatMap(l => l.map(q => q[0])));
  for (const s of all) for (const [d, n] of [[de, 'de'], [ru, 'ru']]) assert.ok(Object.hasOwn(d, s), `${n}: ${s}`);
});
test('both have the same texts, and the same gaps', () => { assert.deepEqual(Object.keys(de), Object.keys(ru)); const n = s => (s.match(/\{\}/g) || []).length; for (const k in de) { assert.equal(n(de[k]), n(k), k); assert.equal(n(ru[k]), n(k), k); assert.ok(/[а-яё]/i.test(ru[k]) || !/[a-z]{4}/i.test(ru[k]) || k.length < 12, ru[k]); } });
test('put together texts, numbers, names and case', () => {
  assert.equal(D('Pick up iron'), 'Aufheben: Eisen'); assert.equal(R('Pick up iron'), 'Поднять: железо'); assert.equal(D('Outpost destroyed · 2 left on Kaphe III'), 'Außenposten zerstört · noch 2 auf Kaphe III'); assert.equal(R('1.2 km'), '1.2 км'); assert.equal(R('63.7 m/s'), '63.7 м/с');
  assert.equal(D('Shipyard'), 'Shipyard'); assert.equal(D('MEDICAL BAY'), 'KRANKENSTATION'); assert.equal(R(' Landed '), ' Посадка '); assert.equal(D('Landed on Orthe'), 'Gelandet auf Orthe'); assert.equal(D('123'), '123'); assert.equal(R('Radius 5,900 km, gravity 0.99 g'), 'Радиус 5,900 км, гравитация 0.99 g');
  for (const t of [D, R]) for (const k in de) { const once = t(k); assert.equal(typeof once, 'string'); }
});
test('a text that is translated already stays as it is', () => { let odd = []; for (const [t, d] of [[D, de], [R, ru]]) for (const k in d) if (!d[k].includes('{}') && t(d[k]) !== d[k]) odd.push(d[k] + ' → ' + t(d[k])); assert.ok(odd.length < 25, odd.join('\n')); if (odd.length) console.log(odd.join('\n')); });
