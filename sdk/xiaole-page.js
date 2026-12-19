/*!
 * 小了 - 独立主页（xiaole.leleleling.site）
 * 多对话 + 本地历史 + 流式对话 + 内置生图（真水印 / 7 天缓存）
 */
(function () {
  'use strict';

  var NS = (window.Xiaole = window.Xiaole || {});
  var C = NS.config;
  var U = NS.utils;
  var Chat = NS.chat;
  var I18N = NS.i18n;
  var T = function (k, v) { return I18N ? I18N.t(k, v) : k; };

  var Page = (NS.page = {});

  var app, listEl, inputEl, sendBtn, imgPanel, imgInput, imgBtn, imgCount;
  var convListEl, overlayEl, titleEl;
  var revealedTimer = null;
  var drawingTips = T('page.drawing');

  /* ================= 界面 ================= */

  function build() {
    app = document.getElementById('xl-page');
    if (!app) {
      app = U.el('div', 'xlp');
      app.id = 'xl-page';
      document.body.appendChild(app);
    }

    app.innerHTML =
      '<div class="xlp-overlay" id="xlp-overlay"></div>' +
      '<aside class="xlp-side" id="xlp-side">' +
      '<div class="xlp-side-head">' +
      '<span class="xlp-side-brand">' + T('common.assistant') + '</span>' +
      '<button class="xlp-side-new" id="xlp-new">' + T('page.newConv') + '</button>' +
      '</div>' +
      '<div class="xlp-conv-list" id="xlp-conv-list"></div>' +
      '<a class="xlp-side-promo" id="xlp-promo-pages" href="https://pages.leleleling.site?ref=xiaole"' +
      ' target="_blank" rel="noopener">' + T('page.pagesPromo') + ' →</a>' +
      '<div class="xlp-side-foot">' + T('page.sidebarFoot') + '</div>' +
      '</aside>' +

      '<div class="xlp-main">' +
      '<header class="xlp-header">' +
      '<button class="xlp-menu" id="xlp-menu" title="' + T('common.menu') + '">☰</button>' +
      '<div class="xlp-brand">' +
      '<div class="xlp-avatar">' + T('common.assistant').charAt(0) + '</div>' +
      '<div class="xlp-title-wrap">' +
      '<h1 class="xlp-title" id="xlp-conv-title">' + T('common.assistant') + '</h1>' +
      '<p class="xlp-sub">' + T('page.subtitle') + '</p>' +
      '</div>' +
      '</div>' +
      '<div class="xlp-actions">' +
      '<button class="xlp-btn" id="xlp-export-top">' + T('page.exportImage') + '</button>' +
      '<button class="xlp-btn" id="xlp-mem-top">' + T('page.memory') + '</button>' +
      '<button class="xlp-btn" id="xlp-new-top">' + T('common.newChat') + '</button>' +
      '</div>' +
      '</header>' +
      '<main class="xlp-body"><div class="xlp-messages" id="xlp-messages"></div></main>' +
      '<footer class="xlp-footer">' +
      '<div class="xlp-img-panel" id="xlp-img-panel">' +
      '<textarea class="xlp-img-input" id="xlp-img-input" rows="2" placeholder="' + T('page.imgPlaceholder') + '"></textarea>' +
      '<div class="xlp-img-row">' +
      '<span class="xlp-img-count" id="xlp-img-count"></span>' +
      '<button class="xlp-img-cancel" id="xlp-img-cancel">' + T('common.cancel') + '</button>' +
      '<button class="xlp-img-gen" id="xlp-img-gen">' + T('page.imgToggle') + '</button>' +
      '</div>' +
      '</div>' +
      '<div class="xlp-suggest" id="xlp-suggest"></div>' +
      '<div class="xlp-attach" id="xlp-attach"></div>' +
      '<div class="xlp-input-row">' +
      '<input type="file" accept="image/*" id="xlp-attach-file" style="display:none" />' +
      '<button class="xlp-icon" id="xlp-img-toggle" title="' + T('page.imgToggle') + '">' + T('page.imgGlyph') + '</button>' +
      '<textarea class="xlp-input" id="xlp-input" rows="1" placeholder="' + C.text.placeholder + '"></textarea>' +
      '<button class="xlp-send" id="xlp-send">' + C.text.send + '</button>' +
      '</div>' +
      '<div class="xlp-tip" id="xlp-tip"></div>' +
      '</footer>' +
      '</div>';

    listEl = document.getElementById('xlp-messages');
    inputEl = document.getElementById('xlp-input');
    sendBtn = document.getElementById('xlp-send');
    imgPanel = document.getElementById('xlp-img-panel');
    imgInput = document.getElementById('xlp-img-input');
    imgBtn = document.getElementById('xlp-img-gen');
    imgCount = document.getElementById('xlp-img-count');
    convListEl = document.getElementById('xlp-conv-list');
    overlayEl = document.getElementById('xlp-overlay');
    titleEl = document.getElementById('xlp-conv-title');
  }

  function renderSuggest() {
    var el = document.getElementById('xlp-suggest');
    var cfg = C.suggestions || {};
    if (!el) return;
    var items = (cfg.items || []).slice();
    if (Page._ytOk && items.indexOf(T('yt.suggest')) < 0) items.unshift(T('yt.suggest'));
    if (!cfg.enabled || !items.length) { el.style.display = 'none'; return; }
    var html = '<div class="xlp-suggest-title">' + (cfg.title || '') + '</div><div class="xlp-suggest-list">';
    items.forEach(function (t) {
      html += '<button class="xlp-suggest-item" type="button" data-text="' +
        String(t).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;') + '">' + t + '</button>';
    });
    html += '</div>';
    el.innerHTML = html;
    el.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.xlp-suggest-item') : null;
      if (!btn) return;
      e.preventDefault();
      inputEl.value = btn.getAttribute('data-text') || btn.textContent;
      submit();
    });
    refreshSuggest();
  }

  function refreshSuggest() {
    var el = document.getElementById('xlp-suggest');
    var cfg = C.suggestions || {};
    if (!el) return;
    var conv = U.convs.current && U.convs.current();
    var empty = !(conv && conv.messages && conv.messages.length);
    var count = (cfg.items || []).length + (Page._ytOk ? 1 : 0);
    var show = !!cfg.enabled && count > 0 && (cfg.onlyEmptyConv === false || empty);
    el.classList.toggle('is-on', show);
    el.style.display = show ? 'block' : 'none';
  }

  function bind() {
    renderSuggest();
    if (titleEl) {
      titleEl.title = T('page.titleHint');
      titleEl.style.cursor = 'text';
      titleEl.addEventListener('dblclick', function () {
        var conv = U.convs.current();
        if (conv) renameInline(titleEl, conv.id);
      });
    }
    sendBtn.addEventListener('click', submit);

    var inputComposing = false;
    inputEl.addEventListener('compositionstart', function () { inputComposing = true; });
    inputEl.addEventListener('compositionend', function () { inputComposing = false; });
    inputEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !inputComposing) {
        e.preventDefault();
        submit();
      }
    });

    inputEl.addEventListener('input', function () {
      inputEl.style.height = 'auto';
      inputEl.style.height = Math.min(inputEl.scrollHeight, 120) + 'px';
    });

    document.getElementById('xlp-new').addEventListener('click', startNewConv);
    document.getElementById('xlp-new-top').addEventListener('click', startNewConv);
    document.getElementById('xlp-mem-top').addEventListener('click', function () {
      if (NS.memory) NS.memory.panel();
    });

    document.getElementById('xlp-menu').addEventListener('click', function () {
      app.classList.toggle('side-open');
    });
    overlayEl.addEventListener('click', function () {
      app.classList.remove('side-open');
    });

    document.getElementById('xlp-img-toggle').addEventListener('click', function () {
      setImgPanel(!imgPanel.classList.contains('on'));
    });
    document.getElementById('xlp-img-cancel').addEventListener('click', function () {
      setImgPanel(false);
    });
    imgBtn.addEventListener('click', submitImage);
    imgInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        submitImage();
      }
    });
  }

  /* ================= 会话列表 ================= */

  // 默认名（新对话 / New chat）跟着界面语言走，用户自己起的名字原样保留
  function convTitle(t) {
    var v = String(t || '').trim();
    if (!v || v === '新对话' || v === 'New chat') return T('page.convNew');
    return v;
  }

  function refreshConvList() {
    if (!convListEl) return;
    var convs = U.convs.all();
    var cur = U.convs.currentId();

    if (!convs.length) {
      convListEl.innerHTML = '<div class="xlp-conv-empty">' + T('page.sidebarEmpty') + '</div>';
      return;
    }

    convListEl.innerHTML = convs
      .map(function (c) {
        var active = c.id === cur ? ' active' : '';
        var count = (c.messages || []).length;
        return (
          '<div class="xlp-conv' + active + '" data-id="' + c.id + '">' +
          '<div class="xlp-conv-main">' +
          '<span class="xlp-conv-title">' + U.escape(convTitle(c.title)) + '</span>' +
          '<span class="xlp-conv-meta">' + U.timeText(c.updatedAt) + ' · ' + U.convCountText(count) + '</span>' +
          '</div>' +
          '<button class="xlp-conv-del" data-del="' + c.id + '" title="' + T('common.delete') + '">✕</button>' +
          '</div>'
        );
      })
      .join('');

    Array.prototype.forEach.call(convListEl.querySelectorAll('.xlp-conv'), function (row) {
      row.addEventListener('click', function (e) {
        if (e.target && e.target.getAttribute && e.target.getAttribute('data-del')) return;
        if (e.target && e.target.classList && e.target.classList.contains('xlp-rename-input')) return;
        if (e.target && e.target.closest && e.target.closest('.xlp-rename-input')) return;
        openConv(row.getAttribute('data-id'));
      });
      var t = row.querySelector('.xlp-conv-title');
      if (t) {
        t.addEventListener('dblclick', function (e) {
          e.stopPropagation();
          renameInline(t, row.getAttribute('data-id'));
        });
      }
    });

    Array.prototype.forEach.call(convListEl.querySelectorAll('.xlp-conv-del'), function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var id = btn.getAttribute('data-del');
        if (!id) return;
        var conv = U.convs.get(id);
        var hasMsg = conv && conv.messages && conv.messages.length;
        if (hasMsg && !window.confirm(T('page.deleteConfirm', { title: conv.title || T('page.convNew') }))) return;
        var next = U.convs.remove(id);
        if (next) openConv(next);
        else startNewConv();
      });
    });
  }

  function syncTitle(conv) {
    if (titleEl) titleEl.textContent = conv && conv.title && conv.title !== '新对话' ? conv.title : T('common.assistant');
  }

  /* ================= 对话改名（AI 总结 + 双击手改） ================= */

  function autoTitle(convId, userText, replyText) {
    var conv = convId ? U.convs.get(convId) : U.convs.current();
    if (!conv || !conv.needTitle || conv.autoTitled) return;
    if (typeof Chat.title !== 'function') return;
    Chat.title(userText, replyText).then(function (t) {
      if (!t) return;
      var now = U.convs.get(convId || (conv && conv.id));
      if (!now || now.autoTitled) return; // 用户改过名就不再覆盖
      U.convs.rename(now.id, t);
      refreshConvList();
      if (now.id === U.convs.currentId()) syncTitle(now);
    });
  }

  // 双击标题就地改名，回车保存、Esc 取消
  function renameInline(el, convId, done) {
    if (!el || el.getAttribute('data-editing') === '1') return;
    var original = el.textContent;
    el.setAttribute('data-editing', '1');
    var input = document.createElement('input');
    input.className = 'xlp-rename-input';
    input.type = 'text';
    input.maxLength = 24;
    input.value = U.convs.get(convId) ? (U.convs.get(convId).title || '') : original;
    el.style.display = 'none';
    el.parentNode.insertBefore(input, el.nextSibling);
    input.focus();
    input.select();
    var finish = function (save) {
      if (!input.parentNode) return;
      var v = input.value;
      input.parentNode.removeChild(input);
      el.style.display = '';
      el.removeAttribute('data-editing');
      if (save && v && v.trim()) {
        U.convs.rename(convId, v);
        refreshConvList();
        var cur = U.convs.current();
        if (cur && cur.id === convId) syncTitle(cur);
        if (done) done(v.trim());
      }
    };
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); finish(true); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    });
    input.addEventListener('blur', function () { finish(true); });
    input.addEventListener('click', function (e) { e.stopPropagation(); });
  }

  /* ================= 打开 / 新建会话 ================= */

  function openConv(id) {
    if (NS.perceive) NS.perceive.clear();
    // 正在回答时切会话：中断当前流，并把已说出的半截回答留在原会话里
    if (Chat.session.busy) {
      var prevId = U.convs.currentId();
      Chat.abort({
        onStop: function (partial) {
          var text = U.extractDraw(partial).text;
          if (text) {
            U.convs.append({ role: 'assistant', content: text + '\n\n' + T('common.interrupted'), type: 'text' }, prevId);
          }
        }
      });
    }
    var conv = U.convs.switchTo(id);
    if (!conv) return;
    setImgPanel(false);
    app.classList.remove('side-open');
    syncTitle(conv);
    renderConv(conv);
    refreshConvList();
    refreshSuggest();
  }

  function startNewConv() {
    setImgPanel(false);
    var conv = U.convs.create(T('page.convNew'));
    app.classList.remove('side-open');
    syncTitle(conv);
    clearMessages();
    welcome();
    Chat.newSession();
    refreshConvList();
  }

  /* ================= 消息渲染 ================= */

  // 流式/静态渲染时先把 [[draw:...]] 藏起来，收尾再真正去生图
  function displayText(str) {
    return String(str || '')
      .replace(/\[\[draw[:：]([^\]]*)\]\]/gi, '')
      .replace(/\[\[draw[:：]?[^\]]*$/i, '')
      .replace(/\[\[point[:：]?[^\]]*\]\]/gi, '')
      .replace(/\[\[point[:：]?[^\]]*$/i, '')
      .replace(/\[\[kb[:：]?[^\]]*\]\]/gi, '')
      .replace(/\[\[yt[:：]?[^\]]*\]\]/gi, '')
      .replace(/\[\[yt[:：]?[^\]]*$/i, '')
      .replace(/\[\[mem[:：]?[^\]]*$/i, '')
      .replace(/\[\[mem[:：][^\]]*\]\]/gi, '')
      .replace(/\[\[call[:：]?[^\]]*$/i, '')
      .replace(/\[\[call[:：][^\]]*\]\]/gi, '')
      .replace(/\[\[kb[:：]?[^\]]*$/i, '');
  }

  function scrollBottom() {
    if (listEl) listEl.scrollTop = listEl.scrollHeight;
  }

  function clearMessages() {
    if (typeof refreshSuggest === 'function') refreshSuggest();
    if (revealedTimer) {
      clearInterval(revealedTimer);
      revealedTimer = null;
    }
    listEl.innerHTML = '';
  }

  function renderConv(conv) {
    clearMessages();

    // 让聊天核心的上下文跟着当前会话走
    Chat.newSession();
    var msgs = (conv && conv.messages) || [];
    var hasContent = false;

    msgs.forEach(function (m) {
      if (m.type === 'image') {
        hasContent = true;
        renderImageCard({ id: m.imgId, url: m.url, display: m.url, save: m.url, mode: 'overlay' }, m.imgId, m.prompt);
      } else if (m.content) {
        hasContent = true;
        addMessage(m.role, m.content, { instant: true });
        Chat.session.messages.push({ role: m.role, content: m.content });
      }
    });

    if (!hasContent) welcome();
    scrollBottom();
  }

  function welcome() {
    var t = C.welcome[Math.floor(Math.random() * C.welcome.length)];
    addMessage('assistant', t, { instant: true, local: true });
  }

  /**
   * 生成一条消息节点。流式内容按 ~60 字/秒铺出来，收完立刻全量落地，
   * 不再逐字干等（旧版 3 字/秒正是"输出超级慢"的主因）。
   */
  function addMessage(role, text, opts) {
    opts = opts || {};
    var wrap = U.el('div', 'xlp-msg xlp-msg-' + role);
    wrap.innerHTML =
      '<div class="xlp-msg-avatar">' + (role === 'user' ? T('common.you') : T('common.assistant').charAt(0)) + '</div>' +
      '<div class="xlp-msg-body"><div class="xlp-msg-text"></div></div>';
    var content = wrap.querySelector('.xlp-msg-text');
    // 思考过程：后端给了 reasoning 才出现，没有就一直是隐藏的
    var think = U.el('details', 'xlp-think');
    think.innerHTML = '<summary>' + T('common.think') + '</summary><div class="xlp-think-body"></div>';
    think.style.display = 'none';
    content.parentNode.insertBefore(think, content);
    var thinkBody = think.querySelector('.xlp-think-body');
    var thinkText = '';

    function pushThink(piece) {
      if (!piece) return;
      thinkText += piece;
      thinkBody.textContent = thinkText;
      think.style.display = '';
      think.open = true;
      scrollBottom();
    }

    function sealThink() {
      if (!thinkText) return;
      think.open = false;
      think.querySelector('summary').textContent = T('common.thinkDone');
    }

    listEl.appendChild(wrap);
    scrollBottom();

    if (opts.instant) {
      content.innerHTML = U.toHtml(displayText(text));
      return { node: wrap, push: function () {}, pushThink: function () {}, finish: function () {} };
    }

    var shown = '';
    var pending = '';
    var done = false;
    content.innerHTML = '<span class="xlp-cursor"></span>';

    if (revealedTimer) {
      clearInterval(revealedTimer);
      revealedTimer = null;
    }

    var speed = Math.max(10, C.chat.typeSpeed || 45);
    var perTick = Math.max(1, Math.round(speed / 60));

    revealedTimer = setInterval(function () {
      if (pending.length) {
        shown += pending.slice(0, perTick);
        pending = pending.slice(perTick);
        content.innerHTML = U.toHtml(displayText(shown)) + '<span class="xlp-cursor"></span>';
        scrollBottom();
      } else if (done) {
        clearInterval(revealedTimer);
        revealedTimer = null;
        content.innerHTML = U.toHtml(displayText(shown || ''));
        scrollBottom();
      }
    }, 16);

    return {
      node: wrap,
      pushThink: pushThink,
      push: function (piece) {
        if (piece) pending += piece;
      },
      finish: function (finalText) {
        done = true;
        if (finalText && !shown && !pending) shown = finalText;
        // 收尾最多等 400ms，避免"字还在慢慢爬"
        setTimeout(function () {
          if (!shown && finalText) shown = finalText;
          if (pending) { shown += pending; pending = ''; }
          content.innerHTML = U.toHtml(displayText(shown));
          sealThink();
          if (revealedTimer) { clearInterval(revealedTimer); revealedTimer = null; }
          scrollBottom();
        }, 400);
      }
    };
  }

  function addLoading(kind) {
    var wrap = U.el('div', 'xlp-msg xlp-msg-assistant xlp-loading');
    if (kind === 'draw') {
      wrap.innerHTML =
        '<div class="xlp-msg-avatar">' + T('common.assistant').charAt(0) + '</div>' +
        '<div class="xlp-msg-body">' +
        '<div class="xlp-drawing">' +
        '<div class="xlp-sketch"><span></span><span></span><span></span><span></span><span></span></div>' +
        '<div class="xlp-drawing-text">' + drawingTips[0] + '</div>' +
        '</div>' +
        '</div>';
      var i = 1;
      var t = setInterval(function () {
        var el = wrap.querySelector('.xlp-drawing-text');
        if (!el) { clearInterval(t); return; }
        el.textContent = drawingTips[i % drawingTips.length];
        i++;
      }, 1800);
      wrap._tipTimer = t;
    } else {
      wrap.innerHTML =
        '<div class="xlp-msg-avatar">' + T('common.assistant').charAt(0) + '</div>' +
        '<div class="xlp-msg-body"><span class="xlp-spinner"></span></div>';
    }
    listEl.appendChild(wrap);
    scrollBottom();
    return wrap;
  }

  function removeNode(node) {
    if (node && node._tipTimer) clearInterval(node._tipTimer);
    if (node && node.parentNode) node.parentNode.removeChild(node);
  }

  // canvas 画图 → 剪贴板；跨域图污染画布时回调失败，由调用方降级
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

  function renderImageCard(res, imgId, prompt) {
    var wrap = U.el('div', 'xlp-msg xlp-msg-assistant');
    wrap.innerHTML =
      '<div class="xlp-msg-avatar">' + T('common.assistant').charAt(0) + '</div>' +
      '<div class="xlp-msg-body xlp-msg-image">' +
      '<span class="xlp-img-wrap"></span>' +
      '<span class="xlp-img-cap"></span>' +
      '<div class="xlp-img-bar"><a class="xlp-download" download="xiaole.png">' + T('common.saveImage') + '</a>' +
      '<button class="xlp-img-copy-link" type="button">' + T('common.copyLink') + '</button>' +
      '<button class="xlp-img-copy-img" type="button">' + T('common.copyImage') + '</button>' +
      '<button class="xlp-img-retry" type="button">' + T('page.regen') + '</button></div>' +
      '</div>';

    var box = wrap.querySelector('.xlp-img-wrap');
    var linkEl = wrap.querySelector('.xlp-download');
    var capEl = wrap.querySelector('.xlp-img-cap');
    if (capEl && prompt) capEl.textContent = T('page.imgCaption', { prompt: prompt });
    var retryEl = wrap.querySelector('.xlp-img-retry');
    if (retryEl) {
      if (!prompt) retryEl.style.display = 'none';
      var cooling = false;
      retryEl.addEventListener('click', function () {
        if (!prompt || cooling) return;
        // 冷却 8 秒，避免连点重复扣次数
        cooling = true;
        retryEl.disabled = true;
        var left = Math.round((C.image.retryCooldown || 8000) / 1000);
        retryEl.textContent = T('page.imgRetryIn', { n: left });
        var timer = setInterval(function () {
          left--;
          if (left <= 0) {
            clearInterval(timer);
            cooling = false;
            retryEl.disabled = false;
            retryEl.textContent = T('page.regen');
          } else {
            retryEl.textContent = T('page.imgRetryIn', { n: left });
          }
        }, 1000);
        generateOnDemand(prompt, false);
      });
    }

    function paint(r) {
      var overlay = r.mode === 'overlay';
      box.innerHTML =
        '<img src="' + (r.display || r.url) + '" alt="' + T('page.imgToggle') + '" data-orig="' + U.escape(r.url || '') + '" />' +
        (overlay ? '<span class="xlp-img-wm">' + C.image.watermark.text + '</span>' : '');
      linkEl.href = r.save || r.url;
      linkEl.setAttribute('download', 'xiaole-' + (r.id || 'img') + '.png');
      var im = box.querySelector('img');
      if (im) {
        im.onerror = function () {
          // 本地缓存过期时回远程地址试一次，再失败就明确告诉用户过期了
          if (this.dataset.orig && !this.dataset.tried) {
            this.dataset.tried = '1';
            this.src = this.dataset.orig;
            return;
          }
          box.innerHTML = '<div class="xlp-img-expired">' + C.text.imgExpired + '</div>';
        };
      }
    }

    if (imgId) {
      NS.image.restore(imgId, res.url).then(paint);
    } else {
      paint(res);
      // 水印版烤好后无缝替换（右键另存/下载都是带水印的真文件）
      if (res && res.ready) {
        res.ready.then(function (r) {
          if (r && r.display) paint(r);
        });
      }
    }

    listEl.appendChild(wrap);
    scrollBottom();
    return wrap;
  }

  /* ================= 本地数据卡 / 视频卡 ================= */

  function renderDataCard(info, convId) {
    if (!info || !info.ok) return;
    if (convId && U.convs.currentId() !== convId) return;
    var wrap = U.el('div', 'xlp-msg xlp-msg-assistant xlp-data-msg');
    var rows = (info.rows || []).map(function (r) {
      return '<div class="xlp-data-row"><span class="xlp-data-k">' + U.escape(r.k) + '</span>' +
        '<span class="xlp-data-v">' + U.escape(r.v) + '</span></div>';
    }).join('');
    wrap.innerHTML =
      '<div class="xlp-msg-avatar">' + T('common.assistant').charAt(0) + '</div>' +
      '<div class="xlp-msg-body"><div class="xlp-data">' +
      '<div class="xlp-data-head"><span class="xlp-data-title">' + U.escape(info.title || T('free.title')) + '</span>' +
      (info.site ? '<a class="xlp-data-src" target="_blank" rel="noopener" href="' + U.escape(info.site) + '">' +
        U.escape(info.siteName || T('free.cardOpen')) + ' ↗</a>' : '') +
      '</div>' + rows + '</div></div>';
    listEl.appendChild(wrap);
    scrollBottom();
  }

  function renderYtCard(id) {
    if (!id) return;
    var meta = (NS.freeapi && NS.freeapi._ytMeta) || {};
    // 只有缓存的正是这条视频时才用它的标题，否则先留空再按 id 补，避免张冠李戴
    var same = meta && meta.id === id;
    var wrap = U.el('div', 'xlp-msg xlp-msg-assistant xlp-yt-msg');
    wrap.innerHTML =
      '<div class="xlp-msg-avatar">' + T('common.assistant').charAt(0) + '</div>' +
      '<div class="xlp-msg-body"><div class="xlp-yt">' +
      '<button class="xlp-yt-poster" type="button" style="background-image:url(https://i.ytimg.com/vi/' + U.escape(id) + '/hqdefault.jpg)">' +
      '<span class="xlp-yt-play">▶</span></button>' +
      '<div class="xlp-yt-meta"><b>' + (same ? U.escape(meta.title || T('yt.fallbackTitle')) : '') + '</b>' +
      '<span>' + U.escape((same && meta.author) || T('yt.fallbackAuthor')) + '</span></div>' +
      '<div class="xlp-yt-bar"><a href="https://www.youtube.com/watch?v=' + U.escape(id) + '" target="_blank" rel="noopener">' +
      T('yt.watch') + ' ↗</a></div></div></div>';
    if (!same && NS.freeapi && NS.freeapi.probeVideo) {
      NS.freeapi.probeVideo(id).then(function (v) {
        var b = wrap.querySelector('.xlp-yt-meta b');
        if (v && v.title) {
          if (b) b.textContent = v.title;
          var a = wrap.querySelector('.xlp-yt-meta span');
          if (a && v.author) a.textContent = v.author;
          return;
        }
        // 取不到标题时，只有确定是那条 AI 视频才用兜底标题，别的视频宁可留空也不张冠李戴
        if (b && id === 'WlydXS5E8w0') b.textContent = T('yt.fallbackTitle');
      });
    }
    listEl.appendChild(wrap);
    var poster = wrap.querySelector('.xlp-yt-poster');
    if (poster) poster.addEventListener('click', function () {
      var iframe = document.createElement('iframe');
      iframe.className = 'xlp-yt-frame';
      iframe.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0';
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      iframe.allowFullscreen = true;
      iframe.setAttribute('frameborder', '0');
      poster.parentNode.insertBefore(iframe, poster.nextSibling);
      poster.style.display = 'none';
      scrollBottom();
      setTimeout(function () {
        tip(T('yt.blocked'));
      }, 6000);
    });
    scrollBottom();
  }

  function takeYt(text) {
    var ids = [];
    var out = String(text || '').replace(/\[\[yt[:：]([A-Za-z0-9_-]{6,20})\]\]/gi, function (m, id) { ids.push(id); return ''; });
    return { text: out, ids: ids };
  }

  /* ================= 提示 ================= */

  function tip(text, sticky) {
    var el = document.getElementById('xlp-tip');
    if (!el) return;
    el.textContent = text;
    el.classList.add('on');
    if (!sticky) {
      setTimeout(function () { el.classList.remove('on'); }, 3200);
    }
  }

  function hideTip() {
    var el = document.getElementById('xlp-tip');
    if (el) el.classList.remove('on');
  }

  // 从旧站 al.leleleling.site 跳来（?from=al）时，弹一次迁移提示，记住不再弹
  function maybeShowMigrateModal() {
    var from = '';
    try { from = new URLSearchParams(location.search).get('from') || ''; } catch (e) {}
    if (from !== 'al') return;
    try { if (localStorage.getItem('lelele-xiaole-al-migrate')) return; } catch (e) {}

    var mask = U.el('div', 'xlp-migrate-mask');
    var card = U.el('div', 'xlp-migrate-card');
    card.innerHTML =
      '<div class="xlp-migrate-title">' + T('page.migrateTitle') + '</div>' +
      '<div class="xlp-migrate-body">' + T('page.migrateBody') + '</div>' +
      '<button class="xlp-migrate-ok" type="button">' + T('page.migrateOk') + '</button>';
    mask.appendChild(card);
    document.body.appendChild(mask);

    var close = function () {
      mask.remove();
      try { localStorage.setItem('lelele-xiaole-al-migrate', '1'); } catch (e) {}
    };
    card.querySelector('.xlp-migrate-ok').addEventListener('click', close);
    mask.addEventListener('click', function (e) { if (e.target === mask) close(); });
  }

  function setLocked(locked) {
    inputEl.disabled = locked;
    sendBtn.disabled = locked;
    if (locked) tip(C.text.limitTip, true);
    else hideTip();
  }

  /* ================= 发送对话 ================= */

  var pendingImgs = [];
  var attachEl = null;

  function renderAttach() {
    if (!attachEl) return;
    attachEl.innerHTML = pendingImgs.map(function (src, i) {
      return '<div class="xlp-attach-item"><img src="' + src + '" alt="" /><b class="xlp-attach-del" data-i="' + i + '">×</b></div>';
    }).join('');
    attachEl.style.display = pendingImgs.length ? '' : 'none';
  }

  function addImage(file) {
    if (pendingImgs.length >= 2) { tip(T('page.maxImages')); return; }
    U.imageToDataUrl(file, 1024).then(function (url) {
      pendingImgs.push(url);
      renderAttach();
    }).catch(function () { tip(T('page.badImage')); });
  }

  function bindAttach() {
    attachEl = document.getElementById('xlp-attach');
    var btn = document.getElementById('xlp-attach-btn');
    var file = document.getElementById('xlp-attach-file');
    if (btn) btn.addEventListener('click', function () { file.click(); });
    if (file) file.addEventListener('change', function () {
      if (file.files && file.files[0]) addImage(file.files[0]);
      file.value = '';
    });
    if (attachEl) attachEl.addEventListener('click', function (e) {
      var d = e.target.closest && e.target.closest('.xlp-attach-del');
      if (!d) return;
      pendingImgs.splice(Number(d.getAttribute('data-i')), 1);
      renderAttach();
    });
    document.addEventListener('paste', function (e) {
      var items = (e.clipboardData && e.clipboardData.items) || [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].type && items[i].type.indexOf('image/') === 0) {
          var f = items[i].getAsFile();
          if (f) { addImage(f); e.preventDefault(); }
          return;
        }
      }
    });
    renderAttach();
  }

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
        // 帮助也当成一条正式回答留在对话里，关掉提示也不会丢
        inputEl.value = '';
        var helpTxt = NS.commands.help();
        addMessage('assistant', helpTxt, { instant: true });
        U.convs.append({ role: 'assistant', content: helpTxt, type: 'text' });
        scrollBottom();
        return;
      }
      if (cmd.kind === 'image') {
        inputEl.value = '';
        submitImage(cmd.prompt);
        return;
      }
      text = cmd.text;
    }

    inputEl.value = '';
    inputEl.style.height = 'auto';
    pendingImgs = [];
    renderAttach();
    setImgPanel(false);
    addMessage('user', text, { instant: true });
    if (inputEl) inputEl.focus();
    if (NS.character && NS.character.react) NS.character.react('happy');
    // 绑定发起会话，回答回来时不会串台
    var sendConvId = U.convs.currentId();
    U.convs.append({ role: 'user', content: text, type: 'text' }, sendConvId);
    refreshConvList();
    refreshSuggest();

    if (NS.perceive) NS.perceive.clear();

    var loading = addLoading('chat');
    var assistant = null;

    var ctxParts = [];
    var pctx = NS.perceive ? NS.perceive.context(text) : '';
    if (pctx) ctxParts.push(pctx);

    // 免注册公开数据：只在命中时才发请求，失败也不影响回答
    var freeIntent = NS.freeapi ? NS.freeapi.detect(text) : null;
    var freeP = freeIntent
      ? freeIntent.run().catch(function () { return null; })
      : Promise.resolve(null);

    // 了了了游实时榜单：analytics 已放行工作室域名，直接拉最新统计
    var rankOn = !!(NS.freeapi && NS.freeapi.detectGameRank && NS.freeapi.detectGameRank(text));
    var rankP = rankOn ? NS.freeapi.gameRanking().catch(function () { return null; }) : Promise.resolve(null);

    // 了了了科学：直接读官网公开数据，视频更新了立刻能看到，不靠知识库里的旧清单
    var sciOn = !!(NS.science && NS.science.detect && NS.science.detect(text));
    var sciP = sciOn ? NS.science.brief().catch(function () { return null; }) : Promise.resolve(null);

    // 工作室官网实时详情：用户问某个产品的具体内容时，先抓官网正文（榜单/科普已有实时数据，不重复抓）
    var siteUrl = (!rankOn && !sciOn && NS.freeapi && NS.freeapi.detectSite) ? NS.freeapi.detectSite(text) : null;
    // 最多等 3 秒：官网抓不通就先用知识库回答，不让用户干等
    var siteP = siteUrl
      ? Promise.race([
          NS.freeapi.siteRead(siteUrl).catch(function () { return null; }),
          new Promise(function (resolve) { setTimeout(function () { resolve(null); }, 3000); })
        ])
      : Promise.resolve(null);

    // 知识库补充上下文是异步的（要按需取档案），取完再发
    var go = function (kbCtx) {
    if (kbCtx) ctxParts.push(kbCtx);
    freeP.then(function (f) {
      if (f && f.ok) {
        ctxParts.push(f.context);
        if (U.convs.currentId() === sendConvId) renderDataCard(f, sendConvId);
      }
    return siteP;
    }).then(function (siteRes) {
      if (siteRes && siteRes.ok) ctxParts.push(siteRes.context);
      return rankP;
    }).then(function (rankRes) {
      if (rankRes && rankRes.ok) {
        ctxParts.push(rankRes.context);
        if (U.convs.currentId() === sendConvId) renderDataCard(rankRes, sendConvId);
      }
      return sciP;
    }).then(function (sciRes) {
      if (sciRes && sciRes.ok) {
        ctxParts.push(sciRes.context);
        if (U.convs.currentId() === sendConvId) renderDataCard(sciRes, sendConvId);
      }
    Chat.send(text, {
      context: ctxParts.join('\n\n'),
      images: imgs,
      onReasoning: function (piece) {
        if (U.convs.currentId() !== sendConvId) return;
        if (loading) { removeNode(loading); loading = null; }
        if (!assistant) assistant = addMessage('assistant', '');
        assistant.pushThink(piece);
      },

      onDelta: function (piece, isDone) {
        if (loading) { removeNode(loading); loading = null; }
        if (U.convs.currentId() !== sendConvId) return; // 已经切走了，不再往当前视图写
        if (!assistant) assistant = addMessage('assistant', '');
        if (piece) assistant.push(piece);
        if (isDone) assistant.finish();
      },
      onLimit: function (msg) {
        removeNode(loading);
        loading = null;
        setLocked(true);
        tip(msg, true);
      },
      onDone: function (full) {
        removeNode(loading);
        loading = null;
        if (assistant) assistant.finish(full);

        var draw = U.extractDraw(full || '');
        // 指引标记：只用来画高亮，不进正文、不存历史
        var point = U.extractPoint(draw.text || '');
        draw.text = point.text;
        // 模型申请的知识库档案：取回来给下一轮用（用户看不到标记）
        var kbs = U.extractKb(draw.text || '');
        draw.text = kbs.text;
        if (NS.kb) NS.kb.prefetch(kbs.ids);
        // 动作申请：剥掉标记，在气泡里挂"是否允许"的卡
        var calls = NS.tools ? NS.tools.parse(draw.text) : { text: draw.text, calls: [] };
        draw.text = calls.text;
        var mem = NS.memory ? NS.memory.parse(draw.text) : { text: draw.text, saved: [] };
        draw.text = mem.text;
        // 视频标记：[[yt:视频ID]] → 换成内嵌视频卡（不进历史正文）
        var yt = takeYt(draw.text);
        draw.text = yt.text;
        draw.text = U.scrub(draw.text);
        if (mem.saved.length) {
          if (Chat.rebuildSystem) Chat.rebuildSystem();
          tip(T('ui.remembered', { v: mem.saved.join('；') }));
          U.emit('memory', { saved: mem.saved });
        }
        if (NS.perceive && U.convs.currentId() === sendConvId) NS.perceive.draw(point.ids);
        // 只存干净文本，别把 [[draw:...]] / [[point:...]] 指令写进历史；写回发起它的会话
        if (draw.text) U.convs.append({ role: 'assistant', content: draw.text, type: 'text' }, sendConvId);
        hideTip();
        refreshConvList();
        autoTitle(sendConvId, text, draw.text);

        if (yt.ids.length && U.convs.currentId() === sendConvId) {
          yt.ids.slice(0, 2).forEach(function (id) { renderYtCard(id); });
        }

        // 模型自己发起的生图：扣额度、直接出图（仍记在发起的会话里）
        if (draw.prompts.length) {
          generateOnDemand(draw.prompts[0], true, sendConvId);
        }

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
            assistant.node.querySelector('.xlp-msg-body').appendChild(srcBox);
          }
        }

        if (NS.exportImage && assistant) {
          var act2 = U.el('div', 'xl-msg-act');
          var exBtn2 = U.el('button', 'xl-msg-export', T('ui.exportThis'));
          exBtn2.type = 'button';
          exBtn2.addEventListener('click', function () {
            if (!NS.exportImage.pair(text, draw.text)) tip(T('ui.exportFailed'));
          });
          act2.appendChild(exBtn2);
          assistant.node.querySelector('.xlp-msg-body').appendChild(act2);
        }

        if (calls.calls.length && NS.tools && U.convs.currentId() === sendConvId) {
          if (!assistant) assistant = addMessage('assistant', '');
          var host = assistant.node.querySelector('.xlp-msg-body');
          calls.calls.forEach(function (c) { NS.tools.card(host, c); });
          scrollBottom();
        }
      },
      onError: function () {
        removeNode(loading);
        loading = null;
        if (U.convs.currentId() !== sendConvId) return;
        var errMsg = addMessage('assistant', C.text.errorMsg, { instant: true });
        var bar = U.el('div', 'xlp-retry-bar');
        var retry = U.el('button', 'xlp-retry', C.text.retry);
        retry.type = 'button';
        retry.addEventListener('click', function () {
          if (bar.parentNode) bar.parentNode.removeChild(bar);
          inputEl.value = text;
          submit();
        });
        bar.appendChild(retry);
        errMsg.node.querySelector('.xlp-msg-body').appendChild(bar);
      }
    });
    });
    };
    if (NS.kb) NS.kb.context(text).then(go, function () { go(''); });
    else go('');
  }

  /* ================= 生图 ================= */

  function setImgPanel(show) {
    imgPanel.classList.toggle('on', !!show);
    if (show) {
      syncImgCount();
      setTimeout(function () { imgInput.focus(); }, 160);
    }
  }

  function syncImgCount() {
    if (!NS.image) return;
    var n = NS.image.remaining();
    imgCount.textContent = n > 0 ? T('page.imgRemaining', { n: n }) : T('page.imgNone');
    imgBtn.disabled = n <= 0;
  }

  function generateOnDemand(prompt, fromModel, convIdIn) {
    if (!NS.image) return;
    if (!NS.image.canGenerate()) {
      UI_tipNoQuota();
      return;
    }
    if (!fromModel) addMessage('user', T('page.drawOne', { prompt: prompt }), { instant: true });
    if (!fromModel) U.convs.append({ role: 'user', content: T('page.drawOne', { prompt: prompt }), type: 'text' });
    refreshConvList();

    // 记住是在哪个会话发起的，回来时别把图塞进别人家的对话
    var convId = convIdIn || U.convs.currentId();
    var loading = addLoading('draw');

    function stillHere() {
      return U.convs.currentId() === convId;
    }

    NS.image
      .generate({ prompt: prompt })
      .then(function (res) {
        removeNode(loading);
        if (stillHere()) renderImageCard(res, null, prompt);
        U.convs.append({
          role: 'assistant',
          type: 'image',
          imgId: res.id,
          url: res.url,
          prompt: prompt,
          content: (I18N && I18N.en ? '(generated image: ' : '（生成了图片：') + prompt + (I18N && I18N.en ? ')' : '）')
        }, convId);
        imgBtn.disabled = false;
        imgBtn.textContent = T('page.imgToggle');
        syncImgCount();
        refreshConvList();
      })
      .catch(function (err) {
        removeNode(loading);
        if (stillHere()) addMessage('assistant', (err && err.message) || C.text.errorMsg, { instant: true });
        imgBtn.disabled = false;
        imgBtn.textContent = T('page.imgToggle');
        syncImgCount();
      });
  }

  function UI_tipNoQuota() {
    tip(C.text.imageLimitTip, true);
  }

  function submitImage(promptArg) {
    if (!NS.image) return;
    var prompt = String(promptArg || (imgInput.value || '')).trim();
    if (!prompt) {
      tip(T('page.needPrompt'));
      return;
    }
    if (!NS.image.canGenerate()) {
      tip(C.text.imageLimitTip, true);
      syncImgCount();
      return;
    }

    imgInput.value = '';
    imgBtn.disabled = true;
    imgBtn.textContent = T('common.generating');
    setImgPanel(false);
    generateOnDemand(prompt, false);
  }

  /* ================= 图片大图弹窗 ================= */

  var lightbox = null;

  function buildLightbox() {
    lightbox = U.el('div', 'xlp-lightbox');
    lightbox.id = 'xlp-lightbox';
    lightbox.innerHTML =
      '<div class="xlp-lightbox-mask"></div>' +
      '<div class="xlp-lightbox-body">' +
      '<img alt="' + T('page.imgToggle') + '" />' +
      '<div class="xlp-lightbox-bar">' +
      '<a class="xlp-lightbox-dl" download="xiaole.png">' + T('common.saveImage') + '</a>' +
      '<button class="xlp-lightbox-close">' + T('common.close') + '</button>' +
      '</div>' +
      '</div>';
    document.body.appendChild(lightbox);

    lightbox.querySelector('.xlp-lightbox-mask').addEventListener('click', hideLightbox);
    lightbox.querySelector('.xlp-lightbox-close').addEventListener('click', hideLightbox);
  }

  function showLightbox(src, downloadHref) {
    if (!lightbox) buildLightbox();
    lightbox.querySelector('img').src = src;
    var dl = lightbox.querySelector('.xlp-lightbox-dl');
    dl.href = downloadHref || src;
    lightbox.classList.add('on');
  }

  function hideLightbox() {
    if (lightbox) lightbox.classList.remove('on');
  }

  // 点击消息里的图片 → 放大查看
  function bindListEvents() {
    listEl.addEventListener('click', function (e) {
      var img = e.target.closest ? e.target.closest('.xlp-msg-image img') : null;
      if (img) {
        var wrap = img.closest('.xlp-msg-image');
        var dl = wrap && wrap.querySelector('.xlp-download');
        showLightbox(img.src, dl ? dl.href : img.src);
        return;
      }

      // 文件链接：走 blob 下载，跨域也能真存下来
      var fileLink = e.target.closest ? e.target.closest('a.xl-file') : null;
      if (fileLink) {
        e.preventDefault();
        U.downloadUrl(fileLink.getAttribute('href'), fileLink.textContent.replace(T('common.download'), '').trim());
        return;
      }

      // 代码块下载
      var saveCode = e.target.closest ? e.target.closest('.xl-save-code') : null;
      if (saveCode) {
        var cb = saveCode.closest('.xl-code-block');
        var codeEl2 = cb && cb.querySelector('.xl-code');
        var langEl = cb && cb.querySelector('.xl-code-lang');
        if (codeEl2) {
          U.downloadText(codeEl2.textContent, U.codeFilename(langEl ? langEl.textContent : ''));
          saveCode.textContent = T('common.saved');
          setTimeout(function () { saveCode.textContent = T('common.download'); }, 1200);
        }
        return;
      }

      // 表格存 CSV
      var saveTable = e.target.closest ? e.target.closest('.xl-save-table') : null;
      if (saveTable) {
        var tb = saveTable.closest('.xl-table-wrap');
        var csv = U.tableToCsv(tb && tb.querySelector('table'));
        if (csv) {
          U.downloadText(csv, 'xiaole-table-' + new Date().toISOString().slice(0, 10) + '.csv', 'text/csv');
          saveTable.textContent = T('common.saved') + ' CSV';
          setTimeout(function () { saveTable.textContent = T('page.tableSave'); }, 1200);
        }
        return;
      }

      // 代码块复制
      var copyBtn = e.target.closest ? e.target.closest('.xl-copy') : null;
      if (copyBtn) {
        var block = copyBtn.closest('.xl-code-block');
        var codeEl = block && block.querySelector('.xl-code');
        if (codeEl) {
          var txt = codeEl.textContent || '';
          try {
            navigator.clipboard.writeText(txt);
            copyBtn.textContent = T('common.copied');
            setTimeout(function () { copyBtn.textContent = T('common.copy'); }, 1200);
          } catch (err) {
            copyBtn.textContent = T('common.copyFail');
          }
        }
        return;
      }

      // 图片卡片：复制分享链接（share-pic.html?p= 短码）
      var linkBtn = e.target.closest ? e.target.closest('.xlp-img-copy-link') : null;
      if (linkBtn) {
        var iwrap = linkBtn.closest('.xlp-msg-image');
        var iimg = iwrap && iwrap.querySelector('img');
        var src = (iimg && (iimg.dataset.orig || iimg.src)) || '';
        var shareUrl = U.picShareUrl(src);
        navigator.clipboard.writeText(shareUrl).then(function () {
          linkBtn.textContent = T('common.copied');
          setTimeout(function () { linkBtn.textContent = T('common.copyLink'); }, 1200);
        }).catch(function () {
          linkBtn.textContent = T('common.copyFail');
          setTimeout(function () { linkBtn.textContent = T('common.copyLink'); }, 1200);
        });
        return;
      }

      // 图片卡片：复制图片本身（canvas → ClipboardItem，失败回退）
      var imgBtn = e.target.closest ? e.target.closest('.xlp-img-copy-img') : null;
      if (imgBtn) {
        var w2 = imgBtn.closest('.xlp-msg-image');
        var im2 = w2 && w2.querySelector('img');
        var src2 = (im2 && (im2.dataset.orig || im2.src)) || '';
        copyImageToClipboard(src2, function (ok) {
          imgBtn.textContent = ok ? T('common.copied') : T('common.copyFail');
          setTimeout(function () { imgBtn.textContent = T('common.copyImage'); }, 1400);
        });
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') hideLightbox();
    });
  }

  /* ================= 初始化 ================= */

  function importFromHash() {
    var m = (location.hash || '').match(/#h=([A-Za-z0-9+/=_-]+)/);
    if (!m) return;

    var messages = null;
    try {
      var raw = m[1].replace(/-/g, '+').replace(/_/g, '/');
      var json = decodeURIComponent(escape(atob(raw)));
      messages = JSON.parse(json);
    } catch (e) {
      messages = null;
    }
    if (!messages || !messages.length) return;

    var conv = U.convs.create(I18N && I18N.en ? 'Continued from widget' : '从悬浮框继续', true);
    messages.forEach(function (msg) {
      if (!msg || !msg.content) return;
      U.convs.append({
        role: msg.role === 'assistant' ? 'assistant' : 'user',
        content: String(msg.content),
        type: 'text'
      });
    });
    conv.title = I18N && I18N.en ? 'Continued from widget' : '从悬浮框继续';

    // 清掉 hash，避免刷新重复导入
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  }

  // 当前站点用哪个预设/产品：?preset= 与 ?product= 优先，其次读本模块的 data-*，再退回 config
  function resolvePrompt() {
    var qs = {};
    try { qs = new URLSearchParams(location.search); } catch (e) {}
    var script = document.querySelector('script[src*="xiaole-page"]');
    var preset = (qs.get && qs.get('preset')) || (script && script.getAttribute('data-preset')) || C.state.preset || 'default';
    // ?product= 是"嵌入到别的产品页"时用的；在小了自己的首页上用它会让小了以为自己是 TimePin，
    // 所以整页（index.html 或 /）忽略 url 的 product，只认脚本属性或预设；demo-host 之类不受影响。
    var isOwnPage = /^\/(index\.html)?$/i.test(location.pathname || '/');
    var urlProduct = (qs.get && qs.get('product')) || '';
    if (isOwnPage) urlProduct = '';
    var product = urlProduct || (script && script.getAttribute('data-product')) || preset;
    C.state.preset = preset;

    // 预设文件目录跟随脚本站点，本地联调也能读到仓库里的 presets/
    var base = C.presetsBase;
    if (script && script.src) {
      base = script.src.replace(/sdk\/[^/]*$/, 'presets/');
    }
    return fetch(base + preset + '.json')
      .then(function (r) { return r.ok ? r.json() : {}; })
      .then(function (d) { return String((d && d.prompt) || ''); })
      .catch(function () { return ''; })
      .then(function (prompt) {
        if (!NS.kb) return prompt;
        try {
          NS.kb.host(product);
          NS.kb.init();
        } catch (e) {}
        return NS.kb.hostPrompt(prompt).catch(function () { return prompt; });
      });
  }

  function applyPrompt() {
    return resolvePrompt().then(function (productPrompt) {
      Chat.setProductPrompt(productPrompt);
      if (Chat.rebuildSystem) Chat.rebuildSystem();
      return productPrompt;
    }, function () { return ''; });
  }

  /** 由外部（划词提问等）带一句话进来 */
  Page.prefill = function (text) {
    var t = String(text || '').trim();
    if (!t || !inputEl) return;
    inputEl.value = T('quick.prefill') + t;
    inputEl.style.height = 'auto';
    inputEl.style.height = Math.min(inputEl.scrollHeight, 120) + 'px';
    setTimeout(function () { inputEl.focus(); }, 60);
  };

  Page.init = function () {
    applyPrompt().then(start, start);
    // 知识库首屏偶发取不到（CDN 冷启动/抖动）时补一次，避免整轮没档案
    setTimeout(function () {
      if (!(Chat.session.productPrompt || '').trim()) applyPrompt();
    }, 1200);
  };

  function start() {
    build();
    bind();
    bindListEvents();
    bindAttach();

    // 旧版单会话记录迁移进多对话，避免升级后历史"消失"
    U.convs.migrate('chat-history-' + (C.state.preset || 'default'), T('ui.history'));
    U.imgStore.gc();

    // 从悬浮框带过来的上下文：xiaole.leleleling.site/index.html#h=<base64>
    importFromHash();

    var conv = U.convs.current();
    if (!conv) conv = U.convs.create(T('page.convNew'), true);
    syncTitle(conv);
    renderConv(conv);
    refreshConvList();
    syncImgCount();
    scrollBottom();

    // 探测能否访问 YouTube：能访问才把“看视频”的推荐问放出来
    if (NS.freeapi) {
      NS.freeapi.probeYouTube().then(function (y) {
        Page._ytOk = !!(y && y.ok);
        if (Page._ytOk) {
          if (NS.freeapi._ytMeta == null && y) NS.freeapi._ytMeta = y;
          renderSuggest();
        }
      });
    }

    // 首次使用提示一次：数据只在本地
    try {
      if (!localStorage.getItem('lelele-xiaole-local-notice')) {
        localStorage.setItem('lelele-xiaole-local-notice', '1');
        tip(C.text.localNotice);
      }
    } catch (e) {}

    // 旧站 al 跳来的迁移提示（一次性）
    maybeShowMigrateModal();
  }
})();
