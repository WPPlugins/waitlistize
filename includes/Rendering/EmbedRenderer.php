<?php
/**
 * Shared dynamic block/shortcode renderer. Native booking is added only with an approved, compatible connection.
 *
 * @package Waitlistize
 */
namespace Waitlistize\Rendering;

use Waitlistize\Api\Services;

final class EmbedRenderer {
	public function shortcode( array|string $attributes = array() ): string {
		$parsed = Attributes::shortcode( is_array( $attributes ) ? $attributes : array() );
		return is_wp_error( $parsed ) ? $this->notice() : $this->shell( $parsed['kind'], $parsed['attributes'] );
	}

	public function notice(): string {
		return '<div class="waitlistize-embed waitlistize-notice"><p>' . esc_html( Services::error()->get_error_message() ) . '</p></div>';
	}

	/** Cache-safe shell: no API reads, expiring tickets or connection checks during page rendering. */
	public function shell( string $kind, array $input ): string {
		$attributes = Attributes::validate( $kind, $input );
		if ( is_wp_error( $attributes ) ) {
			return $this->notice();
		}
		$payload = wp_json_encode(
			array(
				'kind'       => $kind,
				'attributes' => $attributes,
			)
		);
		// phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- HMAC-signed public display configuration, not executable code.
		$encoded   = rtrim( strtr( base64_encode( $payload ), '+/', '-_' ), '=' );
		$signature = hash_hmac( 'sha256', $encoded, wp_salt( 'auth' ) . ':' . get_current_blog_id() );
		wp_enqueue_script( 'waitlistize-embeds-public' );
		wp_enqueue_style( 'waitlistize-embeds' );
		wp_enqueue_style( 'waitlistize-booking' );
		return '<div class="waitlistize-public-embed" data-endpoint="' . esc_url( rest_url( 'waitlistize/v1/public-embed' ) ) . '" data-config="' . esc_attr( $encoded . '.' . $signature ) . '"><p role="status" class="waitlistize-embed-loading">' . esc_html__( 'Loading…', 'waitlistize' ) . '</p></div>';
	}

	public function render( string $kind, array $input ): string {
		$attributes = Attributes::validate( $kind, $input );
		if ( is_wp_error( $attributes ) ) {
			return $this->notice();
		}
		$api = new Services();
		if ( $attributes['connectionAccountId'] <= 0 || $api->account_id() !== $attributes['connectionAccountId'] ) {
			return $this->notice();
		}
		wp_enqueue_style( 'waitlistize-embeds' );
		if ( 'booking' === $kind ) {
			$service = isset( $attributes['serviceSlug'] ) ? $api->by_slug( $attributes['connectionAccountId'], $attributes['serviceSlug'], $attributes['locale'] ) : $api->detail( $attributes['connectionAccountId'], $attributes['serviceId'], $attributes['locale'] );
			if ( is_wp_error( $service ) ) {
				return $this->notice();
			}
			$html = $this->card( $service, $attributes );
		} else {
			$items      = array();
			$item_count = 0;
			for ( $page = 1; $page <= 20 && $item_count < $attributes['pageSize']; ++$page ) {
				$catalog = $api->catalog( $attributes['connectionAccountId'], $page, 100, $attributes['locale'] );
				if ( is_wp_error( $catalog ) ) {
					return $this->notice();
				}
				foreach ( $catalog['data'] as $service ) {
					if ( 'all' !== $attributes['typeFilter'] && $attributes['typeFilter'] !== $service['type'] ) {
						continue;
					}
					if ( 'service' === $attributes['styleSource'] ) {
						$service = $api->detail( $attributes['connectionAccountId'], $service['id'], $attributes['locale'] );
						if ( is_wp_error( $service ) ) {
							return $this->notice();
						}
					}
					$items[] = $this->card( $service, $attributes );
					++$item_count;
					if ( count( $items ) >= $attributes['pageSize'] ) {
						break;
					}
				}
				if ( $page >= $catalog['meta']['last_page'] ) {
					break;
				}
			}
			if ( $page > 20 && count( $items ) < $attributes['pageSize'] ) {
				return $this->notice();
			}
			$html = '<div class="waitlistize-catalog waitlistize-' . esc_attr( $attributes['layout'] ) . '">' . implode( '', $items ) . '</div>';
			if ( ! $items ) {
				$html .= '<p>' . esc_html__( 'No services to display.', 'waitlistize' ) . '</p>';
			}
		}
		if ( ! str_contains( $html, 'data-embed=' ) ) {
			$html .= '<p class="waitlistize-display-only">' . esc_html__( 'Service information only. Booking is not available in this embed yet.', 'waitlistize' ) . '</p>';
		}
		return '<section class="waitlistize-embed">' . $html . '</section>';
	}

	private function card( array $service, array $attributes ): string {
		$color = 'service' === $attributes['styleSource'] ? sanitize_hex_color( $service['accent_color'] ) : '';
		$html  = '<article class="waitlistize-service"' . ( $color ? ' style="--waitlistize-accent:' . esc_attr( $color ) . '"' : '' ) . '>';
		if ( $attributes['showTitle'] ?? true ) {
			$html .= '<h3>' . esc_html( $service['name'] ) . '</h3>';
		}
		if ( $attributes['showDescription'] && '' !== $service['description'] ) {
			$html .= '<p class="waitlistize-description">' . esc_html( $service['description'] ) . '</p>';
		}
		if ( $attributes['showPrice'] && '' !== $service['public_price_amount'] ) {
			$html .= '<p class="waitlistize-price">' . esc_html( trim( $service['public_price_amount'] . ' ' . $service['public_price_currency'] ) ) . '</p>';
		}
		return $html . ( new BookingWidget() )->render( $service, $attributes ) . '</article>';
	}
}
