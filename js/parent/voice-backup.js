// JSON would silently turn a Blob into {}. Keep the original encoded bytes
// (including Safari's MP4 container) and only the fields used by the recorder.
const invalid = () => Object.assign(new Error("A family recording is missing or damaged. Keep the original and try saving a fresh backup. Nothing was changed."), { code: "backup-voice" });
const validId = id => typeof id === "string" && /^[a-z0-9_-]{1,64}\/[a-z0-9_.:-]{1,180}$/i.test(id);
const validMime = type => typeof type === "string" && /^audio\/(?:webm|mpeg|mp4|ogg|x-wav|wav|x-m4a|aac)(?:;\s*codecs=["a-z0-9.,_-]+)?$/i.test(type);

export async function packVoices(entries, clipLimit, fileLimit) {
  const rows = [];
  let total = 0;
  for (const [id, row] of entries) {
    const blob = row?.blob ?? row;
    const mime = blob?.type || row?.mime || "audio/webm";
    if (!validId(id) || !validMime(mime) || !(blob instanceof Blob) || !blob.size || blob.size > clipLimit) throw invalid();
    total += Math.ceil(blob.size / 3) * 4;
    if (total > fileLimit) throw new Error("The recordings are too large for a single backup. All originals are still here.");
    const bytes = new Uint8Array(await blob.arrayBuffer());
    if (bytes.length !== blob.size) throw invalid();
    let data = "";
    // A multiple of three keeps the base64 padding at the very end.
    for (let i = 0; i < bytes.length; i += 12288) data += btoa(String.fromCharCode(...bytes.subarray(i, i + 12288)));
    const shape = row instanceof Blob ? 'blob' : row.speaker || row.key || row.mime ? 'full' : 'clip';
    rows.push({ id, mime, shape, size: bytes.length, at: Number.isSafeInteger(row.at) ? row.at : 0, imported: row.source === "local-import", data });
  }
  return rows;
}

export function unpackVoices(file, clipLimit, fileLimit) {
  // Older v2 files never carried recordings. They leave every local voice alone.
  if (!Object.hasOwn(file, "voices") && [false, undefined].includes(file.recordedVoicesIncluded)) return [];
  if (file.recordedVoicesIncluded !== true || !Array.isArray(file.voices)) throw invalid();
  const seen = new Set();
  let total = 0;
  return file.voices.map(row => {
    const { id, size, mime, data, at, imported } = row ?? {};
    if (!validId(id) || seen.has(id) || !validMime(mime) || !Number.isSafeInteger(at) ||
        !Number.isSafeInteger(size) || size <= 0 || size > clipLimit || typeof data !== "string" ||
        data.length !== 4 * Math.ceil(size / 3)) throw invalid();
    seen.add(id);
    total += data.length;
    if (total > fileLimit) throw invalid();
    let raw;
    try { raw = atob(data); } catch { throw invalid(); }
    if (raw.length !== size || btoa(raw) !== data) throw invalid();
    const bytes = new Uint8Array(size);
    for (let i = 0; i < size; i++) bytes[i] = raw.charCodeAt(i);
    const [speaker, key] = id.split("/");
    const blob = new Blob([bytes], { type: mime });
    if (row.shape === 'blob') return [id, blob];
    if (row.shape === 'clip') return [id, { blob, at }];
    const record = { speaker, key, mime, at, blob };
    if (imported === true) record.source = "local-import";
    return [id, record];
  });
}
