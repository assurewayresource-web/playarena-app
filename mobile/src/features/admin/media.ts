import * as ImagePicker from 'expo-image-picker';

import { db } from '@/lib/supabase';

const BUCKET = 'venue-media';
const MAX_BYTES = 5 * 1024 * 1024; // the bucket refuses more

export type Picked = { uri: string; mime: string };

/** Opens the phone's photo picker (no permission needed on Android 13+; older ones ask). Null when cancelled. */
export async function pickPhoto(aspect: [number, number] = [16, 9]): Promise<Picked | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect, quality: 0.7 });
  if (result.canceled || !result.assets[0]) return null;
  const a = result.assets[0];
  return { uri: a.uri, mime: a.mimeType === 'image/png' || a.mimeType === 'image/webp' ? a.mimeType : 'image/jpeg' };
}

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

/** Uploads one picked photo under `folder` (e.g. a venue id) and returns its public web address. */
export async function uploadPhoto(folder: string, photo: Picked): Promise<string> {
  const bytes = await (await fetch(photo.uri)).arrayBuffer();
  if (bytes.byteLength > MAX_BYTES) throw new Error('That photo is larger than 5 MB.');
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${EXT[photo.mime]}`;
  const { error } = await db().storage.from(BUCKET).upload(path, bytes, { contentType: photo.mime });
  if (error) throw new Error(error.message);
  return db().storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Deletes the stored file behind a web address made by `uploadPhoto`. Failures are ignored: the photo is already unlisted. */
export async function deletePhoto(url: string): Promise<void> {
  const marker = `/${BUCKET}/`;
  const at = url.indexOf(marker);
  if (at < 0) return;
  await db().storage.from(BUCKET).remove([decodeURIComponent(url.slice(at + marker.length))]).catch(() => undefined);
}
