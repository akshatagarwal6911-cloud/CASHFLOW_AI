import { requireOptionalNativeModule } from 'expo';

const nativeCrypto = requireOptionalNativeModule<Record<string, unknown>>('ExpoCrypto');

function fillRandomBytes(target: Uint8Array): Uint8Array {
  const webCrypto = globalThis.crypto;
  if (webCrypto && typeof webCrypto.getRandomValues === 'function') {
    const temp = new Uint8Array(target.length);
    webCrypto.getRandomValues(temp);
    target.set(temp);
    return target;
  }
  for (let i = 0; i < target.length; i++) {
    target[i] = Math.floor(Math.random() * 256);
  }
  return target;
}

function generateFallbackUUID(): string {
  const webCrypto = globalThis.crypto;
  if (webCrypto && typeof webCrypto.randomUUID === 'function') {
    return webCrypto.randomUUID();
  }
  const bytes = fillRandomBytes(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const fallbackExpoCrypto = {
  getRandomValues<T extends ArrayBufferView>(typedArray: T): T {
    const view = new Uint8Array(
      typedArray.buffer,
      typedArray.byteOffset,
      typedArray.byteLength
    );
    fillRandomBytes(view);
    return typedArray;
  },
  getRandomBytes(length: number): Uint8Array {
    return fillRandomBytes(new Uint8Array(length));
  },
  async getRandomBytesAsync(length: number): Promise<Uint8Array> {
    return fillRandomBytes(new Uint8Array(length));
  },
  randomUUID(): string {
    return generateFallbackUUID();
  },
};

export default nativeCrypto ?? fallbackExpoCrypto;
