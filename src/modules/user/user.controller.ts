import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import {
  getUserSchema,
  handlePendingRequestSchema,
  searchUsersSchema,
  suggestUsersSchema,
  softDeleteSchema,
  userService,
  userUpdateSchema,
  sendFriendRequestSchema,
  getSendFriendRequestSchema,
} from "./index.js";
import {
  roleBasedAccessMiddleware,
  respopnseFormatter,
  authMiddleware,
  validator,
  enums,
  multerLocal,
  fileTypes,
  processFiles,
  type IFile,
} from "../../common/index.js";
import { Types } from "mongoose";
import type { HUser } from "../../database/index.js";

export const userRouter = Router({
  strict: true,
  caseSensitive: true,
});

userRouter.get(
  "/getUser",
  authMiddleware,
  respopnseFormatter(async (req: Request) => {
    const userId = req.user!._id as Types.ObjectId;
    const userData = await userService.getUser({
      userId,
    });
    return {
      status: 200,
      data: userData,
      msg: "User fetched",
    };
  }),
);

userRouter.get(
  "/search",
  authMiddleware,
  validator(searchUsersSchema),
  respopnseFormatter(async (req: Request) => {
    const { q, page, limit } = req.validate.query;
    const data = await userService.searchUsers({
      user: req.user!,
      query: q,
      page,
      limit,
    });
    return { msg: "Users fetched", status: 200, data };
  }),
);

userRouter.get(
  "/suggestions",
  authMiddleware,
  validator(suggestUsersSchema),
  respopnseFormatter(async (req: Request) => {
    const { page, limit } = req.validate.query;
    const data = await userService.suggestUsers({
      user: req.user!,
      page,
      limit,
    });
    return { msg: "User suggestions fetched", status: 200, data };
  }),
);

userRouter.delete(
  "/softDelete",
  validator(softDeleteSchema),
  authMiddleware,
  roleBasedAccessMiddleware([enums.roleEnum.admin]),
  respopnseFormatter(
    async (req: Request, res: Response, next: NextFunction) => {
      const data = await userService.softDelete({
        userId: req.body.userId,
      });
      return {
        data,
        msg: "User soft deleted",
      };
    },
  ),
);

userRouter.delete(
  "/hardDelete",
  validator(softDeleteSchema),
  authMiddleware,
  roleBasedAccessMiddleware([enums.roleEnum.admin]),
  respopnseFormatter(
    async (req: Request, res: Response, next: NextFunction) => {
      const data = await userService.hardDelete({
        userId: req.body.userId,
      });
      return {
        data,
        msg: "User hard deleted",
      };
    },
  ),
);

userRouter.get(
  "/getUser/:userId",
  roleBasedAccessMiddleware([enums.roleEnum.admin]),
  validator(getUserSchema),
  authMiddleware,
  respopnseFormatter(
    async (req: Request, res: Response, next: NextFunction) => {
      const data = await userService.getUser({
        userId: new Types.ObjectId(req.validate.params.userId),
      });
      return {
        data,
        msg: "User fetched",
      };
    },
  ),
);

userRouter.patch(
  "/restore/:userId",
  roleBasedAccessMiddleware([enums.roleEnum.admin]),
  validator(getUserSchema),
  authMiddleware,
  respopnseFormatter(
    async (req: Request, res: Response, next: NextFunction) => {
      const data = await userService.restore({
        userId: new Types.ObjectId(req.validate.params.userId),
      });
      return {
        data,
        msg: "User restored",
      };
    },
  ),
);

userRouter.put(
  "/update",
  validator(userUpdateSchema),
  authMiddleware,
  respopnseFormatter(
    async (req: Request, res: Response, next: NextFunction) => {
      const data = await userService.update({
        user: req.user as HUser,
        userData: {
          firstName: req.body.firstName,
          lastName: req.body.lastName,
          accountPrivacy: req.body.accountPrivacy,
        },
      });
      return {
        data,
        msg: "User updated",
      };
    },
  ),
);

userRouter.put(
  "/adminUpdate/:userId",
  roleBasedAccessMiddleware([enums.roleEnum.admin]),
  validator(userUpdateSchema),
  authMiddleware,
  respopnseFormatter(
    async (req: Request, res: Response, next: NextFunction) => {
      const data = await userService.adminUpdate({
        userId: req.params.userId as string,
        userData: {
          firstName: req.body.firstName,
          lastName: req.body.lastName,
        },
      });
      return {
        data,
        msg: "User updated",
      };
    },
  ),
);

userRouter.patch(
  "/image",
  authMiddleware,
  multerLocal({
    fileType: fileTypes.images!,
    customPath: "profile",
  }).single("image"),
  processFiles({
    fileType: fileTypes.images!,
  }),
  respopnseFormatter(
    async (req: Request, res: Response, next: NextFunction) => {
      const key: string = await userService.upadteImage({
        user: req.user!,
        file: req.file!,
      });
      return {
        msg: "Image uploaded",
        data: { key },
      };
    },
  ),
);

userRouter.patch(
  "/preSignedImage",
  authMiddleware,
  respopnseFormatter(
    async (req: Request, res: Response, next: NextFunction) => {
      const key: string = await userService.preSignedupadteImage({
        user: req.user!,
        data: req.body,
      });
      return {
        msg: "URL created",
        data: { key },
      };
    },
  ),
);

userRouter.patch(
  "/coverImages",
  authMiddleware,
  multerLocal({
    fileType: fileTypes.images!,
    customPath: "profile",
  }).array("images"),
  processFiles({
    fileType: fileTypes.images!,
  }),
  respopnseFormatter(
    async (req: Request, res: Response, next: NextFunction) => {
      const keys: string[] = await userService.updloadCoverImages({
        user: req.user!,
        files: req.files! as IFile[],
      });
      return {
        msg: "Image uploaded",
        data: { keys },
      };
    },
  ),
);

userRouter.post(
  "/largImage",
  authMiddleware,
  multerLocal({
    fileType: fileTypes.images!,
    customPath: "profile",
  }).single("image"),
  processFiles({
    fileType: fileTypes.images!,
  }),
  respopnseFormatter(
    async (req: Request, res: Response, next: NextFunction) => {
      const data = await userService.updloadLargImage({
        user: req.user!,
        file: req.file!,
      });
      return {
        msg: "Image uploaded",
        data,
      };
    },
  ),
);

userRouter.post(
  "/follow/:userId",
  authMiddleware,
  validator(getUserSchema),
  respopnseFormatter(
    async (req: Request, res: Response, next: NextFunction) => {
      const result = await userService.followUser({
        currentUser: req.user!,
        targetUserId: req.params.userId as string,
      });
      return {
        msg: result,
        status: 200,
        data: null,
      };
    },
  ),
);

userRouter.post(
  "/unfollow/:userId",
  authMiddleware,
  validator(getUserSchema),
  respopnseFormatter(
    async (req: Request, res: Response, next: NextFunction) => {
      const result = await userService.unfollowUser({
        currentUser: req.user!,
        targetUserId: req.params.userId as string,
      });
      return {
        msg: result,
        status: 200,
        data: null,
      };
    },
  ),
);

userRouter.get(
  "/pendingRequest",
  authMiddleware,
  respopnseFormatter(async (req: Request) => {
    const result = await userService.getPendingRequest(req.user!);
    return {
      msg: "Pending requests fetched",
      status: 200,
      data: result,
    };
  }),
);

// ----------------------------------------------------------
userRouter.get(
  "/getFriendRequest",
  authMiddleware,
  validator(getSendFriendRequestSchema),
  respopnseFormatter(async (req: Request) => {
    const result = await userService.getFriendRequest({
      user: req.user! as HUser,
      page: req.validate.query.page as string,
      limit: req.validate.query.limit as string,
    });
    return {
      msg: "Pending requests fetched",
      status: 200,
      data: result,
    };
  }),
);
// ----------------------------------------------------------

userRouter.post(
  "/pendingRequest/:userId",
  authMiddleware,
  validator(handlePendingRequestSchema),
  respopnseFormatter(async (req: Request) => {
    const result = await userService.handlePendingRequest({
      currentUser: req.user!,
      requesterId: req.validate.params.userId,
      status: req.validate.body.status,
      followBack: req.validate.body.followBack,
    });
    return {
      msg: result.msg,
      status: 200,
      data: { followBack: result.followBack },
    };
  }),
);

userRouter.post(
  "/block/:userId",
  authMiddleware,
  validator(getUserSchema),
  respopnseFormatter(async (req: Request) => {
    const result = await userService.blockUser({
      currentUser: req.user!,
      targetUserId: req.validate.params.userId,
    });
    return { msg: result, status: 200, data: null };
  }),
);

userRouter.post(
  "/unblock/:userId",
  authMiddleware,
  validator(getUserSchema),
  respopnseFormatter(async (req: Request) => {
    const result = await userService.unblockUser({
      currentUser: req.user!,
      targetUserId: req.validate.params.userId,
    });
    return { msg: result, status: 200, data: null };
  }),
);

userRouter.post(
  "friendRequest/:receiverId",
  authMiddleware,
  validator(sendFriendRequestSchema),
  respopnseFormatter(async (req: Request) => {
    const result = await userService.sendFriendrequest({
      user: req.user as HUser,
      receiverId: req.validate.params,
    });
    return {
      msg: "Friend request sent",
      status: 200,
      data: null,
    };
  }),
);
