/* Resolve public embeds after page-cache delivery; only GETs are retried. */
(() => {
	'use strict';
	const fallbackStrings = {
		hu: ['A foglalás átmenetileg nem érhető el.', 'Újrapróbálkozás'],
		de: ['Die Buchung ist vorübergehend nicht verfügbar.', 'Erneut versuchen'],
		en: ['Booking is temporarily unavailable.', 'Retry'],
	};
	const pause = (ms) => new Promise(resolve => setTimeout(resolve, ms));
	async function hydrate(root) {
		if (root.dataset.loading === 'true') return;
		root.dataset.loading = 'true';
		const locale = (document.documentElement.lang || 'en').slice(0, 2);
		const fallback = fallbackStrings[locale] || fallbackStrings.en;
		const failureSource = 'Booking is temporarily unavailable.';
		const retrySource = 'Retry';
		const failureTranslation = window.WaitlistizePublicStrings?.[failureSource];
		const retryTranslation = window.WaitlistizePublicStrings?.[retrySource];
		const failure = failureTranslation && failureTranslation !== failureSource ? failureTranslation : fallback[0];
		const retry = retryTranslation && retryTranslation !== retrySource ? retryTranslation : fallback[1];
		const status = () => root.querySelector('[role="status"]');
		for (let attempt = 0; attempt < 3; attempt++) {
			try {
				const url = new URL(root.dataset.endpoint);
				if (url.origin !== window.location.origin) throw new Error('origin');
				url.searchParams.set('config', root.dataset.config);
				url.searchParams.set('_ts', String(Date.now()));
				const controller = new AbortController();
				const timeout = setTimeout(() => controller.abort(), 20000);
				let response;
				try {
					response = await fetch(url, { method: 'GET', credentials: 'omit', cache: 'no-store', redirect: 'error',
						headers: { Accept: 'application/json' }, signal: controller.signal });
				} finally { clearTimeout(timeout); }
				if (!response.ok) {
					if (response.status >= 400 && response.status < 500 && response.status !== 429) break;
					throw new Error('temporary');
				}
				const data = await response.json();
				if (typeof data.html !== 'string') throw new Error('contract');
				root.innerHTML = data.html;
				document.dispatchEvent(new CustomEvent('waitlistize:mount', { detail: { scope: root } }));
				delete root.dataset.loading;
				return;
			} catch (_) { /* A fresh GET is safe to retry. */ }
			if (attempt < 2) await pause(1000 * (attempt + 1));
		}
		root.replaceChildren();
		const message = document.createElement('p');
		message.setAttribute('role', 'status');
		message.textContent = failure;
		const button = document.createElement('button');
		button.type = 'button';
		button.textContent = retry;
		button.addEventListener('click', () => { button.disabled = true; hydrate(root); });
		root.append(message, button);
		delete root.dataset.loading;
	}
	document.addEventListener('waitlistize:reload', (event) => {
		const root = event.detail?.root;
		if (root?.matches('.waitlistize-public-embed[data-config]')) hydrate(root);
	});
	document.querySelectorAll('.waitlistize-public-embed[data-config]').forEach(hydrate);
})();
