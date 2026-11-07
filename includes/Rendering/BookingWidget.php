<?php
/**
 * One native component shared by both blocks and shortcodes.
 *
 * @package Waitlistize
 */
namespace Waitlistize\Rendering;

use Waitlistize\Api\PublicBooking;
use Waitlistize\Auth\ConnectionManager;
use Waitlistize\Rest\BookingTicket;

final class BookingWidget {
	public function render( array $service, array $attributes ): string {
		if ( ! in_array( $service['type'], array( 'single', 'group' ), true ) ) {
			return '';
		}
		$state = ( new PublicBooking() )->context();
		if ( is_wp_error( $state ) || array_diff( explode( ' ', ConnectionManager::BOOKING_SCOPE ), explode( ' ', $state['scope'] ?? '' ) ) ) {
			return '';
		}
		$binding = array(
			'kind'       => 'embed',
			'account'    => $state['account_id'],
			'connection' => $state['connection_id'],
			'service'    => $service['id'],
			'selector'   => $attributes['resourceSelector'] ?? 'optional',
			'locale'     => $attributes['locale'],
			'expires'    => time() + DAY_IN_SECONDS,
		);
		wp_enqueue_script( 'waitlistize-booking' );
		wp_enqueue_style( 'waitlistize-booking' );
		return '<div class="waitlistize-booking" data-endpoint="' . esc_url( rest_url( 'waitlistize/v1/public-booking' ) ) . '" data-embed="' . esc_attr( BookingTicket::issue( $binding ) ) . '"><div class="waitlistize-booking-view"></div><p class="waitlistize-booking-status" role="status" aria-live="polite"></p><noscript>' . esc_html__( 'Enable JavaScript to book.', 'waitlistize' ) . '</noscript></div>';
	}
}
