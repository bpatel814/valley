// How much of each picture is the figure: [height share, empty share under the feet].
// Written by measuring the paintings, so a figure keeps its size when its pose changes.
const F = {
 "assets/art/final/people/ba/head-carry.webp": [ 0.79, 0.01],
 "assets/art/final/people/dada/balance.webp": [ 0.748, 0.009],
 "assets/art/final/people/dada/sneeze.webp": [ 0.862, 0.068],
 "assets/art/final/people/hiralba/tada.webp": [ 0.953, 0.023],
 "assets/art/final/people/ishan/reach.webp": [ 0.657, 0.01],
 "assets/art/final/people/veer/juggle.webp": [ 0.656, 0.009]
};
export const figure = src => F[src] || [1, 0];
