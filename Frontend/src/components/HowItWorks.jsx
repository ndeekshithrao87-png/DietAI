export function HowItWorks() {
  return (
    <section id="how-it-works" className="engine-section">
      <div className="container">
        <p className="section-eyebrow">HOW THE 3-TIER ENGINE WORKS</p>
        <h2 className="section-heading">
          Why DietAI is more accurate than ordinary calorie apps.
        </h2>

        <div className="engine-grid">
          <article className="tier-card">
            <span className="tier-badge t1">Tier 1</span>
            <h3 className="tier-title">Exact IFCT 2017 lookup</h3>
            <p className="tier-desc">
              Raw foods are matched to lab-measured values in the ICMR-IFCT dataset first.
            </p>
          </article>

          <article className="tier-card">
            <span className="tier-badge t2">Tier 2</span>
            <h3 className="tier-title">CatBoost MultiRMSE</h3>
            <p className="tier-desc">
              Supervised multi-target regression predicts calories and macros for unlisted foods.
            </p>
          </article>

          <article className="tier-card">
            <span className="tier-badge t3">Tier 3</span>
            <h3 className="tier-title">Gemini AI reasoning</h3>
            <p className="tier-desc">
              Cooked dishes and meal photos are interpreted by Gemini, with reasoning and confidence.
            </p>
          </article>
        </div>
      </div>
    </section>
  )
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div>
          <div className="footer-brand">DietAI</div>
          <div className="footer-sub">
            A nutrition project built on ICMR-IFCT data, CatBoost and Gemini.
          </div>
        </div>

        <div className="tech-pills" aria-label="Built with">
          <span className="tech-pill">React</span>
          <span className="tech-pill">FastAPI</span>
          <span className="tech-pill">CatBoost</span>
          <span className="tech-pill">Gemini</span>
        </div>
      </div>
    </footer>
  )
}
