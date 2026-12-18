
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { randomBytes, createHash } from "node:crypto";

// Generate a short-lived access token.
function createAccessToken(user) {
  if (!process.env.JWT_ACCESS_SECRET) {
    throw new Error("JWT_ACCESS_SECRET is missing in .env");
  }

  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
    },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: "15m" }
  );
}

// Generate a secure refresh token.
function createRefreshToken() {
  return randomBytes(32).toString("hex");
}

// Store only the hash of the refresh token in MongoDB.
function hashRefreshToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

const refreshCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/api/v1/auth",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

const clearRefreshCookie = (res) => {
  res.clearCookie("sonara_refresh_token", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/v1/auth",
  });
};

// REGISTER
export async function register(req, res) {
  try {
    const username =
      typeof req.body.username === "string"
        ? req.body.username.trim()
        : "";

    const email =
      typeof req.body.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    const password = req.body.password;

    if (
      username.length < 3 ||
      username.length > 30 ||
      !/^[a-zA-Z0-9_ ]+$/.test(username)
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Username must be 3–30 characters and use letters, numbers, spaces, or underscores.",
      });
    }

    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid email address.",
      });
    }

    if (
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 72
    ) {
      return res.status(400).json({
        success: false,
        message: "Password must be between 8 and 72 characters.",
      });
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
      username,
      email,
      passwordHash,
      role: "Listener",
    });

    const accessToken = createAccessToken(user);
    const refreshToken = createRefreshToken();

    user.refreshTokenHash = hashRefreshToken(refreshToken);
    await user.save();

    res.cookie(
      "sonara_refresh_token",
      refreshToken,
      refreshCookieOptions
    );

    return res.status(201).json({
      success: true,
      message: "Account created successfully.",
      accessToken,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    console.error("Registration error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Registration failed.",
    });
  }
}

// LOGIN
export async function login(req, res) {
  try {
    const email =
      typeof req.body.email === "string"
        ? req.body.email.trim().toLowerCase()
        : "";

    const password = req.body.password;

    if (!email || typeof password !== "string" || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required.",
      });
    }

    const user = await User.findOne({ email }).select("+passwordHash");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const isPasswordCorrect = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!isPasswordCorrect) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const accessToken = createAccessToken(user);
    const refreshToken = createRefreshToken();

    user.refreshTokenHash = hashRefreshToken(refreshToken);
    await user.save();

    res.cookie(
      "sonara_refresh_token",
      refreshToken,
      refreshCookieOptions
    );

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      accessToken,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Login failed.",
    });
  }
}

// REFRESH ACCESS TOKEN
export async function refresh(req, res) {
  try {
    const refreshToken = req.cookies?.sonara_refresh_token;

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: "Refresh token missing. Please log in again.",
      });
    }

    const tokenHash = hashRefreshToken(refreshToken);

    const user = await User.findOne({
      refreshTokenHash: tokenHash,
    }).select("+refreshTokenHash");

    if (!user) {
      clearRefreshCookie(res);

      return res.status(401).json({
        success: false,
        message: "Invalid refresh token. Please log in again.",
      });
    }

    // Rotate the refresh token after validation.
    const newRefreshToken = createRefreshToken();

    user.refreshTokenHash = hashRefreshToken(newRefreshToken);
    await user.save();

    res.cookie(
      "sonara_refresh_token",
      newRefreshToken,
      refreshCookieOptions
    );

    const accessToken = createAccessToken(user);

    return res.status(200).json({
      success: true,
      message: "Token refreshed successfully.",
      accessToken,
    });
  } catch (error) {
    console.error("Refresh token error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Could not refresh token.",
    });
  }
}

// LOGOUT
export async function logout(req, res) {
  try {
    const refreshToken = req.cookies?.sonara_refresh_token;

    if (refreshToken) {
      const tokenHash = hashRefreshToken(refreshToken);

      await User.updateOne(
        { refreshTokenHash: tokenHash },
        { $unset: { refreshTokenHash: 1 } }
      );
    }

    clearRefreshCookie(res);

    return res.status(200).json({
      success: true,
      message: "Logged out successfully.",
    });
  } catch (error) {
    console.error("Logout error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Logout failed.",
    });
  }
}


