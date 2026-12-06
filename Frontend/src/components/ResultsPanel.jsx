export default function ResultsPanel({
  result,
  isSample,
  onAddToLog,
  onSaveFavorite,
  isFavorite,
  justAdded,
}) {
  if (!result || !result.predictions) return null

  const {
    food_item,
    portion_g,
    portion_label,
    source = '',
    predictions,
    ai_reasoning,
    ai_confidence,
    warning,
    description,
  } = result

  const kcal = Math.round(Number(predictions.Calories_kcal) || 0)
  const protein = Number(predictions.Protein_g) || 0
  const carbs = Number(predictions.Carbs_g) || 0
  const fat = Number(predictions.Fat_g) || 0

  const pCal = protein * 4
  const cCal = carbs * 4
  const fCal = fat * 9
  const totalMacroCal = pCal + cCal + fCal

  const pPct = totalMacroCal > 0 ? Math.round((pCal / totalMacroCal) * 100) : 33
  const cPct = totalMacroCal > 0 ? Math.round((cCal / totalMacroCal) * 100) : 34
  const fPct = totalMacroCal > 0 ? Math.max(0, 100 - pPct - cPct) : 33

  const radius = 45
  const circumference = 2 * Math.PI * radius
  const pLen = (pPct / 100) * circumference
  const cLen = (cPct / 100) * circumference
  const fLen = (fPct / 100) * circumference

  const sourceLower = source.toLowerCase()
  let pillClass = 'gemini'
  let pillLabel = source || 'Gemini AI Prediction'
  if (sourceLower.includes('ifct')) {
    pillClass = 'ifct'
    pillLabel = sourceLower.includes('vision') ? 'Vision + IFCT RAG' : 'IFCT RAG (Exact)'
  } else if (sourceLower.includes('catboost') || sourceLower.includes('random forest')) {
    pillClass = 'ml'
    pillLabel = sourceLower.includes('vision') ? 'Vision + CatBoost ML' : 'CatBoost ML (RAG)'
  } else if (sourceLower.includes('vision')) {
    pillClass = 'gemini'
    pillLabel = 'Gemini Vision AI'
  } else if (sourceLower.includes('gemini')) {
    pillClass = 'gemini'
    pillLabel = 'Gemini AI Prediction'
  }

  const calloutText = ai_reasoning
    ? `${ai_reasoning}${ai_confidence ? ` Confidence ${ai_confidence}.` : ''}`
    : description || warning

  return (
    <div className="card" aria-live="polite">
      <div className="result-header">
        <div>
          <div className="result-meta">
            Result &middot; {portion_label || `${portion_g} g`}
          </div>
          <h3 className="result-title">{food_item}</h3>
        </div>
        <span className={`source-pill ${pillClass}`}>{pillLabel}</span>
      </div>

      {calloutText && (
        <div className={`reasoning-box ${pillClass === 'ifct' ? 'info' : ''}`}>
          {calloutText}
        </div>
      )}

      <div className="donut-row">
        <div className="donut-wrap">
          <svg width="116" height="116" viewBox="0 0 116 116" role="img" aria-label={`Macro split: ${pPct}% protein, ${cPct}% carbs, ${fPct}% fat`}>
            <circle cx="58" cy="58" r={radius} fill="none" stroke="#EFECE4" strokeWidth="12" />
            <circle
              cx="58" cy="58" r={radius} fill="none" stroke="var(--emerald-bar)" strokeWidth="12"
              strokeDasharray={`${pLen} ${circumference}`} strokeDashoffset="0" transform="rotate(-90 58 58)"
            />
            <circle
              cx="58" cy="58" r={radius} fill="none" stroke="var(--blue-accent)" strokeWidth="12"
              strokeDasharray={`${cLen} ${circumference}`} strokeDashoffset={-pLen} transform="rotate(-90 58 58)"
            />
            <circle
              cx="58" cy="58" r={radius} fill="none" stroke="var(--amber-warm)" strokeWidth="12"
              strokeDasharray={`${fLen} ${circumference}`} strokeDashoffset={-(pLen + cLen)} transform="rotate(-90 58 58)"
            />
          </svg>
          <div className="donut-center">
            <span className="donut-kcal-num">{kcal}</span>
            <span className="donut-kcal-unit">kcal</span>
          </div>
        </div>

        <div className="macro-legend">
          <div className="legend-item">
            <span className="legend-label">
              <span className="legend-dot" style={{ background: 'var(--emerald-bar)' }} />
              Protein
            </span>
            <span className="legend-pct">{pPct}%</span>
          </div>
          <div className="legend-item">
            <span className="legend-label">
              <span className="legend-dot" style={{ background: 'var(--blue-accent)' }} />
              Carbs
            </span>
            <span className="legend-pct">{cPct}%</span>
          </div>
          <div className="legend-item">
            <span className="legend-label">
              <span className="legend-dot" style={{ background: 'var(--amber-warm)' }} />
              Fat
            </span>
            <span className="legend-pct">{fPct}%</span>
          </div>
        </div>
      </div>

      <div className="macro-cards-grid">
        <div className="macro-stat-card cal">
          <div className="macro-stat-label">Calories</div>
          <div className="macro-stat-val">{kcal}</div>
        </div>
        <div className="macro-stat-card pro">
          <div className="macro-stat-label">Protein</div>
          <div className="macro-stat-val">{Math.round(protein * 10) / 10} g</div>
        </div>
        <div className="macro-stat-card carb">
          <div className="macro-stat-label">Carbs</div>
          <div className="macro-stat-val">{Math.round(carbs * 10) / 10} g</div>
        </div>
        <div className="macro-stat-card fat">
          <div className="macro-stat-label">Fat</div>
          <div className="macro-stat-val">{Math.round(fat * 10) / 10} g</div>
        </div>
      </div>

      <div className="result-actions-row">
        <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={onAddToLog}>
          {justAdded ? 'Added to Meal Log' : '+ Add to Meal Log'}
        </button>
        <button
          type="button"
          className={`btn-secondary fav-btn ${isFavorite ? 'saved' : ''}`}
          onClick={onSaveFavorite}
          title="Save to My Usuals for one-tap logging"
        >
          {isFavorite ? 'Saved' : 'Save Favorite'}
        </button>
      </div>

      {isSample && (
        <div className="studio-footnote" style={{ textAlign: 'center' }}>
          Previewing sample result — run any lookup or scan above for live calculation.
        </div>
      )}
    </div>
  )
}
