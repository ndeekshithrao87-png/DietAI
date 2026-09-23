from fastapi import FastAPI
from pydantic import BaseModel
import joblib
import pandas as pd
import os

# 1. Initialize our Backend API
app = FastAPI(title="DietAI24 API", description="AI powered macro predictor")

# 2. Define the "Request Format"
# This tells our API exactly what information to expect from the user/frontend
class FoodRequest(BaseModel):
    food_name: str
    category: str
    portion_g: float

# 3. Load the Trained AI Model
# We point to the model we saved in the ml_pipeline folder
model_path = os.path.join(os.path.dirname(__file__), "../ml_pipeline/diet_rf_model.joblib")
ml_model = joblib.load(model_path)

# 4. A simple test route to make sure the server is alive
@app.get("/")
def home():
    return {"message": "Welcome to DietAI24! The engine is running."}
# 5. The Prediction Engine (Core Logic)
@app.post("/predict")
def predict_macros(request: FoodRequest):
    
    # Step A: Convert the user's input into a Pandas DataFrame
    # (Because our Random Forest model was trained on DataFrames, it expects this exact format)
    input_data = pd.DataFrame([{
        "Food_Name": request.food_name,
        "Category": request.category,
        "Portion_g": request.portion_g
    }])
    
    # Step B: Ask the ML Model to make a prediction!
    # This returns an array of 4 numbers: [Calories, Protein, Carbs, Fat]
    prediction = ml_model.predict(input_data)
    predicted_values = prediction[0]
    
    # Step C: Package the results nicely and send them back to the frontend
    return {
        "food_item": request.food_name,
        "portion_g": request.portion_g,
        "predictions": {
            "Calories_kcal": round(predicted_values[0], 2),
            "Protein_g": round(predicted_values[1], 2),
            "Carbs_g": round(predicted_values[2], 2),
            "Fat_g": round(predicted_values[3], 2)
        }
    }