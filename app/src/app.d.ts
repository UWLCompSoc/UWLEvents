// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {}

	// Shape Detection API (Chrome, Edge, Android). Safari and Firefox fall back to jsQR.
	interface DetectedBarcode {
		rawValue: string;
	}
	interface BarcodeDetector {
		detect(source: CanvasImageSource): Promise<DetectedBarcode[]>;
	}
	// eslint-disable-next-line no-var
	var BarcodeDetector:
		| { new (opts?: { formats: string[] }): BarcodeDetector; getSupportedFormats(): Promise<string[]> }
		| undefined;
}

export {};
