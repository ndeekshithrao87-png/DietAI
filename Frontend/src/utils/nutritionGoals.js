export const DEFAULT_PROFILE = {
  age: 26,
  gender: 'male',
  heightCm: 172,
  weightKg: 70,
  bmi: 23.7,
  bmiCategory: 'Normal',
  activityLevel: 'moderate',
  goal: 'maintain',
  dietPreference: 'balanced',
  allergies: '',
  targets: {
    calories: 2200,
    protein: 110,
    carbs: 275,
    fat: 73,
    waterMl: 2500,
  },
}

export function calculateBMI(weightKg, heightCm) {
  const w = Number(weightKg)
  const hM = Number(heightCm) / 100
  if (!w || !hM || hM <= 0) return { bmi: 0, bmiCategory: 'Unknown' }
  const bmi = Math.round((w / (hM * hM)) * 10) / 10
  let bmiCategory = 'Normal'
  if (bmi < 18.5) bmiCategory = 'Underweight'
  else if (bmi < 25) bmiCategory = 'Normal'
  else if (bmi < 30) bmiCategory = 'Overweight'
  else bmiCategory = 'Obese'
  return { bmi, bmiCategory }
}

const ACTIVITY_MULTIPLIERS = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
}

const GOAL_ADJUSTMENTS = {
  lose: -450,
  maintain: 0,
  gain: 350,
}

/**
 * Calculates personalized daily calorie & macro targets using Mifflin-St Jeor BMR.
 */
export function calculateTargets({ age, gender, heightCm, weightKg, activityLevel, goal }) {
  const w = Math.max(30, Number(weightKg) || 70)
  const h = Math.max(100, Number(heightCm) || 170)
  const a = Math.max(12, Number(age) || 25)

  let bmr = 10 * w + 6.25 * h - 5 * a
  if (gender === 'female') {
    bmr -= 161
  } else if (gender === 'male') {
    bmr += 5
  } else {
    bmr -= 78
  }

  const mult = ACTIVITY_MULTIPLIERS[activityLevel] || 1.55
  const tdee = bmr * mult
  const adj = GOAL_ADJUSTMENTS[goal] || 0
  const calories = Math.max(1200, Math.round((tdee + adj) / 10) * 10)

  // Macro split tailored by goal
  const proteinPerKg = goal === 'lose' ? 1.8 : goal === 'gain' ? 1.9 : 1.5
  const protein = Math.round(w * proteinPerKg)
  const fat = Math.round((calories * 0.28) / 9)
  const remainingCal = Math.max(200, calories - protein * 4 - fat * 9)
  const carbs = Math.round(remainingCal / 4)
  const waterMl = Math.round((w * 35) / 100) * 100

  return { calories, protein, carbs, fat, waterMl }
}

export function getDateKey(date = new Date()) {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function getLast7DateKeys() {
  const keys = []
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    keys.push({
      key: getDateKey(d),
      shortLabel: d.toLocaleDateString('en-US', { weekday: 'short' }),
    })
  }
  return keys
}
