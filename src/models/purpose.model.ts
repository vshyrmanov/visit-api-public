import { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";

const purposeSchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 100,
    },

    isArchived: {
      type: Boolean,
      required: true,
      default: false,
    },

    archivedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

purposeSchema.index(
  { name: 1 },
  {
    unique: true,
    partialFilterExpression: { isArchived: false },
    collation: { locale: "uk", strength: 2 },
  },
);

export type Purpose = InferSchemaType<typeof purposeSchema>;
export type PurposeDocument = HydratedDocument<Purpose>;

export const PurposeModel = model("Purpose", purposeSchema);

export type PublicPurpose = {
  id: string;
  name: string;
  isArchived: boolean;
};

export function toPublicPurpose(purpose: Pick<PurposeDocument, "_id" | "name" | "isArchived">): PublicPurpose {
  return {
    id: purpose._id.toString(),
    name: purpose.name,
    isArchived: purpose.isArchived,
  };
}
