# 🥗 DietAI - Nutrition & Calorie Predictor

DietAI is a full-stack health & nutrition application that delivers exact macronutrient and calorie tracking using the **ICMR - Indian Food Composition Tables (IFCT 2017)** dataset, combined with a **Machine Learning Random Forest model** for custom items and **Google Gemini Vision & AI** for photo and natural language meal recognition.

---

## 🚀 Features & Capabilities

1. **Exact IFCT Nutritional Calculation & Lookup:**
   - Powered by 542 real food items across 20 verified categories from the National Institute of Nutrition (ICMR).
   - Accurately scales linear portions from 1g to 5,000g ($Value = Value_{100g} \times \frac{\text{Portion}}{100}$).
2. **Machine Learning Fallback:**
   - Multi-output Random Forest Regressor trained on the IFCT dataset without data leakage.
   - Provides macro estimations when custom or unseen food items are queried, flagging estimations with explicit warnings.
3. **Vision AI Food Recognition (Gemini Vision):**
   - Upload or drag-and-drop meal images to automatically detect dish names, categories, portion estimates, and nutritional macros.
4. **Natural Language Meal Breakdown:**
   - Type entire meal descriptions (e.g., *"2 rotis with a bowl of dal tadka and cucumber salad"*) to automatically decompose dishes into individual portioned items.
5. **Daily Meal Log & Running Totals:**
   - Add items to a daily meal log to compute combined total Calories (kcal), Protein (g), Carbohydrates (g), and Fats (g).
6. **Modern UI:**
   - Fast React 19 + Vite dark-mode dashboard with interactive portion steppers ($\pm 25\text{g}$).

---

## 🛠️ Tech Stack & Architecture

- **Frontend:** React (Vite), Modern Dark Theme UI
- **Backend:** FastAPI (Python), Uvicorn, Pydantic v2
- **Data & ML:** ICMR-IFCT 2017 Dataset (`data/index.csv`), Scikit-Learn Multi-Output Random Forest (`ml_pipeline/diet_rf_model.joblib`), Pandas, NumPy
- **Vision & LLM:** Google Gemini (`google-genai` SDK)
- **Testing:** Pytest, HTTPX

---

## 📦 Getting Started (Local Setup)

### 1. Prerequisites
- **Node.js** (v18+)
- **Python** (v3.10+)

---

### 2. Environment & Dependency Setup

1. Clone or open the repository root:
   ```bash
   cd DietAI
   ```

2. Create and activate a Python virtual environment:
   ```bash
   # On Windows:
   python -m venv .venv
   .venv\Scripts\activate

   # On macOS / Linux:
   python3 -m venv .venv
   source .venv/bin/activate
   ```

3. Install required Python packages from the root `requirements.txt`:
   ```bash
   pip install -r requirements.txt
   ```

4. Configure your `.env` file:
   - Copy `.env.example` to `Backend/.env`:
     ```bash
     cp .env.example Backend/.env
     ```
   - Add your Gemini API key from [Google AI Studio](https://aistudio.google.com/):
     ```env
     GEMINI_API_KEY=your_gemini_api_key_here
     ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
     PORT=8000
     ```

---

### 3. Model Training & Data Preparation (Optional / Maintenance)

The pre-trained model `diet_rf_model.joblib` is stored inside `ml_pipeline/`. If you want to retrain the model on the raw IFCT dataset:
```bash
python ml_pipeline/train_model.py
```
This script:
- Converts energy from kilojoules (kJ) to kilocalories (kcal).
- Disambiguates duplicate food names.
- Splits unique foods (80/20 train/test) to prevent data leakage.
- Reports individual evaluation metrics ($R^2$, MAE, RMSE) for Calories, Protein, Carbs, and Fat separately.

---

### 4. Running the Backend Server

From the project root:
```bash
python -m uvicorn Backend.main:app --reload --port 8000
```
- API root: `http://localhost:8000`
- Interactive Swagger docs: `http://localhost:8000/docs`

---

### 5. Running the Frontend App

Open a new terminal window:
```bash
cd Frontend
npm install
npm run dev
```
- The frontend will run at: `http://localhost:5173`

---

## 🧪 Running Automated Tests

Run the backend test suite with Pytest:
```bash
pytest tests/ -v
```
All unit tests verify:
- Health check & API metadata
- Category listing (20 IFCT categories)
- Food search autocomplete
- Exact IFCT matching with linear portion scaling
- Unknown food detection with ML fallback warnings
- Strict input validation (rejecting negative, zero, or >5000g portions)
- Natural language meal parsing

---

## 📄 License
MIT License. Data derived from the ICMR-IFCT (Indian Food Composition Tables) 2017.
