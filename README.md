# DietAI — Precision Nutrition & AI Meal Companion

DietAI is a full-stack, mobile-adaptive nutrition and meal-planning web & Android PWA application. It combines **lab-measured Indian food composition data (ICMR-IFCT 2017)**, a **CatBoost Multi-Target Regressor**, **Google Gemini AI**, and **Firebase (Auth + Cloud Firestore)** to deliver accurate calorie/macro tracking, personalized targets, and AI coaching.

- **Live Web & Android PWA:** https://dietai24.web.app
- **Live Backend API:** https://dietai-backend-8fv8.onrender.com

---

## Complete Features & Descriptions

### 1. 3-Tier Hybrid Nutrition Engine (`POST /predict`)
Every food query flows through a strict 3-tier accuracy pipeline so you never get silent, inaccurate guesses:
- **Tier 1 — Exact ICMR-IFCT 2017 Database Lookup:** Matches against **542 verified Indian foods** across **20 categories** (`data/index.csv`) and scales nutrition linearly from 1g to 5,000g.
- **Tier 2 — CatBoost MultiRMSE Supervised Model:** Uses `ml_pipeline/diet_catboost_model.cbm` (overall $R^2 = 0.9091$ on unseen foods) trained with native text (`Food_Name`) and categorical (`Category`) features plus `Portion_Ratio`.
- **Tier 3 — Google Gemini AI Fallback:** Automatically escalates unlisted, restaurant, or mixed dishes (e.g., *Butter Chicken*, *Margherita Pizza*) to Gemini AI (`gemini-3.1-flash-lite` / `3.5-flash-lite` / `3.8-flash` rotation), returning estimated macros alongside a confidence level and reasoning.

### 2. Smart Food Lookup & Autocomplete (`GET /foods`, `GET /categories`)
- Debounced live autocomplete querying the 542-item IFCT database.
- Category dropdown populated from the 20 verified IFCT categories.
- Interactive `− / +` 25g portion stepper, **Quick try** presets (*Bajra*, *Butter Chicken*, *Apple*), and an interactive **SVG macro donut chart** showing Protein/Carbs/Fat calorie percentages.

### 3. Vision AI Meal Scanner (`POST /analyze-image`)
- Drag-and-drop or browse meal photos (JPG, PNG, WEBP) from desktop or Android camera/gallery.
- Uses Gemini Vision to identify the dish, category, estimated portion weight (g), and macronutrient breakdown.

### 4. Natural Language Meal Breakdown (`POST /analyze-meal-text`)
- Type an entire meal in plain English (e.g., *"2 chapatis, 1 bowl dal tadka, and 100g curd"*).
- Gemini decomposes the description into individual portioned items, computes macros for each, and logs them directly to **Today's plate**.

### 5. Personalized User Accounts & Cloud Sync (Firebase Auth + Firestore)
- **Authentication:** Sign in with **Google** or **Email/Password** (with show/hide password toggle), or use **Guest Mode** backed by `localStorage`.
- **Cloud Firestore (`dietai24`):** Syncs profiles, daily logs, and favorites in real time across devices (`users/{uid}`, `users/{uid}/dailyLogs/{YYYY-MM-DD}`, `users/{uid}/favorites/{favId}`).
- **Per-User Security (`firestore.rules`):** Enforces strict `request.auth.uid == userId` ownership and field/range validation on all reads and writes.

### 6. Custom BMR / TDEE Goals & BMI Tracking
- **Mifflin-St Jeor Calculator:** Uses your age, gender, height (cm), weight (kg), activity level, and goal (*Fat loss / Maintain / Lean muscle*) to calculate personalized daily **Calories, Protein, Carbs, Fat, and Water** targets.
- **Dietary Preferences & Allergies:** Stores dietary mode (*Balanced, Vegetarian, Eggetarian, Non-Veg, Vegan*) and avoided ingredients for AI coaching and meal suggestions.
- **Automatic BMI & Weight Check-ins:** Computes and stores **BMI** and category (*Underweight, Normal, Overweight, Obese*) and recalculates targets whenever you log a new weight.

### 7. Multi-Day Meal Log, Favorites, Hydration & 7-Day Trends
- **Date Switcher (`← Today →`):** Browse and log meals for today or any past date.
- **My Usuals (Favorites):** Save any analyzed food with **Save Favorite** and re-log it in one tap from **Today's plate**.
- **Hydration Tracker:** Log water in `250 ml` increments against your daily water goal.
- **7-Day Calorie Trend Chart:** Interactive 7-day bar chart comparing daily intake against your personal calorie target.

### 8. Personalized DietAI Coach (`POST /coach-feedback`)
- Reviews what you ate today against your personal calorie/macro targets, dietary preference, and allergies.
- Returns a **Daily Score (/100)**, concise macro feedback, and specific food suggestions to close protein or calorie gaps.

### 9. "What Should I Eat Next?" Meal Planner (`POST /suggest-meals`)
- Calculates your exact **remaining calories and protein** after meals already eaten today.
- Lets you pick a meal slot (*Next Meal, Lunch, Evening Snack, Dinner, Light / Late Night*) and an optional craving note.
- Suggests 3 tailored, non-repeating dishes with full macros and a one-click **`+ Log`** button.

### 10. Installable Android PWA & Mobile-Adaptive UI
- Responsive editorial layout (`320px`–`1440px+`) with touch-friendly controls and zero horizontal overflow.
- Includes `manifest.webmanifest`, `sw.js`, and 192px/512px PNG icons so Android Chrome can install DietAI directly to your home screen as a standalone app.

---

## Tech Stack & Architecture

- **Frontend:** React 19, Vite (`vite.config.js` with vendor chunk splitting), Firebase Web SDK (`firebase/auth`, `firebase/firestore`), PWA (`manifest.webmanifest`, `sw.js`)
- **Backend:** FastAPI, Uvicorn, Pydantic v2
- **Data & ML:** ICMR-IFCT 2017 (`data/index.csv`), CatBoost MultiRMSE (`ml_pipeline/diet_catboost_model.cbm`), Pandas, NumPy, Scikit-Learn
- **Vision & LLM:** Google Gemini (`google-genai` SDK)
- **Database & Hosting:** Firebase Hosting (`firebase.json`), Firebase Auth, Cloud Firestore (`firestore.rules`), Render (`render.yaml`)
- **Testing & Linting:** Pytest, HTTPX, Oxlint

---

## Getting Started (Local Setup)

### 1. Prerequisites
- **Node.js** (v18+)
- **Python** (v3.10+)

### 2. Backend Setup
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
3. Configure `.env` (or `Backend/.env`) from `.env.example`:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
   PORT=8000
   ```
4. Start the FastAPI server:
   ```bash
   python -m uvicorn Backend.main:app --reload --port 8000
   ```
   - API root: `http://127.0.0.1:8000` (supports both `GET` and `HEAD`)
   - Swagger docs: `http://127.0.0.1:8000/docs`

### 3. Model Training (Optional)
The trained CatBoost model (`ml_pipeline/diet_catboost_model.cbm`) and metadata (`ml_pipeline/diet_catboost_metadata.json`) are already included. To retrain from scratch:
```bash
python ml_pipeline/train_model.py
```

### 4. Frontend & Firebase Setup
1. Create `Frontend/.env`:
   ```env
   VITE_API_URL=http://127.0.0.1:8000
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=...
   VITE_FIREBASE_PROJECT_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=...
   VITE_FIREBASE_MESSAGING_SENDER_ID=...
   VITE_FIREBASE_APP_ID=...
   ```
2. Install and run locally:
   ```bash
   cd Frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.

---

## Running Automated Tests & Checks

```bash
# Backend unit & integration tests
pytest tests/ -v

# Frontend lint & production build
cd Frontend
npm run lint
npm run build
```

---

## Deployment
- **Frontend:** Deployed on Firebase Hosting (`npx -y firebase-tools@latest deploy --only hosting,firestore:rules,auth --project dietai24`).
- **Backend:** Deployed on Render via `render.yaml` (`uvicorn Backend.main:app --host 0.0.0.0 --port $PORT`).

---

## License
MIT License. Nutrition reference data derived from the ICMR-IFCT (Indian Food Composition Tables) 2017.
