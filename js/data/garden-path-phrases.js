const cue = (text,note) => ({text,note,speaker:'guide'});
export const GARDEN_PATH_PHRASES = {
  prewrite_plot_slide: cue('Slide Bear down to Dada!', 'descending diagonal'),
  prewrite_plot_waves: cue('Over the waves. Here comes the little boat!', 'wave trail'),
  prewrite_plot_mountains: cue('Up to a peak, down to the valley!', 'angular zigzag'),
  prewrite_plot_loops: cue('Loop the loop for the roller coaster!', 'intersecting loops'),
  prewrite_plot_spiral: cue('Curl around and in for the little snail.', 'spiral from outside in'),
  prewrite_plot_window: cue('Around the window. Who is inside?', 'four corner path'),
  prewrite_plot_tent: cue('Up the tent, down, and back across.', 'three sided tent'),
  prewrite_plot_balloon: cue('Draw the string and a round balloon!', 'two shapes make a picture'),
  prewrite_plot_beartrail: cue('Lead Bear all the way home.', 'sustained winding path'),
  prewrite_bed: cue('Pick a garden picture. Try a little trail or a bigger one.', 'garden bed choices'),
};
