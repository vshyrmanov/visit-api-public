import { Schema, model, type InferSchemaType } from "mongoose";

export const ACTIVITY_ACTIONS = ["create", "update", "delete"] as const;
export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];

export const ACTIVITY_ENTITIES = ["visit", "client"] as const;
export type ActivityEntity = (typeof ACTIVITY_ENTITIES)[number];

const activitySchema = new Schema(
  {
    action: { type: String, enum: ACTIVITY_ACTIONS, required: true },
    entity: { type: String, enum: ACTIVITY_ENTITIES, required: true },
    entityId: { type: Schema.Types.ObjectId, required: true },

    actor: { type: Schema.Types.ObjectId, ref: "User", required: true },
    actorName: { type: String, required: true },
    actorLogin: { type: String, required: true },
    actorRole: { type: String, required: true },

    subjectName: { type: String, required: true },
    subjectBirthDate: { type: String, required: true },

    before: { type: Schema.Types.Mixed, default: null },
    after: { type: Schema.Types.Mixed, default: null },

    changes: { type: [String], default: [] },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

activitySchema.index({ createdAt: -1 });
activitySchema.index({ entity: 1, entityId: 1, createdAt: -1 });

export type Activity = InferSchemaType<typeof activitySchema>;

export const ActivityModel = model("Activity", activitySchema);
