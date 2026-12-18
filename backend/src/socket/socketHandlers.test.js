
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { io as ioClient } from "socket.io-client";
import jwt from "jsonwebtoken";

vi.mock("../models/User.js", () => ({
  default: {
    findById: vi.fn(),
  },
}));

vi.mock("../models/Lounge.js", () => ({
  default: {
    findById: vi.fn(),
  },
}));

vi.mock("../models/LoungeMessage.js", () => ({
  default: {
    create: vi.fn(),
  },
}));

import User from "../models/User.js";
import Lounge from "../models/Lounge.js";
import LoungeMessage from "../models/LoungeMessage.js";
import { registerSocketHandlers } from "./socketHandlers.js";

const JWT_SECRET = "socket-test-secret";
const USER_ID = "507f1f77bcf86cd799439011";
const OTHER_USER_ID = "507f1f77bcf86cd799439012";
const LOUNGE_ID = "507f1f77bcf86cd799439013";

let httpServer;
let io;
let serverUrl;
let clients;

function createToken(userId = USER_ID) {
  return jwt.sign({ sub: userId }, JWT_SECRET, {
    expiresIn: "1h",
  });
}


function createLounge(participantIds = [USER_ID]) {
  return {
    _id: LOUNGE_ID,
    status: "active",
    participants: participantIds.map((userId, index) => ({
      userId,
      role: index === 0 ? "Host" : "Listener",
      joinedAt: new Date(),
    })),
  };
}


function mockLounge(lounge) {
  Lounge.findById.mockImplementation(() => ({
    select: vi.fn().mockResolvedValue(lounge),
  }));
}


function mockUser(userId = USER_ID) {
  User.findById.mockImplementation((id) => ({
    select: vi.fn().mockResolvedValue({
      _id: id || userId,
      id: String(id || userId),
      username: id === OTHER_USER_ID ? "OtherUser" : "TestUser",
      email: "test@example.com",
      role: "Listener",
    }),
  }));
}


function connectClient(token) {
  return new Promise((resolve, reject) => {
    const socket = ioClient(serverUrl, {
      auth: token ? { token } : {},
      transports: ["websocket"],
      reconnection: false,
      forceNew: true,
    });

    clients.push(socket);

    const timeout = setTimeout(() => {
      socket.disconnect();
      reject(new Error("Socket connection timed out"));
    }, 3000);

    socket.once("connect", () => {
      clearTimeout(timeout);
      resolve(socket);
    });

    socket.once("connect_error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });
}

function emitWithAck(socket, event, payload) {
  return new Promise((resolve) => {
    socket.emit(event, payload, resolve);
  });
}

function waitForEvent(socket, event) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error(`Timed out waiting for ${event}`));
    }, 3000);

    socket.once(event, (data) => {
      clearTimeout(timeout);
      resolve(data);
    });
  });
}

describe("Socket.IO integration tests", () => {
  beforeEach(async () => {
    vi.clearAllMocks();

    process.env.JWT_ACCESS_SECRET = JWT_SECRET;

    clients = [];

    httpServer = createServer();
    io = new Server(httpServer, {
      cors: {
        origin: "*",
      },
    });

    registerSocketHandlers(io);

    await new Promise((resolve) => {
      httpServer.listen(0, "127.0.0.1", resolve);
    });

    const address = httpServer.address();
    serverUrl = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    clients.forEach((client) => {
      if (client.connected) {
        client.disconnect();
      }
    });

    await new Promise((resolve) => {
      io.close(resolve);
    });
  });

  it("should reject connection without JWT token", async () => {
    await expect(connectClient()).rejects.toThrow();
  });

  it("should reject connection with invalid JWT token", async () => {
    await expect(connectClient("invalid-token")).rejects.toThrow();
  });

  it("should reject connection when user does not exist", async () => {
    User.findById.mockImplementation(() => ({
      select: vi.fn().mockResolvedValue(null),
    }));

    await expect(connectClient(createToken())).rejects.toThrow();
  });

  it("should connect successfully with valid JWT", async () => {
    mockUser();

    const socket = await connectClient(createToken());

    expect(socket.connected).toBe(true);
    expect(User.findById).toHaveBeenCalled();
  });

  it("should allow a lounge participant to join", async () => {
    mockUser();
    mockLounge(createLounge());

    const socket = await connectClient(createToken());

    const presencePromise = waitForEvent(
      socket,
      "lounge.presence.update"
    );

    const response = await emitWithAck(
      socket,
      "lounge:join",
      LOUNGE_ID
    );

    expect(response.success).toBe(true);

    const presence = await presencePromise;

    expect(presence.loungeId).toBe(LOUNGE_ID);
    expect(presence.onlineCount).toBe(1);
  });

  it("should reject a non-participant from joining a lounge", async () => {
    mockUser();
    mockLounge(createLounge([OTHER_USER_ID]));

    const socket = await connectClient(createToken());

    const response = await emitWithAck(
      socket,
      "lounge:join",
      LOUNGE_ID
    );

    expect(response.success).toBe(false);
    expect(response.message).toBe(
      "Join the lounge through the API first."
    );
  });

  it("should reject an invalid lounge ID", async () => {
    mockUser();

    const socket = await connectClient(createToken());

    const response = await emitWithAck(
      socket,
      "lounge:join",
      "invalid-id"
    );

    expect(response.success).toBe(false);
  });

  it("should reject chat messages containing only whitespace", async () => {
    mockUser();

    const socket = await connectClient(createToken());

    const response = await emitWithAck(
      socket,
      "lounge:chat:send",
      {
        loungeId: LOUNGE_ID,
        message: "   ",
      }
    );

    expect(response.success).toBe(false);
    expect(LoungeMessage.create).not.toHaveBeenCalled();
  });

  it("should reject chat messages longer than 1000 characters", async () => {
    mockUser();

    const socket = await connectClient(createToken());

    const response = await emitWithAck(
      socket,
      "lounge:chat:send",
      {
        loungeId: LOUNGE_ID,
        message: "a".repeat(1001),
      }
    );

    expect(response.success).toBe(false);
    expect(LoungeMessage.create).not.toHaveBeenCalled();
  });

  it("should save and broadcast a valid chat message", async () => {
    mockUser();
    mockLounge(createLounge());

    const savedMessage = {
      _id: "message-123",
      loungeId: LOUNGE_ID,
      senderId: USER_ID,
      senderName: "TestUser",
      message: "Hello SONARA!",
      createdAt: new Date(),
    };

    LoungeMessage.create.mockResolvedValue(savedMessage);

    const socket = await connectClient(createToken());

    const messagePromise = waitForEvent(
      socket,
      "lounge.chat.message"
    );

    const response = await emitWithAck(
      socket,
      "lounge:chat:send",
      {
        loungeId: LOUNGE_ID,
        message: "  Hello SONARA!  ",
      }
    );

    expect(response.success).toBe(true);
    expect(LoungeMessage.create).toHaveBeenCalled();

    const broadcastMessage = await messagePromise;

    expect(broadcastMessage.message).toBe("Hello SONARA!");
  });

  it("should reject chat from a non-participant", async () => {
    mockUser();
    mockLounge(createLounge([OTHER_USER_ID]));

    const socket = await connectClient(createToken());

    const response = await emitWithAck(
      socket,
      "lounge:chat:send",
      {
        loungeId: LOUNGE_ID,
        message: "Hello!",
      }
    );

    expect(response.success).toBe(false);
    expect(LoungeMessage.create).not.toHaveBeenCalled();
  });

 
it("should allow a participant to leave a lounge", async () => {
  mockUser();
  mockLounge(createLounge([USER_ID, OTHER_USER_ID]));

  const firstSocket = await connectClient(createToken(USER_ID));
  const observerSocket = await connectClient(
    createToken(OTHER_USER_ID)
  );

  await emitWithAck(firstSocket, "lounge:join", LOUNGE_ID);
  await emitWithAck(observerSocket, "lounge:join", LOUNGE_ID);

  const presencePromise = waitForEvent(
    observerSocket,
    "lounge.presence.update"
  );

  firstSocket.emit("lounge:leave", LOUNGE_ID);

  const presence = await presencePromise;

  expect(presence.loungeId).toBe(LOUNGE_ID);
  expect(presence.onlineCount).toBe(1);
  expect(presence.participants).toHaveLength(1);
});


  it("should update presence when a participant disconnects", async () => {
    mockUser();

    const lounge = createLounge([USER_ID, OTHER_USER_ID]);
    mockLounge(lounge);

 User.findById.mockImplementation((id) => ({
  select: vi.fn().mockResolvedValue({
    _id: id,
    id: String(id),
    username: id === OTHER_USER_ID ? "OtherUser" : "TestUser",
    email: "test@example.com",
    role: "Listener",
  }),
}));
    const firstSocket = await connectClient(createToken(USER_ID));
    const secondSocket = await connectClient(
      createToken(OTHER_USER_ID)
    );

    await emitWithAck(firstSocket, "lounge:join", LOUNGE_ID);
    await emitWithAck(secondSocket, "lounge:join", LOUNGE_ID);

    const presencePromise = waitForEvent(
      secondSocket,
      "lounge.presence.update"
    );

    firstSocket.disconnect();

    const presence = await presencePromise;

    expect(presence.onlineCount).toBe(1);
    expect(presence.participants).toHaveLength(1);
  });

  it("should reject connection when JWT secret is missing", async () => {
    delete process.env.JWT_ACCESS_SECRET;

    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    await expect(connectClient(createToken())).rejects.toThrow(
      "Server authentication is not configured."
    );

    expect(consoleSpy).toHaveBeenCalledWith(
      "JWT_ACCESS_SECRET is missing."
    );

    consoleSpy.mockRestore();
  });

  it("should reject connection with expired JWT", async () => {
    const expiredToken = jwt.sign(
      { sub: USER_ID },
      JWT_SECRET,
      { expiresIn: -1 }
    );

    await expect(connectClient(expiredToken)).rejects.toThrow(
      "Invalid or expired access token."
    );
  });

  it("should reject JWT without subject", async () => {
    const token = jwt.sign(
      { username: "TestUser" },
      JWT_SECRET
    );

    await expect(connectClient(token)).rejects.toThrow(
      "Invalid access token."
    );
  });

  it("should handle database error during authentication", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    User.findById.mockImplementation(() => ({
      select: vi.fn().mockRejectedValue(new Error("Database error")),
    }));

    await expect(connectClient(createToken())).rejects.toThrow(
      "Socket authentication failed."
    );

    expect(consoleSpy).toHaveBeenCalledWith(
      "Socket authentication error:",
      "Database error"
    );

    consoleSpy.mockRestore();
  });

  it("should reject joining a lounge that does not exist", async () => {
    mockUser();
    mockLounge(null);

    const socket = await connectClient(createToken());

    const response = await emitWithAck(
      socket,
      "lounge:join",
      LOUNGE_ID
    );

    expect(response.success).toBe(false);
    expect(response.message).toBe("Active lounge not found.");
  });

  it("should reject joining an inactive lounge", async () => {
    mockUser();
    mockLounge({
      ...createLounge(),
      status: "inactive",
    });

    const socket = await connectClient(createToken());

    const response = await emitWithAck(
      socket,
      "lounge:join",
      LOUNGE_ID
    );

    expect(response.success).toBe(false);
    expect(response.message).toBe("Active lounge not found.");
  });

  it("should handle database errors while joining a lounge", async () => {
    mockUser();

    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    Lounge.findById.mockImplementation(() => ({
      select: vi.fn().mockRejectedValue(new Error("Lounge database error")),
    }));

    const socket = await connectClient(createToken());

    const response = await emitWithAck(
      socket,
      "lounge:join",
      LOUNGE_ID
    );

    expect(response.success).toBe(false);
    expect(response.message).toBe("Could not join lounge room.");

    expect(consoleSpy).toHaveBeenCalledWith(
      "Lounge socket join error:",
      "Lounge database error"
    );

    consoleSpy.mockRestore();
  });

  it("should not broadcast presence again when already in lounge room", async () => {
    mockUser();
    mockLounge(createLounge());

    const socket = await connectClient(createToken());

    const firstResponse = await emitWithAck(
      socket,
      "lounge:join",
      LOUNGE_ID
    );

    expect(firstResponse.success).toBe(true);

    const presenceSpy = vi.spyOn(io, "to");

    const secondResponse = await emitWithAck(
      socket,
      "lounge:join",
      LOUNGE_ID
    );

    expect(secondResponse.success).toBe(true);
    expect(presenceSpy).not.toHaveBeenCalled();

    presenceSpy.mockRestore();
  });

  it("should reject chat with invalid lounge ID", async () => {
    mockUser();

    const socket = await connectClient(createToken());

    const response = await emitWithAck(
      socket,
      "lounge:chat:send",
      {
        loungeId: "invalid-id",
        message: "Hello!",
      }
    );

    expect(response.success).toBe(false);
    expect(response.message).toBe("Invalid lounge ID.");
  });

  it("should reject chat when lounge does not exist", async () => {
    mockUser();
    mockLounge(null);

    const socket = await connectClient(createToken());

    const response = await emitWithAck(
      socket,
      "lounge:chat:send",
      {
        loungeId: LOUNGE_ID,
        message: "Hello!",
      }
    );

    expect(response.success).toBe(false);
    expect(response.message).toBe("This lounge is no longer active.");
  });

  it("should reject chat when lounge is inactive", async () => {
    mockUser();
    mockLounge({
      ...createLounge(),
      status: "inactive",
    });

    const socket = await connectClient(createToken());

    const response = await emitWithAck(
      socket,
      "lounge:chat:send",
      {
        loungeId: LOUNGE_ID,
        message: "Hello!",
      }
    );

    expect(response.success).toBe(false);
  });

  it("should handle chat database save failure", async () => {
    mockUser();
    mockLounge(createLounge());

    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    LoungeMessage.create.mockRejectedValue(
      new Error("Message database error")
    );

    const socket = await connectClient(createToken());

    const response = await emitWithAck(
      socket,
      "lounge:chat:send",
      {
        loungeId: LOUNGE_ID,
        message: "Hello!",
      }
    );

    expect(response.success).toBe(false);
    expect(response.message).toBe("Could not send your message.");

    expect(consoleSpy).toHaveBeenCalledWith(
      "Lounge chat send error:",
      "Message database error"
    );

    consoleSpy.mockRestore();
  });

  it("should ignore invalid lounge ID while leaving", async () => {
    mockUser();

    const socket = await connectClient(createToken());

    expect(() => {
      socket.emit("lounge:leave", "invalid-id");
    }).not.toThrow();
  });

  it("should handle presence broadcast failure during disconnect", async () => {
    mockUser();
    mockLounge(createLounge());

    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const socket = await connectClient(createToken());

    await emitWithAck(socket, "lounge:join", LOUNGE_ID);

    const originalBroadcast = io.in.bind(io);

    vi.spyOn(io, "in").mockImplementation(() => ({
      fetchSockets: vi.fn().mockRejectedValue(
        new Error("Presence failure")
      ),
    }));

    socket.disconnect();

    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(consoleSpy).toHaveBeenCalledWith(
      "Lounge disconnect presence error:",
      "Presence failure"
    );

    io.in.mockRestore();
    consoleSpy.mockRestore();
  });


});
