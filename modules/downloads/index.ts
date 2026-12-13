import { requireOptionalNativeModule } from 'expo';

type Downloads = {
  save(sourceUri: string, fileName: string, mimeType: string): Promise<string | null>;
};

/** null on iOS and in Expo Go, which don't contain this module. */
export default requireOptionalNativeModule<Downloads>('Downloads');
