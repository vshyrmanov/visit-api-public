import type { ClientSession, Types } from "mongoose";
import { ActivityModel, type ActivityAction, type ActivityEntity } from "../models/activity.model.js";
import type { Role } from "../models/user.model.js";

export type Actor = {
  userId: string;
  role: Role;
  fullName: string;
  login: string;
};

export function isTracked(actor: Actor): boolean {
  return actor.role === "manager" || actor.role === "executor";
}

type RecordParams<S> = {
  action: ActivityAction;
  entity: ActivityEntity;
  entityId: Types.ObjectId;
  actor: Actor;
  subjectName: string;
  subjectBirthDate: string;
  before: S | null;
  after: S | null;
  changes: string[];
  session: ClientSession;
};

export async function recordActivity<S>(params: RecordParams<S>): Promise<void> {
  const { actor, session, ...rest } = params;
  if (!isTracked(actor)) return;

  await ActivityModel.create(
    [
      {
        ...rest,
        actor: actor.userId,
        actorName: actor.fullName || actor.login,
        actorLogin: actor.login,
        actorRole: actor.role,
      },
    ],
    { session },
  );
}

export type PublicActivity = {
  id: string;
  action: ActivityAction;
  entity: ActivityEntity;
  entityId: string;
  createdAt: string;
  actor: { id: string; name: string; login: string; role: string };
  subjectName: string;
  subjectBirthDate: string;
  changes: string[];
  before: unknown;
  after: unknown;
};

export type ActivityPage = {
  items: PublicActivity[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export async function listActivities(page: number, limit: number): Promise<ActivityPage> {
  const [total, docs] = await Promise.all([
    ActivityModel.countDocuments(),
    ActivityModel.find()
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  return {
    items: docs.map((doc) => ({
      id: doc._id.toString(),
      action: doc.action as ActivityAction,
      entity: doc.entity as ActivityEntity,
      entityId: doc.entityId.toString(),
      createdAt: (doc.createdAt as Date).toISOString(),
      actor: {
        id: doc.actor.toString(),
        name: doc.actorName,
        login: doc.actorLogin,
        role: doc.actorRole,
      },
      subjectName: doc.subjectName,
      subjectBirthDate: doc.subjectBirthDate,
      changes: doc.changes ?? [],
      before: doc.before ?? null,
      after: doc.after ?? null,
    })),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}
