<?php
/**
 * Site-local administration menu.
 *
 * @package Waitlistize
 */
namespace Waitlistize\Admin;

final class Menu {
	public function register(): void {
		$read = new ReadPage();
		$page = new SettingsPage();
		add_menu_page( 'WAITLISTIZE', 'WAITLISTIZE', 'manage_options', 'waitlistize', array( $read, 'overview' ), 'dashicons-calendar-alt' );
		add_submenu_page( 'waitlistize', __( 'Overview', 'waitlistize' ), __( 'Overview', 'waitlistize' ), 'manage_options', 'waitlistize', array( $read, 'overview' ) );
		add_submenu_page( 'waitlistize', __( 'Bookings', 'waitlistize' ), __( 'Bookings', 'waitlistize' ), 'manage_options', 'waitlistize-bookings', array( $read, 'bookings' ) );
		$services = new ServicesPage();
		add_submenu_page( 'waitlistize', __( 'Services and embeds', 'waitlistize' ), __( 'Services and embeds', 'waitlistize' ), 'manage_options', 'waitlistize-services', array( $services, 'render' ) );
		add_submenu_page( 'waitlistize', __( 'Settings', 'waitlistize' ), __( 'Settings', 'waitlistize' ), 'manage_options', 'waitlistize-settings', array( $page, 'render' ) );
		add_action( 'admin_enqueue_scripts', array( $services, 'assets' ) );
		add_action( 'admin_enqueue_scripts', array( $page, 'assets' ) );
		add_action( 'admin_enqueue_scripts', array( $read, 'assets' ) );
	}
}
