import type { Request, Response, NextFunction } from "express";
import type { enums } from "../index.js";
import type { HUser } from "../../database/index.js";
import { exceptions } from "../exceptions/index.js";
import { mapGraphQlError } from "../exceptions/application.exception.js";

export const roleBasedAccessMiddleware = (roles: enums.roleEnum[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    const userRole = Number(req.user!.role);
    if (!roles.includes(userRole))
      throw new exceptions.ForbiddenException("Authnticated users only");

    next();
  };
};

export const GQLAuthorization = (
  roles: enums.roleEnum[],
  user: HUser,
): boolean => {
  if (!roles.includes(user.role))
    throw mapGraphQlError(
      new exceptions.UnauthorizedException("Authnticated users only", {
        cause: 403,
      }),
    );
  return true;
};
