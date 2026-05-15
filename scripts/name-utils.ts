export function normalizeText(value?: string) {
  return (value ?? "").trim();
}

export function normalizeUnicode(value?: string) {
  return normalizeText(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function canonicalizeScientificName(value?: string) {
  const text = normalizeUnicode(value).replace(/\s+/g, " ").trim();
  if (!text) {
    return "";
  }

  const tokens = text.split(" ");
  const keep: string[] = [];
  const authorshipParticles = new Set(["de", "von", "van", "der", "den", "da", "del", "della", "di", "la", "le"]);

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (!token) {
      continue;
    }

    if (index === 0) {
      keep.push(stripPunctuation(token));
      continue;
    }

    if (/^[a-z][a-z-]*$/.test(token)) {
      if (index >= 2 && authorshipParticles.has(token.toLowerCase())) {
        break;
      }
      keep.push(token);
      continue;
    }

    if (/^[a-z][a-z-]*\.$/.test(token)) {
      keep.push(token.replace(/\.$/, ""));
      continue;
    }

    break;
  }

  if (keep.length >= 2) {
    return keep.join(" ").trim();
  }

  return text.replace(/\s+\(.+?\)\s*$/, "").replace(/\s+[A-Z].*$/, "").trim();
}

export function scientificNameKey(value?: string) {
  return canonicalizeScientificName(value).toLowerCase();
}

export function mergeSources(...values: Array<string | undefined>) {
  const merged = new Set(values.map((value) => normalizeText(value)).filter(Boolean));
  return Array.from(merged).join("; ");
}

function stripPunctuation(value: string) {
  return value.replace(/[.,;]+$/g, "");
}
