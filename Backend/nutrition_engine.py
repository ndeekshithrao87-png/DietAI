import difflib
import json
import logging
import os
import joblib
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

logger = logging.getLogger("dietai.nutrition_engine")

class NutritionEngine:
    def __init__(self, data_path: str = None, model_path: str = None, gemini_service=None):
        base_dir = os.path.dirname(__file__)
        self.data_path = data_path or os.path.join(base_dir, "../data/index.csv")
        self.catboost_path = os.path.join(base_dir, "../ml_pipeline/diet_catboost_model.cbm")
        self.metadata_path = os.path.join(base_dir, "../ml_pipeline/diet_catboost_metadata.json")
        self.rf_path = model_path or os.path.join(base_dir, "../ml_pipeline/diet_rf_model.joblib")
        
        self.food_db = {}
        self.food_names = []
        self.categories = []
        self.ml_model = None
        self.model_type = None
        self.trained_food_names = set()
        self.trained_categories = set()
        self.gemini_service = gemini_service

        # In-memory RAG Vector Index over IFCT food descriptions
        self.rag_docs = []
        self.rag_char_vectorizer = None
        self.rag_word_vectorizer = None
        self.rag_char_matrix = None
        self.rag_word_matrix = None
        
        self._load_database()
        self._build_rag_index()
        self._load_ml_model()

    def set_gemini_service(self, gemini_service):
        """Attach the Gemini service after initialization for recognition & last-resort fallback."""
        self.gemini_service = gemini_service
        logger.info("Gemini service linked to NutritionEngine.")

    def _load_database(self):
        try:
            if not os.path.exists(self.data_path):
                logger.error(f"IFCT data file not found at: {self.data_path}")
                return
            
            try:
                df = pd.read_csv(self.data_path, low_memory=False)
            except UnicodeDecodeError:
                df = pd.read_csv(self.data_path, encoding="latin1", low_memory=False)

            cols = ["code", "name", "grup", "enerc", "protcnt", "choavldf", "fatce"]
            df = df[cols].dropna().copy()
            for c in ["enerc", "protcnt", "choavldf", "fatce"]:
                df[c] = pd.to_numeric(df[c], errors="coerce")
            df = df.dropna().copy()

            # Disambiguate duplicate food names
            duplicates = df[df.duplicated(subset=["name"], keep=False)]
            for idx, row in duplicates.iterrows():
                cat_short = "Marine" if "Marine" in row["grup"] else "Fresh Water"
                df.loc[idx, "name"] = f"{row['name']} ({cat_short})"

            # Calculate kcal from kJ
            df["enerc_kcal"] = round(df["enerc"] / 4.184, 2)

            self.categories = sorted(df["grup"].unique().tolist())
            
            for _, row in df.iterrows():
                name = row["name"].strip()
                self.food_db[name.lower()] = {
                    "name": name,
                    "code": row["code"],
                    "category": row["grup"],
                    "calories_100g": float(row["enerc_kcal"]),
                    "protein_100g": float(row["protcnt"]),
                    "carbs_100g": float(row["choavldf"]),
                    "fat_100g": float(row["fatce"]),
                }
            
            self.food_names = list(self.food_db.keys())
            logger.info(f"Loaded {len(self.food_db)} foods across {len(self.categories)} categories from IFCT database.")
        except Exception as e:
            logger.error(f"Error loading IFCT database: {e}", exc_info=True)

    def _build_rag_index(self):
        """Builds a lightweight TF-IDF Vector Index over all IFCT food chunks for RAG retrieval."""
        if not self.food_db:
            return
        try:
            self.rag_docs = []
            corpus = []
            for key in self.food_names:
                item = self.food_db[key]
                self.rag_docs.append(item)
                corpus.append(f"{item['name']} {item['category']}")

            self.rag_char_vectorizer = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), lowercase=True)
            self.rag_word_vectorizer = TfidfVectorizer(ngram_range=(1, 2), lowercase=True)
            self.rag_char_matrix = self.rag_char_vectorizer.fit_transform(corpus)
            self.rag_word_matrix = self.rag_word_vectorizer.fit_transform(corpus)
            logger.info(f"Built IFCT RAG vector index for {len(self.rag_docs)} food chunks.")
        except Exception as e:
            logger.error(f"Failed to build IFCT RAG index: {e}", exc_info=True)

    def retrieve_candidates(self, query: str, top_k: int = 3) -> list:
        """Retrieves the top-k most similar IFCT food chunks using hybrid word+char cosine similarity."""
        if not query or self.rag_char_matrix is None or not self.rag_docs:
            return []
        q = query.strip()
        q_char = self.rag_char_vectorizer.transform([q])
        q_word = self.rag_word_vectorizer.transform([q])

        char_sims = cosine_similarity(q_char, self.rag_char_matrix).flatten()
        word_sims = cosine_similarity(q_word, self.rag_word_matrix).flatten()
        combined = 0.65 * word_sims + 0.35 * char_sims

        top_indices = np.argsort(combined)[::-1][:top_k]
        results = []
        for idx in top_indices:
            score = float(combined[idx])
            if score > 0.05:
                doc = self.rag_docs[int(idx)]
                results.append({
                    "name": doc["name"],
                    "code": doc["code"],
                    "category": doc["category"],
                    "score": round(score, 4),
                    "item": doc,
                })
        return results

    def _load_ml_model(self):
        # 1. Prioritize CatBoost model
        if os.path.exists(self.catboost_path):
            try:
                from catboost import CatBoostRegressor
                self.ml_model = CatBoostRegressor()
                self.ml_model.load_model(self.catboost_path)
                self.model_type = "CatBoost MultiRMSE"

                if os.path.exists(self.metadata_path):
                    with open(self.metadata_path, "r") as f:
                        meta = json.load(f)
                    self.trained_food_names = set(meta.get("trained_food_names", []))
                    self.trained_categories = set(meta.get("trained_categories", []))
                
                logger.info(
                    f"Successfully loaded CatBoost model from {self.catboost_path} "
                    f"({len(self.trained_food_names)} trained foods, {len(self.trained_categories)} categories)."
                )
                return
            except Exception as e:
                logger.warning(f"Could not load CatBoost model: {e}. Falling back to Random Forest...")

        # 2. Fallback to Random Forest joblib model
        try:
            if os.path.exists(self.rf_path):
                self.ml_model = joblib.load(self.rf_path)
                self.model_type = "Random Forest Regressor"
                try:
                    ohe = self.ml_model.named_steps["preprocessor"].named_transformers_["cat"]
                    self.trained_food_names = set(ohe.categories_[0])
                    self.trained_categories = set(ohe.categories_[1])
                except Exception:
                    self.trained_food_names = set()
                    self.trained_categories = set()
                logger.info(f"Loaded Random Forest model from {self.rf_path}")
            else:
                logger.warning("No pre-trained ML model found.")
        except Exception as e:
            logger.error(f"Failed to load Random Forest model: {e}", exc_info=True)

    def get_categories(self):
        return self.categories

    def search_foods(self, query: str, limit: int = 10):
        if not query:
            return []
        q = query.strip().lower()
        matches = [self.food_db[name]["name"] for name in self.food_names if q in name]
        if not matches:
            rag_hits = self.retrieve_candidates(q, top_k=limit)
            matches = [h["name"] for h in rag_hits]
        if not matches:
            close = difflib.get_close_matches(q, self.food_names, n=limit, cutoff=0.6)
            matches = [self.food_db[name]["name"] for name in close]
        return matches[:limit]

    def predict_macros(self, food_name: str, category: str, portion_g: float) -> dict:
        food_clean = food_name.strip()
        q = food_clean.lower()
        
        # Retrieve top IFCT RAG candidates for grounding
        rag_candidates = self.retrieve_candidates(food_clean, top_k=3)
        rag_names = [f"{c['name']} ({c['score']:.2f})" for c in rag_candidates]

        # 1. Tier 1 — Exact or High-Confidence RAG Lookup in IFCT
        matched_item = None
        if q in self.food_db:
            matched_item = self.food_db[q]
        else:
            close_matches = difflib.get_close_matches(q, self.food_names, n=1, cutoff=0.80)
            if close_matches:
                matched_item = self.food_db[close_matches[0]]
            elif rag_candidates and rag_candidates[0]["score"] >= 0.72:
                matched_item = rag_candidates[0]["item"]

        if matched_item:
            mult = portion_g / 100.0
            return {
                "food_item": matched_item["name"],
                "requested_food": food_clean,
                "category": matched_item["category"],
                "portion_g": portion_g,
                "is_exact_match": True,
                "source": "IFCT RAG Grounded (Exact)",
                "rag_matches": rag_names,
                "predictions": {
                    "Calories_kcal": round(matched_item["calories_100g"] * mult, 2),
                    "Protein_g": round(matched_item["protein_100g"] * mult, 2),
                    "Carbs_g": round(matched_item["carbs_100g"] * mult, 2),
                    "Fat_g": round(matched_item["fat_100g"] * mult, 2),
                },
                "warning": None,
            }

        # 2. Tier 2 — RAG-Grounded CatBoost MultiRMSE Model
        #    When food is not an exact IFCT item, use RAG to ground its IFCT category
        #    and run CatBoost MultiRMSE using native text (Food_Name) + Category + Portion.
        top_rag_score = rag_candidates[0]["score"] if rag_candidates else 0.0
        resolved_category = (
            category
            if category in self.trained_categories
            else (rag_candidates[0]["category"] if rag_candidates else category)
        )
        can_use_catboost = (
            self.ml_model is not None
            and self.model_type == "CatBoost MultiRMSE"
            and resolved_category in self.trained_categories
            and (top_rag_score >= 0.22 or food_clean in self.trained_food_names)
        )

        if can_use_catboost:
            warning_msg = (
                f"'{food_clean}' was not found in the IFCT database. "
                f"Predicted via CatBoost MultiRMSE grounded in '{resolved_category}'"
                + (f" (closest IFCT context: {rag_candidates[0]['name']})." if rag_candidates else ".")
            )
            try:
                input_df = pd.DataFrame([{
                    "Food_Name": food_clean,
                    "Category": resolved_category,
                    "Portion_g": float(portion_g),
                    "Portion_Ratio": float(portion_g / 100.0),
                }])
                pred = self.ml_model.predict(input_df)[0]
                return {
                    "food_item": food_clean,
                    "requested_food": food_clean,
                    "category": resolved_category,
                    "portion_g": portion_g,
                    "is_exact_match": False,
                    "source": "CatBoost MultiRMSE (RAG-Grounded)",
                    "rag_matches": rag_names,
                    "predictions": {
                        "Calories_kcal": max(0.0, round(float(pred[0]), 2)),
                        "Protein_g": max(0.0, round(float(pred[1]), 2)),
                        "Carbs_g": max(0.0, round(float(pred[2]), 2)),
                        "Fat_g": max(0.0, round(float(pred[3]), 2)),
                    },
                    "warning": warning_msg,
                }
            except Exception as e:
                logger.error(f"CatBoost prediction error: {e}", exc_info=True)

        # 3. Tier 3 — Google Gemini AI Fallback (Out-of-domain / completely novel foods)
        if self.gemini_service:
            try:
                ai_result = self.gemini_service.predict_nutrition_for_unknown_food(
                    food_name=food_clean,
                    category=category,
                    portion_g=portion_g
                )
                if ai_result:
                    ai_result["rag_matches"] = rag_names
                    logger.info(f"Gemini AI fallback used for out-of-domain food '{food_clean}'")
                    return ai_result
            except Exception as e:
                logger.error(f"Gemini AI fallback error: {e}", exc_info=True)

        # 4. Emergency fallback if everything else is unavailable
        return {
            "food_item": food_clean,
            "requested_food": food_clean,
            "category": category,
            "portion_g": portion_g,
            "is_exact_match": False,
            "source": "Category Baseline Estimation",
            "rag_matches": rag_names,
            "predictions": {
                "Calories_kcal": round(150.0 * (portion_g / 100.0), 2),
                "Protein_g": round(5.0 * (portion_g / 100.0), 2),
                "Carbs_g": round(20.0 * (portion_g / 100.0), 2),
                "Fat_g": round(3.0 * (portion_g / 100.0), 2),
            },
            "warning": (
                f"'{food_clean}' was not found in the IFCT database and could not be "
                f"identified by CatBoost or Gemini AI. Showing generic baseline estimates."
            ),
        }
