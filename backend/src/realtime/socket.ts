
import { Server } from "socket.io";
import { Server as HttpServer } from "http";
import { socketAuthMiddleware } from "../middleware/socketAuthMiddleware";

let io: Server | null = null;

export function initializeSocket(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.FRONTEND_URL || "http://localhost:3000",
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  // Verify JWT before allowing a socket connection.
  io.use(socketAuthMiddleware);

  io.on("connection", async (socket) => {
    const auth = socket.data.auth;

    if (!auth) {
      socket.disconnect(true);
      return;
    }

    // Organization-specific private room.
    const organizationRoom = `organization:${auth.organizationId}`;

    // Membership-specific private notification room.
    const membershipRoom = `membership:${auth.membershipId}`;

    await socket.join([organizationRoom, membershipRoom]);

    console.log(
      `Socket connected: ${socket.id} | Organization: ${auth.organizationId}`
    );

    socket.on("disconnect", (reason) => {
      console.log(`Socket disconnected: ${socket.id} | ${reason}`);
    });
  });

  console.log("WorkSphere Socket.IO initialized.");

  return io;
}

export function getIO(): Server {
  if (!io) {
    throw new Error("Socket.IO has not been initialized.");
  }

  return io;
}
