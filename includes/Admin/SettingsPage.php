<?php
/**
 * Settings HTML and local-only assets. Secrets are never localized.
 *
 * @package Waitlistize
 */

namespace Waitlistize\Admin;

final class SettingsPage {
	public function assets( string $hook ): void {
		if ( 'waitlistize_page_waitlistize-settings' !== $hook || ! current_user_can( 'manage_options' ) ) {
			return;
		}
		wp_enqueue_style( 'waitlistize-admin', plugins_url( 'assets/css/admin.css', WAITLISTIZE_FILE ), array(), WAITLISTIZE_VERSION );
		wp_enqueue_script( 'waitlistize-admin', plugins_url( 'assets/js/admin-connection.js', WAITLISTIZE_FILE ), array( 'wp-i18n' ), WAITLISTIZE_VERSION . '-weekly-ui', true );
		wp_set_script_translations( 'waitlistize-admin', 'waitlistize' );
		wp_localize_script(
			'waitlistize-admin',
			'waitlistizeConnection',
			array(
				'restUrl' => rest_url( 'waitlistize/v1/connection/' ),
				'nonce'   => wp_create_nonce( 'wp_rest' ),
			)
		);
	}

	public function render(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}
		?>
		<div class="wrap waitlistize-settings">
			<h1>WAITLISTIZE — <?php esc_html_e( 'Settings', 'waitlistize' ); ?></h1>
			<div class="waitlistize-card">
				<h2><?php esc_html_e( 'Waitlistize account connection', 'waitlistize' ); ?></h2>
				<p><?php esc_html_e( 'Connecting sends the target account slug, this site’s name, HTTPS URL, installation identifier and requested permissions to Waitlistize. Next, sign in to that Waitlistize account in a separate tab and approve after comparing the site URL and security code.', 'waitlistize' ); ?></p>
				<p><a href="https://waitlistize.com" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'About the Waitlistize service', 'waitlistize' ); ?></a></p>
				<div id="waitlistize-status" role="status" aria-live="polite"></div>
				<p>
					<label for="waitlistize-slug"><strong><?php esc_html_e( 'Waitlistize account name (slug)', 'waitlistize' ); ?></strong></label><br>
					<input type="text" id="waitlistize-slug" class="regular-text" required maxlength="255" pattern="[A-Za-z0-9_\-]{1,255}" autocomplete="off" autocapitalize="none" spellcheck="false" aria-describedby="waitlistize-slug-help waitlistize-slug-locked" disabled>
				</p>
				<p id="waitlistize-slug-help"><?php esc_html_e( 'The account identifier in your Waitlistize login URL. For example, /admin/pelda-vallalkozas/login means: pelda-vallalkozas.', 'waitlistize' ); ?></p>
				<p id="waitlistize-slug-locked" hidden><?php esc_html_e( 'To use another account, cancel pairing or disconnect, then start a new connection.', 'waitlistize' ); ?></p>
				<dl>
					<dt><?php esc_html_e( 'Confirmed target account slug', 'waitlistize' ); ?></dt><dd id="waitlistize-target">—</dd>
					<dt><?php esc_html_e( 'Approved account', 'waitlistize' ); ?></dt><dd id="waitlistize-account">—</dd>
					<dt><?php esc_html_e( 'Last successful connection', 'waitlistize' ); ?></dt><dd id="waitlistize-last-success">—</dd>
				</dl>
				<div id="waitlistize-pairing" hidden>
					<p><?php esc_html_e( 'Security code', 'waitlistize' ); ?>: <strong id="waitlistize-code"></strong></p>
					<p><a id="waitlistize-approve" class="button button-primary" target="_blank" rel="noopener noreferrer"><?php esc_html_e( 'Approve at Waitlistize', 'waitlistize' ); ?></a></p>
					<p id="waitlistize-verification-url"></p>
				</div>
				<p class="waitlistize-actions">
					<button type="button" id="waitlistize-connect" class="button button-primary" disabled><?php esc_html_e( 'Connect to Waitlistize', 'waitlistize' ); ?></button>
					<button type="button" id="waitlistize-check" class="button" hidden><?php esc_html_e( 'Check connection', 'waitlistize' ); ?></button>
					<button type="button" id="waitlistize-disconnect" class="button" hidden><?php esc_html_e( 'Disconnect', 'waitlistize' ); ?></button>
				</p>
				<noscript><?php esc_html_e( 'Enable JavaScript to manage the account connection.', 'waitlistize' ); ?></noscript>
			</div>
			<?php ( new DisplayDefaults() )->render(); ?>
			<?php ( new ReadPage() )->diagnostics(); ?>
		</div>
		<?php
	}
}
