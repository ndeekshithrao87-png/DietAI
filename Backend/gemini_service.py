import json
import logging
import os
import re
from typing import Optional
from dotenv import load_dotenv

# Ensure environment variables are loaded
_base_dir = os.path.dirname(__file__)
load_dotenv(os.path.join(_base_dir, ".env"))
load_dotenv(os.path.join(_base_dir, "../.env"))

logger = logging.getLogger("dietai.gemini_service")

class GeminiService:
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.getenv("GEMINI_API_KEY")
        self.client = None
        self._init_client()

    def _init_client(self):
        if not self.api_key or self.api_key == "your_gemini_api_key_here":
            logger.warning("GEMINI_API_KEY is not configured. Vision and natural language AI will run in demonstration fallback mode.")
            return

        try:
            from google import genai
            self.client = genai.Client(api_key=self.api_key)
            self.candidate_models = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite", "gemini-3.8-flash"]
            logger.info("Google GenAI client successfully initialized.")
        except Exception as e:
            logger.error(f"Failed to initialize Google GenAI client: {e}", exc_info=True)

    def is_configured(self) -> bool:
        return self.client is not None

    def _generate_content(self, contents):
        """Attempts generation with primary and fallback models to guard against transient 503 spikes."""
        last_error = None
        for model in self.candidate_models:
            try:
                response = self.client.models.generate_content(
                    model=model,
                    contents=contents
                )
                return response
            except Exception as e:
                last_error = e
                logger.warning(f"Model {model} failed ({e}), attempting next candidate model...")
        raise last_error

    def analyze_food_image(self, image_bytes: bytes, mime_type: str = "image/jpeg") -> dict:
        """Analyzes food image using Gemini Vision to detect dish, category, portion, and macros."""
        if not self.is_configured():
            return {
                "success": False,
                "configured": False,
                "food_name": "Indian Curry with Rice",
                "category": "Cereals and Millets",
                "portion_g": 250,
                "description": "Image uploaded, but GEMINI_API_KEY is not configured in Backend/.env. Showing simulated detection.",
                "predictions": {
                    "Calories_kcal": 340.0,
                    "Protein_g": 8.5,
                    "Carbs_g": 52.0,
                    "Fat_g": 9.2
                },
                "notice": "To enable live Vision AI detection, add your GEMINI_API_KEY in Backend/.env."
            }

        prompt = """
        Analyze this food image in detail.
        Identify the primary food item or dish, determine the most appropriate category (e.g., Cereals and Millets, Grain Legumes, Other Vegetables, Milk and Milk Products, Animal Meat, Poultry, Fresh Water Fish and Shellfish, Fruits, etc.), estimate the portion weight in grams, and provide estimated macronutrients.

        Return ONLY a JSON object with this exact structure (no markdown fences, no extra text):
        {
            "food_name": "Name of food or dish",
            "category": "One of standard food categories",
            "portion_g": 200,
            "description": "Brief description of the visual dish",
            "predictions": {
                "Calories_kcal": 320.0,
                "Protein_g": 12.0,
                "Carbs_g": 45.0,
                "Fat_g": 8.0
            }
        }
        """

        try:
            from google.genai import types
            image_part = types.Part.from_bytes(data=image_bytes, mime_type=mime_type)
            
            response = self._generate_content(contents=[prompt, image_part])
            
            raw_text = response.text.strip()
            # Clean markdown JSON formatting if present
            raw_text = re.sub(r"^```json\s*", "", raw_text)
            raw_text = re.sub(r"^```\s*", "", raw_text)
            raw_text = re.sub(r"\s*```$", "", raw_text).strip()
            
            data = json.loads(raw_text)
            data["success"] = True
            data["configured"] = True
            return data
        except Exception as e:
            logger.error(f"Error calling Gemini Vision API: {e}", exc_info=True)
            return {
                "success": False,
                "configured": True,
                "error": f"Gemini Vision API error: {str(e)}",
                "food_name": "Detected Dish",
                "category": "Miscellaneous Foods",
                "portion_g": 150,
                "predictions": {
                    "Calories_kcal": 200.0,
                    "Protein_g": 5.0,
                    "Carbs_g": 30.0,
                    "Fat_g": 5.0
                }
            }

    def analyze_meal_description(self, meal_text: str) -> dict:
        """Parses a natural language meal description into individual food items with portions and nutrition."""
        if not self.is_configured():
            # Fallback simple parser for demo mode
            return {
                "success": False,
                "configured": False,
                "items": [
                    {
                        "food_name": meal_text[:30],
                        "portion_g": 200,
                        "category": "Miscellaneous Foods",
                        "Calories_kcal": 300.0,
                        "Protein_g": 10.0,
                        "Carbs_g": 40.0,
                        "Fat_g": 7.0
                    }
                ],
                "total_meal": {
                    "Calories_kcal": 300.0,
                    "Protein_g": 10.0,
                    "Carbs_g": 40.0,
                    "Fat_g": 7.0
                },
                "summary": "Simulated meal breakdown. Configure GEMINI_API_KEY in Backend/.env for live AI decomposition.",
                "notice": "To enable natural language meal breakdown, add your GEMINI_API_KEY in Backend/.env."
            }

        prompt = f"""
        Analyze this natural language meal description: "{meal_text}".
        Decompose this meal into individual food items, estimating typical portion weights in grams, their category, and their nutritional macronutrients (Calories in kcal, Protein in g, Carbs in g, Fat in g).
        Also provide total aggregated macros for the entire meal.

        Return ONLY a JSON object with this exact structure (no markdown fences, no extra text):
        {{
            "items": [
                {{
                    "food_name": "Roti / Chapati",
                    "portion_g": 70,
                    "category": "Cereals and Millets",
                    "Calories_kcal": 170.0,
                    "Protein_g": 5.5,
                    "Carbs_g": 32.0,
                    "Fat_g": 2.5
                }}
            ],
            "total_meal": {{
                "Calories_kcal": 450.0,
                "Protein_g": 16.0,
                "Carbs_g": 70.0,
                "Fat_g": 10.5
            }},
            "summary": "Nutritional summary and balance analysis of this meal."
        }}
        """

        try:
            response = self._generate_content(contents=prompt)
            raw_text = response.text.strip()
            raw_text = re.sub(r"^```json\s*", "", raw_text)
            raw_text = re.sub(r"^```\s*", "", raw_text)
            raw_text = re.sub(r"\s*```$", "", raw_text).strip()
            data = json.loads(raw_text)
            data["success"] = True
            data["configured"] = True
            return data
        except Exception as e:
            logger.error(f"Error calling Gemini Text API: {e}", exc_info=True)
            return {
                "success": False,
                "configured": True,
                "error": f"Gemini Text API error: {str(e)}",
                "items": [],
                "total_meal": {"Calories_kcal": 0, "Protein_g": 0, "Carbs_g": 0, "Fat_g": 0},
                "summary": "Failed to analyze meal text."
            }

    def predict_nutrition_for_unknown_food(self, food_name: str, category: str, portion_g: float) -> dict:
        """
        Gemini AI fallback: when neither the IFCT database nor the ML model
        can identify a food item, ask Gemini to predict its nutritional values.
        This is the last resort in the fallback chain:
            IFCT Lookup → ML Model → Gemini AI (this method)
        """
        if not self.is_configured():
            logger.warning("Gemini not configured – cannot provide AI prediction fallback.")
            return None

        prompt = f"""
        You are a professional nutritionist AI. A user asked for the nutritional
        information of a food item that is NOT in our Indian Food Composition
        Tables (IFCT) database.

        Food item : "{food_name}"
        Category  : "{category}"
        Portion   : {portion_g} grams

        Based on your knowledge of nutrition science, estimate the macronutrient
        content for this specific portion size as accurately as possible.
        Use widely accepted nutritional databases (USDA, IFCT, NIN) as your
        mental reference.

        Return ONLY a JSON object with this exact structure (no markdown fences,
        no extra text):
        {{
            "Calories_kcal": 0.0,
            "Protein_g": 0.0,
            "Carbs_g": 0.0,
            "Fat_g": 0.0,
            "confidence": "high/medium/low",
            "reasoning": "Brief one-line explanation of how you estimated this"
        }}
        """

        try:
            response = self._generate_content(contents=prompt)
            raw_text = response.text.strip()
            raw_text = re.sub(r"^```json\s*", "", raw_text)
            raw_text = re.sub(r"^```\s*", "", raw_text)
            raw_text = re.sub(r"\s*```$", "", raw_text).strip()

            data = json.loads(raw_text)
            logger.info(f"Gemini AI prediction for '{food_name}': {data}")
            return {
                "food_item": food_name,
                "requested_food": food_name,
                "category": category,
                "portion_g": portion_g,
                "is_exact_match": False,
                "source": "Gemini AI Prediction",
                "predictions": {
                    "Calories_kcal": max(0.0, round(float(data.get("Calories_kcal", 0)), 2)),
                    "Protein_g": max(0.0, round(float(data.get("Protein_g", 0)), 2)),
                    "Carbs_g": max(0.0, round(float(data.get("Carbs_g", 0)), 2)),
                    "Fat_g": max(0.0, round(float(data.get("Fat_g", 0)), 2)),
                },
                "ai_confidence": data.get("confidence", "unknown"),
                "ai_reasoning": data.get("reasoning", ""),
                "warning": (
                    f"'{food_name}' was not found in the IFCT database and the ML model "
                    f"could not identify it. These values are AI-predicted by "
                    f"Google Gemini with {data.get('confidence', 'unknown')} confidence."
                ),
            }
        except Exception as e:
            logger.error(f"Gemini AI nutrition prediction failed for '{food_name}': {e}", exc_info=True)
            return None
