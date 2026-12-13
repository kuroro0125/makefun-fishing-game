// The six fishing spots of Tidebell Harbor, from the home pier to the deep bell.
export const SPOTS = [
  { id:'bell-pier', name:'Bell Pier', habitat:'pier', unlockCost:0, desc:'Home water. The great bell buoy tolls over sardines and patient rays.', depth:[2, 6], palette:{ skyTop:'#7fc4c9', skyMid:'#f6d9a8', waterTop:'#2e7f8c', waterDeep:'#14424f', hill:'#3c6b5e', accent:'#c9973f' } },
  { id:'lantern-wharf', name:'Lantern Wharf', habitat:'pier', unlockCost:250, desc:'A lamp-lit wharf where mackerel gather at dusk under the moored boats.', depth:[3, 8], palette:{ skyTop:'#5d7fa8', skyMid:'#f2b880', waterTop:'#2a6a7e', waterDeep:'#102f42', hill:'#33504f', accent:'#e8a33d' } },
  { id:'millrace-bend', name:'Millrace Bend', habitat:'river', unlockCost:400, desc:'Fast green water below the old mill, willow roots and copper trout.', depth:[1, 4], palette:{ skyTop:'#8fd0b2', skyMid:'#f7e3ae', waterTop:'#3f9a7a', waterDeep:'#17473a', hill:'#2f6b45', accent:'#d9a441' } },
  { id:'coral-bell-reef', name:'Coral Bell Reef', habitat:'reef', unlockCost:900, desc:'Coral heads shaped like sunken bells, bright with chromis and wrasse.', depth:[6, 16], palette:{ skyTop:'#6fc7e8', skyMid:'#ffe3b3', waterTop:'#1f9db4', waterDeep:'#0d4a66', hill:'#2a7a72', accent:'#ff8a66' } },
  { id:'widows-arch', name:"Widow's Arch", habitat:'reef', unlockCost:1600, desc:'A stone arch over deep reef water; something large keeps house beneath it.', depth:[10, 24], palette:{ skyTop:'#7a86c4', skyMid:'#f6c39a', waterTop:'#2a7d9c', waterDeep:'#123a5c', hill:'#3a4a6b', accent:'#c9973f' } },
  { id:'blackwater-bell', name:'Blackwater Bell', habitat:'deep', unlockCost:3000, desc:'Beyond the last buoy, where the water turns black and the lights below answer.', depth:[30, 80], palette:{ skyTop:'#2c3a63', skyMid:'#8a7aa8', waterTop:'#1c4a63', waterDeep:'#08182b', hill:'#1e2c44', accent:'#e8c766' } },
];

export const SPOT_BY_ID = Object.fromEntries(SPOTS.map((s) => [s.id, s]));
