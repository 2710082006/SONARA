
import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("jsonwebtoken", () => ({
  default: {
    verify: vi.fn(),
  },
}));

vi.mock("../models/User.js", () => ({
  default: {
    findById: vi.fn(),
  },
}));

import jwt from "jsonwebtoken";
import User from "../models/User.js";

import {
  protect,
  authorizeRoles,
} from "./authMiddleware.js";

function createResponse() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
}

describe("Authentication Middleware", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.JWT_ACCESS_SECRET = "test-secret";
  });

  it("rejects requests without authorization header", async () => {
    const req = { headers: {} };
    const res = createResponse();
    const next = vi.fn();

    await protect(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Access token is required.",
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects requests with an incorrect authorization format", async () => {
    const req = {
      headers: { authorization: "Basic abc123" },
    };
    const res = createResponse();
    const next = vi.fn();

    await protect(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects an empty bearer token", async () => {
    const req = {
      headers: { authorization: "Bearer " },
    };
    const res = createResponse();
    const next = vi.fn();

    await protect(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Access token is missing.",
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects invalid JWT tokens", async () => {
    jwt.verify.mockImplementation(() => {
      const error = new Error("Invalid token");
      error.name = "JsonWebTokenError";
      throw error;
    });

    const req = {
      headers: { authorization: "Bearer invalid-token" },
    };
    const res = createResponse();
    const next = vi.fn();

    await protect(req, res, next);

    expect(jwt.verify).toHaveBeenCalledWith(
      "invalid-token",
      "test-secret"
    );
    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects expired JWT tokens", async () => {
    jwt.verify.mockImplementation(() => {
      const error = new Error("Token expired");
      error.name = "TokenExpiredError";
      throw error;
    });

    const req = {
      headers: { authorization: "Bearer expired-token" },
    };
    const res = createResponse();
    const next = vi.fn();

    await protect(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects tokens that are not yet valid", async () => {
    jwt.verify.mockImplementation(() => {
      const error = new Error("Token not active");
      error.name = "NotBeforeError";
      throw error;
    });

    const req = {
      headers: { authorization: "Bearer inactive-token" },
    };
    const res = createResponse();
    const next = vi.fn();

    await protect(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects tokens when the user no longer exists", async () => {
    jwt.verify.mockReturnValue({ sub: "user123" });

    User.findById.mockReturnValue({
      select: vi.fn().mockResolvedValue(null),
    });

    const req = {
      headers: { authorization: "Bearer valid-token" },
    };
    const res = createResponse();
    const next = vi.fn();

    await protect(req, res, next);

    expect(User.findById).toHaveBeenCalledWith("user123");
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "User account not found.",
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("authenticates a valid user using the current database role", async () => {
    jwt.verify.mockReturnValue({
      sub: "user123",
      role: "Listener",
    });

    const databaseUser = {
      _id: { toString: () => "user123" },
      username: "testuser",
      email: "test@example.com",
      role: "Admin",
    };

    User.findById.mockReturnValue({
      select: vi.fn().mockResolvedValue(databaseUser),
    });

    const req = {
      headers: { authorization: "Bearer valid-token" },
    };
    const res = createResponse();
    const next = vi.fn();

    await protect(req, res, next);

    expect(req.user).toEqual({
      id: "user123",
      username: "testuser",
      email: "test@example.com",
      role: "Admin",
    });

    expect(next).toHaveBeenCalledOnce();
    expect(res.status).not.toHaveBeenCalled();
  });

  it("returns 500 when user database lookup fails", async () => {
    jwt.verify.mockReturnValue({ sub: "user123" });

    User.findById.mockReturnValue({
      select: vi.fn().mockRejectedValue(
        new Error("Database connection failed")
      ),
    });

    const req = {
      headers: { authorization: "Bearer valid-token" },
    };
    const res = createResponse();
    const next = vi.fn();

    const consoleSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      await protect(req, res, next);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Authentication failed.",
      });
      expect(next).not.toHaveBeenCalled();
    } finally {
      consoleSpy.mockRestore();
    }
  });

  it("returns 500 when JWT verification throws an unexpected error", async () => {
    jwt.verify.mockImplementation(() => {
      throw new Error("Unexpected verification failure");
    });

    const req = {
      headers: { authorization: "Bearer valid-token" },
    };
    const res = createResponse();
    const next = vi.fn();

    const consoleSpy = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});

    try {
      await protect(req, res, next);

      expect(res.status).toHaveBeenCalledWith(500);
      expect(res.json).toHaveBeenCalledWith({
        success: false,
        message: "Authentication failed.",
      });
      expect(next).not.toHaveBeenCalled();
    } finally {
      consoleSpy.mockRestore();
    }
  });

  it("uses the requested user fields when querying the database", async () => {
    jwt.verify.mockReturnValue({ sub: "user123" });

    const select = vi.fn().mockResolvedValue({
      _id: { toString: () => "user123" },
      username: "testuser",
      email: "test@example.com",
      role: "Listener",
    });

    User.findById.mockReturnValue({ select });

    const req = {
      headers: { authorization: "Bearer valid-token" },
    };
    const res = createResponse();
    const next = vi.fn();

    await protect(req, res, next);

    expect(User.findById).toHaveBeenCalledWith("user123");
    expect(select).toHaveBeenCalledWith("_id username email role");
    expect(next).toHaveBeenCalledOnce();
  });
});

describe("Role Authorization Middleware", () => {
  it("allows a user with an authorized role", () => {
    const req = {
      user: { id: "user123", role: "Admin" },
    };
    const res = createResponse();
    const next = vi.fn();

    authorizeRoles("Admin")(req, res, next);

    expect(next).toHaveBeenCalledOnce();
    expect(res.status).not.toHaveBeenCalled();
  });

  it("rejects a user with an unauthorized role", () => {
    const req = {
      user: { id: "user123", role: "Listener" },
    };
    const res = createResponse();
    const next = vi.fn();

    authorizeRoles("Admin")(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "You do not have permission to perform this action.",
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("rejects requests without an authenticated user", () => {
    const req = {};
    const res = createResponse();
    const next = vi.fn();

    authorizeRoles("Host")(req, res, next);

    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.json).toHaveBeenCalledWith({
      success: false,
      message: "Authentication required.",
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("supports multiple allowed roles", () => {
    const req = {
      user: { id: "user123", role: "Co-DJ" },
    };
    const res = createResponse();
    const next = vi.fn();

    authorizeRoles("Host", "Co-DJ")(req, res, next);

    expect(next).toHaveBeenCalledOnce();
  });

  it("rejects a user when no roles are allowed", () => {
    const req = {
      user: { id: "user123", role: "Admin" },
    };
    const res = createResponse();
    const next = vi.fn();

    authorizeRoles()(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });

  it("allows any matching role from multiple allowed roles", () => {
    const req = {
      user: { id: "user123", role: "Co-DJ" },
    };
    const res = createResponse();
    const next = vi.fn();

    authorizeRoles("Admin", "Host", "Co-DJ")(req, res, next);

    expect(next).toHaveBeenCalledOnce();
    expect(res.status).not.toHaveBeenCalled();
  });
});

