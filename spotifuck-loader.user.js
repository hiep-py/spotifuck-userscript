// ==UserScript==
// @name         Spotifuck Mobile (Live Loader)
// @namespace    https://github.com/hiep-py/spotifuck-userscript
// @version      1.0.0
// @description  Auto-loads the latest spotifuck-mobile.user.js from hiep-py/spotifuck-userscript on every page reload (with offline cache fallback).
// @author       hiep-py
// @match        *://open.spotify.com/*
// @match        *://www.spotify.com/*
// @match        *://payments.spotify.com/*
// @noframes
// @run-at       document-start
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @connect      raw.githubusercontent.com
// @homepageURL  https://github.com/hiep-py/spotifuck-userscript
// @supportURL   https://github.com/hiep-py/spotifuck-userscript/issues
// @updateURL    https://raw.githubusercontent.com/hiep-py/spotifuck-userscript/main/spotifuck-loader.user.js
// @downloadURL  https://raw.githubusercontent.com/hiep-py/spotifuck-userscript/main/spotifuck-loader.user.js
// ==/UserScript==

(function () {
    'use strict';

    const RAW_URL = 'https://raw.githubusercontent.com/hiep-py/spotifuck-userscript/main/spotifuck-mobile.user.js';
    const CACHE_KEY = 'spf_loader_cached_code';
    const META_KEY = 'spf_loader_cached_ver';

    let executed = false;

    function getVersion(code) {
        const m = code.match(/\/\/\s*@version\s+([^\s]+)/);
        return m ? m[1] : 'unknown';
    }

    function runCode(code, source) {
        if (executed || !code) return;
        executed = true;
        const ver = getVersion(code);
        console.log(`%c[SPF-Loader] Running v${ver} (${source})`, 'color:#1ed760;font-weight:bold;');
        try {
            // Direct eval inherits Tampermonkey/Violentmonkey sandbox scope
            // so window.* globals and bare calls (e.g. firstFuck, addCSSJSHack) resolve properly.
            eval(code);
        } catch (err) {
            console.error('[SPF-Loader] Failed to execute remote script:', err);
        }
    }

    function runFallback(reason) {
        const cached = GM_getValue(CACHE_KEY, '');
        if (cached) {
            console.warn(`[SPF-Loader] Remote fetch failed (${reason}), using cached script.`);
            runCode(cached, 'cache-fallback');
        } else {
            console.error(`[SPF-Loader] Remote fetch failed (${reason}) and no cache available.`);
        }
    }

    if (typeof GM_registerMenuCommand === 'function') {
        GM_registerMenuCommand('🔄 Clear Loader Cache & Reload', () => {
            GM_setValue(CACHE_KEY, '');
            GM_setValue(META_KEY, '');
            location.reload();
        });
    }

    GM_xmlhttpRequest({
        method: 'GET',
        url: `${RAW_URL}?t=${Date.now()}`,
        nocache: true,
        timeout: 8000,
        headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache',
        },
        onload(res) {
            const code = res.responseText || '';
            if (res.status === 200 && code.includes('==UserScript==') && code.length > 5000) {
                GM_setValue(CACHE_KEY, code);
                GM_setValue(META_KEY, getVersion(code));
                runCode(code, 'live');
            } else {
                runFallback(`HTTP ${res.status}`);
            }
        },
        onerror() {
            runFallback('network error');
        },
        ontimeout() {
            runFallback('timeout');
        },
    });
})();
