/*!
 * 小了 SDK - 聊天核心
 * 提示词组装 / 上下文管理 / 后端 SSE 流式请求 / 上限判断 / 本地持久化
 */
(function () {
  'use strict';

  var NS = (window.Xiaole = window.Xiaole || {});
  var C = NS.config;
  var U = NS.utils;

  var Chat = (NS.chat = {});

  /* ================= 会话状态 ================= */

  Chat.session = {
    messages: [],        // { role, content, local? }
    productPrompt: '',   // 宿主产品专属提示词（新对话时读取一次）
    busy: false,
    aborted: false,
    contextFull: false
  };

  /* ================= 提示词 ================= */

  // 由入口层注入：Xiaole.bootstrap 读取 preset json 后调用
  Chat.setProductPrompt = function (text) {
    Chat.session.productPrompt = (text || '').trim();
  };

  // 宿主可注入的实时状态（如桌面端磁盘剩余、当前页面数据）：
  // 宿主在页面里设 window.__XIAOLE_CONTEXT__ = {...} 或字符串，这里原样拼进 system。
  // 只在开启新对话时拼一次，不写入对话历史，卸载/清空即时生效。
  function hostContext() {
    try {
      var c = window.__XIAOLE_CONTEXT__ || window.__LEL_CONTEXT__;
      if (!c) return '';
      var s = typeof c === 'string' ? c : JSON.stringify(c);
      if (!s || s === '{}' || s === '""') return '';
      if (s.length > 900) s = s.slice(0, 900) + '…';
      return '\n\n【宿主实时状态】\n' + s;
    } catch (e) { return ''; }
  }

  // 分享链接 ?v=slug：宿主页面（如 drive）在 window.MEDIA 里给清单，
  // 匹配到就告诉模型"用户正在看哪一条"；只随本次请求走，不写历史。
  function currentMediaContext() {
    try {
      var slug = new URLSearchParams(location.search).get('v');
      if (!slug) return '';
      var list = window.MEDIA;
      if (!Array.isArray(list)) return '';
      for (var i = 0; i < list.length; i++) {
        var it = list[i];
        if (it && it.slug === slug) {
          var kind = it.kind === 'audio' ? '音频' : '视频';
          var dur = it.duration ? '，时长 ' + it.duration : '';
          return '【当前正在观看】' + it.title + '（' + kind + dur + '）。用户通过这条内容的分享链接打开页面，回答围绕它，不要说自己在首页或看不到页面。';
        }
      }
    } catch (e) {}
    return '';
  }

  // 组装 system 消息：只在开启新对话那一刻拼一次，后续不会重复叠加
  function buildSystemPrompt() {
    var base = C.basePrompt || '';
    var product = Chat.session.productPrompt;
    var mem = '';
    if (NS.memory && NS.memory.prompt) {
      try { mem = NS.memory.prompt() || ''; } catch (e) { mem = ''; }
    }
    if (mem) base += '\n\n' + mem;
    if (product) base = base + '\n\n【当前产品说明】\n' + product;
    return base + hostContext();
  }

  /* ================= 本地存储 ================= */

  function historyKey() {
    return 'chat-history-' + (C.state.preset || 'default');
  }

  Chat.loadHistory = function () {
    var saved = U.store.get(historyKey(), null);
    if (!saved || !Array.isArray(saved.messages) || !saved.messages.length) return false;

    Chat.session.messages = saved.messages;
    // 产品说明不跟随旧存档走：配置/知识库随时可能更新，保持当前这次启动拼出来的版本
    Chat.session.startedAt = saved.startedAt || Date.now();
    return true;
  };

  // 重拼当前 system 消息（知识库/预设更新后，旧对话也要吃到新提示词）
  Chat.rebuildSystem = function () {
    Chat.session.systemPrompt = buildSystemPrompt();
    var m = Chat.session.messages;
    if (m.length && m[0].role === 'system') m[0].content = Chat.session.systemPrompt;
    else m.unshift({ role: 'system', content: Chat.session.systemPrompt });
    Chat.saveHistory();
  };

  Chat.saveHistory = function () {
    U.store.set(historyKey(), {
      messages: Chat.session.messages,
      productPrompt: Chat.session.productPrompt,
      startedAt: Chat.session.startedAt || Date.now()
    });
  };

  Chat.clearHistory = function () {
    U.store.remove(historyKey());
  };

  /* ================= 新对话 ================= */

  var activeController = null;
  var activePartial = '';      // 当前流式已产出的文字（中断时用来保住半截回答）
  var activeHandlers = null;

  Chat.newSession = function () {
    Chat.abort();
    Chat.session.messages = [];
    Chat.session.busy = false;
    Chat.session.aborted = true;
    Chat.session.contextFull = false;
    Chat.session.startedAt = Date.now();
    // 新对话才重新拼一次 system 消息（含当前产品专属提示词）
    Chat.session.systemPrompt = buildSystemPrompt();
    Chat.session.messages.push({ role: 'system', content: Chat.session.systemPrompt });
    Chat.saveHistory();
    U.emit('new-session');
  };

  /* ================= 上下文体积 ================= */

  Chat.measure = function () {
    return U.measure(Chat.session.messages);
  };

  Chat.isContextFull = function (extra) {
    var list = Chat.session.messages.slice();
    if (extra) list.push({ role: 'user', content: extra });
    return U.measure(list) >= C.chat.maxContextChars;
  };

  // 超长时兜底裁剪：保留 system + 最近消息
  function trimMessages() {
    var msgs = Chat.session.messages;
    while (msgs.length > 3 && U.measure(msgs) > C.chat.maxContextChars * 0.8) {
      // 从第二条（system 之后最早的一条）开始丢
      msgs.splice(1, 1);
    }
  }

  /* ================= 响应文本抽取（兼容多种后端格式）================= */

  // 思考过程（reasoning_content）：有就展示，没有就什么都不显示
  function extractReasoning(payload) {
    if (!payload || typeof payload !== 'object') return '';
    var c = payload.choices && payload.choices[0];
    if (c) {
      if (c.delta && typeof c.delta.reasoning_content === 'string') return c.delta.reasoning_content;
      if (c.message && typeof c.message.reasoning_content === 'string') return c.message.reasoning_content;
    }
    if (typeof payload.reasoning_content === 'string') return payload.reasoning_content;
    if (payload.data && typeof payload.data.reasoning_content === 'string') return payload.data.reasoning_content;
    return '';
  }

  function extractText(payload) {
    if (payload == null) return '';
    if (typeof payload === 'string') return payload;
    if (typeof payload !== 'object') return '';

    if (typeof payload.delta === 'string') return payload.delta;

    var choice = payload.choices && payload.choices[0];
    if (choice) {
      if (choice.delta) {
        if (typeof choice.delta === 'string') return choice.delta;
        if (choice.delta.content) return choice.delta.content;
        if (choice.delta.reasoning_content) return ''; // 思考内容不直接展示
      }
      if (choice.message && choice.message.content) return choice.message.content;
      if (typeof choice.text === 'string') return choice.text;
    }

    if (typeof payload.content === 'string') return payload.content;
    if (typeof payload.text === 'string') return payload.text;
    if (typeof payload.reply === 'string') return payload.reply;
    if (typeof payload.answer === 'string') return payload.answer;
    if (typeof payload.message === 'string') return payload.message;
    if (payload.message && typeof payload.message.content === 'string') return payload.message.content;

    if (payload.data) {
      if (typeof payload.data === 'string') return payload.data;
      if (typeof payload.data.content === 'string') return payload.data.content;
      if (typeof payload.data.text === 'string') return payload.data.text;
    }

    return '';
  }

  /* ================= 请求后端 ================= */

  function buildRequestMessages() {
    // 只发 system + 真实对话（过滤本地欢迎语）
    return Chat.session.messages
      .filter(function (m) {
        return !m.local;
      })
      .map(function (m) {
        return { role: m.role, content: m.content };
      });
  }

  /**
   * 发送一条用户消息
   * @param {string} text
   * @param {{onDelta:Function,onDone:Function,onError:Function}} handlers
   */
  Chat.send = function (text, handlers) {
    handlers = handlers || {};
    text = String(text || '').trim();
    if (!text && !handlers.noUserMessage) return Promise.resolve('');
    if (Chat.session.busy) return Promise.resolve('');

    if (!Chat.session.systemPrompt) {
      Chat.session.systemPrompt = buildSystemPrompt();
      if (!Chat.session.messages.length) {
        Chat.session.messages.push({ role: 'system', content: Chat.session.systemPrompt });
      }
    }

    // 上下文上限：直接拦下，不请求
    if (Chat.isContextFull(text)) {
      Chat.session.contextFull = true;
      U.emit('context-full', { messages: buildRequestMessages() });
      if (handlers.onLimit) handlers.onLimit(C.text.limitTip);
      return Promise.resolve('');
    }

    // noUserMessage：用于「读了文档之后接着答」——不新增用户消息，只把上下文临时挂在最后一条 user 上
    if (!handlers.noUserMessage) {
      Chat.session.messages.push({ role: 'user', content: text });
      trimMessages();
      Chat.saveHistory();
    }

    Chat.session.busy = true;
    Chat.session.aborted = false;

    var url = C.apiBase + C.chat.endpoint;
    var reqMessages = buildRequestMessages();
    // 带图（截图/选区）：把最后一条用户消息改成多段内容
    if (handlers.images && handlers.images.length) {
      for (var ii = reqMessages.length - 1; ii >= 0; ii--) {
        if (reqMessages[ii].role === 'user') {
          var txt = reqMessages[ii].content;
          var parts = [{ type: 'text', text: txt }];
          handlers.images.slice(0, 2).forEach(function (url) {
            parts.push({ type: 'image_url', image_url: { url: url } });
          });
          reqMessages[ii] = { role: 'user', content: parts };
          break;
        }
      }
    }

    // 页面感知上下文只随本次请求走，不写进对话历史（历史里保持干净的用户原话）
    if (handlers.context) {
      for (var i = reqMessages.length - 1; i >= 0; i--) {
        if (reqMessages[i].role !== 'user') continue;
        var msg = reqMessages[i];
        if (Array.isArray(msg.content)) {
          for (var k = 0; k < msg.content.length; k++) {
            if (msg.content[k].type === 'text') {
              msg.content[k] = { type: 'text', text: msg.content[k].text + '\n\n' + handlers.context };
              break;
            }
          }
        } else {
          reqMessages[i] = { role: 'user', content: msg.content + '\n\n' + handlers.context };
        }
        break;
      }
    }

    // 分享链接 ?v=slug：把"正在观看哪条"随本次请求补到最后一条用户消息上
    var mediaCtx = currentMediaContext();
    if (mediaCtx) {
      for (var mi = reqMessages.length - 1; mi >= 0; mi--) {
        if (reqMessages[mi].role !== 'user') continue;
        var mmsg = reqMessages[mi];
        if (Array.isArray(mmsg.content)) {
          for (var mk = 0; mk < mmsg.content.length; mk++) {
            if (mmsg.content[mk].type === 'text') {
              mmsg.content[mk] = { type: 'text', text: mmsg.content[mk].text + '\n\n' + mediaCtx };
              break;
            }
          }
        } else {
          reqMessages[mi] = { role: 'user', content: mmsg.content + '\n\n' + mediaCtx };
        }
        break;
      }
    }

    var body = JSON.stringify({
      messages: reqMessages,
      stream: !!C.chat.stream,
      preset: C.state.preset || 'default',
      fingerprint: U.fingerprint()
    });

    var controller = null;
    if (typeof AbortController !== 'undefined') {
      controller = new AbortController();
      activeController = controller;
    }
    var timer = null;
    var full = '';
    activePartial = '';
    activeHandlers = handlers;

    function finish(err) {
      activeHandlers = null;
      Chat.session.busy = false;
      if (timer) clearTimeout(timer);
      if (Chat.session.aborted && !err) {
        return; // 用户切走了，别把半截回答写进别的会话
      }
      if (err) {
        if (handlers.onError) handlers.onError(err);
      } else {
        Chat.session.messages.push({ role: 'assistant', content: full });
        trimMessages();
        Chat.saveHistory();
        if (handlers.onDone) handlers.onDone(full);
      }
      U.emit('message', { role: 'assistant', content: full, error: !!err });
    }

    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body,
      signal: controller ? controller.signal : undefined
    })
      .then(function (res) {
        if (!res.ok) {
          throw new Error('HTTP ' + res.status);
        }

        var ct = (res.headers.get('content-type') || '').toLowerCase();

        // ---- 非流式：一次性 JSON ----
        if (ct.indexOf('text/event-stream') === -1 && ct.indexOf('stream') === -1) {
          return res.text().then(function (raw) {
            var data;
            try {
              data = JSON.parse(raw);
            } catch (e) {
              data = raw;
            }
            var think = extractReasoning(data);
            if (think && handlers.onReasoning) handlers.onReasoning(think);
            var t = extractText(data);
            full = t;
            if (handlers.onDelta) handlers.onDelta(t, true);
            Chat.session.busy = false;
            finish(null);
            return full;
          });
        }

        // ---- 流式：SSE ----
        var reader = res.body.getReader();
        var decoder = new TextDecoder('utf-8');
        var buffer = '';

        function pump() {
          return reader.read().then(function (result) {
            if (result.done) {
              Chat.session.busy = false;
              if (handlers.onDelta) handlers.onDelta('', true);
              finish(null);
              return full;
            }
            if (Chat.session.aborted) {
              try { reader.cancel(); } catch (e) {}
              Chat.session.busy = false;
              return full;
            }

            buffer += decoder.decode(result.value, { stream: true });

            // 按行解析 SSE
            var lines = buffer.split('\n');
            buffer = lines.pop() || '';

            lines.forEach(function (line) {
              line = line.replace(/\r$/, '');
              if (!line || line.charAt(0) === ':') return;
              if (line.indexOf('data:') !== 0) return;

              var payload = line.slice(5).trim();
              if (!payload || payload === '[DONE]') return;

              var parsed;
              try {
                parsed = JSON.parse(payload);
              } catch (e) {
                parsed = payload; // 纯文本流
              }

              var think = extractReasoning(parsed);
              if (think && handlers.onReasoning) handlers.onReasoning(think);

              var piece = extractText(parsed);
              if (!piece) return;

              full += piece;
              activePartial = full;
              if (handlers.onDelta) handlers.onDelta(piece, false);
            });

            return pump();
          });
        }

        timer = setTimeout(function () {
          Chat.session.aborted = true;
          if (controller) controller.abort();
        }, C.chat.timeout || 60000);

        return pump();
      })
      .catch(function (err) {
        Chat.session.busy = false;
        if (timer) clearTimeout(timer);
        // 用户自己切会话/中断的，安静结束，不弹错误
        if (Chat.session.aborting) {
          Chat.session.aborting = false;
          return full;
        }
        if (Chat.session.aborted && !full) {
          if (handlers.onError) handlers.onError(err);
          return full;
        }
        // 出错时把用户消息也回滚掉，避免上下文脏
        var idx = Chat.session.messages.length - 1;
        if (idx >= 0 && Chat.session.messages[idx].role === 'user') {
          Chat.session.messages.splice(idx, 1);
          Chat.saveHistory();
        }
        if (handlers.onError) handlers.onError(err);
        return full;
      });
  };

  /* ================= 对话命名（第一次问答后由 AI 总结一次） ================= */

  function cleanTitle(raw) {
    var t = String(raw || '')
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/^[\s"'“”‘’《》「」:：\-]+/, '')
      .replace(/[\s"'“”‘’《》「」]+$/, '')
      .replace(/\s+/g, ' ')
      .trim();
    t = t.split(/\n/)[0];
    if (t.length > (C.conv && C.conv.titleLength || 12)) t = t.slice(0, C.conv && C.conv.titleLength || 12);
    return t;
  }

  /**
   * 根据第一轮问答生成对话标题（不参与主对话上下文）
   * @returns {Promise<string>} 失败时 resolve ''
   */
  Chat.title = function (userText, replyText) {
    var u = String(userText || '').slice(0, 400);
    var a = String(replyText || '').slice(0, 600);
    if (!u) return Promise.resolve('');
    var prompt;
    if (NS.i18n && NS.i18n.en) {
      prompt = 'Give this conversation a short title in English. Use at most 6 words, ' +
        'summarize the topic, no ending punctuation, no quotes, no explanation, output the title only.\n\n' +
        'User: ' + u + '\nAssistant: ' + a;
    } else {
      prompt = '请给下面这段对话起一个标题。要求：不超过 12 个字，中文，概括主题，' +
        '不要标点结尾，不要引号，不要解释，只输出标题本身。\n\n' +
        '用户：' + u + '\n助手：' + a;
    }
    var url = C.apiBase + C.chat.endpoint;
    var body = JSON.stringify({
      messages: [{ role: 'user', content: prompt }],
      stream: false,
      preset: C.state.preset || 'default',
      fingerprint: U.fingerprint()
    });
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        var ct = (res.headers.get('content-type') || '').toLowerCase();
        if (ct.indexOf('text/event-stream') !== -1) {
          // 后端强制流式时，把 SSE 拼成整段文本
          return res.text().then(function (raw) {
            var out = '';
            raw.split('\n').forEach(function (line) {
              line = line.replace(/\r$/, '');
              if (line.indexOf('data:') !== 0) return;
              var payload = line.slice(5).trim();
              if (!payload || payload === '[DONE]') return;
              var parsed;
              try { parsed = JSON.parse(payload); } catch (e) { parsed = payload; }
              out += extractText(parsed);
            });
            return out;
          });
        }
        return res.text().then(function (raw) {
          try { return extractText(JSON.parse(raw)); } catch (e) { return raw; }
        });
      })
      .then(function (text) { return cleanTitle(text); })
      .catch(function () { return ''; });
  };

  /* ================= 中断 ================= */

  Chat.abort = function (opts) {
    var partial = String(activePartial || '');
    var hs = activeHandlers;
    Chat.session.aborted = true;
    Chat.session.aborting = true;
    Chat.session.busy = false;
    if (activeController) {
      try { activeController.abort(); } catch (e) {}
      activeController = null;
    }
    activeHandlers = null;
    if (opts && typeof opts.onStop === 'function' && partial) {
      try { opts.onStop(partial, hs); } catch (e) {}
    }
    activePartial = '';
  };
})();
