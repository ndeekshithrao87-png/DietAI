import logging
import os
import sys
from contextlib import asynccontextmanager
from pathlib import Path
from typing import List, Optional
from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, Query, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

# Ensure both Backend directory and Project root are on sys.path
_current_dir = Path(__file__).resolve().parent
_project_root = _current_dir.parent
if str(_project_root) not in sys.path:
    sys.path.insert(0, str(_project_root))
if str(_current_dir) not in sys.path:
    sys.path.insert(0, str(_current_dir))

# Load environment variables from .env if present
env_path = os.path.join(os.path.dirname(__file__), ".env")
root_env_path = os.path.join(os.path.dirname(__file__), "../.env")
if os.path.exists(env_path):
    load_dotenv(env_path)
elif os.path.exists(root_env_path):
    load_dotenv(root_env_path)

# Configure Backend Logging (Issue #29)
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("dietai.api")

try:
    from Backend.nutrition_engine import NutritionEngine
    from Backend.gemini_service import GeminiService
except ModuleNotFoundError:
    from nutrition_engine import NutritionEngine
    from gemini_service import GeminiService

nutrition_engine: Optional[NutritionEngine] = None
gemini_service: Optional[GeminiService] = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Lifecycle startup (Issue #14)
    global nutrition_engine, gemini_service
    logger.info("Starting DietAI Backend Engine...")
    nutrition_engine = NutritionEngine()
    gemini_service = GeminiService()
    # Link Gemini AI as the final fallback for unknown foods
    nutrition_engine.set_gemini_service(gemini_service)
    yield
    logger.info("Shutting down DietAI Backend Engine...")

# Initialize FastAPI app with unified branding (Issue #41)
app = FastAPI(
    title="DietAI API",
    description="Nutrition & Calorie Predictor powered by ICMR-IFCT 2017 Dataset and Google Gemini Vision",
    version="2.0.0",
    lifespan=lifespan
)

# CORS Configuration (Issue #1)
allowed_origins_env = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
allowed_origins = [orig.strip() for orig in allowed_origins_env.split(",") if orig.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)

# Pydantic Schemas with rigorous input validation (Issue #3)
class FoodRequest(BaseModel):
    food_name: str = Field(
        ...,
        min_length=1,
        max_length=100,
        description="Name of the food item (must not be empty)"
    )
    category: str = Field(
        ...,
        min_length=1,
        max_length=100,
        description="Food category"
    )
    portion_g: float = Field(
        ...,
        gt=0,
        le=5000,
        description="Portion size in grams, between 1g and 5000g"
    )

class MealTextRequest(BaseModel):
    text: str = Field(
        ...,
        min_length=3,
        max_length=500,
        description="Natural language description of meal (e.g., '2 chapatis and 1 bowl of dal')"
    )

class CoachFeedbackRequest(BaseModel):
    items: List[dict] = Field(default_factory=list)
    totals: dict = Field(default_factory=dict)
    targets: dict = Field(default_factory=dict)
    diet_preference: str = Field(default="balanced", max_length=50)
    allergies: str = Field(default="", max_length=200)
    goal: str = Field(default="maintain", max_length=30)

class SuggestMealsRequest(BaseModel):
    items: List[dict] = Field(default_factory=list)
    totals: dict = Field(default_factory=dict)
    targets: dict = Field(default_factory=dict)
    meal_context: str = Field(default="Next Meal", max_length=50)
    craving: str = Field(default="", max_length=150)
    diet_preference: str = Field(default="balanced", max_length=50)
    allergies: str = Field(default="", max_length=200)
    goal: str = Field(default="maintain", max_length=30)

# 1. Health check endpoint (supports both GET and HEAD for UptimeRobot)
@app.api_route("/", methods=["GET", "HEAD"])
def home():
    return {
        "status": "online",
        "app": "DietAI API",
        "version": "2.0.0",
        "gemini_configured": gemini_service.is_configured() if gemini_service else False,
        "database_items": len(nutrition_engine.food_db) if nutrition_engine else 0
    }

# 2. Categories endpoint (Issue #10)
@app.get("/categories", response_model=List[str])
def get_categories():
    if not nutrition_engine:
        raise HTTPException(status_code=500, detail="Nutrition engine not initialized")
    return nutrition_engine.get_categories()

# 3. Food items autocomplete / search endpoint
@app.get("/foods", response_model=List[str])
def search_foods(q: str = Query(..., min_length=1, description="Food name search query")):
    if not nutrition_engine:
        raise HTTPException(status_code=500, detail="Nutrition engine not initialized")
    return nutrition_engine.search_foods(q)

# 4. Core Prediction Endpoint (Issues #5, #6, #13, #16)
@app.post("/predict")
def predict_macros(request: FoodRequest):
    if not nutrition_engine:
        raise HTTPException(status_code=500, detail="Nutrition engine not initialized")
    
    clean_name = request.food_name.strip()
    if not clean_name:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Food name cannot be empty.")
    
    result = nutrition_engine.predict_macros(
        food_name=clean_name,
        category=request.category.strip(),
        portion_g=request.portion_g
    )
    return result

# 5. Gemini Vision Image Analysis Endpoint (Issues #8, #24, #27)
@app.post("/analyze-image")
async def analyze_image(file: UploadFile = File(...)):
    if not gemini_service:
        raise HTTPException(status_code=500, detail="Gemini service not initialized")
    
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file must be a valid image (JPEG, PNG, WEBP).")
    
    contents = await file.read()
    if len(contents) > 20 * 1024 * 1024:  # 20MB limit
        raise HTTPException(status_code=400, detail="Image size exceeds 20MB limit.")
    
    logger.info(f"Analyzing uploaded image: {file.filename} ({len(contents)} bytes)")
    analysis = gemini_service.analyze_food_image(contents, file.content_type)
    return analysis

# 6. Natural Language Meal Description Endpoint (Issue #25)
@app.post("/analyze-meal-text")
def analyze_meal_text(request: MealTextRequest):
    if not gemini_service:
        raise HTTPException(status_code=500, detail="Gemini service not initialized")
    
    clean_text = request.text.strip()
    logger.info(f"Analyzing natural language meal text: '{clean_text}'")
    analysis = gemini_service.analyze_meal_description(clean_text)
    return analysis

# 7. Personalized AI Nutrition Coach Endpoint
@app.post("/coach-feedback")
def coach_feedback(request: CoachFeedbackRequest):
    if not gemini_service:
        raise HTTPException(status_code=500, detail="Gemini service not initialized")
    logger.info(f"Generating personalized coach feedback (goal={request.goal}, diet={request.diet_preference})")
    return gemini_service.generate_coach_feedback(
        items=request.items,
        totals=request.totals,
        targets=request.targets,
        diet_preference=request.diet_preference,
        allergies=request.allergies,
        goal=request.goal,
    )

# 8. "What Should I Eat Next?" Meal Suggestion Endpoint
@app.post("/suggest-meals")
def suggest_meals(request: SuggestMealsRequest):
    if not gemini_service:
        raise HTTPException(status_code=500, detail="Gemini service not initialized")
    logger.info(f"Suggesting next meals (context={request.meal_context}, diet={request.diet_preference})")
    return gemini_service.suggest_next_meals(
        items=request.items,
        totals=request.totals,
        targets=request.targets,
        meal_context=request.meal_context,
        craving=request.craving,
        diet_preference=request.diet_preference,
        allergies=request.allergies,
        goal=request.goal,
    )