import { useState } from 'react'

function App() {
  const [foodName, setFoodName] = useState('')
  const [category, setCategory] = useState('')
  const [portion, setPortion] = useState('')
  const [results, setResults] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const analyzeMeal = async () => {
    // Validation: Check if any box is empty!
    if (!foodName.trim() || !category.trim() || !portion) {
      setError('Please complete all inputs before analyzing!')
      return
    }

    setLoading(true)
    setError('')
    
    try {
      const response = await fetch('http://127.0.0.1:8000/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          food_name: foodName,
          category: category,
          portion_g: Number(portion)
        })
      })

      if (!response.ok) throw new Error("Backend connection failed.")
      
      const data = await response.json()
      setResults(data.predictions)
    } catch (err) {
      setError("Error connecting to AI Backend. Is FastAPI running?")
    }
    setLoading(false)
  }

  // Allow pressing "Enter" to submit
  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      analyzeMeal()
    }
  }

  // --- STYLING CONSTANTS TO MATCH STREAMLIT EXACTLY ---
  const styles = {
    page: { minHeight: '100vh', backgroundColor: '#0e1117', color: '#fafafa', padding: '40px 20px', fontFamily: '"Source Sans Pro", sans-serif' },
    container: { maxWidth: '800px', margin: '0 auto' },
    title: { fontSize: '2.5rem', fontWeight: '700', marginBottom: '40px' },
    label: { display: 'block', fontSize: '14px', marginBottom: '8px', color: '#fafafa' },
    input: { width: '100%', padding: '12px 16px', marginBottom: '24px', backgroundColor: '#262730', border: '1px solid #262730', borderRadius: '8px', fontSize: '16px', color: '#fafafa', boxSizing: 'border-box', outline: 'none' },
    button: { width: '100%', padding: '12px', marginTop: '10px', fontSize: '16px', backgroundColor: '#262730', color: '#fafafa', border: '1px solid #444', borderRadius: '8px', cursor: 'pointer', transition: 'border 0.2s' },
    successBox: { marginTop: '20px', backgroundColor: '#173620', border: '1px solid #1f4729', borderRadius: '8px', padding: '16px', color: '#50c878', display: 'flex', alignItems: 'center', gap: '10px' },
    macroContainer: { display: 'flex', justifyContent: 'space-between', marginTop: '20px', flexWrap: 'wrap', gap: '20px' },
    macroItem: { flex: '1', minWidth: '120px' },
    macroTitle: { fontSize: '14px', color: '#fafafa', marginBottom: '5px' },
    macroValue: { fontSize: '32px', fontWeight: '600', color: '#fafafa', margin: '0' },
    macroUnit: { fontSize: '20px', fontWeight: '400' }
  }

  return (
    <div style={styles.page}>
      <div style={styles.container}>
            
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '20px' }}>
          <span style={{ fontSize: '14px', color: '#bbb' }}>Deploy ⠇</span>
        </div>

        {/* IMAGE UPLOADER (Milestone 2) */}
        <div style={{ marginBottom: '30px' }}>
          <label style={styles.label}>Upload Food Image</label>
          <div style={{ border: '1px dashed #444', borderRadius: '8px', padding: '40px', textAlign: 'center', backgroundColor: '#262730', color: '#fafafa' }}>
            <span style={{ fontSize: '24px' }}>☁️</span>
            <p style={{ margin: '10px 0', fontSize: '16px' }}>Drag and drop file here</p>
            <p style={{ margin: '0', fontSize: '12px', color: '#bbb' }}>Limit 200MB per file • Vision AI Auto-Detect</p>
            <button style={{ marginTop: '15px', padding: '6px 12px', backgroundColor: '#0e1117', color: '#fafafa', border: '1px solid #444', borderRadius: '4px', cursor: 'pointer' }}>Browse files</button>
          </div>
        </div>

        <div style={{ marginBottom: '40px' }}>
          <label style={styles.label}>Detected Food Item</label>
          <input 
            value={foodName} 
            onChange={(e) => setFoodName(e.target.value)} 
            onKeyDown={handleKeyDown} 
            style={styles.input} 
          />

          <label style={styles.label}>Detected Category</label>
          <input 
            value={category} 
            onChange={(e) => setCategory(e.target.value)} 
            onKeyDown={handleKeyDown} 
            style={styles.input} 
          />

          <label style={styles.label}>Estimated Portion (grams)</label>
          <div style={{ display: 'flex', backgroundColor: '#262730', borderRadius: '8px', border: '1px solid #262730' }}>
             <input 
               type="number" 
               value={portion} 
               onChange={(e) => setPortion(e.target.value)} 
               onKeyDown={handleKeyDown} 
               style={{...styles.input, marginBottom: 0, border: 'none', flex: 1}} 
             />
             <div style={{ display: 'flex', alignItems: 'center', padding: '0 15px', color: '#fafafa', gap: '15px' }}>
                <span style={{cursor: 'pointer'}}>-</span>
                <span style={{cursor: 'pointer'}}>+</span>
             </div>
          </div>
        </div>

        <hr style={{ borderColor: '#262730', margin: '30px 0' }} />

        <button 
          onClick={analyzeMeal} 
          disabled={loading} 
          style={styles.button}
          onMouseOver={(e) => e.currentTarget.style.borderColor = '#ff4b4b'}
          onMouseOut={(e) => e.currentTarget.style.borderColor = '#444'}
        >
          {loading ? 'Analyzing...' : 'Analyze Meal & Calculate Macros'}
        </button>

        {error && <p style={{ color: '#ff4b4b', marginTop: '15px' }}>{error}</p>}

        {results && (
          <div>
            <div style={styles.successBox}>
              <span>✅</span>
              <span style={{ fontSize: '16px' }}>AI Nutritional Breakdown Complete:</span>
            </div>
            
            <div style={styles.macroContainer}>
              <div style={styles.macroItem}>
                <div style={styles.macroTitle}>🔥 Calories</div>
                <div style={styles.macroValue}>{results.Calories_kcal} <span style={styles.macroUnit}>kcal</span></div>
              </div>
              
              <div style={styles.macroItem}>
                <div style={styles.macroTitle}>🥩 Protein</div>
                <div style={styles.macroValue}>{results.Protein_g} <span style={styles.macroUnit}>g</span></div>
              </div>
              
              <div style={styles.macroItem}>
                <div style={styles.macroTitle}>🍞 Carbs</div>
                <div style={styles.macroValue}>{results.Carbs_g} <span style={styles.macroUnit}>g</span></div>
              </div>
              
              <div style={styles.macroItem}>
                <div style={styles.macroTitle}>🥑 Fats</div>
                <div style={styles.macroValue}>{results.Fat_g} <span style={styles.macroUnit}>g</span></div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default App