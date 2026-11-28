'use strict';

const { validateImageContent } = require('../../src/middleware/uploadValidation');

function run(file) {
  const req = { file };
  let error;
  validateImageContent(req, {}, (err) => { error = err; });
  return { req, error };
}

describe('image upload content validation', () => {
  test('accepts a JPEG based on its bytes and matching MIME type', () => {
    const { req, error } = run({ buffer: Buffer.from([0xff, 0xd8, 0xff, 0xdb]), mimetype: 'image/jpeg' });
    expect(error).toBeUndefined();
    expect(req.detectedImage.format).toBe('jpg');
  });

  test('accepts PNG and WebP signatures', () => {
    const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0]);
    const webp = Buffer.from('RIFF0000WEBP', 'ascii');
    expect(run({ buffer: png, mimetype: 'image/png' }).error).toBeUndefined();
    expect(run({ buffer: webp, mimetype: 'image/webp' }).error).toBeUndefined();
  });

  test('rejects mismatched MIME types, invalid bytes and missing files', () => {
    expect(run({ buffer: Buffer.from([0xff, 0xd8, 0xff]), mimetype: 'image/png' }).error.code).toBe('INVALID_IMAGE');
    expect(run({ buffer: Buffer.from('not an image'), mimetype: 'image/jpeg' }).error.code).toBe('INVALID_IMAGE');
    expect(run(null).error.code).toBe('IMAGE_REQUIRED');
  });
});
