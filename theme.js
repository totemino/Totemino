// ===============================
// THEME MANAGER
// Applica tema (chiaro/scuro), palette e sfondo scelti in settings.html.
// Funziona solo nelle pagine con ?id= nell'URL.
// ===============================
const BG_PATH_RE = /^img\/sfondi\/[\w.-]+\.svg$/;   // solo gli sfondi previsti
const HEX_RE = /^#[0-9a-f]{6}$/i;

class ThemeManager {
  constructor() {
    this.html = document.documentElement;
    this.themeButton = document.getElementById("theme");
    this.customTheme = null;     // vecchio sistema (hue/sat), mantenuto per compatibilità
    this.appearance = null;      // nuovo: { background, theme: { preset, mode, colors } }
    this.bgEl = null;

    const id = new URLSearchParams(window.location.search).get("id")
      || (window.location.pathname.match(/^\/(?:select\/)?(\d+)\/?$/) || [])[1];
    this.restaurantId = id && /^[\w-]{1,20}$/.test(id) ? id : null;
    this.cacheKey = this.restaurantId ? `totemino_appearance_${this.restaurantId}` : null;

    this.init();
  }

  init() {
    // Ultima configurazione nota: evita lo sfarfallio tra una pagina e l'altra
    if (this.cacheKey) {
      try {
        this.appearance = JSON.parse(localStorage.getItem(this.cacheKey) || "null");
      } catch (e) {}
    }

    this.setTheme(this.resolveTheme());
    this.applyBackground();

    this.loadSettings();
    this.themeButton?.addEventListener("click", () => this.toggleTheme());
  }

  // Priorità: scelta del cliente (persistente, anche dopo mesi)
  //           > modalità di default del ristorante > sistema
  resolveTheme() {
    let saved = null;
    try { saved = localStorage.getItem("totemino_theme"); } catch (e) {}
    if (saved === "dark" || saved === "light") return saved;

    const mode = this.appearance?.theme?.mode;
    if (mode === "dark" || mode === "light") return mode;

    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  // persist = true solo quando è il cliente a scegliere con il bottone
  setTheme(theme, persist = false) {
    this.html.setAttribute("data-theme", theme);
    if (persist) {
      try { localStorage.setItem("totemino_theme", theme); } catch (e) {}
    }

    if (this.customTheme) {
      this.applyCustomTheme();
    } else {
      this.html.style.setProperty("--bg-hue", "0deg");
      this.html.style.setProperty("--bg-sat", "1");
    }

    this.updateAccentGold();
    this.dispatchThemeChange(theme);
  }

  toggleTheme() {
    const current = this.html.getAttribute("data-theme");
    this.setTheme(current === "dark" ? "light" : "dark", true);

    this.themeButton?.classList.add("theme-clicked");
    setTimeout(() => this.themeButton?.classList.remove("theme-clicked"), 200);
  }

  async loadSettings() {
    if (!this.restaurantId) return;

    try {
      const res = await fetch(`/IDs/${this.restaurantId}/settings.json`);
      if (!res.ok) return;
      const settings = await res.json();

      // vecchio tema hue/sat
      if (settings.customTheme?.light && settings.customTheme?.dark) {
        this.customTheme = settings.customTheme;
      }

      // nuovo aspetto da settings.html
      this.appearance = settings.appearance || null;
      try {
        localStorage.setItem(this.cacheKey, JSON.stringify(this.appearance));
      } catch (e) {}

      // se il cliente non ha scelto, vale la modalità del ristorante
      this.setTheme(this.resolveTheme());
      this.applyBackground();
    } catch (err) {
      console.error("Errore caricamento impostazioni:", err);
    }
  }

  applyCustomTheme() {
    if (!this.customTheme) return;

    const currentTheme = this.html.getAttribute("data-theme") || "light";
    const themeConfig = this.customTheme[currentTheme];
    if (!themeConfig) return;

    this.html.style.setProperty("--bg-hue", `${themeConfig.hue}deg`);
    this.html.style.setProperty("--bg-sat", themeConfig.sat);

    this.updateAccentGold();
  }

  // Colori: se il ristorante ha scelto una palette si usa quella,
  // altrimenti resta il comportamento originale basato sull'hue.
  updateAccentGold() {
    const currentTheme = this.html.getAttribute("data-theme") || "light";
    const colors = this.appearance?.theme?.colors;

    if (colors && HEX_RE.test(colors.accent) && HEX_RE.test(colors.accent2)) {
      const text = currentTheme === "dark" ? colors.textDark : colors.textLight;
      this.html.style.setProperty("--accent-gold", colors.accent);
      this.html.style.setProperty("--selected-glow", colors.accent + "cc");
      this.html.style.setProperty("--accent-pink", colors.accent2);
      if (HEX_RE.test(text)) this.html.style.setProperty("--text-accent", text);
      return;
    }

    // palette "Classico": rimuove eventuali override e usa la logica originale
    this.html.style.removeProperty("--accent-pink");
    this.html.style.removeProperty("--text-accent");

    const hue = parseFloat(
      getComputedStyle(this.html).getPropertyValue("--bg-hue").trim()
    );

    let accentColor;
    if (currentTheme === "light") {
      if (hue >= 0 && hue < 60) accentColor = "#ffd700";
      else if (hue >= 60 && hue < 120) accentColor = "#c4ff30";
      else if (hue >= 120 && hue < 180) accentColor = "#2aff95";
      else if (hue >= 180 && hue < 240) accentColor = "#4eefe7";
      else if (hue >= 240 && hue < 300) accentColor = "#9e9eff";
      else accentColor = "#ff7cbe";
    } else {
      if (hue >= 0 && hue < 60) accentColor = "#468af7";
      else if (hue >= 60 && hue < 120) accentColor = "#de4793";
      else if (hue >= 120 && hue < 180) accentColor = "#dc7d00";
      else if (hue >= 180 && hue < 240) accentColor = "#4fa910";
      else if (hue >= 240 && hue < 300) accentColor = "#00a251";
      else accentColor = "#00b4be";
    }

    this.html.style.setProperty("--accent-gold", accentColor);
    this.html.style.setProperty("--selected-glow", accentColor + "cc");
  }

  // Sfondo: livello fisso sotto alle luci, chiaro all'8%.
  // Altezza fissa (lvh) per non muoversi quando cambia la UI del browser.
  // Con schermo in orizzontale (height < width) l'immagine, portrait, viene ruotata di 90°.
  applyBackground() {
    if (!this.restaurantId) return;

    const path = this.appearance?.background?.image;
    const valid = typeof path === "string" && BG_PATH_RE.test(path);

    if (!this.bgEl) {
      if (!valid) return;
      const style = document.createElement("style");
      style.textContent = `
        .bg-pattern {
          position: fixed; top: 0; left: 0; width: 100%; z-index: -2; pointer-events: none;
          /* Altezza = viewport "grande" (barra del browser nascosta): non cambia
             quando la UI del browser compare/scompare durante lo scroll */
          height: 100vh;
          height: 100lvh;
          height: var(--bg-h, 100lvh);
          overflow: hidden;
          opacity: 0; transition: opacity .4s;

          /* invisibile fino a 72px, poi sfuma fino a pieno a 384px */
          -webkit-mask-image: linear-gradient(to bottom, transparent 72px, #000 384px);
                  mask-image: linear-gradient(to bottom, transparent 72px, #000 384px);
        }
        .bg-pattern::before {
          content: ""; position: absolute; inset: 0;
          background-image: var(--bg-img);
          background-position: center; background-size: cover; background-repeat: no-repeat;
        }
        /* schermo in orizzontale (height < width): l'SVG è portrait (1:2), quindi lo
           ruoto di 90° così occupa il frame senza ingrandirsi a dismisura.
           Prima della rotazione il box è largo quanto l'altezza dello schermo e alto
           quanto la larghezza (portrait), dopo la rotazione copre esattamente lo schermo. */
        @media (orientation: landscape) {
          .bg-pattern::before {
            inset: auto;
            top: 50%; left: 50%;
            width: 100vh;
            width: 100lvh;
            width: var(--bg-h, 100lvh);
            height: 100vw;
            transform: translate(-50%, -50%) rotate(90deg);
          }
        }
        /* Android: la barra è in alto, il bordo fermo è quello in basso */
        .bg-pattern.anchor-bottom { top: auto; bottom: 0; }
        .bg-pattern.show { opacity: .08; }
        [data-theme="dark"] .bg-pattern { filter: invert(1); }
      `;
      document.head.appendChild(style);

      this.bgEl = document.createElement("div");
      this.bgEl.className = "bg-pattern";
      document.body.insertBefore(this.bgEl, document.body.firstChild);
      this.lockBackground();
    }

    if (!valid) {
      this.bgEl.classList.remove("show");
      return;
    }
    this.bgEl.style.setProperty("--bg-img", `url("${path}")`);
    requestAnimationFrame(() => this.bgEl.classList.add("show"));
  }

  // Altezza congelata in px (si ricalcola solo se cambia la larghezza, es. rotazione)
  // e aggancio al bordo dello schermo che non si muove.
  lockBackground() {
    const el = this.bgEl;
    const android = /Android/i.test(navigator.userAgent);
    let width, fullH;

    const update = () => {
      if (window.innerWidth !== width) {
        width = window.innerWidth;
        el.style.removeProperty("--bg-h");
        el.style.setProperty("--bg-h", `${el.offsetHeight}px`);
        fullH = window.innerHeight;
      }
      fullH = Math.max(fullH, window.innerHeight);
      // tastiera aperta: il bordo basso sale, quindi si torna ad agganciare in alto
      const keyboard = fullH - window.innerHeight > 180;
      el.classList.toggle("anchor-bottom", android && !keyboard);
    };

    update();
    window.addEventListener("resize", update);
  }

  dispatchThemeChange(theme) {
    document.dispatchEvent(new CustomEvent("themeChanged", { detail: { theme } }));
  }
}

// ===============================
// THEME IMAGES HANDLER
// ===============================
function updateThemeImages() {
  const theme = document.documentElement.getAttribute("data-theme") || "light";

  document.querySelectorAll(".theme-img:not(#logoSwap)").forEach(img => {
    const light = img.getAttribute("data-light");
    const dark = img.getAttribute("data-dark");
    if (!light || !dark) return;
    img.src = theme === "dark" ? dark : light;
  });
}

// ===============================
// INIT (DOM READY ONLY)
// ===============================
document.addEventListener("DOMContentLoaded", () => {
  window.themeManager = new ThemeManager();

  updateThemeImages();
  document.addEventListener("themeChanged", updateThemeImages);
});
