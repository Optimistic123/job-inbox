export type JobFit = "remote" | "relocation-abroad" | "none";

const INDIA_RE =
  /\bindia\b|\bbengaluru\b|\bbangalore\b|\bhyderabad\b|\bmumbai\b|\bdelhi\b|\bpune\b|\bchennai\b|\bnoida\b|\bgurgaon\b|\bgurugram\b|\bkarnataka\b/;

const ABROAD_RE =
  /\bberlin\b|\bgermany\b|\bmunich\b|\blondon\b|\bunited kingdom\b|\bengland\b|\beurope\b|\beu\b|\bnetherlands\b|\bamsterdam\b|\bdublin\b|\bireland\b|\bsingapore\b|\bdubai\b|\buae\b|\baustralia\b|\bcanada\b|\bunited states\b|\busa\b|\bseattle\b|\bnew york\b|\bsan francisco\b|\baustin\b|\bzurich\b|\bswitzerland\b|\bsweden\b|\bstockholm\b|\bparis\b|\bfrance\b|\bbarcelona\b|\bspain\b|\blisbon\b|\bportugal\b|\bwarsaw\b|\bpoland\b|\btallinn\b|\bestonia\b|\bhelsinki\b|\bfinland\b|\boslo\b|\bnorway\b|\bcopenhagen\b|\bdenmark\b|\btokyo\b|\bjapan\b|\bseoul\b|\bisrael\b|\btel aviv\b|\bworldwide\b|\bglobal\b|\babroad\b|\binternational\b|\bremote[- ]worldwide\b/;

export type FitFlags = {
  remote: boolean;
  relocation: boolean;
  relocationAbroad: boolean;
  fit: JobFit;
  matchesFit: boolean;
};

export function classifyFit(...parts: string[]): FitFlags {
  const hay = parts.join(" ").toLowerCase();
  const remote = /\bremote\b|\bwork from home\b|\bwfh\b/.test(hay);
  const relocation = /\breloc|\bvisa sponsor|\bvisa sponsorship|\brelocation support/.test(hay);
  const abroad = ABROAD_RE.test(hay);
  const india = INDIA_RE.test(hay);
  const relocationAbroad = relocation && (abroad || !india);
  const fit: JobFit = remote ? "remote" : relocationAbroad ? "relocation-abroad" : "none";
  return {
    remote,
    relocation,
    relocationAbroad,
    fit,
    matchesFit: fit !== "none",
  };
}

export function fitLabel(fit: JobFit): string {
  if (fit === "remote") return "Fit · remote";
  if (fit === "relocation-abroad") return "Fit · relocation abroad";
  return "Not a location fit";
}
