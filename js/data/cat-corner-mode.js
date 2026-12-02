import settings from '../state/settings.js';

// A returning garden outing or a kept corner needs its original scene and art.
export function usesFullCorner(params = {}, preferences = settings.get()) {
  return !!(params.returnedOutingId || params.sourceKey || preferences?.catCornerFull === true);
}
