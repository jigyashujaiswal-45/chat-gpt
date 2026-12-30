
const chatModel = require('../models/chat.model');

async function createChat(req, res) {
    try {
        const { title } = req.body;
        const user = req.user;

        if (!title) {
            return res.status(400).json({
                message: 'Title is required'
            });
        }

        const chat = await chatModel.create({
            user: user._id,
            title
        });

        return res.status(201).json({
            message: 'Chat created successfully',
            chat: {
                _id: chat._id,
                title: chat.title,
                lastActivity: chat.lastActivity,
                user: chat.user
            }
        });
    } catch (error) {
        console.error('Create chat error:', error);

        return res.status(500).json({
            message: 'Failed to create chat'
        });
    }
}

module.exports = { createChat };
