// The script: missions as data. A mission opens when those in `after` are done. Its steps come one after the other;
// each waits for something to happen (on, with the values that must match, n times) or to be so (when).
// say: lines over the radio, [who, what]; at the start of the mission, of a step, or when it is done.
import { list } from './goods.js';
import { ACTS, ACT_VOICES } from './acts.js';
export const VOICES = { wren: { name: 'Wren', c: '#8fd8ff' }, ilen: { name: 'Ilen', c: '#ff9a6a' }, tamsin: { name: 'Tamsin', c: '#ffd27a' }, ...ACT_VOICES };
export const MISSIONS = list({
  wake: { act: 1, title: 'The last one awake', after: [], pay: 40,
    say: [['wren', 'You are up. Good. I am Wren, I keep this ship. I have kept it alone for a while.'], ['wren', 'The others are still frozen, all forty of them, and I cannot thaw anybody while the ship is broken. That leaves you.']],
    steps: [
      { text: 'Reach the command centre', how: 'U gets up · W A S D walk · E at a lift opens the transit', on: 'enter', room: 'command', mark: 'command', say: [['wren', 'We were hit. Something tore the rover bay, the drone bays and the main drive open, and it did not stop to say why.'], ['wren', 'I set us down before the rest failed. There is metal in the ground out there. Take the airlock at the dock.']] },
      { text: 'Go outside', how: 'Transit to the dock, then E at the airlock', on: 'outside', mark: 'dock', say: [['wren', 'Pieces of ore lie about everywhere. The bright ones. Just pick them up.']] },
      { text: 'Pick up ore', how: 'E picks up · Shift runs · Space jumps', on: 'gather', n: 8, say: [['wren', 'Enough for a cutting laser: four iron, two copper, two silicon. Your suit can build it out there.']] },
      { text: 'Build a cutting laser', how: 'Tab opens the pack', when: { gear: 'laser' }, say: [['wren', 'Hold it on a vein and it comes loose in slices. Mind the heat.']] } ],
    end: [['wren', 'That is the first thing anybody has made on this ship in eighty years. I logged it.']] },
  wheels: { act: 1, title: 'Wheels, more or less', after: ['wake'], pay: 80,
    say: [['wren', 'With the laser you can cut veins, and with enough iron and copper you can give me back the rover bay.']],
    steps: [ { text: 'Cut ore out of veins', how: '4 takes the laser · hold it on a vein', on: 'gather', vein: true, n: 12 }, { text: 'Mend the rover bay', how: 'Tab makes plates and wire · E mends, at the dock', when: { fixed: 'rover' }, mark: 'dock', say: [['wren', 'The rover hovers. I never understood why they called it that.']] }, { text: 'Ride the rover', how: 'R near the ship', on: 'ride' } ],
    end: [['wren', 'While you were driving I listened. There is a voice on the old emergency band. It is singing.']] },
  fire: { act: 1, title: 'What burns here', after: ['wheels'], pay: 200,
    say: [['wren', 'The singing comes from a foundry on this world. They call themselves the Cinder Choir. They take a living world apart and burn it.'], ['wren', 'They are the ones who shot us. The hull still has their scrap in it.']],
    steps: [
      { text: 'Mend the drone bays', how: 'E mends, in the defence hub', when: { fixed: 'bays' }, mark: 'defence', say: [['wren', 'Eyes in the sky. They will notice us now, so stay near cover.']] },
      { text: 'Bring down Choir drones', how: '2 pistol · 6 patches you up', on: 'kill', n: 3, say: [['ilen', '...is this band open? Whoever you are: you talk like my grandmother did. Nobody has talked like that in six hundred years.'], ['wren', 'That was a Choir pilot. In our language. I do not like that at all.']] },
      { text: 'Destroy a Choir outpost', how: 'Follow the red mark · the rover carries rockets on 2', on: 'post' } ],
    end: [['ilen', 'You put out a fire that has burned since before I was born. They will send for me to answer it. I do not think I will go.'], ['wren', 'And there was titanium in it, and uranium. I had it brought in. I think I can mend the drive now.']] },
  drive: { act: 1, title: 'Second wind', after: ['fire'], pay: 250,
    say: [['wren', 'The main drive needs titanium alloy, circuits and one power cell. The workshop can make all of it from what we have.']],
    steps: [ { text: 'Mend the main drive', how: 'E mends, at the antimatter core', when: { fixed: 'drive' }, mark: 'core', say: [['wren', 'Do you hear that? No, you would not. It is the first quiet minute I have had since we were hit.']] }, { text: 'Take off', how: 'G from the pilot seat', on: 'launch' } ],
    end: [['ilen', 'I see you rising. If you want to know where my words come from, come and find me. I am in no hurry any more.'], ['wren', 'I have your course, if you want one. Or we go wherever you like. It is a large sky.']] },
  trade: { act: 1, title: 'A friendly voice', after: ['wheels'], pay: 0, side: true,
    say: [['tamsin', 'Hello down there! Tamsin, of the Tetherfolk. We dig rocks and we sell what comes out. You look like someone who digs.'], ['tamsin', 'I can drop goods right into your hold, and I buy what you have too much of. Fair prices. Mostly.']],
    steps: [{ text: 'Trade with Tamsin', how: 'Tab, then 6', on: 'trade' }], end: [['tamsin', 'Pleasure. I am always on this channel. Try not to get burnt.']] },
  ...ACTS,
});
export const firstOf = mode => mode === 'story' ? 'wake' : null;
