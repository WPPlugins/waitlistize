<?php
/**
 * Cache-independent public embed hydration. A signed, non-expiring display configuration
 * is safe in page HTML; connection and booking capabilities are issued only in fresh REST.
 *
 * @package Waitlistize
 */
namespace Waitlistize\Rest;

use Waitlistize\Rendering\Attributes;
use Waitlistize\Rendering\EmbedRenderer;
use WP_REST_Request;
use WP_REST_Response;

final class PublicEmbedController {
	public function register(): void {
		register_rest_route(
			'waitlistize/v1',
			'/public-embed',
			array(
				'methods'             => 'GET',
				'permission_callback' => '__return_true',
				'callback'            => array( $this, 'show' ),
			)
		);
	}

	public function show( WP_REST_Request $request ): WP_REST_Response {
		$params = $request->get_query_params();
		unset( $params['rest_route'] );
		if ( array_diff_key( $params, array_flip( array( 'config', '_ts' ) ) ) ) {
			return $this->reply( array( 'code' => 'embed_parameters' ), 400 );
		}
		$ticket = $params['config'] ?? null;
		if ( ! is_string( $ticket ) || strlen( $ticket ) > 4096 || ! preg_match( '/\\A([A-Za-z0-9_-]+)\\.([a-f0-9]{64})\\z/', $ticket, $parts ) ) {
			return $this->reply( array( 'code' => 'embed_config' ), 403 );
		}
		$expected = hash_hmac( 'sha256', $parts[1], wp_salt( 'auth' ) . ':' . get_current_blog_id() );
		if ( ! hash_equals( $expected, $parts[2] ) ) {
			return $this->reply( array( 'code' => 'embed_config' ), 403 );
		}
		// Signed JSON only. Credentials and secret tokens never enter the public payload.
		// phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode -- HMAC-verified data transport, not executable code.
		$data  = json_decode( (string) base64_decode( strtr( $parts[1], '-_', '+/' ), true ), true );
		$kind  = $data['kind'] ?? null;
		$input = $data['attributes'] ?? null;
		if ( ! in_array( $kind, array( 'booking', 'services' ), true ) || ! is_array( $input ) || is_wp_error( Attributes::validate( $kind, $input ) ) ) {
			return $this->reply( array( 'code' => 'embed_parameters' ), 400 );
		}
		$renderer = new EmbedRenderer();
		$html     = $renderer->render( $kind, $input );
		if ( str_contains( $html, 'waitlistize-notice' ) ) {
			return $this->reply( array( 'code' => 'embed_unavailable' ), 503 );
		}
		return $this->reply( array( 'html' => $html ) );
	}

	private function reply( array $data, int $status = 200 ): WP_REST_Response {
		return new WP_REST_Response(
			$data,
			$status,
			array(
				'Cache-Control' => 'no-store, no-cache, must-revalidate, private',
				'Pragma'        => 'no-cache',
			)
		);
	}
}
