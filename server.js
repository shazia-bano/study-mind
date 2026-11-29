
const express = require("express");
const cors = require("cors");
const path = require("path");
require("dotenv").config();

const app = express();
const PORT = 3000;

// ==========================================
// BASIC SETUP
// ==========================================

app.use(cors());
app.use(express.json({ limit: "5mb" }));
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
