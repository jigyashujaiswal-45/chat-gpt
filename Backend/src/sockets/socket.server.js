const { Server } = require("socket.io");
const { parseCookie } = require("cookie");
const jwt = require("jsonwebtoken");
const userModel = require("../models/user.model");
const chatModel = require("../models/chat.model");
const aiService = require("../services/ai.service");
const messageModel = require("../models/message.model");
const { createMemory, queryMemory } = require("../services/vector.service");

function initSocketServer(httpServer) {
    const io = new Server(httpServer, {});

    io.use(async (socket, next) => {
        const cookies = parseCookie(socket.handshake.headers?.cookie || "");
        if (!cookies.token) {
            return next(new Error("Authentication error: No token provided"));
        }

        try {
            const decoded = jwt.verify(cookies.token, process.env.JWT_SECRET);
            const user = await userModel.findById(decoded.id);
            if (!user) {
                return next(new Error("Authentication error: User not found"));
            }
            socket.user = user;
            return next();
        } catch (err) {
            return next(new Error("Authentication error: Invalid token"));
        }
    })

    io.on("connection", (socket) => {
        socket.on("ai-message", async (messagePayload) => {
            try {
                const content = typeof messagePayload?.content === "string"
                    ? messagePayload.content.trim()
                    : "";
                const chatId = messagePayload?.chat;

                if (!content || content.length > 8000 || !chatId) {
                    socket.emit("ai-error", {
                        chat: chatId,
                        message: "A chat and a message of 1–8000 characters are required."
                    });
                    return;
                }

                const chat = await chatModel.findOne({
                    _id: chatId,
                    user: socket.user._id
                });
                if (!chat) {
                    socket.emit("ai-error", {
                        chat: chatId,
                        message: "Chat not found."
                    });
                    return;
                }

                const message = await messageModel.create({
                    chat: chat._id,
                    user: socket.user._id,
                    content,
                    role: "user"
                });
                const vectors = await aiService.generateVector(content);
                const userId = String(socket.user._id);
                const savedChatId = String(chat._id);

                await createMemory({
                    vectors,
                    messageId: String(message._id),
                    metadata: {
                        chat: savedChatId,
                        user: userId,
                        text: content
                    }
                });

                const [memory, chatHistory] = await Promise.all([
                    queryMemory({
                        queryVector: vectors,
                        limit: 3,
                        metadata: { user: userId }
                    }),
                    messageModel.find({ chat: chat._id })
                        .sort({ createdAt: -1 })
                        .limit(4)
                        .lean()
                        .then((messages) => messages.reverse())
                ]);

                const shortTermMemory = chatHistory.map((item) => ({
                    role: item.role,
                    parts: [{ text: item.content }]
                }));
                const longTermMemory = [{
                    role: "user",
                    parts: [{
                        text: `Relevant messages from previous conversations:\n${memory
                            .map((item) => item.metadata?.text)
                            .filter(Boolean)
                            .join("\n")}`
                    }]
                }];

                const response = await aiService.generateResponse([
                    ...longTermMemory,
                    ...shortTermMemory
                ]);
                if (typeof response !== "string" || !response.trim()) {
                    throw new Error("AI service returned an empty response.");
                }

                const responseMessage = await messageModel.create({
                    chat: chat._id,
                    user: socket.user._id,
                    content: response,
                    role: "model"
                });
                const responseVectors = await aiService.generateVector(response);

                await createMemory({
                    vectors: responseVectors,
                    messageId: String(responseMessage._id),
                    metadata: {
                        chat: savedChatId,
                        user: userId,
                        text: response
                    }
                });

                socket.emit("ai-response", {
                    content: response,
                    chat: savedChatId
                });
            } catch (error) {
                console.error("AI message processing failed:", error);
                socket.emit("ai-error", {
                    chat: messagePayload?.chat,
                    message: "Unable to process this message. Please try again."
                });
            }
        })
    })
}

module.exports = initSocketServer;
