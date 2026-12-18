
import { describe, it, expect, vi, afterEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../controllers/authController.js", () => ({
  register: vi.fn((req, res) => res.status(201).json({ success: true })),
  login: vi.fn((req, res) => res.status(200).json({ success: true })),
  refresh: vi.fn((req, res) => res.status(200).json({ success: true })),
  logout: vi.fn((req, res) => res.status(200).json({ success: true })),
}));

vi.mock("../middleware/authMiddleware.js", () => ({
  protect: vi.fn((req, res, next) => {
    req.user = { id: "test-user", role: "Host" };
    next();
  }),
  authorizeRoles: vi.fn(() => (req, res, next) => next()),
}));

import router from "./authRoutes.js";
import {
  register,
  login,
  refresh,
  logout,
} from "../controllers/authController.js";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";

const app = express();
app.use(express.json());
app.use("/api/auth", router);

afterEach(() => vi.clearAllMocks());

describe("Auth Routes", () => {
  it("POST /register should register user", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ username: "test", email: "test@example.com" });

    expect(res.status).toBe(201);
    expect(register).toHaveBeenCalled();
  });

  it("POST /login should login user", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "test@example.com", password: "password" });

    expect(res.status).toBe(200);
    expect(login).toHaveBeenCalled();
  });

  it("POST /refresh should refresh token", async () => {
    const res = await request(app).post("/api/auth/refresh");

    expect(res.status).toBe(200);
    expect(refresh).toHaveBeenCalled();
  });

  it("POST /logout should logout user", async () => {
    const res = await request(app).post("/api/auth/logout");

    expect(res.status).toBe(200);
    expect(logout).toHaveBeenCalled();
  });

  it("GET /me should return authenticated user", async () => {
    const res = await request(app).get("/api/auth/me");

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.user.id).toBe("test-user");
    expect(protect).toHaveBeenCalled();
  });

 
it("GET /host-test should allow Host access", async () => {
  const res = await request(app).get("/api/auth/host-test");

  expect(res.status).toBe(200);
  expect(res.body.message).toBe("Host access granted.");
  expect(res.body.user.role).toBe("Host");
});

});
