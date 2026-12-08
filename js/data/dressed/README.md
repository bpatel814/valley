# Her lines, dressed

When Rayna finishes a drawing, her own outline stays exactly as she drew it and
the subject's existing painted picture is laid inside her closed shapes (clipped
by her line), with parts that must stick out (a hat, a bow, a cap) placed on top.
The mechanism is `js/world/drawing-dress.js`; each subject's numbers live in its
own file here, so different people can dress different subjects at once.
A file that exports `null` keeps today's plain fill.

## One entry

Numbers are fractions (0..1) of the painting (`assets/art/final/<art>.webp`).
Part keys are guide stroke indexes from the subject's `strokes` in
`js/data/drawings.js`, `winter-drawings.js` or `family-drawings.js`. Her strokes
are matched to guide strokes by layout, not order, so a snowman drawn tiny,
backwards, or beside a scribble still finds his head.

```js
export default {
  art: 'christmas/snowman',          // the card picture (or any existing painting)
  parts: {
    1: {                             // guide stroke 1 (must be a closed guide shape)
      from: [x0, y0, x1, y1],        // this box of the painting lands on her shape's box
                                     //   (x0 > x1 lays it mirrored: rainboots.js)
      grow: 1.08,                    // her box grown first, so the painted outline falls outside her line
      keep: 1.5,                     // optional: most the painting may be stretched one way, in its own pixels (default 1.5)
      fill: '#f8f6f3',               // flat colour under the painting (shows in gaps; the "before" of the transition)
      inside: { fade: [.625, .69] }, // optional: only part of the painting inside her shape
                                     //   { rect: [x0,y0,x1,y1] } | { poly: [[x,y],...] } | { fade: [hiddenAbove, wholeBelow] }
      over: [                        // optional: painted pieces drawn above her line, unclipped
        { poly: [[x,y], ...] },      //   placed by this part's mapping
        { poly: [...], unless: [2] },//   left out once she has drawn guide stroke 2 herself
        { poly: [...], unless: ['marks'] }, // left out once she has drawn marks of her own on this shape (a face on the sun)
        { poly: [...], clip: true }, //   kept inside her line like the paint (sun.js: the face that steps aside)
        { poly: [...], clip: true, shift: [dx, dy] }, // filled from the painting that far away (present.js:
                                     //   the box's own red over its painted ribbon)
        { poly: [...], under: true },//   kept just above this shape's line, below strokes she drew after it
      ],
      art: 'other/key',              // optional: a different painting for this part
    },
    2: { ink: '#7a4f33' },           // an open stroke (arm, stem, ribbon): colour of her line
    3: { close: true, from: [...] }, // an open stroke that is really a shape (a roof, a hat, a sail):
                                     //   the line between her two ends closes it, then it takes paint
    4: { from: [...], over: [...] }, // an open stroke without `close` (a rainbow arch) carries pieces only;
                                     //   a line far out of proportion lays its piece evenly, sized by
                                     //   the line's length (present.js: the ribbon on her ribbon line)
    5: { from: [...], over: [{ poly: [...], behind: true }] }, // `behind`: just under her own line
  },
};
```

A subject whose guide has no closed shape at all (the rainbow) is matched as a
whole drawing. `house.js` and `rainbow.js` show both open-stroke forms.

Every painting an entry names needs its pixel size in `sizes.js` (the test
prints the exact line). Her strokes stack in the order she drew them, except
that a stroke sitting on one of her shapes (eyes on a head, a ribbon on a box)
always goes above that shape, so drawing the eyes first never loses them.

## Workflow (about 5 to 10 minutes a subject)

1. Measure the painting: draw a 2.5% grid over it (any image tool) and read off
   the box of the part that matches her shape and polygons for pieces that
   stick out. Sample its colours for `fill`. For a roundish piece (a cloud, a
   bow, a hat) `python tools/dress_region.py <image> <x> <y> --show out.png`
   traces the polygon from one point inside it.
2. Write the entry. Serve the repo root with any static server and open
   `/tools/dress-lab.html?ids=<id>&v=clean,first,corner,messy,open&size=260&png=1`.
   It shows today's plain fill beside the dressed drawing from a clean trace and
   from deliberately bad ones; the png column is what the gallery keeps.
   `&set.<id>.<part>.<field>=<json>` tries a number without editing the file.
3. Look at every column. A bad drawing must still look good or fall back to the
   plain fill (that happens on its own when nothing she drew fits).
4. `node --test tests/drawing-dress.test.js`, then `python tools/build_precache.py`
   and `npm test` before committing.

Never draw a person, animal or object in code: use paintings that exist, or
ask for a painted piece. For family subjects (Mama, Bear, Chellar) the result
must still look like that person; if unsure, leave the file `null`.
