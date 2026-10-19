# 🥗 DietAI - Nutrition & Calorie Predictor

DietAI is a full-stack health & nutrition web application that predicts calories and macronutrients for food items and dishes using Machine Learning and AI Vision.

---

## 🚀 Tech Stack
- **Frontend:** React (Vite), Modern Dark-Mode UI
- **Backend:** FastAPI (Python), Uvicorn
- **Machine Learning / AI:** Random Forest Regressor & Google Gemini Vision API

---

## 🛠️ Getting Started (Local Setup)

### 1. Prerequisites
Make sure you have installed on your system:
- [Node.js](https://nodejs.org/) (v18+)
- [Python](https://www.python.org/) (v3.10+)
- Git

---

### 2. Backend Setup
1. Open a terminal and navigate to the backend folder:
   ```bash
   cd Backend
   ```
2. (Optional but recommended) Create and activate a virtual environment:
   ```bash
   python -m venv venv
   # On Windows:
   venv\Scripts\activate
   # On Mac/Linux:
   source venv/bin/activate
   ```
3. Install required Python packages:
   ```bash
   pip install fastapi uvicorn scikit-learn pandas numpy joblib python-dotenv google-generativeai pillow
   ```
4. Create a `.env` file inside the `Backend` directory and add your Gemini API key:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
5. Start the FastAPI backend server:
   ```bash
   uvicorn main:app --reload --port 8000
   ```
   * The backend will run at: `http://localhost:8000`
   * Interactive API docs: `http://localhost:8000/docs`

---

### 3. Frontend Setup
1. Open a new terminal window and navigate to the frontend folder:
   ```bash
   cd Frontend
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
   * The app will run at: `http://localhost:5173`

---

## 🌿 Git Branching Workflow for Collaborators
1. Clone the repository:
   ```bash
   git clone https://github.com/ndeekshithrao87-png/DietAI.git
   cd DietAI
   ```
2. Create your own feature branch:
   ```bash
   git checkout -b feature/<your-name-or-feature>
   ```
3. Make your changes, then commit and push to GitHub:
   ```bash
   git add .
   git commit -m "Describe your changes"
   git push -u origin feature/<your-name-or-feature>
   ```
4. Open a **Pull Request (PR)** on GitHub to merge your branch into `main`.
