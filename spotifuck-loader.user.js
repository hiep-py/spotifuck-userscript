// ==UserScript==
// @name         Spotifuck Mobile (Live Loader)
// @namespace    https://github.com/hiep-py/spotifuck-userscript
// @version      1.1.1
// @description  Auto-loads the latest spotifuck-mobile.user.js from hiep-py/spotifuck-userscript on every page reload (with CSP + offline cache fallback).
// @author       hiep-py
// @match        *://open.spotify.com/*
// @match        *://www.spotify.com/*
// @match        *://payments.spotify.com/*
// @noframes
// @run-at       document-start
// @grant        GM_xmlhttpRequest
// @grant        GM.xmlHttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_addElement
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

    function showStatus(msg, bg, ms) {
        const mount = () => {
            const root = document.body || document.documentElement;
            if (!root) return;
            let el = document.getElementById('spf-loader-pill');
            if (!el) {
                el = document.createElement('div');
                el.id = 'spf-loader-pill';
                el.style.cssText =
                    'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:2147483647;' +
                    'padding:6px 12px;border-radius:999px;font:600 12px/1.35 system-ui,sans-serif;' +
                    'color:#fff;box-shadow:0 4px 16px rgba(0,0,0,.55);max-width:92%;text-align:center;' +
                    'border:1px solid rgba(255,255,255,.18);cursor:pointer;';
                el.addEventListener('click', () => el.remove());
                root.appendChild(el);
            }
            el.style.background = bg;
            el.textContent = msg;
            clearTimeout(el._t);
            if (ms > 0) el._t = setTimeout(() => el.remove(), ms);
        };
        if (document.body) mount();
        else document.addEventListener('DOMContentLoaded', mount, { once: true });
    }

    function getVersion(code) {
        const m = code.match(/\/\/\s*@version\s+([^\s]+)/);
        return m ? m[1] : 'unknown';
    }

    function checkMobileUA() {
        const isMobileUA = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
        if (isMobileUA && location.hostname === 'open.spotify.com') {
            showStatus(
                '⚠️ Đang dùng Mobile UA — hãy bật "Trang web cho máy tính / Desktop site" (hoặc đổi UA sang Chrome Windows) rồi tải lại!',
                '#b45309',
                10000
            );
            return true;
        }
        return false;
    }

    function scaleSuffix() {
        const uw = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
        const info = uw && uw.__spScaleInfo;
        if (!info) return '';
        return info.zoom > 1 ? ` • ${info.iw}→${info.vw}px (${info.zoom}x)` : ` • ${info.iw}px`;
    }

    function runCode(code, source) {
        if (executed || !code) return;
        executed = true;
        const ver = getVersion(code);
        console.log(`%c[SPF-Loader] Running v${ver} (${source})`, 'color:#1ed760;font-weight:bold;');
        try {
            eval(code);
            if (!checkMobileUA()) setTimeout(() => showStatus(`SPF v${ver} (${source})${scaleSuffix()}`, '#15803d', 3000), 120);
        } catch (err) {
            const msg = String(err && err.message ? err.message : err);
            const isCsp = /EvalError|Content Security Policy|unsafe-eval|Refused to evaluate/i.test(String(err));
            if (isCsp && typeof GM_addElement === 'function') {
                try {
                    const target = document.head || document.documentElement;
                    GM_addElement(target, 'script', { textContent: code });
                    console.warn('[SPF-Loader] eval blocked by CSP — ran via GM_addElement fallback.');
                    if (!checkMobileUA()) setTimeout(() => showStatus(`SPF v${ver} (${source}/csp)${scaleSuffix()}`, '#0f766e', 3000), 120);
                    return;
                } catch (err2) {
                    console.error('[SPF-Loader] GM_addElement fallback failed:', err2);
                    showStatus(`❌ SPF lỗi CSP: ${err2.message || err2}`, '#b91c1c', 12000);
                    return;
                }
            }
            console.error('[SPF-Loader] Failed to execute remote script:', err);
            showStatus(`❌ SPF lỗi: ${msg}`, '#b91c1c', 12000);
        }
    }

    function runFallback(reason) {
        const cached = typeof GM_getValue === 'function' ? GM_getValue(CACHE_KEY, '') : '';
        if (cached) {
            console.warn(`[SPF-Loader] Remote fetch failed (${reason}), using cached script.`);
            runCode(cached, 'cache');
        } else {
            console.error(`[SPF-Loader] Remote fetch failed (${reason}) and no cache available.`);
            showStatus(`❌ SPF tải thất bại (${reason})`, '#b91c1c', 12000);
        }
    }

    if (typeof GM_registerMenuCommand === 'function') {
        GM_registerMenuCommand('🔄 Clear Loader Cache & Reload', () => {
            GM_setValue(CACHE_KEY, '');
            GM_setValue(META_KEY, '');
            location.reload();
        });
    }

    const request =
        typeof GM_xmlhttpRequest === 'function'
            ? GM_xmlhttpRequest
            : (typeof GM !== 'undefined' && typeof GM.xmlHttpRequest === 'function'
                ? GM.xmlHttpRequest.bind(GM)
                : null);

    if (!request) {
        showStatus('❌ Thiếu quyền GM_xmlhttpRequest', '#b91c1c', 12000);
        return;
    }

    request({
        method: 'GET',
        url: `${RAW_URL}?t=${Date.now()}`,
        nocache: true,
        timeout: 10000,
        headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache',
        },
        onload(res) {
            const code = res.responseText || '';
            if (res.status === 200 && code.includes('==UserScript==') && code.length > 5000) {
                if (typeof GM_setValue === 'function') {
                    GM_setValue(CACHE_KEY, code);
                    GM_setValue(META_KEY, getVersion(code));
                }
                runCode(code, 'live');
            } else {
                runFallback(`HTTP ${res.status}`);
            }
        },
        onerror() {
            runFallback('network/blocked');
        },
        ontimeout() {
            runFallback('timeout');
        },
    });
})();
