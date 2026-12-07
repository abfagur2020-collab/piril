/**
 * PirilNativeAuth — Akımlı (Pırıl) Capacitor 7 Native Kimlik Doğrulama Köprüsü
 * Desteklenen eklentiler:
 *  - @capgo/capacitor-social-login (Capacitor.Plugins.SocialLogin)
 *  - @codetrix-studio/capacitor-google-auth (Capacitor.Plugins.GoogleAuth)
 *  - @capacitor-community/apple-sign-in (Capacitor.Plugins.SignInWithApple)
 * Web ortamında veya eklenti yüklü değilse güvenli biçimde { fallback: 'gis' } döndürür.
 */
(function (root, factory) {
  'use strict';
  var api = factory(typeof globalThis !== 'undefined' ? globalThis : root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PirilNativeAuth = api;
}(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this), function (root) {
  'use strict';

  var _initialized = { SocialLogin: false, GoogleAuth: false };
  var _config = {
    googleWebClientId: null,
    googleIosClientId: null,
    appleClientId: null,
    appleRedirectUrl: null,
    googleScopes: ['email', 'profile'],
    appleScopes: ['email', 'name']
  };

  function getWin() {
    if (typeof window !== 'undefined' && window) return window;
    if (root && root.window) return root.window;
    return root || {};
  }

  function getCapacitor() {
    var win = getWin();
    return win && win.Capacitor ? win.Capacitor : null;
  }

  function getPlugins() {
    var cap = getCapacitor();
    return cap && cap.Plugins ? cap.Plugins : {};
  }

  function isNative() {
    var cap = getCapacitor();
    if (!cap) return false;
    try {
      if (typeof cap.isNativePlatform === 'function') return Boolean(cap.isNativePlatform());
      if (typeof cap.getPlatform === 'function') {
        var p = cap.getPlatform();
        return p === 'android' || p === 'ios';
      }
    } catch (_) {
      return false;
    }
    return false;
  }

  function getSocialLoginPlugin() {
    var plugins = getPlugins(), win = getWin();
    var p = plugins.SocialLogin || win.SocialLogin || null;
    return p && typeof p.login === 'function' ? p : null;
  }

  function getGoogleAuthPlugin() {
    var plugins = getPlugins(), win = getWin();
    var p = plugins.GoogleAuth || win.GoogleAuth || null;
    return p && typeof p.signIn === 'function' ? p : null;
  }

  function getAppleSignInPlugin() {
    var plugins = getPlugins(), win = getWin();
    var p = plugins.SignInWithApple || win.SignInWithApple || null;
    return p && typeof p.authorize === 'function' ? p : null;
  }

  function hasNativeGoogle() {
    return isNative() && Boolean(getSocialLoginPlugin() || getGoogleAuthPlugin());
  }

  function hasNativeApple() {
    return isNative() && Boolean(getSocialLoginPlugin() || getAppleSignInPlugin());
  }

  function configure(cfg) {
    if (!cfg || typeof cfg !== 'object') return;
    if (cfg.googleWebClientId !== undefined) _config.googleWebClientId = cfg.googleWebClientId;
    if (cfg.googleIosClientId !== undefined) _config.googleIosClientId = cfg.googleIosClientId;
    if (cfg.appleClientId !== undefined) _config.appleClientId = cfg.appleClientId;
    if (cfg.appleRedirectUrl !== undefined) _config.appleRedirectUrl = cfg.appleRedirectUrl;
    if (Array.isArray(cfg.googleScopes)) _config.googleScopes = cfg.googleScopes.slice();
    if (Array.isArray(cfg.appleScopes)) _config.appleScopes = cfg.appleScopes.slice();
  }

  function reset() {
    _initialized.SocialLogin = false;
    _initialized.GoogleAuth = false;
  }

  function isCancelledError(err) {
    if (!err) return false;
    var code = String(err.code || err.status || '').toLowerCase();
    var msg = String(err.message || err || '').toLowerCase();
    return code === '12501' || code === '1001' || msg.indexOf('cancel') !== -1 || msg.indexOf('iptal') !== -1 || msg.indexOf('dismiss') !== -1;
  }

  async function ensureSocialLoginInit(plugin, opts) {
    if (_initialized.SocialLogin || typeof plugin.initialize !== 'function') return;
    opts = opts || {};
    var payload = {};
    var webClientId = opts.webClientId || _config.googleWebClientId;
    var iOSClientId = opts.iOSClientId || _config.googleIosClientId;
    if (webClientId || iOSClientId) {
      payload.google = {};
      if (webClientId) payload.google.webClientId = webClientId;
      if (iOSClientId) payload.google.iOSClientId = iOSClientId;
    }
    if (opts.appleClientId || _config.appleClientId || opts.appleRedirectUrl || _config.appleRedirectUrl) {
      payload.apple = {};
      if (opts.appleClientId || _config.appleClientId) payload.apple.clientId = opts.appleClientId || _config.appleClientId;
      if (opts.appleRedirectUrl || _config.appleRedirectUrl) payload.apple.redirectUrl = opts.appleRedirectUrl || _config.appleRedirectUrl;
    }
    if (Object.keys(payload).length > 0 || opts.forceInitialize) await plugin.initialize(payload);
    _initialized.SocialLogin = true;
  }

  async function ensureGoogleAuthInit(plugin, opts) {
    if (_initialized.GoogleAuth || typeof plugin.initialize !== 'function') return;
    opts = opts || {};
    var payload = { scopes: opts.scopes || _config.googleScopes, grantOfflineAccess: Boolean(opts.grantOfflineAccess) };
    var clientId = opts.webClientId || opts.clientId || _config.googleWebClientId;
    if (clientId) payload.clientId = clientId;
    await plugin.initialize(payload);
    _initialized.GoogleAuth = true;
  }

  function extractGoogleResult(res, pluginName) {
    var data = (res && res.result) ? res.result : (res || {});
    var auth = data.authentication || {};
    var profile = data.profile || data;
    var idToken = data.idToken || auth.idToken || (res && res.idToken) || null;
    var accessToken = (data.accessToken && typeof data.accessToken === 'object' ? data.accessToken.token : data.accessToken) || auth.accessToken || null;
    if (!idToken) throw new Error('Native Google Sign-In idToken döndürmedi.');
    return {
      provider: 'google',
      plugin: pluginName,
      idToken: idToken,
      accessToken: accessToken,
      user: {
        id: profile.id || profile.sub || null,
        email: profile.email || null,
        name: profile.name || profile.displayName || null,
        photoUrl: profile.imageUrl || profile.picture || null
      }
    };
  }

  function extractAppleResult(res, pluginName, rawNonce) {
    var data = (res && (res.result || res.response)) ? (res.result || res.response) : (res || {});
    var profile = data.profile || data;
    var idToken = data.idToken || data.identityToken || (res && (res.idToken || res.identityToken)) || null;
    if (!idToken) throw new Error('Native Apple Sign-In idToken döndürmedi.');
    var fullName = [profile.givenName, profile.familyName].filter(Boolean).join(' ') || profile.name || null;
    return {
      provider: 'apple',
      plugin: pluginName,
      idToken: idToken,
      authorizationCode: data.authorizationCode || null,
      rawNonce: rawNonce || data.nonce || null,
      user: { id: profile.user || profile.id || null, email: profile.email || null, name: fullName }
    };
  }

  async function signInGoogle(options) {
    if (!isNative()) return { fallback: 'gis' };
    var opts = options || {};
    var social = getSocialLoginPlugin();
    if (social) {
      try {
        await ensureSocialLoginInit(social, opts);
        var loginOpts = { scopes: Array.isArray(opts.scopes) ? opts.scopes : _config.googleScopes };
        if (opts.nonce) loginOpts.nonce = opts.nonce;
        var res = await social.login({ provider: 'google', options: loginOpts });
        return extractGoogleResult(res, 'SocialLogin');
      } catch (err) {
        if (isCancelledError(err)) return { cancelled: true, provider: 'google', plugin: 'SocialLogin' };
        throw err;
      }
    }
    var googleAuth = getGoogleAuthPlugin();
    if (googleAuth) {
      try {
        await ensureGoogleAuthInit(googleAuth, opts);
        var gaRes = await googleAuth.signIn();
        return extractGoogleResult(gaRes, 'GoogleAuth');
      } catch (err) {
        if (isCancelledError(err)) return { cancelled: true, provider: 'google', plugin: 'GoogleAuth' };
        throw err;
      }
    }
    return { fallback: 'gis' };
  }

  async function signInApple(options) {
    if (!isNative()) return { fallback: 'gis' };
    var opts = options || {};
    var social = getSocialLoginPlugin();
    if (social) {
      try {
        await ensureSocialLoginInit(social, opts);
        var loginOpts = { scopes: Array.isArray(opts.scopes) ? opts.scopes : _config.appleScopes };
        if (opts.nonce) loginOpts.nonce = opts.nonce;
        var res = await social.login({ provider: 'apple', options: loginOpts });
        return extractAppleResult(res, 'SocialLogin', opts.rawNonce || opts.nonce);
      } catch (err) {
        if (isCancelledError(err)) return { cancelled: true, provider: 'apple', plugin: 'SocialLogin' };
        throw err;
      }
    }
    var applePlugin = getAppleSignInPlugin();
    if (applePlugin) {
      try {
        var authOpts = { scopes: Array.isArray(opts.scopes) ? opts.scopes.join(' ') : _config.appleScopes.join(' ') };
        if (opts.clientId || _config.appleClientId) authOpts.clientId = opts.clientId || _config.appleClientId;
        if (opts.redirectURI || _config.appleRedirectUrl) authOpts.redirectURI = opts.redirectURI || _config.appleRedirectUrl;
        if (opts.nonce) authOpts.nonce = opts.nonce;
        var appleRes = await applePlugin.authorize(authOpts);
        return extractAppleResult(appleRes, 'SignInWithApple', opts.rawNonce || opts.nonce);
      } catch (err) {
        if (isCancelledError(err)) return { cancelled: true, provider: 'apple', plugin: 'SignInWithApple' };
        throw err;
      }
    }
    return { fallback: 'gis' };
  }

  async function signOut(provider) {
    if (!isNative()) return { ok: true, native: false };
    var errors = [];
    var social = getSocialLoginPlugin();
    if (social && typeof social.logout === 'function') {
      var list = provider ? [provider] : ['google', 'apple'];
      for (var i = 0; i < list.length; i++) {
        try { await social.logout({ provider: list[i] }); }
        catch (err) { errors.push('SocialLogin(' + list[i] + '): ' + (err && err.message ? err.message : String(err))); }
      }
    }
    var googleAuth = getGoogleAuthPlugin();
    if ((!provider || provider === 'google') && googleAuth && typeof googleAuth.signOut === 'function') {
      try { await googleAuth.signOut(); }
      catch (err) { errors.push('GoogleAuth: ' + (err && err.message ? err.message : String(err))); }
    }
    var out = { ok: errors.length === 0, native: true };
    if (errors.length) out.errors = errors;
    return out;
  }

  return {
    isNative: isNative,
    hasNativeGoogle: hasNativeGoogle,
    hasNativeApple: hasNativeApple,
    signInGoogle: signInGoogle,
    signInApple: signInApple,
    signOut: signOut,
    configure: configure,
    _reset: reset
  };
}));
