import { Schema, model, type HydratedDocument, type InferSchemaType, type Types } from "mongoose";

export const VISIT_STATUSES = ["in_progress", "ready", "issued"] as const;
export type VisitStatus = (typeof VISIT_STATUSES)[number];

const visitSchema = new Schema(
  {
    clientId: { type: Schema.Types.ObjectId, ref: "Client", default: null },

    lastName: { type: String, required: true, trim: true, maxlength: 60 },
    firstName: { type: String, required: true, trim: true, maxlength: 60 },
    middleName: { type: String, trim: true, maxlength: 60, default: null },

    birthDate: { type: String, required: true },

    eid: { type: String, default: null },

    phone: { type: String, default: null },

    visitDate: { type: String, required: true },

    receiveDate: { type: String, default: null },

    purposes: {
      type: [{ type: Schema.Types.ObjectId, ref: "Purpose" }],
      required: true,
    },

    status: { type: String, enum: VISIT_STATUSES, required: true, default: "in_progress" },

    notes: { type: String, trim: true, maxlength: 1000, default: null },

    searchText: { type: String, required: true, select: false },

    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },

    isDeleted: { type: Boolean, required: true, default: false },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

visitSchema.index({ isDeleted: 1, visitDate: -1, createdAt: -1 });
visitSchema.index({ isDeleted: 1, receiveDate: -1 });
visitSchema.index({ isDeleted: 1, createdAt: -1 });
visitSchema.index({ clientId: 1, visitDate: -1 });
visitSchema.index(
  { isDeleted: 1, lastName: 1, firstName: 1, middleName: 1 },
  { collation: { locale: "uk", strength: 2 } },
);

export type Visit = InferSchemaType<typeof visitSchema>;
export type VisitDocument = HydratedDocument<Visit>;

export const VisitModel = model("Visit", visitSchema);

export type PurposeRef = { id: string; name: string; isArchived: boolean };
export type AuthorRef = { id: string; fullName: string; login: string };

export type PublicVisit = {
  id: string;
  clientId: string | null;
  lastName: string;
  firstName: string;
  middleName: string | null;
  fullName: string;
  birthDate: string;
  eid: string | null;
  phone: string | null;
  visitDate: string;
  receiveDate: string | null;
  purposes: PurposeRef[];
  status: VisitStatus;
  notes: string | null;
  createdBy: AuthorRef | null;
  createdAt: string;
  updatedAt: string;
};

export type VisitSnapshot = {
  lastName: string;
  firstName: string;
  middleName: string | null;
  birthDate: string;
  eid: string | null;
  phone: string | null;
  visitDate: string;
  receiveDate: string | null;
  purposes: { id: string; name: string }[];
  status: VisitStatus;
  notes: string | null;
};

export const SNAPSHOT_FIELDS = [
  "lastName",
  "firstName",
  "middleName",
  "birthDate",
  "eid",
  "phone",
  "visitDate",
  "receiveDate",
  "purposes",
  "status",
  "notes",
] as const satisfies readonly (keyof VisitSnapshot)[];

export function joinFullName(parts: { lastName: string; firstName: string; middleName?: string | null }): string {
  return [parts.lastName, parts.firstName, parts.middleName].filter(Boolean).join(" ");
}

export type PopulatedVisit = Omit<Visit, "purposes" | "createdBy" | "clientId"> & {
  _id: Types.ObjectId;
  clientId?: Types.ObjectId | null;
  purposes: { _id: Types.ObjectId; name: string; isArchived: boolean }[];
  createdBy: { _id: Types.ObjectId; fullName?: string | null; login: string } | null;
  createdAt: Date;
  updatedAt: Date;
};

export function toPublicVisit(v: PopulatedVisit): PublicVisit {
  return {
    id: v._id.toString(),
    clientId: v.clientId ? v.clientId.toString() : null,
    lastName: v.lastName,
    firstName: v.firstName,
    middleName: v.middleName ?? null,
    fullName: joinFullName(v),
    birthDate: v.birthDate,
    eid: v.eid ?? null,
    phone: v.phone ?? null,
    visitDate: v.visitDate,
    receiveDate: v.receiveDate ?? null,
    purposes: v.purposes.map((p) => ({ id: p._id.toString(), name: p.name, isArchived: p.isArchived })),
    status: v.status as VisitStatus,
    notes: v.notes ?? null,
    createdBy: v.createdBy
      ? { id: v.createdBy._id.toString(), fullName: v.createdBy.fullName ?? "", login: v.createdBy.login }
      : null,
    createdAt: v.createdAt.toISOString(),
    updatedAt: v.updatedAt.toISOString(),
  };
}

export function toSnapshot(v: PopulatedVisit): VisitSnapshot {
  return {
    lastName: v.lastName,
    firstName: v.firstName,
    middleName: v.middleName ?? null,
    birthDate: v.birthDate,
    eid: v.eid ?? null,
    phone: v.phone ?? null,
    visitDate: v.visitDate,
    receiveDate: v.receiveDate ?? null,
    purposes: v.purposes.map((p) => ({ id: p._id.toString(), name: p.name })),
    status: v.status as VisitStatus,
    notes: v.notes ?? null,
  };
}
