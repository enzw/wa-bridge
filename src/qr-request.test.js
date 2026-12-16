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
    relink: async () => {},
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
    relink: async () => {},
  });

  assert.deepEqual(await requestQr({}), { alreadyAvailable: true });
  assert.equal(connectCalls, 0);
});

test('a connected WhatsApp session only relinks on an explicit request', async () => {
  let relinkCalls = 0;
  const requestQr = createQrRequester({
    getStatus: () => 'connected',
    getQr: () => null,
    connect: async () => {},
    relink: async () => {
      relinkCalls += 1;
    },
  });

  await assert.rejects(requestQr({}), /WhatsApp sudah terhubung/);
  assert.deepEqual(await requestQr({}, true), { alreadyAvailable: false });
  assert.equal(relinkCalls, 1);
});

test('a relink request cannot replace a disconnected or connecting session', async () => {
  for (const status of ['disconnected', 'connecting']) {
    let connectCalls = 0;
    const requestQr = createQrRequester({
      getStatus: () => status,
      getQr: () => null,
      connect: async () => {
        connectCalls += 1;
      },
      relink: async () => {
        connectCalls += 1;
      },
    });

    await assert.rejects(requestQr({}, true), /harus terhubung/);
    assert.equal(connectCalls, 0);
  }
});
