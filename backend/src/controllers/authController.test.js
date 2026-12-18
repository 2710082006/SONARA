
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import {
  register,
  login,
  refresh,
  logout,
} from "./authController.js";

vi.mock("bcryptjs", () => ({
  default: {
    hash: vi.fn(),
    compare: vi.fn(),
  },
}));

vi.mock("jsonwebtoken", () => ({
  default: {
    sign: vi.fn(),
  },
}));

vi.mock("../models/User.js", () => ({
  default: {
    findOne: vi.fn(),
    create: vi.fn(),
    updateOne: vi.fn(),
  },
}));

const createResponse = () => {
  const res = {
    status: vi.fn(),
    json: vi.fn(),
    cookie: vi.fn(),
    clearCookie: vi.fn(),
  };

  res.status.mockReturnValue(res);
  res.json.mockReturnValue(res);
  res.cookie.mockReturnValue(res);
  res.clearCookie.mockReturnValue(res);

  return res;
};

const createUser = (overrides = {}) => ({
  _id: { toString: () => "user123" },
  username: "Test User",
  email: "test@example.com",
  role: "Listener",
  passwordHash: "hashed-password",
  refreshTokenHash: null,
  save: vi.fn().mockResolvedValue(true),
  ...overrides,
});

const createQuery = (value) => ({
  select: vi.fn().mockResolvedValue(value),
});

describe("Auth Controller", () => {
  let res;
  let originalSecret;

  beforeEach(() => {
    vi.clearAllMocks();
    res = createResponse();
    originalSecret = process.env.JWT_ACCESS_SECRET;
    process.env.JWT_ACCESS_SECRET = "test-secret";

    jwt.sign.mockReturnValue("mock-access-token");
    bcrypt.hash.mockResolvedValue("hashed-password");
    bcrypt.compare.mockResolvedValue(true);
  });

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.JWT_ACCESS_SECRET;
    } else {
      process.env.JWT_ACCESS_SECRET = originalSecret;
    }
  });

  describe("register", () => {
    const validBody = {
      username: "Test User",
      email: "TEST@example.com",
      password: "password123",
    };

    it("registers a user successfully", async () => {
      const user = createUser();
      User.findOne.mockResolvedValue(null);
      User.create.mockResolvedValue(user);

      await register({ body: validBody }, res);

      expect(User.findOne).toHaveBeenCalledWith({
        email: "test@example.com",
      });
      expect(bcrypt.hash).toHaveBeenCalledWith("password123", 12);
      expect(User.create).toHaveBeenCalledWith({
        username: "Test User",
        email: "test@example.com",
        passwordHash: "hashed-password",
        role: "Listener",
      });
      expect(user.save).toHaveBeenCalled();
      expect(res.cookie).toHaveBeenCalledWith(
        "sonara_refresh_token",
        expect.any(String),
        expect.objectContaining({
          httpOnly: true,
          sameSite: "strict",
        })
      );
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          accessToken: "mock-access-token",
        })
      );
      expect(user.refreshTokenHash).toMatch(/^[a-f0-9]{64}$/);
    });

    it.each([
      ["short username", "ab"],
      ["long username", "a".repeat(31)],
      ["invalid username characters", "Test@User"],
      ["empty username", ""],
      ["non-string username", 123],
    ])("rejects %s", async (_, username) => {
      await register({
        body: { ...validBody, username },
      }, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(User.findOne).not.toHaveBeenCalled();
    });

    it.each([
      ["invalid email", "invalid-email"],
      ["empty email", ""],
      ["email with spaces", "test @example.com"],
      ["non-string email", 123],
    ])("rejects %s", async (_, email) => {
      await register({
        body: { ...validBody, email },
      }, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(User.findOne).not.toHaveBeenCalled();
    });

    it.each([
      ["short password", "1234567"],
      ["long password", "a".repeat(73)],
      ["empty password", ""],
      ["non-string password", 123],
      ["missing password", undefined],
    ])("rejects %s", async (_, password) => {
      await register({
        body: { ...validBody, password },
      }, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(User.findOne).not.toHaveBeenCalled();
    });

    it("rejects duplicate email", async () => {
      User.findOne.mockResolvedValue(createUser());

      await register({ body: validBody }, res);

      expect(res.status).toHaveBeenCalledWith(409);
      expect(User.create).not.toHaveBeenCalled();
    });

    it("handles duplicate key database error", async () => {
      User.findOne.mockResolvedValue(null);
      User.create.mockRejectedValue({ code: 11000 });

      await register({ body: validBody }, res);

      expect(res.status).toHaveBeenCalledWith(409);
    });

    it("handles database errors", async () => {
      User.findOne.mockRejectedValue(new Error("Database error"));

      await register({ body: validBody }, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });

    it("handles missing JWT secret", async () => {
      const user = createUser();
      User.findOne.mockResolvedValue(null);
      User.create.mockResolvedValue(user);
      delete process.env.JWT_ACCESS_SECRET;

      await register({ body: validBody }, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });

    it("handles user save errors", async () => {
      const user = createUser({
        save: vi.fn().mockRejectedValue(new Error("Save failed")),
      });
      User.findOne.mockResolvedValue(null);
      User.create.mockResolvedValue(user);

      await register({ body: validBody }, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe("login", () => {
    it("logs in successfully", async () => {
      const user = createUser();
      User.findOne.mockReturnValue(createQuery(user));

      await login({
        body: {
          email: " TEST@EXAMPLE.COM ",
          password: "password123",
        },
      }, res);

      expect(User.findOne).toHaveBeenCalledWith({
        email: "test@example.com",
      });
      expect(bcrypt.compare).toHaveBeenCalledWith(
        "password123",
        "hashed-password"
      );
      expect(user.save).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.cookie).toHaveBeenCalled();
    });

    it("rejects missing email", async () => {
      await login({
        body: { password: "password123" },
      }, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("rejects missing password", async () => {
      await login({
        body: { email: "test@example.com" },
      }, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("rejects non-string password", async () => {
      await login({
        body: { email: "test@example.com", password: 123 },
      }, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("rejects unknown user", async () => {
      User.findOne.mockReturnValue(createQuery(null));

      await login({
        body: {
          email: "test@example.com",
          password: "password123",
        },
      }, res);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it("rejects incorrect password", async () => {
      User.findOne.mockReturnValue(createQuery(createUser()));
      bcrypt.compare.mockResolvedValue(false);

      await login({
        body: {
          email: "test@example.com",
          password: "wrong-password",
        },
      }, res);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it("handles database errors", async () => {
      User.findOne.mockImplementation(() => {
        throw new Error("Database error");
      });

      await login({
        body: {
          email: "test@example.com",
          password: "password123",
        },
      }, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });

    it("handles missing JWT secret", async () => {
      User.findOne.mockReturnValue(createQuery(createUser()));
      delete process.env.JWT_ACCESS_SECRET;

      await login({
        body: {
          email: "test@example.com",
          password: "password123",
        },
      }, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe("refresh", () => {
    it("rejects missing refresh token", async () => {
      await refresh({ cookies: {} }, res);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(User.findOne).not.toHaveBeenCalled();
    });

    it("rejects invalid refresh token and clears cookie", async () => {
      User.findOne.mockReturnValue(createQuery(null));

      await refresh({
        cookies: { sonara_refresh_token: "invalid-token" },
      }, res);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.clearCookie).toHaveBeenCalledWith(
        "sonara_refresh_token",
        expect.objectContaining({
          httpOnly: true,
          sameSite: "strict",
        })
      );
    });

    it("refreshes access token and rotates refresh token", async () => {
      const user = createUser();
      User.findOne.mockReturnValue(createQuery(user));

      await refresh({
        cookies: { sonara_refresh_token: "old-refresh-token" },
      }, res);

      expect(User.findOne).toHaveBeenCalledWith({
        refreshTokenHash: expect.any(String),
      });
      expect(user.save).toHaveBeenCalled();
      expect(user.refreshTokenHash).toMatch(/^[a-f0-9]{64}$/);
      expect(res.cookie).toHaveBeenCalledWith(
        "sonara_refresh_token",
        expect.any(String),
        expect.any(Object)
      );
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("handles database errors", async () => {
      User.findOne.mockImplementation(() => {
        throw new Error("Database error");
      });

      await refresh({
        cookies: { sonara_refresh_token: "refresh-token" },
      }, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });

    it("handles user save errors", async () => {
      const user = createUser({
        save: vi.fn().mockRejectedValue(new Error("Save failed")),
      });
      User.findOne.mockReturnValue(createQuery(user));

      await refresh({
        cookies: { sonara_refresh_token: "refresh-token" },
      }, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });

    it("handles missing JWT secret", async () => {
      const user = createUser();
      User.findOne.mockReturnValue(createQuery(user));
      delete process.env.JWT_ACCESS_SECRET;

      await refresh({
        cookies: { sonara_refresh_token: "refresh-token" },
      }, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe("logout", () => {
    it("logs out and removes refresh token hash", async () => {
      User.updateOne.mockResolvedValue({ modifiedCount: 1 });

      await logout({
        cookies: { sonara_refresh_token: "refresh-token" },
      }, res);

      expect(User.updateOne).toHaveBeenCalledWith(
        { refreshTokenHash: expect.any(String) },
        { $unset: { refreshTokenHash: 1 } }
      );
      expect(res.clearCookie).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("logs out when refresh token is missing", async () => {
      await logout({ cookies: {} }, res);

      expect(User.updateOne).not.toHaveBeenCalled();
      expect(res.clearCookie).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("handles database errors", async () => {
      User.updateOne.mockRejectedValue(new Error("Database error"));

      await logout({
        cookies: { sonara_refresh_token: "refresh-token" },
      }, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });
});
