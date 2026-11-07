/* global waitlistizeConnection, wp */
(() => {
	'use strict';
	const { __ } = wp.i18n;
	const config = waitlistizeConnection;
	const element = (name) => document.getElementById(`waitlistize-${name}`);
	if (!element('status')) return;
	let timer;
	let busy = false;
	let lastState;
	const statuses = {
		disconnected: __('Not connected.', 'waitlistize'),
		pending: __('Waiting for approval. Compare the site URL and security code in the Waitlistize tab.', 'waitlistize'),
		connected: __('Connected.', 'waitlistize'),
		offline: __('Waitlistize is temporarily unavailable. The connection will be checked again.', 'waitlistize'),
		denied: __('The connection was denied. You can start again.', 'waitlistize'),
		expired: __('The security code expired. Please start again.', 'waitlistize'),
		connection_lost: __('The connection was lost. Connect again. You can remove the old connection in Waitlistize Settings → Integrations → WordPress.', 'waitlistize'),
		installation_changed: __('The installation changed or was cloned. Connect this site again. Manage the original connection in Waitlistize.', 'waitlistize'),
		pairing_restart_required: __('This older pairing has no target account. Enter a slug and start again.', 'waitlistize'),
		pairing_rejected: __('Waitlistize rejected pairing. Check the account slug and connection settings, then retry.', 'waitlistize'),
		incompatible_backend: __('Waitlistize did not confirm the target account. The backend must support WL-WP-CONNECTION-1.1 before pairing.', 'waitlistize'),
		account_mismatch: __('The approved account did not match the target. Start pairing again.', 'waitlistize'),
		unavailable: __('Waitlistize is temporarily unavailable. Please retry.', 'waitlistize'),
	};

	function schedule(state) {
		clearTimeout(timer);
		if (state.status === 'pending') {
			timer = setTimeout(() => request('poll'), Math.max(1, state.retry_after || state.interval) * 1000);
		}
	}

	function render(state) {
		lastState = state;
		const connected = ['connected', 'offline'].includes(state.status);
		const pending = state.status === 'pending';
		element('status').textContent = statuses[state.status] || __('Connect again to continue.', 'waitlistize');
		if (connected && state.booking_ready === false) element('status').textContent += ' ' + __('To enable booking, disconnect and approve the connection again in Waitlistize.', 'waitlistize');
		element('target').textContent = state.account_slug || '—';
		element('slug-locked').hidden = !(connected || pending);
		element('slug').disabled = connected || pending;
		if (state.account_slug) element('slug').value = state.account_slug;
		element('account').textContent = state.account ? `${state.account.name} (${state.account.slug})` : '—';
		element('last-success').textContent = state.last_success ? new Date(state.last_success).toLocaleString() : '—';
		element('connect').hidden = connected || pending;
		element('check').hidden = !connected;
		element('disconnect').hidden = !(connected || pending);
		element('pairing').hidden = !pending;
		if (pending) {
			element('code').textContent = state.user_code;
			element('approve').href = state.verification_uri_complete;
			element('verification-url').textContent = state.verification_uri;
		} else {
			element('code').textContent = '';
			element('approve').removeAttribute('href');
			element('verification-url').textContent = '';
		}
		if (state.remote_revocation === 'failed') {
			element('status').textContent = __('Disconnected locally. Remote revocation could not be confirmed. Remove the connection in Waitlistize Settings → Integrations → WordPress.', 'waitlistize');
		} else if (state.remote_revocation === 'succeeded') {
			element('status').textContent = __('Disconnected locally and revoked at Waitlistize.', 'waitlistize');
		}
		schedule(state);
	}

	async function request(action) {
		if (busy) return;
		if (action === 'start' && !element('slug').reportValidity()) return;
		const accountSlug = element('slug').value;
		busy = true;
		element('slug').disabled = true;
		clearTimeout(timer);
		['connect', 'check', 'disconnect'].forEach((name) => { element(name).disabled = true; });
		try {
			const url = new URL(config.restUrl + action);
			url.searchParams.set('_locale', 'user');
			const operation = (window.waitlistizeAdminQueue || Promise.resolve()).then(() => fetch(url, {
				method: action === 'status' ? 'GET' : 'POST',
				credentials: 'same-origin',
				cache: 'no-store',
				headers: { 'X-WP-Nonce': config.nonce, Accept: 'application/json', 'Content-Type': 'application/json' },
				body: action === 'start' ? JSON.stringify({ account_slug: accountSlug }) : undefined,
			}).then(async (response) => ({ response, state: await response.json() })));
			window.waitlistizeAdminQueue = operation.catch(() => {});
			const { response, state } = await operation;
			if (!response.ok) {
				if (response.status === 401 || response.status === 403) {
					lastState = null;
				}
				throw new Error(state.message || __('Connection request failed.', 'waitlistize'));
			}
			render(state);
		} catch (error) {
			element('status').textContent = error.message || __('Connection request failed. Reload and retry.', 'waitlistize');
			if (lastState?.status === 'pending') {
				timer = setTimeout(() => request('status'), Math.max(10, lastState.interval) * 1000);
			}
		} finally {
			busy = false;
			['connect', 'check', 'disconnect'].forEach((name) => { element(name).disabled = !lastState; });
			element('slug').disabled = !lastState || ['pending', 'connected', 'offline'].includes(lastState.status);
		}
	}

	element('connect').addEventListener('click', () => request('start'));
	element('check').addEventListener('click', () => request('check'));
	element('disconnect').addEventListener('click', () => request('disconnect'));
	window.addEventListener('pagehide', () => clearTimeout(timer));
	request('status');
})();
