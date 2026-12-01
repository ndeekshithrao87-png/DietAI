import { useState } from 'react'

export default function MealLog({
  mealLog,
  totals,
  targets,
  selectedDate,
  todayKey,
  onChangeDate,
  onRemove,
  onClear,
  favorites,
  onLogFavorite,
  onRemoveFavorite,
  waterMl,
  onChangeWater,
  weightKg,
  onSaveWeight,
  coachData,
  coachLoading,
  onAskCoach,
  mealSuggestions,
  suggestLoading,
  onSuggestMeals,
  onLogSuggestedMeal,
  weeklyHistory,
  user,
  profile,
  syncError,
  onOpenAuth,
  onOpenProfile,
}) {
  const [weightInput, setWeightInput] = useState(weightKg ? String(weightKg) : '')
  const [weightSaved, setWeightSaved] = useState(false)
  const [showPlanner, setShowPlanner] = useState(false)
  const [mealContext, setMealContext] = useState('Next Meal')
  const [craving, setCraving] = useState('')

  const calTarget = targets?.calories || 2200
  const proTarget = targets?.protein || 110
  const carbTarget = targets?.carbs || 275
  const fatTarget = targets?.fat || 73
  const waterTarget = targets?.waterMl || 2500

  const totalCalories = Math.round(totals.calories)
  const progressPct = Math.min(100, Math.round((totalCalories / calTarget) * 100))
  const waterPct = Math.min(100, Math.round(((waterMl || 0) / waterTarget) * 100))

  const shiftDate = (days) => {
    const [y, m, d] = selectedDate.split('-').map(Number)
    const dt = new Date(y, m - 1, d + days)
    const nextKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
    onChangeDate(nextKey)
  }

  const handleWeightSubmit = (e) => {
    e.preventDefault()
    const num = Number(weightInput)
    if (!num || num < 25 || num > 350) return
    onSaveWeight(num)
    setWeightSaved(true)
    setTimeout(() => setWeightSaved(false), 1500)
  }

  const maxWeeklyCal = Math.max(
    calTarget,
    ...weeklyHistory.map((d) => d.calories || 0),
    100
  )

  return (
    <section id="daily-log" className="log-section">
      <div className="container">
        <div className="log-card">
          <div className="log-left">
            <div className="log-top-bar">
              <div>
                <p className="section-eyebrow" style={{ marginBottom: '4px' }}>DAILY MEAL LOG</p>
                <h2 className="section-heading" style={{ marginBottom: 0 }}>
                  {selectedDate === todayKey ? "Today's plate" : `Plate · ${selectedDate}`}
                </h2>
              </div>

              <div className="date-switcher">
                <button
                  type="button"
                  className="date-nav-btn"
                  onClick={() => shiftDate(-1)}
                  aria-label="Previous day"
                >
                  &larr;
                </button>
                <span className="date-label">
                  {selectedDate === todayKey ? 'Today' : selectedDate}
                </span>
                <button
                  type="button"
                  className="date-nav-btn"
                  onClick={() => shiftDate(1)}
                  disabled={selectedDate >= todayKey}
                  aria-label="Next day"
                >
                  &rarr;
                </button>
              </div>
            </div>

            {!user ? (
              <div className="sync-banner">
                <span>Logging locally as guest.</span>
                <button type="button" className="link-btn" onClick={onOpenAuth}>
                  Sign in to sync across devices
                </button>
              </div>
            ) : syncError ? (
              <div className="error-banner" role="alert">
                Cloud sync issue: {syncError}
              </div>
            ) : null}

            {/* Saved Favorites Strip ("My Usuals") */}
            {favorites.length > 0 && (
              <div className="favorites-strip">
                <span className="favorites-label">My Usuals:</span>
                <div className="favorites-chips">
                  {favorites.map((fav) => (
                    <div key={fav.id} className="fav-chip-wrap">
                      <button
                        type="button"
                        className="quick-chip"
                        onClick={() => onLogFavorite(fav)}
                        title={`Add ${fav.food_item} (${Math.round(fav.predictions?.Calories_kcal || 0)} kcal)`}
                      >
                        + {fav.food_item}
                      </button>
                      <button
                        type="button"
                        className="fav-chip-del"
                        onClick={() => onRemoveFavorite(fav.id)}
                        aria-label={`Remove ${fav.food_item} from favorites`}
                      >
                        &times;
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {mealLog.length === 0 ? (
              <div className="empty-log-state">
                Your plate is empty for {selectedDate === todayKey ? 'today' : selectedDate}. Analyze
                a food or describe a meal above and click <strong>+ Add to Meal Log</strong>.
              </div>
            ) : (
              <>
                <ul className="log-items-list">
                  {mealLog.map((item) => (
                    <li key={item.id} className="log-item-row">
                      <div className="log-item-name">
                        {item.food_item}{' '}
                        <span className="log-item-portion">
                          &middot; {item.portion_label || `${item.portion_g}g`}
                        </span>
                      </div>
                      <div className="log-item-right">
                        <span className="log-item-kcal">
                          {Math.round(Number(item.predictions.Calories_kcal) || 0)} kcal
                        </span>
                        <button
                          type="button"
                          className="log-remove-btn"
                          onClick={() => onRemove(item.id)}
                          aria-label={`Remove ${item.food_item} from meal log`}
                        >
                          &times;
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>

                <div className="log-footer-actions">
                  <button type="button" className="log-clear-btn" onClick={onClear}>
                    Clear log
                  </button>
                  <div className="log-ai-btns">
                    <button
                      type="button"
                      className="btn-secondary coach-trigger-btn"
                      onClick={() => setShowPlanner((prev) => !prev)}
                    >
                      What to eat next?
                    </button>
                    <button
                      type="button"
                      className="btn-primary coach-trigger-btn"
                      onClick={onAskCoach}
                      disabled={coachLoading}
                    >
                      {coachLoading ? 'Thinking...' : 'Ask DietAI Coach'}
                    </button>
                  </div>
                </div>
              </>
            )}

            {mealLog.length === 0 && (
              <div className="log-footer-actions">
                <div className="log-ai-btns">
                  <button
                    type="button"
                    className="btn-secondary coach-trigger-btn"
                    onClick={() => setShowPlanner((prev) => !prev)}
                  >
                    What to eat next?
                  </button>
                  <button
                    type="button"
                    className="btn-primary coach-trigger-btn"
                    onClick={onAskCoach}
                    disabled={coachLoading}
                  >
                    {coachLoading ? 'Thinking...' : 'Ask DietAI Coach'}
                  </button>
                </div>
              </div>
            )}

            {/* What Should I Eat Next? Planner */}
            {showPlanner && (
              <div className="planner-box">
                <div className="planner-header">
                  <div>
                    <span className="favorites-label" style={{ marginBottom: '2px' }}>
                      SMART MEAL PLANNER
                    </span>
                    <div className="checkin-sub">
                      Remaining today:{' '}
                      <strong>{Math.max(0, calTarget - totalCalories)} kcal</strong> &middot;{' '}
                      <strong>{Math.max(0, Math.round(proTarget - totals.protein))}g protein</strong>
                    </div>
                  </div>
                </div>

                <form
                  className="planner-form"
                  onSubmit={(e) => {
                    e.preventDefault()
                    onSuggestMeals(mealContext, craving)
                  }}
                >
                  <select
                    className="select-control"
                    aria-label="Meal slot"
                    value={mealContext}
                    onChange={(e) => setMealContext(e.target.value)}
                  >
                    <option value="Next Meal">Next Meal</option>
                    <option value="Lunch">Lunch</option>
                    <option value="Evening Snack">Evening Snack</option>
                    <option value="Dinner">Dinner</option>
                    <option value="Light / Late Night">Light / Late Night</option>
                  </select>
                  <input
                    type="text"
                    className="input-control"
                    placeholder="Craving? (e.g., high protein, light, spicy)"
                    value={craving}
                    onChange={(e) => setCraving(e.target.value)}
                  />
                  <button type="submit" className="btn-primary" disabled={suggestLoading}>
                    {suggestLoading ? 'Finding...' : 'Suggest'}
                  </button>
                </form>

                {mealSuggestions && (
                  <div className="planner-results" aria-live="polite">
                    {mealSuggestions.summary && (
                      <p className="planner-summary">{mealSuggestions.summary}</p>
                    )}
                    <div className="planner-meals-list">
                      {(mealSuggestions.meals || []).map((m, idx) => (
                        <div key={idx} className="planner-meal-card">
                          <div className="planner-meal-top">
                            <div>
                              <div className="planner-meal-name">
                                {m.food_name}{' '}
                                <span className="log-item-portion">&middot; {m.portion_g}g</span>
                              </div>
                              <div className="planner-meal-macros">
                                {Math.round(m.Calories_kcal)} kcal &middot; {m.Protein_g}g P &middot;{' '}
                                {m.Carbs_g}g C &middot; {m.Fat_g}g F
                              </div>
                            </div>
                            <button
                              type="button"
                              className="stepper-mini-btn"
                              onClick={() => onLogSuggestedMeal(m)}
                            >
                              + Log
                            </button>
                          </div>
                          {m.reason && <p className="planner-meal-reason">{m.reason}</p>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Personalized AI Coach Card */}
            {coachData && (
              <div className="coach-card" aria-live="polite">
                <div className="coach-card-top">
                  <span className="badge-gemini" style={{ marginBottom: 0 }}>
                    DietAI Coach &middot; Score {coachData.score ?? 80}/100
                  </span>
                </div>
                <h4 className="coach-headline">{coachData.headline}</h4>
                <p className="coach-feedback">{coachData.feedback}</p>
                {Array.isArray(coachData.suggestions) && coachData.suggestions.length > 0 && (
                  <ul className="coach-suggestions">
                    {coachData.suggestions.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="log-right">
            <div className="log-summary-label">Calories ({selectedDate === todayKey ? 'today' : selectedDate})</div>
            <div className="log-calories-total">
              {totalCalories}
              <span>/ {calTarget.toLocaleString()} kcal</span>
            </div>

            <div
              className="goal-track"
              role="progressbar"
              aria-valuenow={totalCalories}
              aria-valuemin={0}
              aria-valuemax={calTarget}
            >
              <div className="goal-fill" style={{ width: `${progressPct}%` }} />
            </div>

            <div className="log-macro-grid">
              <div className="log-macro-card p">
                <div className="label">Protein</div>
                <div className="val">
                  {Math.round(totals.protein)}
                  <span className="target-sub">/{proTarget}g</span>
                </div>
              </div>
              <div className="log-macro-card c">
                <div className="label">Carbs</div>
                <div className="val">
                  {Math.round(totals.carbs)}
                  <span className="target-sub">/{carbTarget}g</span>
                </div>
              </div>
              <div className="log-macro-card f">
                <div className="label">Fat</div>
                <div className="val">
                  {Math.round(totals.fat)}
                  <span className="target-sub">/{fatTarget}g</span>
                </div>
              </div>
            </div>

            {/* Hydration & Weight Check-in */}
            <div className="checkin-box">
              <div className="checkin-row">
                <div>
                  <div className="checkin-title">Water intake</div>
                  <div className="checkin-sub">
                    {waterMl || 0} / {waterTarget} ml ({waterPct}%)
                  </div>
                </div>
                <div className="checkin-btns">
                  <button
                    type="button"
                    className="stepper-mini-btn"
                    onClick={() => onChangeWater(-250)}
                    aria-label="Remove 250ml water"
                  >
                    &minus;
                  </button>
                  <button
                    type="button"
                    className="stepper-mini-btn"
                    onClick={() => onChangeWater(250)}
                    aria-label="Add 250ml water"
                  >
                    +250ml
                  </button>
                </div>
              </div>

              <form className="weight-row" onSubmit={handleWeightSubmit}>
                <div>
                  <label htmlFor="daily-weight" className="checkin-title">
                    Weight &amp; BMI
                  </label>
                  <div className="checkin-sub">
                    BMI:{' '}
                    <button
                      type="button"
                      className="link-btn"
                      onClick={onOpenProfile}
                      style={{ fontSize: '11px' }}
                    >
                      {profile?.bmi || '—'} ({profile?.bmiCategory || 'Set height'})
                    </button>
                  </div>
                </div>
                <div className="weight-input-group">
                  <input
                    id="daily-weight"
                    type="number"
                    min="25"
                    max="350"
                    step="0.1"
                    placeholder={profile?.weightKg ? String(profile.weightKg) : '70.0'}
                    className="weight-input"
                    value={weightInput}
                    onChange={(e) => setWeightInput(e.target.value)}
                  />
                  <button type="submit" className="weight-save-btn">
                    {weightSaved ? 'Saved' : 'Save'}
                  </button>
                </div>
              </form>
            </div>

            {/* 7-Day Calorie Trend */}
            <div className="trend-box">
              <div className="trend-header">
                <span className="checkin-title">7-Day Calorie Trend</span>
                <span className="checkin-sub">Goal: {calTarget} kcal</span>
              </div>
              <div className="trend-bars">
                {weeklyHistory.map((day) => {
                  const hPct = Math.max(6, Math.round(((day.calories || 0) / maxWeeklyCal) * 100))
                  const isSelected = day.key === selectedDate
                  return (
                    <button
                      key={day.key}
                      type="button"
                      className={`trend-col ${isSelected ? 'selected' : ''}`}
                      onClick={() => onChangeDate(day.key)}
                      title={`${day.key}: ${Math.round(day.calories || 0)} kcal`}
                    >
                      <div className="trend-bar-track">
                        <div
                          className={`trend-bar-fill ${(day.calories || 0) > calTarget ? 'over' : ''}`}
                          style={{ height: `${hPct}%` }}
                        />
                      </div>
                      <span className="trend-day-label">{day.shortLabel}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
