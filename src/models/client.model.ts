import { Schema, model, type HydratedDocument, type InferSchemaType, type Types } from "mongoose";
import { CLIENT_EXTRA_FIELDS, toClientExtra, type ClientExtra } from "./clientExtraFields.js";

const clientSchema = new Schema(
  {
    lastName: { type: String, required: true, trim: true, maxlength: 60 },
    firstName: { type: String, required: true, trim: true, maxlength: 60 },
    middleName: { type: String, trim: true, maxlength: 60, default: null },
    birthDate: { type: String, required: true },
    eid: { type: String, default: null },
    phone: { type: String, default: null },

    searchText: { type: String, required: true, select: false },

    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

for (const field of CLIENT_EXTRA_FIELDS) {
  clientSchema.add({
    [field.key]: { type: String, trim: true, maxlength: field.maxLength, default: null },
  });
}

clientSchema.index(
  { eid: 1 },
  { unique: true, partialFilterExpression: { eid: { $type: "string" } } },
);

clientSchema.index(
  { lastName: 1, firstName: 1, middleName: 1, birthDate: 1 },
  { collation: { locale: "uk", strength: 2 } },
);

export type Client = InferSchemaType<typeof clientSchema>;
export type ClientDocument = HydratedDocument<Client>;

export const ClientModel = model("Client", clientSchema);

export type ClientSnapshot = {
  lastName: string;
  firstName: string;
  middleName: string | null;
  birthDate: string;
  eid: string | null;
  phone: string | null;
};

export const CLIENT_FIELDS = [
  "lastName",
  "firstName",
  "middleName",
  "birthDate",
  "eid",
  "phone",
] as const satisfies readonly (keyof ClientSnapshot)[];

export type ClientRecord = ClientSnapshot & ClientExtra;

export const CLIENT_RECORD_FIELDS: readonly (keyof ClientRecord)[] = [
  ...CLIENT_FIELDS,
  ...CLIENT_EXTRA_FIELDS.map((f) => f.key),
];

export type PublicClient = ClientRecord & {
  id: string;
  fullName: string;
  createdAt: string;
  updatedAt: string;
};

type ClientLike = {
  _id: Types.ObjectId;
  lastName: string;
  firstName: string;
  middleName?: string | null;
  birthDate: string;
  eid?: string | null;
  phone?: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export function toClientSnapshot(c: Omit<ClientLike, "_id" | "createdAt" | "updatedAt">): ClientSnapshot {
  return {
    lastName: c.lastName,
    firstName: c.firstName,
    middleName: c.middleName ?? null,
    birthDate: c.birthDate,
    eid: c.eid ?? null,
    phone: c.phone ?? null,
  };
}

export function toClientRecord(c: Omit<ClientLike, "_id" | "createdAt" | "updatedAt">): ClientRecord {
  return { ...toClientSnapshot(c), ...toClientExtra(c) };
}

export function toPublicClient(c: ClientLike): PublicClient {
  const record = toClientRecord(c);
  return {
    id: c._id.toString(),
    ...record,
    fullName: [record.lastName, record.firstName, record.middleName].filter(Boolean).join(" "),
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}
