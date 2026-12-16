import test from 'node:test';
import assert from 'node:assert/strict';
import { createQrRequester } from './qr-request.js';

test('a QR request reconnects only when WhatsApp is disconnected', async () => {
  const io = {};
  let connectCalls = 0;
  const requestQr = createQrRequester({
    getStatus: () => 'disconnected',
    getQr: () => null,
    connect: async (requestedIo) => {
      assert.equal(requestedIo, io);
      connectCalls += 1;
    },
  });

  assert.deepEqual(await requestQr(io), { alreadyAvailable: false });
  assert.equal(connectCalls, 1);
});

test('a QR request returns an existing QR without opening another connection', async () => {
  const qr = 'data:image/png;base64,qr';
  let connectCalls = 0;
  const requestQr = createQrRequester({
    getStatus: () => 'qr',
    getQr: () => qr,
    connect: async () => {
      connectCalls += 1;
    },
  });

  assert.deepEqual(await requestQr({}), { alreadyAvailable: true });
  assert.equal(connectCalls, 0);
});

test('a QR request does not interrupt connected or connecting sessions', async () => {
  for (const status of ['connected', 'connecting']) {
    let connectCalls = 0;
    const requestQr = createQrRequester({
      getStatus: () => status,
      getQr: () => null,
      connect: async () => {
        connectCalls += 1;
      },
    });

    await assert.rejects(requestQr({}), Error);
    assert.equal(connectCalls, 0);
  }
});
