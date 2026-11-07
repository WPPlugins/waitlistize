<?php
/**
 * Local admin read screens. Customer rows are fetched only after permission checks.
 *
 * @package Waitlistize
 */
namespace Waitlistize\Admin;

final class ReadPage {
	public function assets( string $hook ): void {
		if ( ! in_array( $hook, array( 'toplevel_page_waitlistize', 'waitlistize_page_waitlistize-bookings', 'waitlistize_page_waitlistize-settings' ), true ) || ! current_user_can( 'manage_options' ) ) {
			return;
		}
		wp_enqueue_style( 'waitlistize-admin', plugins_url( 'assets/css/admin.css', WAITLISTIZE_FILE ), array(), WAITLISTIZE_VERSION );
		wp_enqueue_script( 'waitlistize-admin-read', plugins_url( 'assets/js/admin-read.js', WAITLISTIZE_FILE ), array( 'wp-i18n' ), WAITLISTIZE_VERSION, true );
		wp_set_script_translations( 'waitlistize-admin-read', 'waitlistize' );
		wp_localize_script(
			'waitlistize-admin-read',
			'WaitlistizeAdminRead',
			array(
				'url'   => rest_url( 'waitlistize/v1/admin/' ),
				'nonce' => wp_create_nonce( 'wp_rest' ),
			)
		);
	}

	public function overview(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}
		echo '<div class="wrap waitlistize-settings"><h1>' . esc_html__( 'Overview', 'waitlistize' ) . '</h1>';
		$this->diagnostics();
		echo '<p><a class="button" href="' . esc_url( admin_url( 'admin.php?page=waitlistize-settings' ) ) . '">' . esc_html__( 'Settings', 'waitlistize' ) . '</a></p></div>';
	}

	public function diagnostics(): void {
		echo '<section class="waitlistize-card waitlistize-diagnostics"><h2>' . esc_html__( 'Connection diagnostics', 'waitlistize' ) . '</h2><p class="waitlistize-read-status" role="status" aria-live="polite"></p><dl>';
		foreach ( array(
			'connection' => __( 'Connection status', 'waitlistize' ),
			'account'    => __( 'Approved account', 'waitlistize' ),
			'api'        => __( 'API connection', 'waitlistize' ),
			'success'    => __( 'Last successful connection', 'waitlistize' ),
			'plan'       => __( 'Subscription plan', 'waitlistize' ),
			'single'     => __( 'Active single services', 'waitlistize' ),
			'group'      => __( 'Active group services', 'waitlistize' ),
		) as $key => $label ) {
			echo '<dt>' . esc_html( $label ) . '</dt><dd data-diagnostic="' . esc_attr( $key ) . '">—</dd>';
		}
		echo '<dt>' . esc_html__( 'Plugin version', 'waitlistize' ) . '</dt><dd>' . esc_html( WAITLISTIZE_VERSION ) . '</dd><dt>WordPress / PHP</dt><dd>' . esc_html( get_bloginfo( 'version' ) . ' / ' . PHP_VERSION ) . '</dd></dl><p>' . esc_html__( 'Service information is read fresh without a persistent service cache. Counts cover the public service catalog. Subscription details and inactive services are not supplied by this API.', 'waitlistize' ) . '</p><button type="button" class="button waitlistize-refresh-services">' . esc_html__( 'Refresh service data', 'waitlistize' ) . '</button><p><time class="waitlistize-refreshed"></time></p></section>';
	}

	public function bookings(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			return;
		}
		?>
		<div class="wrap waitlistize-bookings">
			<h1><?php esc_html_e( 'Bookings', 'waitlistize' ); ?></h1>
			<p><?php esc_html_e( 'Read-only records for the entire connected account, regardless of booking source. Active waitlist records follow the native Waitlistize list. Changes require signing in to Waitlistize.', 'waitlistize' ); ?></p>
			<form class="waitlistize-booking-filters">
				<label><?php esc_html_e( 'From date', 'waitlistize' ); ?> <input type="date" name="date_from"></label>
				<label><?php esc_html_e( 'To date', 'waitlistize' ); ?> <input type="date" name="date_to"></label>
				<label><?php esc_html_e( 'Service ID', 'waitlistize' ); ?> <input type="number" name="service_id" min="1" max="2147483647"></label>
				<label><?php esc_html_e( 'Status', 'waitlistize' ); ?> <select name="status">
					<option value=""><?php esc_html_e( 'All', 'waitlistize' ); ?></option>
					<?php
					foreach ( array(
						'pending'               => __( 'Pending', 'waitlistize' ),
						'confirmed'             => __( 'Confirmed', 'waitlistize' ),
						'cancelled'             => __( 'Cancelled', 'waitlistize' ),
						'cancelled_by_customer' => __( 'Cancelled by customer', 'waitlistize' ),
						'completed'             => __( 'Completed', 'waitlistize' ),
						'no_show'               => __( 'No show', 'waitlistize' ),
						'waitlisted'            => __( 'Waitlisted', 'waitlistize' ),
					) as $status => $label ) {
						echo '<option value="' . esc_attr( $status ) . '">' . esc_html( $label ) . '</option>';
					}
					?>
				</select></label>
				<label><input type="checkbox" name="show_past" value="1"> <?php esc_html_e( 'Include past records', 'waitlistize' ); ?></label>
				<button class="button button-primary" type="submit"><?php esc_html_e( 'Apply filters', 'waitlistize' ); ?></button>
			</form>
			<p class="waitlistize-read-status" role="status" aria-live="polite"></p>
			<p class="waitlistize-booking-summary"></p>
			<div class="waitlistize-table-scroll" tabindex="0" role="region" aria-label="<?php esc_attr_e( 'Bookings', 'waitlistize' ); ?>">
				<table class="widefat striped"><caption><?php esc_html_e( 'Bookings in the account timezone', 'waitlistize' ); ?></caption>
					<thead><tr>
						<?php foreach ( array( __( 'Time', 'waitlistize' ), __( 'Service', 'waitlistize' ), __( 'Type', 'waitlistize' ), __( 'Customer name', 'waitlistize' ), __( 'Status', 'waitlistize' ), __( 'Open in Waitlistize', 'waitlistize' ) ) as $label ) : ?>
						<th scope="col"><?php echo esc_html( $label ); ?></th>
						<?php endforeach; ?>
					</tr></thead><tbody></tbody>
				</table>
			</div>
			<p class="waitlistize-booking-pagination">
				<button type="button" class="button waitlistize-previous" disabled><?php esc_html_e( 'Previous', 'waitlistize' ); ?></button>
				<button type="button" class="button waitlistize-next" disabled><?php esc_html_e( 'Next', 'waitlistize' ); ?></button>
			</p>
			<noscript><?php esc_html_e( 'Enable JavaScript to read bookings.', 'waitlistize' ); ?></noscript>
		</div>
		<?php
	}
}
