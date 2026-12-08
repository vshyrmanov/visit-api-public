type Person = {
  lastName: string;
  firstName: string;
  middleName?: string | null;
  eid?: string | null;
  phone?: string | null;
};

export function buildSearchText(p: Person): string {
  return [p.lastName, p.firstName, p.middleName, p.eid, p.phone?.replace(/\D/g, "")]
    .filter(Boolean)
    .join(" ")
    .toLocaleLowerCase("uk");
}

export function searchRegex(q: string | undefined): { $regex: string } | undefined {
  const normalized = q?.replace(/\s+/g, " ").trim().toLocaleLowerCase("uk");
  if (!normalized) return undefined;
  return { $regex: normalized.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") };
}
