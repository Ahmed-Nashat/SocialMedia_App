import { createHandler } from "graphql-http/lib/use/express";
import { resolve } from "path";
import cors from "cors";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import * as routers from "./modules/index.js";
import { errorHandler } from "./common/middleware/index.js";
import { dbConnection, userModel, type HUser } from "./database/index.js";
import { s3Service } from "./common/services/s3.service.js";
import { pipeline } from "stream";
import { promisify } from "util";
import { schema } from "./gql/schema.gql.js";
import { realTimeGateWay } from "./modules/realtime/realtime.gateway.js";
import type { Types } from "mongoose";

// convert any function into async function
const s3Get = promisify(pipeline);
const app = express();
app.use(express.json(), cors());
await dbConnection();

app.use("/upload", express.static(resolve("uploads")));
app.use("/auth", routers.authRouter);
app.use("/user", routers.userRouter);
app.use("/post", routers.postRouter);
app.use("/like", routers.likesRouter);
app.use("/notifications", routers.notificationRouter);
app.use("/chat", routers.chatRouter);

app.use(
  "/graphql",
  createHandler({
    schema,
    // its value must be an object
    // this used to return the req
    context: (req) => {
      return { req };
    },
  }),
);

app.get("/", async (req: Request, res: Response) => {
  // uniDirection connection between the backend and the frontend
  // res.setHeader("Content-Type", "text/event-stream");
  // res.setHeader("Cache-Control", "no-cache");
  // res.setHeader("Connection", "keep-alive");
  // setInterval(() => {
  //   res.write(`data: ${JSON.stringify({ name: "Ahmed" })}\n`);
  // }, 1000);
  // ----------------------- INJECT FRIENDS TO EACH USER -----------------------
  // const users = await userModel.find({}, { _id: 1 });
  // for (const user of users) {
  //   await userModel.updateOne(
  //     { _id: user._id },
  //     {
  //       $addToSet: {
  //         friends: {
  //           $each: users.filter((u) => u._id !== user._id),
  //         },
  //       },
  //     },
  //   );
  // }
  // res.status(200).json({
  //   message: "hello",
  // });
});

app.get(
  // accept any number of parameters
  "/uploads/*path",
  async (req: Request, res: Response) => {
    let { download, filename } = req.query;
    const Key = (req.params.path as string[]).join("/");

    // ------------------------------- BOTH DO THE SAME ACTION -------------------------------
    if (!filename) filename = (req.params.path as string[]).pop();
    const { Body } = await s3Service.getAsset({
      Key,
    });

    // must in deployment
    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    s3Get(Body as ReadableStream, res);

    // only use if download
    // if (download == "true")
    //   res.setHeader(
    //     "content-Disposition",
    //     `attachrnent; filename="${filename}"`,
    //   );
    // connect the readableStream of the body to the writableStream of the response
    // ---------------------------------------------------------------------------------------

    // const url = await s3Service.createGetPresignedUrl({
    //   Key,
    //   download: download == "true",
    //   filename: filename as string,
    // });

    // res.status(200).json({
    //   url,
    // });
  },
);

app.use(errorHandler);
const server = app.listen(3000, () => {
  console.log(`Server running on port 3000`);
});

const io = realTimeGateWay.initIO(server);
app.set("io", io);

// io.emit => send to all active users (all connected user on the same server)
// socket.emit => send to targeted user (conatins the connection id)

// socket.broadcast.emit => send to all users expect the sender

// socket.on("disconnect") => close the disconnected user connection

// socket.to(socket.id).emit => send to targeted user and ignore the sender
// io.to(socket.id).emit => send to targeted user and the sender (send to all socketIds availiable in the server)

// socket.except(socket.id).emit => ignore the targeted user and the sender and send to the rest
// io.to(socket.id).emit => ignore the targeted user and send to the rest
