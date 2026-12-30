<?php
/**
 * Plugin Name: WAITLISTIZE
 * Plugin URI: https://waitlistize.com
 * Description: Native Waitlistize booking widgets and read-only administration with explicit account approval.
 * Version: 0.2.2
 * Requires at least: 6.5
 * Requires PHP: 8.2
 * Author: Waitlistize
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: waitlistize
 *
 * @package Waitlistize
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'WAITLISTIZE_VERSION', '0.2.2' );
define( 'WAITLISTIZE_FILE', __FILE__ );

spl_autoload_register(
	static function ( string $class_name ): void {
		$prefix = 'Waitlistize\\';
		if ( str_starts_with( $class_name, $prefix ) ) {
			$path = __DIR__ . '/includes/' . str_replace( '\\', '/', substr( $class_name, strlen( $prefix ) ) ) . '.php';
			if ( is_file( $path ) ) {
				require_once $path;
			}
		}
	}
);

register_activation_hook( __FILE__, array( Waitlistize\Plugin::class, 'activate' ) );
register_deactivation_hook( __FILE__, array( Waitlistize\Plugin::class, 'deactivate' ) );
add_action( 'plugins_loaded', array( Waitlistize\Plugin::class, 'boot' ) );
