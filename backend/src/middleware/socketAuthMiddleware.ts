
import { Socket } from "socket.io";
import jwt from "jsonwebtoken";
import { AuthPayload } from "./authMiddleware";

const JWT_ISSUER = "worksphere-api";
const JWT_AUDIENCE = "worksphere-client";

export interface AuthenticatedSocket extends Socket {
  auth: AuthPayload;
}

export function socketAuthMiddleware(
  socket: Socket,
  next: (err?: Error) => void
): void {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    return next(new Error("Authentication configuration error."));
  }

  const token = socket.handshake.auth?.token;

  if (typeof token !== "string" || !token.trim()) {
    return next(new Error("Authentication token is required."));
  }

  try {
    const decoded = jwt.verify(token, secret, {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      algorithms: ["HS256"],
    });

    if (
      typeof decoded === "string" ||
      typeof decoded.sub !== "string" ||
      typeof decoded.organizationId !== "string" ||
      typeof decoded.membershipId !== "string" ||
      typeof decoded.role !== "string"
    ) {
      return next(new Error("Invalid authentication token."));
    }

    socket.data.auth = {
      userId: decoded.sub,
      organizationId: decoded.organizationId,
      membershipId: decoded.membershipId,
      role: decoded.role,
    };

    next();
  } catch {
    next(new Error("Invalid or expired authentication token."));
  }
}
