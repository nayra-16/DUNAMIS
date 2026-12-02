import { describe, expect, it } from 'vitest';
import { getLoggableRequestBody, sanitizeSensitiveValue } from './request-logger';

describe('request logger redaction', () => {
  it('redacts nested authentication and payment fields', () => {
    const result = sanitizeSensitiveValue({
      email: 'client@example.test',
      password: 'secret',
      nested: {
        refreshToken: 'refresh-value',
        cardNumber: '1234567812345678',
        amount: 100,
      },
      items: [{ accessToken: 'access-value' }],
    });

    expect(result).toEqual({
      email: 'client@example.test',
      password: '[REDACTED]',
      nested: {
        refreshToken: '[REDACTED]',
        cardNumber: '[REDACTED]',
        amount: 100,
      },
      items: [{ accessToken: '[REDACTED]' }],
    });
  });

  it('omits raw webhook buffers rather than enumerating or logging their contents', () => {
    const body = Buffer.from(
      '{"name":"transaction.approved","customer":{"email":"client@example.test"}}'
    );

    expect(getLoggableRequestBody(body)).toBe('[RAW BODY OMITTED]');
  });
});
