export const CLIENT_EXTRA_FIELDS = [
  { key: "rank", maxLength: 60 },
  { key: "vos", maxLength: 20 },
  { key: "address", maxLength: 200 },
] as const;

export type ClientExtraKey = (typeof CLIENT_EXTRA_FIELDS)[number]["key"];

export type ClientExtra = Record<ClientExtraKey, string | null>;

export const CLIENT_EXTRA_KEYS: readonly ClientExtraKey[] = CLIENT_EXTRA_FIELDS.map((f) => f.key);

export function toClientExtra(source: object): ClientExtra {
  const values = source as Partial<Record<ClientExtraKey, string | null | undefined>>;
  return Object.fromEntries(CLIENT_EXTRA_KEYS.map((key) => [key, values[key] ?? null])) as ClientExtra;
}

export function emptyClientExtra(): ClientExtra {
  return toClientExtra({});
}
