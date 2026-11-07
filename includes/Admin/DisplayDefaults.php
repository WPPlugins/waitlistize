<?php
/**
 * Per-site insertion defaults. Never changes block schemas or saved content.
 *
 * @package Waitlistize
 */
namespace Waitlistize\Admin;

use Waitlistize\Api\Services;
use WP_Error;

final class DisplayDefaults {
	public const OPTION = '_waitlistize_display_defaults';

	public static function values(): array {
		$base  = array(
			'locale'           => 'auto',
			'styleSource'      => 'inherit',
			'resourceSelector' => 'hidden',
			'layout'           => 'list',
		);
		$value = get_option( self::OPTION, array() );
		return is_array( $value ) ? array_intersect_key( $value, $base ) + $base : $base;
	}

	public static function store( array $input ): bool|WP_Error {
		if ( ! current_user_can( 'manage_options' ) ) {
			return Services::error( 'rest_forbidden', 403 );
		}
		$allowed = array(
			'locale'           => array( 'auto', 'hu', 'en', 'de' ),
			'styleSource'      => array( 'inherit', 'service' ),
			'resourceSelector' => array( 'hidden', 'optional' ),
			'layout'           => array( 'list', 'grid' ),
		);
		if ( array_keys( $input ) !== array_keys( $allowed ) && ( array_diff_key( $input, $allowed ) || array_diff_key( $allowed, $input ) ) ) {
			return Services::error( 'embed_parameters', 400 );
		}
		foreach ( $allowed as $key => $values ) {
			if ( ! in_array( $input[ $key ], $values, true ) ) {
				return Services::error( 'embed_parameters', 400 );
			}
		}
		update_option( self::OPTION, $input, false );
		return true;
	}

	public function save(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'Administrator permission is required.', 'waitlistize' ), '', array( 'response' => 403 ) );
		}
		check_admin_referer( 'waitlistize_defaults' );
		$input = wp_unslash( $_POST );
		unset( $input['action'], $input['_wpnonce'], $input['_wp_http_referer'], $input['submit'] );
		$result = self::store( $input );
		if ( is_wp_error( $result ) ) {
			wp_die( esc_html( $result->get_error_message() ), '', array( 'response' => 400 ) );
		}
		wp_safe_redirect( admin_url( 'admin.php?page=waitlistize-settings&saved=1' ) );
		exit;
	}

	public function render(): void {
		$value = self::values();
		?>
		<div class="waitlistize-card">
			<h2><?php esc_html_e( 'New block display defaults', 'waitlistize' ); ?></h2>
			<p><?php esc_html_e( 'These defaults apply to new blocks inserted from the block inserter and new page drafts. Existing blocks and shortcodes keep their attributes.', 'waitlistize' ); ?></p>
			<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
				<input type="hidden" name="action" value="waitlistize_defaults">
				<?php
				wp_nonce_field( 'waitlistize_defaults' );
				foreach ( array(
					'locale'           => array(
						__( 'Language', 'waitlistize' ),
						array(
							'auto' => __( 'Account default', 'waitlistize' ),
							'hu'   => 'Magyar',
							'en'   => 'English',
							'de'   => 'Deutsch',
						),
					),
					'styleSource'      => array(
						__( 'Appearance', 'waitlistize' ),
						array(
							'inherit' => __( 'WordPress theme', 'waitlistize' ),
							'service' => __( 'Service accent color', 'waitlistize' ),
						),
					),
					'resourceSelector' => array(
						__( 'Resource selector (display only)', 'waitlistize' ),
						array(
							'hidden'   => __( 'Hidden (backend default resource)', 'waitlistize' ),
							'optional' => __( 'Optional', 'waitlistize' ),
						),
					),
					'layout'           => array(
						__( 'Layout', 'waitlistize' ),
						array(
							'list' => __( 'List', 'waitlistize' ),
							'grid' => __( 'Grid', 'waitlistize' ),
						),
					),
				) as $key => $field ) {
					echo '<p><label>' . esc_html( $field[0] ) . ' <select name="' . esc_attr( $key ) . '">';
					foreach ( $field[1] as $id => $label ) {
						echo '<option value="' . esc_attr( $id ) . '" ' . selected( $value[ $key ], $id, false ) . '>' . esc_html( $label ) . '</option>';
					}
					echo '</select></label></p>';
				}
				submit_button( __( 'Save display defaults', 'waitlistize' ) );
				?>
			</form>
		</div>
		<?php
	}
}
