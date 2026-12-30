# Changelog

## 0.2.2 — 2026-12-27

- Route public booking interface strings through the WordPress translation domain so installed language packs can override them; update the Hungarian fallback copy to formal address.

## 0.2.1 — 2026-11-15

- Render cache-safe placeholders for public booking and service embeds; hydrate them through fresh, non-cacheable WordPress REST requests instead of embedding short-lived signed booking capabilities in page HTML.
- Recover expired booking capabilities without reloading the WordPress page, and let read-only booking requests renew existing access tokens when needed. Existing account binding and connection approval remain unchanged.
- Retry transient GET failures with a limited retry path and a manual retry option. Booking-creating POST requests are never automatically repeated.
- Add REST and browser regression coverage for signed embed hydration, page-cache compatibility and transient recovery.

## 0.2.0 — 2026-10-21

- Native single/group booking from integrated W3, weekly navigation, backend-configured default resource, optional selector, consent and backend redirect.
- Read-only account booking list with date/service/status/history filters, native pagination, booking/waitlist composite identity and backend admin links.
- Overview and diagnostics, fresh service reads and per-site display defaults for newly inserted blocks.
- New pairings request `bookings:read`; existing scopes and refresh behavior are preserved.
- Updated HU/EN/DE interface, installation/upgrade/privacy documentation and deterministic release packaging from an exact commit.
- WordPress.org translation follow-up (2026-11-01): use automatic PHP language-pack loading and central script catalogs; retain existing translations in Git while excluding catalogs from release ZIPs. Document English fallback and contextual block-metadata imports.

## 0.1.1 — 2026-10-19

- Explicit target account slug and canonical account identity validation.

## 0.1.0

- Approved account connection, encrypted credentials and per-site connection lifecycle.
