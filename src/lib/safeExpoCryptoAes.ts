import { requireOptionalNativeModule } from 'expo';

const nativeAes = requireOptionalNativeModule<Record<string, unknown>>('ExpoCryptoAES');

const fallbackAes = {
  EncryptionKey: class {},
  SealedData: class {},
};

export default nativeAes ?? fallbackAes;
