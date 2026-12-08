import type { Role } from "../models/user.model.js";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        role: Role;
        fullName: string;
        login: string;
      };
    }
  }
}

export {};
