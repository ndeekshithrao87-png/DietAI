# DietAI — Precision Nutrition & AI Meal Companion

DietAI is a full-stack nutrition and meal-planning application powered by a **3-Tier Nutrition Engine**:
1. **ICMR - Indian Food Composition Tables (IFCT 2017)** exact lab-measured lookup (542 foods across 20 categories)
2. **CatBoost MultiRMSE** supervised multi-target regression (`ml_pipeline/diet_catboost_model.cbm`, overall $R^2 = 0.9091$)
3. **Google Gemini AI** (`google-genai` SDK) for unlisted cooked dishes, photo scanning, natural-language meal parsing, personalized coaching, and next-meal recommendations

User profiles, goals, BMI, favorites, and daily logs sync in real time with **Firebase Authentication** and **Cloud Firestore**.

---

## Features & Capabilities

1. **3-Tier Nutrition Prediction (`POST /predict`):**
   - Exact IFCT lookup with linear portion scaling (1g–5,000g).
   - CatBoost Multi-Target Regressor (`MultiRMSE`) with native text and categorical features.
   - Automatic escalation to Gemini AI for complex/cooked dishes (e.g., *Butter Chicken*, *Margherita Pizza*) with confidence and reasoning.
2. **Vision AI Food Scanner (`POST /analyze-image`):**
   - Drag-and-drop meal photos to detect dish name, category, portion weight, and macronutrients.
3. **Natural Language Meal Breakdown (`POST /analyze-meal-text`):**
   - Describe a full meal (e.g., *"2 chapatis, 1 bowl dal tadka, and 100g curd"*) to decompose and log each item automatically.
4. **Firebase Auth & Cloud Firestore Sync:**
   - Google Sign-In and Email/Password authentication (with guest `localStorage` fallback).
   - Per-user security rules in `firestore.rules` protecting `users/{uid}`, `dailyLogs/{dateKey}`, and `favorites/{favId}`.
5. **Personalized Goals, BMI & Daily Tracker:**
   - Mifflin-St Jeor BMR/TDEE calculator for custom Calorie, Protein, Carbs, Fat, and Water targets.
   - Automatic BMI & category calculation, weight check-ins, hydration tracker, multi-day date switcher, **My Usuals** one-tap favorites, and a 7-Day Calorie Trend chart.
6. **AI Diet Coach & "What to Eat Next?" (`POST /coach-feedback`, `POST /suggest-meals`):**
   - Evaluates your plate against your personal targets, dietary preference, and allergies, and suggests tailored next meals based on your remaining calorie and macro budget.

---

## Tech Stack & Architecture

- **Frontend:** React 19, Vite, Firebase Web SDK (`firebase/auth`, `firebase/firestore`)
- **Backend:** FastAPI, Uvicorn, Pydantic v2
- **Data & ML:** ICMR-IFCT 2017 (`data/index.csv`), CatBoost MultiRMSE (`ml_pipeline/diet_catboost_model.cbm`), Pandas, NumPy, Scikit-Learn
- **Vision & LLM:** Google Gemini (`google-genai` SDK)
- **Database & Auth:** Firebase Authentication + Cloud Firestore (`firestore.rules`)
- **Testing:** Pytest, HTTPX, Oxlint

---

## Getting Started (Local Setup)

### 1. Prerequisites
- **Node.js** (v18+)
- **Python** (v3.10+)

### 2. Backend & Environment Setup
1. From the project root:
   ```bash
   cd DietAI
   python -m venv .venv
   # Windows:
   .venv\Scripts\activate
   # macOS / Linux:
   source .venv/bin/activate
   ```
2. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Configure `.env` (or `Backend/.env`) from `.env.example` and add your [Google AI Studio](https://aistudio.google.com/) key:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
   PORT=8000
   ```

### 3. Model Training (Optional)
The trained CatBoost model (`ml_pipeline/diet_catboost_model.cbm`) and metadata (`ml_pipeline/diet_catboost_metadata.json`) are ready to use. To retrain from scratch:
```bash
python ml_pipeline/train_model.py
```
This script converts kJ to kcal (`/ 4.184`), disambiguates duplicate food names, splits unique foods 80/20 before portion augmentation to prevent data leakage, and reports per-target $R^2$, MAE, and RMSE on unseen foods.

### 4. Running the Backend Server
```bash
python -m uvicorn Backend.main:app --reload --port 8000
```
- API root: `http://127.0.0.1:8000`
- Swagger docs: `http://127.0.0.1:8000/docs`

### 5. Frontend & Firebase Setup
1. Create `Frontend/.env` with your Firebase Web App config:
   ```env
   VITE_API_URL=http://127.0.0.1:8000
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```
2. Install dependencies and start Vite:
   ```bash
   cd Frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.

---

## Running Automated Tests

```bash
pytest tests/ -v
```
And for the frontend:
```bash
cd Frontend
npm run lint
npm run build
```

---

## License
MIT License. Nutrition reference data derived from the ICMR-IFCT (Indian Food Composition Tables) 2017.
