/* kk-comments 2.0.0, release baf35405243c2cd4: the comment kit, copied by tools/kit_sync.py with its comments taken out.
   Part of Vertical, GNU AGPL v3 (see LICENSE). Never edit this copy: the next sync replaces it. */
(() => {
  'use strict';
  if (window.kkComments || !document.body) return;
  const VERSION = '2.0.0';
  const SCRIPT = document.currentScript;

  const NONCE = (SCRIPT && (SCRIPT.nonce || SCRIPT.getAttribute('nonce'))) || null;
  const attr = (name) => (SCRIPT && SCRIPT.getAttribute('data-' + name)) || null;

  const dataEl = document.getElementById('kkc-data');
  let server = null;
  if (dataEl) { try { server = JSON.parse(dataEl.textContent || '{}'); } catch (e) { server = null; } }
  const MODE = server ? 'server' : 'local';

  const serverHeaders = (h0) => (MODE === 'server' && server.headers && typeof server.headers === 'object' && !Array.isArray(server.headers)
    ? { ...server.headers, ...h0 } : h0);

  const FRAMED = (() => { try { return window.top !== window.self; } catch (e) { return true; } })();
  if (FRAMED && MODE === 'local' && !(SCRIPT && [...SCRIPT.attributes].some((a) => a.name.startsWith('data-')))) return;

  const STORE = (() => {
    const given = attr('store');
    if (given != null) return given.replace(/\/+$/, '');
    const src = SCRIPT && SCRIPT.src;
    if (src && /\/__kit\/comments\.js(\?|$)/.test(src)) { try { const u = new URL(src, location.href); if (u.origin !== location.origin) return u.origin; } catch (e) {  } }
    return '';
  })();
  const PAGE = attr('page') || location.pathname;
  const SCOPE = attr('scope');
  const LANG = (() => {
    const given = (attr('lang') || document.documentElement.lang || '').toLowerCase();
    if (given) return given.startsWith('ru') ? 'ru' : 'en';
    const sample = (document.body.innerText || '').slice(0, 6000);
    const cyr = (sample.match(/[а-яё]/gi) || []).length, lat = (sample.match(/[a-z]/gi) || []).length;
    return cyr > lat * 0.3 ? 'ru' : 'en';
  })();
  const WORDS = {
    ru: {
      comments: 'Комментарии', comment: 'Комментировать', placeholder: 'Написать комментарий', newPh: 'Идеи, вопросы, улучшения', reply: 'Ответить', replyPh: 'Ответить', cancel: 'Отмена',
      save: 'Сохранить', send: 'Отправить', resolve: 'Готово', reopen: 'Вернуть', edit: 'Изменить', del: 'Удалить',
      undo: 'Вернуть', deleted: 'Комментарий удалён', threadDeleted: 'Ветка удалена', copied: 'Скопировано', delThread: 'Удалить ветку', edited: 'изменено', min: 'мин', unread: 'Новые ответы',
      hiddenSaid: 'Комментарии спрятаны — вернёт клавиша «\\»',
      lost: 'Этих слов больше нет на странице',
      done: 'Готовые', showDone: 'Показать готовые', hideDone: 'Скрыть готовые', go: 'Гоу', goSent: 'Принято', goFail: 'Не дошло, ещё раз',
      goTitle: 'Нажми, когда закончишь: тогда я возьмусь за ответы и комментарии', close: 'Закрыть', more: 'Ещё',
      teamOnly: 'Только команде', teamTag: 'только команде', client: 'клиент', team: 'команда', agent: 'агент',
      failed: 'Не сохранилось, попробуй ещё раз', now: 'сейчас', today: 'Сегодня', yesterday: 'Вчера', goTo: 'Показать на странице',
      months: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
      write: 'Написать', dictate: 'Надиктовать', stop: 'Остановить', listening: 'Говори, я записываю',
      dictateFail: 'Диктовка здесь не работает, напиши словами', hide: 'Спрятать комментарии', hideKey: '\\',
      allDone: 'Отметить все готовыми', allDoneSaid: 'Все отмечены готовыми', wholePage: 'Ко всей странице',
      wholePagePh: 'Комментарий ко всей странице', answers: ['Круто', 'Хз', 'Точно нет'], call: 'Позвонить', callTitle: 'Наговорить комментарии голосом', hangUp: 'Положить трубку', callName: 'Звонок', callStart: 'Выдели место и говори', callNext: 'Выдели следующее место', callPage: 'Про всю страницу', callReply: 'Ответ %s', voiceDenied: 'Нет доступа к микрофону', play: 'Слушать', decoding: 'Расшифровываю', picture: 'картинка', agentDone: 'сделано', agentAsk: 'есть вопрос',
      agentName: 'Claude', copyTitle: 'Скопировать все комментарии', you: 'Ты', resolvedSaid: 'Ветка в готовых',
    },
    en: {
      comments: 'Comments', comment: 'Comment', placeholder: 'Write a comment', newPh: 'Ideas, questions, improvements', reply: 'Reply', replyPh: 'Reply', cancel: 'Cancel', save: 'Save',
      send: 'Send', resolve: 'Resolve', reopen: 'Reopen', edit: 'Edit', del: 'Delete', undo: 'Undo', deleted: 'Comment deleted',
      threadDeleted: 'Thread deleted', copied: 'Copied', lost: 'These words are no longer on the page',
      done: 'Resolved', showDone: 'Show resolved', hideDone: 'Hide resolved', go: 'Go', goSent: 'Sent',
      goFail: 'Not sent, again', goTitle: 'Press when you are done: then I act on your answers and comments', close: 'Close',
      more: 'More', teamOnly: 'Team only', teamTag: 'team only', delThread: 'Delete thread', edited: 'edited', min: 'min', unread: 'New replies',
      hiddenSaid: 'Comments hidden. «\\» brings them back', client: 'client', team: 'team', agent: 'agent',
      failed: 'Not saved, try again', now: 'now', today: 'Today', yesterday: 'Yesterday', goTo: 'Show on the page',
      months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      write: 'Write', dictate: 'Dictate', stop: 'Stop', listening: 'Speak, I am writing it down',
      dictateFail: 'Dictation does not work here, type instead', hide: 'Hide comments', hideKey: '\\',
      allDone: 'Resolve all', allDoneSaid: 'All resolved', wholePage: 'The whole page', wholePagePh: 'A comment on the whole page', answers: ['Nice', 'Not sure', 'No way'], call: 'Call', callTitle: 'Talk your comments', hangUp: 'Hang up', callName: 'Call', callStart: 'Select a place and talk', callNext: 'Select the next place', callPage: 'About the whole page', callReply: 'Reply to %s', voiceDenied: 'No access to the microphone', play: 'Play', decoding: 'Decoding',
      picture: 'picture', agentDone: 'done', agentAsk: 'a question', agentName: 'Claude', copyTitle: 'Copy all comments', you: 'You', resolvedSaid: 'Moved to resolved',
    },
  };
  const W = WORDS[LANG];
  const ME = MODE === 'server' ? String((server.me && server.me.who) || '') : (attr('author') || 'KK');
  const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const SHORTCUT = MAC ? '⌘↵' : 'Ctrl+↵';

  const SERVED = typeof window.kkSaveSoon === 'function';
  const HAS_STORE = MODE === 'local' && (SERVED || attr('store') != null || !!STORE);

  const GO_ON = false;

  const h = (tag, attrs, ...kids) => {
    const el = document.createElement(tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : String(v));
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : String(kid));
    return el;
  };
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const uid = (p) => p + Date.now() + '-' + Math.floor(Math.random() * 1000);
  const tidy = (s) => String(s || '').replace(/[\s   ]+/g, ' ').trim();
  const strip = (s) => String(s || '').replace(/[\s   ​]+/g, '');
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = () => matchMedia('(pointer: coarse)').matches;
  const isPhone = () => matchMedia('(max-width: 600px)').matches || (coarse() && Math.min(innerWidth, innerHeight) < 500);

  const EASE = 'cubic-bezier(0.23, 1, 0.32, 1)';
  const SHEET = 'cubic-bezier(0.32, 0.72, 0, 1)';

  const PILE_TMAX = 400;
  const PILE_T = [PILE_TMAX, 3, 2, 1, 0.9, 0.8, 0.7, 0.6, 0.45, 0.35, 0.25, 0.18, 0.13, 0.09, 0.06, 0.035, 0.015, 0];
  const pileAt = (t) => (100 * (1 - t / PILE_TMAX)).toFixed(6) + '%';
  const PILE_CSS = '@keyframes kkc-pile { ' + PILE_T.map((t, j) => pileAt(t) + ' { transform: var(--kkc-p' + j + '); }').join(' ') + ' }\n'
    + '@keyframes kkc-pcut { ' + PILE_T.map((t, j) => pileAt(t) + ' { clip-path: inset(var(--kkc-c' + j + ') -4px -4px -4px); }').join(' ') + ' }\n'
    + '@keyframes kkc-tint { 0% { opacity: 1; } ' + pileAt(1) + ' { opacity: 1; } 100% { opacity: 0; } }';
  const PILE = !!(window.CSS && CSS.supports && CSS.supports('animation-timeline: view()') && CSS.supports('animation-range: entry 0px entry 1px'));
  const animate = (el, frames, ms, easing) => {
    if (!el || !el.animate) return Promise.resolve();
    const calm = reduced();
    const a = el.animate(calm ? frames.map((f) => ({ opacity: f.opacity == null ? 1 : f.opacity })) : frames,
      { duration: calm ? Math.min(ms, 120) : ms, easing: easing || EASE, fill: 'both' });
    return a.finished.then(() => { try { a.commitStyles(); a.cancel(); } catch (e) {  } }).catch(() => {});
  };
  const msOf = (m) => {
    if (m.at) { const t = Date.parse(m.at); if (!Number.isNaN(t)) return t; }
    const x = /^m(\d{12,13})/.exec(m.messageId || '');
    return x ? Number(x[1]) : 0;
  };
  const clock = (d) => String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const ago = (ms) => {

    if (!ms) return '';
    const d = new Date(ms), now = new Date(), diff = now - d;
    if (diff < 60e3 && diff > -60e3) return W.now;
    if (diff > 0 && diff < 3600e3) return Math.floor(diff / 60e3) + ' ' + W.min;
    if (d.toDateString() === now.toDateString()) return clock(d);
    const y = new Date(now); y.setDate(now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return W.yesterday.toLowerCase() + ' ' + clock(d);
    const day = d.getDate() + ' ' + W.months[d.getMonth()];
    return d.getFullYear() === now.getFullYear() ? day : day + ' ' + d.getFullYear();
  };
  const emit = (name, detail) => { try { document.dispatchEvent(new CustomEvent('kkc:' + name, { detail })); } catch (e) {  } };

  const KIT_CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
[hidden] { display: none !important; }

.root {
  --bg: #fff; --tx: #000; --tx2: rgba(0,0,0,.5); --tx3: rgba(0,0,0,.3);
  --ov: rgba(0,0,0,.03); --st: rgba(0,0,0,.06); --bd: rgba(0,0,0,.1); --bd2: rgba(0,0,0,.2);
  --h: 32px; --hit: 32px;
  --sh: 0 0 0 .5px rgba(16,18,32,.06), 0 2px 6px rgba(16,18,32,.03), 0 24px 56px -16px rgba(16,18,32,.16);
  --ring: 0 0 0 .5px rgba(16,18,32,.07); --soft: 0 2px 6px rgba(16,18,32,.03), 0 24px 56px -16px rgba(16,18,32,.16);
  font-family: var(--kkc-font, "Commissioner", -apple-system, BlinkMacSystemFont, "Helvetica Neue", "Segoe UI", Roboto, Arial, sans-serif);
  font-size: 16px; line-height: 24px; font-weight: 500; color: var(--tx); -webkit-font-smoothing: antialiased;
  -webkit-text-size-adjust: 100%; text-align: left; letter-spacing: normal; font-style: normal; text-transform: none; }
.root.dark, .root:not(.dark) .shout {
  --bg: #000; --tx: #fff; --tx2: rgba(255,255,255,.55); --tx3: rgba(255,255,255,.35);
  --ov: rgba(255,255,255,.08); --st: rgba(255,255,255,.14); --bd: rgba(255,255,255,.16); --bd2: rgba(255,255,255,.28); }
.root.dark .shout {
  --bg: #fff; --tx: #000; --tx2: rgba(0,0,0,.5); --tx3: rgba(0,0,0,.3);
  --ov: rgba(0,0,0,.03); --st: rgba(0,0,0,.06); --bd: rgba(0,0,0,.1); --bd2: rgba(0,0,0,.2); }
.root.dark { --sh: 0 0 0 .5px rgba(255,255,255,.16); --ring: 0 0 0 .5px rgba(255,255,255,.16); --soft: none; }
.root.phone { --h: 44px; --hit: 44px; }
.shout { background: var(--bg); color: var(--tx); }
button { font: inherit; color: inherit; background: none; border: 0; margin: 0; padding: 0; cursor: pointer; text-align: inherit;
  -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
button:focus-visible, textarea:focus-visible, [tabindex]:focus-visible { outline: 2px solid var(--bd2); outline-offset: 2px; }

.panel:focus-visible, .sheet:focus-visible { outline: 0; }
button[disabled] { cursor: default; }
svg { display: block; flex: none; }

.textbtn, .two button, .chip { display: inline-flex; align-items: center; justify-content: center; gap: 8px; flex: none;
  height: var(--h); padding: 0 12px; border-radius: 12px; background: var(--ov); color: var(--tx); white-space: nowrap;
  transition: background-color 120ms ${EASE}, opacity 120ms ${EASE}, transform 120ms ${EASE}; }
.textbtn:hover, .two button:hover, .chip:hover { background: var(--st); }
.textbtn:active, .two button:active, .chip:active, .icon:active, .dock .list:active { background: var(--bd); transform: scale(.96); }
.ask { background: var(--tx); color: var(--bg); }
.ask:hover { opacity: .9; }
.ask:active { background: var(--tx); opacity: .8; }
.icon { width: var(--h); height: var(--h); border-radius: 12px; display: inline-grid; place-items: center; color: var(--tx2);
  transition: background-color 120ms ${EASE}, color 120ms ${EASE}; }
.icon:hover { background: var(--st); color: var(--tx); }
.icon svg { width: 16px; height: 16px; }
.dot { flex: none; width: 8px; height: 8px; border-radius: 999px; background: var(--tx); }

.dock { position: fixed; right: 16px; bottom: 16px; display: flex; align-items: center; gap: 8px; pointer-events: auto;
  transition: opacity 200ms ${EASE}, transform 200ms ${EASE}; }
.dock .icon { width: 40px; height: 40px; border-radius: 999px; background: var(--bg); color: var(--tx); box-shadow: var(--sh); }
.dock .icon:hover { background: linear-gradient(var(--st), var(--st)) var(--bg); color: var(--tx); }
.phone .dock { bottom: calc(16px + env(safe-area-inset-bottom)); }
.root.sheeted:not(.listing) .dock, .root.phone.asking .dock { opacity: 0; transform: translateY(8px); pointer-events: none; transition: none; }
.dock .list[aria-expanded="true"], .dock .list[aria-expanded="true"]:hover { background: var(--tx); color: var(--bg); }
.root.listing .dock, .dock { z-index: 7; }
.root.dock-later .dock { transition-delay: 120ms; }

.dock .list { width: 40px; padding: 0 !important; justify-content: center; border-radius: 999px !important; }
.dock .list .word { display: none; }
.dock .list .bubble { display: block; width: 18px; height: 18px; }
.dock .list .bubble.mark { width: 2px; height: 16px; border-radius: 999px; background: currentColor; }
.dock .list.as-plus .bubble { display: none; }
.dock .list { display: inline-flex; align-items: center; height: 40px; padding: 0 16px; border-radius: 12px; white-space: nowrap;
  background: var(--tx); color: var(--bg); box-shadow: var(--sh); transition: background-color 120ms ${EASE}, color 120ms ${EASE}, transform 120ms ${EASE}; }
.phone .dock .list { height: 44px; width: 44px; }

.dock .list:hover { background: color-mix(in srgb, var(--tx) 84%, var(--bg)); color: var(--bg); }
.root.composing .dock .list { visibility: hidden; }

.root.composing .dock { pointer-events: none; }
.root.composing .dock > :not(.list) { visibility: hidden; opacity: 0; transition: none; }
.dock > :not(.list) { transition: opacity 160ms ${EASE}; }

.dock .list .pl { display: none; width: 16px; height: 16px; }
.dock .list.as-plus { background: var(--tx); color: var(--bg); }
.dock .list.as-plus:hover { background: color-mix(in srgb, var(--tx) 84%, var(--bg)); color: var(--bg); }
.dock .list.as-plus .word { display: none; }
.dock .list.as-plus .pl { display: block; }

.ask { position: fixed; z-index: 4; pointer-events: auto; height: 40px; padding: 0 16px; border-radius: 12px; display: inline-flex;
  align-items: center; white-space: nowrap; transition: opacity 120ms ${EASE}, transform 120ms ${EASE}; }
.phone .ask { height: 44px; }

.field { position: relative; display: flex; align-items: flex-end; gap: 4px; border-radius: 12px; padding: 0 4px 0 12px;
  background: var(--tx); color: var(--bg); transition: background-color 120ms ${EASE}, color 120ms ${EASE}; }
.shout .field { background: var(--bg); color: var(--tx); }
.field textarea { flex: 1; display: block; min-width: 0; min-height: 40px; max-height: 240px; resize: none; border: 0; outline: 0;
  margin: 0; padding: 8px 0; background: transparent; color: inherit; font: inherit; caret-color: currentColor; overflow: auto; }
.phone .field textarea { min-height: 44px; padding: 10px 0; }
.field textarea::placeholder { color: inherit; opacity: .5; }
.field .tools { display: flex; align-items: center; flex: none; min-height: 40px; }
.phone .field .tools { min-height: 44px; }
.field .ret, .field .mic, .field .cancel { min-width: var(--hit); height: var(--hit); border-radius: 12px; display: grid; place-items: center; color: inherit; }
.field .mic svg { width: 16px; height: 16px; }
.field .ret svg { width: 15px; height: 12px; }
.field .cancel { padding: 0 8px; opacity: .5; }
.field.talking .mic svg { animation: kkc-pulse 760ms ${EASE} infinite alternate; }
@keyframes kkc-pulse { to { opacity: .3; } }
@media (prefers-reduced-motion: reduce) { .field.talking .mic svg { animation: none; } }
.field .err { position: absolute; left: 12px; bottom: calc(100% + 4px); font-size: 14px; line-height: 20px; color: var(--tx); }

.compose-card.corner.bf { width: 360px; padding: 22px 72px 22px 24px; }
.compose-card.bf > .meta { padding: 0 0 8px; }
.bf .field.big, .bf .field.big.has { display: block; padding: 0; border-radius: 0; background: transparent; color: var(--tx); }
.field.big { font-size: 28px; line-height: 36px; font-weight: 400; }
.field.big .tw { position: relative; }
.field.big textarea, .compose-card .field.big textarea { display: block; width: 100%; min-height: 36px; max-height: 288px; padding: 0; font: inherit;
  line-height: inherit; color: inherit; caret-color: transparent; overflow: hidden auto; scrollbar-width: none; }
.field.big textarea::-webkit-scrollbar { display: none; }
.field.big textarea::placeholder { color: transparent; }
.field.big .hint { position: absolute; left: 9px; right: 0; top: 0; color: var(--tx3); pointer-events: none; }
.field.big .hint[hidden] { display: none; }
.field.big .line { position: absolute; left: 0; top: 0; width: 3px; height: 28px; border-radius: 999px; background: var(--tx); pointer-events: none; }
.field.big .line.blink { animation: kkc-blink 1060ms steps(1) infinite; }
@keyframes kkc-blink { 0%, 55% { opacity: 1; } 56%, 100% { opacity: 0; } }
.field.big .mirror { position: absolute; left: 0; top: 0; visibility: hidden; white-space: pre-wrap; overflow-wrap: break-word; word-break: normal;
  font: inherit; line-height: inherit; pointer-events: none; }
.field.big .tools, .compose-card .field.big .tools { position: absolute; right: -52px; bottom: -2px; min-height: 0; }
.field.big .ret, .compose-card .field.big .ret { width: 40px; height: 40px; min-width: 40px; margin: 0; border-radius: 999px; background: #202122; color: #fff; }
.field.big .ret svg { width: 15px; height: 12px; }
.field.big .mic { width: 40px; height: 40px; border-radius: 999px; background: #202122; color: #fff; }
.field.big .cancel { display: none; }
.field.big.has .mic { display: none; }
.field.big .ckey { width: 40px; height: 40px; border-radius: 999px; background: #202122; color: #fff; display: grid; place-items: center; }
.field.big .ckey[hidden] { display: none; }
.field.big .ckey svg { width: 18px; height: 18px; }
.root.dark .bf .field.big .ckey { background: #dedede; color: #000; }
.oval .field.big .ckey { width: 44px; height: 44px; }

.call .cplace { font-size: 20px; line-height: 28px; font-weight: 400; color: var(--tx3); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.call .csaid { margin-top: 2px; max-height: 72px; overflow: hidden; display: flex; flex-direction: column; justify-content: flex-end;
  font-size: 28px; line-height: 36px; font-weight: 400; color: var(--tx); overflow-wrap: anywhere; }
.call .cwait { color: var(--tx3); }
.call .ccaret { display: inline-block; width: 3px; height: 28px; margin-left: 2px; vertical-align: -6px; border-radius: 999px; background: var(--tx); }
.call .ccaret.blink { animation: kkc-blink 1060ms steps(1) infinite; }
.call .end { position: absolute; right: 20px; bottom: 20px; width: 40px; height: 40px; border-radius: 999px; background: #202122; color: #fff; display: grid; place-items: center; }
.call .end svg { width: 18px; height: 18px; transform: rotate(135deg); }
.root.dark .call .end { background: #dedede; color: #000; }
.oval.call .csaid { margin-top: 0; max-height: 28px; font-size: 20px; line-height: 28px; }
.oval.call .ccaret { height: 20px; vertical-align: -4px; }
.oval.call:not(.has-words) .csaid { display: none; }
.oval.call.has-words .cplace { display: none; }
.oval.call:not(.has-words) .cplace.quote { color: var(--tx); }
.oval.call .end { right: 6px; bottom: 6px; width: 44px; height: 44px; }

.msg .voice { display: flex; align-items: center; gap: 10px; margin: 6px 0 2px; }
.msg .voice .play { flex: none; width: 32px; height: 32px; border-radius: 999px; background: var(--tx); color: var(--bg); display: grid; place-items: center; }
.msg .voice .play::before { content: ''; width: 0; height: 0; margin-left: 3px; border-style: solid; border-width: 6px 0 6px 10px; border-color: transparent transparent transparent currentColor; }
.msg .voice .play.on::before { width: 10px; height: 12px; margin: 0; border: 0; background: linear-gradient(90deg, currentColor 0 3px, transparent 3px 7px, currentColor 7px 10px); }
.msg .voice .dur { font-variant-numeric: tabular-nums; color: var(--tx2); }
.msg .voice .turn { width: 2px; height: 16px; border-radius: 999px; background: var(--tx2); animation: kkc-turn 1600ms cubic-bezier(.77, 0, .175, 1) infinite; }
@keyframes kkc-turn { to { transform: rotate(180deg); } }
.msg .voice + .mt:empty { display: none; }

.thread.in-list:not(.on) .mt:not(:empty) { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 4; overflow: hidden; }

.root.dock-off .dock { display: none; }
.root.dock-off .panel > .head { display: flex; }

.card.corner > .foot.bf, .sheet > .foot.bf, .panel .body > .thread.in-list:is(.on, .folding) > .reply.bf { position: relative; padding: 14px 64px 14px 16px; }
.foot.bf > .answers, .reply.bf > .answers { position: static; display: flex; flex-wrap: wrap; gap: 8px; margin: 0 -48px 12px 0; }
.foot.bf > .answers .ans, .reply.bf > .answers .ans { background: #202122; }
.root.dark .foot.bf > .answers .ans, .root.dark .reply.bf > .answers .ans { background: #dedede; color: #000; }
.foot.bf .field.big, .reply.bf .field.big { font-size: 20px; line-height: 28px; }
.card.corner > .foot.bf .field.big textarea, .sheet > .foot.bf .field.big textarea,
.panel .body > .thread.in-list:is(.on, .folding) > .reply.bf .field.big textarea { min-height: 28px; max-height: 168px; line-height: 28px; padding: 0; }
.foot.bf .field.big .line, .reply.bf .field.big .line { height: 20px; }
.foot.bf .field.big .tools, .reply.bf .field.big .tools,
.panel .body > .thread.in-list:is(.on, .folding) > .reply.bf .field.big .tools { right: -52px; bottom: -6px; min-height: 0; }
.panel .body > .thread.in-list:is(.on, .folding) > .reply.bf .field.big .ret { margin: 0; }

.msg .mt.own { cursor: text; }
.msg .edit .field.inline { display: block; padding: 0 34px 0 0; border-radius: 0; background: var(--bg); box-shadow: none; }
.msg .edit textarea { display: block; width: 100%; min-height: 0; max-height: none; padding: 0; border: 0; outline: 0; resize: none; background: transparent;
  color: inherit; font: inherit; line-height: 22px; white-space: pre-wrap; overflow-wrap: anywhere; caret-color: var(--tx); overflow: hidden; }
.msg .edit .ret { position: absolute; right: -6px; bottom: -4px; width: 32px; height: 32px; min-width: 32px; border-radius: 999px; background: #202122; color: #fff; display: grid; place-items: center; }
.root.dark .msg .edit .ret { background: #dedede; color: #000; }
@media (prefers-reduced-motion: reduce) { .msg .voice .turn { animation: none; } }
.bf > .answers { position: absolute; right: 0; bottom: calc(100% + 10px); display: flex; gap: 8px; pointer-events: auto;
  animation: kkc-answers 160ms ${EASE} 260ms backwards; transition: opacity 120ms ${EASE}, transform 120ms ${EASE}; }
@keyframes kkc-answers { from { opacity: 0; transform: translateY(4px); } }
.bf > .answers.gone { opacity: 0; transform: translateY(4px); pointer-events: none; }
.bf > .answers .ans { height: 36px; padding: 0 16px; border-radius: 999px; background: #000; color: #fff; font-size: 16px; line-height: 36px; font-weight: 500;
  white-space: nowrap; box-shadow: var(--sh); }
.bf > .answers .ans:hover { background: #202122; }
.root.dark .bf > .answers .ans { background: #fff; color: #000; }
.root.dark .bf .field.big .ret, .root.dark .bf .field.big .mic { background: #dedede; color: #000; }

.oval { pointer-events: auto; position: fixed; z-index: 6; left: 12px; right: 12px; bottom: 0; margin-bottom: calc(8px + env(safe-area-inset-bottom)); padding: 14px 68px 14px 22px;
  border-radius: 999px; box-shadow: var(--sh); }
.oval .field.big { font-size: 20px; line-height: 28px; }
.oval .field.big textarea { min-height: 28px; max-height: 140px; }
.oval .field.big .line { height: 20px; }
.oval .field.big .hint { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.oval .field.big .tools { right: -60px; bottom: -8px; }
.oval .field.big .ret, .oval .field.big .mic { width: 44px; height: 44px; min-width: 44px; }
.oval > .meta { padding: 0 0 6px; }
.oval > .answers .ans { height: 44px; line-height: 44px; padding: 0 18px; }
@media (prefers-reduced-motion: reduce) { .field.big .line.blink, .bf > .answers { animation: none; } }
.chip { height: 32px; font-size: 14px; line-height: 20px; color: var(--tx2); }
.chip[aria-pressed="true"], .chip[aria-pressed="true"]:hover { background: var(--tx); color: var(--bg); }
.chip svg { width: 14px; height: 14px; }
.meta { display: flex; align-items: center; gap: 8px; padding: 0 12px 8px; }
.meta:empty { display: none; }
.meta .me { flex: 1; min-width: 0; font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.compose-card { position: fixed; z-index: 5; width: 400px; max-width: calc(100vw - 24px); pointer-events: auto; border-radius: 24px; padding: 12px; }
.compose-card.corner, .card.corner { top: auto; left: auto; right: 16px; bottom: 64px; width: 320px; max-width: calc(100vw - 32px); box-shadow: var(--sh); }

.compose-card.corner, .panel > .thread.draft { padding: 12px 16px; }
.compose-card.corner { bottom: 16px; }
.panel > .thread.draft { align-self: flex-end; width: 320px; max-width: 100%; }
.compose-card .meta, .panel > .thread.draft .meta { padding: 0; line-height: 20px; }
.compose-card .field, .panel > .thread.draft .field, .card.corner > .foot .field, .panel .body > .thread.in-list:is(.on, .folding) > .reply .field { padding: 0; border-radius: 0; }
.compose-card .field textarea, .panel > .thread.draft .field textarea, .card.corner > .foot .field textarea,
.panel .body > .thread.in-list:is(.on, .folding) > .reply .field textarea { min-height: 22px; padding: 0; line-height: 22px; }
.compose-card .field .tools, .panel > .thread.draft .field .tools, .card.corner > .foot .field .tools,
.panel .body > .thread.in-list:is(.on, .folding) > .reply .field .tools { min-height: 22px; }
.compose-card .field .ret, .panel > .thread.draft .field .ret, .card.corner > .foot .field .ret,
.panel .body > .thread.in-list:is(.on, .folding) > .reply .field .ret { margin: -9px -12px -9px 0; }

.thread { position: relative; padding: 12px 16px; border-radius: 24px; }
.quote, .whole { display: flex; align-items: flex-start; gap: 8px; width: 100%; margin: 0 0 4px; font-size: 14px; line-height: 20px; color: var(--tx2); }
.quote .qt, .whole .qt { flex: 1; min-width: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.qrow { display: flex; align-items: flex-start; gap: 8px; margin: 0 0 4px; }
.qrow > .quote { margin: 0; flex: 1; min-width: 0; }
.quote .lk { flex: none; display: inline-flex; align-items: center; gap: 4px; white-space: nowrap; }
.quote .lk svg { width: 12px; height: 12px; }
.side { flex: none; display: flex; align-items: center; margin: -6px -4px -6px 0; }
.phone .side { margin: -12px -4px -12px 0; }
.side > .dot { margin: 6px 8px; }
.quote.one { margin: 0; }
.quote.one .qt { -webkit-line-clamp: 1; }
.lost-note { margin: 0 0 4px; font-size: 14px; line-height: 20px; color: var(--tx3); }
.thread.resolved .who, .thread.resolved .mt { color: var(--tx2); }
.msgs { display: flex; flex-direction: column; }
.msg { position: relative; }
.msg + .msg { margin-top: 14px; }
.msg + .msg.cont { margin-top: 4px; }
.msg.cont.mine > .mt { padding-right: 32px; }
.msg.cont > .more { position: absolute; top: -4px; right: -8px; margin: 0; }
.mh { display: flex; align-items: baseline; gap: 8px; min-width: 0; line-height: 20px; }
.mh .who { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 700; }
.mh .at, .mh .lock { flex: none; font-size: 14px; line-height: 20px; color: var(--tx2); font-variant-numeric: tabular-nums; white-space: nowrap; }
.mh .space { flex: 1; }
.mh > .textbtn { align-self: center; margin: -4px -4px -4px 0; }
.mt { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 22px; }
.more { flex: none; align-self: center; width: var(--h); height: var(--h); margin: -4px -8px -4px 0; border-radius: 12px; display: grid; place-items: center;
  color: var(--tx2); transition: opacity 120ms ${EASE}, background-color 120ms ${EASE}, color 120ms ${EASE}; }
.more:hover { background: var(--st); color: var(--tx); }
.more svg { width: 16px; height: 16px; }

.thread.in-list:not(.on) .more { display: none; }
@media (hover: hover) { .msg .more { opacity: 0; } .msg:hover .more, .msg .more:focus-visible, .msg .more[aria-expanded="true"] { opacity: 1; } }
.msg .edit { margin: 0; }
.msgs > .event { margin-top: 8px; font-size: 14px; line-height: 20px; color: var(--tx2); }
.reply { margin: 12px -4px 0; }

.panel { position: fixed; z-index: 6; top: 0; right: 0; bottom: 0; width: 440px; max-width: 100vw; display: flex; flex-direction: column;
  pointer-events: none; }
.head { flex: none; display: flex; align-items: center; justify-content: flex-end; gap: 8px; padding: 16px 16px 4px; pointer-events: none; }
.head .icon { pointer-events: auto; width: 40px; height: 40px; border-radius: 999px; background: var(--bg); color: var(--tx); box-shadow: var(--sh); }
.phone .head .icon { width: 44px; height: 44px; }
.head .icon:hover { background: linear-gradient(var(--st), var(--st)) var(--bg); color: var(--tx); }
.panel > .head { display: none; }
.panel .body > :first-child { margin-top: auto; }

.panel .body { position: relative; padding-bottom: calc(64px + var(--kkc-room, 0px)); isolation: isolate; gap: calc(var(--kkc-gap, 8) * 1px); }
.panel .body > .thread.in-list, .panel > .thread.draft { box-shadow: var(--ring); }
.panel > .shade { position: absolute; inset: 0; z-index: -1; pointer-events: none; filter: var(--kkc-drop, none); }
.panel > .shade > .clip { position: absolute; left: 0; right: 0; overflow: hidden; }
.panel > .shade i { position: absolute; display: block; background: var(--bg); }
.root.dark .panel > .shade { display: none; }

.panel .body > .bshade { position: absolute; left: 0; top: 0; width: 100%; height: 100%; z-index: -100000; pointer-events: none; filter: var(--kkc-drop, none); }
.panel .body > .bshade i { position: absolute; display: block; background: var(--bg); }
.root.dark .panel .body > .bshade { display: none; }

${PILE_CSS}
.panel .body.pile-on > .thread.in-list.pile, .panel .body.pile-on > .bshade > i.pile {
  animation-name: kkc-pile; animation-duration: auto; animation-timing-function: linear; animation-fill-mode: both;
  animation-timeline: view(block 0px var(--kkc-in)); animation-range: entry var(--kkc-r0) entry var(--kkc-r1); transform-origin: 0 0; }

.panel .body.top-end { overscroll-behavior-y: none; }
.panel .body.pile-on > .thread.in-list.pile.pcut, .panel .body.pile-on > .bshade > i.pile.pcut { animation-name: kkc-pile, kkc-pcut; }
.panel .body.pile-on > .thread.in-list.pile::after {
  animation-name: kkc-tint; animation-duration: auto; animation-timing-function: linear; animation-fill-mode: both;
  animation-timeline: view(block 0px var(--kkc-in)); animation-range: entry var(--kkc-r0) entry var(--kkc-r1); }
.card.corner::before { content: ''; position: absolute; inset: 0; z-index: -1; border-radius: 24px; box-shadow: var(--kkc-shadow, var(--soft)); pointer-events: none; }
.compose-card.corner { box-shadow: var(--ring), var(--kkc-shadow, var(--soft)); }
.panel.end-draft .body { padding-bottom: 24px; }

.panel .body.scrolls { pointer-events: auto; padding-bottom: calc(74px + var(--kkc-room, 0px)); }
.panel .body > * { flex-shrink: 0; }
.panel .body > .thread.in-list { align-self: flex-end; width: 320px; max-width: 100%; }

.panel .body > .thread.in-list::after { content: ''; position: absolute; inset: 0; border-radius: inherit; background: var(--st);
  opacity: var(--tint, 0); pointer-events: none; }

.panel .body > .thread.in-list:is(.on, .folding) { padding: 0; background: none; box-shadow: none; display: flex; flex-direction: column; gap: 4px; }
.panel .body > .thread.in-list:is(.on, .folding)::after { display: none; }
.panel .body > .thread.in-list:is(.on, .folding) > * { flex-shrink: 0; }

.panel .body > .thread.in-list:is(.on, .folding) > .msgs { position: relative; z-index: 1; padding: 12px 16px; border-radius: 24px; background: var(--bg); box-shadow: var(--ring); }
.panel .body > .thread.in-list:is(.on, .folding) > .reply { margin: 0; padding: 12px 16px; border-radius: 24px; background: var(--bg); box-shadow: var(--ring); }

.panel .body > .thread.in-list.folding > .reply .field { background: var(--bg); color: var(--tx); }
.panel > .thread.draft.at-end { margin: -16px 16px 64px; }
.body { flex: 1; overflow: auto; overscroll-behavior: contain; padding: 12px 16px 24px; display: flex; flex-direction: column; gap: 8px;
  pointer-events: none; }
.body > *, .thread.draft { pointer-events: auto; }
.body .thread.in-list { cursor: pointer; background: var(--bg); box-shadow: var(--sh); transition: background-color 120ms ${EASE}; }
@media (hover: hover) { .body .thread.in-list:not(.on):not(.folding):hover { background: linear-gradient(var(--st), var(--st)) var(--bg); } }

.panel .body > .thread.in-list:not(.on) { transition: --kkc-hov 200ms ${EASE}; }
.panel .body > .thread.in-list.on { transition: --kkc-aw 200ms ${EASE}, --kkc-hov 200ms ${EASE}; }
@media (hover: hover) {
  .panel .body > .thread.in-list:not(.on):not(.folding):hover { background: var(--bg); }
  .panel .body > .thread.in-list:not(.stk):hover { --kkc-hov: 1; }
  .panel .body:has(> .thread.in-list:not(.on):not(.stk):hover) > .thread.in-list.on { --kkc-aw: 1; }
}
@media (prefers-reduced-motion: reduce) { .panel .body > .thread.in-list { transition: none !important; } }
.body .thread.in-list.on { cursor: default; }
.thread.draft { flex: none; margin: 12px 16px 0; padding: 12px; box-shadow: var(--sh); }

.card { position: fixed; z-index: 5; width: 400px; max-width: calc(100vw - 24px); border-radius: 24px; pointer-events: auto; overflow: hidden;
  display: flex; flex-direction: column; }
.card .scroll { max-height: min(58vh, 520px); overflow: auto; overscroll-behavior: contain; scrollbar-width: none; }
.card .scroll::-webkit-scrollbar { display: none; }
.card .thread { padding: 16px 24px 4px; }
.card .foot { padding: 8px 12px 12px; }
.card.corner { background: none; box-shadow: none; border-radius: 0; overflow: visible; display: flex; flex-direction: column; gap: 4px; }
.card.corner > .scroll { flex: none; background: var(--bg); border-radius: 24px; box-shadow: var(--ring); }
.card.corner > .scroll > .thread { padding: 12px 16px; }
.card.corner > .foot { flex: none; padding: 12px 16px; background: var(--bg); border-radius: 24px; box-shadow: var(--ring); }
.panel > .thread.draft { box-shadow: var(--sh); }

.backdrop { position: fixed; inset: 0; z-index: 5; background: rgba(0,0,0,.1); -webkit-backdrop-filter: blur(16px); backdrop-filter: blur(16px);
  pointer-events: auto; }
.sheet { position: fixed; z-index: 6; left: 0; right: 0; bottom: 0; max-height: 90vh; display: flex; flex-direction: column;
  border-radius: 24px 24px 0 0; background: var(--bg); color: var(--tx); box-shadow: var(--sh); pointer-events: auto;
  padding-bottom: env(safe-area-inset-bottom); overflow: hidden; }
.grab { flex: none; display: flex; justify-content: center; padding: 8px 0 4px; touch-action: none; }
.grab i { width: 36px; height: 4px; border-radius: 999px; background: var(--bd2); }
.sheet:not(.shout) { background: none; box-shadow: none; pointer-events: none; }
.sheet:not(.shout) .grab { display: none; }
.sheet .thread.draft { margin: 8px 12px 0; }
.sheet .head { padding: 0 12px; }
.sheet .body { padding: 8px 12px calc(76px + env(safe-area-inset-bottom)); gap: 8px; }
.sheet .thread { padding: 12px 24px; }
.sheet .foot { padding: 8px 12px max(12px, env(safe-area-inset-bottom)); }
.writesheet { padding: 0 12px calc(12px + env(safe-area-inset-bottom)); }
.writesheet .ctx { padding: 4px 12px 12px; }
.writesheet .quote { color: var(--tx2); }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.two button { height: 64px; flex-direction: column; gap: 4px; }
.two button svg { width: 20px; height: 20px; }

.menu { position: fixed; z-index: 8; min-width: 160px; padding: 4px 0; border-radius: 12px; background: var(--bg); color: var(--tx);
  box-shadow: var(--sh); pointer-events: auto; }
.menu button { display: flex; align-items: center; width: 100%; min-height: 40px; padding: 8px 16px; transition: background-color 120ms ${EASE}; }
.phone .menu button { min-height: 44px; }
.menu button:hover, .menu button:focus-visible { background: var(--st); outline: 0; }
.menu .kbd { margin-left: auto; padding-left: 16px; color: var(--tx3); font-size: 14px; line-height: 20px; }
.toast { position: fixed; z-index: 9; left: 50%; bottom: 80px; display: flex; align-items: center; gap: 8px; height: 48px; padding: 0 4px 0 16px;
  border-radius: 16px; pointer-events: auto; white-space: nowrap; }
.toast.plain { padding: 0 16px; }
.phone .toast { bottom: calc(80px + env(safe-area-inset-bottom)); }
.root.hidden .toast { bottom: 24px; }
.toast .pill { height: 40px; padding: 0 12px; border-radius: 12px; font-weight: 700; transition: background-color 120ms ${EASE}; }
.toast .pill:hover { background: var(--st); }

.ring { position: fixed; z-index: 2; border-radius: 12px; outline: 2px solid var(--tx); pointer-events: none; }
.badge { position: fixed; z-index: 2; min-width: 24px; height: 24px; padding: 0 8px; border-radius: 999px; font-size: 14px; font-weight: 700;
  line-height: 24px; text-align: center; pointer-events: auto; }
.root.hidden > :not(.toast) { display: none !important; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
@media print { .root { display: none; } }
`;

  const PAGE_CSS = `
::highlight(kkc), ::highlight(kkc-team) { background-color: rgba(0, 0, 0, .06); }
::highlight(kkc-hover), ::highlight(kkc-team-on) { background-color: rgba(0, 0, 0, .2); }
::highlight(kkc-on), ::highlight(kkc-draft), ::highlight(kkc-team-draft) { background-color: #000; color: #fff; }
html.kkc-dark ::highlight(kkc), html.kkc-dark ::highlight(kkc-team) { background-color: rgba(255, 255, 255, .14); color: inherit; }
html.kkc-dark ::highlight(kkc-hover), html.kkc-dark ::highlight(kkc-team-on) { background-color: rgba(255, 255, 255, .28); color: inherit; }
html.kkc-dark ::highlight(kkc-on), html.kkc-dark ::highlight(kkc-draft), html.kkc-dark ::highlight(kkc-team-draft) { background-color: #fff; color: #000; }
html.kkc-hand, html.kkc-hand * { cursor: pointer !important; }
[data-kkc-spacer] { display: block !important; clear: both; grid-column: 1 / -1; flex: none !important; pointer-events: none; }
html.kkc-aside body { margin-right: var(--kkc-aside, 0px) !important; transition: margin-right 320ms cubic-bezier(0.23, 1, 0.32, 1); }
@media (prefers-reduced-motion: reduce) { html.kkc-aside body { transition: none; } }
@media print { [data-kkc-spacer] { display: none !important; } }
`;
  const svg = (d, opts = {}) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', opts.box || '0 0 16 16'); s.setAttribute('aria-hidden', 'true');
    for (const one of [].concat(d)) {
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', one);
      if (opts.fill) p.setAttribute('fill', 'currentColor');
      else { p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor'); p.setAttribute('stroke-width', opts.w || '1.7');
        p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round'); }
      s.append(p);
    }
    return s;
  };
  const ICON = {
    close: 'M4.5 4.5l7 7M11.5 4.5l-7 7',
    copy: ['M6 6.5h6.5V13H6z', 'M3.5 9.5V3h6.5'],
    more: null,
    up: ['M8 12.5V3.5', 'M4 7.5l4-4 4 4'],
    mic: ['M8 1.75a2.5 2.5 0 0 1 2.5 2.5v3.5a2.5 2.5 0 0 1-5 0V4.25A2.5 2.5 0 0 1 8 1.75z', 'M3.75 7.5a4.25 4.25 0 0 0 8.5 0', 'M8 11.75v2.5'],
    pen: ['M10.5 3l2.5 2.5L6 12.5l-3.2.7.7-3.2z'],
    check: 'M3.5 8.5l3 3 6-7',
    lock: ['M5 7V5.2a3 3 0 0 1 6 0V7', 'M4 7h8v6H4z'],
    page: ['M4.5 2.5h4.75L11.5 4.75v8.75h-7z', 'M9.25 2.5v2.25h2.25'],
    chev: 'M6 4l4 4-4 4',
    spark: 'M8 1.5l1.55 4.95L14.5 8l-4.95 1.55L8 14.5l-1.55-4.95L1.5 8l4.95-1.55z',
    plus: ['M8 3.5v9', 'M3.5 8h9'],

    phone: 'M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z',

    ret: 'M10.4884 0L8.69887 1.96935C8.99895 1.96935 9.53665 1.95858 9.91145 1.96935L12.4644 1.9696V6L11.7415 6.75764L4.19779 6.76335L3.00072 7.07692L4.02586 6.57679L6.98967 3.72722C6.07593 3.72847 5.34209 3.72596 4.42835 3.72722C3.14754 4.92308 1.19699 6.76335 0 7.84615C1.6471 9.38462 3.14754 10.7692 4.44562 11.9925C5.29355 11.995 6.14174 11.9975 6.98967 12L4.02586 9.07692L3.00072 8.61538L4.19779 8.87087L12.8571 8.86457L14.4 7.28571V1.96985V0L10.4884 0Z',
    bubble: ['M3 4.8C3 3.8 3.8 3 4.8 3h6.4c1 0 1.8.8 1.8 1.8v4.4c0 1-.8 1.8-1.8 1.8H7.2L4.6 13v-2H4.8C3.8 11 3 10.2 3 9.2z'],
  };
  const dots = () => { const s = svg([], {}); for (const y of [3, 8, 13]) { const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('cx', '8'); c.setAttribute('cy', String(y)); c.setAttribute('r', '1.5'); c.setAttribute('fill', 'currentColor'); s.append(c); } return s; };
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;

  const host = document.createElement('kk-comments');
  for (const [k, v] of Object.entries({ all: 'initial', position: 'fixed', top: '0', left: '0', width: '0', height: '0',
    'z-index': '2147483000', display: 'block', 'pointer-events': 'none' })) host.style.setProperty(k, v, 'important');
  host.setAttribute('data-kkc-skip', '');
  host.setAttribute('data-kkc-version', VERSION);
  const shadow = host.attachShadow({ mode: 'open' });
  const root = h('div', { class: 'root' });
  shadow.append(root);
  let pageSheet = null, pageStyle = null;
  try {
    const sheet = new CSSStyleSheet(); sheet.replaceSync(KIT_CSS); shadow.adoptedStyleSheets = [sheet];
    pageSheet = new CSSStyleSheet(); pageSheet.replaceSync(PAGE_CSS);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, pageSheet];
  } catch (e) {
    shadow.append(h('style', { nonce: NONCE, text: KIT_CSS }));
    pageStyle = h('style', { 'data-kkc': '', nonce: NONCE, text: PAGE_CSS });
    document.head.append(pageStyle);
  }
  document.body.append(host);
  const HL = window.CSS && CSS.highlights && window.Highlight;
  const marks = HL ? new Highlight() : null, markOn = HL ? new Highlight() : null, markDraft = HL ? new Highlight() : null, markTeam = HL ? new Highlight() : null, markTeamOn = HL ? new Highlight() : null, markTeamDraft = HL ? new Highlight() : null, markHover = HL ? new Highlight() : null;
  if (HL) { CSS.highlights.set('kkc', marks); CSS.highlights.set('kkc-on', markOn); CSS.highlights.set('kkc-draft', markDraft); CSS.highlights.set('kkc-team', markTeam); CSS.highlights.set('kkc-team-on', markTeamOn); CSS.highlights.set('kkc-team-draft', markTeamDraft); CSS.highlights.set('kkc-hover', markHover); }
  const clearDraftMarks = () => { if (markDraft) markDraft.clear(); if (markTeamDraft) markTeamDraft.clear(); };

  const THEME = attr('theme');

  const PUSH = String(attr('aside') || (server && server.aside) || '').toLowerCase() === 'push';

  const HOST_DOCK = String(attr('dock') || (server && server.dock) || '').toLowerCase() === 'host';
  if (HOST_DOCK) root.classList.add('dock-off');
  const paint = () => {
    const bs = getComputedStyle(document.body);
    root.style.setProperty('--kkc-font', bs.fontFamily || 'inherit');
    let dark;
    if (THEME === 'dark' || THEME === 'light') dark = THEME === 'dark';
    else {
      const bg = (el) => { const c = getComputedStyle(el).backgroundColor; const m = /rgba?\(([^)]+)\)/.exec(c || '');
        if (!m) return null; const p = m[1].split(',').map(Number); return p.length > 3 && p[3] === 0 ? null : p; };
      const rgb = bg(document.body) || bg(document.documentElement) || [255, 255, 255];
      dark = (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255 < 0.42;
    }
    root.classList.toggle('dark', dark);
    document.documentElement.classList.toggle('kkc-dark', dark);
    root.classList.toggle('phone', isPhone());
  };
  paint();
  const darkQuery = matchMedia('(prefers-color-scheme: dark)');
  const onScheme = () => setTimeout(paint, 50);
  darkQuery.addEventListener('change', onScheme);

  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'IFRAME', 'CANVAS', 'KK-COMMENTS']);
  const scopeEl = () => (SCOPE && document.querySelector(SCOPE)) || document.body;
  const skipped = (el) => !el || SKIP.has(el.tagName) || !!el.closest('[data-kkc-skip],[contenteditable=""],[contenteditable="true"]');
  let index = null;
  const buildIndex = () => {

    const nodes = [], starts = [];
    let text = '';

    const walker = document.createTreeWalker(scopeEl(), NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (skipped(n.parentElement) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const s = strip(n.data);
      if (!s) continue;
      nodes.push(n); starts.push(text.length); text += s;
    }
    index = { text, nodes, starts };
    return index;
  };
  const pointAt = (k, end) => {

    const { nodes, starts } = index;
    let lo = 0, hi = starts.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= k) lo = mid; else hi = mid - 1; }
    const node = nodes[lo]; let want = k - starts[lo], i = 0;
    for (; i < node.data.length; i++) {
      if (/[\s   ​]/.test(node.data[i])) continue;
      if (want === 0) return { node, offset: end ? i + 1 : i };
      want--;
    }
    return { node, offset: node.data.length };
  };
  const offsetOf = (node, offset) => {

    if (!index) buildIndex();
    const { nodes, starts, text } = index;
    const r = document.createRange();
    try { r.setStart(node, node.nodeType === 3 ? 0 : offset); } catch (e) { return 0; }
    r.collapse(true);
    let lo = 0, hi = nodes.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      let after = true;
      try { after = r.comparePoint(nodes[mid], 0) >= 0; } catch (e) { after = true; }
      if (after) hi = mid; else lo = mid + 1;
    }
    if (node.nodeType === 3 && nodes[lo] === node) return starts[lo] + strip(node.data.slice(0, offset)).length;
    return lo < nodes.length ? starts[lo] : text.length;
  };
  const rangeOf = (from, to) => {
    if (to <= from) return null;
    const a = pointAt(from, false), b = pointAt(to - 1, true);
    const r = document.createRange();
    try { r.setStart(a.node, a.offset); r.setEnd(b.node, b.offset); } catch (e) { return null; }
    return r;
  };
  const locate = (t) => {
    const q = strip(t.anchorQuote);
    if (!q || !index) return null;
    let scope = null;
    if (t.anchor) {
      const block = document.querySelector('[data-c="' + CSS.escape(t.anchor) + '"]');
      if (block) {
        const r = document.createRange(); r.selectNodeContents(block);
        scope = [offsetOf(r.startContainer, r.startOffset), offsetOf(r.endContainer, r.endOffset)];
      }
    }
    const pre = strip(t.anchorPrefix), suf = strip(t.anchorSuffix);
    const fit = (at) => {
      let s = 0;
      for (let i = 1; i <= pre.length && at - i >= 0 && index.text[at - i] === pre[pre.length - i]; i++) s++;
      for (let i = 0; i < suf.length && index.text[at + q.length + i] === suf[i]; i++) s++;
      if (scope && at >= scope[0] && at + q.length <= scope[1]) s += 1000;
      return s;
    };
    let best = -1, bestFit = -1;
    for (let at = index.text.indexOf(q); at !== -1; at = index.text.indexOf(q, at + 1)) {
      const f = fit(at); if (f > bestFit) { best = at; bestFit = f; }
    }
    return best < 0 ? null : rangeOf(best, best + q.length);
  };
  const contextOf = (range) => {

    if (!index) buildIndex();
    const a = offsetOf(range.startContainer, range.startOffset), b = offsetOf(range.endContainer, range.endOffset);
    return { prefix: index.text.slice(Math.max(0, a - 32), a), suffix: index.text.slice(b, b + 32) };
  };

  const rawContextOf = (range, n = 32) => {
    const top = SCOPE ? scopeEl() : document.body;
    try {
      const b = document.createRange(); b.setStart(top, 0); b.setEnd(range.startContainer, range.startOffset);
      const a = document.createRange(); a.setStart(range.endContainer, range.endOffset); a.setEnd(top, top.childNodes.length);
      return { prefix: b.toString().slice(-n), suffix: a.toString().slice(0, n) };
    } catch (e) { return { prefix: '', suffix: '' }; }
  };
  const sectionOf = (range) => {

    const hs = [...document.querySelectorAll('h1,h2,h3,h4')].filter((x) => !skipped(x));
    let last = '';
    for (const x of hs) {
      if (range.comparePoint(x, 0) > 0) break;
      last = x.id || tidy(x.textContent).slice(0, 80);
    }
    return last;
  };

  let threads = [];
  let loaded = false;
  let lastGo = null;
  let changedAt = 0;
  const placed = new Map();
  const mine = (m) => (MODE === 'local' ? (m.author === ME && (m.role || 'user') === 'user') : (m.author === ME && m.role !== 'agent'));
  const visible = (t) => !t.archived;
  const openCount = () => threads.filter((t) => visible(t) && !t.resolved).length;

  const statePath = () => {
    let p = PAGE;
    if (p.endsWith('/')) p += 'index.html';
    if (!/\.html?$/i.test(p)) p += '.html';
    return p.replace(/\.html?$/i, '.state.json');
  };
  const LS_KEY = 'kkc:' + (STORE || location.origin) + PAGE;
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {  } };

  const SEEN_KEY = 'kkc-seen:' + (STORE || location.origin) + PAGE;
  const seen = Object.assign({ all: 0, t: {} }, lsGet(SEEN_KEY, {}));
  let seenList = null;

  const SEEN_BEFORE = (() => { const v = MODE === 'server' && server.seenBefore ? Date.parse(server.seenBefore) : NaN; return Number.isFinite(v) ? v : 0; })();
  const seenAt = (t) => Math.max(SEEN_BEFORE, seenList != null ? seenList : seen.all, seen.t[t.threadId] || 0);
  const unreadIn = (t) => t.messages.some((m) => !m.deleted && !mine(m) && msOf(m) > seenAt(t));
  const anyUnread = () => threads.some((t) => visible(t) && unreadIn(t));
  const markSeen = (t) => { const now = Date.now(); if (t) seen.t[t.threadId] = now; else { seen.all = now; seen.t = {}; } lsSet(SEEN_KEY, seen); };

  let saveTimer = null, lastSent = '';
  const stateBody = () => JSON.stringify({ page: PAGE, threads: window.hzComments(), answers: window.kkAnswers ? window.kkAnswers() : null,
    go: window.kkGo || null, goButton: GO_ON });
  const postState = (body) => fetch(STORE + '/__state', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body,
    keepalive: new Blob([body]).size < 60000, credentials: STORE ? 'omit' : 'same-origin' });
  const saveOwn = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const body = stateBody();
      if (body === lastSent) return;
      postState(body).then((r) => { if (r.ok) lastSent = body; }).catch(() => {});
    }, 800);
  };
  const saveLocal = () => {
    lsSet(LS_KEY, threads);
    changedAt = Date.now();
    if (typeof window.kkSaveSoon === 'function') window.kkSaveSoon();
    else if (HAS_STORE) saveOwn();
    paintGo();
    emit('change', { threads: window.hzComments() });
  };
  const fromServer = (list) => {

    const roots = new Map();
    const sorted = [...list].sort((x, y) => String(x.created).localeCompare(String(y.created)) || x.id - y.id);
    for (const c of sorted) if (c.parent == null) roots.set(c.id, {
      threadId: String(c.id), serverId: c.id, resolved: c.state === 'done', archived: false,
      anchorQuote: c.quote || '', anchorPrefix: c.prefix || '', anchorSuffix: c.suffix || '', sectionSlug: '', cluster: null,
      anchor: c.anchor, kind: c.kind || 'data', team: !!c.team, messages: [],
    });
    for (const c of sorted) {
      const t = roots.get(c.parent == null ? c.id : c.parent);
      if (t) t.messages.push({ messageId: String(c.id), author: c.who, body: c.text, role: c.side === 'agent' ? 'agent' : 'user', side: c.side, at: c.created, team: !!c.team, ...(c.voice ? { voice: c.voice } : {}), ...(c.edited ? { edited: c.edited } : {}) });
    }
    return [...roots.values()];
  };
  const load = async () => {
    await probeVoice();
    if (MODE === 'server') { threads = fromServer(server.comments || []); loaded = true; return; }
    let file = null;
    if (HAS_STORE) {
      try { const r = await fetch(STORE + statePath(), { cache: 'no-store', credentials: STORE ? 'omit' : 'same-origin' }); if (r.ok) file = await r.json(); } catch (e) {  }
    }
    if (file && file.go && file.go.at) lastGo = file.go.at;
    let kept = lsGet(LS_KEY, []);

    const hashOf = (text) => { let x = 0; for (let i = 0; i < text.length; i++) x = (x * 31 + text.charCodeAt(i)) | 0; return (x >>> 0).toString(36); };
    const asThread = (id, quote, prefix, suffix, section, body, at) => ({
      threadId: 'k' + id, resolved: false, archived: false, anchorQuote: tidy(quote), anchorPrefix: prefix || '',
      anchorSuffix: suffix || '', sectionSlug: section || '', cluster: null,
      messages: [{ messageId: 'm' + (Date.parse(at) || 0) + '-k' + id, author: ME, body: String(body || ''), role: 'user', at: at || null }],
    });
    const fromTemplate = [];
    try {
      const old = lsGet('kk-comments:' + (document.body.dataset.page || location.pathname), []);
      if (Array.isArray(old)) for (const c of old) if (c && c.quote && c.text) fromTemplate.push(asThread(c.id || hashOf(c.quote + c.at), c.quote, c.prefix, c.suffix, '', c.text, c.at));
    } catch (e) {  }

    const before2 = lsGet('kkc:' + location.pathname, null);
    if (Array.isArray(before2) && !kept.length) kept = before2;
    const fileThreads = (file && Array.isArray(file.threads)) ? file.threads : [];
    const fromFile = fileThreads.map((t) => (t && !Array.isArray(t.messages) && t.words
      ? asThread(hashOf(String(t.words) + String(t.at)), t.words, '', '', t.under, t.comment, t.at) : t)).filter(Boolean);
    kept = (Array.isArray(kept) ? kept : []).concat(fromTemplate);
    const known = new Set(fromFile.map((t) => t.threadId));

    const extra = kept.filter((t) => t && t.threadId && Array.isArray(t.messages) && !known.has(t.threadId));
    threads = fromFile.concat(extra);
    loaded = true;
    if (extra.length || fromFile.some((t, i) => t !== fileThreads[i])) saveLocal();
  };
  window.hzComments = () => (loaded ? JSON.parse(JSON.stringify(threads.map(({ anchor, kind, team, serverId, ...t }) => t))) : []);

  const post = async (body) => {
    const r = await fetch(server.post, { method: 'POST', credentials: 'same-origin',
      headers: serverHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(j.error || String(r.status));
    return j.comment;
  };

  const REC = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  let voiceOK = false;

  const probeVoice = async () => {
    if (!REC) return;
    if (MODE === 'server') { voiceOK = !!(server && server.voice); return; }
    voiceOK = HAS_STORE && attr('voice') != null;
  };
  const fmtDur = (x) => { const n = Math.max(0, Math.round(+x || 0)); return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0'); };

  const sendVoice = async (blob, meta) => {
    const kind = (blob.type || 'audio/webm').split(';')[0];
    if (MODE === 'server') {
      const q = new URLSearchParams({ page: server.page, anchor: meta.anchor || 'page', quote: meta.quote || '', kind: meta.kind || 'data',
        team: meta.team ? '1' : '', parent: meta.parent != null ? String(meta.parent) : '', dur: meta.dur.toFixed(1), lang: LANG,
        ...(meta.prefix ? { prefix: meta.prefix } : {}), ...(meta.suffix ? { suffix: meta.suffix } : {}) });
      const r = await fetch(server.voice + (server.voice.includes('?') ? '&' : '?') + q, { method: 'POST', credentials: 'same-origin', headers: serverHeaders({ 'Content-Type': kind }), body: blob });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || String(r.status));
      return { comment: j.comment };
    }
    const id = uid('v');
    const q = new URLSearchParams({ page: PAGE.replace(/^\//, ''), id, lang: LANG, dur: meta.dur.toFixed(1), ...(meta.soon ? { words: 'soon' } : {}) });
    const r = await fetch(STORE + '/__voice?' + q, { method: 'POST', credentials: STORE ? 'omit' : 'same-origin', headers: { 'Content-Type': kind }, body: blob });
    if (!r.ok) throw new Error(String(r.status));
    const j = await r.json();
    return { voice: { id, src: j.src, dur: Math.round(meta.dur * 10) / 10, type: kind, state: 'pending' } };
  };

  const voiceRow = (m) => {
    const v = m.voice;
    if (!v || !v.src) return null;
    const url = MODE === 'server' || /^https?:/.test(v.src) ? v.src : (STORE || '') + v.src;
    const btn = h('button', { class: 'play', type: 'button', 'aria-label': W.play, title: W.play });
    let audio = null;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!audio) { audio = new Audio(url); audio.addEventListener('ended', () => btn.classList.remove('on')); audio.addEventListener('pause', () => btn.classList.remove('on')); }
      if (audio.paused) { audio.play().then(() => btn.classList.add('on')).catch(() => {}); } else audio.pause();
    });
    const waiting = v.state === 'pending' || v.state === 'uploading';
    return h('div', { class: 'voice' }, btn, h('span', { class: 'dur', text: fmtDur(v.dur) }),
      waiting ? h('i', { class: 'turn', role: 'img', 'aria-label': W.decoding, title: W.decoding }) : null);
  };

  let active = null;

  let kitHidden = /[?&#]present\b/.test(location.search + location.hash);
  const rings = new Map();
  let draftRingEl = null;
  const drawRings = () => {
    const keep = new Set();
    if (!kitHidden) for (const t of threads) {
      if (!visible(t) || t.resolved || !t.anchorEl) continue;
      const el = elementOf(t);
      if (!el) continue;
      keep.add(t.threadId);
      let r = rings.get(t.threadId);
      if (!r) {
        r = { ring: h('div', { class: 'ring' }), badge: h('button', { class: 'badge shout', type: 'button', 'aria-label': W.comments, onclick: () => openThread(t) }) };
        rings.set(t.threadId, r); root.append(r.ring, r.badge);
      }
      const b = el.getBoundingClientRect();
      const on = b.width > 0 && b.height > 0 && b.bottom > 0 && b.top < innerHeight;
      r.ring.style.setProperty('display', on && t.threadId === active ? 'block' : 'none');
      r.badge.style.setProperty('display', on ? 'block' : 'none');
      r.ring.style.setProperty('left', (b.left - 3) + 'px'); r.ring.style.setProperty('top', (b.top - 3) + 'px');
      r.ring.style.setProperty('width', (b.width + 6) + 'px'); r.ring.style.setProperty('height', (b.height + 6) + 'px');
      r.badge.style.setProperty('left', Math.min(innerWidth - 32, b.right - 14) + 'px'); r.badge.style.setProperty('top', Math.max(4, b.top - 10) + 'px');
      r.badge.textContent = String(t.messages.filter((m) => !m.deleted).length);
    }
    for (const [id, r] of rings) if (!keep.has(id)) { r.ring.remove(); r.badge.remove(); rings.delete(id); }
    if (draftRingEl) {
      const b = draftRingEl.el.getBoundingClientRect();
      const st = draftRingEl.ring.style;
      st.setProperty('left', (b.left - 3) + 'px'); st.setProperty('top', (b.top - 3) + 'px');
      st.setProperty('width', (b.width + 6) + 'px'); st.setProperty('height', (b.height + 6) + 'px');
    }
  };
  const draftRing = (el) => {
    if (draftRingEl) { draftRingEl.ring.remove(); draftRingEl = null; }
    if (el) { draftRingEl = { el, ring: h('div', { class: 'ring' }) }; root.append(draftRingEl.ring); drawRings(); }
  };
  const clearMarks = () => { for (const x of [marks, markOn, markHover, markTeam, markTeamOn]) x.clear(); };
  const paintMarks = () => {
    for (const t of threads) {
      const r = placed.get(t.threadId);
      if (!r || t.resolved || !visible(t)) continue;
      if (t.threadId === active) markOn.add(r);
      else if (t.threadId === hovered) (t.team ? markTeamOn : markHover).add(r);
      else (t.team ? markTeam : marks).add(r);
    }
  };
  const mark = () => {
    if (!index) buildIndex();
    placed.clear();
    for (const t of threads) if (visible(t)) placed.set(t.threadId, locate(t));
    drawRings();
    if (!HL) return;
    clearMarks();
    if (kitHidden) { clearDraftMarks(); return; }
    paintMarks();
  };

  let hovered = null;
  const hoverMark = (id) => {
    if (!HL || hovered === id) return;
    hovered = id;
    clearMarks();
    if (kitHidden) return;
    paintMarks();
  };
  const setHidden = (v, note) => {
    kitHidden = v;
    root.classList.toggle('hidden', kitHidden);
    if (kitHidden) { hideAsk(); closeMenu(); if (layer) closeLayer({ force: true, keep: true }); }
    else if (toast) { toast.remove(); toast = null; }
    mark();
    emit(v ? 'hide' : 'show', {});
  };
  const setActive = (id) => { active = id; if (HL) mark(); if (listOpen()) layer.el.classList.toggle('has-active', !!id); };

  let focusNext = null;

  const FIELD_GAP = 4;

  let morphRun = 0;
  const morph = (ids, change, opts = {}) => {
    const body0 = listOpen() && !isPhone() ? layer.el.querySelector('.body') : null;
    const before = new Map();
    if (body0) for (const id of ids) {
      const el = id && body0.querySelector(':scope > [data-id="' + CSS.escape(id) + '"]');
      if (el) before.set(id, el.offsetHeight);
      else if (id && opts.keep === id) before.set(id, 0);
    }
    const s0 = body0 ? body0.scrollTop : 0, dim0 = dim, room0 = roomFor;
    const onEl0 = body0 && body0.querySelector(':scope > .on'), on0 = onEl0 ? onEl0.dataset.id : null, open0 = onEl0 ? openOf(onEl0) : 0;

    const field0 = onEl0 && onEl0.querySelector(':scope > .reply');
    const fieldH = field0 ? field0.offsetHeight + FIELD_GAP : 0, fieldY0 = field0 ? field0.kkcY || 0 : 0;
    const pad0 = body0 ? parseFloat(getComputedStyle(body0).paddingTop) || 0 : 0;

    let front = null;
    if (body0 && body0.classList.contains('scrolls')) {
      const line0 = lineOf(body0);
      for (const el of kidsOf(body0)) { const b = el.offsetTop - s0 + el.offsetHeight * (el.kkcSc || 1); if (b > line0 + 0.5) break; front = { id: el.dataset.id, vis: b }; }
    }
    morphing = true;
    try { change(); } finally { morphing = false; }
    const body = listOpen() && !isPhone() ? layer.el.querySelector('.body') : null;
    if (!body || !body0) return;
    const at = (id) => body.querySelector(':scope > [data-id="' + CSS.escape(id) + '"]');
    const room1 = roomFor, dim1 = dimTarget(body);
    const onEl1 = body.querySelector(':scope > .on'), on1 = onEl1 ? onEl1.dataset.id : null, turns = [];
    if (on0 !== on1) { const a0 = on0 && at(on0); if (a0) turns.push([a0, open0, 0]); if (onEl1) turns.push([onEl1, 0, 1]); }

    dim = dim1; for (const [el, , t] of turns) el.kkcO = t;
    restack(body);

    const sFrom = s0 + (parseFloat(getComputedStyle(body).paddingTop) || 0) - pad0;
    let to = body.scrollTop;
    if (opts.keep && body.classList.contains('scrolls')) { const k = at(opts.keep); to = k ? cleanTarget(body, sFrom, k) : cleanTarget(body, sFrom); }
    else if (body.classList.contains('scrolls')) {
      const f = front && at(front.id), max = body.scrollHeight - body.clientHeight;
      const hold = f ? f.offsetTop + f.offsetHeight * (f.kkcSc || 1) - front.vis : null;
      const on = body.querySelector(':scope > .on');
      const whole = (t) => !on || (on.offsetTop - t >= 11.5 && on.offsetTop + on.offsetHeight * (on.kkcSc || 1) - t <= lineOf(body) + 0.5);

      to = hold !== null && hold >= -0.5 && hold <= max + 0.5 && whole(hold) ? Math.max(0, Math.min(max, hold)) : cleanTarget(body, s0);
    }
    dim = dim0; for (const [el, f] of turns) el.kkcO = f;
    const grow = [];
    for (const [id, h0] of before) { const el = at(id); if (el && Math.abs(el.offsetHeight - h0) >= 1) grow.push([el, h0, el.offsetHeight]); }
    const ms = on0 !== on1 ? (on1 ? 360 : 300) : 240, ease = on0 !== on1 ? curveSheet : curve;
    if (reduced() || (!grow.length && !turns.length && Math.abs(to - sFrom) < 0.5 && dim0 === dim1 && Math.abs(room1 - room0) < 0.5)) {
      for (const [el] of turns) el.kkcO = null;
      body.scrollTop = to; body.kkcExpect = body.scrollTop; restack(body); return;
    }

    const out = on1 && on1 !== on0 ? onEl1.querySelector(':scope > .reply') : null;
    const outH = out ? out.offsetHeight + FIELD_GAP : 0;
    const back = field0 && on0 !== on1 ? at(on0) : null;
    let ghost = null;
    if (back) {
      ghost = field0.cloneNode(true);
      const ta0 = field0.querySelector('textarea'), ta1 = ghost.querySelector('textarea');
      if (ta0 && ta1) ta1.value = ta0.value;
      ghost.setAttribute('aria-hidden', 'true'); ghost.inert = true;
      back.classList.add('folding'); back.append(ghost);
    }
    const panel = body.parentNode;
    const frame = (e) => {
      for (const [el, h0, h1] of grow) {
        el.style.setProperty('height', (h0 + (h1 - h0) * e).toFixed(2) + 'px');
        if (h0 === 0) { el.style.setProperty('margin-top', (-tune.gap * (1 - e)).toFixed(2) + 'px'); el.style.setProperty('opacity', e.toFixed(3)); }
      }
      if (out) { out.kkcY = -outH * (1 - e); out.style.setProperty('transform', 'translateY(' + out.kkcY.toFixed(2) + 'px)'); }
      if (ghost) ghost.style.setProperty('transform', 'translateY(' + (fieldY0 + (-fieldH - fieldY0) * e).toFixed(2) + 'px)');
      roomFor = room0 + (room1 - room0) * e;
      if (panel && panel.style) panel.style.setProperty('--kkc-room', roomFor.toFixed(2) + 'px');
      body.scrollTop = sFrom + (to - sFrom) * e;
      body.kkcExpect = body.scrollTop;
      dim = dim0 + (dim1 - dim0) * e;
      for (const [el, f, t] of turns) el.kkcO = f + (t - f) * e;
      restack(body);
    };
    for (const [el] of grow) { el.kkcCut = false; el.kkcGrow = true; el.style.setProperty('clip-path', 'inset(-64px -64px 0 -64px)'); }
    morphing = true;
    frame(0);
    const t0 = performance.now(), run = ++morphRun;
    const tick = () => {
      if (run !== morphRun) return;
      if (!body.isConnected) { morphing = false; roomFor = room1; for (const [el] of grow) el.kkcGrow = false; return; }
      const k = Math.min(1, (performance.now() - t0) / ms);
      frame(ease(k));
      if (k < 1) { requestAnimationFrame(tick); return; }
      for (const [el, h0] of grow) {
        el.kkcGrow = false;
        for (const p of ['height', 'clip-path', 'opacity']) el.style.removeProperty(p);
        if (h0 === 0) { el.style.removeProperty('margin-top'); el.kkcMt = 0; }
      }
      for (const [el] of turns) el.kkcO = null;
      if (out) { out.kkcY = 0; out.style.removeProperty('transform'); }
      if (ghost) { ghost.remove(); back.classList.remove('folding'); }
      morphing = false; dim = dim1; roomFor = room1; body.scrollTop = to; body.kkcExpect = body.scrollTop; restack(body);
    };
    requestAnimationFrame(tick);
  };
  const activate = (t, focus = !isPhone()) => {
    if (active === t.threadId) return;
    markSeen(t);
    focusNext = focus && !t.resolved ? t.threadId : null;
    morph([active, t.threadId], () => { setActive(t.threadId); refreshList(); });
    const r = placed.get(t.threadId) || elementOf(t) || (MODE === 'server' ? blockOf(t) : null);
    if (r && !isPhone()) {
      const b = r.getBoundingClientRect();
      if (b.top < 48 || b.bottom > innerHeight - 48) window.scrollTo({ top: Math.max(0, scrollY + b.top - innerHeight * 0.32), behavior: reduced() ? 'auto' : 'smooth' });
    }
  };
  const deactivate = () => { if (!active) return; morph([active], () => { setActive(null); refreshList(); }); };
  const hit = (x, y) => {
    let node = null, off = 0;
    if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); if (p) { node = p.offsetNode; off = p.offset; } }
    else if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); if (r) { node = r.startContainer; off = r.startOffset; } }
    if (!node || node.nodeType !== 3) return null;
    let found = null, size = Infinity;
    for (const t of threads) {
      const r = placed.get(t.threadId);
      if (!r || t.resolved || !visible(t)) continue;
      let inside = false;
      try { inside = r.isPointInRange(node, off) || (off > 0 && r.isPointInRange(node, off - 1)); } catch (e) { inside = false; }
      if (!inside) continue;
      const over = [...r.getClientRects()].some((b) => x >= b.left - 1 && x <= b.right + 1 && y >= b.top - 2 && y <= b.bottom + 2);
      if (!over) continue;
      const len = r.toString().length;
      if (len < size) { found = t; size = len; }
    }
    return found;
  };

  const dock = h('div', { class: 'dock', role: 'toolbar', 'aria-label': W.comments });

  const bubble = h('i', { class: 'bubble mark', 'aria-hidden': 'true' });
  const plusMark = svg(ICON.plus, { w: '2' }); plusMark.setAttribute('class', 'pl');
  const listBtn = h('button', { class: 'list', type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': 'false',

    onclick: () => (!listOpen() ? (openCount() ? openList() : startDraft(null, null, { page: true })) : listBtn.classList.contains('as-plus') ? startPageDraft() : closeLayer({ force: true, keep: true })) },
    bubble, h('span', { class: 'word', text: W.comments }), plusMark);
  const turnDock = (open) => {
    const w0 = listBtn.offsetWidth;
    listBtn.classList.toggle('as-plus', open);
    if (open) { listBtn.setAttribute('aria-label', W.wholePagePh); listBtn.title = W.wholePagePh; listBtn.removeAttribute('aria-expanded'); listBtn.removeAttribute('aria-haspopup'); }
    else { listBtn.title = W.comments; listBtn.setAttribute('aria-haspopup', 'dialog'); listBtn.setAttribute('aria-expanded', 'false'); count(); }
    void w0;
    const icon = open ? plusMark : bubble;
    if (!reduced()) animate(icon, [{ opacity: 0, transform: `rotate(${open ? -90 : 90}deg) scale(.6)` }, { opacity: 1, transform: 'none' }], 200);
  };
  listBtn.title = W.comments;
  dock.append(listBtn);
  let goBtn = null, headGo = null, goWord = null;
  if (GO_ON) {
    goBtn = h('button', { class: 'go', type: 'button', title: W.goTitle, onclick: () => go() }, W.go);
    dock.append(goBtn);
  }
  const goButtons = () => [goBtn, headGo].filter(Boolean);
  let lastN = null;
  const count = () => {
    const n = openCount(), news = anyUnread();
    lastN = n;
    if (!listBtn.classList.contains('as-plus')) listBtn.setAttribute('aria-label', W.comments + (n ? ', ' + n : '') + (news ? ', ' + W.unread.toLowerCase() : ''));
  };

  const paintGo = () => {
    if (!goBtn || goWord) return;
    const since = lastGo ? Date.parse(lastGo) : 0;
    const fresh = changedAt > since || threads.some((t) => t.messages.some((m) => mine(m) && msOf(m) > since));
    for (const b of goButtons()) {
      const was = b.classList.contains('ready');
      b.classList.toggle('ready', !!fresh);
      if (fresh && !was && b.isConnected) animate(b, [{ transform: 'scale(.9)', opacity: 0.6 }, { transform: 'scale(1)', opacity: 1 }], 200);
    }
  };
  const go = async () => {

    const done = (ok) => {
      if (!ok) { say(W.goFail); paintGo(); return; }
      goWord = W.goSent;
      for (const b of goButtons()) { b.replaceChildren(svg(ICON.check, { w: '2.2' })); b.setAttribute('aria-label', W.goSent); b.classList.add('just'); }
      setTimeout(() => { goWord = null; for (const b of goButtons()) { b.textContent = W.go; b.removeAttribute('aria-label'); b.classList.remove('just'); } paintGo(); }, 1800);
    };
    try {
      const at = new Date().toISOString();
      if (typeof window.kkGoNow === 'function') await window.kkGoNow();
      else {
        window.kkGo = { at };
        if (HAS_STORE) { const r = await postState(stateBody()); if (!r.ok) throw new Error(String(r.status)); }
      }
      lastGo = (window.kkGo && window.kkGo.at) || at; changedAt = 0;
      for (const b of goButtons()) b.classList.remove('ready');
      done(true);
      emit('go', { at: lastGo });
    } catch (e) { done(false); }
  };

  const placeDock = () => {
    const vw = document.documentElement.clientWidth || innerWidth, vh = innerHeight;
    let lift = 0;
    dock.style.setProperty('visibility', 'hidden');
    const seen = new Set();
    for (const x of [vw - 24, vw - 120, vw - 220, vw - 300]) for (const y of [vh - 8, vh - 30, vh - 56]) {
      for (let el of document.elementsFromPoint(Math.max(0, x), Math.max(0, y))) {
        for (let depth = 0; el && el !== document.body && el !== document.documentElement && depth < 10; depth++, el = el.parentElement) {
          if (seen.has(el) || el === host) break;
          seen.add(el);
          const cs = getComputedStyle(el);
          if ((cs.position === 'fixed' || cs.position === 'sticky') && cs.visibility !== 'hidden' && Number(cs.opacity) > 0) {
            const r = el.getBoundingClientRect();
            if (r.height > 0 && r.height < vh * 0.5 && r.bottom >= vh - 4 && r.top > vh - 200) lift = Math.max(lift, vh - r.top + 8);
          }
        }
      }
    }
    dock.style.removeProperty('visibility');
    dock.style.setProperty('margin-bottom', lift ? Math.round(lift) + 'px' : '0px');
  };

  const spacer = document.createElement('div');
  spacer.setAttribute('data-kkc-spacer', ''); spacer.setAttribute('aria-hidden', 'true');
  const placeSpacer = () => {
    const bs = getComputedStyle(document.body), hs = getComputedStyle(document.documentElement);
    const scrolls = !/hidden|clip/.test(bs.overflowY) && !/hidden|clip/.test(hs.overflowY);
    spacer.style.setProperty('height', scrolls && !root.classList.contains('dock-off') ? (dock.getBoundingClientRect().height + 28) + 'px' : '0px');
    if (spacer.parentNode !== document.body || spacer.nextSibling !== host) document.body.insertBefore(spacer, host);
  };

  let layer = null;
  let ask = null;
  let menu = null;
  let toast = null;
  const listOpen = () => !!(layer && layer.kind === 'list');
  const place = (el, rects, prefer, gap = 8) => {
    const vw = document.documentElement.clientWidth || innerWidth, vh = innerHeight, m = 12;
    const w = el.offsetWidth, ht = el.offsetHeight;
    const first = rects[0], last = rects[rects.length - 1];
    const below = last.bottom + gap, above = first.top - gap - ht;
    let top;
    if (prefer === 'above') top = above >= m ? above : (below + ht <= vh - m ? below : clamp(above, m, vh - m - ht));
    else top = below + ht <= vh - m ? below : (above >= m ? above : clamp(below, m, Math.max(m, vh - m - ht)));
    let left;
    if (prefer === 'above') { const line = rects.filter((r) => Math.abs(r.top - first.top) < 4); const l = Math.min(...line.map((r) => r.left)), rr = Math.max(...line.map((r) => r.right)); left = (l + rr) / 2 - w / 2; }
    else { const line = rects.filter((r) => Math.abs(r.top - last.top) < 4); left = top >= last.bottom ? Math.min(...line.map((r) => r.left)) - 8 : first.left - 8; }
    el.style.setProperty('top', Math.round(top) + 'px');
    el.style.setProperty('left', Math.round(clamp(left, m, Math.max(m, vw - m - w))) + 'px');
    return top >= last.bottom ? 'below' : 'above';
  };
  const rectsOf = (range) => [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
  const onScreen = (rects) => rects.some((r) => r.bottom > 0 && r.top < innerHeight);

  const drafts = new Map(lsGet('kkc-drafts:' + PAGE, []));
  const keepDrafts = () => lsSet('kkc-drafts:' + PAGE, [...drafts].slice(-30));

  const insetTo = (el) => {
    const b = listBtn.getBoundingClientRect(), c = el.getBoundingClientRect();
    if (!b.width) return null;
    return `inset(${Math.max(0, b.top - c.top).toFixed(1)}px ${Math.max(0, c.right - b.right).toFixed(1)}px ${Math.max(0, c.bottom - b.bottom).toFixed(1)}px ${Math.max(0, b.left - c.left).toFixed(1)}px round ${(b.height / 2).toFixed(1)}px)`;
  };
  const growFromDock = (el, swap) => {
    if (root.classList.contains('dock-off')) {
      root.classList.add('composing'); el.kkcInset = null;
      if (!reduced() && !swap) animate(el, [{ opacity: 0 }, { opacity: 1 }], 120);
      return;
    }
    root.classList.add('composing');
    el.kkcInset = insetTo(el);
    if (reduced() || swap) return;

    animate(el, [{ clipPath: el.kkcInset }, { clipPath: 'inset(0px 0px 0px 0px round 24px)' }], 300).then(() => { if (el.isConnected) el.style.removeProperty('clip-path'); });
    for (const ch of el.children) animate(ch, [{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1 }], 300).then(() => { if (ch.isConnected) ch.style.removeProperty('opacity'); });
  };
  const shrinkToDock = async (el, now) => {
    if (!el.isConnected) return;

    if (!el.kkcInset && !root.classList.contains('dock-off')) el.kkcInset = insetTo(el);
    if (!el.kkcInset && !now && !reduced()) await animate(el, [{ opacity: 1 }, { opacity: 0 }], 120);
    if (el.kkcInset && !now && !reduced()) {
      for (const ch of el.children) animate(ch, [{ opacity: 1 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }], 200);
      await animate(el, [{ clipPath: 'inset(0px 0px 0px 0px round 24px)' }, { clipPath: el.kkcInset }], 200);
    }
    el.remove();
    if (!root.querySelector(':scope > .compose-card')) root.classList.remove('composing');
  };

  let roomTick = 0;
  const bodyNow = () => (listOpen() && !isPhone() ? layer.el.querySelector('.body') : null);
  const putRoom = (v) => {
    const d = v - roomFor;
    roomFor = v;
    if (listOpen()) layer.el.style.setProperty('--kkc-room', v.toFixed(2) + 'px');
    const body = bodyNow();
    if (!body) return;
    if (!morphing && Math.abs(d) > 0.01 && body.classList.contains('scrolls')) { body.scrollTop += d; body.kkcExpect = body.scrollTop; }
    restack(body);
  };
  const holdRoom = (el, now) => {
    const ans = el && el.isConnected ? el.querySelector(':scope > .answers:not(.gone)') : null;
    const want = el && el.isConnected ? Math.max(0, el.getBoundingClientRect().height + (ans ? ans.offsetHeight + 10 : 0) + 24 - ROW) : 0;
    const my = ++roomTick, from = roomFor;
    if (now || morphing || reduced() || Math.abs(want - from) < 0.5 || !bodyNow()) { putRoom(want); return; }
    const t0 = performance.now();
    const tick = () => {
      if (my !== roomTick || morphing) return;
      const k = Math.min(1, (performance.now() - t0) / 300);
      putRoom(from + (want - from) * curve(k));
      if (k < 1) { requestAnimationFrame(tick); return; }
      const b = bodyNow(); if (b) { b.kkcDir = 0; settle(b); }
    };
    requestAnimationFrame(tick);
  };
  const closeLayer = async (opts = {}) => {
    const l = layer;
    if (!l) return true;

    const box = l.el && l.el.isConnected ? l.el.getBoundingClientRect() : null;
    if (l.keepDraft) l.keepDraft();
    if (toast && toastLayer === l) dropToast(true);
    if (l.beforeClose) l.beforeClose(opts);
    layer = null;
    const aside = root.classList.contains('listing') || root.classList.contains('sheeted');
    root.classList.remove('listing', 'sheeted');
    if (aside) root.classList.add('dock-later');
    if (l.onClose) l.onClose();
    if (l.kind === 'list') document.documentElement.classList.remove('kkc-aside');
    listBtn.setAttribute('aria-expanded', 'false');
    if (l.kind === 'draft') clearDraftMarks();
    if (active && !opts.keepActive) setActive(null);

    emit('close', { kind: l.kind, ...(opts.swap ? { swap: true } : {}), ...(opts.sent || l.sent ? { sent: true } : {}),
      rect: box ? { x: Math.round(box.left), y: Math.round(box.top), width: Math.round(box.width), height: Math.round(box.height) } : null });
    const parts = [l.el, l.backdrop].filter(Boolean);
    if (l.sheet && !opts.instant) await Promise.all([animate(l.el, [{ transform: 'translateY(0)' }, { transform: 'translateY(100%)' }], 200, SHEET), l.backdrop && animate(l.backdrop, [{ opacity: 1 }, { opacity: 0 }], 200)]);
    else if (l.kind === 'list') await animate(l.el, [{ opacity: 1, transform: 'translateX(0)' }, { opacity: 0, transform: 'translateX(16px)' }], 200);
    else if (l.fromDock) await shrinkToDock(l.el, !!opts.now);
    else await animate(l.el, [{ opacity: 1, transform: 'translateY(0) scale(1)' }, { opacity: 0, transform: `translateY(${l.from === 'above' ? 4 : -4}px) scale(.97)` }], 120);
    parts.forEach((p) => p.remove());
    if (aside && !root.classList.contains('listing') && !root.classList.contains('sheeted')) root.classList.remove('dock-later');
    return true;
  };
  const openLayer = (l) => {

    if (toast) dropToast(true);
    layer = l;
    if (l.kind === 'list') root.classList.add('listing');
    if (l.sheet) root.classList.add('sheeted');
    if (l.backdrop) root.append(l.backdrop);
    root.append(l.el);
    if (l.position) l.from = l.position();
    if (!l.fromDock && !root.querySelector(':scope > .compose-card')) root.classList.remove('composing');
    if (l.fromDock && !isPhone()) growFromDock(l.el, l.swap);
    else if (l.sheet && !l.swap) {
      if (l.backdrop) animate(l.backdrop, [{ opacity: 0 }, { opacity: 1 }], 200);
      animate(l.el, [{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], 320, SHEET);
    } else if (l.kind === 'list') {
      animate(l.el, [{ opacity: 0, transform: 'translateX(16px)' }, { opacity: 1, transform: 'translateX(0)' }], 200);

      const w = Math.round(innerWidth - l.el.getBoundingClientRect().left + 12);
      if (PUSH && innerWidth >= 1100 && contentRight() > innerWidth - w - 8) {
        document.documentElement.style.setProperty('--kkc-aside', w + 'px');
        document.documentElement.classList.add('kkc-aside');
      }
    } else animate(l.el, [{ opacity: 0, transform: `translateY(${l.from === 'above' ? 6 : -6}px) scale(.97)` }, { opacity: 1, transform: 'translateY(0) scale(1)' }], 200);

    const boxOf = (b) => ({ x: Math.round(b.left), y: Math.round(b.top), width: Math.round(b.width), height: Math.round(b.height) });
    emit('open', { kind: l.kind, rect: boxOf(l.el.getBoundingClientRect()) });
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (layer !== l || !l.el.isConnected) return;
      emit('place', { kind: l.kind, rect: boxOf(l.el.getBoundingClientRect()) });
    }));
  };

  const contentRight = () => {
    const vw = document.documentElement.clientWidth || innerWidth;
    const all = document.body.getElementsByTagName('*');
    let right = 0;
    for (let i = 0; i < all.length && i < 2000; i++) {
      const e = all[i];
      if (e === host || e === spacer) continue;
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height || r.width > vw * 0.9 || r.bottom < 0 || r.top > innerHeight) continue;
      if (r.right > right) right = r.right;
    }
    return right;
  };
  let toastLayer = null, toastAbout = null;
  const dropToast = (fast) => {
    if (!toast) return;
    const it = toast, el = toastLayer && toastLayer.el;
    toast = null; toastAbout = null;
    animate(it, [{ opacity: 1, transform: 'translate(-50%, 0)' }, { opacity: 0, transform: 'translate(-50%, 6px)' }], fast ? 120 : 200).then(() => {
      it.remove();
      if (el && !(toast && toastLayer && toastLayer.el === el)) el.classList.remove('toasting');
    });
  };
  const say = (text, action, about) => {
    if (toast) { toast.remove(); toast = null; if (toastLayer && toastLayer.el) toastLayer.el.classList.remove('toasting'); }
    toastLayer = layer; toastAbout = about || null;
    let slotted = false;
    toast = h('div', { class: 'toast shout' + (action ? '' : ' plain'), role: 'status' }, h('span', { text }),
      action ? h('button', { class: 'pill', type: 'button', onclick: () => { action.run(); dropToast(true); } }, action.label) : null);
    root.append(toast);
    toast.style.setProperty('transform', 'translateX(-50%)');
    if (listOpen()) {
      const b = layer.el.getBoundingClientRect();
      const slot = layer.el.querySelector('.dockfield');
      const btn = slot && slot.querySelector('.field');
      toast.style.setProperty('left', Math.round(b.left + b.width / 2) + 'px');
      if (btn) {
        const r = btn.getBoundingClientRect();
        toast.style.setProperty('bottom', Math.round(innerHeight - r.bottom + (r.height - toast.offsetHeight) / 2) + 'px');
        slotted = !layer.el.classList.contains('toasting');
        layer.el.classList.add('toasting');
      } else if (slot) toast.style.setProperty('bottom', Math.round(innerHeight - slot.getBoundingClientRect().top + 8) + 'px');
    }
    const rise = (el) => animate(el, [{ opacity: 0, transform: 'translate(-50%, 10px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], 200);
    if (slotted) { const el = toast; el.style.setProperty('opacity', '0'); setTimeout(() => { if (el.isConnected) rise(el); }, 110); }
    else rise(toast);
    const it = toast;
    setTimeout(() => { if (toast === it) dropToast(false); }, action ? 6000 : 2200);
  };
  const closeMenu = () => { root.classList.remove('menuing'); if (menu) { const m = menu; menu = null; if (m.button) m.button.setAttribute('aria-expanded', 'false'); animate(m.el, [{ opacity: 1 }, { opacity: 0 }], 120).then(() => m.el.remove()); } };
  const openMenu = (button, items) => {
    closeMenu();
    const el = h('div', { class: 'menu', role: 'menu' }, items.map((it) => h('button', { type: 'button', role: 'menuitem',
      class: it.danger ? 'danger' : null, onclick: (e) => { e.stopPropagation(); closeMenu(); it.run(); } }, h('span', { text: it.label }), it.kbd ? h('span', { class: 'kbd', text: it.kbd }) : null)));
    root.append(el);
    root.classList.add('menuing');
    const b = button.getBoundingClientRect();
    const w = el.offsetWidth, ht = el.offsetHeight;
    const right = b.left + b.width / 2 > innerWidth / 2;
    el.style.setProperty('left', Math.round(clamp(right ? b.right - w : b.left, 8, innerWidth - 8 - w)) + 'px');
    const downward = b.bottom + 6 + ht <= innerHeight - 8;
    el.style.setProperty('top', Math.round(downward ? b.bottom + 6 : b.top - 6 - ht) + 'px');
    el.style.setProperty('transform-origin', (right ? 'right ' : 'left ') + (downward ? 'top' : 'bottom'));
    button.setAttribute('aria-expanded', 'true');
    menu = { el, button };
    animate(el, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'scale(1)' }], 120);
    el.querySelector('button').focus({ preventScroll: true });
  };

  const field = ({ placeholder, label, submit, initial = '', onSubmit, onCancel, onInput, cancel = false, extras, voice, autofocus = true, quiet = false, big = false, answers = null, onCall = null }) => {
    const ta = h('textarea', { rows: '1', placeholder, 'aria-label': label || placeholder, enterkeyhint: 'send' });
    ta.value = initial;
    const send = h('button', { class: 'ret', type: 'button', 'aria-label': submit, title: submit + ' · ↵', disabled: !initial.trim() }, svg(ICON.ret, { box: '0 0 15 12', fill: true }));
    const err = h('div', { class: 'err', role: 'alert', hidden: true });
    const grow = () => { ta.style.setProperty('height', 'auto'); ta.style.setProperty('height', Math.min(ta.scrollHeight, 240) + 'px'); if (layer && layer.position && !layer.sheet) layer.position(); };

    const callKey = big && onCall && voiceOK ? h('button', { class: 'ckey', type: 'button', 'aria-label': W.call, title: W.callTitle }, svg(ICON.phone, { box: '0 0 24 24', fill: true })) : null;
    const mic = !callKey && voice && SR && isPhone() ? h('button', { class: 'mic', type: 'button', 'aria-label': W.dictate, title: W.dictate }, svg(ICON.mic)) : null;
    let rec = null;
    const stopTalk = () => { if (rec) { try { rec.stop(); } catch (e) {  } } };
    const cancelBtn = cancel && isPhone() ? h('button', { class: 'cancel', type: 'button', text: W.cancel, onclick: () => { stopTalk(); if (onCancel) onCancel(ta.value); } }) : null;

    let line = null, hintEl = null, mirror = null, ansEl = null, stillT = 0;
    const tw = big ? h('div', { class: 'tw' }, ta) : null;
    if (big) {
      hintEl = h('span', { class: 'hint', 'aria-hidden': 'true', text: placeholder });
      line = h('i', { class: 'line blink', 'aria-hidden': 'true' });
      mirror = h('div', { class: 'mirror', 'aria-hidden': 'true' });
      tw.append(hintEl, line, mirror);
    }
    const box = h('div', { class: big ? 'field big' : 'field' }, big ? tw : ta, h('div', { class: 'tools' }, cancelBtn, mic, callKey, send), err);
    const placeLine = () => {
      if (!line) return;
      const v = ta.value, focused = shadow.activeElement === ta;
      const at = focused && ta.selectionStart != null ? ta.selectionStart : v.length;
      mirror.style.width = ta.clientWidth + 'px';
      mirror.textContent = v.slice(0, at);
      const mark = document.createElement('span'); mark.textContent = '\u200b'; mirror.append(mark);
      const lh = parseFloat(getComputedStyle(ta).lineHeight) || 36;
      line.style.transform = `translate(${mark.offsetLeft}px, ${mark.offsetTop - ta.scrollTop + (lh - line.offsetHeight) / 2}px)`;
      hintEl.hidden = !!v;
    };
    const blink = () => {
      if (!line) return;
      line.classList.remove('blink'); clearTimeout(stillT);
      stillT = setTimeout(() => line.classList.toggle('blink', shadow.activeElement === ta || box.classList.contains('armed')), 530);
    };
    if (answers && answers.length) {
      ansEl = h('div', { class: 'answers', role: 'group', 'aria-label': W.answersLabel || '' },
        ...answers.map((a) => h('button', { type: 'button', class: 'ans', text: a,

          onmousedown: (e) => e.preventDefault(), onclick: () => { ta.value = a; go(); } })));
    }
    const showTools = () => {

      const has = !!ta.value.trim();
      box.classList.toggle('has', has);
      send.disabled = !has;
      send.hidden = !has;
      if (ansEl) ansEl.classList.toggle('gone', !!ta.value);
      if (callKey) callKey.hidden = has;
      placeLine();
    };
    if (callKey) {

      callKey.addEventListener('mousedown', (e) => e.preventDefault());
      callKey.addEventListener('click', () => onCall());
    }
    const talk = () => {
      if (rec) { stopTalk(); return; }
      if (!SR) { err.textContent = W.dictateFail; err.hidden = false; return; }
      const base = ta.value.trim();
      rec = new SR();
      rec.lang = LANG === 'ru' ? 'ru-RU' : 'en-US'; rec.interimResults = true; rec.continuous = true;
      rec.onresult = (e) => {
        let said = '';
        for (let i = 0; i < e.results.length; i++) said += e.results[i][0].transcript;
        ta.value = (base ? base + ' ' : '') + said.trim();
        showTools(); grow(); if (onInput) onInput(ta.value);
      };
      rec.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') { err.textContent = W.dictateFail; err.hidden = false; } };
      rec.onend = () => { rec = null; box.classList.remove('talking'); ta.placeholder = placeholder; if (mic) { mic.setAttribute('aria-label', W.dictate); mic.title = W.dictate; } showTools(); };
      try {
        rec.start();
        box.classList.add('talking'); ta.placeholder = W.listening; err.hidden = true;
        if (mic) { mic.setAttribute('aria-label', W.stop); mic.title = W.stop; mic.hidden = false; }
      } catch (e) { rec = null; err.textContent = W.dictateFail; err.hidden = false; }
    };
    if (mic) mic.addEventListener('click', talk);
    let busy = false;
    const go = async () => {
      stopTalk();
      const text = ta.value.trim();
      if (!text || busy) return;
      busy = true; send.disabled = true; err.hidden = true;
      try { await onSubmit(text, extras ? extras.value() : {}); ta.value = ''; showTools(); grow(); }
      catch (e) { err.textContent = W.failed; err.hidden = false; send.disabled = false; }
      busy = false;
    };
    ta.addEventListener('input', () => { showTools(); grow(); blink(); if (onInput) onInput(ta.value); });
    if (big) {
      for (const ev of ['focus', 'blur', 'click', 'keyup', 'select', 'scroll']) ta.addEventListener(ev, () => { placeLine(); if (ev === 'focus') box.classList.remove('armed'); if (ev === 'focus' || ev === 'blur') blink(); });
      document.addEventListener('selectionchange', () => { if (shadow.activeElement === ta) placeLine(); });
      if (window.ResizeObserver) new ResizeObserver(() => placeLine()).observe(ta);
    }
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.altKey && !e.isComposing) { e.preventDefault(); go(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); stopTalk(); if (onCancel) onCancel(ta.value); }
    });
    send.addEventListener('click', go);
    showTools();
    requestAnimationFrame(grow);
    const api = { el: box, ta, answers: ansEl, arm: () => { box.classList.add('armed'); blink(); placeLine(); },
      value: () => ta.value, dirty: () => ta.value.trim() !== initial.trim() && !!ta.value.trim(),
      focus: () => { ta.focus({ preventScroll: true }); const n = ta.value.length; try { ta.setSelectionRange(n, n); } catch (e) {  } },
      dictate: talk, stop: stopTalk, extras };
    if (autofocus) requestAnimationFrame(() => api.focus());
    return api;
  };

  const teamChip = (onChange) => {
    if (MODE !== 'server' || !server.teamToggle) return null;
    let on = true;
    const chip = h('button', { class: 'chip', type: 'button', 'aria-pressed': 'true' }, svg(ICON.lock), h('span', { text: W.teamOnly }));
    chip.addEventListener('click', () => { on = !on; chip.setAttribute('aria-pressed', String(on)); if (onChange) onChange(on); });
    return { el: chip, value: () => ({ kind: 'data', team: on }) };
  };

  const cssPath = (el) => {
    const parts = [];
    for (let n = el; n && n.nodeType === 1 && n !== document.body && parts.length < 14; n = n.parentElement) {
      if (n.id && /^[A-Za-z][\w-]*$/.test(n.id)) { parts.unshift('#' + n.id); break; }
      let i = 1;
      for (let x = n.previousElementSibling; x; x = x.previousElementSibling) if (x.tagName === n.tagName) i++;
      parts.unshift(n.tagName.toLowerCase() + ':nth-of-type(' + i + ')');
    }
    return (parts[0] && parts[0][0] === '#' ? '' : 'body > ') + parts.join(' > ');
  };
  const elementQuote = (el) => {
    const pic = el.closest('img,svg,video,canvas,picture,figure') || el;
    const img = pic.tagName === 'IMG' ? pic : pic.querySelector && pic.querySelector('img');
    const name = (img && (img.alt || (img.currentSrc || img.src || '').split('/').pop().split('?')[0]))
      || tidy(pic.getAttribute('aria-label') || pic.textContent || '').slice(0, 80) || pic.tagName.toLowerCase();
    return '[' + W.picture + '] ' + name;
  };
  const elementOf = (t) => { if (!t.anchorEl) return null; try { return document.querySelector(t.anchorEl); } catch (e) { return null; } };
  const grabber = () => h('div', { class: 'grab', 'aria-hidden': 'true' }, h('i'));

  const putInList = (panel, el) => {
    const body = panel.querySelector('.body');
    const full = !!body && body.scrollHeight > body.clientHeight + 1;
    if (isPhone() || full || !body) { panel.insertBefore(el, body); if (full) body.scrollTop = 0; }
    else { el.classList.add('at-end'); panel.classList.add('end-draft'); panel.append(el); }
  };

  const startDraft = (range, element, opts = {}) => {
    if (!loaded || kitHidden) return;
    const page = !!opts.page;
    hideAsk();
    closeMenu();

    const inList = listOpen() && !isPhone();
    const swap = !isPhone() && root.classList.contains('composing');
    if (inList && layer.compose && layer.keepDraft) layer.keepDraft(true);
    if (layer && !inList) closeLayer({ force: true, keep: true, now: true, swap: true });
    const quietly = !!opts.quiet && !isPhone();
    if (quiet) { const q = quiet; quiet = null; q.drop(); }
    buildIndex();
    const quote = page ? '' : element ? elementQuote(element) : tidy(range.toString()).slice(0, 2000);
    if (!page && !strip(quote)) return;
    const ctx = page || element ? { prefix: '', suffix: '' } : contextOf(range);
    const keep = page || element ? null : range.cloneRange();
    const anchorEl = element ? cssPath(element) : null;
    const rectsNow = () => (element ? [element.getBoundingClientRect()] : keep ? rectsOf(keep) : []);
    let anchor = null;
    if (MODE === 'server' && page) anchor = 'page';
    else if (MODE === 'server') {
      const start = element || (range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement);
      const block = start && start.closest('[data-c]');
      anchor = block ? block.getAttribute('data-c') : 'page';
    }

    let teamDraft = MODE === 'server' && !!(server && server.teamToggle);
    const paintDraft = () => { clearDraftMarks(); if (keep && HL) (teamDraft ? markTeamDraft : markDraft).add(keep); };
    if (!quietly) paintDraft();
    if (element) draftRing(element);
    if (!quietly) { const sel = getSelection(); if (sel) sel.removeAllRanges(); }
    const key = strip(quote);
    const submit = MODE === 'server' ? W.send : W.save;
    let c, sent = false, dropDraft = () => {};
    const finish = async (text, extra, rec) => {
      let made;
      if (MODE === 'server') {

        const raw = keep ? rawContextOf(keep) : { prefix: '', suffix: '' };
        const got = rec ? (await sendVoice(rec.blob, { anchor, quote: page ? null : quote, kind: extra.kind || 'data', team: !!extra.team, dur: rec.dur, prefix: raw.prefix, suffix: raw.suffix })).comment
          : await post({ page: server.page, anchor, quote: page ? null : quote, prefix: raw.prefix, suffix: raw.suffix, text, kind: extra.kind || 'data', team: !!extra.team, parent: null });
        [made] = fromServer([got]);
        threads.push(made);
        emit('change', { threads: window.hzComments() });
      } else {
        const vo = rec ? (await sendVoice(rec.blob, { dur: rec.dur })).voice : null;
        made = { threadId: uid('c'), resolved: false, archived: false, anchorQuote: quote,
          anchorPrefix: ctx.prefix, anchorSuffix: ctx.suffix, sectionSlug: keep ? sectionOf(keep) : '', cluster: null,
          messages: [{ messageId: uid('m'), author: ME, body: text, role: 'user', at: new Date().toISOString(), ...(vo ? { voice: vo } : {}) }] };
        if (anchorEl) made.anchorEl = anchorEl;
        threads.push(made);
        saveLocal();
        if (vo) { setTimeout(pullAgent, 4000); setTimeout(pullAgent, 10000); }
      }
      sent = true; drafts.delete(key); keepDrafts();
      if (inList && listOpen()) morph([made.threadId], () => { dropDraft(true); buildIndex(); mark(); count(); refreshList(); }, { keep: made.threadId });
      else { if (inList) dropDraft(); else await closeLayer({ force: true, sent: true }); buildIndex(); mark(); count(); refreshList(); }

      const r = placed.get(made.threadId);
      if (r && HL) { markOn.add(r); setTimeout(() => { if (active !== made.threadId) mark(); }, 700); }
    };
    let onTeam = () => {};
    const extras = MODE === 'server' ? teamChip((on) => { teamDraft = on; paintDraft(); onTeam(on); }) : null;

    c = field({ placeholder: W.newPh, label: W.placeholder, submit, initial: drafts.get(key) || '', onSubmit: finish, extras, voice: true, big: true, answers: W.answers,
      onCall: () => startCall(element ? { quote, key, prefix: '', suffix: '', section: '', keep: null, anchorEl, anchor, el: element } : keep ? placeOf(keep) : null),
      onCancel: () => (inList ? dropDraft() : closeLayer({ force: true, keep: true })), autofocus: !isPhone() && !quietly });

    const beQuiet = (drop) => {
      if (!quietly) return;
      const ta = c.el.querySelector('textarea');
      const q = { key, drop, focus: () => ta.focus(),
        empty: () => !c.value().trim() && shadow.activeElement !== ta,
        type: (ch) => { ta.focus(); ta.value += ch; ta.dispatchEvent(new Event('input', { bubbles: true }));
          try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch (e) {  } } };
      quiet = q;
      c.arm();
      ta.addEventListener('focus', () => { if (quiet === q) quiet = null; paintDraft(); }, { once: true });
    };
    const beforeClose = () => { c.stop(); if (sent) return; const v = c.value().trim(); if (v) drafts.set(key, c.value()); else drafts.delete(key); keepDrafts(); };
    if (inList) {

      const list = layer;
      if (list.keepDraft) list.keepDraft();

      const el = h('div', { class: 'compose-card shout corner bf', role: 'dialog', 'aria-label': W.placeholder },
        extras ? h('div', { class: 'meta' }, extras.el) : null, c.el, c.answers);
      root.append(el);
      growFromDock(el, swap);
      holdRoom(el, swap);
      const ta = el.querySelector('textarea');
      if (ta) ta.addEventListener('input', () => requestAnimationFrame(() => { if (list.compose === el) holdRoom(el, true); }));

      if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (list.compose === el && el.isConnected) holdRoom(el, true); else ro.disconnect(); }); ro.observe(el); }
      list.compose = el;

      dropDraft = (now) => { beforeClose(); clearDraftMarks(); if (list.keepDraft === dropDraft) list.keepDraft = null; if (list.compose === el) list.compose = null; shrinkToDock(el, now === true && !sent); holdRoom(null, now === true); };
      list.keepDraft = dropDraft;
      if (list.watch) list.watch(c);
      if (active) deactivate();
      beQuiet(() => dropDraft());
      if (!quietly) c.focus();
      return;
    }
    if (isPhone()) {

      const el = h('div', { class: 'oval shout bf', role: 'dialog', 'aria-label': W.placeholder },
        extras ? h('div', { class: 'meta' }, extras.el) : null, c.el, c.answers);
      const backdrop = h('div', { class: 'backdrop', onclick: () => closeLayer({ keep: true }) });
      const position = () => {
        const vv = window.visualViewport;
        const bottom = vv ? (innerHeight - (vv.offsetTop + vv.height)) : 0;
        el.style.setProperty('bottom', Math.max(0, Math.round(bottom)) + 'px');
      };
      const inView = () => {
        const rs = rectsNow();
        if (!rs.length) return;
        const vv = window.visualViewport;
        const top = vv ? vv.offsetTop : 0, room = (vv ? vv.offsetTop + vv.height : innerHeight) - el.offsetHeight - 12;
        const last = rs[rs.length - 1];
        if (last.bottom > room || rs[0].top < top + 8) window.scrollBy({ top: last.bottom - room + 24, behavior: reduced() ? 'auto' : 'smooth' });
      };
      let shown = 0;
      const vvMove = () => { position(); if (shown++ < 2) inView(); };
      openLayer({ kind: 'draft', el, backdrop, sheet: true, position, beforeClose,
        onClose: () => { draftRing(null); if (window.visualViewport) { visualViewport.removeEventListener('resize', vvMove); visualViewport.removeEventListener('scroll', position); } } });
      if (window.visualViewport) { visualViewport.addEventListener('resize', vvMove); visualViewport.addEventListener('scroll', position); }
      inView();
      c.focus();
    } else {

      const el = h('div', { class: 'compose-card shout corner bf', role: 'dialog', 'aria-label': W.placeholder },
        extras ? h('div', { class: 'meta' }, extras.el) : null, c.el, c.answers);

      const position = () => 'above';
      openLayer({ kind: 'draft', el, position, range: keep, beforeClose, onClose: () => draftRing(null), fromDock: true, swap });
      beQuiet(() => { if (layer && layer.el === el) closeLayer({ force: true, keep: true }); });
      if (!quietly) c.focus();
    }
  };

  let call = null;

  const RATE = 16000, FRAME = 320;
  const HEARD = 0.04, SPEECH = 0.1, KEEP_MS = 300, SPOKE_MS = 350, QUIET_MS = 5000, SEG_MAX_S = 170;
  const CUT_BACK = Math.round(1.5 * RATE), PHRASE_MIN_MS = 900, PAUSE_MS = 400, PHRASE_MAX = 8 * RATE, CONT_MS = 750;

  const LIVE = MODE === 'server' ? ((server && server.voiceLive) || null) : attr('live');
  const placeOf = (r) => {
    if (!r) return null;
    const quote = tidy(r.toString()).slice(0, 2000);
    if (!strip(quote)) return null;
    const keep = r.cloneRange(), ctx = contextOf(keep);
    let anchor = null;
    if (MODE === 'server') {
      const s0 = keep.startContainer.nodeType === 1 ? keep.startContainer : keep.startContainer.parentElement;
      const block = s0 && s0.closest('[data-c]');
      anchor = block ? block.getAttribute('data-c') : 'page';
    }
    return { quote, key: strip(quote), prefix: ctx.prefix, suffix: ctx.suffix, section: sectionOf(keep), keep, anchorEl: null, anchor, el: null,
      ...(MODE === 'server' ? { raw: rawContextOf(keep) } : {}) };
  };

  const landVoice = async (p, blob, dur, said) => {
    if (p && p.reply) return landReply(p.reply, blob, dur, said);
    let made;
    if (MODE === 'server') {
      const got = (await sendVoice(blob, { anchor: p ? p.anchor : 'page', quote: p ? p.quote : null, kind: 'data', team: !!(server && server.teamToggle), dur, prefix: p && p.raw ? p.raw.prefix : '', suffix: p && p.raw ? p.raw.suffix : '' })).comment;
      [made] = fromServer([got]);
      threads.push(made);
      emit('change', { threads: window.hzComments() });
    } else {
      const vo = (await sendVoice(blob, { dur, soon: !!said })).voice;
      const msg = { messageId: uid('m'), author: ME, body: '', role: 'user', at: new Date().toISOString(), voice: vo };
      made = { threadId: uid('c'), resolved: false, archived: false, anchorQuote: p ? p.quote : '', anchorPrefix: p ? p.prefix : '',
        anchorSuffix: p ? p.suffix : '', sectionSlug: p ? p.section : '', cluster: null, messages: [msg] };
      if (p && p.anchorEl) made.anchorEl = p.anchorEl;
      threads.push(made);
      saveLocal();
      if (said) said.then((w) => {
        if (!w.ok || msg.voice.state !== 'pending') return;
        msg.voice.state = w.words ? 'done' : 'empty';
        if (w.words && !msg.body) msg.body = w.words;
        saveLocal(); refreshList(); refreshCard();
      });
      for (const ms of [4000, 10000, 20000, 95000]) setTimeout(pullAgent, ms);
    }
    buildIndex(); mark(); count(); refreshList();

    const r = placed.get(made.threadId);
    if (r && HL) { markOn.add(r); setTimeout(() => { if (active !== made.threadId) mark(); }, 700); }
    return made;
  };
  const landReply = async (t0, blob, dur, said) => {
    const t = threads.find((x) => x.threadId === t0.threadId) || t0;
    let msg;
    if (MODE === 'server') {
      const got = (await sendVoice(blob, { anchor: t.anchor || 'page', quote: null, kind: t.kind || 'data', team: !!t.team, parent: t.serverId, dur })).comment;
      msg = { messageId: String(got.id), author: got.who, body: got.text || '', role: got.side === 'agent' ? 'agent' : 'user', side: got.side, at: got.created, team: !!got.team, ...(got.voice ? { voice: got.voice } : {}) };
      t.messages.push(msg);
      if (t.resolved) t.resolved = false;
      emit('change', { threads: window.hzComments() });
    } else {
      const vo = (await sendVoice(blob, { dur, soon: !!said })).voice;
      msg = { messageId: uid('m'), author: ME, body: '', role: 'user', at: new Date().toISOString(), voice: vo };
      t.messages.push(msg);
      if (t.resolved) t.resolved = false;
      saveLocal();
      if (said) said.then((w) => {
        if (!w.ok || msg.voice.state !== 'pending') return;
        msg.voice.state = w.words ? 'done' : 'empty';
        if (w.words && !msg.body) msg.body = w.words;
        saveLocal(); refreshList(); refreshCard();
      });
      for (const ms of [4000, 10000, 20000, 95000]) setTimeout(pullAgent, ms);
    }
    markSeen(t);
    mark(); count(); refreshList(); refreshCard();
    const r = placed.get(t.threadId);
    if (r && HL) { markOn.add(r); setTimeout(() => { if (active !== t.threadId) mark(); }, 700); }
    return t;
  };

  const take = (c, input) => {
    const out = new Int16Array(Math.ceil(input.length / c.ratio) + 2);
    let k = 0;
    for (let i = 0; i < input.length; i++) {
      c.sum += input[i]; c.cnt++; c.acc += 1;
      if (c.acc >= c.ratio) {
        c.acc -= c.ratio;
        const v = Math.max(-1, Math.min(1, c.sum / c.cnt));
        c.sum = 0; c.cnt = 0;
        out[k++] = Math.round(v * 32767);
      }
    }
    const got = out.subarray(0, k);
    if (!c.n && got.length) c.el.classList.add('live');
    c.blocks.push(got); c.n += got.length;
    for (let i = 0; i < got.length; i++) {
      c.fsum += got[i] * got[i]; c.fcnt++;
      if (c.fcnt === FRAME) {
        const lv = Math.min(1, Math.sqrt(c.fsum / FRAME) / 32768 * 5);
        c.fsum = 0; c.fcnt = 0;
        c.lv.push(lv);
        onFrame(c, c.fBase + c.lv.length - 1, lv);
      }
    }
  };
  const levelAt = (c, f) => c.lv[f - c.fBase];
  const samples = (c, from, to) => {
    const out = new Int16Array(Math.max(0, to - from));
    let at = c.base;
    for (const b of c.blocks) {
      const s = Math.max(from, at), e = Math.min(to, at + b.length);
      if (e > s) out.set(b.subarray(s - at, e - at), s - from);
      at += b.length;
      if (at >= to) break;
    }
    return out;
  };

  const trim = (c, keep) => {
    while (c.blocks.length && c.base + c.blocks[0].length <= keep) { c.base += c.blocks[0].length; c.blocks.shift(); }
    const f = Math.floor(keep / FRAME) - c.fBase;
    if (f > 0) { c.lv.splice(0, f); c.fBase += f; }
  };
  const wavOf = (pcm) => {
    const head = new DataView(new ArrayBuffer(44));
    const put = (at, s) => { for (let i = 0; i < s.length; i++) head.setUint8(at + i, s.charCodeAt(i)); };
    put(0, 'RIFF'); head.setUint32(4, 36 + pcm.length * 2, true); put(8, 'WAVE'); put(12, 'fmt ');
    head.setUint32(16, 16, true); head.setUint16(20, 1, true); head.setUint16(22, 1, true); head.setUint32(24, RATE, true);
    head.setUint32(28, RATE * 2, true); head.setUint16(32, 2, true); head.setUint16(34, 16, true); put(36, 'data'); head.setUint32(40, pcm.length * 2, true);
    return new Blob([head.buffer, pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.length * 2)], { type: 'audio/wav' });
  };

  const voiced = (c, from, to, thr) => {
    let ms = 0, first = -1, last = -1;
    for (let f = Math.floor(from / FRAME); f < Math.floor(to / FRAME); f++) {
      const lv = levelAt(c, f);
      if (lv > thr) { ms += 20; if (first < 0) first = f * FRAME; last = (f + 1) * FRAME; }
    }
    return { ms, first, last };
  };

  const quietest = (c, from, to) => {
    let best = Infinity, at = to;
    for (let f = Math.max(Math.floor(from / FRAME), c.fBase); f < Math.floor(to / FRAME); f++) {
      const lv = levelAt(c, f);
      if (lv != null && lv <= best) { best = lv; at = f * FRAME + FRAME / 2; }
    }
    return Math.max(from, Math.min(to, at));
  };

  const live = async (blob, cont) => {
    const q = new URLSearchParams({ page: MODE === 'server' ? server.page : PAGE.replace(/^\//, ''), lang: LANG, cont: cont ? '1' : '0' });
    const url = (MODE === 'server' ? '' : STORE) + LIVE + (LIVE.includes('?') ? '&' : '?') + q;
    for (let i = 0; i < 8; i++) {
      const r = await fetch(url, { method: 'POST', credentials: MODE === 'server' || !STORE ? 'same-origin' : 'omit', headers: serverHeaders({ 'Content-Type': 'audio/wav' }), body: blob });
      if (r.ok) { const j = await r.json().catch(() => ({})); return String(j.text || '').trim(); }
      if (r.status !== 503) throw new Error(String(r.status));
      const j = await r.json().catch(() => ({}));
      await new Promise((ok) => setTimeout(ok, Math.min(30, Math.max(3, +j.retry || 5)) * 1000));
    }
    throw new Error('busy');
  };

  const spoken = (s) => {
    let out = '';
    for (const p of s.parts) {
      if (!p.text) continue;
      if (out && p.cont) out = out.replace(/\.$/, '');
      out = out ? out + ' ' + p.text : p.text;
    }
    return out;
  };
  const sendPhrase = (c, s, from, to) => {
    const v = voiced(c, from, to, HEARD);
    if (v.first < 0 || v.ms < 120) return;
    const talk = voiced(c, from, to, SPEECH);
    const first = talk.first >= 0 ? talk.first : v.first;
    const cont = s.lastVoice != null && (first - s.lastVoice) / RATE * 1000 < CONT_MS;
    s.lastVoice = talk.last >= 0 ? talk.last : v.last;
    const part = { text: '', cont };
    s.parts.push(part); s.pending++;
    live(wavOf(samples(c, from, to)), cont).then((t) => { part.text = t; }, () => { s.failed = true; })
      .finally(() => { s.pending--; if (!s.pending && s.settled) s.settled(); });
  };
  const newSeg = (c, place, from) => {
    const s = { place, from, at: from, parts: [], pending: 0, failed: false, lastVoice: null, settled: null, spoke: 0, pv: 0, quiet: 0 };

    for (let f = Math.floor(from / FRAME); f < c.fBase + c.lv.length; f++) {
      const lv = levelAt(c, f);
      if (lv > SPEECH) { s.spoke += 20; s.pv += 20; s.quiet = 0; } else s.quiet += 20;
    }
    return s;
  };

  const onFrame = (c, f, lv) => {
    const s = c.seg;
    if (!s) return;
    if (lv > SPEECH) { s.spoke += 20; s.pv += 20; s.quiet = 0; c.spokeAt = performance.now(); } else s.quiet += 20;
    const end = (f + 1) * FRAME;
    if (end - s.from > SEG_MAX_S * RATE) { const cut = quietest(c, end - 2 * RATE, end); endSeg(c, s, cut); c.seg = newSeg(c, s.place, cut); return; }
    if (!LIVE) return;
    if (s.pv >= PHRASE_MIN_MS && s.quiet >= PAUSE_MS) {
      const cut = end - Math.round(s.quiet / 2000 * RATE);
      sendPhrase(c, s, s.at, cut); s.at = cut; s.pv = 0;
    } else if (end - s.at >= PHRASE_MAX) {
      const cut = quietest(c, end - 2 * RATE, end);
      sendPhrase(c, s, s.at, cut); s.at = cut; s.pv = voiced(c, cut, end, SPEECH).ms;
    }
  };

  const endSeg = (c, s, cut) => {
    if (LIVE) sendPhrase(c, s, s.at, cut);
    const dur = (cut - s.from) / RATE;

    if (voiced(c, s.from, cut, HEARD).ms < KEEP_MS || dur < 0.4) return;
    const pcm = samples(c, s.from, cut);
    const said = LIVE ? new Promise((ok) => { const done = () => ok({ ok: !s.failed, words: spoken(s) }); if (!s.pending) done(); else s.settled = done; }) : null;
    c.sent = true;
    landVoice(s.place, wavOf(pcm), dur, said).catch(() => say(W.failed));
  };
  const paintPlace = (p) => {
    clearDraftMarks();
    draftRing(p && p.el ? p.el : null);
    if (p && p.keep && HL) markDraft.add(p.keep);
  };

  const replyTo = (t) => {
    const list = (t.messages || []).filter((m) => !m.deleted);
    const other = [...list].reverse().find((m) => !mine(m));
    return nameOf(other || list[0] || {}) || W.agentName;
  };
  const paintSay = (c, now) => {
    const s = c.seg, p = s ? s.place : c.cur;
    let text = W.callStart, quote = false;
    if (p) {
      if (s && s.spoke >= SPOKE_MS && now - c.spokeAt > QUIET_MS) text = W.callNext;
      else if (p.reply) { text = W.callReply.replace('%s', replyTo(p.reply)); quote = true; }
      else { text = '«' + p.quote.replace(/\s+/g, ' ').slice(0, 160) + '»'; quote = true; }
    } else if (s && s.spoke >= SPOKE_MS) text = W.callPage;
    if (c.place.textContent !== text) { c.place.textContent = text; c.place.classList.toggle('quote', quote); }
    const words = s ? spoken(s) : '';
    if (c.said.data !== words) c.said.data = words;
    c.wait.hidden = !(s && s.pending > 0);
    c.el.classList.toggle('has-words', !!words);

    c.caret.classList.toggle('blink', now - c.spokeAt > 700 && !reduced());
  };

  const replyPlace = (t) => ({ reply: t, quote: t.anchorQuote || '', key: 'reply:' + t.threadId, prefix: t.anchorPrefix || '', suffix: t.anchorSuffix || '',
    section: t.sectionSlug || '', keep: placed.get(t.threadId) || null, anchorEl: null, anchor: t.anchor || null, el: null });

  const callPlace = (r) => { if (call) callAt(placeOf(r)); };
  const callAt = (p) => {
    const c = call;
    if (!c || !p) return;
    const now = c.seg ? c.seg.place : c.cur;
    if (now && now.key === p.key) return;
    c.cur = p;
    paintPlace(p);

    if (!coarse()) { const sel = getSelection(); if (sel) sel.removeAllRanges(); }
    const s = c.seg;
    if (s) {
      const cut = Math.max(s.at, quietest(c, c.n - CUT_BACK, c.n));
      if (voiced(c, s.from, cut, HEARD).ms < KEEP_MS) s.place = p;
      else { endSeg(c, s, cut); c.seg = newSeg(c, p, cut); trim(c, cut - RATE); }
    }
    paintSay(c, performance.now());
  };
  const hangUp = (c) => {
    if (call !== c) return;
    call = null;
    cancelAnimationFrame(c.raf); clearTimeout(c.mute0);
    clearDraftMarks(); draftRing(null);
    const s = c.seg;
    c.seg = null;
    if (s) endSeg(c, s, c.n);
    try { if (c.proc) { c.proc.onaudioprocess = null; c.proc.disconnect(); } } catch (e) {  }
    if (c.stream) c.stream.getTracks().forEach((t) => t.stop());
    if (c.ac) c.ac.close().catch(() => {});
  };
  const startCall = async (first) => {
    if (call || !voiceOK || !loaded || kitHidden) return;

    let ac = null;
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; }
    hideAsk(); closeMenu();
    quiet = null;
    if (layer) await closeLayer({ force: true, keep: true, now: true, instant: true, swap: true });
    const phone = isPhone();
    const place = h('div', { class: 'cplace' }, W.callStart);
    const said = document.createTextNode('');
    const wait = h('span', { class: 'cwait', text: '…', hidden: true });
    const caret = h('i', { class: 'ccaret blink', 'aria-hidden': 'true' });
    const words = h('span', { class: 'cin' });
    words.append(said, wait, caret);
    const end = h('button', { class: 'end', type: 'button', 'aria-label': W.hangUp, title: W.hangUp + ' · Esc' }, svg(ICON.phone, { box: '0 0 24 24', fill: true }));
    const el = h('div', { class: (phone ? 'oval' : 'compose-card corner') + ' shout bf call', role: 'dialog', 'aria-label': W.callName },
      h('div', { class: 'cbody' }, place, h('div', { class: 'csaid', 'aria-live': 'polite' }, words)), end);
    const c = { el, place, said, wait, caret, cur: first || null, seg: null, stream: null, ac, proc: null, raf: 0, mute0: 0, spokeAt: -1e9,
      blocks: [], base: 0, n: 0, lv: [], fBase: 0, ratio: 3, acc: 0, sum: 0, cnt: 0, fsum: 0, fcnt: 0 };
    call = c;
    end.addEventListener('mousedown', (e) => e.preventDefault());
    end.addEventListener('click', () => { if (layer && layer.el === el) closeLayer({ force: true }); });
    const beforeClose = (opts) => { hangUp(c); if (c.sent && opts) opts.sent = true; };
    if (phone) {

      const position = () => { const vv = window.visualViewport; const bottom = vv ? (innerHeight - (vv.offsetTop + vv.height)) : 0; el.style.setProperty('bottom', Math.max(0, Math.round(bottom)) + 'px'); };
      openLayer({ kind: 'call', el, sheet: true, swap: true, position, beforeClose });
    } else {
      openLayer({ kind: 'call', el, position: () => 'above', fromDock: true, swap: true, beforeClose });
    }

    for (const ch of el.children) animate(ch, [{ opacity: 0 }, { opacity: 1 }], 160).then(() => { if (ch.isConnected) ch.style.removeProperty('opacity'); });
    if (first) paintPlace(first);

    paintSay(c, performance.now());
    const fail = () => {
      if (call !== c) return;
      place.textContent = W.voiceDenied;
      setTimeout(() => { if (call === c && layer && layer.el === el) closeLayer({ force: true }); }, 2400);
    };
    try {
      if (!ac) throw new Error('no sound');
      c.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (e) { fail(); return; }
    if (call !== c) { c.stream.getTracks().forEach((t) => t.stop()); ac.close().catch(() => {}); return; }
    if (ac.state !== 'running') ac.resume().catch(() => {});
    c.ratio = ac.sampleRate / RATE;
    try {
      c.proc = ac.createScriptProcessor(2048, 1, 1);
      const silent = ac.createGain(); silent.gain.value = 0;
      ac.createMediaStreamSource(c.stream).connect(c.proc); c.proc.connect(silent); silent.connect(ac.destination);
      c.proc.onaudioprocess = (e) => { if (call === c) take(c, e.inputBuffer.getChannelData(0)); };
    } catch (e) { fail(); return; }
    c.seg = newSeg(c, c.cur, 0);

    if (LIVE) live(wavOf(new Int16Array(RATE / 4)), false).catch(() => {});

    c.mute0 = setTimeout(() => { if (call === c && !c.n) fail(); }, 3000);
    const draw = () => {
      if (call !== c) return;
      paintSay(c, performance.now());
      c.raf = requestAnimationFrame(draw);
    };
    draw();
  };

  const sideOf = (m) => (m.role === 'agent' ? 'agent' : m.side || null);
  const nameOf = (m) => String(m.author || (m.role === 'agent' ? W.agentName : '')).replace(/\s*\([^)]*\)\s*$/, '');

  const initials = (name) => {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '·';
    if (parts.length === 1) return /^[A-ZА-ЯЁ]{2,3}$/.test(parts[0]) ? parts[0] : parts[0][0].toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };

  const current = (t, m) => {
    const tt = threads.find((x) => x.threadId === t.threadId) || null;
    return { tt, mm: tt && m ? tt.messages.find((x) => x.messageId === m.messageId) || null : null };
  };
  const remove = async (t, m) => {

    const { tt: t0, mm: m0 } = current(t, m);
    if (!t0 || !m0) return;
    const first = t0.messages[0] === m0;
    if (MODE === 'server') {
      try { await serverCall(server.remove, m0.messageId); } catch (e) { say(W.failed); return; }
    }
    const { tt, mm } = current(t0, m0);
    if (tt && first) threads.splice(threads.indexOf(tt), 1);
    else if (tt && mm) tt.messages.splice(tt.messages.indexOf(mm), 1);
    if (MODE === 'server') emit('change', { threads: window.hzComments() }); else saveLocal();
    mark(); count(); refreshList();
    if (first && layer && layer.kind === 'thread') closeLayer({ force: true }); else refreshCard();
  };
  const blockOf = (t) => (t.anchor && t.anchor !== 'page' ? document.querySelector('[data-c="' + CSS.escape(t.anchor) + '"]') : null);
  const wholePage = (t) => !strip(t.anchorQuote) && !t.anchorEl;

  const addMore = (t, m, row, where, i, list, own = true) => {
    const more = h('button', { class: 'more', type: 'button', 'aria-label': W.more, title: W.more, 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, dots());
    const menuOf = (e) => {
      if (e) { e.stopPropagation(); e.preventDefault(); }
      const all = i === 0 && list.length > 1;
      const items = [];
      if (own && canEdit()) items.push({ label: W.edit, run: () => editIn(t, m, row) });
      if (i === 0 && (t.resolved ? canReopen() : canResolve())) items.push({ label: t.resolved ? W.reopen : W.resolve, run: () => resolve(t) });
      if (own && canRemove()) items.push({ label: all ? W.delThread : W.del, danger: true, run: () => remove(t, m) });
      openMenu(more, items);
    };
    more.addEventListener('click', menuOf);
    row.addEventListener('contextmenu', menuOf);
    where.append(more);
  };
  const comments = (t, where, first) => {
    const box = h('div', { class: 'msgs' });
    const list = t.messages.filter((m) => !m.deleted);
    const flag = t.agent && t.agent.state ? t.agent : null;
    const flagAt = flag && flag.at ? Date.parse(flag.at) : Infinity;

    let flagHost = null;
    if (flag) for (let i = list.length - 1; i >= 0; i--) { if (sideOf(list[i]) === 'agent' && msOf(list[i]) <= flagAt + 60e3) { flagHost = list[i]; break; } }
    const flagWord = flag ? (flag.state === 'question' ? W.agentAsk : W.agentDone) : '';
    let prev = null;
    list.forEach((m, i) => {
      const ms = msOf(m);
      const agent = sideOf(m) === 'agent';
      const name = nameOf(m) || W.agentName;
      const who = name + '|' + (sideOf(m) || '');
      const cont = i > 0 && prev && prev.who === who && ms && prev.ms && ms - prev.ms < 5 * 60e3 && m !== flagHost && !(MODE === 'server' && m.team !== prev.team);
      prev = { who, ms, team: m.team };
      const own = mine(m) && (canEdit() || canRemove());
      const editable = (row) => {
        if (!own || !canEdit() || !m.body) return;
        const mt = row.querySelector('.mt');
        mt.classList.add('own');
        mt.addEventListener('click', (e) => {

          const art = row.closest('.thread');
          if (art && art.classList.contains('in-list') && !art.classList.contains('on')) return;
          const sel = getSelection();
          if (sel && !sel.isCollapsed && mt.contains(sel.anchorNode)) return;
          e.stopPropagation();
          editMessage(t, m, row, { x: e.clientX, y: e.clientY });
        });
      };
      if (cont) {
        const row = h('div', { class: 'msg cont' + (agent ? ' agent' : '') + (own ? ' mine' : ''), 'data-mid': m.messageId },
          voiceRow(m), h('div', { class: 'mt', text: m.body || '' }));
        if (own) addMore(t, m, row, row, i, list);
        editable(row);
        box.append(row);
        return;
      }
      const full = ms ? new Date(ms).toLocaleString(LANG === 'ru' ? 'ru-RU' : 'en-GB', { dateStyle: 'long', timeStyle: 'short' }) : null;

      const at = [m.edited ? W.edited : '', m === flagHost ? flagWord : ''].filter(Boolean).join(' · ');
      const head = h('div', { class: 'mh' }, h('span', { class: 'who', text: name, title: full }), at ? h('span', { class: 'at', text: at }) : null);

      if (MODE === 'server' && m.team && i === 0 && where === 'card') head.append(h('span', { class: 'lock', text: '· ' + W.teamTag }));
      head.append(h('span', { class: 'space' }));
      const row = h('div', { class: 'msg' + (agent ? ' agent' : '') + (own ? ' mine' : ''), 'data-mid': m.messageId },
        head, voiceRow(m), h('div', { class: 'mt', text: m.body || '' }));
      if (i === 0 && first) head.append(first);
      if (own || (i === 0 && (t.resolved ? canReopen() : canResolve()))) addMore(t, m, row, head, i, list, own);
      editable(row);
      box.append(row);
    });
    if (flag && !flagHost) box.append(h('div', { class: 'event', text: (flag.by || W.agentName) + ' · ' + flagWord }));
    return box;
  };
  const quoteRow = (t, lost, side) => {
    const q = h('div', { class: 'quote' + (lost ? ' lost' : '') },
      t.team ? h('span', { class: 'lk' }, svg(ICON.lock), h('span', { text: W.teamOnly + ' ·' })) : null,
      h('span', { class: 'qt', text: t.anchorQuote || '' }));
    return side ? h('div', { class: 'qrow' }, q, side) : q;
  };
  const canResolve = () => MODE === 'local' || !!(server && server.done);

  const canEdit = () => MODE === 'local' || !!(server && server.edit);
  const canRemove = () => MODE === 'local' || !!(server && server.remove);
  const canReopen = () => MODE === 'local' || !!(server && server.reopen);
  const serverCall = async (tpl, id, body) => {
    const r = await fetch(tpl.replace('{id}', encodeURIComponent(String(id))), { method: 'POST', credentials: 'same-origin',
      headers: serverHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify(body || {}) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(j.error || String(r.status));
    return j.comment || null;
  };
  const renderThread = (t, where, first) => {
    const range = placed.get(t.threadId);
    const target = range || elementOf(t) || (MODE === 'server' ? blockOf(t) : null);
    const whole = wholePage(t);
    const lost = !target && !whole;
    const inList = where === 'list';
    const on = inList && t.threadId === active;
    const box = h('article', { class: 'thread' + (inList ? ' in-list' : '') + (t.resolved ? ' resolved' : '') + (t.team ? ' team' : '') + (on ? ' on shout' : ''), 'data-id': t.threadId });
    if (inList) {

      box.addEventListener('click', (e) => { if (e.target.closest('button,a,textarea,input,label')) return; if (box.kkcStacked) pullOut(box); else activate(t); });
      box.setAttribute('tabindex', '0');
      box.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === box) { e.preventDefault(); activate(t, true); } });
      box.addEventListener('mouseenter', () => { hoverMark(t.threadId); followStack(); });
      box.addEventListener('mouseleave', () => { hoverMark(null); followStack(); });
    }

    if (lost) box.append(h('div', { class: 'lost-note', text: W.lost }));
    const dot = (inList || where === 'sheet') && !t.resolved && unreadIn(t) ? h('span', { class: 'dot', role: 'img', 'aria-label': W.unread }) : null;
    first = first || dot;
    box.append(comments(t, where, first));
    if (on && !t.resolved) {

      const c = field({ placeholder: W.replyPh, submit: MODE === 'server' ? W.send : W.reply, voice: true, autofocus: false,
        big: true, answers: W.answers, onCall: () => startCall(replyPlace(t)),
        initial: replyDrafts.get(t.threadId) || '', onInput: keepReply(t),
        onSubmit: async (text) => { await sendReply(t, text); }, onCancel: () => deactivate() });
      box.append(h('div', { class: 'reply bf' }, c.answers, c.el));
      if (layer && layer.watch) layer.watch(c);
      if (focusNext === t.threadId) { focusNext = null; requestAnimationFrame(() => c.focus()); }
    }
    return box;
  };
  const replyDrafts = new Map(), openReplies = new Set();
  const keepReply = (t) => (v) => { if (v.trim()) replyDrafts.set(t.threadId, v); else replyDrafts.delete(t.threadId); };
  const sendReply = async (t, text) => {
    markSeen(t);
    if (MODE === 'server') {
      const made = await post({ page: server.page, anchor: t.anchor, quote: null, text, kind: t.kind || 'data', team: !!t.team, parent: t.serverId });
      t.messages.push({ messageId: String(made.id), author: made.who, body: made.text, role: made.side === 'agent' ? 'agent' : 'user', side: made.side, at: made.created, team: !!made.team });
      if (t.resolved && made.side !== 'agent') t.resolved = false;
      emit('change', { threads: window.hzComments() });
    } else {
      t.messages.push({ messageId: uid('m'), author: ME, body: text, role: 'user', at: new Date().toISOString() });
      if (t.resolved) t.resolved = false;
      saveLocal();
    }
    replyDrafts.delete(t.threadId); openReplies.delete(t.threadId);
    mark(); count();
    const id = t.messages[t.messages.length - 1].messageId;
    refreshList(); refreshCard();

    const el = layer && layer.el.querySelector('[data-mid="' + CSS.escape(id) + '"]');
    if (el) animate(el, [{ opacity: 0, transform: 'translateY(10px) scale(.98)' }, { opacity: 1, transform: 'translateY(0) scale(1)' }], 200);
  };
  const editIn = (t, m, row) => {

    if (row.closest('.thread.in-list') && active !== t.threadId) {
      activate(t, false);
      const again = listOpen() && layer.el.querySelector('.thread.on [data-mid="' + CSS.escape(m.messageId) + '"]');
      if (again) editMessage(t, m, again);
      return;
    }
    editMessage(t, m, row);
  };

  const offsetAt = (el, at) => {
    const text = el.textContent || '';
    if (!at) return text.length;
    const node = el.firstChild;
    if (!node || node.nodeType !== 3) return text.length;
    const r = document.createRange();
    let best = text.length, dist = Infinity;
    for (let i = 0; i <= text.length; i++) {
      r.setStart(node, Math.min(i, text.length)); r.setEnd(node, Math.min(i, text.length));
      const b = r.getClientRects()[0] || r.getBoundingClientRect();
      if (!b) continue;
      const dy = at.y < b.top ? b.top - at.y : at.y > b.bottom ? at.y - b.bottom : 0;
      const d = dy * 1000 + Math.abs(at.x - b.left);
      if (d < dist) { dist = d; best = i; }
    }
    return best;
  };
  const editMessage = (t, m, row, at) => {
    const mt = row.querySelector('.mt');
    if (!mt || row.querySelector('.edit')) return;
    const art = row.closest('.thread');
    const where = offsetAt(mt, at);
    const ta = h('textarea', { rows: '1', 'aria-label': W.edit, enterkeyhint: 'done' });
    ta.value = m.body || '';
    const save = h('button', { class: 'ret', type: 'button', 'aria-label': W.save, title: W.save + ' · ↵' }, svg(ICON.ret, { box: '0 0 15 12', fill: true }));
    const wrap = h('div', { class: 'edit' }, h('div', { class: 'field inline' }, ta, save));
    const grow = () => { ta.style.setProperty('height', 'auto'); ta.style.setProperty('height', ta.scrollHeight + 'px'); };
    const done = () => { wrap.remove(); mt.hidden = false; if (art) art.classList.remove('busy'); };
    const keep = async () => {
      const text = ta.value.trim();
      if (!text || text === (m.body || '').trim()) { done(); return; }
      const msg = current(t, m).mm || m;
      const was = msg.body, wasEdited = msg.edited;
      msg.body = text; msg.edited = new Date().toISOString();
      markSeen(t);
      if (MODE !== 'server') { saveLocal(); refreshList(); refreshCard(); return; }
      refreshList(); refreshCard();
      try { const got = await serverCall(server.edit, msg.messageId, { text }); const now = current(t, msg).mm || msg; if (got && typeof got.text === 'string') now.body = got.text; }
      catch (e) { const now = current(t, msg).mm || msg; now.body = was; if (wasEdited) now.edited = wasEdited; else delete now.edited; say(W.failed); }
      refreshList(); refreshCard(); emit('change', { threads: window.hzComments() });
    };
    ta.addEventListener('input', grow);
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.altKey && !e.isComposing) { e.preventDefault(); keep(); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); done(); }
    });
    save.addEventListener('mousedown', (e) => e.preventDefault());
    save.addEventListener('click', keep);
    if (art) art.classList.add('busy');
    mt.hidden = true;
    mt.after(wrap);
    grow();
    ta.focus({ preventScroll: true });
    try { ta.setSelectionRange(where, where); } catch (e) {  }
    if (!isPhone()) ta.addEventListener('blur', () => setTimeout(() => {
      if (wrap.isConnected && ta.value.trim() === (m.body || '').trim() && !wrap.contains(shadow.activeElement)) done();
    }, 150));
  };

  const UNDO_MS = 0;
  const pendingDone = new Map();
  const sendDone = async (id, leaving) => {
    const p = pendingDone.get(id);
    if (!p) return;
    pendingDone.delete(id); clearTimeout(p.timer);
    const r = await fetch(server.done.replace('{id}', encodeURIComponent(p.t.serverId)), { method: 'POST', credentials: 'same-origin',
      headers: serverHeaders({ 'Content-Type': 'application/json' }), body: '{}', keepalive: !!leaving }).catch(() => null);
    if (leaving || (r && r.ok)) return;
    const t = threads.find((x) => x.threadId === id);
    if (t) { t.resolved = false; mark(); count(); refreshList(); }
    say(W.failed);
  };
  const flushDone = () => { for (const id of [...pendingDone.keys()]) sendDone(id, true); };
  const onLeave = () => { if (document.visibilityState === 'hidden') flushDone(); };
  const resolve = async (t) => {
    markSeen(t);
    if (toastAbout === t.threadId) dropToast(true);
    const wasOpen = !t.resolved;
    if (MODE === 'server') {
      if (t.resolved) {

        if (!server.reopen) return;
        try { await serverCall(server.reopen, t.serverId); } catch (e) { say(W.failed); return; }
        t.resolved = false;
        const cur = threads.find((x) => x.threadId === t.threadId); if (cur) cur.resolved = false;
        emit('change', { threads: window.hzComments() });
      } else {
        if (!server.done) return;
        t.resolved = true;
        pendingDone.set(t.threadId, { t, timer: setTimeout(() => sendDone(t.threadId), UNDO_MS) });
        emit('change', { threads: window.hzComments() });
      }
    } else {
      t.resolved = !t.resolved;
      saveLocal();
    }

    const el = listOpen() && layer.el.querySelector('[data-id="' + CSS.escape(t.threadId) + '"]');
    if (el && wasOpen) {
      const ht = el.offsetHeight;
      el.style.setProperty('overflow', 'hidden');
      await animate(el, [{ opacity: 1, height: ht + 'px' }, { opacity: 0, height: '0px', paddingTop: '0px', paddingBottom: '0px', marginTop: '0px', marginBottom: '0px' }], 200);
    }
    if (active === t.threadId) { active = null; if (listOpen()) layer.el.classList.remove('has-active'); }
    mark(); count(); refreshList();
    if (layer && layer.kind === 'thread' && layer.id === t.threadId) closeLayer({ force: true });
  };
  const resolveBack = (t) => {
    if (toastAbout === t.threadId) dropToast(true);
    if (MODE === 'server') {
      const p = pendingDone.get(t.threadId);
      if (!p) return;
      clearTimeout(p.timer); pendingDone.delete(t.threadId);
      const cur = threads.find((x) => x.threadId === t.threadId) || t;
      cur.resolved = false; mark(); count(); refreshList();
      emit('change', { threads: window.hzComments() });
      return;
    }
    t.resolved = false; saveLocal(); mark(); count(); refreshList();
  };

  const agentDone = (t) => !t.resolved && !!(t.agent && t.agent.state === 'done');
  const openThread = (t) => {
    closeMenu(); hideAsk();
    if (layer && layer.kind === 'thread' && layer.id === t.threadId) return;
    if (layer && layer.kind !== 'list') closeLayer({ force: true, keep: true, swap: true });
    const was = active;
    if (!listOpen()) setActive(t.threadId);
    markSeen(t); count();
    emit('thread', { id: t.threadId });
    const range = placed.get(t.threadId);
    let watched = null;
    const replyField = () => {

      const c = field({ placeholder: W.replyPh, submit: MODE === 'server' ? W.send : W.reply, voice: true, autofocus: !isPhone(), quiet: true,
        big: true, answers: W.answers, onCall: () => startCall(replyPlace(t)),
        initial: replyDrafts.get(t.threadId) || '', onInput: keepReply(t),
        onSubmit: async (text) => { await sendReply(t, text); if (layer && layer.kind === 'thread') layer.sent = true; }, onCancel: () => closeLayer({ keep: true }) });
      watched = c;
      return c;
    };
    if (isPhone() || listOpen()) {
      if (listOpen()) { focusNext = !isPhone() && !t.resolved ? t.threadId : null; morph([was, t.threadId], () => { setActive(t.threadId); refreshList(); }); return; }
      const c = replyField();
      const body = h('div', { class: 'body' }, renderThread(t, 'sheet'));
      body.style.setProperty('padding-bottom', '8px');
      const el = h('div', { class: 'sheet shout', role: 'dialog', 'aria-label': W.comments }, grabber(), body, h('div', { class: 'foot bf' }, c.answers, c.el));
      const backdrop = h('div', { class: 'backdrop', onclick: () => closeLayer({ keep: true }) });
      openLayer({ kind: 'thread', id: t.threadId, el, backdrop, sheet: true, watch: (x) => { watched = x; },
        beforeClose: () => { if (watched) watched.stop(); } });
      dragToClose(el);
      return;
    }
    const c = replyField();
    const el = h('div', { class: 'card shout corner', role: 'dialog', 'aria-label': W.comments },
      h('div', { class: 'scroll' }, renderThread(t, 'card')), h('div', { class: 'foot bf' }, c.answers, c.el));
    const thing = range ? null : (elementOf(t) || (MODE === 'server' ? blockOf(t) : null));

    const position = () => (thing || range ? 'above' : 'above');
    openLayer({ kind: 'thread', id: t.threadId, el, position, range, watch: (x) => { watched = x; },
      beforeClose: () => { if (watched) watched.stop(); } });
    const sc = el.querySelector('.scroll'); if (sc) sc.scrollTop = sc.scrollHeight;
  };
  const refreshCard = () => {
    if (!layer || layer.kind !== 'thread') return;
    const t = threads.find((x) => x.threadId === layer.id);
    if (!t) return;
    const holder = layer.el.querySelector('.scroll, .body');
    if (holder) {
      holder.replaceChildren(renderThread(t, layer.sheet ? 'sheet' : 'card'));
      holder.scrollTop = holder.scrollHeight;
    }
    if (layer.position) layer.position();
  };
  const reveal = (t) => {
    const r = placed.get(t.threadId) || elementOf(t) || (MODE === 'server' ? blockOf(t) : null);
    if (!r) return;
    setActive(t.threadId);
    if (isPhone() && listOpen()) closeLayer({ force: true, keepActive: true, keep: true, swap: true });
    const box = r.getBoundingClientRect();
    const target = scrollY + box.top - innerHeight * 0.32;
    window.scrollTo({ top: Math.max(0, target), behavior: reduced() ? 'auto' : 'smooth' });
    refreshList();
  };

  const dragToClose = (sheet) => {
    let y0 = null, dy = 0, t0 = 0;
    const start = (e) => { if (!e.target.closest('.grab, .head') || e.target.closest('button')) return; y0 = e.clientY; dy = 0; t0 = e.timeStamp; sheet.setPointerCapture(e.pointerId); };
    const move = (e) => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); sheet.style.setProperty('transform', 'translateY(' + dy + 'px)'); };
    const end = (e) => {
      if (y0 == null) return; y0 = null;
      const v = dy / Math.max(1, (e.timeStamp || 0) - t0);
      if (dy > 90 || v > 0.6) closeLayer({ force: true, keep: true });
      else animate(sheet, [{ transform: 'translateY(' + dy + 'px)' }, { transform: 'translateY(0)' }], 200, SHEET);
    };
    sheet.addEventListener('pointerdown', start); sheet.addEventListener('pointermove', move);
    sheet.addEventListener('pointerup', end); sheet.addEventListener('pointercancel', end);
  };
  const ordered = () => {
    const vis = threads.filter(visible);
    return vis.map((t, i) => ({ t, i, r: placed.get(t.threadId) })).sort((x, y) => {
      const wx = wholePage(x.t), wy = wholePage(y.t);
      if (wx !== wy) return wx ? -1 : 1;
      if (!x.r && !y.r) return x.i - y.i;
      if (!x.r) return 1; if (!y.r) return -1;
      try { return x.r.compareBoundaryPoints(Range.START_TO_START, y.r) || x.i - y.i; } catch (e) { return x.i - y.i; }
    }).map((x) => x.t);
  };
  const copyAll = async (btn) => {
    const lines = [];
    for (const t of ordered()) {
      lines.push((t.sectionSlug ? t.sectionSlug + '\n' : '') + (wholePage(t) ? '[' + W.wholePage + ']' : '«' + (t.anchorQuote || '') + '»') + (placed.get(t.threadId) || wholePage(t) ? '' : ' (' + W.lost.toLowerCase() + ')') + (t.resolved ? ' [' + W.done.toLowerCase() + ']' : ''));
      for (const m of t.messages) if (!m.deleted) lines.push('   ' + (m.author ? m.author + ': ' : '') + String(m.body || '').replace(/\n/g, '\n   '));
      lines.push('');
    }
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      if (btn && btn.isConnected) { btn.replaceChildren(svg(ICON.check, { w: '2' })); btn.setAttribute('aria-label', W.copied); setTimeout(() => { btn.replaceChildren(svg(ICON.copy)); btn.setAttribute('aria-label', W.copyTitle); }, 1500); }
      else say(W.copied);
    } catch (e) { say(W.failed); }
  };

  const startPageDraft = () => {
    if (!listOpen()) return;
    if (quiet) { const q = quiet; quiet = null; q.drop(); }
    const panel = layer.el;
    if (layer.compose) { const ta = layer.compose.querySelector('textarea'); if (ta) ta.focus(); return; }
    const old = panel.querySelector('.thread.draft');
    if (old) { const ta = old.querySelector('textarea'); if (ta) ta.focus(); return; }
    const corner = !isPhone();
    const extras = MODE === 'server' ? teamChip() : null;
    let c = null, el = null;
    const list = layer;
    let sent = false;
    const drop = (now) => {
      if (c) c.stop();
      if (list.keepDraft === drop) list.keepDraft = null;
      if (corner) { if (list.compose === el) list.compose = null; if (el) shrinkToDock(el, now === true && !sent); holdRoom(null, now === true); return; }
      if (el) el.remove(); panel.classList.remove('end-draft'); tweenDim();
    };
    const landPage = async (text, extra, rec) => {
        let made;
        if (MODE === 'server') {
          const got = rec ? (await sendVoice(rec.blob, { anchor: 'page', quote: null, kind: extra.kind || 'data', team: !!extra.team, dur: rec.dur })).comment
            : await post({ page: server.page, anchor: 'page', quote: null, text, kind: extra.kind || 'data', team: !!extra.team, parent: null });
          [made] = fromServer([got]); threads.push(made); emit('change', { threads: window.hzComments() });
        } else {
          const vo = rec ? (await sendVoice(rec.blob, { dur: rec.dur })).voice : null;
          made = { threadId: uid('c'), resolved: false, archived: false, anchorQuote: '', anchorPrefix: '', anchorSuffix: '', sectionSlug: '', cluster: null,
            messages: [{ messageId: uid('m'), author: ME, body: text, role: 'user', at: new Date().toISOString(), ...(vo ? { voice: vo } : {}) }] };
          threads.push(made); saveLocal();
          if (vo) { setTimeout(pullAgent, 4000); setTimeout(pullAgent, 10000); }
        }
        sent = true;
        if (corner && listOpen()) { morph([made.threadId], () => { drop(true); mark(); count(); refreshList(); }, { keep: made.threadId }); return; }
        drop();
        mark(); count(); refreshList();
        setActive(made.threadId); scrollListTo(made);
    };
    c = field({ placeholder: W.newPh, label: W.placeholder, submit: MODE === 'server' ? W.send : W.save, voice: true, extras, autofocus: false, big: corner, answers: corner ? W.answers : null,
      onSubmit: (text, extra) => landPage(text, extra),
      onCall: corner ? () => startCall(null) : null,
      onCancel: () => drop() });
    const meta = h('div', { class: 'meta' }, h('span', { class: 'me', text: ME || W.you }), extras ? extras.el : null);
    if (corner) {
      const swap = root.classList.contains('composing');
      el = h('div', { class: 'compose-card shout corner bf', role: 'dialog', 'aria-label': W.placeholder },
        extras ? h('div', { class: 'meta' }, extras.el) : null, c.el, c.answers);
      root.append(el);
      growFromDock(el, swap);
      holdRoom(el, swap);
      const ta = el.querySelector('textarea');
      if (ta) ta.addEventListener('input', () => requestAnimationFrame(() => { if (list.compose === el) holdRoom(el, true); }));

      if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (list.compose === el && el.isConnected) holdRoom(el, true); else ro.disconnect(); }); ro.observe(el); }
      list.compose = el;
    } else {
      el = h('article', { class: 'thread draft shout' }, meta, c.el);
      putInList(panel, el);
      animate(el, [{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'translateY(0)' }], 200);
    }
    list.keepDraft = drop;
    if (list.watch) list.watch(c);
    if (active) deactivate(); else tweenDim();

    c.focus();
  };
  const resolveAll = async () => {

    const open = threads.filter((t) => visible(t) && !t.resolved);
    if (!open.length) return;
    if (MODE === 'server') {

      for (const t of open) { t.resolved = true; pendingDone.set(t.threadId, { t, timer: setTimeout(() => sendDone(t.threadId), UNDO_MS) }); }
      mark(); count(); refreshList(); emit('change', { threads: window.hzComments() });
      return;
    }
    open.forEach((t) => { t.resolved = true; });
    saveLocal(); mark(); count(); refreshList();
  };

  let showDone = false;

  let quiet = null;
  let listMore = null;
  const listBody = () => {
    const body = h('div', { class: 'body' });
    body.addEventListener('click', (e) => { if (e.target === body) deactivate(); });
    const all = ordered();
    const open = all.filter((t) => !t.resolved), done = all.filter((t) => t.resolved);
    for (const t of open) body.append(renderThread(t, 'list'));
    if (showDone) for (const t of done) body.append(renderThread(t, 'list'));
    return body;
  };

  const EDGE = 5, GAP = 8, ROW = 64;
  let morphing = false;

  let dim = 0;

  const tune = { back: 5.5, shift: 6, open: 4, gap: 5, air: 16, blur: 0, hov: 1, away: 0, shadeY: 16, shadeBlur: 32, shadeA: 12 };

  const openOf = (el) => (el.kkcO != null ? el.kkcO : el.classList.contains('on') ? dim : 0);

  const kidsOf = (body) => [...body.children].filter((el) => !el.classList.contains('bshade'));
  const tuneVars = () => {
    const sh = `0 ${tune.shadeY}px ${tune.shadeBlur}px rgba(16,18,32,${(tune.shadeA / 100).toFixed(3)})`;
    host.style.setProperty('--kkc-shadow', sh);
    host.style.setProperty('--kkc-drop', tune.shadeA > 0 ? `drop-shadow(${sh})` : 'none');
    host.style.setProperty('--kkc-gap', String(tune.gap));
  };
  tuneVars();
  try { CSS.registerProperty({ name: '--kkc-hov', syntax: '<number>', inherits: false, initialValue: '0' }); } catch (e) {  }
  try { CSS.registerProperty({ name: '--kkc-aw', syntax: '<number>', inherits: false, initialValue: '0' }); } catch (e) {  }
  let roomFor = 0;
  const lineOf = (body) => body.clientHeight - ROW - roomFor - 2 * EDGE;

  const pileBot = (t, slot) => (t <= 0 ? t * slot : t <= 1 ? EDGE * (1 - Math.pow(1 - t, slot / EDGE)) : t <= 2 ? EDGE * t : 2 * EDGE);
  const pose = (t, g) => {
    const c = Math.max(0, Math.min(3, t)), sx = 1 - 0.06 * c;
    const X = g.x0 + g.w * g.bs * (1 - sx) / 2, Y = pileBot(c, g.slot) - Math.max(0, t) * g.slot;
    let cut = -4;
    if (g.front) {
      const top = pileBot(c, g.slot) - g.vh, uf = t * g.slot - g.dBot;
      const ftop = (g.front.stack ? pileBot(Math.min(3, uf / g.front.slot), g.front.slot) : uf) - g.front.vh;
      cut = Math.max(-4, (ftop - top) / g.bs);
    }
    return { tf: `translate(${X.toFixed(2)}px, ${Y.toFixed(2)}px) scale(${(g.bs * sx).toFixed(4)}, ${g.bs.toFixed(4)})`, cut, tint: Math.min(1, c) };
  };

  const geoOf = (el, i, kids, hs) => {
    const bs = 1 - tune.back / 100, w = el.offsetWidth || 1, h = hs[i], vh = h * bs;
    const g = { w, h, bs, vh, slot: vh + tune.gap, x0: (1 - bs) * w - tune.shift, front: null, dBot: 0 };
    const f = kids[i - 1];
    if (f && f.classList.contains('thread')) {
      const fvh = hs[i - 1] * (f.kkcSc || 1);
      g.front = { vh: fvh, slot: fvh + tune.gap, stack: !f.classList.contains('on') && !f.classList.contains('folding') };
      g.dBot = (el.offsetTop + vh) - (f.offsetTop + fvh);
    }
    return g;
  };

  const pileVars = (el, g) => {
    const sig = [g.w, g.h, g.bs, g.slot, g.x0, g.dBot, g.front ? g.front.vh : -1, g.front ? +g.front.stack : -1].map((v) => v.toFixed(2)).join(',');
    if (el.kkcPileSig === sig) return;
    el.kkcPileSig = sig;
    const v = {};
    let cuts = false;
    PILE_T.forEach((t, j) => { const p = pose(t, g); v['--kkc-p' + j] = p.tf; v['--kkc-c' + j] = p.cut.toFixed(2) + 'px'; if (p.cut > 0.5) cuts = true; });
    v['--kkc-r0'] = (g.vh - PILE_TMAX * g.slot).toFixed(2) + 'px';
    v['--kkc-r1'] = g.vh.toFixed(2) + 'px';
    el.kkcPileVars = v; el.kkcPileCut = cuts;
    for (const k in v) el.style.setProperty(k, v[k]);
    el.classList.toggle('pcut', cuts);
  };

  const bez = (x1, y1, x2, y2) => {
    const bx = (u) => 3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u;
    const by = (u) => 3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;
    return (t) => { if (t <= 0) return 0; if (t >= 1) return 1; let lo = 0, hi = 1, u = t; for (let i = 0; i < 24; i++) { u = (lo + hi) / 2; if (bx(u) < t) lo = u; else hi = u; } return by(u); };
  };
  const curve = bez(0.23, 1, 0.32, 1), curveSheet = bez(0.32, 0.72, 0, 1);
  const dimTarget = (body) => (body.querySelector(':scope > .on') ? 1 : 0);

  const tweenDim = () => {
    const body = listOpen() && !isPhone() ? layer.el.querySelector('.body') : null;
    if (!body) return;
    const from = dim, to = dimTarget(body);
    if (Math.abs(to - from) < 0.001 || morphing) { if (!morphing) restack(body); return; }
    if (reduced()) { dim = to; restack(body); return; }
    morphing = true;
    const t0 = performance.now();
    const tick = () => {
      if (!body.isConnected) { morphing = false; return; }
      const k = Math.min(1, (performance.now() - t0) / 240);
      dim = from + (to - from) * curve(k); restack(body);
      if (k < 1) requestAnimationFrame(tick); else { morphing = false; restack(body); }
    };
    requestAnimationFrame(tick);
  };

  const followStack = () => {
    const body = listOpen() && !isPhone() ? layer.el.querySelector('.body') : null;
    if (!body || morphing) return;
    const t0 = performance.now();
    const tick = () => { if (!body.isConnected || morphing) return; restack(body); if (performance.now() - t0 < 280) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  };
  const smooth01 = (x) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
  const restack = (body) => {
    if (!body || isPhone()) return;
    const kids = kidsOf(body);
    if (!morphing) dim = dimTarget(body);

    const hs = kids.map((el) => el.offsetHeight);
    kids.forEach((el, i) => {
      const o = el.classList.contains('thread') ? openOf(el) : 0, sc = el.classList.contains('thread') ? 1 - tune.back / 100 * (1 - o) : 1;
      el.kkcSc = sc;

      const air = tune.air * o, mb = -(hs[i] * (1 - sc)) + air;
      if (Math.abs(mb - (el.kkcMb || 0)) > 0.01) {
        if (Math.abs(mb) > 0.01) el.style.setProperty('margin-bottom', mb.toFixed(2) + 'px'); else el.style.removeProperty('margin-bottom');
        el.kkcMb = mb;
      }
      const airTop = i === 0 ? 0 : air;
      if (Math.abs(airTop - (el.kkcMt || 0)) > 0.01) {
        if (airTop > 0.01) el.style.setProperty('margin-top', airTop.toFixed(2) + 'px'); else el.style.removeProperty('margin-top');
        el.kkcMt = airTop;
      }
    });
    const extra = body.style.paddingTop ? parseFloat(body.style.paddingTop) - 12 : 0;
    const scrolls = body.scrollHeight - extra > body.clientHeight + 1;
    body.classList.toggle('scrolls', scrolls);
    const line = lineOf(body);
    if (!morphing) {
      let want = 0;
      if (scrolls) {
        let last = null;
        for (let i = 0; i < kids.length; i++) { const b = kids[i].offsetTop - extra + hs[i] * kids[i].kkcSc; if (b <= line + 0.5) last = b; else break; }
        if (last !== null) want = Math.max(0, line - last);
      }
      if (Math.abs(want - extra) > 0.5) {
        const s0 = body.scrollTop;
        if (want > 0.5) body.style.setProperty('padding-top', (12 + want).toFixed(2) + 'px'); else body.style.removeProperty('padding-top');
        body.scrollTop = Math.max(0, s0 + want - extra);
        body.kkcExpect = body.scrollTop;
      }
    }
    const s = body.scrollTop, gap = tune.gap, baseSc = 1 - tune.back / 100;
    let k = -1, started = false;
    body.kkcK0 = null;
    const pileOn = PILE && !window.kkcNoPile && scrolls;
    body.classList.toggle('pile-on', pileOn);

    body.classList.toggle('top-end', scrolls && body.scrollTop < body.clientHeight);
    const inset = (body.clientHeight - line).toFixed(2) + 'px';
    if (body.kkcIn !== inset) { body.style.setProperty('--kkc-in', inset); body.kkcIn = inset; }
    kids.forEach((el, i) => {
      const h = hs[i], sc = el.kkcSc, top = el.offsetTop - s, vBot = top + h * sc, on = el.classList.contains('on');
      const free = !scrolls || on || (!started && vBot <= line + 0.5);
      if (!free) started = true;

      const stackable = el.classList.contains('thread') && !on && !el.classList.contains('folding');
      const z = stackable ? String(-10 - i) : '';
      if (el.kkcZ !== z) { if (z) el.style.setProperty('z-index', z); else el.style.removeProperty('z-index'); el.kkcZ = z; }
      const pile = pileOn && stackable && !el.kkcGrow;
      el.classList.toggle('pile', pile);
      if (pile) pileVars(el, geoOf(el, i, kids, hs));
      if (tune.blur > 0 && !on && el.classList.contains('thread')) el.style.setProperty('filter', `blur(calc(${tune.blur}px * (1 - var(--kkc-hov, 0))))`);
      else el.style.removeProperty('filter');
      if (free || pile) {
        for (const p of ['visibility', '--tint']) el.style.removeProperty(p);
        for (const ch of el.children) ch.style.removeProperty('opacity');
        if (el.kkcCut) { el.style.removeProperty('clip-path'); el.kkcCut = false; }

        if (pile) {

          const w = el.offsetWidth || 1, g = tune.hov / 100, x0 = (1 - baseSc) * w - tune.shift;
          const hov = `calc(${(-g * (w / 2 + x0 / baseSc)).toFixed(3)}px * var(--kkc-hov, 0)) calc(${(-g * h / 2).toFixed(3)}px * var(--kkc-hov, 0))|calc(1 + ${(g / baseSc).toFixed(5)} * var(--kkc-hov, 0))`;
          if (el.kkcHov !== hov) { const [tr, sc1] = hov.split('|'); el.style.setProperty('translate', tr); el.style.setProperty('scale', sc1); el.kkcHov = hov; }
          if (el.kkcTf !== null) { el.style.removeProperty('transform'); el.style.removeProperty('transform-origin'); el.kkcTf = null; }
        } else if (el.classList.contains('thread')) {
          if (el.kkcHov) { el.style.removeProperty('translate'); el.style.removeProperty('scale'); el.kkcHov = null; }
          const w = el.offsetWidth || 1, d = 1 - openOf(el), g = tune.hov / 100 * d, a = on ? tune.back / 100 * tune.away / 100 : 0;
          const x = tune.open + ((1 - baseSc) * w - tune.shift - tune.open) * d;
          const tf = `translate(calc(${x.toFixed(2)}px - ${(g * w / 2).toFixed(2)}px * var(--kkc-hov, 0) + ${(a * w / 2).toFixed(2)}px * var(--kkc-aw, 0)), `
            + `calc(${(a * h / 2).toFixed(2)}px * var(--kkc-aw, 0) - ${(g * h / 2).toFixed(2)}px * var(--kkc-hov, 0))) `
            + `scale(calc(${sc.toFixed(4)} + ${g.toFixed(4)} * var(--kkc-hov, 0) - ${a.toFixed(4)} * var(--kkc-aw, 0)))`;
          if (el.kkcTf !== tf) { el.style.setProperty('transform-origin', '0 0'); el.style.setProperty('transform', tf); el.kkcTf = tf; }
        } else if (el.kkcTf !== null) { el.style.removeProperty('transform'); el.style.removeProperty('transform-origin'); el.kkcTf = null; }
        if (!free) {

          k++;
          if (k === 0) body.kkcK0 = { r: Math.max(0, Math.min(1, 1 - (vBot - line) / (h * sc + gap))), h: h * sc };
          el.kkcStacked = true; el.classList.add('stk');
          return;
        }
        el.kkcStacked = false; el.classList.remove('stk');
        return;
      }
      k++;
      const vh = h * sc, t = (vBot - line) / (vh + gap);
      if (k === 0) body.kkcK0 = { r: Math.max(0, Math.min(1, 1 - t)), h: vh };
      const p = pose(t, geoOf(el, i, kids, hs));
      if (el.kkcHov) { el.style.removeProperty('translate'); el.style.removeProperty('scale'); el.kkcHov = null; }
      el.style.setProperty('transform-origin', '0 0');
      el.style.setProperty('transform', p.tf); el.kkcTf = p.tf;
      if (p.cut > 0.5) { el.style.setProperty('clip-path', `inset(${p.cut.toFixed(2)}px -4px -4px -4px)`); el.kkcCut = true; }
      else if (el.kkcCut) { el.style.removeProperty('clip-path'); el.kkcCut = false; }

      el.style.removeProperty('visibility');
      el.classList.add('stk');
      el.style.setProperty('--tint', p.tint.toFixed(3));
      for (const ch of el.children) ch.style.removeProperty('opacity');
      el.kkcStacked = true;
    });
    paintShade(body);
    if (!body.kkcStack) {
      body.kkcStack = true;

      for (const ev of ['wheel', 'touchstart', 'pointerdown', 'keydown']) body.addEventListener(ev, () => { body.kkcGlide = (body.kkcGlide || 0) + 1; }, { passive: true });

      let raf = 0, idle = 0, last = body.scrollTop;
      body.addEventListener('scroll', () => {
        const now = body.scrollTop;
        const ours = body.kkcExpect != null && Math.abs(now - body.kkcExpect) < 0.5;
        body.kkcExpect = null;
        if (!ours && Math.abs(now - last) > 0.5) body.kkcDir = Math.sign(now - last);
        last = now;
        if (!raf) raf = requestAnimationFrame(() => { raf = 0; restack(body); });
        if (!ours) { clearTimeout(idle); idle = setTimeout(() => settle(body), 220); }
      }, { passive: true });
    }
  };

  const paintShade = (body) => {
    const panel = body.parentNode;
    if (!panel || !panel.classList || !panel.classList.contains('panel')) return;
    let shade = panel.querySelector(':scope > .shade');
    if (!shade) { shade = h('div', { class: 'shade', 'aria-hidden': 'true' }); panel.prepend(shade); }
    let bshade = body.querySelector(':scope > .bshade');
    if (!bshade) { bshade = h('div', { class: 'bshade', 'aria-hidden': 'true' }); body.append(bshade); }
    const pr = panel.getBoundingClientRect(), br = body.getBoundingClientRect();
    const inner = [], outer = [];
    const pileOn = body.classList.contains('pile-on');
    for (const el of kidsOf(body)) {
      if (el.style.visibility === 'hidden') continue;

      if (el.classList.contains('thread') && !el.classList.contains('on') && !el.classList.contains('folding')) { inner.push([null, 0, el]); continue; }
      const parts = el.classList.contains('on') || el.classList.contains('folding') ? [...el.children].filter((c) => c.classList.contains('msgs') || c.classList.contains('reply')) : [el];
      for (const p of parts) inner.push([p.getBoundingClientRect(), p.offsetWidth || 1]);
    }
    for (const d of panel.querySelectorAll(':scope > .thread.draft')) outer.push([d.getBoundingClientRect(), d.offsetWidth || 1]);
    const draw = (box, list, ox, oy) => {
      while (box.querySelectorAll(':scope > i').length > list.length) box.querySelector(':scope > i').remove();
      while (box.querySelectorAll(':scope > i').length < list.length) box.append(h('i'));
      const is = box.querySelectorAll(':scope > i');
      list.forEach(([rc, w0, pel], n) => {
        const it = is[n], st = it.style;
        if (pel) {

          const pile = pel.classList.contains('pile'), clip = pile ? '' : pel.style.clipPath || '';
          const sig = (pile ? pel.kkcPileSig : '-') + '|' + [pel.offsetLeft, pel.offsetTop, pel.offsetWidth, pel.offsetHeight, body.style.paddingTop].join(',') + '|' + pel.kkcTf + '|' + clip;
          if (it.kkcSig === sig) return;
          it.kkcSig = sig;
          const r = pel.getBoundingClientRect(), cs = getComputedStyle(pel), m = new DOMMatrixReadOnly(cs.transform);
          const tr = cs.translate === 'none' ? [0, 0] : cs.translate.split(' ').map(parseFloat), sl = cs.scale === 'none' ? [1] : cs.scale.split(' ').map(parseFloat);
          const sX = sl[0], sY = sl.length > 1 ? sl[1] : sl[0];
          const e = (tr[0] || 0) + sX * m.e, f = (tr[1] || 0) + sY * m.f, a = sX * m.a || 1, d = sY * m.d || 1;
          st.left = (r.left - e - ox).toFixed(2) + 'px'; st.top = (r.top - f - oy).toFixed(2) + 'px';
          st.width = (r.width / a).toFixed(2) + 'px'; st.height = (r.height / d).toFixed(2) + 'px';
          st.borderRadius = '24px'; st.transformOrigin = '0 0'; st.transform = pel.kkcTf || '';
          if (clip) st.clipPath = clip; else st.removeProperty('clip-path');
          if (pile) for (const key in pel.kkcPileVars) st.setProperty(key, pel.kkcPileVars[key]);
          it.classList.toggle('pile', pile); it.classList.toggle('pcut', pile && !!pel.kkcPileCut);
          return;
        }
        if (it.kkcSig) { it.kkcSig = null; it.classList.remove('pile', 'pcut'); for (const q of ['transform', 'transform-origin', 'clip-path']) st.removeProperty(q); }
        st.left = (rc.left - ox).toFixed(2) + 'px'; st.top = (rc.top - oy).toFixed(2) + 'px';
        st.width = rc.width.toFixed(2) + 'px'; st.height = rc.height.toFixed(2) + 'px';
        st.borderRadius = (24 * Math.min(1, rc.width / w0)).toFixed(2) + 'px';
      });
    };
    draw(bshade, inner, br.left - body.scrollLeft, br.top - body.scrollTop);
    draw(shade, outer, pr.left, pr.top);
  };

  const cleanTarget = (body, s, keep) => {

    const line = lineOf(body), max = Math.max(0, body.scrollHeight - body.clientHeight), eps = 1.5;
    const k = keep || body.querySelector(':scope > .on');
    const bottomOf = (el) => el.offsetTop + el.offsetHeight * (el.kkcSc || 1);
    const whole = (t) => !k || (k.offsetTop - t >= 11.5 && bottomOf(k) - t <= line + eps);
    let best = null, bestWhole = null;
    for (const el of kidsOf(body)) {
      const c = bottomOf(el) - line;
      if (c < -eps || c > max + eps) continue;
      const t = Math.max(0, Math.min(max, c));
      if (best === null || Math.abs(t - s) < Math.abs(best - s)) best = t;
      if (whole(t) && (bestWhole === null || Math.abs(t - s) < Math.abs(bestWhole - s))) bestWhole = t;
    }
    return bestWhole !== null ? bestWhole : best !== null ? best : s;
  };

  const glideTo = (body, to) => {
    const from = body.scrollTop, d = to - from, run = body.kkcGlide = (body.kkcGlide || 0) + 1;
    if (reduced() || Math.abs(d) < 0.5) { body.scrollTop = to; body.kkcExpect = body.scrollTop; restack(body); return; }
    const ms = Math.min(420, 260 + Math.abs(d) * 2), t0 = performance.now();
    const tick = (now) => {
      if (body.kkcGlide !== run || !body.isConnected || morphing) return;
      const k = Math.min(1, (now - t0) / ms);
      body.scrollTop = from + d * curveSheet(k); body.kkcExpect = body.scrollTop; restack(body);
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const settle = (body) => {
    if (!body || !body.isConnected || morphing || isPhone() || !body.classList.contains('scrolls')) return;
    const s = body.scrollTop, max = Math.max(0, body.scrollHeight - body.clientHeight), k0 = body.kkcK0;
    let t = s;
    if (k0 && k0.r > 0.001 && k0.r < 0.999) {
      const span = k0.h + tune.gap, fwd = Math.min(max, s + (1 - k0.r) * span), back = Math.max(0, s - k0.r * span), dir = body.kkcDir || 0;
      const want = dir > 0 ? (k0.r >= 0.25 ? fwd : back) : dir < 0 ? (k0.r > 0.75 ? fwd : back) : (k0.r >= 0.5 ? fwd : back);
      const other = want === fwd ? back : fwd;
      const on = body.querySelector(':scope > .on'), line = lineOf(body);
      const fits = (x) => x >= -0.5 && x <= max + 0.5 && (!on || (on.offsetTop - x >= 11.5 && on.offsetTop + on.offsetHeight * (on.kkcSc || 1) - x <= line + 0.5));
      t = fits(want) ? want : fits(other) ? other : cleanTarget(body, s);
    }
    t = Math.max(0, Math.min(max, t));
    if (Math.abs(t - s) > 0.5) glideTo(body, t);
  };

  const listMenuItems = () => {
    const items = [];
    if (threads.some((t) => visible(t) && t.resolved)) items.push({ label: showDone ? W.hideDone : W.showDone, run: () => { showDone = !showDone; refreshList(); } });
    if ((MODE === 'local' || (server && server.done)) && openCount() >= 2) items.push({ label: W.allDone, run: resolveAll });
    if (!isPhone()) items.push({ label: W.hide, kbd: W.hideKey, run: () => setHidden(true) });
    return items;
  };
  const openList = () => {
    closeMenu(); hideAsk();
    if (layer) closeLayer({ force: true, keep: true, swap: true });
    roomFor = 0; roomTick++;
    buildIndex(); mark();
    const n = openCount();

    const plus = h('button', { class: 'icon plus', type: 'button', 'aria-label': W.wholePagePh, title: W.wholePagePh, onclick: () => startPageDraft() }, svg(ICON.plus, { w: '2' }));
    const more = h('button', { class: 'icon', type: 'button', 'aria-label': W.more, title: W.more, 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, dots());
    more.addEventListener('click', (e) => { e.stopPropagation(); openMenu(more, listMenuItems()); });
    more.hidden = !listMenuItems().length;
    headGo = null;
    const head = h('div', { class: 'head' }, more, plus);
    const phone = isPhone();

    const inDock = !phone && !root.classList.contains('dock-off');
    if (inDock) { dock.insertBefore(more, listBtn); turnDock(true); }
    listMore = more;
    seenList = seen.all; markSeen(null);
    let watched = null;
    const el = h('div', { class: phone ? 'sheet' : 'panel', role: 'dialog', tabindex: '-1', 'aria-label': W.comments, 'aria-modal': phone ? 'true' : 'false' },
      phone ? grabber() : null, head, listBody());
    if (active) el.classList.add('has-active');
    const backdrop = phone ? h('div', { class: 'backdrop', onclick: () => closeLayer({ keep: true }) }) : null;
    openLayer({ kind: 'list', el, sheet: phone, backdrop, watch: (c) => { watched = c; }, beforeClose: () => { if (watched) watched.stop(); },
      onClose: () => { headGo = null; seenList = null; hovered = null; markSeen(null); count(); if (inDock) { more.remove(); turnDock(false); } if (listMore === more) listMore = null; } });
    paintGo();
    if (phone) listBtn.setAttribute('aria-expanded', 'true');
    restack(el.querySelector('.body'));
    el.focus({ preventScroll: true });
  };
  const refreshList = () => {
    count();
    if (!listOpen()) return;
    const old = layer.el.querySelector('.body');
    const top = old ? old.scrollTop : 0, room = old ? old.style.paddingTop : '';

    const a = shadow.activeElement;
    const typing = a && a.tagName === 'TEXTAREA' && a.closest('.reply') && a.closest('.thread') ? a.closest('.thread').dataset.id : null;
    const hovered = old ? old.querySelector(':scope > .thread.in-list:hover') : null;
    const fresh = listBody();
    if (old) old.replaceWith(fresh); else layer.el.append(fresh);
    const still = hovered && fresh.querySelector(':scope > [data-id="' + CSS.escape(hovered.dataset.id) + '"]');
    if (still) { still.style.setProperty('--kkc-hov', '1'); setTimeout(() => still.style.removeProperty('--kkc-hov'), 400); }
    if (typing) {
      const ta = fresh.querySelector('[data-id="' + CSS.escape(typing) + '"] .reply textarea');
      if (ta) { ta.focus({ preventScroll: true }); const n = ta.value.length; try { ta.setSelectionRange(n, n); } catch (e) {  } }
    }
    if (room) fresh.style.setProperty('padding-top', room);
    restack(fresh);
    fresh.scrollTop = top;
    restack(fresh);
    if (!morphing) settle(fresh);
    const n = layer.el.querySelector('.head .n'); if (n) n.textContent = openCount() ? String(openCount()) : '';
    const cp = layer.el.querySelector('.head .icon.copy'); if (cp) cp.hidden = !threads.some(visible);
    if (listMore) listMore.hidden = !listMenuItems().length;
  };
  const scrollListTo = (t) => {
    if (!listOpen()) return;
    const el = layer.el.querySelector('[data-id="' + CSS.escape(t.threadId) + '"]');
    if (el) pullOut(el);
  };

  const pullOut = (el) => {
    const body = el && el.parentNode;
    if (!body || !body.classList || !body.classList.contains('body')) return;
    if (isPhone()) { el.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); return; }
    const to = cleanTarget(body, body.scrollTop, el);
    if (Math.abs(to - body.scrollTop) > 0.5) glideTo(body, to);
  };

  let pointerDown = false;
  let lastRange = null;
  const inKit = (e) => e.composedPath().includes(host);
  const hideAsk = (now) => { root.classList.remove('asking'); if (ask) { const a = ask; ask = null; if (now) a.remove(); else animate(a, [{ opacity: 1 }, { opacity: 0 }], 120).then(() => a.remove()); } };
  const usable = (sel) => {
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) return null;
    const r = sel.getRangeAt(0);
    const text = r.toString();
    if (!strip(text) || text.length > 4000) return null;
    const el = (n) => (n.nodeType === 1 ? n : n.parentElement);
    if (skipped(el(r.startContainer)) || skipped(el(r.endContainer))) return null;
    if (!document.body.contains(r.commonAncestorContainer)) return null;
    if (SCOPE && !scopeEl().contains(r.commonAncestorContainer)) return null;
    return r;
  };
  const showAsk = () => {
    if (!loaded || kitHidden) return;
    if (call) { callPlace(usable(getSelection())); return; }
    if (!coarse() && !isPhone()) {
      const r = usable(getSelection());
      if (!r || !rectsOf(r).length) return;
      if (quiet && quiet.key === strip(tidy(r.toString()).slice(0, 2000))) return;
      if (layer && layer.kind === 'draft' && !quiet) return;
      if (layer && layer.kind === 'list' && layer.keepDraft && !quiet) return;
      startDraft(r, null, { quiet: true });
      return;
    }
    if (layer && layer.kind !== 'list') return;
    const r = usable(getSelection());
    if (!r) { hideAsk(); return; }
    const rects = rectsOf(r);
    if (!rects.length || !onScreen(rects)) { hideAsk(); return; }
    lastRange = r.cloneRange();
    root.classList.add('asking');
    if (!ask) {
      ask = h('button', { class: 'ask', type: 'button', title: W.comment + (MAC ? ' · ⌥⌘M' : ' · Ctrl+Alt+M') }, W.comment);
      ask.addEventListener('pointerdown', (e) => e.preventDefault());
      ask.addEventListener('click', () => { const keep = lastRange; hideAsk(true); if (keep) startDraft(keep); });
      root.append(ask);
      animate(ask, [{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'scale(1)' }], 120);
    }

    if (coarse()) place(ask, rects, 'below', 30);
    else place(ask, rects, 'above', 8);
  };
  const askSoon = debounce(showAsk, 120);
  const askSlow = debounce(showAsk, 380);
  const onPointerDown = (e) => { if (inKit(e)) return; pointerDown = true; if (ask) hideAsk(); if (menu) closeMenu(); };
  const onPointerUp = (e) => { pointerDown = false; if (!inKit(e)) askSoon(); };
  const onSelection = () => {
    if (pointerDown && !coarse()) return;
    const sel = getSelection();
    if (!sel || sel.isCollapsed) { hideAsk(); if (quiet && quiet.empty()) { const q = quiet; quiet = null; q.drop(); } return; }
    (coarse() ? askSlow : askSoon)();
  };
  const onKeyUp = (e) => { if (e.shiftKey || e.key === 'Shift') askSoon(); };
  const typing = () => {
    const a = document.activeElement;
    if (a === host) return true;
    return !!(a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)));
  };

  for (const type of ['keydown', 'keyup', 'keypress']) root.addEventListener(type, (e) => e.stopPropagation());
  const onKeyDown = (e) => {
    if (e.key === '\\' && !e.metaKey && !e.ctrlKey && !e.altKey && !typing()) { e.preventDefault(); setHidden(!kitHidden, true); return; }

    if (quiet && !typing() && !e.metaKey && !e.ctrlKey && !e.altKey && !e.isComposing && e.key.length === 1 && e.key.trim()) {
      e.preventDefault(); quiet.type(e.key); return;
    }
    if (e.key === 'Escape' && quiet && !typing()) { const q = quiet; quiet = null; q.drop(); return; }
    if (e.key === 'Escape') {
      if (menu) { closeMenu(); return; }
      if (ask) { hideAsk(); return; }

      const a = shadow.activeElement;
      if (a && a.tagName === 'TEXTAREA') return;
      if (layer && layer.kind === 'list' && active) { deactivate(); return; }
      if (layer) closeLayer({ keep: true });
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.altKey && (e.key === 'm' || e.key === 'M' || e.code === 'KeyM')) {
      if (quiet) { e.preventDefault(); quiet.focus(); return; }
      const r = usable(getSelection());
      if (r) { e.preventDefault(); startDraft(r); }
    }
  };
  const onFullscreen = () => setHidden(!!document.fullscreenElement);
  const onClick = (e) => {
    if (inKit(e) || kitHidden) return;

    if (e.altKey && !isPhone() && loaded) {
      const target = e.target.nodeType === 1 ? e.target : e.target.parentElement;
      if (target && target !== document.body && target !== document.documentElement && (!SCOPE || scopeEl().contains(target))) {
        e.preventDefault(); e.stopPropagation();
        startDraft(null, target.closest('img,svg,video,canvas,picture,figure') || target);
        return;
      }
    }
    closeMenu();
    const sel = getSelection();
    if (sel && !sel.isCollapsed) return;
    const target = e.target.nodeType === 1 ? e.target : e.target.parentElement;
    const interactive = target && target.closest('a[href],button,input,select,textarea,label,summary,[role="button"],[role="link"],[onclick],[contenteditable=""],[contenteditable="true"]');
    const t = interactive ? null : hit(e.clientX, e.clientY);

    if (call) { if (t) callAt(replyPlace(t)); return; }
    if (t) { openThread(t); return; }

    if (layer && layer.kind !== 'list') closeLayer({ keep: true });
    else if (layer && layer.kind === 'list' && isPhone()) closeLayer({ keep: true });
    else if (layer && layer.kind === 'list' && !interactive && e.detail <= 1) {

      const l = layer;
      setTimeout(() => {
        const sl = getSelection();
        if (layer !== l || (sl && !sl.isCollapsed)) return;
        if (active) deactivate(); else closeLayer({ keep: true });
      }, 260);
    }
  };
  let hand = false, moveAt = null;
  const onMove = (e) => {
    if (pointerDown || !placed.size) return;
    const inside = inKit(e);
    if (moveAt) { moveAt = { x: e.clientX, y: e.clientY, inside }; return; }
    moveAt = { x: e.clientX, y: e.clientY, inside };
    requestAnimationFrame(() => {
      const p = moveAt; moveAt = null;
      if (!p) return;
      const on = !p.inside && !!hit(p.x, p.y);
      if (on !== hand) { hand = on; document.documentElement.classList.toggle('kkc-hand', on); }
    });
  };

  let rafPending = false;
  const follow = () => {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      if (layer && layer.position && !layer.sheet) layer.position();
      if (rings.size || draftRingEl) drawRings();
      if (ask && lastRange) { const rs = rectsOf(lastRange); if (rs.length && onScreen(rs)) { if (coarse()) place(ask, rs, 'below', 30); else place(ask, rs, 'above', 8); } else hideAsk(); }
    });
  };
  const onResize = () => { paint(); placeDock(); placeSpacer(); follow(); };
  root.addEventListener('click', (e) => { if (menu && !menu.el.contains(e.target) && e.target !== menu.button && !menu.button.contains(e.target)) closeMenu(); });

  const reanchor = debounce(() => { buildIndex(); mark(); count(); refreshList(); placeDock(); }, 450);
  const ours = (m) => m.type === 'childList' && [...m.addedNodes, ...m.removedNodes].every((n) => n === host || n === spacer);
  const watcher = new MutationObserver((list) => {
    if (!host.isConnected) { document.body.append(host); placeSpacer(); }
    for (const m of list) {
      if (m.target === spacer || ours(m)) continue;
      reanchor(); return;
    }
  });

  const L = [
    [document, 'pointerdown', onPointerDown, true], [document, 'pointerup', onPointerUp, true], [document, 'selectionchange', onSelection, false],
    [document, 'keyup', onKeyUp, true], [document, 'keydown', onKeyDown, true], [document, 'fullscreenchange', onFullscreen, false],
    [document, 'click', onClick, true], [document, 'mousemove', onMove, { passive: true }], [document, 'scroll', follow, { capture: true, passive: true }],
    [window, 'resize', onResize, false], [window, 'pagehide', flushDone, false], [document, 'visibilitychange', onLeave, false],
  ];
  for (const [t, n, f, o] of L) t.addEventListener(n, f, o);

  root.append(dock);
  count();
  const timers = [];
  const pullAgent = async () => {

    if (MODE !== 'local' || !HAS_STORE || document.hidden || !loaded) return;
    let file = null;
    try { const r = await fetch(STORE + statePath(), { cache: 'no-store', credentials: STORE ? 'omit' : 'same-origin' }); if (r.ok) file = await r.json(); } catch (e) { return; }
    if (!file || !Array.isArray(file.threads)) return;
    const byId = new Map(threads.map((t) => [t.threadId, t]));
    const fresh = [];
    let changed = false;
    for (const ft of file.threads) {
      const t = byId.get(ft && ft.threadId);
      if (!t) continue;
      const have = new Set(t.messages.map((m) => m.messageId));
      for (const m of ft.messages || []) if (m && m.role === 'agent' && !have.has(m.messageId)) { t.messages.push(m); fresh.push(m.messageId); changed = true; }
      for (const m of ft.messages || []) {
        const v = m && m.voice, mine = v && t.messages.find((x) => x.messageId === m.messageId);
        if (mine && mine.voice && mine.voice.state !== v.state) { mine.voice.state = v.state; if (m.body && !mine.body) mine.body = m.body; changed = true; }
      }
      if (ft.agent && (!t.agent || String(ft.agent.at || '') > String(t.agent.at || ''))) { t.agent = ft.agent; changed = true; }
    }
    if (!changed) return;
    for (const t of threads) t.messages.sort((a, b) => msOf(a) - msOf(b));
    lsSet(LS_KEY, threads);
    mark(); count(); refreshList(); refreshCard();
    for (const id of fresh) {
      const el = layer && layer.el.querySelector('[data-mid="' + CSS.escape(id) + '"]');
      if (el) animate(el, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }], 200);
    }
    emit('change', { threads: window.hzComments() });
  };
  const ready = load().then(() => {
    if (kitHidden) setHidden(true);
    if (MODE === 'local' && HAS_STORE) { timers.push(setInterval(pullAgent, 15000)); document.addEventListener('visibilitychange', pullAgent); }
    buildIndex(); mark(); count(); paintGo();
    placeSpacer(); placeDock();
    watcher.observe(document.body, { childList: true, subtree: true, characterData: true });

    timers.push(setTimeout(() => { buildIndex(); mark(); placeDock(); placeSpacer(); }, 1200));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { paint(); mark(); });
    if (MODE === 'server' && server.list) {
      const pull = async () => {
        if (document.hidden) return;
        try {
          const r = await fetch(server.list, { credentials: 'same-origin', cache: 'no-store', headers: serverHeaders({}) });
          if (!r.ok) return;
          const j = await r.json();
          const fresh = fromServer(j.comments || []);
          for (const t of fresh) if (pendingDone.has(t.threadId)) t.resolved = true;

          const sig = (ts) => ts.map((t) => t.threadId + ':' + t.messages.length + ':' + t.resolved + ':'
            + t.messages.map((m) => (m.voice ? m.voice.state : '') + '/' + String(m.body || '').length).join(',')).join('|');
          if (sig(fresh) !== sig(threads)) {
            const had = new Set(threads.flatMap((t) => t.messages.map((m) => m.messageId)));
            threads = fresh; mark(); count(); refreshList(); refreshCard();
            for (const t of threads) for (const m of t.messages) if (!had.has(m.messageId)) {
              const el = layer && layer.el.querySelector('[data-mid="' + CSS.escape(m.messageId) + '"]');
              if (el) animate(el, [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }], 200);
            }
            emit('change', { threads: window.hzComments() });
          }
        } catch (e) {  }
      };
      timers.push(setInterval(pull, 20000));
      document.addEventListener('visibilitychange', pull);
    }
    emit('ready', { mode: MODE, version: VERSION, threads: window.hzComments() });
  });

  window.kkComments = {

    compose: () => { if (!loaded || kitHidden) return false; if (listOpen()) startPageDraft(); else startDraft(null, null, { page: true }); return true; },

    dock: (show) => {
      if (show === undefined) return !root.classList.contains('dock-off');
      const before = root.classList.contains('dock-off') ? null : listBtn.getBoundingClientRect();
      root.classList.toggle('dock-off', !show);
      placeSpacer(); if (show) placeDock();
      const box = show ? listBtn.getBoundingClientRect() : before;
      emit('dock', { shown: !!show, rect: box ? { x: Math.round(box.left), y: Math.round(box.top), width: Math.round(box.width), height: Math.round(box.height) } : null });
      return box || null;
    },
    version: VERSION,
    mode: MODE,
    ready,
    threads: () => window.hzComments(),
    open: openList,

    tune: (o) => {
      for (const k of Object.keys(tune)) if (o && Number.isFinite(+o[k])) tune[k] = +o[k];
      tuneVars();
      const b = listOpen() && !isPhone() ? layer.el.querySelector('.body') : null; if (b) restack(b);
      return Object.assign({}, tune);
    },

    thread: (id) => { const t = threads.find((x) => x.threadId === String(id)); if (t) openThread(t); return !!t; },
    close: () => closeLayer({ force: true, keep: true }),
    refresh: () => { buildIndex(); mark(); count(); refreshList(); },
    hide: () => setHidden(true),
    show: () => setHidden(false),
    go: () => (goBtn ? go() : Promise.resolve()),

    destroy: () => {
      flushDone();
      closeLayer({ force: true, keep: true });
      for (const [t, n, f, o] of L) t.removeEventListener(n, f, o);
      document.removeEventListener('visibilitychange', pullAgent);
      darkQuery.removeEventListener('change', onScheme);
      timers.forEach((x) => { clearInterval(x); clearTimeout(x); });
      watcher.disconnect();
      if (HL) { CSS.highlights.delete('kkc'); CSS.highlights.delete('kkc-on'); CSS.highlights.delete('kkc-draft'); CSS.highlights.delete('kkc-team'); CSS.highlights.delete('kkc-team-on'); CSS.highlights.delete('kkc-team-draft'); CSS.highlights.delete('kkc-hover'); }
      if (pageSheet) document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== pageSheet);
      if (pageStyle) pageStyle.remove();
      document.documentElement.classList.remove('kkc-aside', 'kkc-dark', 'kkc-hand');
      spacer.remove(); host.remove();
      delete window.kkComments;
      emit('destroy', {});
    },
  };
})();
