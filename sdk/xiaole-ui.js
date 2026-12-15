/*!
 * 小了 SDK - UI 层
 * 云朵聊天框 / 消息渲染 / 打字机 / 右键菜单 / 隐藏后复位小圆点
 */
(function () {
  'use strict';

  var NS = (window.Xiaole = window.Xiaole || {});
  var C = NS.config;
  var U = NS.utils;
  var Chat = NS.chat;
  var I18N = NS.i18n;
  var T = function (k, v) { return I18N ? I18N.t(k, v) : k; };

  var UI = (NS.ui = {});

  var bubble = null;      // 云朵聊天框
  var listEl = null;      // 消息列表
  var inputEl = null;
  var sendBtn = null;
  var newChatBtn = null;
  var menuEl = null;
  var attachEl = null;
  var pendingImgs = [];
  var dotEl = null;
  var tipEl = null;
  var imagePanel = null;
  var imagePromptEl = null;
  var imageGenBtn = null;
  var imageCountEl = null;
  var suggestEl = null;
  var sayEl = null;
  var sayTimer = null;
  var sayNextTimer = null;
  var lastInteract = 0;
  var sayQueue = [];
  var open = false;

  // 打字机状态
  var typing = null; // { el, queue, timer, cursor }

  /* ================= 初始化 ================= */

  UI.init = function () {
    buildBubble();
    buildMenu();
    buildResetDot();
    bindGlobal();
    bindListClick();
    bindAttach();
    U.convs.migrate('chat-history-' + (C.state.preset || 'default'), T('ui.history'));
    U.imgStore.gc();
    UI.restoreConv();
    syncImageCount();
    UI.startIdleTalk();
    UI.localNotice();
    return Promise.resolve();
  };

  /* ================= 云朵聊天框 ================= */

  function buildBubble() {
    bubble = U.el('div', 'xl-cloud');
    bubble.id = 'xl-cloud';

    var header = U.el('div', 'xl-cloud-header');
    header.innerHTML =
      '<div class="xl-cloud-title"><span class="xl-dot-live"></span>' + C.name + '</div>' +
      '<div class="xl-cloud-actions">' +
      '<button class="xl-icon-btn" id="xl-history-btn" title="' + T('ui.history') + '">☰</button>' +
      '<button class="xl-icon-btn" id="xl-new-chat" title="' + C.text.newChat + '">＋</button>' +
      '<button class="xl-icon-btn" id="xl-close" title="' + T('ui.collapse') + '">×</button>' +
      '</div>';

    listEl = U.el('div', 'xl-cloud-messages');
    listEl.id = 'xl-messages';

    var footer = U.el('div', 'xl-cloud-footer');
    footer.innerHTML =
      '<input type="file" accept="image/*" id="xl-attach-file" style="display:none" />' +
      '<button class="xl-icon-btn xl-image-toggle" id="xl-image-toggle" title="' + T('page.imgToggle') + '">' + T('page.imgGlyph') + '</button>' +
      '<input class="xl-input" id="xl-input" type="text" autocomplete="off" placeholder="' +
      C.text.placeholder + '" />' +
      '<button class="xl-send" id="xl-send">' + C.text.send + '</button>';

    // 生图面板（默认收起）
    imagePanel = U.el('div', 'xl-image-panel');
    imagePanel.id = 'xl-image-panel';
    imagePanel.innerHTML =
      '<div class="xl-image-head"><span>' + T('ui.imageTitle') + '</span>' +
      '<span class="xl-image-count" id="xl-image-count"></span></div>' +
      '<textarea class="xl-image-input" id="xl-image-prompt" rows="2" placeholder="' + T('ui.imagePlaceholder') + '"></textarea>' +
      '<div class="xl-image-actions">' +
      '<button class="xl-image-cancel" id="xl-image-cancel">' + T('common.cancel') + '</button>' +
      '<button class="xl-image-gen" id="xl-image-gen">' + T('common.generate') + '</button>' +
      '</div>';

    tipEl = U.el('div', 'xl-tip');
    tipEl.id = 'xl-tip';

    suggestEl = U.el('div', 'xl-suggest');
    suggestEl.id = 'xl-suggest';
    buildSuggestions();

    attachEl = U.el('div', 'xl-attach');
    attachEl.id = 'xl-attach';

    bubble.appendChild(header);
    bubble.appendChild(listEl);
    bubble.appendChild(attachEl);
    bubble.appendChild(tipEl);
    bubble.appendChild(suggestEl);
    bubble.appendChild(imagePanel);
    bubble.appendChild(footer);
    document.body.appendChild(bubble);

    inputEl = bubble.querySelector('#xl-input');
    sendBtn = bubble.querySelector('#xl-send');
    newChatBtn = bubble.querySelector('#xl-new-chat');
    imagePanel = bubble.querySelector('#xl-image-panel');
    imagePromptEl = bubble.querySelector('#xl-image-prompt');
    imageGenBtn = bubble.querySelector('#xl-image-gen');
    imageCountEl = bubble.querySelector('#xl-image-count');

    bubble.querySelector('#xl-image-toggle').addEventListener('click', function () {
      UI.toggleImagePanel();
    });
    bubble.querySelector('#xl-history-btn').addEventListener('click', function (e) {
      e.stopPropagation();
      UI.openHistory();
    });
    bubble.querySelector('#xl-image-cancel').addEventListener('click', function () {
      UI.toggleImagePanel(false);
    });
    imageGenBtn.addEventListener('click', function () { submitImage(); });
    imagePromptEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        submitImage();
      }
    });

    sendBtn.addEventListener('click', submit);
    newChatBtn.addEventListener('click', function () {
      UI.newChat();
    });
    inputEl.addEventListener('input', function () { UI.touch(); });
    suggestEl.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.xl-suggest-item') : null;
      if (!btn) return;
      e.preventDefault();
      e.stopPropagation();
      var text = btn.getAttribute('data-text') || btn.textContent;
      inputEl.value = text;
      UI.touch();
      submit();
    });

    bubble.querySelector('#xl-close').addEventListener('click', function () {
      UI.close();
    });

    var inputComposing = false;
    inputEl.addEventListener('compositionstart', function () { inputComposing = true; });
    inputEl.addEventListener('compositionend', function () { inputComposing = false; });
    inputEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !inputComposing) {
        e.preventDefault();
        submit();
      }
    });

    // 点聊天框内部不触发外部关闭
    bubble.addEventListener('click', function (e) {
      e.stopPropagation();
    });
    bubble.addEventListener('contextmenu', function (e) {
      e.stopPropagation();
    });
  }

  /* ================= 右键菜单 ================= */

  function buildMenu() {
    menuEl = U.el('div', 'xl-menu');
    menuEl.id = 'xl-menu';
    menuEl.innerHTML =
      '<div class="xl-menu-item" data-action="gender">' + C.text.menuGender + '</div>' +
      '<div class="xl-menu-item" data-action="new-chat">' + C.text.menuNewChat + '</div>' +
      '<div class="xl-menu-item" data-action="history">' + C.text.menuHistory + '</div>' +
      '<div class="xl-menu-item" data-action="memory">' + T('ui.menuMemory') + '<span class="xl-menu-state" id="xl-mem-count"></span></div>' +
      '<div class="xl-menu-item" data-action="backup">' + T('ui.menuBackup') + '<span class="xl-menu-state" id="xl-backup-state"></span></div>' +
      '<div class="xl-menu-item" data-action="export-image">' + T('ui.menuExportImage') + '</div>' +
      '<div class="xl-menu-item" data-action="sound">' + C.text.menuSound +
      '<span class="xl-menu-state" id="xl-sound-state"></span></div>' +
      '<div class="xl-menu-item" data-action="hide">' + C.text.menuHide + '</div>';

    document.body.appendChild(menuEl);

    menuEl.addEventListener('click', function (e) {
      var mi = e.target.closest && e.target.closest('.xl-menu-item');
      if (mi && mi.getAttribute('data-action') === 'memory' && NS.memory) {
        UI.closeMenu();
        NS.memory.panel();
        return;
      }
      if (mi && mi.getAttribute('data-action') === 'export-image') {
        UI.closeMenu();
        if (NS.exportImage) {
          if (NS.exportImage.current()) UI.showTip(T('extras.fileExporting'));
          else UI.showTip(T('extras.fileNotReady'));
        } else {
          UI.showTip(T('extras.fileNoModule'));
        }
        return;
      }
      if (mi && mi.getAttribute('data-action') === 'backup') {
        UI.closeMenu();
        if (NS.backup) {
          NS.backup.export();
          UI.showTip(T('extras.backupStarted'));
        } else {
          UI.showTip(T('extras.backupNoModule'));
        }
        return;
      }
      e.stopPropagation(); // 别让 document 的“点空白关闭”把刚打开的面板关掉
      var item = e.target.closest('.xl-menu-item');
      if (!item) return;
      var action = item.getAttribute('data-action');
      UI.closeMenu();

      if (action === 'gender') {
        NS.character.toggleGender();
      } else if (action === 'hide') {
        UI.close();
        NS.character.hide();
      } else if (action === 'new-chat') {
        UI.newChat();
      } else if (action === 'history') {
        UI.openHistory();
      } else if (action === 'sound') {
        var on = U.sound.toggle();
        UI.syncSoundState();
        if (on) U.sound.play('open');
      }
    });

    UI.syncSoundState();
  }

  UI.syncSoundState = function () {
    var el = document.getElementById('xl-sound-state');
    if (el) el.textContent = U.sound.enabled() ? T('ui.soundOn') : T('ui.soundOff');
  };

  UI.openMenu = function (x, y) {
    if (!menuEl) return;
    menuEl.classList.add('xl-show');
    var rect = menuEl.getBoundingClientRect();
    var left = Math.min(x, window.innerWidth - rect.width - 8);
    var top = Math.min(y, window.innerHeight - rect.height - 8);
    menuEl.style.left = Math.max(8, left) + 'px';
    menuEl.style.top = Math.max(8, top) + 'px';
    UI.closeMenu._opened = true;
  };

  UI.closeMenu = function () {
    if (menuEl) menuEl.classList.remove('xl-show');
  };

  /* ================= 复位小圆点 ================= */

  function buildResetDot() {
    dotEl = U.el('div', 'xl-reset-dot');
    dotEl.id = 'xl-reset-dot';
    dotEl.title = C.text.showAgain;
    document.body.appendChild(dotEl);

    dotEl.addEventListener('click', function (e) {
      e.stopPropagation();
      NS.character.show();
      U.sound.play('open');
    });
  }

  /* ================= 全局事件 ================= */

  function bindGlobal() {
    // 任何一次用户操作都算「不闲」，闲时气泡会等一会儿再说
    ['mousemove', 'keydown', 'pointerdown', 'wheel'].forEach(function (ev) {
      document.addEventListener(ev, function () { UI.touch(); }, { passive: true });
    });

    // 窗口变化时重新贴一次直线
    window.addEventListener('resize', function () { if (open) positionBubble(); });

    // 角色点击 → 开合聊天框
    window.addEventListener('xiaole:toggle-chat', function () {
      UI.toggle();
    });

    // 点页面其他地方收起菜单 / 历史面板
    document.addEventListener('click', function (e) {
      if (UI.closeMenu._opened) {
        UI.closeMenu();
        UI.closeMenu._opened = false;
      }
      var panel = document.getElementById('xl-history');
      if (panel && !panel.contains(e.target)) {
        panel.parentNode.removeChild(panel);
      }
    });

    // 上下文超限：提示 + 带上下文去网页版继续
    window.addEventListener('xiaole:context-full', function (ev) {
      UI.showHandoff(ev && ev.detail);
    });

    // 新对话
    window.addEventListener('xiaole:new-session', function () {
      UI.clearMessages();
      renderWelcome();
      UI.setLocked(false);
    });
  }

  /* ================= 上下文超限：带去网页版 ================= */

  function encodeHandoff(messages) {
    var trimmed = (messages || [])
      .filter(function (m) { return m && (m.role === 'user' || m.role === 'assistant'); })
      .slice(-24)
      .map(function (m) {
        return { role: m.role, content: String(m.content || '').slice(0, 4000) };
      });
    var json = JSON.stringify(trimmed);
    if (json.length > 60000) json = JSON.stringify(trimmed.slice(-8));
    try {
      return btoa(unescape(encodeURIComponent(json)));
    } catch (e) {
      return '';
    }
  }

  UI.showHandoff = function (detail) {
    UI.showTip(C.text.limitTip, true);
    var tipEl = document.getElementById('xl-tip');
    if (!tipEl) return;

    var payload = encodeHandoff(detail && detail.messages);
    var url = 'https://xiaole.leleleling.site/index.html' + (payload ? '#h=' + payload : '');

    var link = document.createElement('a');
    link.className = 'xl-handoff';
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.textContent = C.text.gotoPage;
    tipEl.appendChild(link);
  };

  // 聊天框贴着角色头顶上方，避免压住她的脸（宿主 size 不同也能自适应）
  function positionBubble() {
    if (!bubble) return;
    var chEl = NS.character && NS.character.el && NS.character.el();
    if (!chEl) return;
    var r = chEl.getBoundingClientRect();
    if (!r.height) return;
    var b = Math.round(window.innerHeight - r.top + 8);
    bubble.style.bottom = b + 'px';
    bubble.style.maxHeight = Math.max(240, window.innerHeight - b - 14) + 'px';
  }

  /* ================= 预设问题（纯前端） ================= */

  function convIsEmpty() {
    var conv = U.convs.current && U.convs.current();
    if (!conv) return true;
    return !(conv.messages && conv.messages.length);
  }

  function buildSuggestions() {
    var cfg = C.suggestions || {};
    if (!suggestEl) return;
    var items = cfg.items || [];
    if (!cfg.enabled || !items.length) {
      suggestEl.innerHTML = '';
      suggestEl.style.display = 'none';
      return;
    }
    var html = '<div class="xl-suggest-title">' + (cfg.title || '') + '</div><div class="xl-suggest-list">';
    items.forEach(function (t) {
      html += '<button class="xl-suggest-item" type="button" data-text="' +
        String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') + '">' + t + '</button>';
    });
    html += '</div>';
    suggestEl.innerHTML = html;
  }

  UI.refreshSuggest = function () {
    if (!suggestEl) return;
    var cfg = C.suggestions || {};
    var show = !!cfg.enabled && !!(cfg.items || []).length;
    if (show && cfg.onlyEmptyConv !== false && !convIsEmpty()) show = false;
    suggestEl.classList.toggle('is-on', show);
    suggestEl.style.display = show ? '' : 'none';
  };

  /* ================= 闲时自言自语：30–90 秒随机一句小云朵 ================= */

  function buildSayBubble() {
    sayEl = U.el('div', 'xl-say');
    sayEl.id = 'xl-say';
    sayEl.innerHTML = '<span class="xl-say-text"></span>';
    sayEl.addEventListener('click', function (e) {
      e.stopPropagation();
      hideSay();
      UI.open();
    });
    document.body.appendChild(sayEl);
  }

  UI.touch = function () {
    lastInteract = Date.now();
  };

  function pickLine() {
    var cfg = C.idleTalk || {};
    var lines = cfg.lines || [];
    if (!lines.length) return '';
    if (!sayQueue.length) {
      sayQueue = lines.slice();
      for (var i = sayQueue.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = sayQueue[i]; sayQueue[i] = sayQueue[j]; sayQueue[j] = t;
      }
    }
    return sayQueue.pop();
  }

  function positionSay() {
    if (!sayEl) return;
    var chEl = NS.character && NS.character.el && NS.character.el();
    if (!chEl) return;
    var r = chEl.getBoundingClientRect();
    if (!r.width) return;
    var isLeft = (C.character && C.character.anchor) === 'left';
    sayEl.style.top = Math.max(8, r.top - sayEl.offsetHeight - 10) + 'px';
    if (isLeft) {
      sayEl.style.left = Math.max(8, r.left + r.width * 0.5) + 'px';
      sayEl.style.right = 'auto';
    } else {
      sayEl.style.right = Math.max(8, window.innerWidth - (r.left + r.width * 0.9)) + 'px';
      sayEl.style.left = 'auto';
    }
  }

  function hideSay() {
    if (sayTimer) { clearTimeout(sayTimer); sayTimer = null; }
    if (sayEl) {
      sayEl.classList.remove('is-on');
      if (NS.character && NS.character.isHidden && NS.character.isHidden()) return;
    }
  }

  function showSay() {
    var cfg = C.idleTalk || {};
    if (!cfg.enabled || !sayEl) return;
    if (open || document.hidden) return;
    if (NS.character && NS.character.isHidden && NS.character.isHidden()) return;
    var gap = (cfg.minIdle === 0) ? 0 : (cfg.minIdle || 12000);
    if (Date.now() - (lastInteract || 0) < gap) return;
    var text = pickLine();
    if (!text) return;
    sayEl.querySelector('.xl-say-text').textContent = text;
    sayEl.style.display = 'block';
    positionSay();
    // 强制一次回流，让过渡生效
    void sayEl.offsetWidth;
    sayEl.classList.add('is-on');
    if (NS.character && NS.character.react) NS.character.react('happy');
    if (sayTimer) clearTimeout(sayTimer);
    sayTimer = setTimeout(hideSay, cfg.duration || 6500);
  }

  function scheduleSay() {
    var cfg = C.idleTalk || {};
    if (!cfg.enabled) return;
    if (sayNextTimer) clearTimeout(sayNextTimer);
    var min = cfg.minGap || 30000;
    var max = cfg.maxGap || 90000;
    var wait = min + Math.random() * Math.max(0, max - min);
    sayNextTimer = setTimeout(function () {
      showSay();
      scheduleSay();
    }, wait);
  }

  UI.sayNow = function (text) {
    if (!sayEl) buildSayBubble();
    var cfg = C.idleTalk || {};
    if (text) {
      sayEl.querySelector('.xl-say-text').textContent = text;
    } else if (!sayEl.querySelector('.xl-say-text').textContent) {
      sayEl.querySelector('.xl-say-text').textContent = pickLine();
    }
    sayEl.style.display = 'block';
    positionSay();
    void sayEl.offsetWidth;
    sayEl.classList.add('is-on');
    if (sayTimer) clearTimeout(sayTimer);
    sayTimer = setTimeout(hideSay, cfg.duration || 6500);
    return true;
  };

  UI.startIdleTalk = function () {
    var cfg = C.idleTalk || {};
    if (!cfg.enabled) return;
    buildSayBubble();
    lastInteract = Date.now();
    scheduleSay();
    if (window.Xiaole && window.Xiaole.config && window.Xiaole.config.debugSay) {
      setTimeout(function () { showSay(); }, 800);
    }
  };

  UI.hideSay = hideSay;

  /* ================= 开合 ================= */

  UI.open = function () {
    if (NS.character && NS.character.react) NS.character.react('happy');
    if (UI.hideSay) UI.hideSay();
    if (UI.touch) UI.touch();
    if (UI.refreshSuggest) UI.refreshSuggest();
    positionBubble();
    if (open) return;
    // 第一次打开聊天时顺手挥个手（有挥手素材时才会生效）
    if (NS.character && NS.character.wave && Math.random() < 0.7) {
      setTimeout(function () { NS.character.wave(); }, 280);
    }
    // 打开时消息列表为空，补一句本地欢迎语（不进上下文、不请求后端）
    if (listEl && !listEl.innerHTML.trim()) renderWelcome();
    open = true;
    bubble.classList.add('xl-open');
    U.sound.play('open');
    setTimeout(function () {
      if (inputEl) inputEl.focus();
      scrollToBottom();
    }, 180);
    U.emit('open');
  };

  UI.close = function () {
    if (!open) return;
    open = false;
    if (NS.perceive) NS.perceive.clear();
    bubble.classList.remove('xl-open');
    U.sound.play('close');
    U.emit('close');
  };

  UI.toggle = function () {
    if (open) UI.close();
    else UI.open();
    return open;
  };

  UI.isOpen = function () {
    return open;
  };

  /* ================= 消息渲染 ================= */

  function scrollToBottom() {
    if (!listEl) return;
    listEl.scrollTop = listEl.scrollHeight;
  }

  UI.clearMessages = function () {
    if (typing && typing.timer) clearInterval(typing.timer);
    typing = null;
    if (listEl) listEl.innerHTML = '';
  };

  // 本地欢迎语（不进入上下文，不请求后端）
  function renderWelcome() {
    var text = C.welcome[Math.floor(Math.random() * C.welcome.length)];
    addMessage('assistant', text, { local: true, instant: true });
  }

  // 藏掉模型发来的生图指令，别让它露在气泡里
  function uiText(str) {
    return String(str || '')
      .replace(/\[\[draw[:：]([^\]]*)\]\]/gi, '')
      .replace(/\[\[draw[:：]?[^\]]*$/i, '')
      .replace(/\[\[point[:：]?[^\]]*\]\]/gi, '')
      .replace(/\[\[point[:：]?[^\]]*$/i, '')
      .replace(/\[\[kb[:：]?[^\]]*\]\]/gi, '')
      .replace(/\[\[mem[:：]?[^\]]*$/i, '')
      .replace(/\[\[mem[:：][^\]]*\]\]/gi, '')
      .replace(/\[\[call[:：]?[^\]]*$/i, '')
      .replace(/\[\[call[:：][^\]]*\]\]/gi, '')
      .replace(/\[\[kb[:：]?[^\]]*$/i, '')
      .replace(/\[\[read[:：][^\]]*\]\]/gi, '')
      .replace(/\[\[read[:：]?[^\]]*$/i, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function addMessage(role, text, opts) {
    opts = opts || {};
    var wrap = U.el('div', 'xl-msg xl-msg-' + role);
    var avatar = U.el('div', 'xl-avatar', role === 'user' ? T('common.you') : '<span>' + T('common.assistant').charAt(0) + '</span>');
    var body = U.el('div', 'xl-msg-body');
    var content = U.el('div', 'xl-msg-text');

    // 思考过程：后端给了 reasoning 才出现
    var think = U.el('details', 'xl-think');
    think.innerHTML = '<summary>' + T('common.think') + '</summary><div class="xl-think-body"></div>';
    think.style.display = 'none';
    var thinkBody = think.querySelector('.xl-think-body');
    var thinkText = '';
    function pushThink(piece) {
      if (!piece) return;
      thinkText += piece;
      thinkBody.textContent = thinkText;
      think.style.display = '';
      think.open = true;
      scrollToBottom();
    }
    function sealThink() {
      if (!thinkText) return;
      think.open = false;
      think.querySelector('summary').textContent = T('common.thinkDone');
    }

    if (opts.instant) {
      content.innerHTML = U.toHtml(uiText(text));
    }

    body.appendChild(think);
    body.appendChild(content);
    wrap.appendChild(avatar);
    wrap.appendChild(body);
    listEl.appendChild(wrap);
    scrollToBottom();

    if (opts.instant) {
      return { wrap: wrap, content: content, pushThink: function () {}, finish: function () {} };
    }

    // 打字机：先建一个空节点，流式追加
    var queue = '';
    var printed = '';
    var finished = false;
    var cursor = U.el('span', 'xl-cursor');
    content.appendChild(cursor);

    var speed = Math.max(1, C.chat.typeSpeed || 3);
    var interval = Math.round(1000 / speed);

    var self = null;
    var timer = setInterval(function () {
      if (queue.length > 0) {
        var take = 1;
        printed += queue.slice(0, take);
        queue = queue.slice(take);
        content.innerHTML = U.toHtml(uiText(printed)) + '<span class="xl-cursor"></span>';
        scrollToBottom();
      } else if (finished) {
        clearInterval(timer);
        if (typing === self) typing = null;
        content.innerHTML = U.toHtml(uiText(printed));
        sealThink();
        scrollToBottom();
      }
    }, interval);
    self = { el: content, cursor: cursor, timer: timer };
    typing = self;

    return {
      wrap: wrap,
      content: content,
      pushThink: pushThink,
      push: function (piece) {
        queue += piece;
      },
      finish: function () {
        finished = true;
      },
      isDone: function () {
        return finished && !queue.length;
      }
    };
  }

  function showLoading() {
    var wrap = U.el('div', 'xl-msg xl-msg-assistant xl-loading');
    wrap.innerHTML =
      '<div class="xl-avatar"><span>' + T('common.assistant').charAt(0) + '</span></div>' +
      '<div class="xl-msg-body"><div class="xl-msg-text">' +
      '<span class="xl-spinner"><i></i></span>' +
      '</div></div>';
    listEl.appendChild(wrap);
    scrollToBottom();
    return wrap;
  }

  /* ================= 提示条 ================= */

  // 首次使用提示一次：数据只在本地
  UI.localNotice = function () {
    try {
      if (localStorage.getItem('lelele-xiaole-local-notice')) return;
      localStorage.setItem('lelele-xiaole-local-notice', '1');
      var t = C.text.localNotice;
      if (t) UI.showTip(t, true);
    } catch (e) {}
  };

  UI.showTip = function (text, sticky) {
    if (!tipEl) return;
    tipEl.textContent = text;
    tipEl.classList.add('xl-show');
    if (!sticky) {
      setTimeout(function () {
        tipEl.classList.remove('xl-show');
      }, 3000);
    }
  };

  UI.hideTip = function () {
    if (tipEl) tipEl.classList.remove('xl-show');
  };

  /* ================= 锁定输入（上下文满）================= */

  UI.setLocked = function (locked) {
    if (!inputEl) return;
    inputEl.disabled = locked;
    sendBtn.disabled = locked;
    if (locked) {
      inputEl.classList.add('xl-locked');
      UI.showTip(C.text.limitTip, true);
    } else {
      inputEl.classList.remove('xl-locked');
      UI.hideTip();
    }
  };

  /* ================= 生图面板 ================= */

  function syncImageCount() {
    if (!imageCountEl || !NS.image) return;
    var n = NS.image.remaining();
    imageCountEl.textContent = n > 0 ? T('page.imgRemaining', { n: n }) : T('page.imgNone');
    if (imageGenBtn) imageGenBtn.disabled = n <= 0;
  }

  UI.toggleImagePanel = function (force) {
    if (!imagePanel) return;
    var show =
      force === undefined ? !imagePanel.classList.contains('xl-show') : !!force;
    if (show) imagePanel.classList.add('xl-show');
    else imagePanel.classList.remove('xl-show');
    if (show) {
      syncImageCount();
      setTimeout(function () {
        if (imagePromptEl) imagePromptEl.focus();
      }, 200);
    }
  };

  /* ---- 大图弹窗（与网页版同款）---- */
  var lb = null;

  function showLightbox(src, dl) {
    if (!lb) {
      lb = U.el('div', 'xlp-lightbox');
      lb.innerHTML =
        '<div class="xlp-lightbox-mask"></div>' +
        '<div class="xlp-lightbox-body"><img alt="' + T('page.imgToggle') + '" />' +
        '<div class="xlp-lightbox-bar">' +
        '<a class="xlp-lightbox-dl" download="xiaole.png">' + T('common.saveImage') + '</a>' +
        '<button class="xlp-lightbox-close">' + T('common.close') + '</button></div></div>';
      document.body.appendChild(lb);
      lb.querySelector('.xlp-lightbox-mask').addEventListener('click', function () {
        lb.classList.remove('on');
      });
      lb.querySelector('.xlp-lightbox-close').addEventListener('click', function () {
        lb.classList.remove('on');
      });
    }
    lb.querySelector('img').src = src;
    lb.querySelector('.xlp-lightbox-dl').href = dl || src;
    lb.classList.add('on');
  }

  function bindListClick() {
    listEl.addEventListener('click', function (e) {
      var img = e.target.closest ? e.target.closest('.xl-msg-image img') : null;
      if (img) {
        var body = img.closest('.xl-msg-image');
        var dl = body && body.querySelector('.xl-img-download');
        showLightbox(img.src, dl ? dl.href : img.src);
        return;
      }
      var fileLink = e.target.closest ? e.target.closest('a.xl-file') : null;
      if (fileLink) {
        e.preventDefault();
        U.downloadUrl(fileLink.getAttribute('href'), fileLink.textContent.replace(T('common.download'), '').trim());
        return;
      }

      var copyBtn = e.target.closest ? e.target.closest('.xl-copy') : null;
      if (copyBtn) {
        var block = copyBtn.closest('.xl-code-block');
        var codeEl = block && block.querySelector('.xl-code');
        if (codeEl) {
          try {
            navigator.clipboard.writeText(codeEl.textContent || '');
            copyBtn.textContent = T('common.copied');
            setTimeout(function () { copyBtn.textContent = T('common.copy'); }, 1200);
          } catch (err) {}
        }
        return;
      }

      // 图片卡片：复制分享链接（share-pic.html?img=）
      var linkBtn = e.target.closest ? e.target.closest('.xl-img-copy-link') : null;
      if (linkBtn) {
        var src = linkBtn.getAttribute('data-url') || linkBtn.getAttribute('data-src') || '';
        var shareUrl = 'https://xiaole.leleleling.site/share-pic.html?img=' + encodeURIComponent(src);
        navigator.clipboard.writeText(shareUrl).then(function () {
          linkBtn.textContent = T('common.copied');
          setTimeout(function () { linkBtn.textContent = T('common.copyLink'); }, 1200);
        }).catch(function () {});
        return;
      }

      // 图片卡片：复制图片本身（canvas → ClipboardItem，失败则回退复制链接）
      var imgBtn = e.target.closest ? e.target.closest('.xl-img-copy-img') : null;
      if (imgBtn) {
        var imgSrc = imgBtn.getAttribute('data-src') || '';
        copyImageToClipboard(imgSrc, function (ok) {
          imgBtn.textContent = ok ? T('common.copied') : T('common.copyFail');
          setTimeout(function () { imgBtn.textContent = T('common.copyImage'); }, 1400);
        });
        return;
      }
    });
  }

  // canvas 画图 → 剪贴板；跨域图会污染画布，此时回退复制分享链接
  function copyImageToClipboard(src, done) {
    if (!src || !navigator.clipboard || !window.ClipboardItem) { done(false); return; }
    var im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = function () {
      try {
        var c = document.createElement('canvas');
        c.width = im.naturalWidth; c.height = im.naturalHeight;
        c.getContext('2d').drawImage(im, 0, 0);
        c.toBlob(function (blob) {
          if (!blob) { done(false); return; }
          try {
            navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(
              function () { done(true); },
              function () { done(false); }
            );
          } catch (e) { done(false); }
        }, 'image/png');
      } catch (e) { done(false); }
    };
    im.onerror = function () { done(false); };
    im.src = src;
  }

  function addImageMessage(res, prompt) {
    var display = res.display || res.url || '';
    var save = res.save || res.url || display;
    var overlay = res.mode === 'overlay';
    var wrap = U.el('div', 'xl-msg xl-msg-assistant');
    wrap.innerHTML =
      '<div class="xl-avatar"><span>' + T('common.assistant').charAt(0) + '</span></div>' +
      '<div class="xl-msg-body xl-msg-image">' +
      '<span class="xl-img-wrap">' +
      '<img src="' + display + '" alt="' + T('page.imgToggle') + '" />' +
      (overlay ? '<span class="xl-img-wm">' + C.image.watermark.text + '</span>' : '') +
      '</span>' +
      (prompt ? '<span class="xl-img-cap">' + T('page.imgCaption', { prompt: U.escape(prompt) }) + '</span>' : '') +
      '<button class="xl-img-retry" type="button">' + T('page.regen') + '</button>' +
      '<button class="xl-img-copy-img" type="button" data-src="' + U.escape(display) + '">' + T('common.copyImage') + '</button>' +
      '<button class="xl-img-copy-link" type="button" data-url="' + U.escape(res.url || display) + '">' + T('common.copyLink') + '</button>' +
      '<a class="xl-img-download" href="' + save + '" download="xiaole.png">' + T('common.saveImage') + '</a>' +
      '</div>';
    var retryEl = wrap.querySelector('.xl-img-retry');
    if (retryEl) {
      if (!prompt) retryEl.style.display = 'none';
      retryEl.addEventListener('click', function () { if (prompt) submitImage(prompt); });
    }
    listEl.appendChild(wrap);
    scrollToBottom();

    // 水印版稍后替换
    if (res && res.ready) {
      res.ready.then(function (r) {
        if (!r || !r.display) return;
        var img = wrap.querySelector('.xl-msg-image img');
        if (img) img.src = r.display;
        var dl = wrap.querySelector('.xl-img-download');
        if (dl) dl.href = r.save || r.display;
        var wm = wrap.querySelector('.xl-img-wm');
        if (wm) wm.parentNode.removeChild(wm);
      });
    }
  }

  function submitImage(promptArg, opts) {
    if (!NS.image) return;
    opts = opts || {};
    var prompt = String(promptArg || (imagePromptEl.value || '')).trim();
    if (!prompt) {
      UI.showTip(T('ui.scratch'));
      return;
    }
    if (!NS.image.canGenerate()) {
      UI.showTip(C.text.imageLimitTip, true);
      syncImageCount();
      return;
    }

    imageGenBtn.disabled = true;
    imageGenBtn.textContent = T('common.generating');
    if (!opts.quiet) addMessage('user', T('page.drawOne', { prompt: prompt }), { instant: true });

    // 记住发起的会话，生成回来时别串到别的对话
    var convId = U.convs.currentId();
    function stillHere() { return U.convs.currentId() === convId; }
    var loading = showLoading();

    NS.image
      .generate({ prompt: prompt })
      .then(function (res) {
        if (loading && loading.parentNode) loading.parentNode.removeChild(loading);
        if (stillHere()) addImageMessage(res, prompt);
        U.convs.append({
          role: 'assistant',
          type: 'image',
          imgId: res.id,
          url: res.url,
          prompt: prompt,
          content: (I18N && I18N.en ? '(generated image: ' : '（生成了图片：') + prompt + (I18N && I18N.en ? ')' : '）')
        }, convId);
        imageGenBtn.disabled = false;
        imageGenBtn.textContent = T('common.generate');
        imagePromptEl.value = '';
        syncImageCount();
        UI.hideTip();
      })
      .catch(function (err) {
        if (loading && loading.parentNode) loading.parentNode.removeChild(loading);
        if (stillHere()) addMessage('assistant', (err && err.message) || C.text.errorMsg, { instant: true });
        imageGenBtn.disabled = false;
        imageGenBtn.textContent = T('common.generate');
        syncImageCount();
      });
  }

  /* ================= 图片附件（截图提问） ================= */

  function renderAttach() {
    if (!attachEl) return;
    attachEl.innerHTML = pendingImgs.map(function (src, i) {
      return '<div class="xl-attach-item"><img src="' + src + '" alt="" />' +
        '<b class="xl-attach-del" data-i="' + i + '">×</b></div>';
    }).join('');
    attachEl.style.display = pendingImgs.length ? '' : 'none';
  }

  function addImage(file) {
    if (pendingImgs.length >= 2) { UI.showTip(T('page.maxImages')); return; }
    U.imageToDataUrl(file, 1024).then(function (url) {
      pendingImgs.push(url);
      renderAttach();
    }).catch(function () { UI.showTip(T('page.badImage')); });
  }

  function takePasted(e) {
    var items = (e.clipboardData && e.clipboardData.items) || [];
    for (var i = 0; i < items.length; i++) {
      if (items[i].type && items[i].type.indexOf('image/') === 0) {
        var f = items[i].getAsFile();
        if (f) { addImage(f); e.preventDefault(); }
        return;
      }
    }
  }

  function bindAttach() {
    var btn = document.getElementById('xl-attach-btn');
    var file = document.getElementById('xl-attach-file');
    if (btn) btn.addEventListener('click', function () { file.click(); });
    if (file) file.addEventListener('change', function () {
      if (file.files && file.files[0]) addImage(file.files[0]);
      file.value = '';
    });
    if (attachEl) attachEl.addEventListener('click', function (e) {
      var d = e.target.closest && e.target.closest('.xl-attach-del');
      if (!d) return;
      pendingImgs.splice(Number(d.getAttribute('data-i')), 1);
      renderAttach();
    });
    if (bubble) bubble.addEventListener('paste', takePasted);
    renderAttach();
  }

  /* ================= 按需读站点文档（只读，不弹确认） ================= */

  /**
   * 模型写了 [[read:game 30]] 这类标记：SDK 取回数据后原地把答案续上。
   * 最多读轮数由 SDK 的 site.maxRounds 控制（默认 2），防止无限循环。
   */
  function continueWithDocs(reads, convId, question, round) {
    if (!NS.site || !NS.site.buildContext) return false;
    var max = NS.site.remaining ? NS.site.remaining() : 2;
    if (round >= max) return false;

    var bubble = null;
    NS.site.buildContext(reads).then(function (ctx) {
      if (!ctx) return;
      bubble = addMessage('assistant', '', {});
      Chat.send('', {
        noUserMessage: true,
        context: ctx,
        onReasoning: function (piece) {
          if (bubble) bubble.pushThink(piece);
        },
        onDelta: function (piece, done) {
          if (!bubble) bubble = addMessage('assistant', '', {});
          if (piece) bubble.push(piece);
          if (done) bubble.finish();
        },
        onDone: function (full) {
          if (bubble) bubble.finish();
          var parsed = NS.site.parse(full || '');
          var clean = U.scrub(parsed.text || '');
          if (clean) {
            U.convs.append({ role: 'assistant', content: clean, type: 'text' }, convId);
            if (NS.character && NS.character.react) NS.character.react('happy');
          }
          if (parsed.reads.length && continueWithDocs(parsed.reads, convId, question, round + 1)) return;
          UI.hideTip();
        },
        onError: function () {
          if (bubble) bubble.finish();
          UI.hideTip();
        }
      });
    });
    return true;
  }

  /* ================= 发送 ================= */

  function submit() {
    if (Chat.session.busy) return;
    var text = (inputEl.value || '').trim();
    if (!text && !pendingImgs.length) return;
    var imgs = pendingImgs.slice(0, 2);
    if (!text) text = T('page.lookAtImage');

    // 快捷指令：/总结 /翻译 /画图 /帮助
    if (NS.commands && text.charAt(0) === '/') {
      var cmd = NS.commands.parse(text);
      if (cmd.kind === 'help') {
        var helpTxt = NS.commands.help();
        addMessage('assistant', helpTxt, { instant: true });
        U.convs.append({ role: 'assistant', content: helpTxt, type: 'text' }, U.convs.currentId());
        return;
      }
      if (cmd.kind === 'image') {
        inputEl.value = '';
        submitImage(cmd.prompt, { quiet: false });
        return;
      }
      text = cmd.text;
    }

    inputEl.value = '';
    pendingImgs = [];
    renderAttach();
    UI.toggleImagePanel(false);
    if (inputEl) inputEl.focus();
    if (NS.character && NS.character.react) NS.character.react('happy');
    addMessage('user', text, { instant: true });
    var sendConvId = U.convs.currentId();
    U.convs.append({ role: 'user', content: text, type: 'text' }, sendConvId);

    if (UI.refreshSuggest) UI.refreshSuggest();

    if (NS.perceive) NS.perceive.clear();

    var loading = showLoading();
    var assistant = null;

    var ctxParts = [];
    var pctx = NS.perceive ? NS.perceive.context(text) : '';
    if (pctx) ctxParts.push(pctx);
    // 当前页面 + 可读文档清单（很短，不含正文）
    if (NS.site && NS.site.context) {
      var sctx = NS.site.context();
      if (sctx) ctxParts.push(sctx);
    }

    var go = function (kbCtx) {
    if (kbCtx) ctxParts.push(kbCtx);
    Chat.send(text, {
      context: ctxParts.join('\n\n'),
      images: imgs,
      onReasoning: function (piece) {
        if (loading && loading.parentNode) { loading.parentNode.removeChild(loading); loading = null; }
        if (!assistant) assistant = addMessage('assistant', '', {});
        assistant.pushThink(piece);
      },
      onDelta: function (piece, done) {
        if (loading && loading.parentNode) loading.parentNode.removeChild(loading);
        loading = null;

        if (!assistant) assistant = addMessage('assistant', '', {});
        if (piece) assistant.push(piece);
        if (done) assistant.finish();
      },
      onLimit: function (msg) {
        if (loading && loading.parentNode) loading.parentNode.removeChild(loading);
        loading = null;
        UI.setLocked(true);
        UI.showTip(msg, true);
      },
      onDone: function (full) {
        if (loading && loading.parentNode) loading.parentNode.removeChild(loading);
        loading = null;
        if (assistant) assistant.finish();
        var draw = U.extractDraw(full || '');
        var point = U.extractPoint(draw.text || '');
        draw.text = point.text;
        var kbs = U.extractKb(draw.text || '');
        draw.text = kbs.text;
        if (NS.kb) NS.kb.prefetch(kbs.ids);
        var siteReads = { text: draw.text, reads: [] };
        if (NS.site && NS.site.parse) {
          siteReads = NS.site.parse(draw.text);
          draw.text = siteReads.text;
        }
        var calls = NS.tools ? NS.tools.parse(draw.text) : { text: draw.text, calls: [] };
        draw.text = calls.text;
        var mem = NS.memory ? NS.memory.parse(draw.text) : { text: draw.text, saved: [] };
        draw.text = mem.text;
        draw.text = U.scrub(draw.text);
        if (mem.saved.length) {
          if (Chat.rebuildSystem) Chat.rebuildSystem();
          UI.showTip(T('ui.remembered', { v: mem.saved.join('；') }));
          U.emit('memory', { saved: mem.saved });
        }
        if (NS.perceive) NS.perceive.draw(point.ids);
        var hadReads = !!(siteReads && siteReads.reads && siteReads.reads.length);
        if (draw.text && !hadReads) U.convs.append({ role: 'assistant', content: draw.text, type: 'text' }, sendConvId);
        if (NS.character && NS.character.react) NS.character.react('happy');
        UI.autoTitle(sendConvId, text, draw.text);
        if (draw.prompts.length) submitImage(draw.prompts[0], { quiet: true });
        var srcIds = (kbs.ids || []).concat(NS.kb && NS.kb.lastExtra ? NS.kb.lastExtra() : []);
        if (srcIds.length && NS.kb && assistant) {
          var srcList = NS.kb.sourcesFor(srcIds);
          if (srcList.length) {
            var srcBox = U.el('div', 'xl-src');
            srcList.forEach(function (x) {
              var a = U.el('a', 'xl-src-item', U.escape(x.name) + ' ↗');
              a.href = x.site || '#';
              a.target = '_blank';
              a.rel = 'noopener';
              srcBox.appendChild(a);
            });
            assistant.wrap.querySelector('.xl-msg-body').appendChild(srcBox);
          }
        }

        if (NS.exportImage && assistant) {
          var act = U.el('div', 'xl-msg-act');
          var exBtn = U.el('button', 'xl-msg-export', T('ui.exportThis'));
          exBtn.type = 'button';
          exBtn.addEventListener('click', function () {
            if (!NS.exportImage.pair(text, draw.text)) UI.showTip(T('ui.exportFailed'));
          });
          act.appendChild(exBtn);
          assistant.wrap.querySelector('.xl-msg-body').appendChild(act);
        }

        if (calls.calls.length && NS.tools) {
          if (!assistant) assistant = addMessage('assistant', '', {});
          var host = assistant.wrap.querySelector('.xl-msg-body');
          calls.calls.forEach(function (c) { NS.tools.card(host, c); });
          scrollToBottom();
        }
        // 只读文档：自己取回来续答，不打扰用户
        if (siteReads.reads.length) {
          // 模型先猜了一段再来要资料：把这段藏掉，只留读取后的真实结果
          try {
            var lastMsg = listEl ? listEl.lastElementChild : null;
            if (lastMsg && lastMsg.style) lastMsg.style.display = 'none';
          } catch (e) {}
        }
        if (siteReads.reads.length && continueWithDocs(siteReads.reads, sendConvId, text, 0)) {
          return;
        }
        UI.hideTip();
      },
      onError: function () {
        if (loading && loading.parentNode) loading.parentNode.removeChild(loading);
        loading = null;
        addMessage('assistant', C.text.errorMsg, { instant: true });
      }
    });
    };
    if (NS.kb) NS.kb.context(text).then(go, function () { go(''); });
    else go('');
  }

  /* ================= 新对话 ================= */

  /** 由外部（划词提问等）带一句话进来：打开聊天并把文字放进输入框 */
  UI.prefill = function (text) {
    UI.open();
    var t = String(text || '').trim();
    if (!t) return;
    if (inputEl) {
      var prefix = T('quick.prefill');
      inputEl.value = prefix + t;
      inputEl.style.height = 'auto';
      inputEl.style.height = Math.min(inputEl.scrollHeight, 120) + 'px';
      setTimeout(function () { inputEl.focus(); }, 60);
    }
  };

  UI.newChat = function () {
    Chat.newSession();
    U.convs.create(T('page.convNew'), true);
    UI.clearMessages();
    renderWelcome();
    UI.setLocked(false);
    UI.hideTip();
    U.sound.play('open');
    UI.open();
    if (UI.refreshSuggest) UI.refreshSuggest();
  };

  /* ================= 多对话（与网页版共享同一份本地记录） ================= */

  function chatContextFromConv(conv) {
    Chat.newSession();
    (conv && conv.messages || []).forEach(function (m) {
      if (m.role === 'system' || !m.content) return;
      Chat.session.messages.push({ role: m.role, content: m.content });
    });
  }

  UI.restoreConv = function () {
    // 切会话时如果还在回答，先中断，避免串到新会话
    if (NS.chat && NS.chat.session && NS.chat.session.busy) {
      var prevId = U.convs.currentId();
      NS.chat.abort({
        onStop: function (partial) {
          var text = U.extractDraw(partial).text;
          if (text) U.convs.append({ role: 'assistant', content: text + '\n\n' + T('common.interrupted'), type: 'text' }, prevId);
        }
      });
    }
    var conv = U.convs.current();
    if (!conv) conv = U.convs.create(T('page.convNew'), true);
    chatContextFromConv(conv);
    UI.clearMessages();

    if (UI.refreshSuggest) UI.refreshSuggest();
    var msgs = (conv.messages || []).slice();
    if (!msgs.length) {
      renderWelcome();
      return;
    }

    // 顺序渲染：图片要等 IDB 取回来，避免图片插到文字后面
    var i = 0;
    (function next() {
      if (i >= msgs.length) return;
      var m = msgs[i++];

      if (m.type === 'image' && m.url) {
        var fallback = { id: m.imgId, url: m.url, display: m.url, save: m.url, mode: 'overlay' };
        if (NS.image && NS.image.restore && m.imgId) {
          NS.image
            .restore(m.imgId, m.url)
            .then(function (res) { addImageMessage(res && res.display ? res : fallback); next(); })
            .catch(function () { addImageMessage(fallback); next(); });
        } else {
          addImageMessage(fallback);
          next();
        }
      } else if (m.role && m.content) {
        addMessage(m.role, m.content, { instant: true });
        next();
      } else {
        next();
      }
    })();
  };

  /** 第一次问答结束后，让 AI 总结一次对话名（之后不再总结） */
  UI.autoTitle = function (convId, userText, replyText) {
    if (!NS.chat || typeof NS.chat.title !== 'function') return;
    var conv = convId ? U.convs.get(convId) : U.convs.current();
    if (!conv || !conv.needTitle || conv.autoTitled) return;
    NS.chat.title(userText, replyText).then(function (t) {
      if (!t) return;
      var now = U.convs.get(convId || (conv && conv.id));
      if (!now || now.autoTitled) return; // 用户已经手动改过名，不覆盖
      U.convs.rename(now.id, t);
      UI.renderHistoryPanel();
      if (typeof UI.onTitle === 'function') UI.onTitle(now.id, t);
    });
  };

  function historyHTML() {
    var convs = U.convs.all();
    var cur = U.convs.currentId();
    if (!convs.length) return '<div class="xl-history-empty">' + C.text.convEmpty + '</div>';
    return convs.map(function (c) {
      return '<div class="xl-history-item' + (c.id === cur ? ' on' : '') + '" data-id="' + c.id + '">' +
        '<span class="xl-history-title" title="' + T('page.titleHint') + '">' + U.escape(c.title || T('page.convNew')) + '</span>' +
        '<span class="xl-history-meta">' + U.timeText(c.updatedAt) + '</span>' +
        '</div>';
    }).join('');
  }

  UI.renderHistoryPanel = function () {
    var panel = document.getElementById('xl-history');
    if (panel) panel.innerHTML = historyHTML();
  };

  UI.openHistory = function () {
    var panel = document.getElementById('xl-history');
    if (panel) { panel.parentNode.removeChild(panel); return; }

    // 面板独立浮层：聊天框收起时也能看到，位置跟着角色/聊天框走
    panel = U.el('div', 'xl-history');
    panel.id = 'xl-history';
    panel.innerHTML = historyHTML();

    document.body.appendChild(panel);

    var isLeft = C.character.anchor === 'left';
    var size = Math.min(C.character.size || 160, 210);
    panel.style.width = '232px';
    if (isLeft) {
      panel.style.left = ((C.character.left || 24) + 8) + 'px';
    } else {
      panel.style.right = ((C.character.right || 24) + 8) + 'px';
    }
    panel.style.bottom = ((C.character.bottom || 24) + size - 40) + 'px';

    // 双击标题 → 就地改名（同 DeepSeek 侧栏）
    panel.addEventListener('dblclick', function (e) {
      var title = e.target.closest ? e.target.closest('.xl-history-title') : null;
      if (!title) return;
      var item = title.closest('.xl-history-item');
      if (!item || item.classList.contains('editing')) return;
      var id = item.getAttribute('data-id');
      item.classList.add('editing');
      var input = U.el('input', 'xl-history-input');
      input.type = 'text';
      input.maxLength = 24;
      input.value = U.convs.get(id) ? (U.convs.get(id).title || '') : title.textContent;
      title.style.display = 'none';
      item.appendChild(input);
      input.focus();
      input.select();
      var done = function (save) {
        if (!item.parentNode) return;
        var v = input.value;
        if (input.parentNode) input.parentNode.removeChild(input);
        title.style.display = '';
        item.classList.remove('editing');
        if (save && v && v.trim()) {
          U.convs.rename(id, v);
          UI.renderHistoryPanel();
          if (typeof UI.onTitle === 'function') UI.onTitle(id, v.trim());
        } else {
          UI.renderHistoryPanel();
        }
      };
      input.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') { ev.preventDefault(); done(true); }
        else if (ev.key === 'Escape') { ev.preventDefault(); done(false); }
      });
      input.addEventListener('blur', function () { done(true); });
      input.addEventListener('click', function (ev) { ev.stopPropagation(); });
      input.addEventListener('dblclick', function (ev) { ev.stopPropagation(); });
    });

    panel.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.xl-history-input')) return;
      var item = e.target.closest('.xl-history-item');
      if (!item || item.classList.contains('editing')) return;
      var conv = U.convs.switchTo(item.getAttribute('data-id'));
      if (!conv) return;
      chatContextFromConv(conv);
      UI.clearMessages();
      UI.restoreConv();
      if (panel.parentNode) panel.parentNode.removeChild(panel);
      UI.open(); // 保证点完就能看到内容
      if (typeof UI.onTitle === 'function') UI.onTitle(conv.id, conv.title);
    });
  };

  /* ================= 历史恢复 ================= */

  UI.restoreHistory = function () {
    // 历史统一由 UI.restoreConv（多对话存储）渲染，这里只同步上下文上限状态
    if (Chat.measure() >= C.chat.maxContextChars) {
      UI.setLocked(true);
    }
  };
})();
