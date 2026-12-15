import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import type { TFunction } from 'i18next';
import { Alert } from 'react-native';

import Downloads from '../../../modules/downloads';

/** Saves a report to the phone's Downloads, or opens the share sheet where the app can't (Expo Go, iOS, old Android). */
async function deliver(uri: string, name: string, mime: string, t: TFunction) {
  let saved: string | null = null;
  try {
    saved = (await Downloads?.save(uri, name, mime)) ?? null;
  } catch (e) {
    console.warn('Could not save to Downloads', e);
  }
  const share = () => Sharing.shareAsync(uri, { mimeType: mime, dialogTitle: name });
  if (!saved) return share();
  Alert.alert(t('downloads.savedTitle'), t('downloads.savedBody', { name: saved }), [
    { text: t('downloads.share'), onPress: () => void share().catch((e) => console.warn('Share failed', e)) },
    { text: t('downloads.ok') },
  ]);
}

export async function saveCsv(name: string, content: string, t: TFunction) {
  const file = new File(Paths.cache, `${name}.csv`);
  file.create({ overwrite: true });
  file.write(content);
  await deliver(file.uri, `${name}.csv`, 'text/csv', t);
}

export async function savePdfReport(name: string, html: string, t: TFunction) {
  const { uri } = await Print.printToFileAsync({ html });
  await deliver(uri, `${name}.pdf`, 'application/pdf', t);
}
