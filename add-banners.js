(function() {
	// ===== INJECT CSS =====
	const style = document.createElement('style');
	style.textContent = `
	.totemino-banner {
		--totemino-gap: 1rem; /* stessa distanza da destra e dal bordo inferiore */
		position: fixed;
		bottom: var(--totemino-gap); /* distanza fissa dal fondo, qualunque sia l'altezza della pagina */
		left: auto;
		margin-left: 1rem;
		right: var(--totemino-gap);
		width: calc(100% - 2rem);
		max-width: 31.25rem;
		background: var(--bg-secondary);
		border-radius: 1.5rem;
		box-shadow: 0 0.1875rem 0.75rem var(--shadow-sm), 0 0 0 0 rgba(0, 0, 0, 0);
		z-index: 10;
		display: none;
		backdrop-filter: blur(0.4375rem);
		-webkit-backdrop-filter: blur(0.4375rem);
		transition: box-shadow 0.4s ease;
		user-select: none;
		-webkit-user-select: none;
	}

	@media (min-width: 1200px) {
		.totemino-banner { --totemino-gap: 2rem; }
	}

	@media (min-width: 1416px) {
		/* a destra si allinea al contenuto centrato, sotto resta 2rem */
		.totemino-banner { right: calc((100dvw - 83.5625rem)/2); }
	}

	/* con la barra dell'ordine il banner sta sopra di essa */
	.totemino-banner.above-order { bottom: 8rem; }

	.totemino-banner.show {
		display: block;
		animation: slideIn 0.4s ease-out;
	}

	/* Bordo esterno nero semi-trasparente mentre si scorre (stile widget Samsung) */
	.totemino-banner.dragging {
		box-shadow: 0 0.1875rem 0.75rem var(--shadow-sm), 0 0 0 0.375rem rgba(0, 0, 0, 0.45);
	}

	@keyframes slideIn {
		from { opacity: 0; transform: translateY(1.25rem); }
		to   { opacity: 1; transform: translateY(0); }
	}

	.totemino-banner.hide {
		animation: slideOut 0.3s ease-in forwards;
	}

	@keyframes slideOut {
		from { opacity: 1; transform: translateY(0); }
		to   { opacity: 0; transform: translateY(1.25rem); }
	}

	.totemino-viewport {
		overflow: hidden;
		border-radius: inherit;
		touch-action: pan-y; /* lo scroll verticale resta alla pagina, l'orizzontale è del carosello */
		cursor: pointer;
	}

	.totemino-track {
		display: flex;
		align-items: stretch;
		width: 100%;
		transition: transform 0.35s cubic-bezier(0.22, 0.8, 0.3, 1);
		will-change: transform;
	}

	.totemino-track.no-anim { transition: none; }

	.totemino-slide {
		position: relative;
		flex: 0 0 100%;
		box-sizing: border-box;
		padding: 1.5rem 3rem 1.5rem 2.5rem;
		/* titolo + testo centrati verticalmente anche quando un altro banner rende il div più alto */
		display: flex;
		flex-direction: column;
		justify-content: center;
	}

	.totemino-banner.multi .totemino-slide { padding-bottom: 2rem; }

	.totemino-slide::before {
		content: "";
		position: absolute;
		left: 1rem;
		top: 50%;
		transform: translateY(-50%);
		width: 0.3rem;
		height: 60%;
		background: var(--pill-color);
		border-radius: 1rem;
	}

	/* con i pallini il padding sotto è più grande: la barra sale di metà differenza
	   così resta allineata al centro del testo */
	.totemino-banner.multi .totemino-slide::before { top: calc(50% - 0.25rem); }

	.totemino-slide-content { width: 100%; }

	.totemino-banner-title {
		font-family: 'QS';
		font-size: 1.1rem;
		font-weight: 700;
		margin: 0 0 0.5rem 0;
		line-height: 1.3;
	}

	.totemino-banner-subtitle {
		font-family: 'QS';
		font-size: 0.95rem;
		font-weight: 400;
		margin: 0;
		color: var(--text-primary, #000);
		line-height: 1.4;
	}

	/* testo troncato con "…" quando il banner supera il 30% dell'altezza dello schermo */
	.totemino-clamp {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.totemino-dots {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0.65rem;
		display: none;
		justify-content: center;
		gap: 0.35rem;
		pointer-events: none;
	}
	.totemino-banner.multi .totemino-dots { display: flex; }

	.totemino-dot {
		width: 0.4rem;
		height: 0.4rem;
		border-radius: 50%;
		background: var(--text-primary, #000);
		opacity: 0.2;
		transition: opacity 0.2s, width 0.2s;
	}
	.totemino-dot.active { opacity: 0.7; width: 1rem; border-radius: 1rem; }

	.totemino-banner-close {
		position: absolute;
		top: 0;
		right: 0;
		width: 3rem;
		height: 3rem;
		background: none;
		border: none;
		display: flex;
		justify-content: center;
		align-items: center;
		cursor: pointer;
		padding: 0;
		z-index: 2;
		-webkit-tap-highlight-color: transparent;
	}
	.totemino-banner-close img {
		height: 1.3rem;
		width: 1.3rem;
		opacity: 0.35;
		pointer-events: none; /* il click lo riceve sempre il bottone, non l'immagine */
	}

	[data-theme="dark"] .totemino-banner-close img {
		filter: invert(1);
		opacity: 0.8;
	}
	`;
	document.head.appendChild(style);

	// ===== CONFIGURAZIONE =====
	const colors = ['#56D97C', '#42C7F5', '#6C8CFF', '#9C7DFF', '#FF77F6', '#FFB36B', '#F7E250'];
	const FIRST_SHOW_MS = 10000;               // il banner appare 10s dopo l'apertura del menu
	const ROTATE_MS = 15000;                   // rotazione automatica ogni 15s
	const HIDE_MS = [20000, 60000, 120000];    // 1a X: 20s, 2a X: 1 min, 3a X: 2 min, alla 4a niente X
	const DRAG_THRESHOLD = 8;                  // px prima di considerarlo uno swipe
	const SWIPE_DISTANCE = 50;                 // px per cambiare banner

	// ===== STATO =====
	let banners = [];
	let currentIndex = 0;
	let bannerElement = null;
	let trackElement = null;
	let closeBtn = null;
	let dotsElement = null;
	let isVisible = false;
	let phoneNumber = null;
	let dismissCount = 0;    // quante volte è stata premuta la X (si azzera al ricaricamento)
	let stopped = false;     // dopo la prima X la rotazione automatica resta ferma
	let paused = false;      // hover / touch / scheda in background
	let rotateTimer = null;
	let reshowTimer = null;
	let wantShow = false;    // il banner doveva comparire ma la ricerca era aperta
	let hiddenByX = false;
	let pos = 0;             // posizione logica nel carosello (-1 e N = copie per il giro infinito)
	let snapTimer = null;
	let borderTimer = null;
	const BORDER_MS = 670;  // il contorno nero resta 2s dopo lo scorrimento

	const DEFAULT_WA_MESSAGE = "Ciao, voglio prenotare un tavolo per l'evento [evento]";

	// ID ristorante dall'URL
	const urlParams = new URLSearchParams(window.location.search);
	const restaurantId = urlParams.get('id') || (window.location.pathname.match(/^\/(\d+)\/?$/) || [])[1] || 'default';

	// ===== LINK =====
	// Calcola il link di un banner: stringa vuota = non cliccabile
	function resolveUrl(banner) {
		const link = banner.link || { type: 'whatsapp' }; // banner vecchi: WhatsApp

		if (link.type === 'website') {
			try {
				const u = new URL(link.url);
				return (u.protocol === 'http:' || u.protocol === 'https:') ? u.href : '';
			} catch (e) {
				return '';
			}
		}

		if (link.type === 'whatsapp') {
			if (!phoneNumber) return '';
			const message = (link.message || DEFAULT_WA_MESSAGE).replaceAll('[evento]', banner.title);
			return `https://wa.me/+39${phoneNumber}?text=${encodeURIComponent(message)}`;
		}

		return ''; // type "none"
	}

	function openLink() {
		const url = resolveUrl(banners[currentIndex]);
		if (!url) return;
		window.open(url, '_blank', 'noopener');
	}

	// ===== CREAZIONE DOM =====
	function createBannerElement() {
		const banner = document.createElement('div');
		banner.className = 'totemino-banner' + (banners.length > 1 ? ' multi' : '');

		const slides = banners.map((b, i) => {
			const slide = document.createElement('div');
			slide.className = 'totemino-slide';
			slide.style.setProperty('--pill-color', b._color);

			const title = document.createElement('h3');
			title.className = 'totemino-banner-title';
			title.textContent = b.title;
			title.style.color = b._color;

			const sub = document.createElement('p');
			sub.className = 'totemino-banner-subtitle';
			sub.textContent = b.subtitle;

			// contenitore unico: il flex centra il blocco e il troncamento con "…" continua a funzionare
			const content = document.createElement('div');
			content.className = 'totemino-slide-content';
			content.append(title, sub);
			slide.appendChild(content);
			return slide;
		});

		const viewport = document.createElement('div');
		viewport.className = 'totemino-viewport';
		trackElement = document.createElement('div');
		trackElement.className = 'totemino-track';
		// Con più banner: copia dell'ultimo davanti e del primo in coda, per il giro infinito
		if (slides.length > 1) trackElement.appendChild(slides[slides.length - 1].cloneNode(true));
		slides.forEach(s => trackElement.appendChild(s));
		if (slides.length > 1) trackElement.appendChild(slides[0].cloneNode(true));
		viewport.appendChild(trackElement);

		closeBtn = document.createElement('button');
		closeBtn.className = 'totemino-banner-close';
		closeBtn.setAttribute('aria-label', 'Chiudi');
		closeBtn.innerHTML = '<img src="img/x.png" alt="">';

		dotsElement = document.createElement('div');
		dotsElement.className = 'totemino-dots';
		banners.forEach(() => {
			const d = document.createElement('span');
			d.className = 'totemino-dot';
			dotsElement.appendChild(d);
		});

		banner.append(viewport, dotsElement, closeBtn);

		// Se esiste .order, il banner sale sopra la barra dell'ordine
		const orderElement = document.querySelector('.order');
		if (orderElement && getComputedStyle(orderElement).display !== 'none') {
			banner.classList.add('above-order');
		}

		document.body.appendChild(banner);

		closeBtn.addEventListener('click', (e) => {
			e.stopPropagation();
			onCloseClick();
		});
		closeBtn.addEventListener('pointerdown', e => e.stopPropagation());

		setupDrag(viewport);
		return banner;
	}

	// ===== POSIZIONE CAROSELLO =====
	function updateDots() {
		[...dotsElement.children].forEach((d, i) => d.classList.toggle('active', i === currentIndex));
	}

	// Con più banner la traccia ha una copia in testa, quindi la posizione è sfasata di 1
	function setTransform(extraPx) {
		const trackPos = banners.length > 1 ? pos + 1 : pos;
		trackElement.style.transform = `translateX(calc(${-trackPos * 100}% + ${extraPx || 0}px))`;
	}

	// Se siamo su una copia (prima/ultima), salta senza animazione al banner vero
	function finishSnap() {
		clearTimeout(snapTimer);
		const n = banners.length;
		if (pos >= 0 && pos < n) return;
		pos = (pos + n) % n;
		trackElement.classList.add('no-anim');
		setTransform(0);
		void trackElement.offsetWidth; // forza il reflow prima di riattivare l'animazione
		trackElement.classList.remove('no-anim');
	}

	// pos può valere -1 o N: è la copia, e subito dopo l'animazione si riallinea al banner vero
	function goTo(newPos, animate = true) {
		const n = banners.length;
		clearTimeout(snapTimer);
		pos = newPos;
		currentIndex = ((pos % n) + n) % n;
		trackElement.classList.toggle('no-anim', !animate);
		setTransform(0);
		updateDots();
		if (animate && (pos < 0 || pos >= n)) snapTimer = setTimeout(finishSnap, 380);
		else if (!animate) finishSnap();
	}

	// ===== SWIPE =====
	function setupDrag(viewport) {
		let startX = 0, startY = 0, dx = 0, startT = 0;
		let tracking = false, dragging = false, moved = false;

		viewport.addEventListener('pointerdown', (e) => {
			if (e.pointerType === 'mouse' && e.button !== 0) return;
			tracking = true;
			dragging = false;
			moved = false;
			startX = e.clientX;
			startY = e.clientY;
			startT = Date.now();
			dx = 0;
			finishSnap();
			clearTimeout(borderTimer);
			pauseRotation();
		});

		viewport.addEventListener('pointermove', (e) => {
			if (!tracking) return;
			dx = e.clientX - startX;
			const dy = e.clientY - startY;
			if (banners.length < 2) return;

			if (!dragging) {
				if (Math.abs(dx) < DRAG_THRESHOLD) return;
				if (Math.abs(dy) > Math.abs(dx)) { tracking = false; resumeRotation(); return; } // scroll verticale
				dragging = true;
				moved = true;
				bannerElement.classList.add('dragging');
				trackElement.classList.add('no-anim');
				try { viewport.setPointerCapture(e.pointerId); } catch (_) {}
			}

			setTransform(dx);
		});

		const end = (e) => {
			if (!tracking) return;
			tracking = false;

			if (dragging) {
				dragging = false;
				trackElement.classList.remove('no-anim');

				// il contorno nero resta ancora 2 secondi dopo che hai tolto il dito
				clearTimeout(borderTimer);
				borderTimer = setTimeout(() => bannerElement.classList.remove('dragging'), BORDER_MS);

				const fast = Date.now() - startT < 300 && Math.abs(dx) > 25;
				let next = pos;
				if (dx < -SWIPE_DISTANCE || (fast && dx < 0)) next = pos + 1;
				else if (dx > SWIPE_DISTANCE || (fast && dx > 0)) next = pos - 1;
				goTo(next);
			}
			resumeRotation();
		};

		viewport.addEventListener('pointerup', end);
		viewport.addEventListener('pointercancel', end);

		// Click = apre il link, ma non se era uno swipe
		viewport.addEventListener('click', () => {
			if (moved) { moved = false; return; }
			openLink();
		});

		// Pausa con il mouse sopra (desktop)
		bannerElement_hoverBind(viewport);
	}

	function bannerElement_hoverBind(el) {
		el.addEventListener('mouseenter', pauseRotation);
		el.addEventListener('mouseleave', resumeRotation);
	}

	// ===== ROTAZIONE AUTOMATICA =====
	function pauseRotation() {
		paused = true;
		clearTimeout(rotateTimer);
	}

	function resumeRotation() {
		paused = false;
		scheduleNext();
	}

	// Un solo banner, banner chiuso con la X, o pausa: niente rotazione
	function scheduleNext() {
		clearTimeout(rotateTimer);
		if (banners.length < 2 || stopped || paused || !isVisible) return;
		rotateTimer = setTimeout(() => {
			goTo(pos + 1); // dall'ultimo si prosegue verso il primo, sempre nella stessa direzione
			scheduleNext();
		}, ROTATE_MS);
	}


	// ===== ALTEZZA MASSIMA: 30% DELLO SCHERMO =====
	// Se il banner supera il 30% dell'altezza, il testo viene troncato con "…"
	const MAX_HEIGHT_RATIO = 0.3;

	function maxBannerHeight() {
		// 30lvh = 30% dell'altezza con la barra del browser nascosta: non cambia mentre si scorre la pagina
		try {
			if (window.CSS && CSS.supports('height', '1lvh')) {
				const probe = document.createElement('div');
				probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;width:0;height:' + (MAX_HEIGHT_RATIO * 100) + 'lvh';
				document.body.appendChild(probe);
				const h = probe.offsetHeight;
				probe.remove();
				if (h > 0) return h;
			}
		} catch (e) {}
		return window.innerHeight * MAX_HEIGHT_RATIO;
	}

	function clampLines(el, n) {
		el.classList.add('totemino-clamp');
		el.style.setProperty('-webkit-line-clamp', String(Math.max(1, n)));
	}

	function fitBanner() {
		if (!bannerElement || !trackElement) return;

		// Da nascosto il banner non ha misure: lo rendo misurabile senza mostrarlo
		const wasShown = bannerElement.classList.contains('show');
		if (!wasShown) {
			bannerElement.style.display = 'block';
			bannerElement.style.visibility = 'hidden';
		}

		const maxH = maxBannerHeight();
		const slides = trackElement.querySelectorAll('.totemino-slide');

		// Toglie i tagli precedenti (rotazione schermo, cambio font...)
		slides.forEach(s => s.querySelectorAll('.totemino-clamp').forEach(el => {
			el.classList.remove('totemino-clamp');
			el.style.removeProperty('-webkit-line-clamp');
		}));

		slides.forEach(slide => {
			const title = slide.querySelector('.totemino-banner-title');
			const sub = slide.querySelector('.totemino-banner-subtitle');
			if (!title || !sub) return;

			const cs = getComputedStyle(slide);
			const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
			const titleMB = parseFloat(getComputedStyle(title).marginBottom) || 0;
			const natural = pad + title.offsetHeight + titleMB + sub.offsetHeight;
			if (natural <= maxH + 0.5) return; // sta nel 30%: nessun taglio

			const subLH = parseFloat(getComputedStyle(sub).lineHeight);
			const subLines = Math.floor((maxH - pad - titleMB - title.offsetHeight) / subLH);
			if (subLines >= 1) {
				clampLines(sub, subLines);
				return;
			}

			// Anche il titolo da solo e' troppo alto: tagliamo titolo e sottotitolo
			const titleLH = parseFloat(getComputedStyle(title).lineHeight);
			clampLines(title, Math.floor((maxH - pad - titleMB - subLH) / titleLH));
			clampLines(sub, 1);
		});

		if (!wasShown) {
			bannerElement.style.display = '';
			bannerElement.style.visibility = '';
		}
	}

	// ===== MOSTRA / NASCONDI =====
	function showBanner() {
		if (!banners.length || isVisible) return;
		if (document.querySelector('.categories-row.searching')) { wantShow = true; return; } // ricerca aperta: non disturbare
		wantShow = false;
		fitBanner();

		// Alla quarta apparizione (dopo 3 X) la X non c'è più
		closeBtn.style.display = dismissCount >= HIDE_MS.length ? 'none' : 'flex';

		goTo(currentIndex, false); // resta sul banner dove era stata premuta la X
		bannerElement.classList.remove('hide');
		bannerElement.classList.add('show');
		isVisible = true;

		scheduleNext();
	}

	function hideBanner(done) {
		if (!isVisible) return;
		isVisible = false;
		bannerElement.classList.add('hide');
		clearTimeout(borderTimer);
		setTimeout(() => {
			bannerElement.classList.remove('show', 'hide', 'dragging');
			if (done) done();
		}, 300);
	}

	// X: ferma la rotazione su questo banner, nasconde il div per 20s / 1min / 2min
	function onCloseClick() {
		if (!isVisible || dismissCount >= HIDE_MS.length) return;
		clearTimeout(rotateTimer);
		stopped = true;
		const wait = HIDE_MS[dismissCount];
		dismissCount++;
		hiddenByX = true;
		hideBanner(() => {
			clearTimeout(reshowTimer);
			reshowTimer = setTimeout(() => { hiddenByX = false; showBanner(); }, wait);
		});
	}

	// ===== CARICAMENTO DATI =====
	async function loadPhoneNumber() {
		try {
			const response = await fetch(`/IDs/${restaurantId}/settings.json`);
			if (response.ok) {
				const settings = await response.json();
				phoneNumber = settings.restaurant?.phone || null;
			}
		} catch (error) {
			console.error('Errore caricamento telefono', error);
		}
	}

	async function loadBanners() {
		try {
			const response = await fetch(`/IDs/${restaurantId}/banners.json`);
			if (!response.ok) return;
			banners = await response.json();
			if (!Array.isArray(banners)) banners = [];

			// Mostra solo i banner attivi oggi (il proprietario riceve anche quelli programmati)
			const pad = n => String(n).padStart(2, '0');
			const now = new Date();
			const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
			banners = banners.filter(b => {
				const d = b.duration;
				if (!d) return true; // banner vecchi: per sempre
				if (d.type === 'range') return (!d.from || today >= d.from) && (!d.to || today <= d.to);
				if (d.type === 'days') return !d.until || today <= d.until;
				return true;
			});

			if (banners.length > 0) {
				banners.forEach((b, i) => { b._color = colors[i % colors.length]; });
				bannerElement = createBannerElement();
				fitBanner();
				if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitBanner);
				let fitTimer = null;
				window.addEventListener('resize', () => {
					clearTimeout(fitTimer);
					fitTimer = setTimeout(fitBanner, 150);
				});

				document.addEventListener('visibilitychange', () => {
					if (document.hidden) pauseRotation(); else resumeRotation();
				});

				// Compare dopo 10 secondi dall'apertura del menu
				setTimeout(showBanner, FIRST_SHOW_MS);
			}
		} catch (error) {
			console.error('Errore caricamento banner:', error);
		}
	}

	// Ricerca aperta: il banner si chiude da solo (non conta come X); alla chiusura riappare se non era stato chiuso con la X
	window.addEventListener('totemino:search', (e) => {
		if (e.detail && e.detail.open) {
			if (isVisible) wantShow = true;
			isVisible = false;
			clearTimeout(rotateTimer);
			clearTimeout(borderTimer);
			if (bannerElement) bannerElement.classList.remove('show', 'hide', 'dragging'); // chiusura istantanea
		} else if (wantShow && !hiddenByX) {
			setTimeout(showBanner, 300);
		}
	});

	async function init() {
		await loadPhoneNumber();
		await loadBanners();
	}

	if (document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', init);
	} else {
		init();
	}

})();
