// A cue sheet shared by the picture clock and the local effects masters.
// Pairs are [time in the finished show, time on the original animation] in ms.
// They preserve the character poses, hand-offs and contact points. A child can
// wait as long as she wants before flipping the pancake at 2100 ms.
export const stageEdits = {
  jingle: [[0,0],[950,1520],[2320,3260],[2800,4300],[4090,5680],[5320,7090],[6070,8400]],
  coat: [[0,0],[980,1540],[2250,3030],[3320,4720],[4310,5890],[5670,7400],[6260,8500]],
  cone: [[0,0],[1290,1990],[2380,3370],[3290,4780],[4210,5870],[5810,7910],[6380,9400]],
  glove: [[0,0],[1120,1890],[2410,3830],[3660,5300],[4660,6370],[5900,7820],[6230,8600]],
  // A breath before lift-off. Keep the actual landing and his laugh.
  dadap: [[0,0],[530,1490],[1690,3160],[2490,4770],[3210,5900],[3970,7780],[4500,9020],[5150,9940],[6360,11960],[6860,14400]],
  // Take time to see the string in his hand, then the cloud becomes his beard.
  flight: [[0,0],[790,1560],[1750,3090],[2960,5680],[3820,7610],[4650,8900],[6040,11470],[6610,14400]],
  pudding: [[0,0],[850,1680],[1880,3270],[2680,4890],[3660,7010],[4670,8550],[5160,9480],[6230,11180],[6710,13500]],
  dunk: [[0,0],[860,2260],[1850,4010],[2780,5900],[3620,7650],[4210,8810],[5080,10580],[5570,11800],[6560,13650],[6980,14900]],
  // The two halves use separate files. Do not include the time spent waiting.
  pan: [[0,0],[690,1600],[1620,3140],[2100,4550],[2520,5290],[3760,7050],[4210,8010],[4980,10300],[5800,12200],[6400,13820],[6890,15800]],
};

// A very short original has more time to read. Only the longest originals
// need to borrow time from their run-up. Never cut off a final pose.
export function editFor(key, duration, story = false) {
  if (story && stageEdits[key]) return stageEdits[key];
  const ms = Math.round(Math.max(5430, Math.min(6600, 6050 + (duration - 6050) * .35)) / 10) * 10;
  return [[0,0],[ms,duration]];
}

export function poseAt(cut, t) {
  let i = 1;
  while (i < cut.length && t > cut[i][0]) i++;
  if (i >= cut.length) return cut.at(-1)[1];
  const [a,x] = cut[i - 1], [b,y] = cut[i];
  return x + (y - x) * Math.max(0, t - a) / (b - a);
}

export function pictureEdition(key, scene) {
  const cut = editFor(key, scene.duration, true);
  return {
    ...scene, duration: cut.at(-1)[0],
    ...(scene.waitAt != null ? { waitAt: cut.find(pair => pair[1] === scene.waitAt)?.[0] ?? scene.waitAt } : {}),
    paint: frame => scene.paint({ ...frame, t: poseAt(cut, frame.t) }),
  };
}
