const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();

const app = express();
const port = 5000;

// --- DATABASE CONNECTION ---
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('MongoDB connected successfully.');
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);
    process.exit(1);
  }
};
connectDB();

// --- SCHEMAS ---
const WhisperSchema = new mongoose.Schema({
  content: { type: String, required: true },
  hesitation_time: { type: Number, default: 0 },
  message_length: { type: Number, default: 0 },
  sentiment_score: { type: Number, default: null },
  created_at: { type: Date, default: Date.now },
});
const Whisper = mongoose.model('Whisper', WhisperSchema);

const DiaryEntrySchema = new mongoose.Schema({
  content: { type: String, required: true },
  hesitation_time: { type: Number, default: 0 },
  message_length: { type: Number, default: 0 },
  sentiment_score: { type: Number, default: null },
  created_at: { type: Date, default: Date.now },
  convo_id: { type: String, required: true },
});
const DiaryEntry = mongoose.model('DiaryEntry', DiaryEntrySchema);

const ChatMessageSchema = new mongoose.Schema({
  convo_id: { type: String, required: true },
  sender: { type: String, required: true },
  content: { type: String, required: true },
  created_at: { type: Date, default: Date.now },
  sentiment_score: { type: Number, default: null },
});
const ChatMessage = mongoose.model("ChatMessage", ChatMessageSchema);

// --- MIDDLEWARE ---
app.use(express.json());
app.use(cors());

// --- API ENDPOINTS ---
app.get('/', (req, res) => {
  res.send('Your backend server is up and running!');
});

// Endpoint for Whispers (Chapter 1)
app.post('/api/whisper', async (req, res) => {
  const { content, hesitation_time, message_length } = req.body;

  if (!content) {
    return res.status(400).json({ msg: 'Whisper content is required.' });
  }

  try {
    const hfApiKey = process.env.HF_API_KEY; 
    const hfUrl = 'https://api-inference.huggingface.co/models/distilbert/distilbert-base-uncased-finetuned-sst-2-english';

    const aiResponse = await axios.post(
      hfUrl,
      { inputs: content },
      { 
        headers: { Authorization: `Bearer ${hfApiKey}` },
        timeout: 20000 
      }
    );
    
    const sentimentScore = aiResponse.data[0].find(item => item.label === 'POSITIVE' || item.label === 'NEGATIVE').score;

    const newWhisper = new Whisper({
      content,
      hesitation_time,
      message_length,
      sentiment_score: sentimentScore,
    });

    await newWhisper.save();

    res.status(201).json({ msg: 'Whisper received and analyzed successfully.', data: newWhisper });
  } catch (error) {
    console.error('Error processing whisper:', error);
    res.status(500).send('Server Error');
  }
});

// Endpoint for Diary Entries (Chapter 3)
app.post('/api/diary-entry', async (req, res) => {
  const { content, hesitation_time, message_length, convo_id } = req.body;

  if (!content) {
    return res.status(400).json({ msg: 'Content is required.' });
  }
  if (!convo_id) {
    return res.status(400).json({ msg: 'convo_id is required.' });
  }

  try {
    // New: Perform sentiment analysis here
    const hfApiKey = process.env.HF_API_KEY; 
    const hfUrl = 'https://api-inference.huggingface.co/models/distilbert/distilbert-base-uncased-finetuned-sst-2-english';
    
    const aiResponse = await axios.post(
      hfUrl,
      { inputs: content },
      { 
        headers: { Authorization: `Bearer ${hfApiKey}` },
        timeout: 20000 
      }
    );
    
    const sentimentScore = aiResponse.data[0].find(item => item.label === 'POSITIVE' || item.label === 'NEGATIVE').score;

    const newEntry = new DiaryEntry({
      content,
      hesitation_time,
      message_length,
      sentiment_score: sentimentScore,
      convo_id: convo_id,
    });

    await newEntry.save();

    res.status(201).json({ msg: 'Diary entry saved and analyzed.', data: newEntry });
  } catch (error) {
    console.error('Error saving diary entry:', error);
    res.status(500).send('Server Error');
  }
});

// NEW: Endpoint to fetch all Diary Entries for the connection plant
app.get('/api/diary-entry', async (req, res) => {
    try {
        const entries = await DiaryEntry.find({ convo_id: req.query.convo_id });
        res.status(200).json(entries);
    } catch (error) {
        console.error('Error fetching diary entries:', error);
        res.status(500).send('Server Error');
    }
});

// Send a new chat message
app.post("/api/message", async (req, res) => {
  try {
    const { convo_id, sender, content } = req.body;

    if (!convo_id || !sender || !content) {
      return res.status(400).json({ error: "Missing fields" });
    }
    
    // Perform sentiment analysis with Gemini
    const prompt = `Classify the following text into one of these categories: 'sad', 'angry', 'tired', 'lonely', 'anxious', or 'neutral'. Respond with only the category name and nothing else.
    Text: "${content}"`;

    const apiKey = "";
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;

    const payload = {
        contents: [{ parts: [{ text: prompt }] }],
        systemInstruction: {
            parts: [{ text: "You are an expert at emotional classification. Your only job is to categorize text." }]
        }
    };

    let detectedEmotion = 'neutral';
    try {
        const geminiResponse = await axios.post(apiUrl, payload);
        const geminiResult = geminiResponse.data.candidates[0].content.parts[0].text.toLowerCase().trim();
        const validEmotions = ['sad', 'angry', 'tired', 'lonely', 'anxious'];

        if (validEmotions.includes(geminiResult)) {
            detectedEmotion = geminiResult;
        }
    } catch (geminiError) {
        console.error('Error calling Gemini API:', geminiError.message);
        // Fallback to neutral if Gemini call fails
        detectedEmotion = 'neutral'; 
    }

    // Prepare response based on detected emotion
    const responses = {
      sad: [ "It sounds like you’re feeling down. It’s okay to share your feelings — you don’t have to hold them in.", "I hear your sadness. Opening up is a brave step, and you’re not alone."],
      angry: [ "I sense some frustration. Taking a pause might help before replying.", "It sounds like you’re upset. Expressing it calmly can make things clearer."],
      tired: [ "You seem exhausted. Maybe some rest or a short break could help recharge your energy.", "Feeling drained is natural — take care of yourself too."],
      lonely: [ "Feeling lonely is tough. Reaching out like this is a great step — you’re not alone here.", "I hear the loneliness in your words. Connection matters, and you’re making one now."],
      anxious: [ "I hear your worries. It’s natural to feel this way — maybe slow, calming breaths could help.", "Anxiety can feel heavy, but sharing lightens it. You’re doing the right thing."],
      neutral: [ "Your conversation flows beautifully. Both hearts seem aligned and comfortable. Keep being authentic!", "This feels thoughtful and warm. Keep building the trust step by step."],
    };
    const possibleResponses = responses[detectedEmotion];
    const guidanceMessage = possibleResponses[Math.floor(Math.random() * possibleResponses.length)];

    const msg = new ChatMessage({ convo_id, sender, content });
    await msg.save();

    res.json({ success: true, message: msg, guidance: guidanceMessage });
  } catch (err) {
    res.status(500).json({ error: "Failed to save message" });
  }
});

// Fetch all messages in a conversation
app.get("/api/messages", async (req, res) => {
  try {
    const { convo_id } = req.query;
    if (!convo_id) {
      return res.status(400).json({ error: "Missing convo_id" });
    }

    const messages = await ChatMessage.find({ convo_id }).sort({ created_at: 1 });
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch messages" });
  }
});

// Endpoint for the AI Vibe Check (Chapter 3)
app.get('/api/vibe-check', async (req, res) => {
  const { convo_id } = req.query; 
  try {
    if (!convo_id) {
      return res.status(400).json({ vibe_check: 'No entries to analyze.' });
    }
    
    const entries = await DiaryEntry.find({ convo_id }).sort({ created_at: -1 });

    if (entries.length === 0) {
      return res.status(200).json({ vibe_check: "No entries yet. Start writing to get your first vibe check! ✨" });
    }
    
    const positiveCount = entries.filter(e => e.sentiment_score > 0.5).length;
    const totalCount = entries.length;
    const positivityRatio = totalCount > 0 ? positiveCount / totalCount : 0;
    
    let vibeMessage;
    if (positivityRatio > 0.8) {
      vibeMessage = "Your conversation shows beautiful emotional depth and genuine curiosity about each other. The tone is warm and inviting, with moments of playful humor. Keep being authentic - your connection is blossoming naturally."
    } else if (positivityRatio > 0.5) {
      vibeMessage = "Your conversation has a positive and open tone. It seems like you're both building a solid foundation."
    } else {
      vibeMessage = "The tone is neutral and exploratory. It seems like you're taking time to understand each other."
    }
    
    res.status(200).json({ vibe_check: vibeMessage });
  } catch (error) {
    console.error('Error fetching vibe check:', error);
    res.status(500).send('Server Error');
  }
});

// --- NEW Emotional Compass (Chapter 6) ---
app.post('/api/emotional-guidance', async (req, res) => {
  const { content, hesitation_time } = req.body;

  try {
    const lowerContent = content.toLowerCase();

    // --- Emotion keyword categories ---
    const emotionKeywords = {
      sad: ["sad", "down", "unhappy", "depressed", "low", "blue"],
      angry: ["angry", "mad", "upset", "furious", "irritated", "annoyed"],
      tired: ["tired", "exhausted", "sleepy", "drained", "fatigued"],
      lonely: ["lonely", "alone", "isolated", "left out"],
      anxious: ["anxious", "worried", "nervous", "stressed", "overwhelmed"]
    };

    // --- Guidance messages per category ---
    const responses = {
      sad: [
        "It sounds like you’re feeling down. It’s okay to share your feelings — you don’t have to hold them in.",
        "I hear your sadness. Opening up is a brave step, and you’re not alone.",
      ],
      angry: [
        "I sense some frustration. Taking a pause might help before replying.",
        "It sounds like you’re upset. Expressing it calmly can make things clearer.",
      ],
      tired: [
        "You seem exhausted. Maybe some rest or a short break could help recharge your energy.",
        "Feeling drained is natural — take care of yourself too.",
      ],
      lonely: [
        "Feeling lonely is tough. Reaching out like this is a great step — you’re not alone here.",
        "I hear the loneliness in your words. Connection matters, and you’re making one now.",
      ],
      anxious: [
        "I hear your worries. It’s natural to feel this way — maybe slow, calming breaths could help.",
        "Anxiety can feel heavy, but sharing lightens it. You’re doing the right thing.",
      ],
      default: [
        "Your conversation flows beautifully. Both hearts seem aligned and comfortable. Keep being authentic!",
        "This feels thoughtful and warm. Keep building the trust step by step.",
      ]
    };

    // --- Detect emotion ---
    let detectedEmotion = "default";
    for (const [emotion, keywords] of Object.entries(emotionKeywords)) {
      if (keywords.some(word => lowerContent.includes(word))) {
        detectedEmotion = emotion;
        break;
      }
    }

    // --- Pick a random supportive message ---
    const possibleResponses = responses[detectedEmotion];
    const guidanceMessage = possibleResponses[Math.floor(Math.random() * possibleResponses.length)];

    // Extra tweak: hesitation check
    let finalMessage = guidanceMessage;
    if (hesitation_time > 5000 && detectedEmotion === "default") {
      finalMessage = "The message you just sent was very thoughtful. It seems you took some time to reflect. Great for building trust!";
    }

    res.status(200).json({ guidance: finalMessage });
  } catch (error) {
    console.error('Error providing emotional guidance:', error);
    res.status(500).send('Server Error');
  }
});

// --- START SERVER ---
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server is listening at http://localhost:${PORT}`);
});
