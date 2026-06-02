/**
 * ============================================================
 *  ORBITRON POWER LEVEL COUNTER — script.js
 *  Premium Futuristic Gaming Dashboard | Vanilla JavaScript
 * ============================================================
 *
 *  BEGINNER-FRIENDLY EXPLANATION OF DOM MANIPULATION:
 *  ---------------------------------------------------
 *  DOM = Document Object Model.
 *  Think of it as a live map of your HTML page.
 *  JavaScript can READ from and WRITE to that map at any time,
 *  which lets us update what users see WITHOUT reloading the page.
 *
 *  STEP-BY-STEP WORKFLOW:
 *  1. Wait for the page to fully load (DOMContentLoaded event).
 *  2. Use querySelector() to "grab" HTML elements by ID or class.
 *  3. Attach addEventListener() to buttons to listen for clicks.
 *  4. When a button is clicked, run a function that:
 *       a. Updates the counter value (JavaScript variable).
 *       b. Writes that new value into the DOM (.textContent / .innerHTML).
 *       c. Plays a CSS animation by toggling a class on/off.
 *       d. Updates all connected UI pieces (rank, stat counters, etc.).
 * ============================================================
 */

'use strict';

/* ============================================================
   SECTION 1 — WAIT FOR THE DOM TO BE READY
   The browser needs to build the full HTML structure before
   our script can query elements. We listen for the
   'DOMContentLoaded' event to ensure everything is ready.
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {

  /* ==========================================================
     SECTION 2 — QUERY THE DOM ELEMENTS
     querySelector() scans the HTML for the element matching
     the CSS selector string and returns a reference to it.
     We store each reference in a constant so we can reuse it.
     ========================================================== */

  /* Counter display */
  const counterValue    = document.querySelector('#counter-value');     // The big number
  const counterNumber   = document.querySelector('#counter-display');   // Wrapper (for animation class)
  const counterRank     = document.querySelector('#counter-rank');      // Rank label below number
  const glassCard       = document.querySelector('.glass-card');        // Card (for state classes)

  /* Buttons */
  const btnIncrement    = document.querySelector('#btn-increment');     // + button
  const btnDecrement    = document.querySelector('#btn-decrement');     // − button
  const btnReset        = document.querySelector('#btn-reset');         // ↺ button

  /* Status bar */
  const powerFill       = document.querySelector('#power-fill');        // Energy bar fill
  const peakDisplay     = document.querySelector('#peak-display');      // Peak value

  /* Session clock */
  const sessionTime     = document.querySelector('#session-time');      // Timer display

  /* Stats */
  const statIncrements  = document.querySelector('#stat-increments');   // Total increment count
  const statDecrements  = document.querySelector('#stat-decrements');   // Total decrement count
  const statResets      = document.querySelector('#stat-resets');       // Total reset count

  /* Toast notification */
  const toast           = document.querySelector('#toast');
  const toastMessage    = document.querySelector('#toast-message');
  const toastIcon       = document.querySelector('#toast-icon');

  /* Particles container */
  const particlesContainer = document.querySelector('#particles-container');


  /* ==========================================================
     SECTION 3 — APPLICATION STATE
     All data that drives the UI lives in plain JavaScript
     variables. When these change, we call updateUI() to
     reflect the new values in the DOM.
     ========================================================== */
  let counter        = 0;    // Current power level
  let peakValue      = 0;    // Highest value ever reached
  let totalIncrements = 0;   // Lifetime increment presses
  let totalDecrements = 0;   // Lifetime decrement presses
  let totalResets     = 0;   // Lifetime reset presses
  let toastTimer      = null; // Timeout ID for auto-hiding toast
  let sessionStart    = Date.now(); // For session timer

  /* Power cap for the energy bar (100 = 100% fill) */
  const POWER_BAR_MAX = 100;

  /* Rank thresholds — determines the label shown under the counter */
  const RANKS = [
    { min: 0,   max: 0,   label: 'OFFLINE',     color: '' },
    { min: 1,   max: 9,   label: 'INITIATE',    color: '' },
    { min: 10,  max: 24,  label: 'APPRENTICE',  color: '' },
    { min: 25,  max: 49,  label: 'SOLDIER',     color: '' },
    { min: 50,  max: 74,  label: 'WARRIOR',     color: '' },
    { min: 75,  max: 99,  label: 'ELITE',       color: '' },
    { min: 100, max: 149, label: 'CHAMPION',    color: '' },
    { min: 150, max: 199, label: 'LEGEND',      color: '' },
    { min: 200, max: 499, label: 'OVERLORD',    color: '' },
    { min: 500, max: Infinity, label: 'GOD MODE ⚡', color: '' },
  ];


  /* ==========================================================
     SECTION 4 — CORE UI UPDATE FUNCTION
     This single function reads the current `counter` value
     and refreshes every visual element on the page.
     Centralising updates here keeps the code DRY (Don't Repeat
     Yourself) and prevents UI elements from going out of sync.
     ========================================================== */
  function updateUI() {

    /* --- 4a. Format counter as zero-padded 3-digit string --- */
    const formatted = String(counter).padStart(3, '0');
    counterValue.textContent = formatted;

    /* --- 4b. Determine card "state" for colour theming --- */
    // Remove all old state classes first
    glassCard.classList.remove('state-zero', 'state-low', 'state-medium', 'state-high', 'state-max');

    if      (counter === 0)             glassCard.classList.add('state-zero');
    else if (counter < 10)              glassCard.classList.add('state-low');
    else if (counter < 50)             glassCard.classList.add('state-medium');
    else if (counter < 100)            glassCard.classList.add('state-high');
    else                               glassCard.classList.add('state-max');

    /* --- 4c. Update rank label --- */
    const rank = RANKS.find(r => counter >= r.min && counter <= r.max);
    if (rank) counterRank.textContent = rank.label;

    /* --- 4d. Update peak value --- */
    if (counter > peakValue) {
      peakValue = counter;
      peakDisplay.textContent = String(peakValue).padStart(3, '0');
      flashElement(peakDisplay);
    }

    /* --- 4e. Update power-bar fill percentage --- */
    const fillPct = Math.min((counter / POWER_BAR_MAX) * 100, 100);
    powerFill.style.width = fillPct + '%';

    /* --- 4f. Update stat counters --- */
    statIncrements.textContent = totalIncrements;
    statDecrements.textContent = totalDecrements;
    statResets.textContent     = totalResets;
  }


  /* ==========================================================
     SECTION 5 — COUNTER CHANGE ANIMATION
     When the counter changes we:
       a. Add a CSS class that triggers the bounce keyframe.
       b. Use a one-shot 'animationend' listener to remove the
          class, so the animation can be re-triggered next time.
     ========================================================== */
  function animateCounter(type = 'pulse') {
    // Remove existing animation classes first
    counterNumber.classList.remove('pulse', 'danger');

    // Trigger reflow so the browser notices the class removal
    void counterNumber.offsetWidth;

    // Add the correct animation class
    counterNumber.classList.add(type);

    // Clean up after animation finishes
    counterNumber.addEventListener('animationend', () => {
      counterNumber.classList.remove('pulse', 'danger');
    }, { once: true });
  }


  /* ==========================================================
     SECTION 6 — BUTTON RIPPLE EFFECT
     When a button is clicked we briefly add a 'clicked' class
     which the CSS uses to expand and fade a radial gradient
     div (.btn-ripple) inside the button — creating a ink-ripple.
     ========================================================== */
  function triggerRipple(button) {
    button.classList.remove('clicked');
    void button.offsetWidth; // reflow trick
    button.classList.add('clicked');
    setTimeout(() => button.classList.remove('clicked'), 600);
  }


  /* ==========================================================
     SECTION 7 — TOAST NOTIFICATION
     Shows a floating message at the bottom of the screen for
     2.5 seconds, then slides it back down.
     ========================================================== */
  function showToast(message, icon = '⚡') {
    // Clear any queued hide timer
    if (toastTimer) clearTimeout(toastTimer);

    toastMessage.textContent = message;
    toastIcon.textContent    = icon;
    toast.classList.add('show');

    // Hide after 2500 ms
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 2500);
  }


  /* ==========================================================
     SECTION 8 — HELPER: FLASH A STAT ELEMENT
     Briefly changes a stat element's colour to cyan so the
     user's eye is drawn to the newly updated value.
     ========================================================== */
  function flashElement(el) {
    el.classList.remove('updated');
    void el.offsetWidth;
    el.classList.add('updated');
    el.addEventListener('animationend', () => el.classList.remove('updated'), { once: true });
  }


  /* ==========================================================
     SECTION 9 — SESSION TIMER
     Shows elapsed time since the page loaded, updating every
     second with setInterval(). This is purely cosmetic.
     ========================================================== */
  function formatTime(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  setInterval(() => {
    sessionTime.textContent = formatTime(Date.now() - sessionStart);
  }, 1000);


  /* ==========================================================
     SECTION 10 — FLOATING PARTICLES
     Creates small circles at random positions that slowly
     drift upward and fade out. Each particle has randomised:
       • Starting X position
       • Size
       • Animation duration
       • Delay
       • Colour (cyan or purple)
     ========================================================== */
  function createParticle() {
    const p = document.createElement('div');
    p.classList.add('particle');

    const size     = Math.random() * 4 + 1;          // 1–5 px
    const xPos     = Math.random() * 100;             // 0–100 %
    const duration = Math.random() * 12 + 8;          // 8–20 s
    const delay    = Math.random() * -20;             // staggered start
    const ispurple = Math.random() > 0.5;
    const colour   = isPurple => ispurple
      ? `rgba(138,43,226,${Math.random() * 0.5 + 0.2})`
      : `rgba(0,245,255,${Math.random() * 0.5 + 0.2})`;

    p.style.cssText = `
      width:  ${size}px;
      height: ${size}px;
      left:   ${xPos}%;
      bottom: -10px;
      background: ${colour(ispurple)};
      box-shadow: 0 0 ${size * 3}px ${colour(isPurple => !ispurple)};
      animation-duration:  ${duration}s;
      animation-delay:     ${delay}s;
    `;

    particlesContainer.appendChild(p);

    // Remove after two cycles to avoid memory leak
    setTimeout(() => p.remove(), (duration + Math.abs(delay)) * 1000 * 2);
  }

  /* Spawn 40 initial particles */
  for (let i = 0; i < 40; i++) createParticle();

  /* Keep replenishing every 2 seconds */
  setInterval(createParticle, 2000);


  /* ==========================================================
     SECTION 11 — EVENT LISTENERS
     addEventListener(event, callback) attaches a function to
     an element so that every time the specified event fires
     (e.g. 'click'), the callback function runs.

     WORKFLOW:
       User clicks button
         → browser fires 'click' event
         → our callback runs
         → we update the `counter` variable
         → we call updateUI() to push that change into the DOM
         → user instantly sees the new value — no page reload!
     ========================================================== */

  /* ---- 11a. INCREMENT ---- */
  btnIncrement.addEventListener('click', () => {
    counter++;               // Increase counter variable by 1
    totalIncrements++;       // Track total increments for stats
    updateUI();              // Reflect change in the DOM
    animateCounter('pulse'); // Bounce animation on number
    triggerRipple(btnIncrement);
    flashElement(statIncrements);
    showToast('POWER LEVEL INCREASED', '⬆️');
  });


  /* ---- 11b. DECREMENT ---- */
  btnDecrement.addEventListener('click', () => {
    if (counter <= 0) {
      /*
       * GUARD CLAUSE — prevent going below zero.
       * If the counter is already at 0 we do NOT decrement.
       * Instead we play a "shake" animation to give the user
       * visual feedback that the action is blocked.
       */
      animateCounter('danger');
      showToast('POWER LEVEL AT MINIMUM', '🚫');
      return; // Exit early — nothing changes
    }

    counter--;               // Decrease counter variable by 1
    totalDecrements++;       // Track total decrements for stats
    updateUI();              // Reflect change in the DOM
    animateCounter('pulse'); // Bounce animation on number
    triggerRipple(btnDecrement);
    flashElement(statDecrements);
    showToast('POWER LEVEL DECREASED', '⬇️');
  });


  /* ---- 11c. RESET ---- */
  btnReset.addEventListener('click', () => {
    if (counter === 0) {
      /* Already at zero — nothing to reset, give feedback */
      animateCounter('danger');
      showToast('ALREADY AT ZERO', '⚠️');
      return;
    }

    counter = 0;             // Reset counter to zero
    totalResets++;           // Track total resets for stats
    updateUI();              // Reflect change in the DOM
    animateCounter('pulse');
    triggerRipple(btnReset);
    flashElement(statResets);
    showToast('SYSTEM RESET COMPLETE', '🔄');
  });


  /* ==========================================================
     SECTION 12 — KEYBOARD SHORTCUTS
     Makes the app accessible without a mouse.
       + or ArrowUp   → Increment
       - or ArrowDown → Decrement
       r or Escape    → Reset
     ========================================================== */
  document.addEventListener('keydown', (event) => {
    // Ignore key events when the user is typing in an input field
    if (event.target.matches('input, textarea, select')) return;

    switch (event.key) {
      case '+':
      case '=':
      case 'ArrowUp':
        event.preventDefault();
        btnIncrement.click(); // Simulate a button click (reuses all the same logic)
        btnIncrement.focus();
        break;

      case '-':
      case '_':
      case 'ArrowDown':
        event.preventDefault();
        btnDecrement.click();
        btnDecrement.focus();
        break;

      case 'r':
      case 'R':
      case 'Escape':
        event.preventDefault();
        btnReset.click();
        btnReset.focus();
        break;
    }
  });


  /* ==========================================================
     SECTION 13 — INITIALISE
     Run the UI update once on load so default values are shown.
     ========================================================== */
  updateUI();
  showToast('ORBITRON SYSTEM ONLINE', '⚡');

}); // End DOMContentLoaded
