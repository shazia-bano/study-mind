
// ==========================================
// STUDY-MIND - MAIN JAVASCRIPT
// ==========================================
let currentExplainNotes = "";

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

    currentExplainNotes = data.explanation;
    renderMarkdown(currentExplainNotes, "explainOutput");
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
    const analytics = getAnalytics();

    analytics.quizzes.push({
      score: accuracy,
      date: new Date().toLocaleString()
    });

    saveAnalytics(analytics);

    addLearningActivity(
      `Completed a quiz with ${score}/${quiz.length} correct answers (${accuracy}%).`
    );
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
    const analytics = getAnalytics();

    analytics.flashcards += data.flashcards.length;

    saveAnalytics(analytics);

    addLearningActivity(
      `Generated ${data.flashcards.length} flashcards on ${topic}.`
    );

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


// ==========================================
// 9. SAVED NOTES
// ==========================================

function getSavedNotes() {
  try {
    const notes = JSON.parse(
      localStorage.getItem("studyMindSavedNotes") || "[]"
    );

    return Array.isArray(notes) ? notes : [];
  } catch (error) {
    return [];
  }
}


async function saveExplainNotes() {
    const topic = document.getElementById("topic").value.trim();

    if (!currentExplainNotes) {
        showMessage(
            "Please generate an explanation first.",
            "error",
            "explainOutput"
        );
        return;
    }

    const notes = getSavedNotes();

    const newNote = {
        id: Date.now().toString(),
        title: topic || "Untitled Notes",
        content: currentExplainNotes,
        createdAt: new Date().toLocaleString()
    };

    notes.unshift(newNote);

    localStorage.setItem(
        "studyMindSavedNotes",
        JSON.stringify(notes)
    );

    loadSavedNotes();

    addLearningActivity("Saved notes: " + newNote.title);

    const synced = await syncStudentDataToCloud();

    if (synced) {
        showMessage(
            "Notes saved successfully!",
            "success",
            "explainOutput"
        );
    } else {
        showMessage(
            "Notes saved locally, but cloud sync failed.",
            "error",
            "explainOutput"
        );
    }
}



function loadSavedNotes() {
    const container = document.getElementById("savedNotesList");

    if (!container) return;

    const searchInput = document.getElementById("searchSavedNotes");
    const sortSelect = document.getElementById("sortSavedNotes");

    const searchTerm = searchInput
        ? searchInput.value.trim().toLowerCase()
        : "";

    const sortOrder = sortSelect ? sortSelect.value : "newest";

    let notes = getSavedNotes();

    // Search notes by title
    notes = notes.filter(note =>
        (note.title || "").toLowerCase().includes(searchTerm)
    );

    // Sort notes by creation date
    notes.sort((a, b) => {
        const dateA = Number(a.id) || 0;
        const dateB = Number(b.id) || 0;

        return sortOrder === "oldest"
            ? dateA - dateB
            : dateB - dateA;
    });

    container.innerHTML = "";

    if (notes.length === 0) {
        container.textContent = searchTerm
            ? "No notes found matching your search."
            : "No saved notes yet. Save an explanation to see it here.";
        return;
    }

    notes.forEach(note => {
        const card = document.createElement("div");
        card.className = "saved-note-card";

        const title = document.createElement("h3");
        title.textContent = note.title;

        const date = document.createElement("p");
        date.textContent = note.createdAt;

        const openButton = document.createElement("button");
        openButton.type = "button";
        openButton.textContent = "Open Notes";
        openButton.addEventListener("click", () => {
            openSavedNote(note.id);
        });

        const deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.textContent = "Delete";
        deleteButton.addEventListener("click", () => {
            deleteSavedNote(note.id);
        });

        card.append(title, date, openButton, deleteButton);
        container.appendChild(card);
    });
}

function openSavedNote(id) {
  const note = getSavedNotes().find(item => item.id === id);

  if (!note) return;

  document.getElementById("savedNoteTitle").textContent = note.title;

  renderMarkdown(note.content, "savedNoteContent");

  document.getElementById("savedNotesList").hidden = true;
  document.getElementById("savedNoteViewer").hidden = false;
}

function closeSavedNote() {
  document.getElementById("savedNoteViewer").hidden = true;
  document.getElementById("savedNotesList").hidden = false;
}

async function deleteSavedNote(id) {
    const updatedNotes = getSavedNotes().filter(
        note => note.id !== id
    );

    localStorage.setItem(
        "studyMindSavedNotes",
        JSON.stringify(updatedNotes)
    );

    closeSavedNote();
    loadSavedNotes();
    addLearningActivity("Deleted a saved note.");

    const synced = await syncStudentDataToCloud();

    if (!synced) {
        console.error("Deleted note could not be synced with MongoDB.");
    }
}

// ==========================================
// 10. LEARNING ANALYTICS
// ==========================================

function getAnalytics() {
    try {
        const userId = localStorage.getItem("studyMindUserId");
        const key = userId
            ? "studyMindAnalytics_" + userId
            : "studyMindAnalytics";

        return JSON.parse(
            localStorage.getItem(key) ||
            '{"quizzes":[],"flashcards":0,"activities":[]}'
        );
    } catch (error) {
        return {
            quizzes: [],
            flashcards: 0,
            activities: []
        };
    }
}

function saveAnalytics(data) {
    const userId = localStorage.getItem("studyMindUserId");

    const key = userId
        ? "studyMindAnalytics_" + userId
        : "studyMindAnalytics";

    localStorage.setItem(key, JSON.stringify(data));
}

function addLearningActivity(message) {
    const analytics = getAnalytics();

    analytics.activities.unshift({
        message: message,
        date: new Date().toLocaleString()
    });

    analytics.activities = analytics.activities.slice(0, 10);

    saveAnalytics(analytics);

    // Track the study day
    trackStudyDay();

    updateLearningAnalytics();
    renderWeeklyStudyChart();
}


function updateLearningAnalytics() {
  const analytics = getAnalytics();
  const savedNotes = getSavedNotes();

  const totalNotes = document.getElementById("totalSavedNotes");
  const totalQuizzes = document.getElementById("totalQuizzes");
  const averageScore = document.getElementById("averageQuizScore");
  const totalFlashcards = document.getElementById("totalFlashcards");
  const recentActivity = document.getElementById("recentActivity");

  if (totalNotes) {
    totalNotes.textContent = savedNotes.length;
  }

  if (totalQuizzes) {
    totalQuizzes.textContent = analytics.quizzes.length;
  }

  if (averageScore) {
    const average = analytics.quizzes.length
      ? Math.round(
        analytics.quizzes.reduce((sum, quiz) => sum + quiz.score, 0) /
        analytics.quizzes.length
      )
      : 0;

    averageScore.textContent = average + "%";
  }

  if (totalFlashcards) {
    totalFlashcards.textContent = analytics.flashcards;
  }

  if (recentActivity) {
    recentActivity.innerHTML = "";

    if (!analytics.activities.length) {
      recentActivity.textContent =
        "No learning activity yet. Start learning to see your progress!";
    } else {
      analytics.activities.forEach(activity => {
        const item = document.createElement("div");
        item.className = "activity-item";

        const message = document.createElement("p");
        message.textContent = activity.message;

        const date = document.createElement("small");
        date.textContent = activity.date;

        item.append(message, date);
        recentActivity.appendChild(item);
      });
    }
  }
}

// Update analytics when dashboard loads
document.addEventListener("DOMContentLoaded", () => {
    updateLearningAnalytics();
    updateStudyStreak();
    renderWeeklyStudyChart();
});


// ==========================================
// NAVIGATION
// ==========================================

function showSection(sectionId, clickedButton) {
    document.querySelectorAll(".page-section").forEach(section => {
        section.hidden = true;
    });

    const selectedSection = document.getElementById(sectionId);

    if (selectedSection) {
        selectedSection.hidden = false;
    }

    document.querySelectorAll(".nav-item").forEach(button => {
        button.classList.remove("active");
    });

    if (clickedButton && clickedButton.classList.contains("nav-item")) {
        clickedButton.classList.add("active");
    } else {
        const navButton = document.querySelector(
            `.nav-item[onclick*="${sectionId}"]`
        );

        if (navButton) {
            navButton.classList.add("active");
        }
    }

    if (sectionId === "saved-notes-section") {
        loadSavedNotes();
    }

    if (sectionId === "dashboard-section") {
        updateLearningAnalytics();
    }
}

// ==========================================
// STUDY STREAK TRACKER
// ==========================================

function getLocalDateKey(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


function getStudyStreakStorageKey() {
    const userId = localStorage.getItem("studyMindUserId");

    return userId
        ? "studyMindStreak_" + userId
        : "studyMindStreak";
}

function getStudyStreakData() {
    try {
        const data = JSON.parse(
            localStorage.getItem(getStudyStreakStorageKey()) ||
            '{"dates":[]}'
        );

        return {
            dates: Array.isArray(data.dates) ? data.dates : []
        };
    } catch (error) {
        return { dates: [] };
    }
}


function trackStudyDay() {
    const data = getStudyStreakData();
    const today = getLocalDateKey();

    if (!data.dates.includes(today)) {
        data.dates.push(today);
    }

    data.dates.sort();

    localStorage.setItem(
        "studyMindStreak",
        JSON.stringify(data)
    );

    updateStudyStreak();
}

function updateStudyStreak() {
    const data = getStudyStreakData();
    const dates = data.dates;

    const currentElement = document.getElementById("currentStreak");
    const longestElement = document.getElementById("longestStreak");
    const lastElement = document.getElementById("lastStudyDate");

    if (!currentElement || !longestElement || !lastElement) return;

    if (dates.length === 0) {
        currentElement.textContent = "0 Days";
        longestElement.textContent = "0 Days";
        lastElement.textContent = "Not yet";
        return;
    }

    const dateSet = new Set(dates);
    const today = new Date();
    const todayKey = getLocalDateKey(today);

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    const yesterdayKey = getLocalDateKey(yesterday);

    let currentStreak = 0;
    let checkDate = new Date(today);

    if (!dateSet.has(todayKey)) {
        if (dateSet.has(yesterdayKey)) {
            checkDate = yesterday;
        } else {
            checkDate = null;
        }
    }

    while (checkDate && dateSet.has(getLocalDateKey(checkDate))) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
    }

    let longestStreak = 0;
    let runningStreak = 0;
    let previousDate = null;

    dates.forEach(dateKey => {
        const currentDate = new Date(dateKey + "T12:00:00");

        if (previousDate) {
            const difference = Math.round(
                (currentDate - previousDate) / 86400000
            );

            runningStreak = difference === 1 ? runningStreak + 1 : 1;
        } else {
            runningStreak = 1;
        }

        longestStreak = Math.max(longestStreak, runningStreak);
        previousDate = currentDate;
    });

    currentElement.textContent = currentStreak + " Days";
    longestElement.textContent = longestStreak + " Days";

    const lastDate = new Date(dates[dates.length - 1] + "T12:00:00");

    lastElement.textContent = lastDate.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}


// ==========================================
// WEEKLY STUDY ACTIVITY CHART
// ==========================================

function renderWeeklyStudyChart() {
    const chart = document.getElementById("weeklyChart");
    const totalElement = document.getElementById("weeklyTotal");

    if (!chart || !totalElement) return;

    const analytics = getAnalytics();
    const activities = analytics.activities || [];

    const today = new Date();
    const currentDay = today.getDay();

    // Find Monday of the current week
    const monday = new Date(today);
    monday.setDate(today.getDate() - (currentDay === 0 ? 6 : currentDay - 1));
    monday.setHours(0, 0, 0, 0);

    const weekData = [];

    for (let i = 0; i < 7; i++) {
        const date = new Date(monday);
        date.setDate(monday.getDate() + i);

        const dateKey = getLocalDateKey(date);

        const count = activities.filter(activity => {
            const activityDate = new Date(
                activity.timestamp || activity.date
            );

            if (Number.isNaN(activityDate.getTime())) return false;

            return getLocalDateKey(activityDate) === dateKey;
        }).length;

        weekData.push({
            label: date.toLocaleDateString("en-US", {
                weekday: "short"
            }),
            count: count,
            dateKey: dateKey
        });
    }

    const total = weekData.reduce(
        (sum, day) => sum + day.count,
        0
    );

    const maxCount = Math.max(
        1,
        ...weekData.map(day => day.count)
    );

    totalElement.textContent =
        total + (total === 1 ? " Activity" : " Activities");

    chart.innerHTML = "";

    weekData.forEach(day => {
        const dayContainer = document.createElement("div");
        dayContainer.className = "weekly-chart-day";

        if (day.dateKey === getLocalDateKey()) {
            dayContainer.classList.add("today");
        }

        const barArea = document.createElement("div");
        barArea.className = "weekly-chart-bar-area";

        const bar = document.createElement("div");
        bar.className = "weekly-chart-bar";

        const height = day.count === 0
            ? 4
            : Math.max(8, (day.count / maxCount) * 140);

        bar.style.height = height + "px";
        bar.title = day.count + " activities";

        const label = document.createElement("span");
        label.textContent = day.label;

        dayContainer.append(barArea, label);
        barArea.appendChild(bar);
        chart.appendChild(dayContainer);
    });
}


// ===== DARK MODE TOGGLE =====

function applyTheme(theme) {
    const isDark = theme === "dark";

    document.body.classList.toggle("dark-mode", isDark);

    const toggleButton = document.getElementById("themeToggle");

    if (toggleButton) {
        toggleButton.innerHTML = isDark
            ? '<i data-lucide="sun"></i><span>Light Mode</span>'
            : '<i data-lucide="moon"></i><span>Dark Mode</span>';

        if (window.lucide) {
            lucide.createIcons();
        }
    }
}

function toggleTheme() {
    const currentTheme = localStorage.getItem("studyMindTheme") || "light";

    const newTheme = currentTheme === "dark" ? "light" : "dark";

    localStorage.setItem("studyMindTheme", newTheme);

    applyTheme(newTheme);
}

// Load saved theme
document.addEventListener("DOMContentLoaded", () => {
    const savedTheme = localStorage.getItem("studyMindTheme") || "light";
    applyTheme(savedTheme);
});


// ===== STUDENT PROFILE =====


async function saveStudentProfile() {
    const profile = {
        name: document.getElementById("studentName").value.trim(),
        college: document.getElementById("collegeName").value.trim(),
        course: document.getElementById("studentCourse").value.trim(),
        year: document.getElementById("studentYear").value
    };

    if (!profile.name) {
        showProfileMessage("Please enter your name.", "error");
        return;
    }

    localStorage.setItem("studyMindProfile", JSON.stringify(profile));

    showProfileMessage("Profile saved successfully!", "success");
    updateWelcomeHeading(profile.name);

    const synced = await syncStudentDataToCloud();

    if (!synced) {
        showProfileMessage(
            "Profile saved locally, but cloud sync failed.",
            "error"
        );
    }
}

function loadStudentProfile() {
    const savedProfile = localStorage.getItem("studyMindProfile");

    if (!savedProfile) {
        updateWelcomeHeading("");
        updateDashboardProfile({});
        return;
    }

    try {
        const profile = JSON.parse(savedProfile);

        document.getElementById("studentName").value = profile.name || "";
        document.getElementById("collegeName").value = profile.college || "";
        document.getElementById("studentCourse").value = profile.course || "";
        document.getElementById("studentYear").value = profile.year || "";

        updateWelcomeHeading(profile.name);
        updateDashboardProfile(profile);

    } catch (error) {
        console.error("Unable to load student profile:", error);
    }
}

function updateDashboardProfile(profile) {
    const name = profile.name || "Student Name";

    const nameElement = document.getElementById("dashboardStudentName");
    const collegeElement = document.getElementById("dashboardCollege");
    const courseElement = document.getElementById("dashboardCourse");
    const yearElement = document.getElementById("dashboardYear");
    const avatarElement = document.getElementById("studentAvatar");

    if (nameElement) nameElement.textContent = name;

    if (collegeElement) {
        collegeElement.textContent = profile.college || "College / University";
    }

    if (courseElement) {
        courseElement.textContent = profile.course || "Course / Branch";
    }

    if (yearElement) {
        yearElement.textContent = profile.year || "Academic Year";
    }

    if (avatarElement) {
        const initials = name === "Student Name"
            ? "S"
            : name.split(/\s+/).filter(Boolean).slice(0, 2)
                .map(word => word.charAt(0).toUpperCase()).join("");

        avatarElement.textContent = initials;
    }

    const sidebarName = document.getElementById("sidebarStudentName");
    const sidebarAvatar = document.getElementById("sidebarAvatar");

    if (sidebarName) {
        sidebarName.textContent = profile.name || "Student Name";
    }

    if (sidebarAvatar) {
        sidebarAvatar.textContent = initials;
    }

}

function updateWelcomeHeading(name) {
    const heading = document.getElementById("welcomeHeading");

    if (!heading) return;

    heading.textContent = name
        ? `Welcome back, ${name}!`
        : "Welcome to Study-Mind!";
}

function showProfileMessage(message, type) {
    const output = document.getElementById("profileMessage");

    if (!output) return;

    output.textContent = message;
    output.style.color = type === "error" ? "#dc2626" : "#059669";
    output.style.marginTop = "15px";
}

document.addEventListener("DOMContentLoaded", loadStudentProfile);

// ===== CHECK STUDENT AUTHENTICATION =====

document.addEventListener("DOMContentLoaded", async () => {
    try {
        const response = await fetch("/api/auth/me", {
            method: "GET",
            credentials: "same-origin"
        });

        if (response.status === 401) {
            window.location.replace("/auth.html");
            return;
        }

        if (!response.ok) {
            console.error("Unable to verify login status.");
            return;
        }

        const data = await response.json();
        localStorage.setItem("studyMindUserId", data.user.id);

        if (!data.authenticated) {
            window.location.replace("/auth.html");
            return;
        }
        localStorage.setItem("studyMindUserId", data.user.id);

        // Display logged-in student's name
        const welcomeHeading = document.getElementById("welcomeHeading");

        if (welcomeHeading && data.user.name) {
            welcomeHeading.textContent =
                "Welcome back, " + data.user.name + "!";
        }

        const dashboardStudentName =
            document.getElementById("dashboardStudentName");

        if (dashboardStudentName && data.user.name) {
            dashboardStudentName.textContent = data.user.name;
        }
        // Load profile and saved notes from MongoDB
        await loadStudentDataFromCloud(data.user.id);

    } catch (error) {
        console.error("Authentication check failed:", error);
    }
});


// ===== SYNC STUDENT DATA WITH MONGODB =====
async function syncStudentDataToCloud() {
    try {
        const profile = JSON.parse(
            localStorage.getItem("studyMindProfile") || "{}"
        );

        const savedNotes = JSON.parse(
            localStorage.getItem("studyMindSavedNotes") || "[]"
        );

        const response = await fetch("/api/student/data", {
            method: "PUT",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                profile: {
                    name: profile.name || "",
                    college: profile.college || "",
                    course: profile.course || "",
                    year: profile.year || ""
                },
                savedNotes: savedNotes
            })
        });

        const data = await response.json();

        if (!response.ok) {
            console.error("Cloud Sync Error:", data.error);
            return false;
        }

        console.log("Student data synced with MongoDB successfully.");
        return true;

    } catch (error) {
        console.error("Cloud Sync Error:", error);
        return false;
    }
}


// ===== LOAD STUDENT DATA FROM MONGODB =====
async function loadStudentDataFromCloud(userId) {
    try {
        const response = await fetch("/api/student/data", {
            method: "GET",
            credentials: "same-origin"
        });

        const data = await response.json();

        if (!response.ok) {
            console.error("Cloud Data Load Error:", data.error);
            return false;
        }

        // Always load data belonging to the logged-in account.
        // Never upload existing browser data automatically.
        localStorage.setItem(
            "studyMindProfile",
            JSON.stringify(data.profile || {})
        );

        localStorage.setItem(
            "studyMindSavedNotes",
            JSON.stringify(data.savedNotes || [])
        );

        if (typeof loadStudentProfile === "function") {
            loadStudentProfile();
        }

        if (typeof loadSavedNotes === "function") {
            loadSavedNotes();
        }

        console.log("Student data loaded from MongoDB successfully.");
        return true;

    } catch (error) {
        console.error("Cloud Data Load Error:", error);
        return false;
    }
}

async function logoutStudent() {
    try {
        const response = await fetch("/api/auth/logout", {
            method: "POST",
            credentials: "same-origin"
        });

        const data = await response.json();

        if (response.ok && data.status === "success") {
            localStorage.removeItem("studyMindUserId");
            window.location.replace("/auth.html");
        } else {
            alert(data.error || "Unable to logout. Please try again.");
        }

    } catch (error) {
        console.error("Logout Error:", error);
        alert("Something went wrong. Please try again.");
    }
}
