document.addEventListener('DOMContentLoaded', () => {
    if (document.getElementById('login-form')) {
        handleAuthenticationForms();
    }
    if (document.getElementById('whisperWall')) {
        initializeWhisperWall();
    }
});

function handleAuthenticationForms() {
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const showRegisterLink = document.getElementById('show-register-link');
    const showLoginLink = document.getElementById('show-login-link');
    const loginErrorDiv = document.getElementById('login-error');
    const registerErrorDiv = document.getElementById('register-error');
    const getLocationBtn = document.getElementById('get-location-btn');
    const locationStatus = document.getElementById('location-status');
    const registerDobInput = document.getElementById('register-dob');
    let userCoordinates = null;

    if (getLocationBtn) {
        getLocationBtn.addEventListener('click', () => {
            locationStatus.textContent = 'Fetching location...';
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    userCoordinates = [position.coords.longitude, position.coords.latitude];
                    locationStatus.textContent = '✅ Location captured!';
                    locationStatus.style.color = '#50fa7b';
                },
                (error) => {
                    locationStatus.textContent = '❌ Could not get location. Please allow permission.';
                    locationStatus.style.color = '#ff5555';
                }
            );
        });
    }

    if (showRegisterLink) showRegisterLink.addEventListener('click', (e) => { e.preventDefault(); loginForm.style.display = 'none'; registerForm.style.display = 'block'; });
    if (showLoginLink) showLoginLink.addEventListener('click', (e) => { e.preventDefault(); registerForm.style.display = 'none'; loginForm.style.display = 'block'; });

    if (registerForm) {
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            registerErrorDiv.textContent = '';
            if (!userCoordinates) {
                registerErrorDiv.textContent = 'Please capture a valid location before registering.';
                return;
            }
            const username = document.getElementById('register-username').value;
            const password = document.getElementById('register-password').value;
            const interestsInput = document.getElementById('register-interests').value;
            const selectedGender = document.querySelector('input[name="gender"]:checked');
            const dobValue = registerDobInput.value;
            if (!selectedGender) { registerErrorDiv.textContent = 'Please select a gender.'; return; }
            if (!dobValue) { registerErrorDiv.textContent = 'Please enter your date of birth.'; return; }
            
            const registrationData = {
                username, password, gender: selectedGender.value, dateOfBirth: dobValue,
                interests: interestsInput.split(',').map(i => i.trim()).filter(i => i),
                coordinates: userCoordinates
            };

            try {
                const res = await fetch('/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(registrationData) });
                if (!res.ok) { const errorData = await res.json(); throw new Error(errorData.msg || 'Registration failed'); }
                showSuccessMessage('Registration successful! Please log in.');
                showLoginLink.click();
            } catch (err) { registerErrorDiv.textContent = err.message; }
        });
    }

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            loginErrorDiv.textContent = '';
            const username = document.getElementById('login-username').value;
            const password = document.getElementById('login-password').value;
            try {
                const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) });
                if (!res.ok) { const errorData = await res.json(); throw new Error(errorData.msg || 'Login failed'); }
                const { token } = await res.json();
                localStorage.setItem('authToken', token);
                window.location.href = '/chapter1.html';
            } catch (err) { loginErrorDiv.textContent = err.message; }
        });
    }
}

function initializeWhisperWall() {
    const token = localStorage.getItem('authToken');
    if (!token) { window.location.href = '/main.html'; return; }

    const socket = io();
    const receivedContainer = document.getElementById('whisperWall');
    const sentContainer = document.getElementById('sentWhisperWall');
    const leaveWhisperBtn = document.getElementById('leave-whisper-btn');
    const whisperModal = document.getElementById('whisper-modal');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const submitWhisperBtn = document.getElementById('submitWhisperBtn');

    if (leaveWhisperBtn) {
        leaveWhisperBtn.addEventListener('click', () => { whisperModal.style.display = 'flex'; });
    }
    if (closeModalBtn) {
        closeModalBtn.addEventListener('click', () => { whisperModal.style.display = 'none'; });
    }
    if (submitWhisperBtn) {
        submitWhisperBtn.addEventListener('click', () => {
            const textInput = document.getElementById('whisper-text-input');
            const locationStatus = document.getElementById('whisper-location-status');
            const content = textInput.value.trim();
            if (!content) { showSuccessMessage("Please write a whisper first!", "error"); return; }

            locationStatus.textContent = 'Waiting for location permission...';
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    locationStatus.textContent = 'Sending...';
                    const coordinates = [position.coords.longitude, position.coords.latitude];
                    socket.emit('SEND_WHISPER', { content, coordinates });
                },
                (error) => {
                    locationStatus.textContent = 'Location denied.';
                    showSuccessMessage("Location permission denied. Please allow location to send a whisper.", "error");
                }
            );
        });
    }

    socket.on('connect', () => socket.emit('authenticate', token));

    socket.on('authenticated', (data) => {
        if (data.currentMatch) {
            leaveWhisperBtn.disabled = true;
            leaveWhisperBtn.textContent = '💖 In a Connection';
            leaveWhisperBtn.style.background = '#555';
            leaveWhisperBtn.style.cursor = 'not-allowed';
        }
    });

    socket.on('NEW_WHISPER', ({ whisper }) => {
        showSuccessMessage('You have a new whisper!');
        displayWhisper(whisper, 'received', receivedContainer);
    });

    socket.on('WHISPER_SENT_CONFIRMATION', ({ whisper }) => {
        whisperModal.style.display = 'none';
        document.getElementById('whisper-text-input').value = '';
        showSuccessMessage('Your whisper has been released into the world!');
        displayWhisper(whisper, 'sent', sentContainer);
    });

    socket.on('WHISPER_ACCEPTED', ({ whisperId, acceptedBy }) => {
        const whisperNote = document.getElementById(`sent-${whisperId}`);
        if (whisperNote) {
            const originalText = whisperNote.querySelector('.whisper-content').textContent;
            whisperNote.innerHTML = `
                <div class="whisper-content">${originalText}</div>
                <div class="whisper-sender" style="color: #50fa7b; margin-top: 10px; font-size: 13px;">✓ ${acceptedBy} has accepted!</div>
                <div class="whisper-actions" style="text-align: center; margin-top: 20px;">
                    <button class="btn-primary confirm-btn" data-id="${whisperId}">Confirm Connection</button>
                </div>`;
        }
    });
    
    socket.on('CONNECTION_UPDATED', ({ message }) => showSuccessMessage(message));

    socket.on('CONNECTION_CONFIRMED', ({ message }) => {
        showSuccessMessage(message, 'final');
        leaveWhisperBtn.disabled = true;
        leaveWhisperBtn.textContent = '💖 In a Connection';
        leaveWhisperBtn.style.background = '#555';
        
        setTimeout(() => {
            window.location.href = '/chapter2.html';
        }, 2000);
    });
    socket.on('ACTION_FAILED', ({ message }) => showSuccessMessage(message, 'error'));

    const fetchInitialWhispers = async (type, container) => {
        try {
            const res = await fetch(`/api/whispers/${type}`, { headers: { 'x-auth-token': token } });
            if (!res.ok) return;
            const whispers = await res.json();
            container.innerHTML = '';
            if (whispers.length > 0) {
                whispers.forEach(whisper => displayWhisper(whisper, type, container));
            } else {
                container.innerHTML = `<p class="empty-state" style="text-align: center; padding-top: 50px;">Your ${type} whispers box is empty.</p>`;
            }
        } catch (err) {
            console.error(`Failed to fetch ${type} whispers:`, err);
        }
    };
    fetchInitialWhispers('received', receivedContainer);
    fetchInitialWhispers('sent', sentContainer);

    // --- CLICK LISTENER UPDATED ---
    document.addEventListener('click', (e) => {
        const target = e.target;
        const whisperId = target.dataset.id;
        if (!whisperId) return;

        if (target.classList.contains('accept-btn')) {
            socket.emit('ACCEPT_WHISPER', { whisperId });
            target.parentElement.innerHTML = `<p style="color: #50fa7b;">Accepted. Waiting for confirmation...</p>`;
        }
        
        // --- NEW LOGIC FOR REJECT BUTTON ---
        if (target.classList.contains('reject-btn')) {
            socket.emit('REJECT_WHISPER', { whisperId });
            // Immediately remove the whisper from the view for instant feedback
            target.closest('.whisper-note').remove();
            showSuccessMessage('Whisper Rejected.');
        }

        if (target.classList.contains('confirm-btn')) {
            socket.emit('CONFIRM_CONNECTION', { whisperId });
            target.parentElement.innerHTML = `<p style="color: #ff6b9d;">Connection Confirmed! 💜</p>`;
        }
    });
}

function displayWhisper(whisper, type, container) {
    const existingNote = document.getElementById(`${type}-${whisper._id}`);
    if(existingNote) existingNote.remove();

    const emptyMessage = container.querySelector('.empty-state');
    if (emptyMessage) emptyMessage.remove();

    const note = document.createElement('div');
    note.className = 'whisper-note';
    note.id = `${type}-${whisper._id}`;
    let noteContent = '';

    if (type === 'received') {
        let buttons = '';
        if (whisper.status === 'matched') {
            buttons = `<div class="whisper-actions" style="text-align: center; margin-top: 20px;">
                <button class="btn-primary accept-btn" data-id="${whisper._id}">Accept Connection</button>
                <button class="btn-secondary reject-btn" data-id="${whisper._id}">Reject</button>
            </div>`;
        } else if (whisper.status === 'recipient_accepted') {
            buttons = `<div class="whisper-actions" style="text-align: center; margin-top: 20px;"><p style="color: #50fa7b;">You accepted. Waiting for confirmation...</p></div>`;
        } else if (whisper.status === 'connection_active') {
            buttons = `<div class="whisper-actions" style="text-align: center; margin-top: 20px;"><p style="color: #ff6b9d;">Connection Active with ${whisper.user.username}! 💜</p></div>`;
        }
        noteContent = `<div class="whisper-content">"${whisper.text}"</div>
                       <div class="whisper-sender" style="color: #bd93f9; margin-top: 10px; font-size: 13px;">- from ${whisper.user.username}</div>
                       ${buttons}`;
    } else { // sent
        let statusText = '';
        if (whisper.status === 'recipient_accepted') {
            statusText = `<div class="whisper-sender" style="color: #50fa7b; margin-top: 10px; font-size: 13px;">✓ ${whisper.recipient.username} has accepted!</div>
                          <div class="whisper-actions" style="text-align: center; margin-top: 20px;">
                              <button class="btn-primary confirm-btn" data-id="${whisper._id}">Confirm Connection</button>
                          </div>`;
        } else if (whisper.status === 'connection_active') {
            statusText = `<div class="whisper-sender" style="text-align: center; margin-top: 20px;"><p style="color: #ff6b9d;">Connection Active with ${whisper.recipient.username}! 💜</p></div>`;
        } else if (whisper.status === 'matched') {
            statusText = `<div class="whisper-sender" style="color: #bd93f9; margin-top: 10px; font-size: 13px;">- Sent to ${whisper.recipient.username}</div>`;
        } else {
            statusText = `<div class="whisper-sender" style="color: #bd93f9; margin-top: 10px; font-size: 13px;">... Searching for a match</div>`;
        }
        noteContent = `<div class="whisper-content">"${whisper.text}"</div>${statusText}`;
    }
    note.innerHTML = noteContent;
    container.prepend(note);
}

function showSuccessMessage(message, type = 'default') {
    const existingNotification = document.querySelector('.success-notification');
    if (existingNotification) existingNotification.remove();

    const notification = document.createElement('div');
    notification.className = 'success-notification';
    if(type === 'error') notification.style.background = 'linear-gradient(135deg, #e74c3c, #c0392b)';
    if(type === 'final') notification.style.background = 'linear-gradient(135deg, #2ecc71, #27ae60)';
    notification.textContent = message;
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.5s ease-out forwards';
        setTimeout(() => notification.remove(), 500);
    }, 4000);
}


// === ADD THIS CODE TO THE END of your script.js file ===
// === LOGIC FOR CHAPTER 2: TAPPULSE & ECHOMAIL ===

// This variable should be accessible to the functions below.
// Let's ensure it's created when the page loads.
let socket;

document.addEventListener('DOMContentLoaded', () => {
    // Check if we are on Chapter 2 by looking for a unique element
    if (document.getElementById('recordBtn')) {
        const token = localStorage.getItem('authToken');
        if (!token) {
            window.location.href = '/main.html';
            return;
        }

        // Initialize the socket connection for Chapter 2
        socket = io();

        socket.on('connect', () => {
            console.log('Connected to server for Chapter 2!');
            socket.emit('authenticate', token);
        });

        // --- Listen for incoming events from your match ---

        socket.on('RECEIVE_TAPPULSE', (data) => {
            // Show a notification that you received a heartbeat
            showSuccessMessage(`💓 You received a heartbeat from ${data.from}!`);
            
            // Add a visual effect to make the hearts on screen pulse
            const heartMeter = document.querySelector('.heart-meter');
            if (heartMeter) {
                // The 'pulse' animation is already in your style.css!
                heartMeter.style.animation = 'pulse 1s ease-in-out';
                // Remove the animation after it finishes so it can be triggered again
                setTimeout(() => { heartMeter.style.animation = ''; }, 1000);
            }
        });

        socket.on('RECEIVE_ECHOMAIL', (data) => {
            // Show a notification that you received a voice message
            showSuccessMessage(`🎵 You received an EchoMail from ${data.from} with the ${data.filter}!`);

            // In a full app, you would play the audio here.
            // For the hackathon, the notification is perfect.
        });
    }
});


// --- Functions for your onclick buttons in chapter2.html ---

function sendTapPulse() {
    if (socket) {
        socket.emit('SEND_TAPPULSE');
        showSuccessMessage("Heartbeat sent! 💓");
    } else {
        console.error('Socket not initialized!');
        alert('Not connected to the server. Please refresh.');
    }
}

function sendEchoMail() {
    if (socket) {
        // Find the selected filter from the dropdown
        const filterSelect = document.querySelector('.voice-recorder select');
        const selectedFilter = filterSelect.value;
        
        socket.emit('SEND_ECHOMAIL', { filter: selectedFilter });
        showSuccessMessage("EchoMail sent! 🎵");
    } else {
        console.error('Socket not initialized!');
        alert('Not connected to the server. Please refresh.');
    }
}

// Placeholder function for recording audio. For a hackathon, a visual toggle is great.
function toggleRecording() {
    const recordBtn = document.getElementById('recordBtn');
    recordBtn.classList.toggle('recording'); // This will make the button pulse based on your CSS

    if (recordBtn.classList.contains('recording')) {
        // In a real app, you would start recording audio from the microphone here.
        console.log("Started recording...");
        // You could also add a timer or update the UI text.
    } else {
        // In a real app, you would stop recording here and prepare the audio file to be sent.
        console.log("Stopped recording.");
    }
}