import streamlit as st
import requests

# 1. Page Configuration
st.set_page_config(page_title="DietAI24", page_icon="🥗", layout="wide")

st.title("🥗 DietAI24: Vision & Chat Tracker")
st.write("Upload your food image or chat with the AI to log your meal.")

# Create two main columns for the layout
left_col, right_col = st.columns([1, 1])

with left_col:
    st.header("1. Upload Food Image")
    # Image uploader block
    uploaded_image = st.file_uploader("Take a photo or upload an image of your meal", type=["jpg", "jpeg", "png"])
    
    if uploaded_image is not None:
        st.image(uploaded_image, caption="Uploaded Meal", use_container_width=True)
        st.info("🧠 Vision AI module (Milestone 2) will auto-detect food from this image. For now, please confirm details below.")

with right_col:
    st.header("2. AI Chat & Details")
    # Message block for adding context
    user_message = st.text_area(
        "Message the AI (e.g., 'I had 150g of Wheat flour with a spoon of ghee')", 
        height=100
    )
    
    # Manual fallback for Milestone 1 (until Vision AI is plugged in)
    st.write("---")
    st.write("**Confirm Meal Details:**")
    food_name = st.text_input("Detected Food Item", value="Wheat flour")
    category = st.text_input("Detected Category", value="Cereals and their products")
    portion_g = st.number_input("Estimated Portion (grams)", min_value=10, max_value=2000, value=150)

# 3. The Calculate Button (Bottom Center)
st.write("---")
if st.button("Analyze Meal & Calculate Macros", use_container_width=True):
    api_url = "http://127.0.0.1:8000/predict"
    
    payload = {
        "food_name": food_name,
        "category": category,
        "portion_g": portion_g
    }
    
    try:
        response = requests.post(api_url, json=payload)
        data = response.json()
        
        st.success("✅ AI Nutritional Breakdown Complete:")
        
        raw_kj = data['predictions']['Calories_kcal']
        true_kcal = round(raw_kj / 4.184, 2)
        
        col1, col2, col3, col4 = st.columns(4)
        col1.metric("🔥 Calories", f"{true_kcal} kcal")
        col2.metric("🥩 Protein", f"{data['predictions']['Protein_g']} g")
        col3.metric("🍞 Carbs", f"{data['predictions']['Carbs_g']} g")
        col4.metric("🥑 Fats", f"{data['predictions']['Fat_g']} g")
        
        if user_message:
            st.warning(f"Note: AI is analyzing your extra context: '{user_message}' (NLP integration coming soon)")
            
    except Exception as e:
        st.error("Error connecting to the AI Backend. Is the FastAPI server running?")