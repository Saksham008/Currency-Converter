/**
 * Animator module
 * Orchestrates CSS-class-based animations and respects prefers-reduced-motion.
 */
export const Animator = {
  _reducedMotion: false,

  /**
   * Detects prefers-reduced-motion preference.
   * Adds 'reduced-motion' class to <html> when enabled.
   * Called once at app startup.
   */
  init() {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    this._reducedMotion = mq.matches;
    if (this._reducedMotion) {
      document.documentElement.classList.add('reduced-motion');
    }
    // React to live changes (user changes OS setting while page is open)
    mq.addEventListener('change', (e) => {
      this._reducedMotion = e.matches;
      if (e.matches) {
        document.documentElement.classList.add('reduced-motion');
      } else {
        document.documentElement.classList.remove('reduced-motion');
      }
    });
  },

  /**
   * Plays the panel entrance animation (fadeInUp, ≤600ms).
   * No-op when reduced-motion is enabled.
   * @param {HTMLElement} el
   */
  panelIntro(el) {
    if (!el || this._reducedMotion) return;
    el.classList.remove('animate-panel-intro');
    // Force reflow so re-adding the class re-triggers the animation
    void el.offsetWidth;
    el.classList.add('animate-panel-intro');
  },

  /**
   * Plays the result number flip animation (fade-through, ≤300ms).
   * No-op when reduced-motion is enabled.
   * @param {HTMLElement} el
   */
  resultFlip(el) {
    if (!el || this._reducedMotion) return;
    el.classList.remove('animate-result-flip');
    void el.offsetWidth;
    el.classList.add('animate-result-flip');
    el.addEventListener('animationend', () => {
      el.classList.remove('animate-result-flip');
    }, { once: true });
  },

  /**
   * Plays the 180-degree rotation on the swap icon (≤300ms).
   * No-op when reduced-motion is enabled.
   * @param {HTMLElement} el
   */
  swapRotate(el) {
    if (!el || this._reducedMotion) return;
    el.classList.remove('animate-swap-rotate');
    void el.offsetWidth;
    el.classList.add('animate-swap-rotate');
    el.addEventListener('animationend', () => {
      el.classList.remove('animate-swap-rotate');
    }, { once: true });
  },

  /**
   * Plays the slide-in animation on a newly added history row (≤250ms).
   * No-op when reduced-motion is enabled.
   * @param {HTMLElement} el
   */
  historySlideIn(el) {
    if (!el || this._reducedMotion) return;
    el.classList.add('animate-history-slide-in');
    el.addEventListener('animationend', () => {
      el.classList.remove('animate-history-slide-in');
    }, { once: true });
  }
};
