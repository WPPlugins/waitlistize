/* global wp */
(function () {
	'use strict';
	const { __ } = wp.i18n;
	document.querySelectorAll('.waitlistize-admin-card').forEach((form) => {
		const output = form.querySelector('.waitlistize-shortcode');
		const status = form.querySelector('.waitlistize-copy-status');
		form.addEventListener('change', () => {
			const data = new FormData(form);
			const names = ['connection_account_id', 'service_id', 'resource_selector', 'type', 'layout', 'page_size', 'locale', 'style_source', 'show_title', 'show_description', 'show_price'];
			output.value = '[waitlistize ' + names.filter((name) => data.has(name)).map((name) => name + '="' + String(data.get(name)).replace(/[^a-z0-9_-]/gi, '') + '"').join(' ') + ']';
			status.textContent = '';
		});
		form.querySelector('.waitlistize-copy').addEventListener('click', async () => {
			try {
				await navigator.clipboard.writeText(output.value);
				status.textContent = __('Shortcode copied.', 'waitlistize');
			} catch (error) {
				output.focus();
				output.select();
				status.textContent = __('Select and copy the shortcode.', 'waitlistize');
			}
		});
	});
}());
