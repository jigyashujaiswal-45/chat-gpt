const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');


/*Routes */
const authRoutes = require('./routes/auth.routes');
const chatRoutes = require('./routes/chat.routes');


const app = express();



//using middlewares
app.use(cors({
    origin:"https://chat-gpt-lvd0.onrender.com",
    credentials:true
}))
app.use(express.json());
app.use(cookieParser());


//using routes
app.use('/api/chat', chatRoutes);
app.use('/api/auth', authRoutes);

module.exports = app;