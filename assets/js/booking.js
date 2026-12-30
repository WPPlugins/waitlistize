/* Native L3/L4 consumer. No availability, status or resource allocation rules. */
(() => {
	'use strict';
	const fallbackTranslations = {
		hu: {
			'Choose a day and event': 'Válasszon napot és eseményt', 'Choose an event': 'Válasszon eseményt',
			'No events this week.': 'Ezen a héten nincs választható esemény.', 'No events on this day.': 'Ezen a napon nincs választható esemény.',
			'Choose a day and time': 'Válasszon napot és időpontot', 'Choose a day': 'Válasszon napot', 'Choose a time': 'Válasszon időpontot',
			'Previous week': 'Előző hét', 'Next week': 'Következő hét', 'This week': 'Aktuális hét', 'Time zone': 'Időzóna',
			'No dates this week.': 'Ezen a héten nincs választható időpont.', 'No dates on this day.': 'Ezen a napon nincs választható időpont.',
			'Loading…': 'Betöltés…',
			'Continue': 'Tovább', 'Guest details and consent': 'Vendégadatok és hozzájárulás',
			'Name': 'Név', 'Email': 'E-mail', 'Phone': 'Telefonszám', 'Back': 'Vissza',
			'Submit application': 'Jelentkezés elküldése', 'Submitting…': 'Beküldés…',
			'Confirmed.': 'A foglalás visszaigazolva.', 'Pending approval.': 'A foglalás jóváhagyásra vár.',
			'Waitlisted.': 'A jelentkezés várólistára került.', 'Result': 'Eredmény',
			'Remaining': 'Szabad hely',
			'Leave this field empty': 'Hagyja üresen ezt a mezőt',
			'No active default resource is configured for this service.': 'A szolgáltatáshoz nincs aktív alapértelmezett erőforrás beállítva.',
			'Could not confirm the result. Check before submitting again.': 'Az eredményt nem sikerült visszaigazolni. Újabb beküldés előtt ellenőrizze, hogy beérkezett-e a jelentkezés.',
			'Check the highlighted fields.': 'Ellenőrizze a megjelölt mezőket.',
			'Unavailable. Please check the connection settings.': 'Nem érhető el. Ellenőrizze a kapcsolódási beállításokat.',
		},
		de: {
			'Choose a day and event': 'Tag und Veranstaltung auswählen', 'Choose an event': 'Veranstaltung auswählen',
			'No events this week.': 'Keine Veranstaltungen in dieser Woche.', 'No events on this day.': 'Keine Veranstaltungen an diesem Tag.',
			'Choose a day and time': 'Tag und Uhrzeit auswählen', 'Choose a day': 'Tag auswählen', 'Choose a time': 'Uhrzeit auswählen',
			'Previous week': 'Vorherige Woche', 'Next week': 'Nächste Woche', 'This week': 'Aktuelle Woche', 'Time zone': 'Zeitzone',
			'No dates this week.': 'Keine Termine in dieser Woche.', 'No dates on this day.': 'Keine Termine an diesem Tag.',
			'Loading…': 'Wird geladen…',
			'Continue': 'Weiter', 'Guest details and consent': 'Gastdaten und Einwilligung',
			'Name': 'Name', 'Email': 'E-Mail', 'Phone': 'Telefon', 'Back': 'Zurück',
			'Submit application': 'Anmeldung senden', 'Submitting…': 'Wird gesendet…',
			'Confirmed.': 'Buchung bestätigt.', 'Pending approval.': 'Buchung wartet auf Genehmigung.',
			'Waitlisted.': 'Anmeldung auf der Warteliste.', 'Result': 'Ergebnis',
			'Remaining': 'Freie Plätze',
			'Leave this field empty': 'Dieses Feld leer lassen',
			'No active default resource is configured for this service.': 'Für diesen Dienst ist keine aktive Standardressource konfiguriert.',
			'Could not confirm the result. Check before submitting again.': 'Ergebnis nicht bestätigt. Bitte vor erneutem Senden prüfen, ob die Anmeldung eingegangen ist.',
			'Check the highlighted fields.': 'Bitte die markierten Felder prüfen.',
			'Unavailable. Please check the connection settings.': 'Nicht verfügbar. Bitte die Verbindungseinstellungen prüfen.',
		},
	};
	let serial = Promise.resolve();
	let widgetId = 0;
	// The existing per-site connection mutex also protects rotations. Serialize widgets.
	const send = (url, options = {}) => {
		const operation = serial.then(async () => {
			if (url.origin !== window.location.origin) throw new Error('origin');
			const controller = new AbortController();
			const timeout = setTimeout(() => controller.abort(), 20000);
			try {
				const response = await fetch(url, { ...options, credentials: 'omit', cache: 'no-store', redirect: 'error',
					headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, signal: controller.signal });
				const data = await response.json();
				if (!response.ok) throw Object.assign(new Error('request'), { data, status: response.status });
				return data;
			} finally { clearTimeout(timeout); }
		});
		serial = operation.catch(() => {});
		return operation;
	};

	function mount(root) {
		if (root.dataset.mounted) return;
		root.dataset.mounted = 'true';
		const prefix = `waitlistize-booking-${++widgetId}-`;
		const view = root.querySelector('.waitlistize-booking-view');
		const status = root.querySelector('.waitlistize-booking-status');
		let language = document.documentElement.lang.slice(0, 2);
		let snapshot;
		let selected;
		let selectedDay;
		let busy = false;
		const t = (message) => {
			const translated = window.WaitlistizePublicStrings?.[message];
			return translated && translated !== message ? translated : fallbackTranslations[language]?.[message] || message;
		};
		const node = (tag, text, attrs = {}) => {
			const el = document.createElement(tag);
			if (text !== undefined) el.textContent = text;
			Object.entries(attrs).forEach(([key, value]) => el.setAttribute(key, value));
			return el;
		};
		const announce = (message) => { status.textContent = t(message); };
		const heading = (message, focus = true) => {
			const title = node('h4', t(message), { tabindex: '-1' });
			view.replaceChildren(title);
			if (focus) title.focus({ preventScroll: true });
		};
		const button = (message, type = 'button') => node('button', t(message), { type });
		function field(form, key, label, type, required) {
			const id = prefix + key;
			const input = node('input', undefined, { id, name: key, type });
			input.required = required;
			form.append(node('label', t(label) + (required ? ' *' : ''), { for: id }), input);
			return input;
		}
		async function load(date, focus = false) {
			if (busy) return;
			busy = true;
			root.setAttribute('aria-busy', 'true');
			announce('Loading…');
			const controls = [...view.querySelectorAll('button, input, select')].map((control) => [control, control.disabled]);
			controls.forEach(([control]) => { control.disabled = true; });
			try {
				const url = new URL(root.dataset.endpoint);
				url.searchParams.set('embed', root.dataset.embed);
				if (date) url.searchParams.set('date', date);
				snapshot = await send(url);
				selected = undefined;
				selectedDay = undefined;
				language = snapshot.service.locale;
				root.lang = language;
				choose(focus);
			} catch (error) {
				const shell = root.closest('.waitlistize-public-embed[data-config]');
				if (error.data?.code === 'booking_ticket' && shell && Date.now() - Number(shell.dataset.lastTicketRefresh || 0) > 5000) {
					shell.dataset.lastTicketRefresh = String(Date.now());
					document.dispatchEvent(new CustomEvent('waitlistize:reload', { detail: { root: shell } }));
				} else {
					announce(error.data?.code === 'booking_default_resource' ? 'No active default resource is configured for this service.' : 'Unavailable. Please check the connection settings.');
				}
			}
			finally {
				controls.forEach(([control, disabled]) => { if (control.isConnected) control.disabled = disabled; });
				busy = false; root.removeAttribute('aria-busy');
			}
		}
		// Calendar arithmetic changes presentation dates only. All slots come from L3.
		const calendarDate = (value) => new Date(value.slice(0, 10) + 'T12:00:00Z');
		const addDays = (value, count) => {
			const date = calendarDate(value);
			date.setUTCDate(date.getUTCDate() + count);
			return date.toISOString().slice(0, 10);
		};
		const monday = (value) => addDays(value, -((calendarDate(value).getUTCDay() + 6) % 7));
		const dateText = (value, options) => new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(calendarDate(value));
		function choose(focus = true) {
			const group = snapshot.service.type === 'group';
			heading(group ? 'Choose a day and event' : 'Choose a day and time', focus);
			announce('');
			const week = monday(snapshot.meta.date);
			const currentWeek = monday(snapshot.meta.today);
			const end = addDays(week, 6);
			const weekOffers = snapshot.data.filter((offer) => offer.start_local.slice(0, 10) >= week && offer.start_local.slice(0, 10) <= end);
			if (!selectedDay || selectedDay < week || selectedDay > end) {
				selectedDay = weekOffers.some((offer) => offer.start_local.slice(0, 10) === snapshot.meta.today)
					? snapshot.meta.today : weekOffers[0]?.start_local.slice(0, 10) || week;
			}
			const nav = node('div', undefined, { class: 'waitlistize-week-nav', role: 'group', 'aria-label': t('Choose a day') });
			const previous = button('Previous week');
			previous.disabled = week <= currentWeek;
			previous.addEventListener('click', () => load(addDays(week, -7), true));
			const current = button('This week');
			current.disabled = week === currentWeek;
			current.addEventListener('click', () => load(snapshot.meta.today, true));
			const nextWeek = button('Next week');
			nextWeek.disabled = !!snapshot.meta.nav_max_date && addDays(week, 7) > snapshot.meta.nav_max_date;
			nextWeek.addEventListener('click', () => load(addDays(week, 7), true));
			nav.append(previous, current, nextWeek);
			const range = node('p', `${dateText(week, { year: 'numeric', month: 'short', day: 'numeric' })} – ${dateText(end, { year: 'numeric', month: 'short', day: 'numeric' })}`, { class: 'waitlistize-week-range' });
			const days = node('fieldset', undefined, { class: 'waitlistize-day-picker' });
			days.append(node('legend', t('Choose a day')));
			const dayGrid = node('div', undefined, { class: 'waitlistize-days' });
			const times = node('fieldset', undefined, { class: 'waitlistize-time-picker' });
			const next = button('Continue');
			next.disabled = !selected;
			next.addEventListener('click', () => { if (!busy && selected) guest(); });
			const drawTimes = () => {
				times.replaceChildren(node('legend', `${t(group ? 'Choose an event' : 'Choose a time')} — ${dateText(selectedDay, { month: 'long', day: 'numeric' })}`));
				const grid = node('div', undefined, { class: 'waitlistize-times' });
				const offers = weekOffers.filter((offer) => offer.start_local.slice(0, 10) === selectedDay);
				offers.forEach((offer) => {
					let label = `${offer.start_local.slice(11, 16)} – ${offer.end_local.slice(11, 16)}`;
					if (offer.end_local.slice(0, 10) !== selectedDay) label += ` (${dateText(offer.end_local, { month: 'short', day: 'numeric' })})`;
					// Disambiguate repeated local times at the DST transition without exposing raw UTC.
					if (offers.some((other) => other !== offer && other.start_local === offer.start_local && other.start_utc !== offer.start_utc && (group || other.resource_id === offer.resource_id))) {
						label += ' (' + new Intl.DateTimeFormat(language, { timeZone: snapshot.meta.timezone, timeZoneName: 'shortOffset', hour: 'numeric' })
							.formatToParts(new Date(offer.start_utc.replace(' ', 'T') + 'Z')).find((part) => part.type === 'timeZoneName').value + ')';
					}
					if (!group && snapshot.service.resource_selector !== 'hidden') {
						const resource = snapshot.service.resources.find((entry) => entry.id === offer.resource_id);
						label += ` — ${resource ? resource.name : offer.resource_id}`;
					}
					const slot = button(label);
					slot.className = 'waitlistize-slot';
					if (group) slot.append(node('span', ` ${t('Remaining')}: ${offer.remaining}`, { class: 'waitlistize-remaining' }));
					slot.setAttribute('aria-pressed', String(selected === offer));
					slot.addEventListener('click', () => {
						if (busy) return;
						selected = offer;
						grid.querySelectorAll('button').forEach((control) => control.setAttribute('aria-pressed', String(control === slot)));
						next.disabled = false;
					});
					grid.append(slot);
				});
				times.append(grid);
				if (!offers.length) times.append(node('p', t(group ? (weekOffers.length ? 'No events on this day.' : 'No events this week.') : (weekOffers.length ? 'No dates on this day.' : 'No dates this week.'))));
			};
			for (let index = 0; index < 7; index++) {
				const day = addDays(week, index);
				const control = button('');
				control.className = 'waitlistize-day';
				control.dataset.date = day;
				control.setAttribute('aria-label', dateText(day, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }));
				control.setAttribute('aria-pressed', String(day === selectedDay));
				if (day === snapshot.meta.today) control.setAttribute('aria-current', 'date');
				control.disabled = day < snapshot.meta.today || !weekOffers.some((offer) => offer.start_local.slice(0, 10) === day);
				control.append(node('span', dateText(day, { weekday: 'short' })), node('strong', dateText(day, { day: 'numeric' })));
				control.addEventListener('click', () => {
					if (busy) return;
					selectedDay = day; selected = undefined; next.disabled = true;
					dayGrid.querySelectorAll('button').forEach((entry) => entry.setAttribute('aria-pressed', String(entry === control)));
					drawTimes();
				});
				dayGrid.append(control);
			}
			days.append(dayGrid);
			drawTimes();
			view.append(nav, range, node('p', `${t('Time zone')}: ${snapshot.meta.timezone}`, { class: 'waitlistize-timezone' }), days, times, next);
		}

		function guest() {
			heading('Guest details and consent');
			announce('');
			const form = node('form');
			const required = snapshot.service.form.required_fields;
			field(form, 'customer_name', 'Name', 'text', required.customer_name).autocomplete = 'name';
			field(form, 'customer_email', 'Email', 'email', required.customer_email).autocomplete = 'email';
			field(form, 'customer_phone', 'Phone', 'tel', required.customer_phone).autocomplete = 'tel';
			const consent = field(form, 'gdpr', '', 'checkbox', true);
			// Only this backend translation is HTML; the WP proxy applies a narrow wp_kses allowlist.
			form.querySelector(`label[for="${consent.id}"]`).innerHTML = snapshot.service.form.gdpr.label_html;
			const lm = snapshot.service.form.listamester_consent;
			if (lm.enabled) field(form, 'listamester_consent', lm.text, 'checkbox', false);
			const trap = node('div', undefined, { class: 'waitlistize-honeypot', 'aria-hidden': 'true' });
			const hp = field(trap, snapshot.honeypot, 'Leave this field empty', 'text', false);
			hp.tabIndex = -1;
			hp.autocomplete = 'off';
			form.append(trap);
			const back = button('Back');
			back.addEventListener('click', () => { if (!busy) choose(); });
			const submit = button('Submit application', 'submit');
			form.append(back, submit);
			form.addEventListener('submit', async (event) => {
				event.preventDefault();
				if (busy || !form.reportValidity()) return;
				busy = true;
				form.querySelectorAll('button').forEach((el) => { el.disabled = true; });
				root.setAttribute('aria-busy', 'true');
				announce('Submitting…');
				const payload = { ticket: snapshot.ticket, form_loaded_at: snapshot.form_loaded_at,
					customer_name: form.elements.customer_name.value, customer_email: form.elements.customer_email.value,
					customer_phone: form.elements.customer_phone.value, gdpr: consent.checked,
					listamester_consent: lm.enabled ? form.elements.listamester_consent.checked : false,
					[snapshot.honeypot]: hp.value };
				if (snapshot.service.type === 'single') {
					payload.start_utc = selected.start_utc;
					payload.resource_id = selected.resource_id;
				} else payload.occurrence_id = selected.id;
				try {
					const data = await send(new URL(root.dataset.endpoint), { method: 'POST', body: JSON.stringify(payload) });
					const result = data.result;
					if (!result || !['confirmed', 'pending', 'waitlisted'].includes(result.status)) throw new Error('uncertain');
					heading('Result');
					announce({ confirmed: 'Confirmed.', pending: 'Pending approval.', waitlisted: 'Waitlisted.' }[result.status]);
					if (result.redirect_url && result.status !== 'waitlisted') {
						const target = new URL(result.redirect_url);
						if (['https:', 'http:'].includes(target.protocol)) window.location.assign(target.href);
					}
				} catch (error) {
					if (error.status === 422) {
						announce('Check the highlighted fields.');
						form.querySelectorAll('.waitlistize-field-error').forEach((el) => el.remove());
						form.querySelectorAll('[aria-invalid]').forEach((el) => { el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); });
						let first;
						Object.entries(error.data?.data?.fields || {}).forEach(([key, messages]) => {
							const control = form.elements.namedItem(key);
							const message = node('p', messages.join(' '), { id: prefix + key + '-error', class: 'waitlistize-field-error', tabindex: '-1' });
							if (!control) { form.prepend(message); first ||= message; return; }
							control.setAttribute('aria-invalid', 'true');
							control.setAttribute('aria-describedby', message.id);
							control.after(message);
							first ||= control;
						});
						(first || submit).focus();
						form.querySelectorAll('button').forEach((el) => { el.disabled = false; });
					} else {
						heading('Result');
						announce('Could not confirm the result. Check before submitting again.');
					}
				} finally { busy = false; root.removeAttribute('aria-busy'); }
			});
			view.append(form);
		}
		load();
	}
	const mountAll = (scope = document) => scope.querySelectorAll('.waitlistize-booking[data-embed]').forEach(mount);
	document.addEventListener('waitlistize:mount', (event) => mountAll(event.detail?.scope || document));
	mountAll();
})();
