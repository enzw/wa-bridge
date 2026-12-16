export function createQrRequester({ getStatus, getQr, connect, relink }) {
  return async function requestQr(io, shouldRelink = false) {
    const status = getStatus();

    if (shouldRelink) {
      if (status !== 'connected') {
        throw new Error('WhatsApp harus terhubung untuk menautkan ulang.');
      }

      await relink(io);
      return { alreadyAvailable: false };
    }

    if (status === 'connected') {
      throw new Error('WhatsApp sudah terhubung.');
    }

    if (status === 'connecting') {
      throw new Error('WhatsApp sedang mencoba terhubung. Tunggu sebentar.');
    }

    if (status === 'qr') {
      if (getQr()) return { alreadyAvailable: true };
      throw new Error('QR Code belum siap. Tunggu sebentar.');
    }

    if (status !== 'disconnected') {
      throw new Error('Status WhatsApp belum siap untuk meminta QR.');
    }

    await connect(io);
    return { alreadyAvailable: false };
  };
}
