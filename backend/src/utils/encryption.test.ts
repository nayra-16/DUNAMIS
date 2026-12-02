import { describe, expect, it } from 'vitest';
import {
  encryptData,
  decryptData,
  createHmacSignature,
  verifyHmacSignature,
  constantTimeEqual,
} from './encryption';

describe('cryptographic helpers', () => {
  it('encrypts and decrypts data with AES-256-GCM', () => {
    const encrypted = encryptData('dunamis-sensitive-value', 'test-secret-key');

    expect(encrypted).not.toContain('dunamis-sensitive-value');
    expect(decryptData(encrypted, 'test-secret-key')).toBe(
      'dunamis-sensitive-value'
    );
  });

  it('rejects decryption with the wrong key', () => {
    const encrypted = encryptData('secret', 'correct-key');

    expect(() => decryptData(encrypted, 'wrong-key')).toThrow();
  });

  it('creates and verifies HMAC signatures', () => {
    const signature = createHmacSignature('order-123', 'signing-secret');

    expect(verifyHmacSignature('order-123', signature, 'signing-secret')).toBe(true);
    expect(verifyHmacSignature('order-124', signature, 'signing-secret')).toBe(false);
  });

  it('compares strings without length leakage', () => {
    expect(constantTimeEqual('abc', 'abc')).toBe(true);
    expect(constantTimeEqual('abc', 'abd')).toBe(false);
  });
});
