import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore'
import './App.css'
import { auth, db } from './firebase'
import { calculateBMI, calculateTargets, DEFAULT_PROFILE, getDateKey, getLast7DateKeys } from './utils/nutritionGoals'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import ResultsPanel from './components/ResultsPanel'
import MealLog from './components/MealLog'
import AuthModal from './components/AuthModal'
import ProfileModal from './components/ProfileModal'
import { Footer, HowItWorks } from './components/HowItWorks'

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
  'Sugars',
]

const QUICK_TRY_PRESETS = [
  { label: 'Bajra', food: 'Bajra', category: 'Cereals and Millets', portion: 150 },
  { label: 'Butter Chicken', food: 'Butter Chicken', category: 'Miscellaneous Foods', portion: 200 },
  { label: 'Apple', food: 'Apple', category: 'Fruits', portion: 150 },
]

const SAMPLE_RESULT = {
  food_item: 'Butter Chicken',
  category: 'Miscellaneous Foods',
  portion_g: 200,
  portion_label: '1 bowl (200 g)',
  source: 'Gemini AI Prediction',
  ai_reasoning: 'Cooked restaurant dish not found in IFCT. Estimated from chicken, butter, tomato and cream.',
  ai_confidence: '86%',
  predictions: {
    Calories_kcal: 380,
    Protein_g: 24,
    Carbs_g: 12,
    Fat_g: 26,
  },
}

const GUEST_STORAGE_KEY = 'dietai_guest_state_v1'

function computeTotals(items) {
  return items.reduce(
    (acc, item) => ({
      calories: acc.calories + (Number(item.predictions?.Calories_kcal) || 0),
      protein: acc.protein + (Number(item.predictions?.Protein_g) || 0),
      carbs: acc.carbs + (Number(item.predictions?.Carbs_g) || 0),
      fat: acc.fat + (Number(item.predictions?.Fat_g) || 0),
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  )
}

function readGuestState() {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function App() {
  const todayKey = useMemo(() => getDateKey(), [])
  const [guestInit] = useState(() => readGuestState())

  // Backend status
  const [apiOnline, setApiOnline] = useState(false)
  const [geminiReady, setGeminiReady] = useState(false)
  const [databaseCount, setDatabaseCount] = useState(542)
  const [categories, setCategories] = useState(FALLBACK_CATEGORIES)

  // Auth & Personalization state
  const [user, setUser] = useState(null)
  const [authModalOpen, setAuthModalOpen] = useState(false)
  const [profileModalOpen, setProfileModalOpen] = useState(false)
  const [profile, setProfile] = useState(() => guestInit.profile || DEFAULT_PROFILE)

  // Daily Logs map keyed by YYYY-MM-DD (empty by default)
  const [selectedDate, setSelectedDate] = useState(todayKey)
  const [logsByDate, setLogsByDate] = useState(() => guestInit.logsByDate || {})
  const logsRef = useRef(logsByDate)
  const [favorites, setFavorites] = useState(() => guestInit.favorites || [])
  const [syncError, setSyncError] = useState('')

  // Studio tabs: 'single' | 'vision' | 'meal'
  const [activeTab, setActiveTab] = useState('single')

  // Single food lookup state
  const [foodName, setFoodName] = useState('Butter Chicken')
  const [category, setCategory] = useState('Miscellaneous Foods')
  const [portion, setPortion] = useState('200')
  const [suggestions, setSuggestions] = useState([])
  const [showSuggestions, setShowSuggestions] = useState(false)

  // Results & feedback state
  const [results, setResults] = useState(SAMPLE_RESULT)
  const [isSample, setIsSample] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [justAdded, setJustAdded] = useState(false)

  // Vision AI state
  const [selectedImage, setSelectedImage] = useState(null)
  const [imagePreview, setImagePreview] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef(null)
  const cameraInputRef = useRef(null)

  // Natural Language Meal state
  const [mealText, setMealText] = useState('')
  const [mealSummary, setMealSummary] = useState('')

  // AI Coach & Next Meal Planner state
  const [coachLoading, setCoachLoading] = useState(false)
  const [suggestLoading, setSuggestLoading] = useState(false)
  const [mealSuggestions, setMealSuggestions] = useState(null)

  // PWA Install prompt state
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null)

  // Current selected day's state
  const currentDayData = useMemo(
    () =>
      logsByDate[selectedDate] || {
        items: [],
        waterMl: 0,
        weightKg: null,
        coachFeedback: null,
      },
    [logsByDate, selectedDate]
  )
  const mealLog = useMemo(() => currentDayData.items || [], [currentDayData])
  const mealTotals = useMemo(() => computeTotals(mealLog), [mealLog])

  // Persist guest state to localStorage when not signed in
  useEffect(() => {
    if (user) return
    try {
      localStorage.setItem(
        GUEST_STORAGE_KEY,
        JSON.stringify({ profile, logsByDate, favorites })
      )
    } catch {
      // Ignore quota errors
    }
  }, [user, profile, logsByDate, favorites])

  useEffect(() => {
    logsRef.current = logsByDate
  }, [logsByDate])

  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault()
      setDeferredInstallPrompt(e)
    }
    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    return () => window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
  }, [])

  const handleInstallApp = async () => {
    if (!deferredInstallPrompt) return
    deferredInstallPrompt.prompt()
    await deferredInstallPrompt.userChoice
    setDeferredInstallPrompt(null)
  }

  // Subscribe to Firebase Auth & load user Firestore data
  useEffect(() => {
    if (!auth) return undefined
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser)
      setSyncError('')
      if (!firebaseUser || !db) return

      try {
        // 1. Load Profile
        const profileSnap = await getDoc(doc(db, 'users', firebaseUser.uid))
        if (profileSnap.exists()) {
          const data = profileSnap.data()
          const computedBmi = data.bmi
            ? { bmi: data.bmi, bmiCategory: data.bmiCategory || 'Normal' }
            : calculateBMI(data.weightKg, data.heightCm)
          setProfile((prev) => ({ ...prev, ...data, ...computedBmi }))
        }

        // 2. Load Daily Logs
        const logsSnap = await getDocs(collection(db, 'users', firebaseUser.uid, 'dailyLogs'))
        const loadedLogs = {}
        logsSnap.forEach((d) => {
          loadedLogs[d.id] = d.data()
        })
        logsRef.current = loadedLogs
        setLogsByDate(loadedLogs)

        // 3. Load Favorites
        const favSnap = await getDocs(collection(db, 'users', firebaseUser.uid, 'favorites'))
        const loadedFavs = []
        favSnap.forEach((d) => {
          loadedFavs.push({ id: d.id, ...d.data() })
        })
        setFavorites(loadedFavs)
      } catch (err) {
        console.warn('Firestore load warning:', err.message)
        setSyncError(err.message || 'Could not load cloud data.')
      }
    })
    return () => unsubscribe()
  }, [])

  // Check API health & fetch categories on mount
  useEffect(() => {
    fetch(`${API_URL}/`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        setApiOnline(true)
        setGeminiReady(Boolean(data.gemini_configured))
        if (data.database_items) setDatabaseCount(data.database_items)
      })
      .catch(() => setApiOnline(false))

    fetch(`${API_URL}/categories`)
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) setCategories(data)
      })
      .catch(() => {})
  }, [])

  // Debounced food autocomplete from /foods
  useEffect(() => {
    const q = foodName.trim()
    if (!q || q.length < 2 || !apiOnline) return
    const timer = setTimeout(() => {
      fetch(`${API_URL}/foods?q=${encodeURIComponent(q)}`)
        .then((res) => (res.ok ? res.json() : []))
        .then((items) => {
          if (Array.isArray(items)) setSuggestions(items)
        })
        .catch(() => setSuggestions([]))
    }, 200)
    return () => clearTimeout(timer)
  }, [foodName, apiOnline])

  // Sync a day's log to state + Firestore synchronously via logsRef
  const persistDayLog = useCallback(
    async (dateKey, updater) => {
      const current = logsRef.current[dateKey] || {
        items: [],
        waterMl: 0,
        weightKg: null,
        coachFeedback: null,
      }
      const updatedDay = updater(current)
      const nextMap = { ...logsRef.current, [dateKey]: updatedDay }
      logsRef.current = nextMap
      setLogsByDate(nextMap)

      if (user && db) {
        try {
          setSyncError('')
          await setDoc(
            doc(db, 'users', user.uid, 'dailyLogs', dateKey),
            {
              date: dateKey,
              items: updatedDay.items || [],
              totals: computeTotals(updatedDay.items || []),
              waterMl: updatedDay.waterMl || 0,
              ...(updatedDay.weightKg ? { weightKg: Number(updatedDay.weightKg) } : {}),
              coachFeedback: updatedDay.coachFeedback || null,
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          )
        } catch (err) {
          console.warn('Failed to sync daily log:', err.message)
          setSyncError(err.message || 'Failed to save log to Firestore.')
        }
      }
    },
    [user]
  )

  const handleSaveProfile = async (nextProfile) => {
    const bmiData = calculateBMI(nextProfile.weightKg, nextProfile.heightCm)
    const enriched = { ...nextProfile, ...bmiData }
    setProfile(enriched)
    if (user && db) {
      try {
        setSyncError('')
        await setDoc(
          doc(db, 'users', user.uid),
          {
            age: enriched.age,
            gender: enriched.gender,
            heightCm: enriched.heightCm,
            weightKg: enriched.weightKg,
            bmi: enriched.bmi,
            bmiCategory: enriched.bmiCategory,
            activityLevel: enriched.activityLevel,
            goal: enriched.goal,
            dietPreference: enriched.dietPreference,
            allergies: enriched.allergies || '',
            targets: enriched.targets,
            updatedAt: serverTimestamp(),
          },
          { merge: true }
        )
      } catch (err) {
        console.warn('Failed to save profile:', err.message)
        setSyncError(err.message || 'Failed to save profile to Firestore.')
      }
    }
  }

  const handleSignOut = async () => {
    if (!auth) return
    await signOut(auth)
    setLogsByDate({})
    setFavorites([])
    setProfile(DEFAULT_PROFILE)
  }

  const stepPortion = (delta) => {
    setPortion((prev) => {
      const current = Number(prev) || 100
      const next = Math.max(1, Math.min(5000, current + delta))
      return String(next)
    })
  }

  const runPrediction = async (targetFood, targetCategory, targetPortion) => {
    const cleanFood = targetFood.trim()
    if (!cleanFood) {
      setError('Please enter a food name.')
      return
    }
    const portionNum = Number(targetPortion)
    if (!portionNum || portionNum <= 0 || portionNum > 5000) {
      setError('Portion size must be between 1g and 5000g.')
      return
    }

    setLoading(true)
    setError('')
    setShowSuggestions(false)

    try {
      const response = await fetch(`${API_URL}/predict`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          food_name: cleanFood,
          category: targetCategory,
          portion_g: portionNum,
        }),
      })

      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Prediction request failed.')

      setResults(data)
      setIsSample(false)
    } catch (err) {
      setError(err.message || 'Unable to reach DietAI Backend on port 8000.')
    } finally {
      setLoading(false)
    }
  }

  const handleLookupSubmit = (e) => {
    e.preventDefault()
    runPrediction(foodName, category, portion)
  }

  const handleQuickTry = (preset) => {
    setFoodName(preset.food)
    if (categories.includes(preset.category)) setCategory(preset.category)
    setPortion(String(preset.portion))
    runPrediction(preset.food, preset.category, preset.portion)
  }

  const compressImageForUpload = (file) =>
    new Promise((resolve) => {
      if (file.size <= 700 * 1024) {
        resolve(file)
        return
      }
      const img = new Image()
      const objectUrl = URL.createObjectURL(file)
      img.onload = () => {
        URL.revokeObjectURL(objectUrl)
        const maxDim = 1280
        let { width, height } = img
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width)
            width = maxDim
          } else {
            width = Math.round((width * maxDim) / height)
            height = maxDim
          }
        }
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(file)
          return
        }
        ctx.drawImage(img, 0, 0, width, height)
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(file)
              return
            }
            resolve(new File([blob], 'meal-photo.jpg', { type: 'image/jpeg' }))
          },
          'image/jpeg',
          0.85
        )
      }
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl)
        resolve(file)
      }
      img.src = objectUrl
    })

  const handleFileSelect = async (file) => {
    if (!file || !file.type.startsWith('image/')) {
      setError('Please select a valid image file (PNG, JPG, WEBP).')
      return
    }
    setError('')
    const prepared = await compressImageForUpload(file)
    setSelectedImage(prepared)
    setImagePreview(URL.createObjectURL(prepared))
  }

  const clearSelectedImage = () => {
    setSelectedImage(null)
    setImagePreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
    if (cameraInputRef.current) cameraInputRef.current.value = ''
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    if (e.dataTransfer.files?.[0]) handleFileSelect(e.dataTransfer.files[0])
  }

  const analyzeImage = async () => {
    if (!selectedImage) {
      setError('Please upload a food image first.')
      return
    }
    setLoading(true)
    setError('')

    const formData = new FormData()
    formData.append('file', selectedImage)

    try {
      const response = await fetch(`${API_URL}/analyze-image`, { method: 'POST', body: formData })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Vision AI analysis failed.')

      setFoodName(data.food_name || 'Detected Dish')
      if (data.category && categories.includes(data.category)) setCategory(data.category)
      setPortion(String(data.portion_g || 150))

      setResults({
        food_item: data.food_name || 'Detected Dish',
        category: data.category || 'Miscellaneous Foods',
        portion_g: data.portion_g || 150,
        source: data.source || 'Google Gemini Vision AI',
        description: data.description || data.notice,
        warning: data.warning,
        predictions: data.predictions,
      })
      setIsSample(false)
    } catch (err) {
      setError(err.message || 'Failed to analyze food image.')
    } finally {
      setLoading(false)
    }
  }

  const analyzeMealText = async (e) => {
    e.preventDefault()
    if (!mealText.trim() || mealText.trim().length < 3) {
      setError('Please describe your meal (e.g., "2 chapatis and 1 bowl dal").')
      return
    }

    setLoading(true)
    setError('')
    setMealSummary('')

    try {
      const response = await fetch(`${API_URL}/analyze-meal-text`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: mealText.trim() }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Meal text analysis failed.')
      if (data.success === false && (!Array.isArray(data.items) || data.items.length === 0)) {
        throw new Error(data.error || data.summary || 'Meal text analysis failed.')
      }

      if (Array.isArray(data.items) && data.items.length > 0) {
        const newItems = data.items.map((item, idx) => ({
          id: Date.now() + idx,
          food_item: item.food_name,
          portion_g: item.portion_g,
          category: item.category || 'Miscellaneous Foods',
          predictions: {
            Calories_kcal: item.Calories_kcal,
            Protein_g: item.Protein_g,
            Carbs_g: item.Carbs_g,
            Fat_g: item.Fat_g,
          },
        }))
        await persistDayLog(selectedDate, (day) => ({
          ...day,
          items: [...(day.items || []), ...newItems],
        }))
      }

      if (data.total_meal) {
        setResults({
          food_item: 'Full Meal Breakdown',
          portion_g: data.items?.reduce((s, i) => s + (Number(i.portion_g) || 0), 0) || 250,
          source: 'Gemini AI Prediction',
          ai_reasoning: data.summary || data.notice,
          predictions: data.total_meal,
        })
        setIsSample(false)
      }

      setMealSummary(data.summary || `Added ${data.items?.length || 0} items to Today's plate.`)
    } catch (err) {
      setError(err.message || 'Failed to analyze meal description.')
    } finally {
      setLoading(false)
    }
  }

  const addToMealLog = async () => {
    if (!results?.predictions) return
    const newItem = {
      id: Date.now(),
      food_item: results.food_item || foodName,
      portion_g: Number(results.portion_g) || Number(portion),
      ...(results.portion_label ? { portion_label: results.portion_label } : {}),
      predictions: { ...results.predictions },
    }
    await persistDayLog(selectedDate, (day) => ({
      ...day,
      items: [...(day.items || []), newItem],
    }))
    setJustAdded(true)
    setTimeout(() => setJustAdded(false), 1600)
  }

  const isCurrentFavorite = favorites.some(
    (f) => f.food_item.toLowerCase() === (results?.food_item || '').toLowerCase()
  )

  const handleSaveFavorite = async () => {
    if (!results?.predictions || isCurrentFavorite) return
    const favId = `fav_${Date.now()}`
    const favObj = {
      id: favId,
      food_item: results.food_item || foodName,
      category: results.category || category || 'Miscellaneous Foods',
      portion_g: Number(results.portion_g) || Number(portion) || 100,
      ...(results.portion_label ? { portion_label: results.portion_label } : {}),
      predictions: { ...results.predictions },
    }
    setFavorites((prev) => [...prev, favObj])

    if (user && db) {
      try {
        await setDoc(doc(db, 'users', user.uid, 'favorites', favId), {
          food_item: favObj.food_item,
          category: favObj.category,
          portion_g: favObj.portion_g,
          ...(favObj.portion_label ? { portion_label: favObj.portion_label } : {}),
          predictions: favObj.predictions,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      } catch (err) {
        console.warn('Failed to save favorite:', err.message)
      }
    }
  }

  const handleLogFavorite = async (fav) => {
    const newItem = {
      id: Date.now(),
      food_item: fav.food_item,
      portion_g: fav.portion_g || 100,
      ...(fav.portion_label ? { portion_label: fav.portion_label } : {}),
      predictions: { ...fav.predictions },
    }
    await persistDayLog(selectedDate, (day) => ({
      ...day,
      items: [...(day.items || []), newItem],
    }))
  }

  const handleRemoveFavorite = async (favId) => {
    setFavorites((prev) => prev.filter((f) => f.id !== favId))
    if (user && db) {
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'favorites', favId))
      } catch (err) {
        console.warn('Failed to remove favorite:', err.message)
      }
    }
  }

  const removeFromMealLog = (id) => {
    persistDayLog(selectedDate, (day) => ({
      ...day,
      items: (day.items || []).filter((item) => item.id !== id),
    }))
  }

  const clearMealLog = () => {
    persistDayLog(selectedDate, (day) => ({ ...day, items: [] }))
  }

  const handleChangeWater = (delta) => {
    persistDayLog(selectedDate, (day) => ({
      ...day,
      waterMl: Math.max(0, Math.min(20000, (day.waterMl || 0) + delta)),
    }))
  }

  const handleSaveWeight = async (newWeight) => {
    await persistDayLog(selectedDate, (day) => ({ ...day, weightKg: newWeight }))
    const updatedProfile = {
      ...profile,
      weightKg: Number(newWeight),
      ...calculateBMI(newWeight, profile.heightCm),
      targets: calculateTargets({ ...profile, weightKg: Number(newWeight) }),
    }
    await handleSaveProfile(updatedProfile)
  }

  const handleAskCoach = async () => {
    setCoachLoading(true)
    try {
      const response = await fetch(`${API_URL}/coach-feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: mealLog,
          totals: mealTotals,
          targets: profile.targets,
          diet_preference: profile.dietPreference,
          allergies: profile.allergies || '',
          goal: profile.goal,
        }),
      })
      const data = await response.json()
      if (response.ok) {
        await persistDayLog(selectedDate, (day) => ({ ...day, coachFeedback: data }))
      }
    } catch (err) {
      console.warn('Coach feedback error:', err.message)
    } finally {
      setCoachLoading(false)
    }
  }

  const handleSuggestMeals = async (mealContext, craving) => {
    setSuggestLoading(true)
    try {
      const response = await fetch(`${API_URL}/suggest-meals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: mealLog,
          totals: mealTotals,
          targets: profile.targets,
          meal_context: mealContext,
          craving: craving || '',
          diet_preference: profile.dietPreference,
          allergies: profile.allergies || '',
          goal: profile.goal,
        }),
      })
      const data = await response.json()
      if (response.ok) {
        setMealSuggestions(data)
      }
    } catch (err) {
      console.warn('Suggest meals error:', err.message)
    } finally {
      setSuggestLoading(false)
    }
  }

  const handleLogSuggestedMeal = async (meal) => {
    const newItem = {
      id: Date.now(),
      food_item: meal.food_name,
      portion_g: Number(meal.portion_g) || 200,
      predictions: {
        Calories_kcal: meal.Calories_kcal,
        Protein_g: meal.Protein_g,
        Carbs_g: meal.Carbs_g,
        Fat_g: meal.Fat_g,
      },
    }
    await persistDayLog(selectedDate, (day) => ({
      ...day,
      items: [...(day.items || []), newItem],
    }))
  }

  const weeklyHistory = useMemo(() => {
    return getLast7DateKeys().map((d) => {
      const dayItems = logsByDate[d.key]?.items || []
      const dayTotals = computeTotals(dayItems)
      return { ...d, calories: dayTotals.calories }
    })
  }, [logsByDate])

  const jumpToVision = () => {
    setActiveTab('vision')
    document.getElementById('analyzer')?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <>
      <Navbar
        apiOnline={apiOnline}
        geminiReady={geminiReady}
        user={user}
        dailyCalorieTarget={profile.targets?.calories}
        canInstall={Boolean(deferredInstallPrompt)}
        onInstallApp={handleInstallApp}
        onOpenAuth={() => setAuthModalOpen(true)}
        onOpenProfile={() => setProfileModalOpen(true)}
        onSignOut={handleSignOut}
      />

      <main>
        <Hero databaseCount={databaseCount} onScanMealClick={jumpToVision} />

        {/* THE NUTRITION STUDIO */}
        <section id="analyzer" className="studio-section">
          <div className="container">
            <p className="section-eyebrow">THE NUTRITION STUDIO</p>
            <h2 className="section-heading">Look up, scan, or simply describe.</h2>

            <div className="studio-grid">
              <div>
                <div className="card">
                  <div className="segmented-tabs" role="tablist" aria-label="Analysis modes">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === 'single'}
                      className={`segmented-tab ${activeTab === 'single' ? 'active' : ''}`}
                      onClick={() => { setActiveTab('single'); setError('') }}
                    >
                      Food Lookup
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === 'vision'}
                      className={`segmented-tab ${activeTab === 'vision' ? 'active' : ''}`}
                      onClick={() => { setActiveTab('vision'); setError('') }}
                    >
                      Vision Scan
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === 'meal'}
                      className={`segmented-tab ${activeTab === 'meal' ? 'active' : ''}`}
                      onClick={() => { setActiveTab('meal'); setError('') }}
                    >
                      Describe Meal
                    </button>
                  </div>

                  {error && (
                    <div className="error-banner" role="alert">
                      {error}
                    </div>
                  )}

                  {activeTab === 'single' && (
                    <form onSubmit={handleLookupSubmit}>
                      <div className="field-group">
                        <label htmlFor="food-search" className="field-label">
                          Search a food
                        </label>
                        <input
                          id="food-search"
                          type="text"
                          className="input-control"
                          placeholder="e.g., Bajra, Apple, Butter Chicken..."
                          value={foodName}
                          onChange={(e) => {
                            const val = e.target.value
                            setFoodName(val)
                            if (val.trim().length < 2) setSuggestions([])
                            setShowSuggestions(true)
                          }}
                          onFocus={() => setShowSuggestions(true)}
                          onBlur={() => setTimeout(() => setShowSuggestions(false), 160)}
                          autoComplete="off"
                        />
                        {showSuggestions && suggestions.length > 0 && (
                          <ul className="autocomplete-list" role="listbox">
                            {suggestions.map((item) => (
                              <li key={item}>
                                <button
                                  type="button"
                                  className="autocomplete-item"
                                  onMouseDown={() => {
                                    setFoodName(item)
                                    setShowSuggestions(false)
                                  }}
                                >
                                  {item}
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="two-col-row">
                        <div>
                          <label htmlFor="food-category" className="field-label">
                            Category
                          </label>
                          <select
                            id="food-category"
                            className="select-control"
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

                        <div>
                          <label htmlFor="food-portion" className="field-label">
                            Portion (g)
                          </label>
                          <div className="portion-stepper">
                            <button
                              type="button"
                              className="stepper-btn"
                              onClick={() => stepPortion(-25)}
                              aria-label="Decrease portion by 25 grams"
                            >
                              &minus;
                            </button>
                            <input
                              id="food-portion"
                              type="number"
                              min="1"
                              max="5000"
                              className="stepper-input"
                              value={portion}
                              onChange={(e) => setPortion(e.target.value)}
                            />
                            <button
                              type="button"
                              className="stepper-btn"
                              onClick={() => stepPortion(25)}
                              aria-label="Increase portion by 25 grams"
                            >
                              +
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="field-group" style={{ marginBottom: 0 }}>
                        <span className="field-label">Quick try</span>
                        <div className="quick-try-row">
                          {QUICK_TRY_PRESETS.map((preset) => {
                            const isActive =
                              foodName.trim().toLowerCase() === preset.food.toLowerCase()
                            return (
                              <button
                                key={preset.label}
                                type="button"
                                className={`quick-chip ${isActive ? 'active' : ''}`}
                                onClick={() => handleQuickTry(preset)}
                              >
                                {preset.label}
                              </button>
                            )
                          })}
                        </div>
                      </div>

                      <button type="submit" className="btn-primary btn-full" disabled={loading}>
                        {loading ? 'Analyzing...' : 'Analyze nutrition'}
                      </button>
                    </form>
                  )}

                  {activeTab === 'vision' && (
                    <div>
                      <input
                        ref={cameraInputRef}
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="sr-only"
                        onChange={(e) => handleFileSelect(e.target.files?.[0])}
                      />
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => handleFileSelect(e.target.files?.[0])}
                      />

                      <div className="camera-actions-row">
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => cameraInputRef.current?.click()}
                        >
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                            <circle cx="12" cy="13" r="4" />
                          </svg>
                          Take Photo
                        </button>
                        <button
                          type="button"
                          className="btn-secondary"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          Choose Photo
                        </button>
                      </div>

                      <div
                        className={`dropzone ${isDragging ? 'dragging' : ''}`}
                        onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
                        onDragLeave={() => setIsDragging(false)}
                        onDrop={handleDrop}
                        onClick={() => fileInputRef.current?.click()}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            fileInputRef.current?.click()
                          }
                        }}
                      >
                        {imagePreview ? (
                          <img
                            src={imagePreview}
                            alt="Selected food preview"
                            className="dropzone-preview"
                          />
                        ) : (
                          <>
                            <p className="dropzone-title">
                              Tap Take Photo on mobile, or drop an image here
                            </p>
                            <p className="dropzone-sub">
                              Supports JPG, PNG, WEBP &middot; Auto-compressed for fast upload
                            </p>
                          </>
                        )}
                      </div>

                      <div className="vision-submit-row">
                        {imagePreview && (
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={clearSelectedImage}
                            disabled={loading}
                          >
                            Retake
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn-primary"
                          style={{ flex: 1 }}
                          onClick={analyzeImage}
                          disabled={loading || !selectedImage}
                        >
                          {loading ? 'Scanning photo...' : 'Scan Meal Photo'}
                        </button>
                      </div>
                    </div>
                  )}

                  {activeTab === 'meal' && (
                    <form onSubmit={analyzeMealText}>
                      <div className="field-group">
                        <label htmlFor="meal-description" className="field-label">
                          Describe everything you ate
                        </label>
                        <textarea
                          id="meal-description"
                          className="textarea-control"
                          placeholder="e.g., 2 chapatis, 1 bowl dal tadka, and 100g curd"
                          value={mealText}
                          onChange={(e) => setMealText(e.target.value)}
                        />
                      </div>

                      {mealSummary && <div className="reasoning-box info">{mealSummary}</div>}

                      <button type="submit" className="btn-primary btn-full" disabled={loading}>
                        {loading ? 'Parsing meal...' : 'Analyze & Add to Plate'}
                      </button>
                    </form>
                  )}
                </div>

                {isSample && (
                  <p className="studio-footnote">Sample values shown for layout purposes.</p>
                )}
              </div>

              <ResultsPanel
                result={results}
                isSample={isSample}
                onAddToLog={addToMealLog}
                onSaveFavorite={handleSaveFavorite}
                isFavorite={isCurrentFavorite}
                justAdded={justAdded}
              />
            </div>
          </div>
        </section>

        <MealLog
          mealLog={mealLog}
          totals={mealTotals}
          targets={profile.targets}
          selectedDate={selectedDate}
          todayKey={todayKey}
          onChangeDate={setSelectedDate}
          onRemove={removeFromMealLog}
          onClear={clearMealLog}
          favorites={favorites}
          onLogFavorite={handleLogFavorite}
          onRemoveFavorite={handleRemoveFavorite}
          waterMl={currentDayData.waterMl || 0}
          onChangeWater={handleChangeWater}
          weightKg={currentDayData.weightKg}
          onSaveWeight={handleSaveWeight}
          coachData={currentDayData.coachFeedback}
          coachLoading={coachLoading}
          onAskCoach={handleAskCoach}
          mealSuggestions={mealSuggestions}
          suggestLoading={suggestLoading}
          onSuggestMeals={handleSuggestMeals}
          onLogSuggestedMeal={handleLogSuggestedMeal}
          weeklyHistory={weeklyHistory}
          user={user}
          profile={profile}
          syncError={syncError}
          onOpenAuth={() => setAuthModalOpen(true)}
          onOpenProfile={() => setProfileModalOpen(true)}
        />

        <HowItWorks />
      </main>

      <Footer />

      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
      <ProfileModal
        key={profileModalOpen ? 'open' : 'closed'}
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        profile={profile}
        onSave={handleSaveProfile}
      />
    </>
  )
}

export default App
