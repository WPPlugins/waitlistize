/* global wp, WaitlistizeAdminRead */
(function () {
	'use strict';
	const { __, sprintf } = wp.i18n;
	// Serialize reads with the per-site credential mutex, including settings checks.
	const request = (path) => {
		const result = (window.waitlistizeAdminQueue || Promise.resolve()).then(async () => {
			const url = new URL(WaitlistizeAdminRead.url + path, location.href);
			const response = await fetch(url, { headers: { 'X-WP-Nonce': WaitlistizeAdminRead.nonce }, credentials: 'same-origin', cache: 'no-store', redirect: 'error' });
			const data = await response.json();
			if (!response.ok) throw new Error(data.code === 'admin_read_scope'
				? __('Booking read permission requires a new connection approved in Waitlistize. Existing booking widgets keep their current permissions.', 'waitlistize')
				: __('Could not load data. Check the connection and filters, then retry.', 'waitlistize'));
			return data;
		});
		window.waitlistizeAdminQueue = result.catch(() => {});
		return result;
	};
	const statuses = {
		pending: __('Pending', 'waitlistize'), confirmed: __('Confirmed', 'waitlistize'), cancelled: __('Cancelled', 'waitlistize'),
		cancelled_by_customer: __('Cancelled by customer', 'waitlistize'), completed: __('Completed', 'waitlistize'), no_show: __('No show', 'waitlistize'), waitlisted: __('Waitlisted', 'waitlistize')
	};
	const connectionLabels = {
		connected: __('Connected', 'waitlistize'), offline: __('Offline', 'waitlistize'), disconnected: __('Disconnected', 'waitlistize'),
		connection_lost: __('Connection lost', 'waitlistize'), pending: __('Approval pending', 'waitlistize')
	};
	const node = (tag, value) => { const element = document.createElement(tag); element.textContent = value; return element; };

	document.querySelectorAll('.waitlistize-diagnostics').forEach((root) => {
		const status = root.querySelector('.waitlistize-read-status');
		const button = root.querySelector('.waitlistize-refresh-services');
		async function load() {
			button.disabled = true;
			root.setAttribute('aria-busy', 'true');
			status.textContent = __('Loading…', 'waitlistize');
			root.querySelectorAll('[data-diagnostic]').forEach((el) => { el.textContent = '—'; });
			try {
				const data = await request('overview');
				const values = {
					connection: connectionLabels[data.connection.status] || __('Reconnect required', 'waitlistize'),
					account: data.connection.account?.name || '—',
					success: data.connection.last_success || '—',
					api: data.api === 'available' ? __('Available', 'waitlistize') : __('Unavailable', 'waitlistize'),
					plan: __('Not supplied by the API', 'waitlistize'), single: data.counts?.single ?? '—', group: data.counts?.group ?? '—'
				};
				root.querySelectorAll('[data-diagnostic]').forEach((el) => { el.textContent = values[el.dataset.diagnostic]; });
				status.textContent = data.api === 'available' ? __('Service data refreshed.', 'waitlistize') : __('Could not load service data. Check the connection and retry.', 'waitlistize');
				const time = root.querySelector('time');
				if (data.api === 'available') { time.dateTime = new Date().toISOString(); time.textContent = new Date().toLocaleString(); }
				else time.textContent = '';
			} catch (error) { status.textContent = error.message; }
			finally { button.disabled = false; root.setAttribute('aria-busy', 'false'); }
		}
		button.addEventListener('click', load);
		load();
	});

	document.querySelectorAll('.waitlistize-bookings').forEach((root) => {
		const form = root.querySelector('form');
		const body = root.querySelector('tbody');
		const status = root.querySelector('.waitlistize-read-status');
		const summary = root.querySelector('.waitlistize-booking-summary');
		const previous = root.querySelector('.waitlistize-previous');
		const next = root.querySelector('.waitlistize-next');
		let page = 1, lastPage = 0, busy = false, applied = new URLSearchParams();
		async function load() {
			if (busy) return;
			busy = true;
			root.setAttribute('aria-busy', 'true');
			form.querySelector('button').disabled = previous.disabled = next.disabled = true;
			body.replaceChildren(); summary.textContent = '';
			status.textContent = __('Loading…', 'waitlistize');
			const query = new URLSearchParams(applied);
			query.set('page', String(page));
			try {
				// Plain permalink REST URLs already contain rest_route.
				const separator = WaitlistizeAdminRead.url.includes('?') ? '&' : '?';
				const data = await request('bookings' + separator + query.toString());
				lastPage = data.meta.total_pages;
				const format = new Intl.DateTimeFormat(document.documentElement.lang || 'en', { timeZone: data.meta.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', timeZoneName: 'shortOffset' });
				for (const row of data.data) {
					const tr = document.createElement('tr');
					tr.dataset.record = row.type + ':' + row.id;
					const type = row.service.type === 'single' ? __('Single', 'waitlistize') : row.service.type === 'group' ? __('Group', 'waitlistize') : row.service.type;
					for (const value of [format.format(new Date(row.starts_at)) + ' – ' + format.format(new Date(row.ends_at)), row.service.name, type, row.customer_name, statuses[row.status]]) tr.append(node('td', value));
					const cell = document.createElement('td');
					const link = node('a', __('Open in Waitlistize', 'waitlistize'));
					link.href = row.admin_url; link.target = '_blank'; link.rel = 'noopener noreferrer';
					cell.append(link); tr.append(cell); body.append(tr);
				}
				/* translators: 1: current page, 2: total pages, 3: number of records, 4: account timezone. */
				summary.textContent = sprintf(__('Page %1$d of %2$d · %3$d records · %4$s', 'waitlistize'), page, Math.max(1, lastPage), data.meta.total, data.meta.timezone);
				status.textContent = data.data.length ? __('Bookings loaded.', 'waitlistize') : __('No bookings match these filters.', 'waitlistize');
				previous.disabled = page <= 1; next.disabled = page >= lastPage;
			} catch (error) { lastPage = 0; status.textContent = error.message; }
			finally { busy = false; form.querySelector('button').disabled = false; root.setAttribute('aria-busy', 'false'); }
		}
		form.addEventListener('submit', (event) => {
			event.preventDefault(); if (busy) return;
			applied = new URLSearchParams();
			for (const [key, value] of new FormData(form)) if (value) applied.append(key === 'status' ? 'status[0]' : key, value);
			page = 1; load();
		});
		previous.addEventListener('click', () => { if (!busy && page > 1) { page--; load(); } });
		next.addEventListener('click', () => { if (!busy && page < lastPage) { page++; load(); } });
		load();
	});
}());
