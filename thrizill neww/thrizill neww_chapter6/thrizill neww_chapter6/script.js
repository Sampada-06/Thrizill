// Filename: script.js

// --- Game State Management ---
// We use sessionStorage to remember the player's progress across different pages.
const initialGameState = {
    currentChapter: 0,
    nickname: '',
    mood: '',
    isRecording: false,
    connectionLevel: 1,
    compatibilityScore: 87,
    chosenEnding: null,
    convoId: null // New: To hold the conversation ID
};

let gameState = {};
let diaryStartTime = 0; // Timer to measure hesitation time
let messageStartTime = 0; // Timer to measure hesitation time for Chapter 6

function saveGameState() {
    sessionStorage.setItem('btlGameState', JSON.stringify(gameState));
}

function loadGameState() {
    const savedState = sessionStorage.getItem('btlGameState');
    if (savedState) {
        gameState = JSON.parse(savedState);
    } else {
        gameState = { ...initialGameState };
    }
}

// --- Page Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    loadGameState(); // Load state on every page
    initializeApp();
    
    // Add a listener to start the timer when the user clicks or focuses the diary entry textarea
    const diaryEntryEl = document.getElementById('diaryEntry');
    if (diaryEntryEl) {
        diaryEntryEl.addEventListener('focus', () => {
            if (diaryStartTime === 0) {
                diaryStartTime = Date.now();
            }
        });
    }
    
    // Add a listener to start the timer when the live chat is focused
    const liveChatEl = document.getElementById('liveChat');
    if (liveChatEl) {
        liveChatEl.addEventListener('focus', () => {
            if (messageStartTime === 0) {
                messageStartTime = Date.now();
            }
        });
    }

    // Fetch the vibe check on page load for Chapter 3
    if (window.location.pathname.includes('chapter3.html')) {
        // Generate a new convoId if one doesn't exist
        if (!gameState.convoId) {
            gameState.convoId = 'convo-' + Math.random().toString(36).substring(2, 15);
            saveGameState();
        }
        fetchAIvibeCheck(gameState.convoId);
    }
});

function initializeApp() {
    generateNavigation();
    generateHearts();
    
    const moodSelector = document.getElementById('moodSelector');
    if (moodSelector) setupMoodSelection();

    const whisperWall = document.getElementById('whisperWall');
    if (whisperWall) generateWhispers();

    const connectionPlant = document.getElementById('connectionPlant');
    if (connectionPlant) updateConnectionPlant();

    const compatibilityScoreEl = document.getElementById('compatibilityScore');
    if (compatibilityScoreEl) {
        compatibilityScoreEl.textContent = gameState.compatibilityScore + '%';
        const progressBar = document.querySelector('#chapter-5 .progress-bar');
        if(progressBar) progressBar.style.width = gameState.compatibilityScore + '%';
    }
}

// --- Navigation System ---
function generateNavigation() {
    const nav = document.getElementById('navigation');
    if (!nav) return;

    const chapters = [
        { name: 'Start', file: 'main.html' },
        { name: 'Whispers', file: 'chapter1.html' },
        { name: 'Heartbeats', file: 'chapter2.html' },
        { name: 'Diary', file: 'chapter3.html' },
        { name: 'Capsules', file: 'chapter4.html' },
        { name: 'Compatibility', file: 'chapter5.html' },
        { name: 'Compass', file: 'chapter6.html' },
        { name: 'Story', file: 'chapter7.html' }
    ];

    const currentPage = window.location.pathname.split('/').pop();

    chapters.forEach((chapter, index) => {
        const dot = document.createElement('div');
        const isActive = (chapter.file === currentPage || (currentPage === '' && chapter.file === 'main.html'));
        dot.className = nav-dot ${isActive ? 'active' : ''};
        dot.setAttribute('data-tooltip', chapter.name);
        dot.onclick = () => navigateToChapter(index, chapter.file);
        nav.appendChild(dot);
    });
}

function navigateToChapter(chapterIndex, fileName) {
    if (chapterIndex > gameState.currentChapter) {
        showSuccessMessage("✨ Complete your current chapter first, beautiful soul!");
        return;
    }
    window.location.href = fileName;
}

function nextChapter() {
    const nextChapterIndex = gameState.currentChapter + 1;
    gameState.currentChapter = nextChapterIndex;
    saveGameState();

    if (nextChapterIndex <= 7) {
        window.location.href = chapter${nextChapterIndex}.html;
    } else {
        window.location.href = 'complete.html';
    }
}

// --- Heart Animation System ---
function generateHearts() {
    const container = document.getElementById('heartsContainer');
    if (!container) return;

    const hearts = ['❤', '💖', '💗', '💕', '💘'];
    
    // Create a few hearts immediately
    for(let i = 0; i < 5; i++) createHeart(container, hearts);

    // Then create them periodically
    setInterval(() => createHeart(container, hearts), 3000);
}

function createHeart(container, hearts) {
    const heart = document.createElement('div');
    heart.className = 'heart';
    heart.textContent = hearts[Math.floor(Math.random() * hearts.length)];
    heart.style.left = Math.random() * 100 + '%';
    heart.style.animationDuration = (7 + Math.random() * 3) + 's';
    
    container.appendChild(heart);
    
    setTimeout(() => {
        if (heart.parentNode) {
            heart.parentNode.removeChild(heart);
        }
    }, 10000);
}


// --- Chapter 0: Start ---
function setupMoodSelection() {
    const moodOptions = document.querySelectorAll('.mood-selector .mood-option');
    moodOptions.forEach(option => {
        option.addEventListener('click', function() {
            moodOptions.forEach(opt => opt.classList.remove('selected'));
            this.classList.add('selected');
        });
    });
}

function startJourney() {
    const nickname = document.getElementById('nickname').value.trim();
    const selectedMood = document.querySelector('.mood-option.selected');
    
    if (!nickname) {
        showSuccessMessage('Please enter a nickname to begin your journey! 💜');
        return;
    }
    
    if (!selectedMood) {
        showSuccessMessage('Please select how you\'re feeling today! ✨');
        return;
    }
    
    gameState.nickname = nickname;
    gameState.mood = selectedMood.dataset.mood;
    
    // This is the first action, so we set the chapter to 1 for the next page
    gameState.currentChapter = 1; 
    saveGameState();
    
    showWelcomeModal();
}

// --- Chapter 1: Whisper Walls ---
function generateWhispers() {
    const whispers = [
        { content: "Sometimes the best conversations happen with strangers under starlit skies...", location: "Moonlit Park, New York" },
        { content: "I wonder if you're reading this while sipping the same coffee I am right now...", location: "Coffee Dreams, San Francisco" },
        { content: "Books taught me about love, but I'm still learning to write my own story...", location: "Library of Hearts, Boston" },
        { content: "Waves carry messages to distant shores. Maybe this one will reach you...", location: "Sunset Beach, Miami" },
        { content: "In the quiet moments between raindrops, I think of connections yet to be made...", location: "Rainy Garden, Seattle" },
        { content: "Every song on the radio reminds me that somewhere, someone feels the same...", location: "Music Corner, Nashville" }
    ];
    
    const container = document.getElementById('whisperWall');
    if (!container) return;

    whispers.forEach((whisper, index) => {
        const note = document.createElement('div');
        note.className = 'whisper-note';
        note.style.animationDelay = ${index * 0.2}s;
        note.innerHTML = `
            <div class="whisper-content">"${whisper.content}"</div>
            <div class="whisper-location">📍 ${whisper.location}</div>
        `;
        note.onclick = () => selectWhisper(note, whisper);
        container.appendChild(note);
    });
}

function selectWhisper(element, whisper) {
    document.querySelectorAll('.whisper-note').forEach(note => {
        note.style.background = 'rgba(189, 147, 249, 0.08)';
        note.style.borderColor = 'rgba(196, 181, 253, 0.25)';
    });
    
    element.style.background = 'rgba(255, 107, 157, 0.15)';
    element.style.borderColor = 'rgba(255, 107, 157, 0.5)';
    
    setTimeout(() => showWhisperResponse(whisper), 500);
}

// --- Backend Integration for Digital Body Language ---
// This function sends the data to your Node.js backend
async function sendWhisperToBackend(content, hesitationTime, messageLength) {
    const data = {
        content: content,
        hesitation_time: hesitationTime,
        message_length: messageLength,
    };

    try {
        const response = await fetch('http://localhost:5000/api/whisper', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(data),
        });

        const responseData = await response.json();

        if (!response.ok) {
            throw new Error(responseData.msg || 'Failed to send data');
        }

        console.log('Success:', responseData);
        showSuccessMessage("🌙 Your whisper has been released into the world! It will find the right heart.");
        
        gameState.connectionLevel++;
        saveGameState();
    } catch (error) {
        console.error('Error sending data:', error);
        showSuccessMessage("💔 Failed to send whisper. Please try again later.");
    }
}

// --- Chapter 2: TapPulse & EchoMail ---
function sendTapPulse() {
    const btn = event.target;
    btn.style.animation = 'pulse 0.5s ease-in-out';
    setTimeout(() => {
        btn.style.animation = '';
        showSuccessMessage("💓 Heartbeat sent! Your pulse reached across the digital void.");
    }, 500);
}

function toggleRecording() {
    const btn = document.getElementById('recordBtn');
    gameState.isRecording = !gameState.isRecording;
    
    if (gameState.isRecording) {
        btn.classList.add('recording');
        btn.innerHTML = '⏹';
        setTimeout(() => {
            if (gameState.isRecording) {
                gameState.isRecording = false;
                btn.classList.remove('recording');
                btn.innerHTML = '🎤';
                showSuccessMessage("🎵 Voice message recorded! Ready to send your EchoMail.");
            }
        }, 3000);
    } else {
        btn.classList.remove('recording');
        btn.innerHTML = '🎤';
    }
}

function sendEchoMail() {
    showSuccessMessage("🌟 EchoMail sent with dreamy filters! Your voice dances through the ether.");
}

// --- Chapter 3: Shared Diary ---
// This function sends the data to your Node.js backend
async function sendDiaryEntryToBackend(content, hesitationTime, messageLength) {
    const data = {
        content: content,
        hesitation_time: hesitationTime,
        message_length: messageLength,
        convo_id: gameState.convoId // New: Send the conversation ID
    };
    
    try {
        const response = await fetch('http://localhost:5000/api/diary-entry', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
        });
        
        if (!response.ok) {
            throw new Error('Failed to send diary entry');
        }
        
        const responseData = await response.json();
        console.log('Diary entry sent:', responseData);
        
        showSuccessMessage("📖 Diary entry shared! Your connection grows stronger.");
        gameState.connectionLevel++;
        saveGameState();
        updateConnectionPlant(); // This is already in your code, let's keep it
        fetchAIvibeCheck(gameState.convoId);
        
    } catch (error) {
        console.error('Error sharing diary entry:', error);
        showSuccessMessage("💔 Could not share your entry. Please try again.");
    }
}

// This function fetches the dynamic vibe check from the backend
async function fetchAIvibeCheck(convoId) {
    const vibeCheckEl = document.querySelector('#chapter-3 .magic-card:last-child p');
    if (!vibeCheckEl) return;
    
    try {
        // Send the convo_id as a query parameter
        const response = await fetch(http://localhost:5000/api/vibe-check?convo_id=${convoId});
        const data = await response.json();
        
        if (response.ok) {
            vibeCheckEl.textContent = data.vibe_check;
        } else {
            throw new Error('Failed to get vibe check');
        }
    } catch (error) {
        console.error('Error fetching vibe check:', error);
        vibeCheckEl.textContent = "AI is resting. Please try again later.";
    }
}

// Update the shareDiaryEntry function to trigger the backend API call
 // Add this variable for the hesitation timer

function shareDiaryEntry() {
    const endTime = Date.now();
    const entry = document.getElementById('diaryEntry').value.trim();
    const messageLength = entry.length;
    
    // Calculate hesitation time only if the timer was started
    const hesitationTime = diaryStartTime > 0 ? endTime - diaryStartTime : 0;
    
    if (!entry) {
        showSuccessMessage('Please write something in your diary first! 📝');
        return;
    }
    
    document.getElementById('diaryEntry').value = '';
    diaryStartTime = 0;
    
    // Send the data to the backend
    sendDiaryEntryToBackend(entry, hesitationTime, messageLength);
}

function updateConnectionPlant() {
    const plant = document.getElementById('connectionPlant');
    if (!plant) return;

    const plants = ['🌱', '🌿', '🌳', '🌺', '🌸', '🌟'];
    const plantIndex = Math.min(gameState.connectionLevel - 1, plants.length - 1);
    plant.textContent = plants[plantIndex];
}

// --- Chapter 4: Time Capsule ---
function createTimeCapsule() {
    const message = document.getElementById('timeCapsuleMessage').value.trim();
    if (!message) {
        showSuccessMessage('Please write a message for your time capsule! ⏰');
        return;
    }
    
    document.getElementById('timeCapsuleMessage').value = '';
    showSuccessMessage("🏺 Time capsule sealed! Your future self will thank you.");
}

function openTimeCapsule() {
    showTimeCapsuleModal();
}

// --- Chapter 5: Compatibility ---
function submitCompatibility() {
    showSuccessMessage("Calculating compatibility...");
    setTimeout(() => {
        const score = Math.floor(Math.random() * 10) + 85;
        gameState.compatibilityScore = score;
        saveGameState();
        
        const scoreEl = document.getElementById('compatibilityScore');
        if(scoreEl) scoreEl.textContent = score + '%';
        const progressBar = document.querySelector('#chapter-5 .progress-bar');
        if(progressBar) progressBar.style.width = score + '%';

        showSuccessMessage(✨ Compatibility updated: ${score}% - Your hearts are beautifully aligned!);
    }, 1500);
}

// --- Chapter 6: Emotional Compass ---
// Updated sendMessage to use hesitation timer and fetchEmotionalGuidance

// --- Chapter 6: Emotional Compass ---
// Updated sendMessage to use hesitation timer and fetchEmotionalGuidance

function sendMessage() {
    const endTime = Date.now();
    const liveChatEl = document.getElementById('liveChat');
    const message = liveChatEl.value.trim();
    const hesitationTime = messageStartTime > 0 ? endTime - messageStartTime : 0;

    if (!message) {
        showSuccessMessage('Please write a message first! 💌');
        return;
    }
    liveChatEl.value = '';
    messageStartTime = 0;

    // Call the new emotional guidance function
    fetchEmotionalGuidance(message, hesitationTime);
    showSuccessMessage("💌 Message sent! Your words carry warmth and sincerity.");
}

// --- NEW FUNCTION for Chapter 6 ---
async function fetchEmotionalGuidance(content, hesitationTime) {
    try {
        const response = await fetch("http://localhost:5000/api/emotional-guidance", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                content: content,
                hesitation_time: hesitationTime
            }),
        });

        if (!response.ok) {
            throw new Error("Failed to fetch emotional guidance.");
        }

        const data = await response.json();

        // ✅ Just replace the text inside the existing green box
        const guidanceText = document.getElementById("guidanceText");
        if (guidanceText) {
            guidanceText.textContent = data.guidance;
        }
    } catch (error) {
        console.error("Error fetching emotional guidance:", error);
        const guidanceText = document.getElementById("guidanceText");
        if (guidanceText) {
            guidanceText.textContent = "AI is resting. Please check back later.";
        }
    }
}

// --- SEND MESSAGE ---
document.getElementById("chapter6SendBtn").addEventListener("click", () => {
    const content = document.getElementById("chapter6Input").value.trim();
    if (!content) return;

    // Send to backend
    fetch("http://localhost:5000/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sender: "User", content: content }),
    })
    .then(res => res.json())
    .then(() => {
        document.getElementById("chapter6Input").value = "";
    })
    .catch(err => console.error("Error sending message:", err));
});

// --- POLL FOR MESSAGES ---
async function fetchMessages() {
    try {
        const res = await fetch("http://localhost:5000/api/messages");
        const messages = await res.json();

        const chatBox = document.getElementById("chat-box");
        chatBox.innerHTML = ""; // Clear old messages

        messages.forEach(msg => {
            const msgDiv = document.createElement("div");
            msgDiv.className = "chat-message";
            msgDiv.textContent = ${msg.sender}: ${msg.content};
            chatBox.appendChild(msgDiv);
        });

        chatBox.scrollTop = chatBox.scrollHeight; // Auto scroll
    } catch (err) {
        console.error("Error fetching messages:", err);
    }
}

// Poll every 2 seconds
setInterval(fetchMessages, 2000);

// Initial load
fetchMessages();


// --- Chapter 7: Your Story ---
function chooseEnding(type) {
    gameState.chosenEnding = type;
    saveGameState();
    showSuccessMessage(You have chosen: ${type}. A beautiful choice.);
    
    document.querySelectorAll('#chapter-7 .interactive-item').forEach(item => {
        item.style.border = '2px solid rgba(196, 181, 253, 0.25)';
    });
    event.currentTarget.style.border = '2px solid #ff6b9d';
}

function completeJourney() {
    if (!gameState.chosenEnding) {
        showSuccessMessage('Please choose your next chapter before completing the story! 💜');
        return;
    }
    nextChapter(); // This will navigate to complete.html
}

// --- Final Page: Complete ---
function startNewJourney() {
    sessionStorage.removeItem('btlGameState'); // Clear the session
    window.location.href = 'main.html';
}

function shareExperience() {
    showSuccessMessage('Thank you for sharing your journey with us! 💜');
}

// --- UI Components (Modals, Notifications) ---
let currentModal = null;

function showWelcomeModal() {
    loadGameState(); // Make sure we have the latest state
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="magic-card" style="max-width: 450px; margin: 20px; text-align: center;">
            <h2 style="margin-bottom: 18px; font-size: 26px; color: #bd93f9;">Welcome, ${gameState.nickname}! ✨💜</h2>
            <p style="margin-bottom: 25px; opacity: 0.9; line-height: 1.6;">
                You're feeling <strong style="color: #ff6b9d;">${gameState.mood}</strong> today. 
                Perfect! Let's begin your whisper journey and find hearts that resonate with yours.
            </p>
            <button class="btn-primary" id="enterWhisperWorldBtn">💜 Enter Whisper World</button>
        </div>
    `;
    
    document.body.appendChild(modal);
    currentModal = modal;
    
    document.getElementById('enterWhisperWorldBtn').onclick = () => {
        closeModal();
        window.location.href = 'chapter1.html';
    };
}

function showWhisperResponse(whisper) {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="magic-card" style="max-width: 450px; margin: 20px;">
            <h3 style="color: #bd93f9; margin-bottom: 18px;">💌 Respond to this Whisper?</h3>
            <div style="background: rgba(255, 107, 157, 0.08); padding: 18px; border-radius: 12px; margin-bottom: 18px;">
                <p style="color: rgba(255, 255, 255, 0.9); font-style: italic;">"${whisper.content}"</p>
                <p style="color: #ff6b9d; margin-top: 8px; font-size: 13px;">📍 ${whisper.location}</p>
            </div>
            <textarea class="input-field textarea-field" placeholder="Write your response..." style="margin-bottom: 18px;"></textarea>
            <div style="text-align: center;">
                <button class="btn-primary" id="sendResponseBtn">Send Response 💜</button>
                <button class="btn-secondary" id="closeModalBtn">Maybe Later</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    currentModal = modal;
    
    document.getElementById('sendResponseBtn').onclick = () => {
        sendWhisperResponse();
        closeModal();
    };
    document.getElementById('closeModalBtn').onclick = closeModal;
}

function showNoteCreator() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="magic-card" style="max-width: 450px; margin: 20px;">
            <h3 style="color: #bd93f9; margin-bottom: 18px;">📝 Leave Your Whisper</h3>
            <textarea class="input-field textarea-field" placeholder="Share your heart with the world..." style="margin-bottom: 18px;" id="whisperTextarea"></textarea>
            <select class="input-field" style="margin-bottom: 18px;">
                <option>Choose a location...</option>
                <option>Current Location</option>
                <option>Secret Garden</option>
                <option>Mystery Bookshop</option>
                <option>Starlight Terrace</option>
            </select>
            <div style="text-align: center;">
                <button class="btn-primary" id="submitWhisperBtn">🌟 Send to the Wind</button>
                <button class="btn-secondary" id="closeModalBtn">Save for Later</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    currentModal = modal;

    let startTime = Date.now(); // Start timing when the modal opens

    document.getElementById('submitWhisperBtn').onclick = () => {
        const endTime = Date.now();
        const hesitationTime = endTime - startTime; // Calculate the time taken
        
        const whisperTextarea = document.getElementById('whisperTextarea');
        const content = whisperTextarea.value.trim();
        const messageLength = content.length;
        
        if (content) {
            // Call the new function to send data to the backend
            sendWhisperToBackend(content, hesitationTime, messageLength);
            closeModal();
        } else {
            showSuccessMessage('Please write a message first! 📝');
        }
    };
    document.getElementById('closeModalBtn').onclick = closeModal;
}

// ... (Add other modal functions like showTimeCapsuleModal, showPauseModal here, following the same pattern)
// Example:
function showTimeCapsuleModal() {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
        <div class="magic-card" style="max-width: 450px; margin: 20px; text-align: center;">
            <h3 style="color: #bd93f9; margin-bottom: 18px;">📬 Time Capsule from WhisperingWind</h3>
            <div style="background: rgba(255, 107, 157, 0.08); padding: 20px; border-radius: 16px; margin-bottom: 20px;">
                <p style="color: rgba(255, 255, 255, 0.9); font-style: italic; font-size: 16px; line-height: 1.6;">
                    "I hope when you read this, you'll remember how it felt to discover something beautiful in the unexpected. Your laugh echoes in my thoughts like a favorite song on repeat. Until we meet again in the whispers..."
                </p>
                <p style="color: #ff6b9d; margin-top: 12px; font-size: 13px;">Sealed with starlight, 1 month ago ✨</p>
            </div>
            <button class="btn-primary" id="closeModalBtn">💜 Keep this Memory</button>
        </div>
    `;
    document.body.appendChild(modal);
    currentModal = modal;
    document.getElementById('closeModalBtn').onclick = closeModal;
}


function closeModal() {
    if (currentModal) {
        document.body.removeChild(currentModal);
        currentModal = null;
    }
}

function showSuccessMessage(message) {
    const existingNotification = document.querySelector('.success-notification');
    if (existingNotification) {
        existingNotification.remove();
    }

    const notification = document.createElement('div');
    notification.className = 'success-notification';
    notification.textContent = message;
    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.5s ease-out forwards';
        setTimeout(() => {
            notification.remove();
        }, 500);
    }, 4000);
}


function submitWhisper() {
    // This is the old placeholder function. It is now replaced by the logic in sendWhisperToBackend()
}

function sendWhisperResponse() {
    showSuccessMessage("Your whisper was sent! 💜 Someone's heart just skipped a beat.");
    gameState.connectionLevel++;
    saveGameState();
}
// --- Chapter 6: Chat Message Storage & Polling ---

// Send message to backend (polling chat storage) is already added inside your send button handler

// Polling function to fetch chat
async function pollMessages() {
  try {
    const response = await fetch("http://localhost:5000/api/messages?convo_id=chapter6-demo");
    if (!response.ok) return;

    const messages = await response.json();
    const chatBox = document.getElementById("chatBox"); // your div for chat

    // Render chat
    chatBox.innerHTML = messages.map(m => `
      <div class="chat-msg ${m.sender === "user1" ? "me" : "them"}">
        <strong>${m.sender}:</strong> ${m.content}
      </div>
    `).join("");
  } catch (err) {
    console.error("Error polling messages", err);
  }
}

// Poll every 2 seconds
setInterval(pollMessages, 2000);