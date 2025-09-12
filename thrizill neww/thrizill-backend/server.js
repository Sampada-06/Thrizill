const express = require('express');

const mongoose = require('mongoose');

const http = require('http');

const { Server } = require("socket.io");

const jwt = require('jsonwebtoken');

require('dotenv').config();



const User = require('./models/User');

const Whisper = require('./models/Whisper');



const app = express();

const server = http.createServer(app);

const io = new Server(server, {

    cors: { origin: "*" }

});



app.use(express.json());

app.use(express.static('public'));



mongoose.connect(process.env.MONGO_URI)

    .then(() => console.log('Successfully connected to MongoDB!'))

    .catch((err) => console.error('Error connecting to MongoDB:', err.message));



const userSocketMap = {};

const onlineUsers = {};



io.on('connection', (socket) => {

    console.log(`A user connected with socket ID: ${socket.id}`);



    socket.on('authenticate', async (token) => {

        if (!token) return;

        try {

            const decoded = jwt.verify(token, process.env.JWT_SECRET);

            const userId = decoded.user.id;

            userSocketMap[userId] = socket.id;

            socket.userId = userId;



            const user = await User.findById(userId).select('username currentMatch');

            if (user) {

                onlineUsers[userId] = user.username;

                console.log(`User ${user.username} (${userId}) authenticated with socket ${socket.id}`);

                socket.emit('authenticated', { currentMatch: user.currentMatch });

            }

        } catch (err) {

            console.log("Authentication error");

        }

    });



    socket.on('SEND_WHISPER', async (data) => {

        if (!socket.userId) return;



        try {

            const sender = await User.findById(socket.userId);

            if (sender.currentMatch) {

                socket.emit('ACTION_FAILED', { message: "You are already in a connection." });

                return;

            }



            const today = new Date();

            const senderBirthDate = new Date(sender.dateOfBirth);

            const senderAge = today.getFullYear() - senderBirthDate.getFullYear();

           

            const maxAge = senderAge + 5;

            const minAge = senderAge - 5;



            const minBirthDate = new Date();

            minBirthDate.setFullYear(today.getFullYear() - maxAge);

            const maxBirthDate = new Date();

            maxBirthDate.setFullYear(today.getFullYear() - minAge);

           

            const maxDistance = 10000;

            const targetGender = sender.gender === 'male' ? 'female' : 'male';

            const senderInterests = sender.interests.map(i => i.toLowerCase().trim());

            const senderInterestSet = new Set(senderInterests);

           

            const potentialRecipients = await User.find({

                _id: { $ne: socket.userId },

                currentMatch: null,          

                gender: targetGender,

                dateOfBirth: { $gte: minBirthDate, $lte: maxBirthDate },

                lastKnownLocation: {

                    $near: {

                        $geometry: {

                            type: "Point",

                            coordinates: data.coordinates

                        },

                        $maxDistance: maxDistance

                    }

                }

            });



            if (potentialRecipients.length === 0) {

                socket.emit('ACTION_FAILED', { message: 'No one matching your profile is available nearby. Try again later.' });

                return;

            }



            let recipient = null;



            for (const potential of potentialRecipients) {

                const potentialInterests = potential.interests.map(i => i.toLowerCase().trim());

                if (senderInterests.length === potentialInterests.length && senderInterests.every(interest => potentialInterests.includes(interest))) {

                    recipient = potential;

                    break;

                }

            }



            if (!recipient) {

                let bestPartialMatch = null;

                let highestSharedCount = -1;



                for (const potential of potentialRecipients) {

                    const sharedCount = potential.interests.filter(interest => senderInterestSet.has(interest.toLowerCase().trim())).length;

                    if (sharedCount > highestSharedCount) {

                        highestSharedCount = sharedCount;

                        bestPartialMatch = potential;

                    }

                }

                if (highestSharedCount > 0) {

                    recipient = bestPartialMatch;

                }

            }



            if (!recipient) {

                recipient = potentialRecipients[0];

            }

           

            const whisper = new Whisper({

                user: socket.userId, text: data.content,

                location: { type: 'Point', coordinates: data.coordinates },

                recipient: recipient._id, status: 'matched'

            });

            await whisper.save();



            const populatedWhisper = await Whisper.findById(whisper._id).populate('user', 'username').populate('recipient', 'username');



            const recipientSocketId = userSocketMap[recipient._id];

            if (recipientSocketId) {

                io.to(recipientSocketId).emit('NEW_WHISPER', { whisper: populatedWhisper });

            }



            socket.emit('WHISPER_SENT_CONFIRMATION', { whisper: populatedWhisper });



        } catch (error) {

            console.error(error);

            socket.emit('ACTION_FAILED', { message: 'Could not send whisper.' });

        }

    });



    socket.on('ACCEPT_WHISPER', async (data) => {

        if (!socket.userId) return;

        try {

            const whisper = await Whisper.findById(data.whisperId);

            if (!whisper || whisper.recipient.toString() !== socket.userId) return;



            whisper.status = 'recipient_accepted';

            await whisper.save();



            const senderSocketId = userSocketMap[whisper.user.toString()];

            if (senderSocketId) {

                io.to(senderSocketId).emit('WHISPER_ACCEPTED', {

                    whisperId: whisper._id,

                    acceptedBy: onlineUsers[socket.userId] || 'Someone'

                });

            }

            socket.emit('CONNECTION_UPDATED', { message: 'You have accepted. Waiting for sender to confirm...' });



        } catch (error) { console.error(error); }

    });



    // --- NEW REJECT LOGIC ---

    socket.on('REJECT_WHISPER', async (data) => {

        if (!socket.userId) return;

        try {

            const whisper = await Whisper.findOne({

                _id: data.whisperId,

                recipient: socket.userId

            });



            if (!whisper) return; // Can't reject a whisper that isn't yours



            whisper.status = 'rejected';

            await whisper.save();

           

            // Optionally, you can send a confirmation back, but it's not strictly needed

            // as the frontend will handle the UI update instantly.

            console.log(`Whisper ${data.whisperId} was rejected by user ${socket.userId}`);



        } catch (error) {

            console.error('Error rejecting whisper:', error);

        }

    });

    // --- END OF NEW REJECT LOGIC ---



    socket.on('CONFIRM_CONNECTION', async (data) => {

        if (!socket.userId) return;

         try {

            const whisper = await Whisper.findById(data.whisperId).populate('user').populate('recipient');

            if (!whisper || whisper.user._id.toString() !== socket.userId) return;



            whisper.status = 'connection_active';

            await whisper.save();

           

            await User.findByIdAndUpdate(whisper.user._id, { currentMatch: whisper.recipient._id });

            await User.findByIdAndUpdate(whisper.recipient._id, { currentMatch: whisper.user._id });



            const recipientSocketId = userSocketMap[whisper.recipient._id.toString()];

            if (recipientSocketId) {

                io.to(recipientSocketId).emit('CONNECTION_CONFIRMED', { message: `Connection confirmed with ${whisper.user.username}! Continuing journey...` });

            }

            socket.emit('CONNECTION_CONFIRMED', { message: `Connection confirmed with ${whisper.recipient.username}! Continuing journey...` });



        } catch (error) { console.error(error); }

    });

   // =======================================================
// --- NEW BACKEND LOGIC FOR TAPPULSE & ECHOMAIL ---
// =======================================================

// This event will be triggered when a user sends a heartbeat
socket.on('SEND_TAPPULSE', async () => {
    // Ensure the user is authenticated and has a socket.userId
    if (!socket.userId) return;

    try {
        const sender = await User.findById(socket.userId);
        
        // Check if the sender is actually in a match
        if (sender && sender.currentMatch) {
            // Find the recipient's socket ID from our map
            const matchSocketId = userSocketMap[sender.currentMatch.toString()];
            
            // If the matched user is online, send them the event
            if (matchSocketId) {
                console.log(`Sending TapPulse from ${sender.username} to socket ${matchSocketId}`);
                io.to(matchSocketId).emit('RECEIVE_TAPPULSE', { from: sender.username });
            }
        }
    } catch (error) {
        console.error('Error sending TapPulse:', error);
    }
});

// This event will be triggered when a user sends a voice message
// For the hackathon, we are just passing the filter name, not the actual audio file.
socket.on('SEND_ECHOMAIL', async (data) => {
    // Ensure the user is authenticated
    if (!socket.userId) return;

    try {
        const sender = await User.findById(socket.userId);
        
        // Check if the sender is in a match
        if (sender && sender.currentMatch) {
            // Find the recipient's socket ID
            const matchSocketId = userSocketMap[sender.currentMatch.toString()];

            // If the matched user is online, send them the event
            if (matchSocketId) {
                console.log(`Sending EchoMail from ${sender.username} to socket ${matchSocketId}`);
                io.to(matchSocketId).emit('RECEIVE_ECHOMAIL', {
                    from: sender.username,
                    filter: data.filter // Pass along the chosen filter
                });
            }
        }
    } catch (error) {
        console.error('Error sending EchoMail:', error);
    }
});

// ===========================================
// --- END OF NEW CHAPTER 2 LOGIC ---
// ===========================================
   

    socket.on('disconnect', () => {

        console.log(`User with socket ID ${socket.id} disconnected`);

        if (socket.userId) {

            delete userSocketMap[socket.userId];

            delete onlineUsers[socket.userId];

        }

    });

});



const authRoutes = require('./routes/auth');

app.use('/api/auth', authRoutes);



const whisperRoutes = require('./routes/whispers');

app.use('/api/whispers', whisperRoutes);



const PORT = process.env.PORT || 3000;

server.listen(PORT, () => console.log(`Server is running on http://localhost:${PORT}`));