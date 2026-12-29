  // ==UserScript==
  // @name         128 Player
  // @namespace    https://github.com/128team/tm_scripts
  // @version      0.4.0
  // @description  Кастомный видеоплеер — замена стандартных плееров на аниме-сайтах
  // @author       d08
  // @supportURL   https://github.com/128team/tm_scripts/issues
  // @updateURL    https://raw.githubusercontent.com/128team/tm_scripts/main/128-player/128-player.user.js
  // @downloadURL  https://raw.githubusercontent.com/128team/tm_scripts/main/128-player/128-player.user.js
  // @match        *://*/*
  // @grant        none
  // @icon         https://cdn.jsdelivr.net/gh/128team/assets@main/logo128b.jpeg
  // @run-at       document-end
  // @license      GPL-3.0-or-later
  // ==/UserScript==

  (function () {
    "use strict";

    // 128 player — кастомный видеоплеер для аниме (и не только)
    // в iframe — заменяет дефолтный плеер, автоматом
    // на обычной странице — FAB-кнопка, юзер сам решает
    // если кто-то шлёт ping — переходим в managed-режим и слушаемся

      var managed = false;
      var isInIframe = window !== window.top;

      // плеер живет и внутри чужого приложения. оно оставляет записку в window.__player128 еще до
      // нашего запуска: library значит «сам никуда не лезь, дай только mount», adblock "host"
      // значит, что рекламу режет само приложение и второй фильтр внутри нахер не нужен
      var HOST = window.__player128 || {};
      var LIBRARY = HOST.library === true;

      // откуда плееры начинают искать ролик: хост со всеми поддоменами, после косой черты начало
      // пути. пиксели и счетчики тянутся уже из ролика, без него их просто нет. список запретов,
      // а не разрешений: устареет, и вернется реклама, а от устаревшего списка разрешений
      // перестало бы играть само видео. снято с kodik, cvh и alloha 29.12.2026
      // между метками лежит чистый json: отсюда же правила для браузера берет сборщик расширения,
      // а приложение берет свой список для окна. второго списка нигде нет, не заводи
      // ==AdHosts==
      var AD_HOSTS = [
        "a.mts.ru",
        "ad.mail.ru",
        "adriver.ru",
        "adseedtech.com",
        "adstag0102.xyz",
        "adx.com.ru",
        "aidata.io",
        "an.yandex.ru",
        "betweendigital.com",
        "bidster.net",
        "bracdn.online",
        "buzzoola.com",
        "doubleclick.net",
        "franecki.net",
        "googlesyndication.com",
        "imasdk.googleapis.com",
        "ipvertnet.com",
        "kost.tv",
        "mbt-8.com",
        "moe.video",
        "moviead55.ru",
        "oritooep.win",
        "otm-r.com",
        "rtb.mts.ru",
        "snsv.ru",
        "strm.yandex.ru",
        "suprion.ru",
        "surfy.space",
        "timing-js-menu.xyz",
        "traffer.net",
        "traffmovie.com",
        "ufouxbwn.com",
        "weborama-tech.ru",
        "xcec.ru",
        "ya.ru/ads/",
        "yandex.ru/ads/"
      ];
      // ==/AdHosts==

      // css плеера. !important-ад, потому что хост-плееры тоже любят !important
      var CSS = [
        '#ym-p-fab{position:fixed;bottom:10px;right:10px;z-index:2147483647;display:none;align-items:center;gap:6px;padding:7px 14px;background:rgba(15,15,25,.92);backdrop-filter:blur(8px);border:1px solid rgba(100,160,255,.3);border-radius:10px;color:#e0e0e0;font:600 12px/1 "Segoe UI",Arial,sans-serif;cursor:pointer;user-select:none;box-shadow:0 4px 20px rgba(0,0,0,.5);transition:all .25s;}',
        "#ym-p-fab:hover{background:rgba(30,80,190,.92);border-color:rgba(100,160,255,.6);color:#fff;transform:translateY(-2px);}",
        "#ym-p-fab svg{width:14px;height:14px;fill:#7ab8ff;}",
        "#ym-p-fab:hover svg{fill:#fff;}",
        '#ym-player{position:fixed!important;inset:0!important;z-index:2147483647!important;background:#000!important;display:flex!important;flex-direction:column!important;pointer-events:auto!important;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif!important;}',
        "#ym-player *{pointer-events:auto!important;}",
        // а эти висят поверх видео только для красоты. правило выше давало им клики, и нажатие
        // ровно в центр видео проваливалось в невидимый кружок: пауза не срабатывала, хоть убейся
        "#ym-player .ym-p-center-ico,#ym-player .ym-p-center-ico *,#ym-player .ym-p-buffering,#ym-player .ym-p-buffering *,#ym-player .ym-p-bubble,#ym-player .ym-p-controls.hidden,#ym-player .ym-p-controls.hidden *{pointer-events:none!important;}",
        // поверх чужой рамки (mount): картинка остается под нами, поэтому фон прозрачный
        "#ym-player.ym-p-stage{position:absolute!important;background:none!important;outline:none;}",
        // полоса прокрутки страницы торчала сбоку от видео
        "html.ym-p-lock{overflow:hidden!important;}",
        // под нами крутится реклама или чужие кнопки, убираемся с дороги
        "#ym-player.ym-p-away{display:none!important;}",
        "#ym-player video{flex:1;width:100%;min-height:0;object-fit:contain;background:#000;outline:none;}",
        ".ym-p-controls{display:flex;align-items:center;gap:10px;padding:12px 16px 14px;background:linear-gradient(transparent,rgba(0,0,0,.4) 30%,rgba(0,0,0,.85));color:#ddd;font-size:13px;position:absolute;bottom:0;left:0;right:0;transition:opacity .3s;z-index:10!important;}",
        ".ym-p-controls.hidden{opacity:0;pointer-events:none!important;}",
        ".ym-p-btn{background:none;border:none;color:#ccc;cursor:pointer!important;padding:8px;border-radius:6px;display:flex;align-items:center;justify-content:center;position:relative;z-index:11!important;transition:all .15s;}",
        ".ym-p-btn:hover{color:#fff;background:rgba(255,255,255,.12);}",
        ".ym-p-btn svg{width:22px;height:22px;fill:currentColor;}",
        ".ym-p-prog{flex:1;height:4px;background:rgba(255,255,255,.12);border-radius:2px;cursor:pointer;position:relative;transition:height .15s;}",
        ".ym-p-prog:hover,.ym-p-prog.dragging{height:8px;}",
        ".ym-p-buf{position:absolute;top:0;left:0;height:100%;background:rgba(255,255,255,.18);border-radius:2px;pointer-events:none;}",
        ".ym-p-bar{position:absolute;top:0;left:0;height:100%;background:#4a9eff;border-radius:2px;pointer-events:none;transition:none;}",
        // thumb-кружок на конце прогресс-бара
        ".ym-p-thumb{position:absolute;top:50%;right:0;width:14px;height:14px;background:#fff;border-radius:50%;transform:translate(50%,-50%) scale(0);pointer-events:none;transition:transform .15s;box-shadow:0 0 4px rgba(0,0,0,.4);}",
        ".ym-p-prog:hover .ym-p-thumb,.ym-p-prog.dragging .ym-p-thumb{transform:translate(50%,-50%) scale(1);}",
        // бабл с превью таймкодом
        ".ym-p-bubble{position:absolute;bottom:100%;left:0;transform:translateX(-50%);margin-bottom:10px;padding:4px 8px;background:rgba(20,20,30,.92);backdrop-filter:blur(6px);border:1px solid rgba(255,255,255,.15);border-radius:6px;color:#fff;font:600 12px/1 inherit;font-variant-numeric:tabular-nums;white-space:nowrap;pointer-events:none;opacity:0;transition:opacity .12s;z-index:12;}",
        ".ym-p-bubble.visible{opacity:1;}",
        ".ym-p-vol{display:flex;align-items:center;gap:6px;}",
        ".ym-p-vol input{-webkit-appearance:none;appearance:none;width:70px;height:4px;background:rgba(255,255,255,.2);border-radius:2px;outline:none;cursor:pointer;}",
        ".ym-p-vol input::-webkit-slider-thumb{-webkit-appearance:none;width:12px;height:12px;background:#fff;border-radius:50%;cursor:pointer;}",
        ".ym-p-time{font-size:12px;color:#999;font-variant-numeric:tabular-nums;white-space:nowrap;min-width:90px;text-align:center;}",
        ".ym-p-speed{font-size:12px;color:#999;cursor:pointer;padding:3px 8px;border-radius:4px;user-select:none;transition:all .15s;}",
        ".ym-p-speed:hover{color:#fff;background:rgba(255,255,255,.1);}",
        ".ym-p-close{position:absolute!important;top:8px;right:10px;z-index:100!important;background:rgba(0,0,0,.6);backdrop-filter:blur(4px);border:1px solid rgba(255,255,255,.15);border-radius:50%;width:36px;height:36px;display:flex!important;align-items:center;justify-content:center;cursor:pointer!important;color:#ccc;transition:all .2s;pointer-events:auto!important;}",
        ".ym-p-close:hover{background:rgba(200,40,40,.8);color:#fff;}",
        ".ym-p-close svg{width:16px;height:16px;fill:currentColor;}",
        // skip-кнопка
        // зоны перемотки ±5с (даблклик)
        ".ym-p-zones{position:absolute;inset:0;z-index:5;display:flex;pointer-events:none;}",
        ".ym-p-zone{flex:1;display:flex;align-items:center;justify-content:center;pointer-events:auto!important;cursor:pointer;}",
        ".ym-p-zone-icon{opacity:0;color:#fff;font-size:0;display:flex;flex-direction:column;align-items:center;gap:4px;transition:opacity .15s,transform .15s;transform:scale(.7);pointer-events:none;}",
        ".ym-p-zone-icon.flash{opacity:1;transform:scale(1);}",
        ".ym-p-zone-icon svg{width:36px;height:36px;fill:#fff;}",
        ".ym-p-zone-icon span{font:600 13px/1 inherit;}",
        // центральная иконка play/pause
        ".ym-p-center-ico{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%) scale(.7);z-index:6;opacity:0;pointer-events:none;background:rgba(0,0,0,.45);border-radius:50%;width:64px;height:64px;display:flex;align-items:center;justify-content:center;transition:opacity .15s,transform .15s;}",
        ".ym-p-center-ico.flash{opacity:1;transform:translate(-50%,-50%) scale(1);}",
        ".ym-p-center-ico svg{width:32px;height:32px;fill:#fff;}",
        // спиннер буферизации
        ".ym-p-buffering{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);z-index:7;pointer-events:none;opacity:0;transition:opacity .2s;}",
        ".ym-p-buffering.visible{opacity:1;}",
        ".ym-p-buffering .ym-spinner{width:48px;height:48px;border:3px solid rgba(255,255,255,.15);border-top-color:#4a9eff;border-radius:50%;animation:ym-spin 0.8s linear infinite;}",
        // skip-кнопка
        ".ym-p-skip{position:absolute!important;bottom:64px;right:16px;z-index:50!important;padding:10px 20px;background:rgba(74,158,255,.15);backdrop-filter:blur(10px);border:1px solid rgba(74,158,255,.35);border-radius:8px;color:#fff;font:600 13px/1 inherit;cursor:pointer!important;transition:all .2s;display:none;pointer-events:auto!important;}",
        ".ym-p-skip:hover{background:rgba(74,158,255,.3);border-color:rgba(74,158,255,.6);transform:translateX(-2px);}",
        ".ym-p-skip.visible{display:block;}",
        // popup-меню (quality, speed)
        ".ym-p-popup{position:relative;z-index:11!important;}",
        // max-height + overflow: на мобильной вертикальной ориентации плеер
        // короткий, popup со скоростями (7 пунктов) вылезает за верх экрана —
        // ограничиваем по viewport, лишнее скроллится внутри popup'а
        ".ym-p-popup-menu{display:none;position:absolute;bottom:100%;margin-bottom:8px;background:rgba(15,15,25,.96);backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,.12);border-radius:8px;padding:4px 0;min-width:80px;max-height:60vh;overflow-y:auto;overscroll-behavior:contain;z-index:200!important;box-shadow:0 8px 32px rgba(0,0,0,.5);}",
        ".ym-p-popup-menu.open{display:block;}",
        ".ym-p-popup-item{display:block;width:100%;padding:6px 14px;background:none;border:none;color:#aaa;font:12px/1 inherit;cursor:pointer!important;text-align:left;white-space:nowrap;}",
        ".ym-p-popup-item:hover{background:rgba(255,255,255,.08);color:#fff;}",
        ".ym-p-popup-item.active{color:#4a9eff;font-weight:700;}",
        // секции внутри объединённого settings dropdown (качество/скорость/авто)
        // right:0 — прижимаем меню к правому краю шестерёнки, иначе у правого края плеера оно вылезает за экран
        ".ym-p-settings-menu{right:0;min-width:180px;padding:2px 0;}",
        ".ym-p-section+.ym-p-section{border-top:1px solid rgba(255,255,255,.08);margin-top:3px;padding-top:3px;}",
        ".ym-p-section-title{padding:5px 14px 3px;color:#666;font:700 10px/1 inherit;text-transform:uppercase;letter-spacing:.6px;}",
        // сворачиваемый заголовок секции (Качество/Скорость): клик раскрывает список
        ".ym-p-section-head{display:flex;align-items:center;justify-content:space-between;width:100%;padding:8px 14px;background:none;border:none;color:#ccc;font:600 12px/1 inherit;cursor:pointer!important;text-align:left;text-transform:none;letter-spacing:0;}",
        ".ym-p-section-head:hover{background:rgba(255,255,255,.06);color:#fff;}",
        ".ym-p-section-val{display:flex;align-items:center;gap:6px;color:#4a9eff;font:600 11px/1 inherit;}",
        '.ym-p-section-val::after{content:"\u203A";color:#666;font-size:16px;font-weight:400;transition:transform .15s;display:inline-block;}',
        ".ym-p-section.open .ym-p-section-val::after{transform:rotate(90deg);}",
        ".ym-p-section-body{display:none;padding-bottom:4px;}",
        ".ym-p-section.open .ym-p-section-body{display:block;}",
        ".ym-p-settings-btn svg{width:18px;height:18px;fill:currentColor;display:block;}",
        ".ym-p-settings-btn{display:flex;align-items:center;padding:4px 6px;}",
        // автопропуск toggle
        ".ym-p-autoskip{display:flex;align-items:center;gap:5px;cursor:pointer;padding:2px 8px;border-radius:4px;user-select:none;font:600 11px/1 inherit;color:#666;transition:all .2s;}",
        ".ym-p-autoskip:hover{color:#aaa;background:rgba(255,255,255,.06);}",
        ".ym-p-autoskip.on{color:#4a9eff;}",
        ".ym-p-autoskip.on:hover{color:#6dc0ff;}",
        ".ym-p-autoskip svg{width:16px;height:16px;fill:currentColor;}",
        ".ym-p-autoskip-dot{width:6px;height:6px;border-radius:50%;background:#555;transition:background .2s;}",
        ".ym-p-autoskip.on .ym-p-autoskip-dot{background:#4a9eff;}",
        // loading-оверлей
        '#ym-p-loading{position:fixed;inset:0;z-index:2147483647;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:16px;color:#ddd;font:600 16px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;}',
        "#ym-p-loading .ym-spinner{width:40px;height:40px;border:3px solid rgba(255,255,255,.15);border-top-color:#4a9eff;border-radius:50%;animation:ym-spin 0.8s linear infinite;}",
        "@keyframes ym-spin{to{transform:rotate(360deg);}}",
        // мобилка: пальцы — не курсор, увеличиваем всё чтоб не промахнуться
        "@media(pointer:coarse),(max-width:768px){",
        ".ym-p-controls{gap:6px;padding:10px 10px;}",
        ".ym-p-btn{padding:12px;}",
        ".ym-p-btn svg{width:26px;height:26px;}",
        ".ym-p-prog{height:12px!important;}", // толще для пальцев, без hover
        ".ym-p-close{width:44px;height:44px;}",
        ".ym-p-close svg{width:20px;height:20px;}",
        ".ym-p-skip{padding:12px 22px;font-size:14px;bottom:70px;}",
        ".ym-p-time{font-size:11px;min-width:70px;}",
        ".ym-p-speed{font-size:13px;padding:6px 10px;}",
        ".ym-p-vol{display:none!important;}", // скрываем громкость на мобилке (iOS не поддерживает)
        ".ym-p-autoskip{padding:4px 10px;}",
        ".ym-p-autoskip span{font-size:12px;}",
        ".ym-p-popup-item{padding:10px 16px;font-size:14px;}",
        ".ym-p-zone-icon svg{width:44px;height:44px;}",
        ".ym-p-zone-icon span{font-size:14px;}",
        ".ym-p-center-ico{width:76px;height:76px;}",
        ".ym-p-center-ico svg{width:38px;height:38px;}",
        "}",
        // телефон стоймя: кнопки съедали всю строку, и полоске перемотки доставался ноль пикселей.
        // даем ей свою строку над кнопками
        "@media(max-width:560px){",
        ".ym-p-controls{flex-wrap:wrap;row-gap:2px;padding:8px 8px 6px;}",
        ".ym-p-prog{order:-1;flex:1 0 calc(100% - 12px);margin:0 6px 4px;width:auto;}",
        ".ym-p-time{margin-right:auto;text-align:left;}",
        ".ym-p-btn{padding:9px;}",
        ".ym-p-skip{bottom:84px;}",
        "}",
      ].join("");
      // тег style строгий csp страницы молча выкидывает, и плеер вылезал голым. таблице, собранной
      // из скрипта, csp не указ. старые браузеры ее не умеют, им остается тег
      (function addStyles() {
        try {
          var sheet = new CSSStyleSheet();
          sheet.replaceSync(CSS);
          document.adoptedStyleSheets = Array.prototype.slice
            .call(document.adoptedStyleSheets)
            .concat([sheet]);
        } catch (ex) {
          var s = document.createElement("style");
          s.textContent = CSS;
          (document.head || document.documentElement).appendChild(s);
        }
      })();

      // все, что видит человек. по умолчанию русский, другой язык просит тот, кто нас вставил
      var TEXTS = {
        ru: {
          skip: "Пропустить",
          opening: "Пропустить интро",
          ending: "Пропустить эндинг",
          play: "Пауза / воспроизведение (Space)",
          plus90: "Пропустить 90 сек (N)",
          next: "Следующая серия (Shift+N)",
          mute: "Звук вкл / выкл (M)",
          pip: "Картинка в картинке (P)",
          full: "На весь экран (F)",
          close: "Закрыть плеер (Esc)",
          settings: "Настройки",
          quality: "Качество",
          speed: "Скорость",
          autoskip: "Автопропуск",
          autoskipHint: "Автопропуск интро/эндинг + след. серия (A)",
          on: "✓ Включён",
          off: "Выключен",
          ads: "Реклама",
          adsCut: "✓ Вырезать",
          adsShow: "Показывать",
          adsHint: "Сработает со следующего видео",
          back5: "−5 сек",
          forward5: "+5 сек",
        },
        en: {
          skip: "Skip",
          opening: "Skip intro",
          ending: "Skip ending",
          play: "Play / pause (Space)",
          plus90: "Skip 90 s (N)",
          next: "Next episode (Shift+N)",
          mute: "Sound on / off (M)",
          pip: "Picture in picture (P)",
          full: "Full screen (F)",
          close: "Close the player (Esc)",
          settings: "Settings",
          quality: "Quality",
          speed: "Speed",
          autoskip: "Auto skip",
          autoskipHint: "Auto skip intro/ending + next episode (A)",
          on: "✓ On",
          off: "Off",
          ads: "Ads",
          adsCut: "✓ Cut out",
          adsShow: "Show",
          adsHint: "Takes effect from the next video",
          back5: "−5 s",
          forward5: "+5 s",
        },
      };

      // что сказал о серии тот, кто нас вставил (команда ym-player-config или mount):
      // lang, resume, startAt, place, skips, next, autoplay, adblock, full, speed. что значит каждое,
      // расписано в readme, раздел про приложения
      var cfg = {};
      var onConfig = null; // открытый плеер подхватывает новое на лету
      function applyConfig(data) {
        for (var k in data) {
          if (k !== "type") cfg[k] = data[k];
        }
        if (onConfig) onConfig();
      }
      function tx(key) {
        return (TEXTS[cfg.lang] || TEXTS.ru)[key];
      }

      var PICO = {
        play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
        pause:
          '<svg viewBox="0 0 24 24"><path d="M6 19h4V5H6zm8-14v14h4V5z"/></svg>',
        vol: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>',
        volM: '<svg viewBox="0 0 24 24"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>',
        fs: '<svg viewBox="0 0 24 24"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>',
        fsX: '<svg viewBox="0 0 24 24"><path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"/></svg>',
        pip: '<svg viewBox="0 0 24 24"><path d="M19 7h-8v6h8V7zm2-4H3c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm0 16H3V5h18v14z"/></svg>',
        close:
          '<svg viewBox="0 0 24 24"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>',
        skip90:
          '<svg viewBox="0 0 24 24"><path d="M18 13c0 3.31-2.69 6-6 6s-6-2.69-6-6 2.69-6 6-6v4l5-5-5-5v4c-4.42 0-8 3.58-8 8s3.58 8 8 8 8-3.58 8-8h-2z"/><text x="12" y="14.5" text-anchor="middle" font-size="7" font-weight="700" fill="currentColor" font-family="sans-serif">90</text></svg>',
        rew5: '<svg viewBox="0 0 24 24"><path d="M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z"/><text x="12" y="14.5" text-anchor="middle" font-size="8" font-weight="700" fill="currentColor" font-family="sans-serif">5</text></svg>',
        fwd5: '<svg viewBox="0 0 24 24"><path d="M12 5V1l5 5-5 5V7c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6h2c0 4.42-3.58 8-8 8s-8-3.58-8-8 3.58-8 8-8z"/><text x="12" y="14.5" text-anchor="middle" font-size="8" font-weight="700" fill="currentColor" font-family="sans-serif">5</text></svg>',
        next: '<svg viewBox="0 0 24 24"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/></svg>',
        autoSkip: '<svg viewBox="0 0 24 24"><path d="M6 18l8.5-6L6 6v12z"/><path d="M16 18l8.5-6L16 6v12z" opacity=".5"/></svg>',
        gear: '<svg viewBox="0 0 24 24"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94 0 .31.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>',
      };
      var SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

      // настройки в localStorage. если юзер чистит кеш — ну, сам виноват
      function getSavedSpeed() {
        try {
          return parseFloat(localStorage.getItem("ymp-speed")) || 1;
        } catch (ex) {
          return 1;
        }
      }
      function saveSpeed(sp) {
        try {
          localStorage.setItem("ymp-speed", String(sp));
        } catch (ex) {}
      }
      function getSavedQuality() {
        try {
          return localStorage.getItem("ymp-quality") || "";
        } catch (ex) {
          return "";
        }
      }
      function saveQuality(q) {
        try {
          localStorage.setItem("ymp-quality", q);
        } catch (ex) {}
      }
      function getAutoSkip() {
        try {
          return localStorage.getItem("ymp-autoskip") === "1";
        } catch (ex) {
          return false;
        }
      }
      function saveAutoSkip(v) {
        try {
          localStorage.setItem("ymp-autoskip", v ? "1" : "0");
        } catch (ex) {}
      }
      function getAdBlock() {
        try {
          return localStorage.getItem("ymp-adblock") !== "0";
        } catch (ex) {
          return true;
        }
      }
      function saveAdBlock(v) {
        try {
          localStorage.setItem("ymp-adblock", v ? "1" : "0");
        } catch (ex) {}
      }
      // --- маркер авто-перехода на следующую серию ---
      // ended + автопропуск → закрываем плеер → родитель кликает следующую
      // серию → iframe пересоздаётся с новым документом. Origin у iframe тот же,
      // так что флаг в localStorage доживает до нового документа и говорит ему:
      // «это авто-переход, нажми play за юзера». Одноразовый, TTL 2 минуты.
      function markAutoNext() {
        try {
          localStorage.setItem("ymp-autonext", String(Date.now()));
        } catch (ex) {}
      }
      function consumeAutoNext() {
        try {
          var ts = parseFloat(localStorage.getItem("ymp-autonext")) || 0;
          if (!ts) return false;
          localStorage.removeItem("ymp-autonext");
          return Date.now() - ts < 120000;
        } catch (ex) {
          return false;
        }
      }

      // таймкод: ключ = pathname из referrer или location
      // раньше сюда падал весь хвост адреса, а в нем подписи, токены и start_from: каждый заход
      // давал новый ключ, продолжить не мог никогда, а хранилище зарастало говном. одноразовое
      // выкидываем, номер серии и озвучка остаются
      var ONE_OFF =
        /^(start_from|t|time|token|hash|.*sign|expires|exp|ts|_|hidden|hide|autoplay|muted|min_age|skip_button|parent_origin|d|pd|ref)$/i;
      function placeOfPage() {
        var ref = document.referrer || "";
        var m = ref.match(/\/anime\/([^?#]+)/);
        var base = m ? m[1] : location.pathname;
        var kept = [];
        new URLSearchParams(location.search).forEach(function (value, name) {
          if (!ONE_OFF.test(name)) kept.push(name + "=" + value);
        });
        return base + (kept.length ? "?" + kept.sort().join("&") : "");
      }
      function getTimeKey() {
        try {
          if (cfg.place) return "ymp-time:" + cfg.place;
          // рамка внутри рамки (так живет cvh): адрес у нее один на все тайтлы, и без подсказки
          // сверху мы бы продолжили чужую серию. не знаем, где мы, значит и не запоминаем
          if (isInIframe && window.parent !== window.top) return "";
          return "ymp-time:" + placeOfPage();
        } catch (ex) {
          return "";
        }
      }
      // ключ старых версий: место, сохраненное до обновления, терять обидно
      function getOldTimeKey() {
        var m = (document.referrer || "").match(/\/anime\/([^?#]+)/);
        return "ymp-time:" + (m ? m[1] : location.pathname) + (location.search || "");
      }
      function getSavedTime() {
        var key = getTimeKey();
        if (!key) return 0;
        try {
          return (
            parseFloat(localStorage.getItem(key)) ||
            parseFloat(localStorage.getItem(getOldTimeKey())) ||
            0
          );
        } catch (ex) {
          return 0;
        }
      }
      // рядом с местом лежит время записи: «120|1767000000000». parseFloat читает только место,
      // так что старая версия плеера об это не споткнется
      function saveTime(t) {
        var key = getTimeKey();
        if (!key || !isFinite(t)) return;
        try {
          if (t > 5) localStorage.setItem(key, Math.floor(t) + "|" + Date.now());
          else localStorage.removeItem(key);
          if (getOldTimeKey() !== key) localStorage.removeItem(getOldTimeKey());
        } catch (ex) {}
      }
      // чистим старые таймкоды чтоб localStorage не разжирел. 100+ записей → режем до 50
      // режем по времени записи, а не по секундам: раньше под нож шли серии, начатые вчера, а
      // досмотренные год назад лежали вечно. у записей без времени оно ноль, они и уходят первыми
      function cleanOldTimecodes() {
        try {
          if (sessionStorage.getItem("ymp-tc-cleaned")) return;
          sessionStorage.setItem("ymp-tc-cleaned", "1");
          var found = [];
          for (var i = 0; i < localStorage.length; i++) {
            var k = localStorage.key(i);
            if (k && k.indexOf("ymp-time:") === 0) {
              found.push({ key: k, at: +String(localStorage.getItem(k)).split("|")[1] || 0 });
            }
          }
          if (found.length > 100) {
            found.sort(function (a, b) {
              return a.at - b.at;
            });
            for (var j = 0; j < found.length - 50; j++) {
              localStorage.removeItem(found[j].key);
            }
          }
        } catch (ex) {}
      }
      if (!LIBRARY) cleanOldTimecodes();

      function fmt(sec) {
        if (!isFinite(sec)) return "0:00";
        var h = Math.floor(sec / 3600),
          m = Math.floor((sec % 3600) / 60),
          ss = Math.floor(sec % 60);
        return h
          ? h +
              ":" +
              String(m).padStart(2, "0") +
              ":" +
              String(ss).padStart(2, "0")
          : m + ":" + String(ss).padStart(2, "0");
      }
      function btn(ico, title) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "ym-p-btn";
        b.innerHTML = ico;
        b.title = title;
        b.setAttribute("aria-label", title);
        return b;
      }
      // play() и картинка в картинке отказывают обещанием. отказ это норма (нет жеста, видео
      // сменилось), и красная простыня в консоли никому не нужна
      function quiet(run) {
        try {
          var p = run();
          if (p && typeof p.catch === "function") p.catch(function () {});
        } catch (ex) {}
      }

      // skip-тайминги из URL (kodik пихает их в query: skip_button=[opening]0-89,[ending]1375-1409)
      function parseSkips() {
        var skips = [];
        try {
          var raw = new URLSearchParams(location.search).get("skip_button") || "";
          var re = /\[(\w+)\](\d+)-(\d+)/g,
            m;
          while ((m = re.exec(raw)) !== null) {
            skips.push({ kind: m[1], start: +m[2], end: +m[3] });
          }
        } catch (ex) {}
        // НЕ добавляем фолбэк — для alloha скипы берём из DOM оригинала
        return skips;
      }
      var skipRanges = parseSkips();
      // приложение знает заставку точнее, чем адрес плеера. пустой список значит «не знаю»
      function readSkips(list) {
        if (!Array.isArray(list)) return [];
        return list
          .filter(function (r) {
            return r && r.start >= 0 && r.end > r.start && isFinite(r.end);
          })
          .map(function (r) {
            return { kind: String(r.kind), start: +r.start, end: +r.end };
          });
      }
      function skipLabel(kind) {
        return tx(kind === "opening" || kind === "ending" ? kind : "skip");
      }

      // --- реклама и видео на странице ---
      // метки рекламных коробок: vast и vpaid плееров, ima, прероллы
      var AD_BOX = /(^|[\s_-])(rmp-ad|vast|vpaid|ima|preroll|advert\w*)([\s_-]|$)/i;
      // просто «ad» верим только у самого видео (cvh зовет свой ролик cvh-host-ad-video). у
      // коробок вокруг это слово значит что угодно, хоть «рекламы нет»
      var AD_VIDEO = /(^|[\s_-])ads?([\s_-]|$)/i;
      function marks(el) {
        return (el.getAttribute("class") || "") + " " + (el.id || "");
      }
      function inAdBox(el) {
        if (el.tagName === "VIDEO" && AD_VIDEO.test(marks(el))) return true;
        for (var n = el, i = 0; n && n.nodeType === 1 && i < 4; i++) {
          if (AD_BOX.test(marks(n))) return true;
          n = n.parentElement;
        }
        return false;
      }

      // видео прячут и в открытую тень (cvh), обычный querySelector туда не смотрит. полный обход
      // страницы штука не бесплатная, поэтому не чаще раза в секунду
      var roots = [document];
      var rootsAt = 0;
      function videoRoots() {
        if (Date.now() - rootsAt < 1000) return roots;
        rootsAt = Date.now();
        roots = [document];
        for (var i = 0; i < roots.length; i++) {
          var all = roots[i].querySelectorAll("*");
          for (var j = 0; j < all.length; j++) {
            if (all[j].shadowRoot) roots.push(all[j].shadowRoot);
          }
        }
        return roots;
      }
      function allVideos() {
        var found = [];
        videoRoots().forEach(function (root) {
          root.querySelectorAll("video").forEach(function (v) {
            found.push(v);
          });
        });
        return found;
      }

      // сама серия, а не рекламный ролик рядом. из нескольких берем самое длинное: у рекламы и
      // заставок длина в секундах, а раньше хватали первое попавшееся
      function mainVideo() {
        var best = null;
        allVideos().forEach(function (v) {
          if (!(v.currentSrc || v.src || v.srcObject) || inAdBox(v)) return;
          if (!best || (v.duration || 0) > (best.duration || 0)) best = v;
        });
        return best;
      }

      // ролик крутится прямо сейчас. серия в это время стоит, и наш плеер поверх только мешал бы:
      // звук рекламы есть, а видно черный экран и кнопку, которая не жмется
      function adOnScreen() {
        return allVideos().some(function (v) {
          return (
            !v.paused &&
            !v.ended &&
            v.readyState >= 2 &&
            v.getClientRects().length > 0 &&
            !v.closest("#ym-player") &&
            inAdBox(v)
          );
        });
      }

      function readyVideo() {
        var v = mainVideo();
        return v && v.readyState >= 2 && !adOnScreen() ? v : null;
      }

      // ищем оригинальную skip-кнопку в DOM. селекторы на все известные плееры,
      // если какой-то не покрыт — ну, добавим когда найдём
      var ORIG_SKIP_SELECTORS =
        '.skip_button, .vjs-skip-button, [class*="skip" i]:not(script):not(style), [class*="Skip"]:not(script):not(style), button[class*="intro"], button[class*="Intro"]';

      // «перемотать на 10 секунд» зовут тем же словом skip, а автопропуск по такой кнопке улетел
      // бы в конец серии
      var NOT_INTRO = /forward|back|rewind|вперед|вперёд|назад/i;

      // видна ли кнопка человеку. kodik держит свою пустой и с opacity 0, и по одному display мы
      // зеркалили ее с первой секунды и до титров
      function isShown(el) {
        var r = el.getBoundingClientRect();
        if (r.width < 16 || r.height < 8) return false;
        for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
          var st = getComputedStyle(n);
          if (st.display === "none" || st.visibility === "hidden" || +st.opacity < 0.1) return false;
        }
        return true;
      }

      function origSkipText(el) {
        return (
          el.textContent.trim() ||
          el.getAttribute("aria-label") ||
          el.getAttribute("title") ||
          ""
        ).trim();
      }

      function findOrigSkipBtn() {
        var els = document.querySelectorAll(ORIG_SKIP_SELECTORS);
        for (var i = 0; i < els.length; i++) {
          var el = els[i];
          // у нашей собственной кнопки тоже skip в классе. однажды показавшись, она находила сама
          // себя, висела вечно, а клик по ней уходил в бесконечную рекурсию
          if (el.closest("#ym-player")) continue;
          // «пропустить через 15 с» в рекламе это не заставка
          if (inAdBox(el)) continue;
          var text = origSkipText(el);
          if (!text || text.length > 40) continue;
          if (NOT_INTRO.test(text + " " + (el.getAttribute("class") || ""))) continue;
          if (isShown(el)) return el;
        }
        return null;
      }

      // собираем качество из оригинального плеера. каждый плеер прячет это по-своему, блять
      function collectQualities() {
        var items = []; // [{label, el}]

        // kodik
        document
          .querySelectorAll(
            ".quality_button, [data-quality], .bespierde_quality_button",
          )
          .forEach(function (el) {
            var q = el.dataset.quality || el.textContent.trim();
            if (
              q &&
              q.length < 15 &&
              !items.some(function (r) {
                return r.label === q;
              })
            )
              items.push({ label: q, el: el });
          });
        if (items.length) return items;

        // allplay (alloha): кнопка "Качество" → кликаем → собираем подменю. костыль, но работает
        var qualityBtn = null;
        document
          .querySelectorAll('[data-allplay="settings"]')
          .forEach(function (btn) {
            var t = btn.textContent.toLowerCase();
            if (t.indexOf("качество") !== -1 || t.indexOf("quality") !== -1)
              qualityBtn = btn;
          });
        if (qualityBtn) {
          // запоминаем как allplay-quality для асинхронного сбора
          items._allplayQualityBtn = qualityBtn;
        }

        return items;
      }

      // какое качество стоит прямо сейчас. kodik метит его классом current, меню allplay через aria
      function isChosen(el) {
        return (
          el.getAttribute("aria-checked") === "true" ||
          /(^|\s)(current|active|selected)(\s|$)/.test(el.getAttribute("class") || "")
        );
      }

      var awaitingVideo = false;

      // auto: зовем себя сами внутри рамки, а не по просьбе. тогда esc нас не отменяет: он там
      // чаще значит «выйти из полного экрана»
      function activatePlayer(auto) {
        if (
          document.getElementById("ym-player") ||
          document.getElementById("ym-p-loading")
        )
          return;

        var v = readyVideo();
        // если видео готово и может воспроизводиться — сразу открываем
        if (v) {
          openP(v);
          return;
        }
        // ожидание уже запущено (повторный ym-open-player) — не дублируем слушатели
        if (awaitingVideo) return;
        awaitingVideo = true;

        // НЕ кликаем play в оригинальном плеере и НЕ показываем свой loading —
        // оба действия ломают VAST/HLS-цепочку allplay и выбивают видео в цикл
        // adtagstartloading. Вместо этого: пользователь сам тапает play на плеере
        // сайта. Как только видео заиграет — canplay/playing поднимут overlay
        // (media-события не всплывают, но capture-фаза на document их ловит).
        // Слушатели живут БЕЗ дедлайна: раньше ждал только 15-секундный poll,
        // и если после «следующей серии» юзер жал play позже — видео оставалось
        // в оригинальном плеере.

        // отмена ожидания по Escape
        function onEscLoading(ev) {
          if (ev.key === "Escape") {
            cleanup();
          }
        }
        if (!auto) document.addEventListener("keydown", onEscLoading);

        // события видео из тени наружу не выходят вообще, их надо ловить в самой тени
        var heard = [];
        function listen() {
          videoRoots().forEach(function (root) {
            if (heard.indexOf(root) >= 0) return;
            heard.push(root);
            root.addEventListener("canplay", onMediaReady, true);
            root.addEventListener("playing", onMediaReady, true);
          });
        }

        function cleanup() {
          awaitingVideo = false;
          clearInterval(pollTimer);
          document.removeEventListener("keydown", onEscLoading);
          heard.forEach(function (root) {
            root.removeEventListener("canplay", onMediaReady, true);
            root.removeEventListener("playing", onMediaReady, true);
          });
          var ld = document.getElementById("ym-p-loading");
          if (ld) ld.remove();
        }

        function onVideoReady() {
          var v2 = readyVideo();
          if (v2) {
            cleanup();
            openP(v2);
            return true;
          }
          return false;
        }

        function onMediaReady(e) {
          if (e.target && e.target.tagName === "VIDEO") onVideoReady();
        }
        listen();

        // просто ждём пока видео станет готовым. НЕ ретраим clickPlayOnce —
        // повторные клики во время загрузки HLS ломают SourceBuffer
        // (audio bufferAppendError → recoverMediaError → "по кадрово"-проигрывание).
        // poll — страховка первых секунд (видео могло стать готовым до навески
        // слушателей); по таймауту гаснет ТОЛЬКО poll, canplay/playing ждут дальше
        // он же находит новые тени. минуты хватает: плеер к этому времени себя уже построил
        var attempts = 0;
        var pollTimer = setInterval(function () {
          attempts++;
          if (onVideoReady()) return; // cleanup() уже вызван внутри
          listen();
          if (attempts >= 120) {
            clearInterval(pollTimer);
            console.log("[128 Player] видео не запущено за минуту — ждём play юзера");
          }
        }, 500);
      }

      // --- автозапуск после авто-переключения серии ---
      // «жмём play за юзера»: видео стартует, canplay ловят вечные слушатели
      // (activatePlayer / standalone-ветка) и оверлей поднимается сам.
      // У allplay DOM-клики ломают VAST-цепочку — там только video.play().
      var AUTOPLAY_BTN_SELECTORS =
        '.play_button, .vjs-big-play-button, [class*="play-button" i], ' +
        '[class*="play_button" i], [class*="bigplay" i], button[aria-label*="play" i]';

      function tryAutoplayNext() {
        if (!isInIframe) return;
        if (!getAutoSkip()) return;
        if (!consumeAutoNext()) return;
        startForUser();
      }
      var started = false;
      function startForUser() {
        if (started) return;
        started = true;
        var clicked = false;
        var played = false;
        var tries = 0;
        var iv = setInterval(function () {
          tries++;
          if (document.getElementById("ym-player")) {
            clearInterval(iv);
            return;
          }
          var v = mainVideo();
          if (v) {
            // видео уже поехало само — лезть не надо
            if (!v.paused) {
              clearInterval(iv);
              return;
            }
            // Ждём, пока в буфере появятся данные. play() по ещё пустому video,
            // пока балансер собирает HLS/MSE, вешает загрузку намертво — и
            // раньше он летел КАЖДУЮ секунду, пока видео не готово, чем и
            // добивал SourceBuffer. Теперь ровно один вызов, и только по делу.
            // Но некоторые плееры с preload="none" не начнут грузить, пока их
            // не попросишь, — таким через 4 секунды жмём play вслепую.
            if (v.readyState < 2 && tries < 5) return;
            if (played) return;
            played = true;
            try {
              var p = v.play();
              if (p && typeof p.then === "function") {
                p.then(
                  function () {
                    clearInterval(iv);
                  },
                  function () {
                    // автоплей запретили — пусть следующий тик попробует снова
                    played = false;
                  },
                );
              } else {
                clearInterval(iv);
              }
            } catch (ex) {
              played = false;
            }
          } else if (
            !clicked &&
            tries >= 2 &&
            !document.querySelector("[data-allplay]")
          ) {
            // видео ещё нет — один клик по кнопке плеера или по самому video.
            // elementFromPoint по центру НЕ используем: там может быть кликандер
            clicked = true;
            var btn = document.querySelector(AUTOPLAY_BTN_SELECTORS);
            var idle = document.querySelector("video");
            if (btn) btn.click();
            else if (idle) idle.click();
          }
          if (tries >= 15) clearInterval(iv);
        }, 1000);
      }
      if (!LIBRARY) tryAutoplayNext();

      // слушаем postMessage. кто пингует — тот и главный, мы подчиняемся.
      // источники фильтруем: команды — только от родительской цепочки (грид
      // сверху), pong/opened/closed — только от собственных child-iframe.
      // postMessage умеет слать любой сайт — посторонние окна идут мимо
      function isParentSource(src) {
        return src === window.parent || src === window.top;
      }
      // искать рамку в документе нельзя: cvh держит свою в тени, и querySelectorAll ее не видит.
      // parent и top у чужого окна прочесть можно, а подделать нет
      function isChildSource(src) {
        try {
          return !!src && src !== window && src.parent === window;
        } catch (ex) {
          return false;
        }
      }
      // рамка в рамке говорит сразу наверх, поэтому верхняя страница верит всему своему дереву
      function isOwnTree(src) {
        try {
          return !!src && src !== window && src.top === window;
        } catch (ex) {
          return false;
        }
      }
      function post(win, what) {
        try {
          win.postMessage(what, "*");
        } catch (ex) {}
      }

      // команды сверху достаются только прямым рамкам, а видео часто сидит на этаж ниже, и туда
      // не доходило ничего: ни «открой», ни «закрой». передаем дальше сами. кто опоздал родиться,
      // тому повторяем все, что уже сказано
      var kids = [];
      var told = { ping: false, open: false };
      function passDown(what) {
        if (!isInIframe) return; // верхняя страница командует, а не передает
        document.querySelectorAll("iframe").forEach(function (f) {
          if (f.contentWindow && kids.indexOf(f.contentWindow) < 0) post(f.contentWindow, what);
        });
        kids.forEach(function (kid) {
          post(kid, what);
        });
      }
      function greet(kid) {
        if (!isInIframe) return;
        if (told.ping) post(kid, "ym-player-ping");
        // место на сайте знаем мы, а не она: ее собственный адрес одинаков у всех тайтлов
        var note = { type: "ym-player-config", place: cfg.place || placeOfPage() };
        for (var k in cfg) note[k] = cfg[k];
        post(kid, note);
        if (told.open) post(kid, "ym-open-player");
      }

      function lockScroll(on) {
        document.documentElement.classList.toggle("ym-p-lock", on);
      }

      // наш плеер открыт в child-iframe → свой FAB на странице не нужен
      var iframePlayerOpen = false;
      function setFrameOpen(open) {
        iframePlayerOpen = open;
        var fab = document.getElementById("ym-p-fab");
        if (fab) fab.style.display = open ? "none" : "flex";
      }

      function onCommand(e) {
        var data = e.data;
        if (data === "ym-player-ping") {
          if (!isParentSource(e.source)) return;
          managed = true;
          told.ping = true;
          var fab = document.getElementById("ym-p-fab");
          if (fab) fab.style.display = "none";
          try { e.source.postMessage("ym-player-pong", "*"); }
          catch (ex) { window.top.postMessage("ym-player-pong", "*"); }
          passDown(data);
          return;
        }
        // рамка внутри нас проснулась и ждет указаний
        if (data === "ym-player-ready") {
          if (!isChildSource(e.source)) return;
          kids = kids.filter(function (kid) {
            return !kid.closed;
          });
          if (kids.indexOf(e.source) < 0) kids.push(e.source);
          greet(e.source);
          return;
        }
        // pong от iframe — значит грид обнаружил плеер, FAB не нужен
        if (data === "ym-player-pong") {
          if (!isChildSource(e.source)) return;
          managed = true;
          var fab = document.getElementById("ym-p-fab");
          if (fab) fab.style.display = "none";
          return;
        }
        // плеер в iframe открылся/закрылся — прячем/возвращаем свой FAB
        // ушел на следующую серию это тоже «закрылся»: «closed» он в этот раз не шлет, см. bNext
        if (
          data === "ym-player-opened" ||
          data === "ym-player-closed" ||
          data === "ym-next-episode"
        ) {
          if (isOwnTree(e.source)) setFrameOpen(data === "ym-player-opened");
          // мы сами рамка, а плеер открылся этажом ниже: прячем и свою полосу прокрутки
          else if (isChildSource(e.source)) lockScroll(data === "ym-player-opened");
          return;
        }
        if (data === "ym-close-player") {
          if (!isParentSource(e.source)) return;
          told.open = false;
          var closeBtn = document.querySelector(".ym-p-close");
          if (closeBtn) closeBtn.click();
          passDown(data);
          return;
        }
        if (data && data.type === "ym-player-config") {
          if (!isParentSource(e.source)) return;
          applyConfig(data);
          if (data.adblock === true || data.adblock === false) saveAdBlock(data.adblock);
          if (data.adblock !== undefined) adFilterOn = data.adblock === true;
          if (data.autoplay) startForUser();
          passDown(data);
          return;
        }
        if (data !== "ym-open-player") return;
        if (!isParentSource(e.source)) return;
        told.open = true;
        activatePlayer();
        passDown(data);
      }

      // --- блокировщик рекламы ---
      // режем сами запросы к рекламным сетям, ролик тогда просто не находится, и плеер идет дальше.
      // страницу не обманываем: ни поддельных ответов, ни масок от проверок. заметил плеер и не
      // играет, значит владелец выключает фильтр в настройках, и все
      // это фильтр для tampermonkey, где другого нет: он ставится после скриптов страницы и ловит
      // только то, что плеер спросил позже. в расширении и в приложении запросы режет браузер
      var adFilterOn = getAdBlock();
      function isAdUrl(address) {
        var url;
        try {
          url = new URL(address, location.href);
        } catch (ex) {
          return false;
        }
        return AD_HOSTS.some(function (entry) {
          var cut = entry.indexOf("/");
          var host = cut < 0 ? entry : entry.slice(0, cut);
          // точка перед хостом обязательна: иначе вместе с xcec.ru закрылся бы и notxcec.ru
          return (
            (url.hostname === host || url.hostname.endsWith("." + host)) &&
            url.pathname.indexOf(cut < 0 ? "/" : entry.slice(cut)) === 0
          );
        });
      }
      function installAdFilter() {
        // такого адреса нет, и браузер сам честно ответит ошибкой сети. придумывать ошибку руками
        // нельзя: у запроса полдюжины событий, хоть одно забудешь, и плеер ждет вечно
        var NOWHERE = "blob:null/ym-ad";
        function cut(address) {
          return adFilterOn && isAdUrl(address);
        }
        var open = XMLHttpRequest.prototype.open;
        XMLHttpRequest.prototype.open = function (method, address) {
          var args = Array.prototype.slice.call(arguments);
          if (cut(address)) args[1] = NOWHERE;
          return open.apply(this, args);
        };
        var load = window.fetch;
        if (load) {
          window.fetch = function (what) {
            var address = what && what.url ? what.url : what;
            return cut(address) ? load.call(window, NOWHERE) : load.apply(window, arguments);
          };
        }
        [HTMLScriptElement, HTMLIFrameElement].forEach(function (kind) {
          var src = Object.getOwnPropertyDescriptor(kind.prototype, "src");
          if (!src || !src.set) return;
          Object.defineProperty(kind.prototype, "src", {
            configurable: true,
            enumerable: src.enumerable,
            get: src.get,
            set: function (address) {
              src.set.call(this, cut(address) ? NOWHERE : address);
            },
          });
        });
      }

      if (!LIBRARY) {
        // только внутри рамок: там плеер. на обычных страницах чужие запросы не наше дело
        if (isInIframe && HOST.adblock !== "host") installAdFilter();
        window.addEventListener("message", onCommand);
        if (isInIframe) {
          post(window.top, "ym-player-ready");
          if (window.parent !== window.top) post(window.parent, "ym-player-ready");
        }
      }

      // opts есть только у mount: там вместо настоящего видео его двойник, который говорит с чужой
      // рамкой сообщениями. двигать нечего, поэтому просто ложимся поверх opts.stage
      function openP(video, opts) {
        if (document.getElementById("ym-player")) return null;
        var stage = opts ? opts.stage : null;

        // прячем FAB пока плеер открыт
        var fab = document.getElementById("ym-p-fab");
        if (fab) fab.style.display = "none";

        var wasPaused = video.paused;
        var origStyle = "";
        // parentNode, а не parentElement: у видео в тени родитель это сама тень, а она не элемент
        var origParent = null;
        var origNext = null;
        if (!stage) {
          origStyle = video.getAttribute("style") || "";
          origParent = video.parentNode;
          origNext = video.nextSibling;
          video.removeAttribute("style");
        }

        // что случилось, говорим наверх. в mount наверху никого, там обычные обработчики
        function tell(what) {
          if (opts) {
            var heard = {
              "ym-player-closed": opts.onClose,
              "ym-next-episode": opts.onNext,
              "ym-player-fullscreen": opts.onFullscreen,
            }[what];
            if (heard) heard();
          } else if (isInIframe || what === "ym-next-episode") {
            post(window.top, what);
            if (window.parent !== window.top) post(window.parent, what);
          }
        }

        // длины может еще не быть, и раньше Math.min(NaN) прилетал прямо в currentTime, а тот на
        // такое кидает исключение и роняет обработчик
        function seekTo(sec) {
          if (!isFinite(sec)) return;
          var end = isFinite(video.duration) && video.duration > 0 ? video.duration : Infinity;
          try {
            video.currentTime = Math.max(0, Math.min(end, sec));
          } catch (ex) {}
        }
        function playIt() {
          quiet(function () {
            return video.play();
          });
        }
        function togglePlay() {
          video.paused ? playIt() : video.pause();
        }

        var ov = document.createElement("div");
        ov.id = "ym-player";
        if (stage) {
          ov.className = "ym-p-stage";
          ov.tabIndex = -1; // чтобы клавиши было кому слушать, см. конец openP
        }
        var cl = document.createElement("div");
        cl.className = "ym-p-close";
        cl.title = tx("close");
        cl.innerHTML = PICO.close;
        var ct = document.createElement("div");
        ct.className = "ym-p-controls";

        var bPlay = btn(PICO.play, tx("play"));
        var prog = document.createElement("div");
        prog.className = "ym-p-prog";
        var pBuf = document.createElement("div");
        pBuf.className = "ym-p-buf";
        var pBar = document.createElement("div");
        pBar.className = "ym-p-bar";
        var pThumb = document.createElement("div");
        pThumb.className = "ym-p-thumb";
        pBar.appendChild(pThumb);
        var pBubble = document.createElement("div");
        pBubble.className = "ym-p-bubble";
        pBubble.textContent = "0:00";
        prog.append(pBuf, pBar, pBubble);

        var time = document.createElement("span");
        time.className = "ym-p-time";
        time.textContent = fmt(video.currentTime) + " / " + fmt(video.duration);

        var vw = document.createElement("div");
        vw.className = "ym-p-vol";
        var bVol = btn(PICO.vol, tx("mute"));
        var vol = document.createElement("input");
        vol.type = "range";
        vol.min = "0";
        vol.max = "1";
        vol.step = "0.05";
        vol.value = String(video.volume);
        vw.append(bVol, vol);

        var savedSpd = getSavedSpeed();
        var targetSpeed = savedSpd;
        video.playbackRate = savedSpd;
        // защита от сброса скорости оригинальным плеером
        function onRateChange() {
          if (Math.abs(video.playbackRate - targetSpeed) > 0.01) {
            video.playbackRate = targetSpeed;
          }
        }
        video.addEventListener("ratechange", onRateChange);
        // кнопка +90с (скип интро)
        var bSkip90 = btn(PICO.skip90, tx("plus90"));
        bSkip90.addEventListener("click", function (e) {
          e.stopPropagation();
          seekTo(video.currentTime + 90);
        });

        var bPip = btn(PICO.pip, tx("pip"));
        if (!video.requestPictureInPicture) bPip.style.display = "none";
        var bFs = btn(PICO.fs, tx("full"));

        // --- skip-кнопка (авто) ---
        // Два режима: 1) по таймингам из URL (kodik), 2) зеркало оригинальной кнопки (alloha и др.)
        var skipBtn = document.createElement("div");
        skipBtn.className = "ym-p-skip";
        skipBtn.textContent = tx("skip");
        var origSkipRef = null; // ссылка на оригинальную кнопку (для alloha)
        // отрезки серии: сперва те, что прислало приложение, а без них те, что лежат в адресе
        var hostSkips = readSkips(cfg.skips);
        function ranges() {
          return hostSkips.length ? hostSkips : skipRanges;
        }
        function rangeNow() {
          return ranges().filter(function (r) {
            return video.currentTime >= r.start && video.currentTime < r.end;
          })[0];
        }
        skipBtn.addEventListener("click", function (e) {
          e.stopPropagation();
          // если есть оригинальная кнопка — кликаем по ней
          if (origSkipRef) {
            origSkipRef.click();
            skipBtn.classList.remove("visible");
            return;
          }
          // иначе используем skipRanges (kodik)
          var sr = rangeNow();
          if (sr) seekTo(sr.end);
        });

        // --- кнопка следующей серии ---
        var bNext = btn(PICO.next, tx("next"));
        bNext.addEventListener("click", function (e) {
          e.stopPropagation();
          // закрываем плеер и отправляем команду родителю
          // «closed» при этом не шлем: для грида это «юзер закрыл сам», и он выключал наш плеер
          // насовсем. нажал «дальше» один раз, и со следующей серии опять чужой плеер
          // а если приложение обещало следующую серию (next: true), то и закрываться незачем: оно
          // сейчас выкинет всю рамку, и чужой плеер только мелькнул бы на полсекунды
          if (cfg.next === true) video.pause();
          else closeP(true);
          tell("ym-next-episode");
        });
        // последняя серия, дальше идти некуда
        function syncNext() {
          bNext.style.display = cfg.next === false ? "none" : "";
        }
        syncNext();

        // --- автопропуск: только state. UI — в settings-dropdown (см. ниже).
        // _asItemRef выставится, когда settings-пункт будет создан.
        var autoSkipOn = getAutoSkip();
        var _asItemRef = null;
        function toggleAutoSkip() {
          autoSkipOn = !autoSkipOn;
          saveAutoSkip(autoSkipOn);
          if (_asItemRef) {
            _asItemRef.classList.toggle("active", autoSkipOn);
            _asItemRef.textContent = tx(autoSkipOn ? "on" : "off");
          }
        }

        // авто-переключение на следующую серию по окончанию видео
        function onVideoEnded() {
          if (autoSkipOn && cfg.next !== false) {
            // новый документ iframe увидит маркер и сам нажмёт play
            if (!stage) markAutoNext();
            bNext.click();
          }
        }
        video.addEventListener("ended", onVideoEnded);

        // --- единый settings dropdown (качество / скорость / автопропуск) ---
        // одна шестерёнка в баре — клик раскрывает popup с тремя секциями.
        var settingsWrap = document.createElement("div");
        settingsWrap.className = "ym-p-popup";
        var settingsBtn = document.createElement("span");
        settingsBtn.className = "ym-p-speed ym-p-settings-btn";
        settingsBtn.title = tx("settings");
        settingsBtn.innerHTML = PICO.gear;
        var settingsMenu = document.createElement("div");
        settingsMenu.className = "ym-p-popup-menu ym-p-settings-menu";
        settingsWrap.append(settingsBtn, settingsMenu);

        // collapsible=true — заголовок кликабельный, список скрыт по умолчанию,
        // справа показывается текущее значение (1080p, 1x и т. п.). Открытие
        // одной секции закрывает остальные collapsible-секции (accordion).
        function makeSection(title, collapsible) {
          var sect = document.createElement("div");
          sect.className = "ym-p-section";
          var t, val = null;
          if (collapsible) {
            t = document.createElement("button");
            t.className = "ym-p-section-head";
            var lbl = document.createElement("span");
            lbl.textContent = title;
            val = document.createElement("span");
            val.className = "ym-p-section-val";
            t.append(lbl, val);
            t.addEventListener("click", function (e) {
              e.stopPropagation();
              var wasOpen = sect.classList.contains("open");
              settingsMenu
                .querySelectorAll(".ym-p-section.open")
                .forEach(function (s) {
                  s.classList.remove("open");
                });
              if (!wasOpen) sect.classList.add("open");
            });
          } else {
            t = document.createElement("div");
            t.className = "ym-p-section-title";
            t.textContent = title;
          }
          var list = document.createElement("div");
          list.className = collapsible ? "ym-p-section-body" : "";
          sect.append(t, list);
          return { sect: sect, list: list, val: val };
        }

        var qSect = makeSection(tx("quality"), true);
        var spdSect = makeSection(tx("speed"), true);
        var asSect = makeSection(tx("autoskip"), false);

        // пока качество не собрали — скрываем секцию
        qSect.sect.style.display = "none";

        function fmtSpeed(sp) {
          return sp + "x";
        }

        // не каждая чужая рамка слушает команду скорости. меню, которое ничего не меняет, хуже, чем
        // никакого
        if (cfg.speed === false) spdSect.sect.style.display = "none";

        // --- заполняем Скорость ---
        spdSect.val.textContent = fmtSpeed(savedSpd);
        SPEEDS.forEach(function (sp) {
          var it = document.createElement("button");
          it.className = "ym-p-popup-item";
          if (sp === savedSpd) it.classList.add("active");
          it.textContent = fmtSpeed(sp);
          it.addEventListener("click", function (e) {
            e.stopPropagation();
            targetSpeed = sp;
            video.playbackRate = sp;
            saveSpeed(sp);
            spdSect.val.textContent = fmtSpeed(sp);
            spdSect.list
              .querySelectorAll(".ym-p-popup-item")
              .forEach(function (x) {
                x.classList.toggle("active", x === it);
              });
            // выбрали значение — секцию схлопываем, чтобы юзер не закрывал руками
            spdSect.sect.classList.remove("open");
          });
          spdSect.list.appendChild(it);
        });

        // --- Автопропуск (toggle) ---
        var asItem = document.createElement("button");
        asItem.className = "ym-p-popup-item" + (autoSkipOn ? " active" : "");
        asItem.textContent = tx(autoSkipOn ? "on" : "off");
        asItem.title = tx("autoskipHint");
        asItem.addEventListener("click", function (e) {
          e.stopPropagation();
          toggleAutoSkip();
        });
        asSect.list.appendChild(asItem);
        _asItemRef = asItem;

        settingsMenu.append(qSect.sect, spdSect.sect, asSect.sect);

        // реклама: выключатель только там, где режем ее мы сами. когда это делает браузер или
        // приложение, он живет у них, а второй только врал бы
        if (isInIframe && !stage && HOST.adblock !== "host" && cfg.adblock !== "host") {
          var adSect = makeSection(tx("ads"), false);
          var adItem = document.createElement("button");
          var syncAds = function () {
            adItem.className = "ym-p-popup-item" + (getAdBlock() ? " active" : "");
            adItem.textContent = tx(getAdBlock() ? "adsCut" : "adsShow");
          };
          adItem.title = tx("adsHint");
          adItem.addEventListener("click", function (e) {
            e.stopPropagation();
            adFilterOn = !getAdBlock();
            saveAdBlock(adFilterOn);
            syncAds();
          });
          syncAds();
          adSect.list.appendChild(adItem);
          settingsMenu.append(adSect.sect);
        }

        settingsBtn.addEventListener("click", function (e) {
          e.stopPropagation();
          var willOpen = !settingsMenu.classList.contains("open");
          settingsMenu.classList.toggle("open");
          // на каждое открытие popup'а — все секции свёрнуты заново, чтобы
          // юзер не видел "залипшую" Скорость/Качество с прошлого раза
          if (willOpen) {
            settingsMenu
              .querySelectorAll(".ym-p-section.open")
              .forEach(function (s) {
                s.classList.remove("open");
              });
            settingsMenu.scrollTop = 0;
          }
        });

        // --- Качество ---
        var savedQ = getSavedQuality();
        function fillQualityMenu(items) {
          if (!items.length) return;
          qSect.list.innerHTML = "";
          var autoClicked = false;
          var activeLabel = null;
          // что уже играет, знает сам плеер. не говорит, тогда подписываем первым, как и раньше
          var chosen = items.filter(function (qObj) {
            return qObj.el && isChosen(qObj.el);
          })[0];
          var known = items.some(function (qObj) {
            return qObj.label === savedQ;
          });
          items.forEach(function (qObj) {
            var it = document.createElement("button");
            it.className = "ym-p-popup-item";
            it.textContent = qObj.label;
            it.addEventListener("click", function (e) {
              e.stopPropagation();
              if (qObj.el) qObj.el.click();
              saveQuality(qObj.label);
              qSect.val.textContent = qObj.label;
              qSect.list
                .querySelectorAll(".ym-p-popup-item")
                .forEach(function (x) {
                  x.classList.toggle("active", x === it);
                });
              // выбрали значение — секцию схлопываем, чтобы юзер не закрывал руками
              qSect.sect.classList.remove("open");
            });
            if (known ? qObj.label === savedQ : qObj === chosen) {
              it.classList.add("active");
              activeLabel = qObj.label;
              // сохраненное качество уже стоит, и клик по нему только перезагрузил бы видео с нуля
              if (known && qObj !== chosen && !autoClicked && qObj.el) {
                autoClicked = true;
                setTimeout(function () {
                  qObj.el.click();
                }, 300);
              }
            }
            qSect.list.appendChild(it);
          });
          // если сохранённого качества нет в списке — берём первое как fallback
          qSect.val.textContent = activeLabel || (items[0] && items[0].label) || "";
          qSect.sect.style.display = "";
        }

        // пробуем собрать quality
        var qIntervals = []; // для очистки при closeP
        var initQ = stage ? [] : collectQualities();
        if (stage) {
          // качество переключает чужая рамка, а достать до ее кнопок отсюда нельзя
        } else if (initQ.length) {
          fillQualityMenu(initQ);
        } else if (initQ._allplayQualityBtn) {
          // allplay: нужно кликнуть кнопку, подождать рендер, собрать пункты
          var aqBtn = initQ._allplayQualityBtn;
          // ждём когда видео заиграет и allplay будет готов
          var qAtt = 0;
          var qIv = setInterval(function () {
            qAtt++;
            aqBtn.click();
            setTimeout(function () {
              var found = [];
              document
                .querySelectorAll('[role="menuitemradio"], [role="menuitem"]')
                .forEach(function (mi) {
                  if (mi.getAttribute("aria-haspopup") === "true") return;
                  if (mi.getAttribute("data-allplay") === "settings") return;
                  var t = mi.textContent.trim();
                  var m = t.match(/(\d{3,4}p)/i);
                  if (
                    m &&
                    !found.some(function (f) {
                      return f.label === m[1];
                    })
                  ) {
                    found.push({ label: m[1], el: mi });
                  }
                });
              var backBtn = document.querySelector(
                '[data-allplay="back"], .allplay__menu__back',
              );
              if (backBtn) backBtn.click();
              var closeMenu = document.querySelector(".allplay__menu");
              if (closeMenu) closeMenu.style.display = "none";
              setTimeout(function () {
                if (closeMenu) closeMenu.style.display = "";
              }, 50);

              if (found.length) {
                fillQualityMenu(found);
                clearInterval(qIv);
              }
            }, 200);
            if (qAtt >= 8) clearInterval(qIv);
          }, 800);
          qIntervals.push(qIv);
        } else {
          // generic fallback — пробуем с задержкой
          var qAtt2 = 0;
          var qIv2 = setInterval(function () {
            qAtt2++;
            var q = collectQualities();
            if (q.length) {
              fillQualityMenu(q);
              clearInterval(qIv2);
            }
            if (qAtt2 >= 8) clearInterval(qIv2);
          }, 500);
          qIntervals.push(qIv2);
        }

        // закрытие popup по клику вне
        function onDocClickPopup() {
          settingsMenu.classList.remove("open");
        }
        document.addEventListener("click", onDocClickPopup);

        ct.append(
          bPlay,
          bNext,
          bSkip90,
          prog,
          time,
          vw,
          settingsWrap,
          bPip,
          bFs,
        );

        // --- зоны перемотки ±5с (даблклик слева/справа по видео) ---
        var zones = document.createElement("div");
        zones.className = "ym-p-zones";
        var zoneL = document.createElement("div");
        zoneL.className = "ym-p-zone";
        var zoneR = document.createElement("div");
        zoneR.className = "ym-p-zone";
        var icoL = document.createElement("div");
        icoL.className = "ym-p-zone-icon";
        icoL.innerHTML = PICO.rew5 + "<span>" + tx("back5") + "</span>";
        var icoR = document.createElement("div");
        icoR.className = "ym-p-zone-icon";
        icoR.innerHTML = PICO.fwd5 + "<span>" + tx("forward5") + "</span>";
        zoneL.appendChild(icoL);
        zoneR.appendChild(icoR);
        zones.append(zoneL, zoneR);

        // центральная иконка play/pause
        var centerIco = document.createElement("div");
        centerIco.className = "ym-p-center-ico";
        var centerTimer = null;

        // спиннер буферизации
        var bufSpinner = document.createElement("div");
        bufSpinner.className = "ym-p-buffering";
        bufSpinner.innerHTML = '<div class="ym-spinner"></div>';
        var bufTimer = null;
        function onWaiting() {
          // показываем спиннер с небольшой задержкой (чтобы не мигать на коротких буферизациях)
          if (bufTimer) clearTimeout(bufTimer);
          bufTimer = setTimeout(function () {
            bufSpinner.classList.add("visible");
          }, 300);
        }
        function onCanPlay() {
          if (bufTimer) {
            clearTimeout(bufTimer);
            bufTimer = null;
          }
          bufSpinner.classList.remove("visible");
        }
        video.addEventListener("waiting", onWaiting);
        video.addEventListener("playing", onCanPlay);
        video.addEventListener("seeked", onCanPlay);
        video.addEventListener("canplay", onCanPlay);

        function flashIcon(ico) {
          ico.classList.add("flash");
          setTimeout(function () {
            ico.classList.remove("flash");
          }, 400);
        }
        function flashCenter(svgHtml) {
          centerIco.innerHTML = svgHtml;
          centerIco.classList.remove("flash");
          void centerIco.offsetWidth; // reflow для рестарта анимации
          centerIco.classList.add("flash");
          if (centerTimer) clearTimeout(centerTimer);
          centerTimer = setTimeout(function () {
            centerIco.classList.remove("flash");
          }, 500);
        }

        // общий флаг drag — зоны должны его видеть
        var drag = false;

        // double-tap/double-click: лево -5с, право +5с (unified для mouse и touch)
        var lastTapTime = 0,
          lastTapZone = null;
        function handleDoubleTap(zone, seekFn, ico) {
          var now = Date.now();
          if (lastTapZone === zone && now - lastTapTime < 350) {
            // double-tap
            lastTapTime = 0;
            lastTapZone = null;
            if (clickTimer) {
              clearTimeout(clickTimer);
              clickTimer = null;
            }
            seekFn();
            flashIcon(ico);
            return true;
          }
          lastTapTime = now;
          lastTapZone = zone;
          return false;
        }

        // одиночный клик/tap на зонах — play/pause, но НЕ если был drag или double-tap
        // пальцем первый тап только показывает спрятанные кнопки, иначе на телефоне до них не
        // добраться, не поставив серию на паузу
        var clickTimer = null;
        var revealed = false;
        function zoneInteract(zone, e) {
          e.stopPropagation();
          if (drag) return;
          // проверяем double-tap
          var seekFn, ico;
          if (zone === zoneL) {
            seekFn = function () {
              seekTo(video.currentTime - 5);
            };
            ico = icoL;
          } else {
            seekFn = function () {
              seekTo(video.currentTime + 5);
            };
            ico = icoR;
          }
          var onlyShow = revealed;
          revealed = false;
          if (handleDoubleTap(zone, seekFn, ico)) return;
          if (onlyShow) return;
          // одиночный — play/pause с задержкой (ждём возможный второй tap)
          if (clickTimer) {
            clearTimeout(clickTimer);
            clickTimer = null;
            return;
          }
          clickTimer = setTimeout(function () {
            clickTimer = null;
            togglePlay();
          }, 350);
        }
        zoneL.addEventListener("click", function (e) {
          zoneInteract(zoneL, e);
        });
        zoneR.addEventListener("click", function (e) {
          zoneInteract(zoneR, e);
        });

        if (stage) {
          ov.append(cl, skipBtn, zones, centerIco, bufSpinner, ct);
          stage.appendChild(ov);
          ov.focus({ preventScroll: true });
        } else {
          ov.append(cl, skipBtn, video, zones, centerIco, bufSpinner, ct);
          document.body.appendChild(ov);
          lockScroll(true);
        }
        // top-страница прячет свой FAB «128 Player», пока оверлей открыт в iframe
        tell("ym-player-opened");
        // восстанавливаем сохранённый таймкод
        // приложение может помнить место само: тогда наше хранилище молчит, иначе два разных места
        // дергали бы серию туда и сюда. его место берем один раз, а не при каждом открытии
        var ownPlace = !stage && cfg.resume !== false;
        var savedTime = +cfg.startAt || (ownPlace ? getSavedTime() : 0);
        cfg.startAt = 0;
        if (savedTime > 0) {
          function applyTime() {
            if (video.duration && savedTime < video.duration - 2)
              seekTo(savedTime);
          }
          if (video.duration) {
            applyTime();
          } else {
            // duration ещё не готов — пробуем через первый timeupdate (loadedmetadata мог уже пройти)
            function onFirstUpdate() {
              video.removeEventListener("timeupdate", onFirstUpdate);
              video.removeEventListener("loadedmetadata", onFirstUpdate);
              applyTime();
            }
            video.addEventListener("timeupdate", onFirstUpdate);
            video.addEventListener("loadedmetadata", onFirstUpdate);
          }
        }
        // play() может быть заблокирован autoplay policy если user activation
        // истёк (например, после авто-открытия overlay). Глушим unhandled rejection —
        // видео просто останется на паузе, пользователь тыкнет play сам.
        // чужую рамку не трогаем: там серия либо уже идет, либо владелец сам ее остановил
        if (!stage) playIt();

        // блокируем события от плеера-хоста
        ov.addEventListener("mousedown", function (e) {
          e.stopPropagation();
        });
        ov.addEventListener("touchstart", function (e) {
          e.stopPropagation();
        });

        // auto-hide
        var ht;
        function show() {
          ct.classList.remove("hidden");
          cl.style.opacity = "1";
          ov.style.cursor = "";
          clearTimeout(ht);
          ht = setTimeout(function () {
            // открытое меню не прячем: раньше оно исчезало прямо под рукой
            if (!video.paused && !settingsMenu.classList.contains("open")) {
              ct.classList.add("hidden");
              cl.style.opacity = "0";
              ov.style.cursor = "none";
            }
          }, 3000);
        }
        ov.addEventListener("mousemove", show);
        ov.addEventListener("touchstart", function () {
          revealed = ct.classList.contains("hidden");
          show();
        }, { passive: true });
        show();

        // реклама плеера крутится в соседнем видео под нами. уходим с экрана, пусть ее видно и
        // можно закрыть ее же кнопкой, и возвращаемся, когда она кончится
        var away = false;
        function setAway(on) {
          if (away === on) return;
          away = on;
          ov.classList.toggle("ym-p-away", on);
          if (!on) show();
        }
        var adWatch = stage
          ? 0
          : setInterval(function () {
              setAway(adOnScreen());
            }, 500);

        // видео могло играть еще до нас, тогда события play не будет, и значок врал бы до первой паузы
        bPlay.innerHTML = video.paused ? PICO.play : PICO.pause;
        var skipNextFlash = true; // не мигать при первом play() после открытия
        function syncP() {
          var isPaused = video.paused;
          bPlay.innerHTML = isPaused ? PICO.play : PICO.pause;
          if (skipNextFlash) {
            skipNextFlash = false;
            return;
          }
          // play → показываем ▶, pause → показываем ⏸
          flashCenter(isPaused ? PICO.pause : PICO.play);
        }
        function onPause() {
          syncP();
          show();
        }
        video.addEventListener("play", syncP);
        video.addEventListener("pause", onPause);
        bPlay.addEventListener("click", togglePlay);
        // play/pause по клику на видео теперь через зоны (с поддержкой даблклика)

        var lastTimeSave = 0;
        var clickedSkip = null; // оригинальная кнопка, по которой автопропуск уже нажал
        function onTimeUpdate() {
          if (!video.duration) return;
          // не перезаписываем бар пока юзер тянет
          if (!drag) {
            pBar.style.width = (video.currentTime / video.duration) * 100 + "%";
            time.textContent = fmt(video.currentTime) + " / " + fmt(video.duration);
          }
          // сохраняем таймкод каждые 5 секунд
          var now = Date.now();
          if (now - lastTimeSave > 5000) {
            lastTimeSave = now;
            if (ownPlace) saveTime(video.currentTime);
          }

          // skip: режим 1 — по таймингам из URL (kodik)
          if (ranges().length) {
            var activeSkip = rangeNow();
            origSkipRef = null;
            // автопропуск: сразу скипаем, но один раз. вернулся в заставку сам, значит хочет ее
            // видеть, а раньше его выкидывало обратно при каждой попытке
            if (activeSkip && autoSkipOn && !activeSkip.done) {
              activeSkip.done = true;
              skipBtn.classList.remove("visible");
              seekTo(activeSkip.end);
            } else if (activeSkip) {
              skipBtn.textContent = skipLabel(activeSkip.kind);
              skipBtn.classList.add("visible");
            } else {
              skipBtn.classList.remove("visible");
            }
          } else if (!stage) {
            // skip: режим 2 — зеркалим оригинальную кнопку (alloha и др.)
            var origBtn = findOrigSkipBtn();
            if (origBtn) {
              // автопропуск: кликаем оригинальную кнопку
              // тоже один раз на кнопку: событие времени идет четыре раза в секунду, и столько же
              // раз мы долбили бы по ней, пока плеер ее убирает
              if (autoSkipOn && origBtn !== clickedSkip) {
                clickedSkip = origBtn;
                origBtn.click();
              } else {
                origSkipRef = origBtn;
                skipBtn.textContent = origSkipText(origBtn);
                skipBtn.classList.add("visible");
              }
            } else {
              origSkipRef = null;
              clickedSkip = null;
              skipBtn.classList.remove("visible");
            }
          }
        }
        video.addEventListener("timeupdate", onTimeUpdate);
        function onProgress() {
          if (video.buffered.length && video.duration)
            pBuf.style.width =
              (video.buffered.end(video.buffered.length - 1) / video.duration) *
                100 +
              "%";
        }
        video.addEventListener("progress", onProgress);

        // drag уже объявлен выше (общий флаг с зонами)
        var dragPct = 0;
        var wasPlayingBeforeDrag = false;
        function pctFromEvent(e) {
          var r = prog.getBoundingClientRect();
          var clientX = e.touches ? e.touches[0].clientX : e.clientX;
          return Math.max(0, Math.min(1, (clientX - r.left) / r.width));
        }
        function showBubble(pct) {
          if (!video.duration) return;
          pBubble.textContent = fmt(pct * video.duration);
          // позиционируем бабл, не давая ему вылезти за края прогресс-бара
          var progW = prog.offsetWidth;
          var bubbleW = pBubble.offsetWidth || 40;
          var rawX = pct * progW;
          var minX = bubbleW / 2 + 2;
          var maxX = progW - bubbleW / 2 - 2;
          var clampedX = Math.max(minX, Math.min(maxX, rawX));
          pBubble.style.left = clampedX + "px";
          pBubble.classList.add("visible");
        }
        function hideBubble() {
          pBubble.classList.remove("visible");
        }
        function updateBarVisual(pct) {
          pBar.style.width = pct * 100 + "%";
          showBubble(pct);
          if (video.duration) {
            time.textContent = fmt(pct * video.duration) + " / " + fmt(video.duration);
          }
        }
        function startDrag(e) {
          drag = true;
          prog.classList.add("dragging");
          wasPlayingBeforeDrag = !video.paused;
          if (wasPlayingBeforeDrag) {
            skipNextFlash = true;
            video.pause();
          }
          dragPct = pctFromEvent(e);
          updateBarVisual(dragPct);
        }
        function stopDrag() {
          prog.classList.remove("dragging");
          hideBubble();
          document.removeEventListener("mousemove", onDragMove, true);
          document.removeEventListener("mouseup", onDragEnd, true);
          document.removeEventListener("mouseleave", onDragEnd, true);
          document.removeEventListener("touchmove", onTouchDragMove, true);
          document.removeEventListener("touchend", onDragEnd, true);
          document.removeEventListener("touchcancel", onDragEnd, true);
          window.removeEventListener("blur", onDragEnd);
          if (drag)
            setTimeout(function () {
              drag = false;
            }, 50);
        }
        function onDragMove(e) {
          if (!drag) {
            stopDrag();
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          dragPct = pctFromEvent(e);
          updateBarVisual(dragPct);
        }
        function onTouchDragMove(e) {
          if (!drag) {
            stopDrag();
            return;
          }
          e.preventDefault();
          e.stopPropagation();
          dragPct = pctFromEvent(e);
          updateBarVisual(dragPct);
        }
        function onDragEnd() {
          if (drag) {
            if (video.duration) seekTo(dragPct * video.duration);
            if (wasPlayingBeforeDrag) {
              skipNextFlash = true;
              playIt();
            }
          }
          stopDrag();
        }
        // hover на прогресс-баре — показываем бабл с таймкодом
        prog.addEventListener("mousemove", function (e) {
          if (drag) return; // при drag бабл уже обновляется через updateBarVisual
          showBubble(pctFromEvent(e));
        });
        prog.addEventListener("mouseleave", function () {
          if (!drag) hideBubble();
        });
        // mouse
        prog.addEventListener("mousedown", function (e) {
          e.preventDefault();
          e.stopPropagation();
          startDrag(e);
          document.addEventListener("mousemove", onDragMove, true);
          document.addEventListener("mouseup", onDragEnd, true);
          document.addEventListener("mouseleave", onDragEnd, true);
          // ушли из окна с зажатой кнопкой. раньше перетаскивание просто бросали, и серия оставалась
          // на паузе, хотя ее никто не останавливал
          window.addEventListener("blur", onDragEnd);
        });
        // touch
        prog.addEventListener("touchstart", function (e) {
          e.preventDefault();
          e.stopPropagation();
          startDrag(e);
          document.addEventListener("touchmove", onTouchDragMove, true);
          document.addEventListener("touchend", onDragEnd, true);
          document.addEventListener("touchcancel", onDragEnd, true);
        });

        // звук меняют ползунком, стрелками, клавишей и сам плеер сайта. рисуем по самому видео, а
        // не по тому, что нажали: иначе значок врал бы
        function syncVol() {
          var silent = video.muted || video.volume === 0;
          bVol.innerHTML = silent ? PICO.volM : PICO.vol;
          vol.value = String(video.muted ? 0 : video.volume);
        }
        function setVolume(level) {
          video.volume = Math.max(0, Math.min(1, level));
          video.muted = false; // прибавил громкость, значит хочет слышать
          syncVol();
        }
        function toggleMute() {
          video.muted = !video.muted;
          syncVol();
        }
        video.addEventListener("volumechange", syncVol);
        syncVol();
        vol.addEventListener("input", function () {
          setVolume(+vol.value);
        });
        bVol.addEventListener("click", toggleMute);
        bPip.addEventListener("click", function () {
          quiet(function () {
            if (document.pictureInPictureElement) return document.exitPictureInPicture();
            return video.requestPictureInPicture && video.requestPictureInPicture();
          });
        });

        var isIOS =
          /iPad|iPhone|iPod/.test(navigator.userAgent) ||
          (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
        // весь экран может держать само приложение (full: true или false в настройках): тогда
        // следующая серия открывается там же, а не выкидывает человека обратно в окно
        function hostFs() {
          return typeof cfg.full === "boolean";
        }
        // внутри рамки разворачиваем весь ее документ, а не себя: реклама лежит под нами, и когда
        // мы уходим с дороги, вместо нее был бы черный экран
        var fsBox = isInIframe ? document.documentElement : ov;
        function isFs() {
          if (hostFs()) return cfg.full;
          return !!(
            document.fullscreenElement || document.webkitFullscreenElement
          );
        }
        function syncFs() {
          bFs.innerHTML = isFs() ? PICO.fsX : PICO.fs;
        }
        function leaveFs() {
          quiet(function () {
            if (document.exitFullscreen) return document.exitFullscreen();
            if (document.webkitExitFullscreen) return document.webkitExitFullscreen();
          });
        }
        function toggleFs() {
          if (hostFs()) {
            tell("ym-player-fullscreen");
          } else if (isFs()) {
            leaveFs();
          } else if (isIOS && video.webkitEnterFullscreen) {
            video.webkitEnterFullscreen();
          } else {
            quiet(function () {
              if (fsBox.requestFullscreen) return fsBox.requestFullscreen();
              if (fsBox.webkitRequestFullscreen) return fsBox.webkitRequestFullscreen();
            });
          }
        }
        syncFs();
        bFs.addEventListener("click", toggleFs);
        document.addEventListener("fullscreenchange", syncFs);
        document.addEventListener("webkitfullscreenchange", syncFs);
        video.addEventListener("webkitbeginfullscreen", syncFs);
        video.addEventListener("webkitendfullscreen", syncFs);

        // silent: уходим сами (следующая серия), и «юзер закрыл» наверх говорить нельзя
        function closeP(silent) {
          if (ownPlace) saveTime(video.currentTime);
          if (!hostFs() && isFs()) leaveFs();
          onConfig = null;
          clearInterval(adWatch);
          clearTimeout(ht);
          clearTimeout(clickTimer);
          stopDrag();
          // снимаем все listener'ы с video
          video.removeEventListener("play", syncP);
          video.removeEventListener("pause", onPause);
          video.removeEventListener("timeupdate", onTimeUpdate);
          video.removeEventListener("progress", onProgress);
          video.removeEventListener("ratechange", onRateChange);
          video.removeEventListener("waiting", onWaiting);
          video.removeEventListener("playing", onCanPlay);
          video.removeEventListener("seeked", onCanPlay);
          video.removeEventListener("canplay", onCanPlay);
          video.removeEventListener("ended", onVideoEnded);
          video.removeEventListener("volumechange", syncVol);
          if (bufTimer) {
            clearTimeout(bufTimer);
            bufTimer = null;
          }
          if (!stage) {
            video.removeAttribute("style");
            if (origStyle) video.setAttribute("style", origStyle);
            // хост мог перерендерить DOM: если origNext уже не ребёнок origParent,
            // insertBefore кинет NotFoundError и оборвёт closeP на середине
            try {
              if (origNext && origNext.parentNode === origParent)
                origParent.insertBefore(video, origNext);
              else origParent.appendChild(video);
            } catch (ex) {}
          }
          video.playbackRate = 1; // сбрасываем скорость при возврате
          // на странице человек сам открыл нас поверх стоящего видео, туда его и возвращаем. а в рамке мы
          // открылись сами, едва видео загрузилось, и «стояло» там ничего не значит: крестик молча
          // останавливал серию, которую человек смотрел
          if (wasPaused && !isInIframe && !stage) video.pause();
          if (!stage) lockScroll(false);
          ov.remove();
          document.removeEventListener("fullscreenchange", syncFs);
          document.removeEventListener("webkitfullscreenchange", syncFs);
          video.removeEventListener("webkitbeginfullscreen", syncFs);
          video.removeEventListener("webkitendfullscreen", syncFs);
          keysOn.removeEventListener("keydown", onKey, true);
          keysOn.removeEventListener("keyup", onKeyUp, true);
          document.removeEventListener("click", onDocClickPopup);
          // чистим интервалы сбора качества
          qIntervals.forEach(function (iv) {
            clearInterval(iv);
          });
          qIntervals.length = 0;
          // standalone на обычной странице: показываем FAB обратно
          if (!managed && !isInIframe && !stage) {
            var fab = document.getElementById("ym-p-fab");
            if (fab) fab.style.display = "flex";
          }
          // и возвращаем FAB top-странице, если оверлей жил в iframe
          if (!silent) tell("ym-player-closed");
        }
        cl.addEventListener("click", function (e) {
          // палец попал в спрятанный крестик: первый тап только показывает кнопки
          if (revealed && e.isTrusted) {
            revealed = false;
            return;
          }
          closeP();
        });

        function onKey(e) {
          if (!document.getElementById("ym-player") || away) return;
          // ctrl+f, ctrl+s, alt+стрелка и прочее принадлежат браузеру. раньше мы жрали их молча
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          if (e.repeat) {
            // при зажатии разрешаем только перемотку и громкость
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" &&
                e.key !== "ArrowUp" && e.key !== "ArrowDown") {
              e.preventDefault();
              e.stopImmediatePropagation();
              return;
            }
          }
          var handled = true;
          // e.code вместо e.key: физическая клавиша не зависит от раскладки
          // и CapsLock — на русской ("т" вместо "n") хоткеи раньше молчали
          switch (e.code) {
            case "Space":
            case "KeyK":
              togglePlay();
              break;
            case "ArrowLeft":
              seekTo(video.currentTime - 5);
              flashIcon(icoL);
              break;
            case "ArrowRight":
              seekTo(video.currentTime + 5);
              flashIcon(icoR);
              break;
            case "ArrowUp":
              setVolume(video.volume + 0.05);
              break;
            case "ArrowDown":
              setVolume(video.volume - 0.05);
              break;
            case "KeyF":
              toggleFs();
              break;
            case "KeyP":
              bPip.click();
              break;
            case "KeyM":
              toggleMute();
              break;
            case "KeyS":
              if (skipBtn.classList.contains("visible")) skipBtn.click();
              break;
            case "KeyN":
              // с шифтом — следующая серия, без — +90с
              if (!e.shiftKey) seekTo(video.currentTime + 90);
              else if (cfg.next !== false) bNext.click();
              break;
            case "KeyA":
              toggleAutoSkip();
              break;
            case "Escape":
              closeP();
              break;
            default:
              handled = false;
          }
          if (handled) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
          }
        }
        // поверх чужой рамки клавиши слушаем только на себе: страница вокруг не наша, в ней поля и
        // списки, и пробел с буквами у них отбирать нельзя
        var keysOn = stage ? ov : document;
        keysOn.addEventListener("keydown", onKey, true);
        // блокируем keyup для тех же клавиш — оригинальный плеер может слушать keyup
        function onKeyUp(e) {
          if (!document.getElementById("ym-player") || away) return;
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          switch (e.code) {
            case "Space": case "KeyK": case "ArrowLeft": case "ArrowRight":
            case "ArrowUp": case "ArrowDown": case "KeyF": case "KeyP":
            case "KeyM": case "KeyS": case "KeyN": case "KeyA": case "Escape":
              e.preventDefault();
              e.stopPropagation();
              e.stopImmediatePropagation();
          }
        }
        keysOn.addEventListener("keyup", onKeyUp, true);

        onConfig = function () {
          var fresh = readSkips(cfg.skips);
          // те же отрезки пришли еще раз (приложение прислало полный экран, например): пометку «уже
          // пропустили» не теряем
          if (JSON.stringify(fresh) !== JSON.stringify(readSkips(hostSkips))) hostSkips = fresh;
          syncNext();
          syncFs();
        };
        return { close: closeP, away: setAway };
      }

      // standalone: если за 2.5с никто не пингнул — мы сами по себе
      // в iframe — заменяем плеер автоматом, нахуй оригинал
      // на обычной странице — показываем FAB, пусть юзер сам тыкает

      // --- библиотека: тот же плеер поверх того, что только притворяется видео ---
      // нужна там, куда скрипт не пускают: на телефоне внутрь чужой рамки ничего не вставить, но
      // плеер в ней слушает команды. media это двойник видео, options:
      //   stage         элемент с position, поверх которого ложимся
      //   lang, skips, next, full, speed  то же, что в ym-player-config
      //   onClose, onNext, onFullscreen  обработчики
      // в ответ { close, away, update }: away(true) прячет нас, пока под нами реклама
      function mount(media, options) {
        cfg = {};
        applyConfig({
          lang: options.lang,
          skips: options.skips,
          next: options.next,
          full: options.full,
          speed: options.speed,
        });
        var view = openP(media, options);
        if (view) view.update = applyConfig;
        return view;
      }
      if (LIBRARY) {
        HOST.mount = mount;
        return;
      }

      setTimeout(function () {
        if (managed) return;
        if (isInIframe) {
          // iframe = встроенный плеер. ждём видео и заменяем молча
          activatePlayer(true);
        } else {
          // обычная страница — FAB-кнопка, но только если есть iframe с известным плеером
          var playerPatterns = [
            'kodik', 'aniqit', 'anivod',
            'alloha', 'allplay',
            'videocdn', 'cdnmovies',
            'hdvb',
            'collaps', 'kollaps',
            'ashdi',
            'malt',
            'sibnet',
            'dzen', 'zen.yandex',
            'rutube',
            'vk.com/video',
            'csst.online', 'sovetromantica',
            'animejoy', 'animelib',
            'kodikdb',
            'cvh',
          ];
          var iframes = document.querySelectorAll("iframe[src]");
          var hasPlayer = false;
          for (var i = 0; i < iframes.length; i++) {
            var src = (iframes[i].src || "").toLowerCase();
            for (var j = 0; j < playerPatterns.length; j++) {
              if (src.indexOf(playerPatterns[j]) !== -1) {
                hasPlayer = true;
                break;
              }
            }
            if (hasPlayer) break;
          }
          if (hasPlayer) {
            var fab = document.createElement("div");
            fab.id = "ym-p-fab";
            fab.innerHTML = PICO.play + "<span>128 Player</span>";
            // iframe мог открыть оверлей раньше, чем мы дошли до создания FAB
            fab.style.display = iframePlayerOpen ? "none" : "flex";
            fab.addEventListener("click", function () {
              fab.style.display = "none";
              // видео обычно живёт в iframe — шлём open и туда, не только себе
              document.querySelectorAll("iframe").forEach(function (f) {
                try {
                  f.contentWindow.postMessage("ym-open-player", "*");
                } catch (ex) {}
              });
              activatePlayer();
            });
            document.body.appendChild(fab);
          }
        }
      }, 2500);
  })();
