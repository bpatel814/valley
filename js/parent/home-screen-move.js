// Grown-ups: moving Rayna from a Safari tab to the Home Screen copy, with her saves.
// A Home Screen app keeps its own storage, separate from Safari, so her saves come
// across in a backup file. The icon opens Rayna's saved world (manifest start_url),
// and Safari can erase a site's saves after 7 days without a visit; the app is exempt.
import { savedWorld, launchedFromHomeScreen } from "../state/saved-world.js";

function el(doc, tag, cls, text) {
  const node = doc.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
}

/** The step list for where the grown-up is now: Safari tab, Home Screen copy, or another world. */
export function homeScreenMoveSteps({ world = savedWorld.id, standalone = launchedFromHomeScreen(), today = "" } = {}) {
  const file = "valley-rayna-" + (today || "<date>") + ".json";
  if (standalone) return {
    summary: "Moving to this Home Screen copy",
    lead: "This is the Home Screen copy. Safari does not erase its saves.",
    steps: [
      "Check the top of this page says “Open now: Rayna’s saved world.” If not, open the row Rayna’s, Veer’s and shared play and tap Open Rayna’s saved world; the icon remembers it from then on.",
      "If her things are not here yet: tap load a backup above, then choose the backup file → Browse → Downloads → " + file + " (the file you saved in Safari). Wait for “Loaded the backup”.",
      "Check her tree ornaments, Stories → her storybook, and the newest pictures at the top of this page.",
      "Close the app from the app switcher and open it from the icon again. Her things must still be there.",
      "Keep the .json file in Files. From now on she plays from the icon.",
    ],
    after: "New backups carry family voices and laughs. Check one in Record a voice. If an older backup left them out, save a new one in Safari.",
  };
  if (world !== "rayna") return {
    summary: "Move to the Home Screen",
    lead: "The Home Screen icon opens Rayna’s saved world. To move her saves, open Rayna’s saved world first (the row Rayna’s, Veer’s and shared play), then come back here.",
    steps: [],
    after: "",
  };
  return {
    summary: "Move to the Home Screen (so Safari can’t erase her saves)",
    lead: "Safari can erase a site’s saves after 7 days without a visit, and it leaves full screen on a swipe. The Home Screen copy keeps its own saves, so they come across in a backup.",
    steps: [
      "Tap Save a backup at the top. When Safari asks, tap Download. Check Files → Downloads shows " + file + ".",
      "In Safari tap Share (the square with an arrow) → Add to Home Screen. If you see “Open as Web App”, leave it on. Tap Add.",
      "Open the new icon, then open Grown-ups: hold the gear for a second, then tap the answer to the sum (3 + 4: tap 7). The top must say “Open now: Rayna’s saved world.” If it says Shared earlier play, open the row Rayna’s, Veer’s and shared play and tap Open Rayna’s saved world.",
      "Open the row Backups and starting over, tap load a backup, then choose the backup file → Browse → Downloads → " + file + ". Wait for “Loaded the backup”.",
      "Check her tree ornaments, Stories → her storybook, and the newest pictures at the top of Grown-ups.",
      "Close the app from the app switcher and open it from the icon again. Her things must still be there.",
      "Keep the .json file in Files. From now on she plays from the icon; this Safari copy can be left alone.",
    ],
    after: "The backup includes family voices and laughs. Keep it private and check a recording inside the app in Record a voice.",
  };
}

export function homeScreenMoveCard({ doc = document, today = "" } = {}) {
  const plan = homeScreenMoveSteps({ today });
  const details = el(doc, "details", "rv-device-help rv-home-move");
  details.append(el(doc, "summary", "", plan.summary), el(doc, "p", "rv-note", plan.lead));
  if (plan.steps.length) {
    const list = el(doc, "ol", "rv-home-move-steps");
    for (const step of plan.steps) list.append(el(doc, "li", "", step));
    details.append(list);
  }
  if (plan.after) details.append(el(doc, "p", "rv-note", plan.after));
  return details;
}
