
// ==========================================
// STUDY-MIND - MAIN JAVASCRIPT
// ==========================================

// Show messages
function showMessage(message, type = "info", targetId = "output") {
    const output = document.getElementById(targetId);
    if (!output) return;

    output.textContent = message;
    output.style.display = "block";
    output.style.padding = "15px";
    output.style.borderRadius = "10px";
    output.style.marginTop = "15px";
    output.style.whiteSpace = "pre-wrap";

    if (type === "error") {
        output.style.background = "#fee2e2";
        output.style.color = "#991b1b";
    } else if (type === "success") {
        output.style.background = "#dcfce7";
        output.style.color = "#166534";
    } else {
        output.style.background = "#eef2ff";
        output.style.color = "#3730a3";
    }
}

function renderMarkdown(content, targetId) {
    const output = document.getElementById(targetId);
    if (!output) return;

    if (typeof marked === "undefined" || typeof DOMPurify === "undefined") {
        output.textContent = content;
        return;
    }

    const html = marked.parse(content);
    output.innerHTML = DOMPurify.sanitize(html);
    output.classList.add("ai-answer");
    output.style.display = "block";
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

async function postJSON(url, body) {
    const response = await fetch(url, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
    });

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || data.message || "Something went wrong.");
    }

    return data;
}

async function runWithLoading(button, loadingText, task, targetId) {
    const originalText = button ? button.textContent : "";

    if (button) {
        button.disabled = true;
        button.textContent = loadingText;
    }

    try {
        await task();
    } catch (error) {
        showMessage(error.message || "Something went wrong.", "error", targetId);
    } finally {
        if (button) {
            button.disabled = false;
            button.textContent = originalText;
        }
    }
}


// ==========================================
// 1. EXPLAIN TOPIC
// ==========================================

async function explain() {
    const topic = document.getElementById("topic").value.trim();

    if (!topic) {
        showMessage("Please enter a topic first.", "error", "explainOutput");
        return;
    }

    const button = document.activeElement;

    await runWithLoading(button, "Generating Explanation...", async () => {
        showMessage("Generating your explanation. Please wait...", "info", "explainOutput");

        const data = await postJSON("/explain", { topic });

        if (!data.explanation) {
            throw new Error("Explanation was not received.");
        }

        renderMarkdown(data.explanation, "explainOutput");
    }, "explainOutput");
}


// ==========================================
// 2. SUMMARIZE NOTES
// ==========================================

async function summarize() {
    const notes = document.getElementById("notes").value.trim();

    if (!notes) {
        showMessage("Please enter your notes first.", "error", "summaryOutput");
        return;
    }

    const button = document.activeElement;

    await runWithLoading(button, "Summarizing...", async () => {
        showMessage("Your notes are being summarized...", "info", "summaryOutput");

        const data = await postJSON("/summarize", { notes });

        if (!data.summary) {
            throw new Error("Summary was not received.");
        }

        renderMarkdown(data.summary, "summaryOutput");
    }, "summaryOutput");
}


// ==========================================
// 3. QUIZ RENDERING AND SCORING
// ==========================================

function renderQuiz(quiz) {
    const container = document.getElementById("quizContainer");

    if (!Array.isArray(quiz) || quiz.length === 0) {
        showMessage("No quiz questions were generated.", "error", "quizContainer");
        return;
    }

    let score = 0;
    let answered = 0;

    function displayQuiz() {
        let html = `
            <div class="quiz-progress">
                <h3>Quiz Progress</h3>
                <p id="quizProgress">Progress: ${answered}/${quiz.length} questions</p>
                <p id="quizScore">Current Score: ${score}/${quiz.length}</p>
                <div style="background:#e5e7eb;height:9px;border-radius:10px;overflow:hidden;">
                    <div id="quizProgressBar" style="height:100%;width:0%;background:#7c3aed;transition:width .3s;"></div>
                </div>
            </div>
        `;

        quiz.forEach((q, index) => {
            html += `
                <div class="quiz-question" id="question-${index}">
                    <h3>Q${index + 1}. ${escapeHTML(q.question)}</h3>
                    <div class="quiz-options">
            `;

            q.options.forEach(option => {
                html += `
                    <button type="button"
                        class="quiz-option"
                        data-question="${index}"
                        data-answer="${escapeHTML(option)}"
                        style="display:block;width:100%;margin:8px 0;padding:12px;text-align:left;cursor:pointer;">
                        ${escapeHTML(option)}
                    </button>
                `;
            });

            html += `
                    </div>
                    <p class="quiz-feedback" id="feedback-${index}"></p>
                </div>
            `;
        });

        html += `<div id="quizResult"></div>`;
        container.innerHTML = html;

        container.querySelectorAll(".quiz-option").forEach(button => {
            button.addEventListener("click", () => {
                checkAnswer(
                    Number(button.dataset.question),
                    button.dataset.answer
                );
            });
        });
    }

    function checkAnswer(questionIndex, selectedAnswer) {
        const q = quiz[questionIndex];
        const questionElement = document.getElementById(`question-${questionIndex}`);
        const feedback = document.getElementById(`feedback-${questionIndex}`);

        if (questionElement.dataset.answered === "true") return;

        questionElement.dataset.answered = "true";
        answered++;

        const buttons = questionElement.querySelectorAll(".quiz-option");

        buttons.forEach(button => {
            button.disabled = true;
            button.style.cursor = "not-allowed";

            if (button.dataset.answer === q.answer) {
                button.style.background = "#dcfce7";
                button.style.borderColor = "#16a34a";
                button.style.color = "#166534";
            }
        });

        if (selectedAnswer === q.answer) {
            score++;
            feedback.textContent = "Correct answer!";
            feedback.style.color = "#16a34a";
        } else {
            feedback.textContent = `Incorrect. Correct answer: ${q.answer}`;
            feedback.style.color = "#dc2626";
        }

        document.getElementById("quizProgress").textContent =
            `Progress: ${answered}/${quiz.length} questions`;

        document.getElementById("quizScore").textContent =
            `Current Score: ${score}/${quiz.length}`;

        document.getElementById("quizProgressBar").style.width =
            `${(answered / quiz.length) * 100}%`;

        if (answered === quiz.length) {
            showFinalResult();
        }
    }

    function showFinalResult() {
        const accuracy = Math.round((score / quiz.length) * 100);
        const result = document.getElementById("quizResult");

        result.innerHTML = `
            <div class="quiz-result" style="margin-top:20px;padding:20px;border-radius:12px;background:#eef2ff;">
                <h2>Quiz Completed!</h2>
                <h3>Your Final Score: ${score}/${quiz.length}</h3>
                <p>Accuracy: ${accuracy}%</p>
                <button id="retakeQuiz" type="button">Retake Quiz</button>
            </div>
        `;

        document.getElementById("retakeQuiz").addEventListener("click", () => {
            renderQuiz(quiz);
        });
    }

    displayQuiz();
}


// ==========================================
// 4. GENERATE QUIZ
// ==========================================

async function generateQuiz() {
    const topic = document.getElementById("quizTopic").value.trim();

    if (!topic) {
        showMessage("Please enter a topic for your quiz.", "error", "quizContainer");
        return;
    }

    const button = document.activeElement;

    await runWithLoading(button, "Generating Quiz...", async () => {
        showMessage("Generating your quiz. Please wait...", "info", "quizContainer");

        const data = await postJSON("/quiz", { topic });

        if (!Array.isArray(data.quiz) || data.quiz.length === 0) {
            throw new Error("No quiz questions received.");
        }

        renderQuiz(data.quiz);
    }, "quizContainer");
}


// ==========================================
// 5. GENERATE FLASHCARDS
// ==========================================

async function generateFlashcards() {
    const topic = document.getElementById("flashcardTopic").value.trim();

    if (!topic) {
        showMessage("Please enter a topic for flashcards.", "error", "flashcardsOutput");
        return;
    }

    const button = document.activeElement;

    await runWithLoading(button, "Generating Flashcards...", async () => {
        const output = document.getElementById("flashcardsOutput");

        showMessage("Creating your flashcards. Please wait...", "info", "flashcardsOutput");

        const data = await postJSON("/flashcards", { topic });

        if (!Array.isArray(data.flashcards) || data.flashcards.length === 0) {
            throw new Error("No flashcards were generated.");
        }

        output.innerHTML = "";

        const heading = document.createElement("h3");
        heading.textContent = "Your Flashcards";
        output.appendChild(heading);

        const grid = document.createElement("div");
        grid.className = "flashcards-grid";

        data.flashcards.forEach(card => {
            const flashcard = document.createElement("div");
            flashcard.className = "flashcard";
            flashcard.tabIndex = 0;
            flashcard.setAttribute("role", "button");
            flashcard.setAttribute("aria-label", "Click to flip flashcard");

            flashcard.innerHTML = `
                <div class="flashcard-inner">
                    <div class="flashcard-front">
                        <span>QUESTION</span>
                        <h3>${escapeHTML(card.front)}</h3>
                        <small>Click to reveal answer</small>
                    </div>
                    <div class="flashcard-back">
                        <span>ANSWER</span>
                        <p>${escapeHTML(card.back)}</p>
                        <small>Click to see question</small>
                    </div>
                </div>
            `;

            function flipCard() {
                flashcard.classList.toggle("flipped");
            }

            flashcard.addEventListener("click", flipCard);

            flashcard.addEventListener("keydown", event => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    flipCard();
                }
            });

            grid.appendChild(flashcard);
        });

        output.appendChild(grid);

        const successMessage = document.createElement("p");
        successMessage.textContent = `${data.flashcards.length} flashcards generated successfully!`;
        successMessage.style.color = "#16a34a";
        successMessage.style.marginTop = "15px";

        output.appendChild(successMessage);
    }, "flashcardsOutput");
}


// ==========================================
// 6. COPY NOTES
// ==========================================

function copyExplainNotes() {
    const output = document.getElementById("explainOutput");

    if (!output || !output.innerText.trim()) {
        showMessage("Please generate notes first.", "error", "explainOutput");
        return;
    }

    navigator.clipboard.writeText(output.innerText)
        .then(() => {
            showMessage("Notes copied successfully!", "success", "explainOutput");
        })
        .catch(() => {
            showMessage("Unable to copy notes. Please try again.", "error", "explainOutput");
        });
}


// ==========================================
// 7. DOWNLOAD PDF
// ==========================================

function downloadExplainPDF() {
    const output = document.getElementById("explainOutput");

    if (!output || !output.innerText.trim()) {
        showMessage("Please generate notes first.", "error", "explainOutput");
        return;
    }

    if (typeof html2pdf === "undefined") {
        showMessage("PDF library is not loaded. Please refresh the page.", "error", "explainOutput");
        return;
    }

    const options = {
        margin: 12,
        filename: "Study-Mind-Notes.pdf",
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" }
    };

    html2pdf().set(options).from(output).save();
}


// ==========================================
// 8. TEXT TO SPEECH - VOICE SELECTION
// ==========================================

let explainSpeech = null;
let availableSpeechVoices = [];

function loadSpeechVoices() {
    if (!("speechSynthesis" in window)) return;

    availableSpeechVoices = window.speechSynthesis.getVoices();

    const select = document.getElementById("speechVoice");
    if (!select) return;

    const previousValue = select.value;
    select.innerHTML = "";

    if (availableSpeechVoices.length === 0) {
        select.innerHTML = '<option value="">No voices available</option>';
        return;
    }

    availableSpeechVoices.forEach((voice, index) => {
        const option = document.createElement("option");
        option.value = index;
        option.textContent = `${voice.name} (${voice.lang})`;
        select.appendChild(option);
    });

    const preferred = availableSpeechVoices.findIndex(voice =>
        voice.lang.toLowerCase().startsWith("en-in")
    );

    if (
        previousValue !== "" &&
        availableSpeechVoices[Number(previousValue)]
    ) {
        select.value = previousValue;
    } else if (preferred !== -1) {
        select.value = preferred;
    }
}

if ("speechSynthesis" in window) {
    loadSpeechVoices();
    window.speechSynthesis.addEventListener(
        "voiceschanged",
        loadSpeechVoices
    );
}

function speakText(text) {
    if (!("speechSynthesis" in window)) {
        showMessage("Your browser does not support text-to-speech.", "error", "explainOutput");
        return;
    }

    if (!text.trim()) return;

    window.speechSynthesis.cancel();

    explainSpeech = new SpeechSynthesisUtterance(text);

    const select = document.getElementById("speechVoice");
    const rate = document.getElementById("speechRate");

    if (select && select.value !== "") {
        explainSpeech.voice =
            availableSpeechVoices[Number(select.value)] || null;
    }

    explainSpeech.rate = rate ? Number(rate.value) : 0.9;
    explainSpeech.pitch = 1;
    explainSpeech.volume = 1;

    window.speechSynthesis.speak(explainSpeech);
}

function speakExplainNotes() {
    const output = document.getElementById("explainOutput");

    if (!output || !output.innerText.trim()) {
        showMessage("Please generate an explanation first.", "error", "explainOutput");
        return;
    }

    speakText(output.innerText);
}

function previewExplainVoice() {
    speakText(
        "Hello! Welcome to Study Mind. Let's make learning simple and enjoyable."
    );
}

function pauseExplainSpeech() {
    if (window.speechSynthesis.speaking) {
        window.speechSynthesis.pause();
    }
}

function resumeExplainSpeech() {
    if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
    }
}

function stopExplainSpeech() {
    if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
    }
}
