
# Study-Mind

### AI-Powered Learning Assistant

Study-Mind is a web-based AI learning assistant designed to make studying more efficient and accessible. It helps students understand complex topics, summarize study materials, practice through interactive quizzes, and create flashcards for effective revision.

## Features

- **AI Topic Explanation:** Generates structured and easy-to-understand explanations of academic topics.
- **Smart Note Summarization:** Converts lengthy study materials into concise summaries.
- **Interactive Quiz Generation:** Creates multiple-choice quizzes with instant feedback and final scores.
- **Flashcard Generation:** Generates interactive flashcards to support active recall and revision.
- **Text-to-Speech:** Allows students to listen to generated explanations with voice selection and playback controls.
- **PDF Export:** Download generated explanations as PDF files.
- **Copy Notes:** Copy generated study notes for later use.

## Technology Stack

**Frontend**
- HTML5
- CSS3
- JavaScript
- Lucide Icons
- Marked.js
- DOMPurify

**Backend**
- Node.js
- Express.js
- Groq API

## Project Structure

    study-mind/
    ├── public/
    │   ├── index.html
    │   ├── style.css
    │   └── script.js
    ├── server.js
    ├── package.json
    ├── package-lock.json
    ├── .gitignore
    └── README.md

## Installation and Setup

### 1. Clone the Repository

    git clone https://github.com/shazia-bano/study-mind.git

### 2. Navigate to the Project Directory

    cd study-mind

### 3. Install Dependencies

    npm install

### 4. Configure Environment Variables

Create a `.env` file in the project root directory and add your Groq API key:

    GROQ_API_KEY=your_groq_api_key

### 5. Start the Application

    npm start

### 6. Open in Browser

    http://localhost:3000

## Usage

1. Open the Study-Mind dashboard.
2. Select the learning tool you want to use.
3. Enter a topic or paste your study notes.
4. Generate explanations, summaries, quizzes, or flashcards.
5. Review and save your learning material.

## Future Improvements

- Saved Notes with browser-based persistence.
- User authentication and personalized dashboards.
- Learning progress tracking.
- Improved AI-powered study recommendations.
- Cloud-based storage for study materials.

## Author

**Shazia Bano**

## License

This project is licensed under the MIT License. See the `LICENSE` file for details.
