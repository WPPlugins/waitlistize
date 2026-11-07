/* global wp, WaitlistizeEmbedBlocks, WaitlistizeDisplayDefaults */
(function () {
	'use strict';
	const { createElement: h, useEffect, useState } = wp.element;
	const { __ } = wp.i18n;
	const { SelectControl, TextControl, ToggleControl, Button, Notice, Spinner } = wp.components;
	const { InspectorControls, useBlockProps } = wp.blockEditor;
	// W1 serializes credential access. Queue editor reads across multiple blocks.
	let pending = Promise.resolve();
	const request = (path) => {
		const response = pending.then(() => wp.apiFetch({ path }));
		pending = response.catch(() => {});
		return response;
	};
	const text = (value) => typeof value === 'string' ? value : '';

	function Edit({ attributes: a, setAttributes, name }) {
		const booking = name === 'waitlistize/booking';
		const [accountId, setAccountId] = useState(0);
		const [catalog, setCatalog] = useState({ data: [], meta: { last_page: 1 } });
		const [page, setPage] = useState(1);
		const [error, setError] = useState('');
		const [loading, setLoading] = useState(false);
		useEffect(() => {
			let active = true;
			request('/waitlistize/v1/embed-context').then((data) => {
				if (active) setAccountId(data.accountId);
			}).catch(() => { if (active) setError(__('Could not load the connected account.', 'waitlistize')); });
			return () => { active = false; };
		}, []);
		useEffect(() => {
			let active = true;
			setCatalog({ data: [], meta: { last_page: 1 } });
			setLoading(false);
			if (!accountId || a.connectionAccountId !== accountId) return () => { active = false; };
			setLoading(true);
			setError('');
			const path = '/waitlistize/v1/embed-services?connection_account_id=' + accountId + '&page=' + page + '&per_page=50&locale=' + encodeURIComponent(a.locale);
			request(path).then((data) => { if (active) setCatalog(data); }).catch(() => {
				if (active) setError(__('Could not load services. Check the connection and embed binding.', 'waitlistize'));
			}).finally(() => { if (active) setLoading(false); });
			return () => { active = false; };
		}, [accountId, a.connectionAccountId, a.locale, page]);

		const select = (key, label, options) => h(SelectControl, { key, label, value: a[key], options, onChange: (value) => setAttributes({ [key]: value }) });
		const options = (pairs) => pairs.map(([value, label]) => ({ value, label }));
		const controls = [
			select('locale', __('Language', 'waitlistize'), options([['auto', __('Account default', 'waitlistize')], ['hu', 'Magyar'], ['en', 'English'], ['de', 'Deutsch']])),
			select('styleSource', __('Appearance', 'waitlistize'), options([['inherit', __('WordPress theme', 'waitlistize')], ['service', __('Service accent color', 'waitlistize')]]))
		];
		if (booking) {
			controls.push(select('resourceSelector', __('Resource selector (display only)', 'waitlistize'), options([['hidden', __('Hidden (backend default resource)', 'waitlistize')], ['optional', __('Optional', 'waitlistize')]])));
		} else {
			controls.push(select('typeFilter', __('Service type', 'waitlistize'), options([['all', __('All', 'waitlistize')], ['single', __('Single', 'waitlistize')], ['group', __('Group', 'waitlistize')]])));
			controls.push(select('layout', __('Layout', 'waitlistize'), options([['list', __('List', 'waitlistize')], ['grid', __('Grid', 'waitlistize')]])));
			controls.push(h(TextControl, { key: 'pageSize', type: 'number', min: 1, max: 100, label: __('Number of services', 'waitlistize'), value: a.pageSize, onChange: (value) => { const n = Number(value); if (Number.isInteger(n) && n >= 1 && n <= 100) setAttributes({ pageSize: n }); } }));
		}
		[['showTitle', __('Show title', 'waitlistize')], ['showDescription', __('Show description', 'waitlistize')], ['showPrice', __('Show price', 'waitlistize')]].forEach(([key, label]) => {
			if (key !== 'showTitle' || booking) controls.push(h(ToggleControl, { key, label, checked: a[key], onChange: (value) => setAttributes({ [key]: value }) }));
		});
		let body;
		if (!a.connectionAccountId) {
			body = h('div', null, h('p', null, __('Bind this embed explicitly to the connected account before selecting services.', 'waitlistize')), h(Button, { variant: 'secondary', disabled: !accountId, onClick: () => setAttributes({ connectionAccountId: accountId }) }, __('Bind to connected account', 'waitlistize')));
		} else if (a.connectionAccountId !== accountId) {
			body = h(Notice, { status: 'warning', isDismissible: false }, __('This embed belongs to another or unavailable account. Restore that connection or insert a new block.', 'waitlistize'));
		} else {
			body = h('div', null,
				booking && h(SelectControl, { label: __('Service', 'waitlistize'), value: a.serviceId, options: [{ value: 0, label: __('Select a service', 'waitlistize') }, ...catalog.data.map((s) => ({ value: s.id, label: text(s.name) }))], onChange: (value) => setAttributes({ serviceId: Number(value) }) }),
				booking && h(TextControl, { type: 'number', min: 1, label: __('Service ID', 'waitlistize'), value: a.serviceId || '', onChange: (value) => { const n = Number(value); if (Number.isInteger(n) && n > 0 && n <= 2147483647) setAttributes({ serviceId: n }); } }),
				!booking && h('ul', null, catalog.data.filter((s) => a.typeFilter === 'all' || s.type === a.typeFilter).slice(0, a.pageSize).map((s) => h('li', { key: s.id }, text(s.name)))),
				h(Button, { disabled: page <= 1, onClick: () => setPage(page - 1) }, __('Previous', 'waitlistize')),
				h(Button, { disabled: page >= catalog.meta.last_page, onClick: () => setPage(page + 1) }, __('Next', 'waitlistize'))
			);
		}
		return h('div', useBlockProps({ className: 'waitlistize-editor' }),
			h(InspectorControls, null, h('div', { style: { padding: '16px' } }, controls)),
			h('strong', null, booking ? __('Waitlistize service', 'waitlistize') : __('Waitlistize services', 'waitlistize')),
			error && h(Notice, { status: 'error', isDismissible: false }, error), loading && h(Spinner), body,
			h('p', null, __('Editor preview only. Booking is available on the public page.', 'waitlistize'))
		);
	}
	Object.entries(WaitlistizeEmbedBlocks).forEach(([kind, metadata]) => {
		wp.blocks.registerBlockType(metadata.name, {
			apiVersion: 3, title: kind === 'booking' ? __('Waitlistize service', 'waitlistize') : __('Waitlistize services', 'waitlistize'),
			description: __('Display services from your connected Waitlistize account.', 'waitlistize'),
			category: metadata.category, icon: metadata.icon, attributes: metadata.attributes, supports: metadata.supports,
			edit: (props) => h(Edit, { ...props, name: metadata.name }), save: () => null
		});
		const defaults = { ...WaitlistizeDisplayDefaults };
		delete defaults[kind === 'booking' ? 'layout' : 'resourceSelector'];
		wp.blocks.registerBlockVariation(metadata.name, {
			name: 'waitlistize-site-defaults', title: kind === 'booking' ? __('Waitlistize service', 'waitlistize') : __('Waitlistize services', 'waitlistize'),
			isDefault: true, scope: ['inserter'], attributes: defaults
		});
	});
}());
