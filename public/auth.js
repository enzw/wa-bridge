(function () {
  var authIntro = document.getElementById('auth-intro');
  var loginForm = document.getElementById('login-form');
  var loginPanel = document.getElementById('login-panel');
  var bridgePanel = document.getElementById('bridge-panel');
  var pinInput = document.getElementById('pin-input');
  var loginError = document.getElementById('login-error');
  var status = document.getElementById('status');
  var requestQrButton = document.getElementById('request-qr-button');
  var qr = document.getElementById('qr');
  var pairingPanel = document.getElementById('pairing-panel');
  var pairingStatus = document.getElementById('pairing-status');
  var pairingQr = document.getElementById('pairing-qr');
  var pairingRequestQrButton = document.getElementById('pairing-request-qr-button');
  var pairingContinueButton = document.getElementById('pairing-continue-button');
  var logoutButton = document.getElementById('logout-button');
  var socket = null;
  var whatsappStatus = 'connecting';
  var pairingMode = false;

  function request(method, url, body, callback) {
    var xhr = new XMLHttpRequest();
    xhr.open(method, url, true);
    xhr.setRequestHeader('Accept', 'application/json');

    if (body) {
      xhr.setRequestHeader('Content-Type', 'application/json');
    }

    xhr.onreadystatechange = function () {
      if (xhr.readyState !== 4) return;

      var response = {};
      try {
        response = xhr.responseText ? JSON.parse(xhr.responseText) : {};
      } catch (error) {
        callback(new Error('Respons server tidak valid.'));
        return;
      }

      callback(null, response, xhr.status);
    };

    xhr.onerror = function () {
      callback(new Error('Server tidak dapat dijangkau.'));
    };

    xhr.send(body ? JSON.stringify(body) : null);
  }

  function showPairing() {
    pairingMode = true;
    loginPanel.style.display = 'block';
    bridgePanel.style.display = 'none';
    authIntro.style.display = 'none';
    loginForm.style.display = 'none';
    pairingPanel.style.display = 'block';
  }

  function showBridge() {
    pairingMode = false;
    loginPanel.style.display = 'none';
    bridgePanel.style.display = 'block';
    pairingPanel.style.display = 'none';
    if (pairingStatus.textContent) {
      status.textContent = pairingStatus.textContent;
    }
    requestQrButton.hidden =
      whatsappStatus !== 'connected' && whatsappStatus !== 'disconnected';
    requestQrButton.textContent =
      whatsappStatus === 'connected' ? 'Tautkan ulang WhatsApp' : 'Minta QR';
    requestQrButton.disabled = false;
    pairingRequestQrButton.hidden = true;
  }

  function requestQr(button, statusElement, shouldRelink) {
    if (!socket || button.disabled) return;

    button.disabled = true;
    statusElement.textContent = shouldRelink
      ? 'Menyiapkan QR baru...'
      : 'Meminta QR Code WhatsApp...';

    socket.timeout(60000).emit(
      'wa:request-qr',
      { relink: shouldRelink },
      function (error, response) {
        if (error || !response || !response.ok) {
          if (error) {
            statusElement.textContent =
              'Permintaan QR gagal. Periksa koneksi, lalu coba lagi.';
          } else {
            statusElement.textContent =
              (response && response.error) || 'Permintaan QR gagal. Coba lagi.';
          }
          button.disabled = false;
          return;
        }

        if (response.alreadyAvailable) {
          statusElement.textContent = 'QR Code siap dipindai.';
        }
      }
    );
  }

  function showLogin(message) {
    pairingMode = false;
    loginPanel.style.display = 'block';
    bridgePanel.style.display = 'none';
    authIntro.style.display = 'block';
    loginForm.style.display = 'block';
    pairingPanel.style.display = 'none';
    loginError.textContent = message || '';
    pairingStatus.textContent = '';
    pinInput.value = '';
    whatsappStatus = 'connecting';
    requestQrButton.hidden = true;
    pairingRequestQrButton.hidden = true;
    qr.removeAttribute('src');
    qr.style.display = 'none';
    pairingQr.removeAttribute('src');
    pairingQr.style.display = 'none';
    if (socket) {
      window.WABridgeChat.clear();
      socket.disconnect();
      socket = null;
    } else {
      window.WABridgeChat.clear();
    }
  }

  function connectBridge(showPairingPage) {
    if (socket) return;

    if (showPairingPage) {
      showPairing();
      pairingStatus.textContent = 'Menghubungkan ke WhatsApp...';
    } else {
      showBridge();
      status.textContent = 'Menghubungkan ke server...';
    }

    socket = io();

    socket.on('wa:status', function (data) {
      whatsappStatus = data.status;
      if (pairingMode) {
        pairingStatus.textContent = data.message;
        pairingRequestQrButton.hidden = data.status !== 'disconnected';
        pairingRequestQrButton.disabled = false;
        if (data.status === 'connected') {
          pairingMode = false;
          showBridge();
        }
      } else {
        status.textContent = data.message;
        requestQrButton.hidden =
          data.status !== 'connected' && data.status !== 'disconnected';
        requestQrButton.textContent =
          data.status === 'connected' ? 'Tautkan ulang WhatsApp' : 'Minta QR';
        requestQrButton.disabled = false;
      }
    });

    socket.on('wa:qr', function (image) {
      if (image) {
        if (pairingMode) {
          pairingQr.src = image;
          pairingQr.style.display = 'block';
        } else {
          qr.src = image;
          qr.style.display = 'block';
        }
      } else {
        qr.removeAttribute('src');
        qr.style.display = 'none';
        pairingQr.removeAttribute('src');
        pairingQr.style.display = 'none';
      }
    });

    window.WABridgeChat.initialize(socket);

    socket.on('connect_error', function () {
      request('GET', '/api/auth/session', null, function (error, response) {
        if (!error && !response.authenticated) {
          showLogin('Sesi berakhir. Silakan masuk kembali.');
        } else if (pairingMode) {
          pairingStatus.textContent =
            'Koneksi realtime gagal. Periksa jaringan, lalu coba lagi.';
        } else {
          status.textContent = 'Koneksi realtime gagal. Periksa jaringan.';
        }
      });
    });
  }

  loginForm.addEventListener('submit', function (event) {
    event.preventDefault();
    loginError.textContent = '';

    request('POST', '/api/auth/login', { pin: pinInput.value }, function (error, response, statusCode) {
      if (error) {
        loginError.textContent = error.message;
        return;
      }

      if (statusCode !== 200 || !response.authenticated) {
        loginError.textContent = response.error || 'Login gagal.';
        return;
      }

      pinInput.value = '';
      connectBridge(true);
    });
  });

  requestQrButton.addEventListener('click', function () {
    if (!socket || requestQrButton.disabled) return;

    var shouldRelink = whatsappStatus === 'connected';
    if (
      shouldRelink &&
      !window.confirm(
        'Sesi WhatsApp saat ini akan diputus agar QR baru dapat dipindai. Lanjutkan?'
      )
    ) {
      return;
    }

    if (shouldRelink) {
      showPairing();
      requestQr(pairingRequestQrButton, pairingStatus, true);
    } else {
      requestQr(requestQrButton, status, false);
    }
  });

  pairingRequestQrButton.addEventListener('click', function () {
    requestQr(pairingRequestQrButton, pairingStatus, false);
  });

  pairingContinueButton.addEventListener('click', function () {
    if (socket) showBridge();
  });

  logoutButton.addEventListener('click', function () {
    logoutButton.disabled = true;
    request('POST', '/api/auth/logout', {}, function (error, response, statusCode) {
      logoutButton.disabled = false;
      if (error || statusCode !== 200 || response.authenticated !== false) {
        status.textContent = 'Logout gagal. Periksa jaringan, lalu coba lagi.';
        return;
      }

      if (socket) {
        socket.disconnect();
        socket = null;
      }
      qr.removeAttribute('src');
      qr.style.display = 'none';
      showLogin('');
    });
  });

  request('GET', '/api/auth/session', null, function (error, response) {
    if (!error && response.authenticated) {
      connectBridge();
    } else {
      showLogin('');
    }
  });
}());
