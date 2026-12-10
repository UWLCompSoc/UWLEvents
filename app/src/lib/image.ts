/** Resize an image in the browser to WebP before upload (keeps Supabase Storage use small). */
export async function resizeImage(file: File, maxW: number, maxH: number, square: boolean): Promise<Blob> {
	const bmp = await createImageBitmap(file);
	let w = bmp.width, h = bmp.height, sx = 0, sy = 0, sw = w, sh = h;
	if (square) {
		const s = Math.min(w, h);
		sx = (w - s) / 2; sy = (h - s) / 2; sw = sh = s; w = h = s;
	}
	const k = Math.min(1, maxW / w, maxH / h);
	const c = document.createElement('canvas');
	c.width = Math.round(w * k);
	c.height = Math.round(h * k);
	c.getContext('2d')!.drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
	return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Could not process that image'))), 'image/webp', 0.86));
}
