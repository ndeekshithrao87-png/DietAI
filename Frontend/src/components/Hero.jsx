export default function Hero({ databaseCount, onScanMealClick }) {
  return (
    <section id="top" className="hero-section">
      <div className="container hero-grid">
        <div>
          <p className="section-eyebrow">NUTRITION SCIENCE &times; AI</p>
          <h1 className="hero-title">
            Precision Indian &amp; Global Nutrition, Powered by{' '}
            <span className="italic-science">Science</span> +{' '}
            <span className="italic-ai">AI.</span>
          </h1>
          <p className="hero-subtext">
            Instant calorie and macro breakdowns backed by {databaseCount || 542} ICMR-IFCT
            foods, CatBoost multi-target ML, and Google Gemini Vision.
          </p>

          <div className="hero-cta-row">
            <a href="#analyzer" className="btn-primary">
              Try Live Analyzer
            </a>
            <button
              type="button"
              className="btn-secondary"
              onClick={onScanMealClick}
            >
              Scan a Meal Photo
            </button>
          </div>

          <div className="hero-stats" id="dataset">
            <div>
              <div className="hero-stat-value">{databaseCount || 542}</div>
              <div className="hero-stat-label">Verified IFCT Foods</div>
            </div>
            <div>
              <div className="hero-stat-value">0.91</div>
              <div className="hero-stat-label">R&sup2; CatBoost Model</div>
            </div>
            <div>
              <div className="hero-stat-value">Vision + NLP</div>
              <div className="hero-stat-label">Gemini AI</div>
            </div>
          </div>
        </div>

        <div className="hero-showcase" aria-hidden="true">
          <div className="showcase-card">
            <div className="showcase-card-top">
              <span className="showcase-food-name">Dal Tadka &middot; 1 bowl</span>
              <span className="badge-ifct">IFCT exact</span>
            </div>
            <div className="showcase-kcal">
              180<span>kcal</span>
            </div>
            <div className="macro-split-bar">
              <span className="seg-p" />
              <span className="seg-c" />
              <span className="seg-f" />
            </div>
          </div>

          <div className="showcase-card offset">
            <span className="badge-gemini">Gemini AI prediction &middot; 86% confidence</span>
            <p className="showcase-desc">
              Restaurant-style paneer curry with cream; estimated from dish composition.
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
