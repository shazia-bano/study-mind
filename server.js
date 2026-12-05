
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
const bcrypt = require("bcryptjs");
const session = require("express-session");
const MongoStore = require("connect-mongo").default;
const User = require("./models/User");
require("dotenv").config();

const app = express();
// ===== MONGODB CONNECTION =====

mongoose.connect(process.env.MONGODB_URI)
    .then(() => {
        console.log("MongoDB connected successfully!");
    })
    .catch((error) => {
        console.error("MongoDB connection failed:", error.message);
    });
const PORT = process.env.PORT || 3000;

// ==========================================
// BASIC SETUP
// ==========================================

app.use(cors());
app.use(express.json({ limit: "5mb" }));
// ===== SESSION CONFIGURATION =====
app.set("trust proxy", 1);
app.use(
    session({
        name: "studyMind.sid",
        secret: process.env.SESSION_SECRET,
        resave: false,
        saveUninitialized: false,

        store: MongoStore.create({
            mongoUrl: process.env.MONGODB_URI,
            collectionName: "sessions",
            ttl: 7 * 24 * 60 * 60
        }),

        cookie: {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            maxAge: 7 * 24 * 60 * 60 * 1000
        }
    })
);

// ===== PROTECT STUDENT DASHBOARD =====

app.use((req, res, next) => {
    const protectedPaths = [
        "/",
        "/index.html",
        "/test-dashboard"
    ];

    if (
        protectedPaths.includes(req.path) &&
        !req.session.userId
    ) {
        return res.redirect("/auth.html");
    }

    next();
});

app.use(express.static(path.join(__dirname, "public")));

app.get("/test-dashboard", (req, res) => {
    res.sendFile(path.join(__dirname, "public", "index.html"));
});


// ==========================================
// COMMON GROQ AI FUNCTION
// ==========================================

async function askGroq(prompt, maxTokens = 3000) {
    if (!process.env.GROQ_API_KEY) {
        throw new Error("GROQ_API_KEY is missing in .env");
    }

    const response = await fetch(
        "https://api.groq.com/openai/v1/chat/completions",
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${process.env.GROQ_API_KEY}`
            },
            body: JSON.stringify({
                model: "openai/gpt-oss-120b",
                messages: [
                    {
                        role: "user",
                        content: prompt
                    }
                ],
                temperature: 0.7,
                max_tokens: maxTokens
            })
        }
    );

    const data = await response.json();

    if (!response.ok) {
        console.error("Groq API Error:", data);
        throw new Error(
            data.error?.message || `Groq API error: ${response.status}`
        );
    }

    const content = data.choices?.[0]?.message?.content;

    if (!content) {
        throw new Error("AI returned an empty response.");
    }

    return content;
}


// ==========================================
// JSON PARSER
// ==========================================

function parseAIJson(text) {
    const cleaned = text
        .replace(/```json/gi, "")
        .replace(/```/g, "")
        .trim();

    return JSON.parse(cleaned);
}


// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/api/health", (req, res) => {
    res.json({
        status: "success",
        message: "Study-Mind server is working!"
    });
});

// ==========================================
// AUTHENTICATION ROUTES
// ==========================================

// STUDENT SIGNUP
app.post("/api/auth/signup", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string" ||
            !name.trim() ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                error: "Please fill in all fields."
            });
        }

        if (name.trim().length > 80) {
            return res.status(400).json({
                error: "Name must be 80 characters or fewer."
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        if (!/^[a-zA-Z0-9._%+-]+@gmail\.com$/.test(normalizedEmail)) {
           return res.status(400).json({
              error: "Only @gmail.com email addresses are allowed."
           });
        }

        if (password.length < 8) {
            return res.status(400).json({
                error: "Password must be at least 8 characters."
            });
        }

        if (password.length > 72) {
            return res.status(400).json({
                error: "Password is too long."
            });
        }

        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                error: "An account with this email already exists."
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const user = await User.create({
            name: name.trim(),
            email: normalizedEmail,
            password: hashedPassword
        });

        req.session.userId = user._id.toString();

        req.session.save((error) => {
            if (error) {
                console.error("Signup session error:", error);
                return res.status(500).json({
                    error: "Account created, but login session failed."
                });
            }

            res.status(201).json({
                status: "success",
                message: "Account created successfully!",
                user: {
                    id: user._id,
                    name: user.name,
                    email: user.email
                }
            });
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                error: "This email is already registered."
            });
        }

        console.error("Signup Error:", error.message);

        res.status(500).json({
            error: "Unable to create account."
        });
    }
});

// STUDENT LOGIN
app.post("/api/auth/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        // Check required fields
        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                error: "Please enter email and password."
            });
        }

        // Allow only Gmail addresses
        const normalizedEmail = email.trim().toLowerCase();

        if (!/^[a-zA-Z0-9._%+-]+@gmail\.com$/.test(normalizedEmail)) {
            return res.status(400).json({
                error: "Only @gmail.com email addresses are allowed."
            });
        }

        // Find user in MongoDB
        const user = await User.findOne({
            email: normalizedEmail
        }).select("+password");

        if (!user) {
            return res.status(401).json({
                error: "Invalid email or password."
            });
        }

        // Verify password
        const passwordMatches = await bcrypt.compare(
            password,
            user.password
        );

        if (!passwordMatches) {
            return res.status(401).json({
                error: "Invalid email or password."
            });
        }

        // Create login session
        req.session.regenerate((error) => {
            if (error) {
                console.error("Session error:", error);
                return res.status(500).json({
                    error: "Unable to start login session."
                });
            }

            req.session.userId = user._id.toString();

            req.session.save((saveError) => {
                if (saveError) {
                    console.error("Session save error:", saveError);
                    return res.status(500).json({
                        error: "Unable to save login session."
                    });
                }

                res.json({
                    status: "success",
                    message: "Login successful!",
                    user: {
                        id: user._id,
                        name: user.name,
                        email: user.email
                    }
                });
            });
        });

    } catch (error) {
        console.error("Login Error:", error.message);

        res.status(500).json({
            error: "Unable to login."
        });
    }
});


// ===== CHECK LOGGED-IN STUDENT =====
app.get("/api/auth/me", async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({
                authenticated: false,
                error: "Please login first."
            });
        }

        const user = await User.findById(req.session.userId);

        if (!user) {
            req.session.destroy(() => {});

            return res.status(401).json({
                authenticated: false,
                error: "Student account not found."
            });
        }

        res.json({
            authenticated: true,
            user: {
                id: user._id.toString(),
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        console.error("Authentication Check Error:", error.message);

        res.status(500).json({
            authenticated: false,
            error: "Unable to verify login."
        });
    }
});


// ===== STUDENT DATA: GET FROM MONGODB =====
app.get("/api/student/data", async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({
                error: "Please login first."
            });
        }

        const user = await User.findById(req.session.userId);

        if (!user) {
            return res.status(404).json({
                error: "Student account not found."
            });
        }

        res.json({
            status: "success",
            profile: user.profile || {
                name: "",
                college: "",
                course: "",
                year: ""
            },
            savedNotes: (user.savedNotes || []).map(note => ({
                id: note.id,
                title: note.title,
                content: note.content,
                createdAt: note.createdAt
                    ? new Date(note.createdAt).toLocaleString()
                    : ""
            }))
        });

    } catch (error) {
        console.error("Get Student Data Error:", error);

        res.status(500).json({
            error: "Unable to fetch student data."
        });
    }
});


// ===== STUDENT DATA: SAVE TO MONGODB =====
app.put("/api/student/data", async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({
                error: "Please login first."
            });
        }

        const { profile, savedNotes } = req.body;

        if (
            !profile ||
            typeof profile !== "object" ||
            Array.isArray(profile) ||
            !Array.isArray(savedNotes)
        ) {
            return res.status(400).json({
                error: "Invalid student data."
            });
        }

        if (savedNotes.length > 500) {
            return res.status(400).json({
                error: "You can save a maximum of 500 notes."
            });
        }

        const profileFields = ["name", "college", "course", "year"];

        for (const field of profileFields) {
            if (
                profile[field] !== undefined &&
                typeof profile[field] !== "string"
            ) {
                return res.status(400).json({
                    error: "Invalid profile information."
                });
            }
        }

        const cleanProfile = {
            name: (profile.name || "").trim().slice(0, 100),
            college: (profile.college || "").trim().slice(0, 150),
            course: (profile.course || "").trim().slice(0, 150),
            year: (profile.year || "").trim().slice(0, 50)
        };

        const cleanNotes = [];

        for (const note of savedNotes) {
            if (
                !note ||
                typeof note !== "object" ||
                typeof note.title !== "string" ||
                typeof note.content !== "string" ||
                !note.title.trim() ||
                !note.content.trim() ||
                note.title.length > 200 ||
                note.content.length > 100000
            ) {
                return res.status(400).json({
                    error: "Invalid saved note information."
                });
            }

            const parsedDate = note.createdAt
                ? new Date(note.createdAt)
                : new Date();

            cleanNotes.push({
                id: typeof note.id === "string"
                    ? note.id.slice(0, 100)
                    : "",
                title: note.title.trim(),
                content: note.content,
                createdAt: Number.isNaN(parsedDate.getTime())
                    ? new Date()
                    : parsedDate
            });
        }

        const user = await User.findById(req.session.userId);

        if (!user) {
            return res.status(404).json({
                error: "Student account not found."
            });
        }

        user.profile = cleanProfile;
        user.savedNotes = cleanNotes;

        await user.save();

        res.json({
            status: "success",
            message: "Student data saved successfully."
        });

    } catch (error) {
        console.error("Save Student Data Error:", error);

        res.status(500).json({
            error: "Unable to save student data."
        });
    }
});

// ===== GET STUDENT PROFILE AND SAVED NOTES =====
app.get("/api/student/data", async (req, res) => {
    try {
        if (!req.session.userId) {
            return res.status(401).json({
                error: "Please login first."
            });
        }

        const user = await User.findById(req.session.userId);

        if (!user) {
            return res.status(404).json({
                error: "Student account not found."
            });
        }

        res.json({
            status: "success",
            profile: user.profile || {},
            savedNotes: user.savedNotes || []
        });

    } catch (error) {
        console.error("Get Student Data Error:", error.message);

        res.status(500).json({
            error: "Unable to fetch student data."
        });
    }
});

// STUDENT LOGOUT
app.post("/api/auth/logout", (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            console.error("Logout Error:", error);

            return res.status(500).json({
                error: "Unable to logout."
            });
        }

        res.clearCookie("studyMind.sid", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax"
        });

        res.json({
            status: "success",
            message: "Logged out successfully."
        });
    });
});

// ==========================================
// 1. EXPLAIN TOPIC
// ==========================================

app.post("/explain", async (req, res) => {
    try {
        const { topic } = req.body;

        if (typeof topic !== "string" || !topic.trim()) {
            return res.status(400).json({
                error: "Please enter a topic."
            });
        }

        const explanation = await askGroq(
            `You are Study-Mind, an expert college-level AI tutor.

Explain the topic "${topic.trim()}" in simple, student-friendly language.

Your goal is to create detailed, high-quality study notes that are easy to understand and useful for college examinations.

IMPORTANT FORMATTING RULES:
- Use proper Markdown headings.
- Use bold text for important terms.
- Use bullet points and numbered lists where useful.
- Use Markdown tables for comparisons.
- Explain technical concepts in simple language.
- Include practical and relatable examples.
- Avoid unnecessary repetition.
- Do not skip important concepts.
- Keep the answer detailed but well-organized.

FOLLOW THIS EXACT STRUCTURE:

# ${topic.trim()}

Start with a short introduction explaining what the topic means and why it is important.

## 1. Detailed Explanation
Give a clear definition and explain the topic step by step.
Include its important concepts, working principles and characteristics.

## 2. Key Takeaways
Give 5-8 important points that students should remember for examinations.

## 3. Important Terms
Create a Markdown table with two columns:
| Term | Simple Explanation |

Include 5-8 important technical terms related to the topic.

## 4. Real-Life Examples
Give at least 4 practical examples.
Explain how the topic is used in everyday life, technology or industry.

## 5. Quick Revision
Provide concise revision notes using bullet points.
Include important facts and concepts that can be revised quickly before an examination.

## 6. Short Conclusion
Summarize the topic in a few clear sentences.

Make sure every section contains useful information. Do not return only an outline.`
        , 3500);

        res.json({ explanation });

    } catch (error) {
        console.error("Explain Error:", error.message);
        res.status(500).json({ error: error.message });
    }
});


// ==========================================
// 2. SUMMARIZE NOTES
// ==========================================

app.post("/summarize", async (req, res) => {
    try {
        // Supports both current frontend and older request format
        const notes = req.body.notes || req.body.text;

        if (typeof notes !== "string" || !notes.trim()) {
            return res.status(400).json({
                error: "Please paste your notes first."
            });
        }

        const summary = await askGroq(
            `You are an expert study notes summarizer.

Summarize the following notes in simple, clear language for a college student.

Use this structure:

# Notes Summary

## 1. Overview
Brief introduction to the subject.

## 2. Important Concepts
Explain the major concepts using bullet points.

## 3. Key Definitions
Include important definitions.

## 4. Important Points
Highlight exam-relevant facts.

## 5. Quick Revision
Give short revision notes.

## 6. Conclusion
Write a brief conclusion.

Use proper Markdown headings, bold text and tables wherever useful.
Do not remove important information.

NOTES:
${notes.trim()}`
        , 3000);

        res.json({ summary });

    } catch (error) {
        console.error("Summarize Error:", error.message);
        res.status(500).json({ error: error.message });
    }
});


// ==========================================
// 3. GENERATE QUIZ
// ==========================================

app.post("/quiz", async (req, res) => {
    try {
        const { topic } = req.body;

        if (typeof topic !== "string" || !topic.trim()) {
            return res.status(400).json({
                error: "Please enter a topic first."
            });
        }

        const result = await askGroq(
            `Create exactly 5 multiple-choice questions about "${topic.trim()}".

Questions should be suitable for a college student.
Include a mix of basic and intermediate difficulty.

Return ONLY valid JSON in this exact format:

{
  "quiz": [
    {
      "question": "Question text",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "answer": "Correct option text"
    }
  ]
}

Rules:
- Exactly 5 questions.
- Exactly 4 options per question.
- The answer must exactly match one of the options.
- Do not include explanations.
- Do not include Markdown code fences.`
        , 1800);

        const parsed = parseAIJson(result);

        if (!Array.isArray(parsed.quiz) || parsed.quiz.length === 0) {
            throw new Error("AI did not generate a valid quiz.");
        }

        res.json(parsed);

    } catch (error) {
        console.error("Quiz Error:", error.message);
        res.status(500).json({ error: error.message });
    }
});


// ==========================================
// 4. GENERATE FLASHCARDS
// ==========================================

app.post("/flashcards", async (req, res) => {
    try {
        const { topic } = req.body;

        if (typeof topic !== "string" || !topic.trim()) {
            return res.status(400).json({
                error: "Please enter a topic first."
            });
        }

        const result = await askGroq(
            `Create exactly 5 useful study flashcards about "${topic.trim()}".

Make them useful for college students and examination preparation.

Return ONLY valid JSON in this exact format:

{
  "flashcards": [
    {
      "front": "Question or term",
      "back": "Clear and concise answer or definition"
    }
  ]
}

Rules:
- Exactly 5 flashcards.
- Each front should contain one clear question or term.
- Each back should contain an accurate answer.
- Keep answers concise but informative.
- Do not include Markdown code fences.`
        , 1500);

        const parsed = parseAIJson(result);

        if (!Array.isArray(parsed.flashcards) || parsed.flashcards.length === 0) {
            throw new Error("AI did not generate valid flashcards.");
        }

        res.json(parsed);

    } catch (error) {
        console.error("Flashcards Error:", error.message);
        res.status(500).json({ error: error.message });
    }
});


// ==========================================
// START SERVER
// ==========================================

app.listen(PORT, () => {
    console.log(`Study-Mind server is running at http://localhost:${PORT}`);
});

