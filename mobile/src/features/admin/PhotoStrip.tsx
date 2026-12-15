import Feather from '@expo/vector-icons/Feather';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { AppText } from '@/components/AppText';
import { colors, radius } from '@/theme/tokens';

import { useAdminWrites } from './api';
import { deletePhoto, pickPhoto, uploadPhoto } from './media';
import { adminStyles, showFailure } from './ui';

const MAX = 8;

/** A venue's uploaded photos: add, remove, and choose which one is the cover. */
export function PhotoStrip({ venueId, urls }: { venueId: string; urls: string[] }) {
  const { t } = useTranslation();
  const { setVenuePhotos } = useAdminWrites();
  const [busy, setBusy] = useState(false);
  const failed = showFailure(t('admin.uploadFailed'));

  const add = async () => {
    try {
      const picked = await pickPhoto();
      if (!picked) return;
      setBusy(true);
      const url = await uploadPhoto(venueId, picked);
      await setVenuePhotos(venueId, [...urls, url]);
    } catch (e) {
      failed(e);
    } finally {
      setBusy(false);
    }
  };
  const remove = (url: string) =>
    Alert.alert(t('admin.removePhotoTitle'), t('admin.removePhotoBody'), [
      { text: t('common.close'), style: 'cancel' },
      {
        text: t('admin.remove'),
        style: 'destructive',
        onPress: () => {
          setBusy(true);
          setVenuePhotos(venueId, urls.filter((u) => u !== url))
            .then(() => deletePhoto(url))
            .catch(failed)
            .finally(() => setBusy(false));
        },
      },
    ]);
  const makeCover = (url: string) => {
    setBusy(true);
    setVenuePhotos(venueId, [url, ...urls.filter((u) => u !== url)]).catch(failed).finally(() => setBusy(false));
  };

  return (
    <View style={adminStyles.card}>
      <AppText variant="bodyLg" weight="bold">
        {t('admin.photos')}
      </AppText>
      <AppText variant="body" color={colors.muted}>
        {t('admin.photosHint')}
      </AppText>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {urls.map((url, i) => (
          <View key={url} style={styles.item}>
            <Image source={{ uri: url }} style={styles.photo} contentFit="cover" />
            <Pressable onPress={() => remove(url)} disabled={busy} accessibilityRole="button" accessibilityLabel={t('admin.remove')} style={styles.x}>
              <Feather name="x" size={16} color={colors.white} />
            </Pressable>
            {i === 0 ? (
              <View style={styles.cover}>
                <AppText variant="caption" weight="bold" color={colors.white}>
                  {t('admin.cover')}
                </AppText>
              </View>
            ) : (
              <Pressable onPress={() => makeCover(url)} disabled={busy} accessibilityRole="button" style={styles.cover}>
                <AppText variant="caption" weight="bold" color={colors.white}>
                  {t('admin.makeCover')}
                </AppText>
              </Pressable>
            )}
          </View>
        ))}
        {urls.length < MAX ? (
          <Pressable onPress={() => void add()} disabled={busy} accessibilityRole="button" accessibilityLabel={t('admin.addPhoto')} style={[styles.photo, styles.add]}>
            <Feather name={busy ? 'loader' : 'plus'} size={24} color={colors.primary} />
            <AppText variant="caption" weight="bold" color={colors.primary}>
              {t('admin.addPhoto')}
            </AppText>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: 10, paddingTop: 8 },
  item: { width: 132 },
  photo: { width: 132, height: 92, borderRadius: radius.lg, backgroundColor: colors.line },
  add: { alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.primary, backgroundColor: colors.primary50 },
  x: { position: 'absolute', top: 6, right: 6, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(15,23,42,0.7)', alignItems: 'center', justifyContent: 'center' },
  cover: { position: 'absolute', left: 6, bottom: 6, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.md, backgroundColor: 'rgba(15,23,42,0.7)' },
});
