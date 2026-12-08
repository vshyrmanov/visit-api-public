import { Schema, model, type HydratedDocument, type InferSchemaType } from "mongoose";

export const ROLES = ["superadmin", "manager", "executor", "participant"] as const;
export type Role = (typeof ROLES)[number];

export const ASSIGNABLE_ROLES = ["manager", "executor", "participant"] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

const userSchema = new Schema(
  {
    login: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      minlength: 3,
      maxlength: 64,
    },

    passwordHash: {
      type: String,
      required: true,
      select: false,
    },

    role: {
      type: String,
      enum: ROLES,
      required: true,
      default: "participant",
    },

    fullName: {
      type: String,
      trim: true,
      maxlength: 150,
      default: "",
    },

    position: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },

    isActive: {
      type: Boolean,
      required: true,
      default: true,
    },

    deactivatedAt: {
      type: Date,
      default: null,
    },
    deactivatedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    tokenVersion: {
      type: Number,
      required: true,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

userSchema.index({ login: 1 }, { unique: true });

userSchema.index({ isActive: 1, fullName: 1 });

export type User = InferSchemaType<typeof userSchema>;
export type UserDocument = HydratedDocument<User>;

export const UserModel = model("User", userSchema);

export type PublicUser = {
  id: string;
  login: string;
  role: Role;
  fullName: string;
  position: string;
};

export type ManagedUser = PublicUser & {
  createdAt: string;
  updatedAt: string;
};

type UserLike = Pick<UserDocument, "_id" | "login" | "role" | "fullName" | "position">;

export function toPublicUser(user: UserLike): PublicUser {
  return {
    id: user._id.toString(),
    login: user.login,
    role: user.role as Role,
    fullName: user.fullName ?? "",
    position: user.position ?? "",
  };
}

export function toManagedUser(user: UserLike & Pick<UserDocument, "createdAt" | "updatedAt">): ManagedUser {
  return {
    ...toPublicUser(user),
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}
