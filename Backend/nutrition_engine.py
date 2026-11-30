import difflib
import json
import logging
import os
import joblib
import numpy as np
import pandas as pd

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
        self.gemini_service = gemini_service  # Gemini AI fallback
        
        self._load_database()
        self._load_ml_model()

    def set_gemini_service(self, gemini_service):
        """Attach the Gemini service after initialization for AI fallback predictions."""
        self.gemini_service = gemini_service
        logger.info("Gemini AI fallback linked to NutritionEngine.")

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

    def _load_ml_model(self):
        # 1. Prioritize CatBoost model if available
        if os.path.exists(self.catboost_path):
            try:
                from catboost import CatBoostRegressor
                self.ml_model = CatBoostRegressor()
                self.ml_model.load_model(self.catboost_path)
                self.model_type = "CatBoost MultiRMSE"

                # Load trained food names & categories metadata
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
        # Direct starts-with or contains matches
        matches = [self.food_db[name]["name"] for name in self.food_names if q in name]
        if not matches:
            close = difflib.get_close_matches(q, self.food_names, n=limit, cutoff=0.6)
            matches = [self.food_db[name]["name"] for name in close]
        return matches[:limit]

    def predict_macros(self, food_name: str, category: str, portion_g: float) -> dict:
        food_clean = food_name.strip()
        q = food_clean.lower()
        
        # 1. Exact or Fuzzy Table Lookup (Exact IFCT calculation)
        matched_item = None
        if q in self.food_db:
            matched_item = self.food_db[q]
        else:
            # Check for close match
            close_matches = difflib.get_close_matches(q, self.food_names, n=1, cutoff=0.75)
            if close_matches:
                matched_item = self.food_db[close_matches[0]]

        if matched_item:
            mult = portion_g / 100.0
            return {
                "food_item": matched_item["name"],
                "requested_food": food_clean,
                "category": matched_item["category"],
                "portion_g": portion_g,
                "is_exact_match": True,
                "source": "IFCT Database Lookup (Exact)",
                "predictions": {
                    "Calories_kcal": round(matched_item["calories_100g"] * mult, 2),
                    "Protein_g": round(matched_item["protein_100g"] * mult, 2),
                    "Carbs_g": round(matched_item["carbs_100g"] * mult, 2),
                    "Fat_g": round(matched_item["fat_100g"] * mult, 2),
                },
                "warning": None,
            }

        # 2. ML Model fallback — only if the food name was seen during training.
        food_known_to_model = food_clean in self.trained_food_names
        category_known = category in self.trained_categories

        if self.ml_model and food_known_to_model and category_known:
            warning_msg = (
                f"'{food_clean}' was not found in the IFCT database. "
                f"Values are approximated using the ML model based on the '{category}' category."
            )
            try:
                if self.model_type == "CatBoost MultiRMSE":
                    input_df = pd.DataFrame([{
                        "Food_Name": food_clean,
                        "Category": category,
                        "Portion_g": float(portion_g),
                        "Portion_Ratio": float(portion_g / 100.0)
                    }])
                    pred = self.ml_model.predict(input_df)[0]
                    model_source = "CatBoost Multi-Target Regressor"
                else:
                    input_df = pd.DataFrame([{
                        "Food_Name": food_clean,
                        "Category": category,
                        "Portion_g": float(portion_g)
                    }])
                    pred = self.ml_model.predict(input_df)[0]
                    model_source = "Random Forest ML Estimator"

                return {
                    "food_item": food_clean,
                    "requested_food": food_clean,
                    "category": category,
                    "portion_g": portion_g,
                    "is_exact_match": False,
                    "source": model_source,
                    "predictions": {
                        "Calories_kcal": max(0.0, round(float(pred[0]), 2)),
                        "Protein_g": max(0.0, round(float(pred[1]), 2)),
                        "Carbs_g": max(0.0, round(float(pred[2]), 2)),
                        "Fat_g": max(0.0, round(float(pred[3]), 2)),
                    },
                    "warning": warning_msg,
                }
            except Exception as e:
                logger.error(f"ML Model prediction error: {e}", exc_info=True)
        else:
            if self.ml_model:
                logger.info(
                    f"ML model skipped for '{food_clean}' — "
                    f"food_known={food_known_to_model}, category_known={category_known}. "
                    f"Escalating to Gemini AI."
                )

        # 3. Gemini AI Prediction Fallback
        # When the food is NOT in the IFCT database AND the ML model cannot
        # handle it (unknown food name / category), ask Gemini AI to predict.
        if self.gemini_service:
            try:
                ai_result = self.gemini_service.predict_nutrition_for_unknown_food(
                    food_name=food_clean,
                    category=category,
                    portion_g=portion_g
                )
                if ai_result:
                    logger.info(f"Gemini AI fallback used for '{food_clean}'")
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
            "predictions": {
                "Calories_kcal": round(150.0 * (portion_g / 100.0), 2),
                "Protein_g": round(5.0 * (portion_g / 100.0), 2),
                "Carbs_g": round(20.0 * (portion_g / 100.0), 2),
                "Fat_g": round(3.0 * (portion_g / 100.0), 2),
            },
            "warning": (
                f"'{food_clean}' could not be identified by any source "
                f"(IFCT database, ML model, or Gemini AI). "
                f"Showing generic category-average estimates."
            ),
        }
