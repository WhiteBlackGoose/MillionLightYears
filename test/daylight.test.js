import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {forecastEvening} from '../src/daylight.js';

const x=new Vector3(1,0,0),y=new Vector3(0,1,0);
const day=86400,rate=2*Math.PI/day;
function planet(spinW=rate,orbW=0){
  return {parent:{},orbR:x.clone().multiplyScalar(-1000),orbN:y,orbW,spinAx:y,spinW};
}
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<.002,`${actual} vs ${expected}`);

test('wait finds descending sunset and civil dusk, including across midnight',()=>{
  const b=planet();
  const noon=forecastEvening(b,x,0);
  close(noon.degrees,90);
  close(noon.sunset,day/4);
  close(noon.dusk,day*96/360);
  const twilight=forecastEvening(b,x,noon.sunset);
  close(twilight.sunset,day);
  close(twilight.dusk,day/60);
  const midnight=forecastEvening(b,x,day/2);
  close(midnight.sunset,day*.75);
});

test('orbital motion and retrograde spin change the length of the solar day',()=>{
  for(const spin of [1,-1]){
    const b=planet(spin*rate,rate*.1);
    const solar=day/Math.abs(spin-.1);
    close(forecastEvening(b,x,0).sunset,solar/4);
  }
});

test('a moon locked to its moving planet can still see night',()=>{
  const b=planet(rate,rate);
  b.parent=planet(rate,.1*rate);
  b.orbR.set(-1,0,0);
  const {sunset}=forecastEvening(b,x,0);
  close(sunset,Math.acos(-.001)/(.9*rate));
});

test('a site with no horizon crossing disables waiting, including at a pole',()=>{
  for(const [b,site] of [[planet(rate,rate),x],[planet(),y]]){
    const events=forecastEvening(b,site,0);
    assert.equal(events.sunset,null);
    assert.equal(events.dusk,null);
  }
});

test('a shallow evening may have sunset but no civil dusk',()=>{
  const b=planet();
  const site=new Vector3(.05,1,0).normalize();
  const events=forecastEvening(b,site,0);
  close(events.sunset,day/4);
  assert.equal(events.dusk,null);
});

test('wait finds the next sunrise, rising crossings only',()=>{
  const b=planet();
  close(forecastEvening(b,x,0).sunrise,day*.75);
  close(forecastEvening(b,x,day/2).sunrise,day/4);
});
