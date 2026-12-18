// Profile and team pictures: checked, centre-cropped to a square and turned into WebP in the browser,
// then uploaded to Supabase Storage (avatars/<user id>/… and team-logos/<team id>/…).
import { supabase } from '$lib/supabase';

function must<T>(r: { data: T | null; error: { message: string } | null }): T {
	if (r.error) throw new Error(r.error.message);
	return r.data as T;
}

export type PhotoBucket = 'avatars' | 'team-logos';
export const PHOTO_TYPES = 'image/jpeg,image/png,image/webp';
export const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

export function photoUrl(bucket: PhotoBucket, path: string | null | undefined): string | null {
	if (!path) return null;
	return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

/** Returns a message if the file can't be used, otherwise null. */
export function photoProblem(file: File): string | null {
	if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return 'Use a JPG, PNG or WebP picture.';
	if (file.size > PHOTO_MAX_BYTES) return 'That picture is over 2 MB. Try a smaller one.';
	return null;
}

/** Centre-crops to a square, at most `size` pixels across. */
export async function squarePhoto(file: File, size = 384): Promise<{ blob: Blob; ext: 'webp' | 'png' }> {
	const bmp = await createImageBitmap(file);
	const s = Math.min(bmp.width, bmp.height);
	const out = Math.min(size, s);
	const c = document.createElement('canvas');
	c.width = c.height = out;
	c.getContext('2d')!.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, out, out);
	bmp.close?.();
	const blob = await new Promise<Blob>((res, rej) =>
		c.toBlob((b) => (b ? res(b) : rej(new Error('Could not read that picture'))), 'image/webp', 0.86));
	// Browsers that can't encode WebP fall back to PNG.
	return { blob, ext: blob.type === 'image/webp' ? 'webp' : 'png' };
}

async function upload(bucket: PhotoBucket, folder: string, file: File): Promise<string> {
	const { blob, ext } = await squarePhoto(file);
	const path = `${folder}/${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.${ext}`;
	must(await supabase.storage.from(bucket).upload(path, blob, { contentType: blob.type, upsert: false }));
	return path;
}

async function removeFile(bucket: PhotoBucket, path: string | null) {
	if (path) await supabase.storage.from(bucket).remove([path]);
}

/** Uploads a new profile picture and returns its path. */
export async function setMyAvatar(userId: string, file: File): Promise<string> {
	const path = await upload('avatars', userId, file);
	const old = must(await supabase.rpc('set_my_avatar', { p_path: path })) as string | null;
	await removeFile('avatars', old);
	return path;
}
export async function clearMyAvatar() {
	const old = must(await supabase.rpc('set_my_avatar', { p_path: null })) as string | null;
	await removeFile('avatars', old);
}

/** Uploads a new team picture (team leader only) and returns its path. */
export async function setTeamLogo(teamId: string, file: File): Promise<string> {
	const path = await upload('team-logos', teamId, file);
	const old = must(await supabase.rpc('set_team_logo', { p_team: teamId, p_path: path })) as string | null;
	await removeFile('team-logos', old);
	return path;
}
/** The team leader or an organiser removes the team picture. */
export async function clearTeamLogo(teamId: string) {
	const old = must(await supabase.rpc('set_team_logo', { p_team: teamId, p_path: null })) as string | null;
	await removeFile('team-logos', old);
}
/** An organiser removes someone's profile picture. */
export async function removePersonAvatar(userId: string) {
	const old = must(await supabase.rpc('remove_person_avatar', { p_user: userId })) as string | null;
	await removeFile('avatars', old);
}

/** Only GitHub's own avatar host: the one picture a sign-in provider gives us that we copy. */
export const isGithubAvatar = (url: unknown): url is string =>
	typeof url === 'string' && /^https:\/\/avatars\.githubusercontent\.com\/[^\s]+$/.test(url);

/** Copies a GitHub sign-in's photo into our own storage, as if the person had uploaded it. */
export async function importGithubAvatar(userId: string, url: string): Promise<string> {
	if (!isGithubAvatar(url)) throw new Error('That photo can’t be used');
	const res = await fetch(url);
	if (!res.ok) throw new Error('Could not fetch your GitHub photo');
	const blob = await res.blob();
	const file = new File([blob], 'github', { type: /^image\/(jpeg|png|webp)$/.test(blob.type) ? blob.type : 'image/png' });
	return setMyAvatar(userId, file);
}
