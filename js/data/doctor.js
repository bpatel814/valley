export const PATIENTS = [
  { id: 'bear', name: 'Bear', spot: [51, 67], tool: 'stethoscope', sound: 'boing' },
  { id: 'kitty', name: 'Unicorn Kitty', spot: [37, 16], tool: 'bandage', sound: 'twinkle' },
  { id: 'chellar', name: 'Chellar', spot: [70, 51], tool: 'bandage', sound: 'purr' },
  { id: 'daddy', name: 'Daddy', spot: [52, 29], tool: 'tissue', sound: 'giggle' },
  { id: 'dada', name: 'Dada', spot: [43, 12], tool: 'bandage', sound: 'cheer' },
];
export const TOOLS = {
  stethoscope: { label: 'Listen with the stethoscope', sound: 'doctor_heartbeat' },
  thermometer: { label: 'Hold the pretend thermometer', sound: 'ding' },
  bandage: { label: 'Place a heart bandage', sound: 'place' },
  tissue: { label: 'Offer a tissue', sound: 'whoosh' },
  blanket: { label: 'Give a blanket and cuddle', sound: 'kiss' },
};
export const DOCTOR_LINES = {
  doctor_bear: 'Bear has a rumbly tummy. Can you help Bear?',
  doctor_kitty: 'Unicorn Kitty bumped her horn. Let’s help her feel better.',
  doctor_chellar: 'There’s a little leaf on Chellar’s paw. Can you help?',
  doctor_daddy: 'Achoo! Daddy has the sneezes.',
  doctor_dada: 'Dada has a little bump on his head. Let’s take care of him.',
  doctor_tools: 'Choose a tool. Then touch your patient.',
  doctor_hold: 'Keep holding for a little moment.',
  doctor_cold: 'Brrr! Your patient would like a cuddle, too.',
  doctor_listen: 'Can you hear that little heartbeat, too?',
  doctor_sniffle: 'Sniff, sniff. Your patient could use a tissue, too.',
  doctor_warm: 'Your patient feels warm, too. Let’s hold the thermometer.',
  doctor_thanks: 'You helped! Here’s a thank-you picture for your wall.',
};
export function doctorHistory(journey) {
  return (Array.isArray(journey?.keepsakes) ? journey.keepsakes : []).flatMap((row) => {
    if (row?.kind !== 'doctor' || typeof row.key !== 'string') return [];
    const [id, tool] = row.key.split('~');
    return PATIENTS.some((p) => p.id === id)
      ? [{ ...row, key: id, tool: Object.hasOwn(TOOLS, tool) ? tool : null }]
      : [];
  });
}
const extraCare = [
  ['blanket', 'doctor_cold'],
  ['stethoscope', 'doctor_listen'],
  ['tissue', 'doctor_sniffle'],
  ['thermometer', 'doctor_warm'],
];
export function extraFor(patient, history) {
  const choices = extraCare.filter(([tool]) => tool !== patient.tool);
  return choices[
    (PATIENTS.indexOf(patient) + history.filter((row) => row.key === patient.id).length) % choices.length
  ];
}
export function patientsFor(history) {
  // Keep patients who have waited longest near the front. Favour an unseen
  // patient when a child returns, whether they pick the first or second chair.
  const lastSeen = new Map(history.map((row, i) => [row.key, i]));
  return [...PATIENTS].sort((a, b) => (lastSeen.get(a.id) ?? -1) - (lastSeen.get(b.id) ?? -1));
}
