// Suit and helmet selectors are independent. IDs are part of the save format.
export const suits=[
  {id:'horizon',name:'Horizon',shell:0xe3e6e5,trim:0x83949e,accent:0xf45612,cloth:0x353c42,light:0x35bbff},
  {id:'flare',name:'Flare',shell:0xe4511c,trim:0xffbf55,accent:0xffeee0,cloth:0x462e2b,light:0xffcc56},
  {id:'pelagic',name:'Pelagic',shell:0x165278,trim:0x6abed2,accent:0x36e5df,cloth:0x14283c,light:0x43faff},
  {id:'eclipse',name:'Eclipse',shell:0x262737,trim:0x54576c,accent:0xefad4e,cloth:0x1d1922,light:0xff9439},
  {id:'lichen',name:'Lichen',shell:0x758869,trim:0xb8b999,accent:0xd9f272,cloth:0x363e30,light:0xc2ff73},
  {id:'pulse',name:'Pulse',shell:0xe9ebfc,trim:0xa48cad,accent:0xbf1844,cloth:0x372535,light:0xff68ac}
];
export const helmets=[
  {id:'orbit',name:'Orbit',shell:0xe3e6e5,visor:0x102335,edge:0xb87e3a,light:0x35bbff},
  {id:'beacon',name:'Beacon',shell:0xed5521,visor:0x2f1e18,edge:0xffd69a,light:0xffdb94},
  {id:'nautilus',name:'Nautilus',shell:0x236483,visor:0x0e5573,edge:0x74cacf,light:0x60ffff},
  {id:'umbra',name:'Umbra',shell:0x232333,visor:0xe59032,edge:0xffc15c,light:0xff9144},
  {id:'scout',name:'Scout',shell:0x67745b,visor:0x3e613b,edge:0xcacc8e,light:0xc2ff73},
  {id:'halo',name:'Halo',shell:0xf1edff,visor:0x801436,edge:0xe5698b,light:0xff74ce}
];
export function outfit(data){
  return {
    suit:suits.find(s=>s.id===data?.suit)??suits[0],
    helmet:helmets.find(h=>h.id===data?.helmet)??helmets[0]
  };
}
