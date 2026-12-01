import { useEffect, useRef, useState } from 'react'
import { calculateBMI, calculateTargets } from '../utils/nutritionGoals'

export default function ProfileModal({ isOpen, onClose, profile, onSave }) {
  const dialogRef = useRef(null)
  const [form, setForm] = useState(profile)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (isOpen && !dialog.open) {
      dialog.showModal()
    } else if (!isOpen && dialog.open) {
      dialog.close()
    }
  }, [isOpen])

  const previewTargets = calculateTargets(form)
  const previewBmi = calculateBMI(form.weightKg, form.heightCm)

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await onSave({
        ...form,
        age: Number(form.age),
        heightCm: Number(form.heightCm),
        weightKg: Number(form.weightKg),
        bmi: previewBmi.bmi,
        bmiCategory: previewBmi.bmiCategory,
        targets: previewTargets,
      })
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog wide"
      onClose={onClose}
      aria-labelledby="profile-modal-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <p className="section-eyebrow" style={{ marginBottom: '4px' }}>PERSONALIZATION</p>
            <h3 id="profile-modal-title" className="modal-title">
              Your Body, Diet &amp; Daily Goals
            </h3>
          </div>
          <button type="button" className="log-remove-btn" onClick={onClose} aria-label="Close modal">
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="profile-grid">
            <div>
              <label htmlFor="prof-age" className="field-label">Age</label>
              <input
                id="prof-age"
                type="number"
                min="12"
                max="110"
                className="input-control"
                value={form.age}
                onChange={(e) => handleChange('age', e.target.value)}
                required
              />
            </div>

            <div>
              <label htmlFor="prof-gender" className="field-label">Gender</label>
              <select
                id="prof-gender"
                className="select-control"
                value={form.gender}
                onChange={(e) => handleChange('gender', e.target.value)}
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label htmlFor="prof-height" className="field-label">Height (cm)</label>
              <input
                id="prof-height"
                type="number"
                min="100"
                max="250"
                className="input-control"
                value={form.heightCm}
                onChange={(e) => handleChange('heightCm', e.target.value)}
                required
              />
            </div>

            <div>
              <label htmlFor="prof-weight" className="field-label">Weight (kg)</label>
              <input
                id="prof-weight"
                type="number"
                min="30"
                max="300"
                step="0.5"
                className="input-control"
                value={form.weightKg}
                onChange={(e) => handleChange('weightKg', e.target.value)}
                required
              />
            </div>
          </div>

          <div className="two-col-row">
            <div>
              <label htmlFor="prof-activity" className="field-label">Activity level</label>
              <select
                id="prof-activity"
                className="select-control"
                value={form.activityLevel}
                onChange={(e) => handleChange('activityLevel', e.target.value)}
              >
                <option value="sedentary">Sedentary (desk job)</option>
                <option value="light">Light (1-2 days/wk)</option>
                <option value="moderate">Moderate (3-5 days/wk)</option>
                <option value="active">Active (6-7 days/wk)</option>
                <option value="very_active">Very active (athlete)</option>
              </select>
            </div>

            <div>
              <label htmlFor="prof-goal" className="field-label">Primary goal</label>
              <select
                id="prof-goal"
                className="select-control"
                value={form.goal}
                onChange={(e) => handleChange('goal', e.target.value)}
              >
                <option value="lose">Fat loss (-450 kcal)</option>
                <option value="maintain">Maintain weight</option>
                <option value="gain">Lean muscle (+350 kcal)</option>
              </select>
            </div>
          </div>

          <div className="two-col-row">
            <div>
              <label htmlFor="prof-diet" className="field-label">Dietary preference</label>
              <select
                id="prof-diet"
                className="select-control"
                value={form.dietPreference}
                onChange={(e) => handleChange('dietPreference', e.target.value)}
              >
                <option value="balanced">Balanced (All foods)</option>
                <option value="vegetarian">Vegetarian</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="non_veg">Non-Vegetarian</option>
                <option value="vegan">Vegan</option>
              </select>
            </div>

            <div>
              <label htmlFor="prof-allergies" className="field-label">Allergies / Avoid</label>
              <input
                id="prof-allergies"
                type="text"
                className="input-control"
                placeholder="e.g., peanuts, lactose"
                value={form.allergies || ''}
                onChange={(e) => handleChange('allergies', e.target.value)}
              />
            </div>
          </div>

          <div className="targets-preview">
            <div className="targets-preview-title">
              Calculated Daily Targets &amp; BMI ({previewBmi.bmi} &middot; {previewBmi.bmiCategory})
            </div>
            <div className="targets-preview-grid">
              <div><strong>{previewTargets.calories}</strong><span>kcal</span></div>
              <div><strong>{previewTargets.protein}g</strong><span>Protein</span></div>
              <div><strong>{previewTargets.carbs}g</strong><span>Carbs</span></div>
              <div><strong>{previewTargets.fat}g</strong><span>Fat</span></div>
              <div><strong>{previewBmi.bmi}</strong><span>BMI</span></div>
            </div>
          </div>

          <button type="submit" className="btn-primary btn-full" disabled={saving}>
            {saving ? 'Saving profile...' : 'Save Personal Targets'}
          </button>
        </form>
      </div>
    </dialog>
  )
}
