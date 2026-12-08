// Rocket card picture: marks/rocket (251x360). Numbers are fractions of it.
// Guide strokes: 0 body, 1 left fin, 2 right fin, 3 round window, 4 flame (open at the top).
export default {
  art: 'marks/rocket',
  parts: {
    0: {
      from: [.155, 0, .845, .86], fill: '#fae5c5', grow: 1.05,
      // The body without its window (a keyhole round it), so her own window
      // never sits inside a second painted one ...
      // (The cut into it overlaps itself so it leaves no hairline.)
      inside: { poly: [[.5,0],[1,0],[1,1],[0,1],[0,0],[.502,0],[.502,.273],[.421,.281],[.352,.306],[.296,.344],[.261,.392],[.248,.445],[.261,.498],[.296,.546],[.352,.584],[.421,.609],[.498,.617],[.576,.609],[.645,.584],[.701,.546],[.736,.498],[.748,.445],[.736,.392],[.701,.344],[.645,.306],[.576,.281],[.498,.273],[.498,0]] },
      over: [
        // ... and the painted window back on top until she draws her own.
        { unless: [3], poly: [[.498,.273],[.576,.281],[.645,.306],[.701,.344],[.736,.392],[.748,.445],[.736,.498],[.701,.546],[.645,.584],[.576,.609],[.498,.617],[.421,.609],[.352,.584],[.296,.546],[.261,.498],[.248,.445],[.261,.392],[.296,.344],[.352,.306],[.421,.281]] },
        // Painted fins and flame only until she draws her own.
        { unless: [1], poly: [[.20,.62],[.15,.585],[.10,.6],[.05,.65],[.01,.74],[0,.82],[.02,.88],[.07,.905],[.11,.88],[.16,.82],[.21,.79],[.26,.79]] },
        { unless: [2], poly: [[.80,.62],[.85,.585],[.90,.6],[.95,.65],[.99,.74],[1,.82],[.98,.88],[.93,.905],[.89,.88],[.84,.82],[.79,.79],[.74,.79]] },
        { unless: [4], poly: [[.33,.85],[.67,.85],[.66,.93],[.6,.95],[.55,1],[.45,1],[.4,.95],[.34,.93]] },
      ],
    },
    1: { close: true, from: [0, .575, .255, .905], fill: '#f2765e', grow: 1.06 },
    2: { close: true, from: [.745, .575, 1, .905], fill: '#f2765e', grow: 1.06 },
    3: { from: [.262, .285, .735, .605], fill: '#9ab8c9', grow: 1.06 },
    4: { close: true, from: [.33, .855, .67, 1], fill: '#fad476', grow: 1.06 },
  },
};
