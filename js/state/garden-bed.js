import { PREWRITING_SEQUENCE } from '../data/prewriting.js';
import { GARDEN_PATHS } from '../data/garden-paths.js';

const known = item => !!GARDEN_PATHS[item] || PREWRITING_SEQUENCE.includes(item);
const invalid = () => Object.assign(new Error('garden-plot-invalid'), {code:'garden-plot-invalid'});

export function gardenPreview(item, strokes) {
  if (!known(item) || !strokes?.length) return null;
  // This small rendering is separate from the exact editable pen draft.
  const preview = strokes.slice(0,6).map(stroke => {
    const step = Math.max(1,Math.ceil(stroke.length/96));
    return stroke.filter((_,i) => i % step === 0 || i === stroke.length-1)
      .map(({x,y}) => [Math.round(x*10)/10, Math.round(y*10)/10]);
  });
  return { strokes:preview, at:Date.now() };
}

export function normaliseGardenPlots(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw invalid();
  const result = {};
  for (const [item,plot] of Object.entries(raw)) {
    if (!known(item) || !Array.isArray(plot?.strokes) || !plot.strokes.length ||
        plot.strokes.length > 6 || !Number.isFinite(plot.at)) throw invalid();
    const strokes = plot.strokes.map(stroke => {
      if (!Array.isArray(stroke) || !stroke.length || stroke.length > 97) throw invalid();
      return stroke.map(pair => {
        if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(Number.isFinite)) throw invalid();
        return [...pair];
      });
    });
    result[item] = { strokes, at:plot.at };
  }
  return result;
}
