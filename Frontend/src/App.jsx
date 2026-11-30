import { useEffect, useRef, useState } from 'react'
import './App.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000'

const FALLBACK_CATEGORIES = [
  'Animal Meat',
  'Cereals and Millets',
  'Condiments and Spices',
  'Edible Oils and Fats',
  'Egg and Egg Products',
  'Fresh Water Fish and Shellfish',
  'Fruits',
  'Grain Legumes',
  'Green Leafy Vegetables',
  'Marine Fish',
  'Marine Mollusks',
  'Marine Shellfish',
  'Milk and Milk Products',
  'Miscellaneous Foods',
  'Mushrooms',
  'Nuts and Oil Seeds',
  'Other Vegetables',
  'Poultry',
  'Roots and Tubers',
  'Sugars'
]

function App() {
  const [activeTab, setActiveTab] = useState('single') // 'single', 'vision', 'meal'
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES)
  
  // Single Food form state
  const [foodName, setFoodName] = useState('')
  const [category, setCategory] = useState(FALLBACK_CATEGORIES[1]) // Default to Cereals and Millets
  const [portion, setPortion] = useState('100')
  const [results, setResults] = useState(null)
  const [warning, setWarning] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  
  // Vision AI state
  const [selectedImage, setSelectedImage] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [visionNotice, setVisionNotice] = useState('')
  const fileInputRef = useRef(null)

  // Natural Language Meal Text state
  const [mealText, setMealText] = useState('')
  const [mealTextNotice, setMealTextNotice] = useState('')

  // Multi-food Meal Log state
  const [mealLog, setMealLog] = useState([])

  // Load categories from API on mount
  useEffect(() => {
    fetch(`${API_URL}/categories`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setCategories(data)
          if (!category) setCategory(data[0])
        }
      })
      .catch(() => {
        console.warn('Using fallback categories list.')
      })
  }, [])

  // Stepper handlers for portion (+ / - 25g)
  const stepPortion = (delta) => {
    setPortion((prev) => {
      const current = Number(prev) || 100
      const next = Math.max(1, Math.min(5000, current + delta))
      return String(next)
    })
  }

  // Single Meal Prediction
  const analyzeSingleFood = async () => {
    if (!foodName.trim()) {
      setError('Please enter a food name.')
      return
    }
    const portionNum = Number(portion)
    if (!portionNum || portionNum <= 0 || portionNum > 5000) {
      setError('Portion size must be between 1g and 5000g.')
      return
    }

    setLoading(true)
    setError('')
    setResults(null)
    setWarning('')

    try {
      const response = await fetch(`${API_URL}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          food_name: foodName.trim(),
          category: category,
          portion_g: portionNum
        })
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.detail || 'Prediction request failed.')
      }

      setResults(data)
      if (data.warning) {
        setWarning(data.warning)
      }
    } catch (err) {
      setError(err.message || 'Error connecting to DietAI Backend. Is FastAPI running on port 8000?')
    } finally {
      setLoading(false)
    }
  }

  // Image Upload Handlers
  const handleFileSelect = (file) => {
    if (!file || !file.type.startsWith('image/')) {
      setError('Please select a valid image file.')
      return
    }
    setSelectedImage(file)
    setImagePreview(URL.createObjectURL(file))
    setError('')
    setVisionNotice('')
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelect(e.dataTransfer.files[0])
    }
  }

  const analyzeImage = async () => {
    if (!selectedImage) {
      setError('Please upload an image first.')
      return
    }

    setLoading(true)
    setError('')
    setResults(null)
    setWarning('')
    setVisionNotice('')

    const formData = new FormData()
    formData.append('file', selectedImage)

    try {
      const response = await fetch(`${API_URL}/analyze-image`, {
        method: 'POST',
        body: formData
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.detail || 'Vision AI analysis failed.')
      }

      if (data.notice) {
        setVisionNotice(data.notice)
      }

      // Populate Single Food fields
      setFoodName(data.food_name || 'Detected Dish')
      if (data.category && categories.includes(data.category)) {
        setCategory(data.category)
      }
      setPortion(String(data.portion_g || 150))
      
      setResults({
        food_item: data.food_name,
        category: data.category,
        portion_g: data.portion_g,
        source: 'Google Gemini Vision AI',
        predictions: data.predictions,
        is_exact_match: true
      })
    } catch (err) {
      setError(err.message || 'Failed to analyze food image with Vision AI.')
    } finally {
      setLoading(false)
    }
  }

  // Natural Language Meal Analysis
  const analyzeMealText = async () => {
    if (!mealText.trim() || mealText.trim().length < 3) {
      setError('Please enter a meal description (e.g. "2 boiled eggs and 1 slice toast").')
      return
    }

    setLoading(true)
    setError('')
    setMealTextNotice('')

    try {
      const response = await fetch(`${API_URL}/analyze-meal-text`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: mealText.trim() })
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.detail || 'Meal text analysis failed.')
      }

      if (data.notice) {
        setMealTextNotice(data.notice)
      }

      if (Array.isArray(data.items) && data.items.length > 0) {
        // Add items to meal log
        const newItems = data.items.map((item, idx) => ({
          id: Date.now() + idx,
          food_item: item.food_name,
          portion_g: item.portion_g,
          category: item.category || 'Miscellaneous Foods',
          predictions: {
            Calories_kcal: item.Calories_kcal,
            Protein_g: item.Protein_g,
            Carbs_g: item.Carbs_g,
            Fat_g: item.Fat_g
          }
        }))
        setMealLog((prev) => [...prev, ...newItems])
      }
    } catch (err) {
      setError(err.message || 'Failed to analyze meal description.')
    } finally {
      setLoading(false)
    }
  }

  // Add currently displayed result to meal log
  const addToMealLog = () => {
    if (!results || !results.predictions) return
    const newItem = {
      id: Date.now(),
      food_item: results.food_item || foodName,
      category: results.category || category,
      portion_g: Number(results.portion_g) || Number(portion),
      predictions: { ...results.predictions }
    }
    setMealLog((prev) => [...prev, newItem])
  }

  const removeFromMealLog = (id) => {
    setMealLog((prev) => prev.filter((item) => item.id !== id))
  }

  const clearMealLog = () => {
    setMealLog([])
  }

  // Calculate Aggregated Totals
  const mealTotals = mealLog.reduce(
    (acc, item) => ({
      calories: acc.calories + (Number(item.predictions.Calories_kcal) || 0),
      protein: acc.protein + (Number(item.predictions.Protein_g) || 0),
      carbs: acc.carbs + (Number(item.predictions.Carbs_g) || 0),
      fat: acc.fat + (Number(item.predictions.Fat_g) || 0)
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  )

  return (
    <div className="app-wrapper">
      <div className="app-container">
        {/* Header */}
        <header className="app-header">
          <div>
            <h1 className="brand-title">🥗 DietAI</h1>
            <div style={{ color: 'var(--text-muted)', fontSize: '13px', marginTop: '4px' }}>
              ICMR-IFCT 2017 Nutrition Database &amp; AI Vision Predictor
            </div>
          </div>
          <span className="brand-badge">v2.0 • Active</span>
        </header>

        {/* Feature Navigation Tabs */}
        <nav className="tabs-container">
          <button
            className={`tab-btn ${activeTab === 'single' ? 'active' : ''}`}
            onClick={() => setActiveTab('single')}
          >
            🔍 Food Lookup
          </button>
          <button
            className={`tab-btn ${activeTab === 'vision' ? 'active' : ''}`}
            onClick={() => setActiveTab('vision')}
          >
            📷 Vision AI Scanner
          </button>
          <button
            className={`tab-btn ${activeTab === 'meal' ? 'active' : ''}`}
            onClick={() => setActiveTab('meal')}
          >
            💬 Describe Meal (AI)
          </button>
        </nav>

        {/* TAB 1: Single Food Calculator */}
        {activeTab === 'single' && (
          <div className="card">
            <div className="form-group">
              <label className="form-label">Food Item Name</label>
              <input
                className="text-input"
                type="text"
                placeholder="e.g. Bajra, Apple, Ragi, Quinoa, Rice flakes"
                value={foodName}
                onChange={(e) => setFoodName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && analyzeSingleFood()}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Food Category</label>
              <select
                className="select-input"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Portion Size (grams)</label>
              <div className="stepper-container">
                <input
                  className="stepper-input"
                  type="number"
                  min="1"
                  max="5000"
                  value={portion}
                  onChange={(e) => setPortion(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && analyzeSingleFood()}
                />
                <div className="stepper-controls">
                  <button className="stepper-btn" onClick={() => stepPortion(-25)} title="-25g">
                    −
                  </button>
                  <button className="stepper-btn" onClick={() => stepPortion(25)} title="+25g">
                    +
                  </button>
                </div>
              </div>
            </div>

            <button className="btn-primary" onClick={analyzeSingleFood} disabled={loading}>
              {loading ? 'Calculating Nutritional Macros...' : 'Analyze Food & Calculate Macros'}
            </button>
          </div>
        )}

        {/* TAB 2: Vision AI Scanner */}
        {activeTab === 'vision' && (
          <div className="card">
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              style={{ display: 'none' }}
              onChange={(e) => e.target.files && handleFileSelect(e.target.files[0])}
            />

            {!imagePreview ? (
              <div
                className={`dropzone ${isDragging ? 'dragover' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault()
                  setIsDragging(true)
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current && fileInputRef.current.click()}
              >
                <div className="dropzone-icon">☁️</div>
                <div className="dropzone-title">Drag &amp; drop meal photo here, or click to browse</div>
                <div className="dropzone-hint">Supports JPEG, PNG, WebP up to 20MB • Powered by Gemini Vision</div>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={(e) => {
                    e.stopPropagation()
                    fileInputRef.current && fileInputRef.current.click()
                  }}
                >
                  Browse Files
                </button>
              </div>
            ) : (
              <div className="preview-container">
                <img src={imagePreview} alt="Meal preview" className="preview-image" />
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button
                    className="btn-secondary"
                    onClick={() => {
                      setSelectedImage(null)
                      setImagePreview(null)
                    }}
                  >
                    Change Image
                  </button>
                  <button className="btn-primary" onClick={analyzeImage} disabled={loading}>
                    {loading ? 'Scanning with Vision AI...' : 'Scan Meal with Vision AI'}
                  </button>
                </div>
              </div>
            )}

            {visionNotice && (
              <div className="alert-box alert-warning">
                <span>ℹ️</span>
                <span>{visionNotice}</span>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: Natural Language Meal Description */}
        {activeTab === 'meal' && (
          <div className="card">
            <div className="form-group">
              <label className="form-label">Describe Your Meal</label>
              <textarea
                className="text-input"
                rows="3"
                placeholder="e.g. 2 whole wheat rotis with 1 bowl of yellow dal tadka, cucumber tomato salad, and 1 glass buttermilk"
                value={mealText}
                onChange={(e) => setMealText(e.target.value)}
              />
            </div>
            <button className="btn-primary" onClick={analyzeMealText} disabled={loading}>
              {loading ? 'Parsing Meal with AI...' : 'Decompose & Add Meal to Log'}
            </button>

            {mealTextNotice && (
              <div className="alert-box alert-warning">
                <span>ℹ️</span>
                <span>{mealTextNotice}</span>
              </div>
            )}
          </div>
        )}

        {/* Errors */}
        {error && (
          <div className="alert-box alert-error">
            <span>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        {/* Warning Banner (e.g. Unseen food fallback) */}
        {warning && (
          <div className="alert-box alert-warning">
            <span>⚠️</span>
            <span>{warning}</span>
          </div>
        )}

        {/* Results Card */}
        {results && results.predictions && (
          <div className="card" style={{ marginTop: '20px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="alert-box alert-success" style={{ margin: 0, flex: 1 }}>
                <span>✅</span>
                <span>
                  <strong>{results.food_item}</strong> ({results.portion_g}g) &bull;{' '}
                  <span style={{ opacity: 0.85 }}>{results.category}</span>
                </span>
              </div>
              <button
                className="btn-secondary"
                style={{ marginLeft: '12px', whiteSpace: 'nowrap' }}
                onClick={addToMealLog}
              >
                + Add to Meal Log
              </button>
            </div>

            <div className="macro-grid">
              <div className="macro-card calories">
                <div className="macro-header">🔥 Calories</div>
                <div className="macro-amount">
                  {results.predictions.Calories_kcal} <span className="macro-unit">kcal</span>
                </div>
              </div>

              <div className="macro-card protein">
                <div className="macro-header">🥩 Protein</div>
                <div className="macro-amount">
                  {results.predictions.Protein_g} <span className="macro-unit">g</span>
                </div>
              </div>

              <div className="macro-card carbs">
                <div className="macro-header">🍞 Carbohydrates</div>
                <div className="macro-amount">
                  {results.predictions.Carbs_g} <span className="macro-unit">g</span>
                </div>
              </div>

              <div className="macro-card fat">
                <div className="macro-header">🥑 Healthy Fats</div>
                <div className="macro-amount">
                  {results.predictions.Fat_g} <span className="macro-unit">g</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Meal Log & Aggregate Totals (Issue #26) */}
        {mealLog.length > 0 && (
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '18px', margin: 0 }}>📋 Daily Meal Log ({mealLog.length} items)</h2>
              <button className="btn-secondary" onClick={clearMealLog}>
                Clear Log
              </button>
            </div>

            <table className="meal-log-table">
              <thead>
                <tr>
                  <th>Food</th>
                  <th>Portion</th>
                  <th>Calories</th>
                  <th>Protein</th>
                  <th>Carbs</th>
                  <th>Fat</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {mealLog.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.food_item}</strong></td>
                    <td>{item.portion_g}g</td>
                    <td>{item.predictions.Calories_kcal} kcal</td>
                    <td>{item.predictions.Protein_g}g</td>
                    <td>{item.predictions.Carbs_g}g</td>
                    <td>{item.predictions.Fat_g}g</td>
                    <td>
                      <button
                        className="delete-row-btn"
                        onClick={() => removeFromMealLog(item.id)}
                        title="Remove item"
                      >
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Aggregated Totals Banner */}
            <div className="meal-totals-card">
              <h3 className="totals-title">📊 Total Meal Nutritional Summary</h3>
              <div className="macro-grid" style={{ marginTop: 0 }}>
                <div className="macro-card calories">
                  <div className="macro-header">Total Energy</div>
                  <div className="macro-amount">
                    {Math.round(mealTotals.calories * 10) / 10} <span className="macro-unit">kcal</span>
                  </div>
                </div>

                <div className="macro-card protein">
                  <div className="macro-header">Total Protein</div>
                  <div className="macro-amount">
                    {Math.round(mealTotals.protein * 10) / 10} <span className="macro-unit">g</span>
                  </div>
                </div>

                <div className="macro-card carbs">
                  <div className="macro-header">Total Carbs</div>
                  <div className="macro-amount">
                    {Math.round(mealTotals.carbs * 10) / 10} <span className="macro-unit">g</span>
                  </div>
                </div>

                <div className="macro-card fat">
                  <div className="macro-header">Total Fat</div>
                  <div className="macro-amount">
                    {Math.round(mealTotals.fat * 10) / 10} <span className="macro-unit">g</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default App