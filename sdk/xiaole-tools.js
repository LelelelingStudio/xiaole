/*!
 * 小了 SDK - 动作调用（需要用户点头）
 *
 * 模型可以在回复里写 [[call:动作id]] 或 [[call:动作id {"参数":...}]] 申请执行一个动作。
 * SDK 不会自己跑：先在气泡里弹出确认卡，用户点「允许」才执行，点「忽略」就当没发生。
 * 宿主通过 Xiaole.tools.register(id, { label, desc, run }) 开放自己的能力。
 */
(function () {
  'use strict';

  var NS = window.Xiaole;
  if (!NS) return;
  var I18N = NS.i18n;
  function T(k, v) { return I18N && I18N.t ? I18N.t(k, v) : k; }

  var U = NS.utils;
  var C = NS.config;

  var registry = {};   // id -> { id, label, desc, run, danger }
  var ALLOW_KEY = 'lelele-xiaole-tool-allow';

  // 「总是允许」过的动作，下次直接执行
  function alwaysAllowed() {
    try { return JSON.parse(localStorage.getItem(ALLOW_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function allowAlways(id) {
    var m = alwaysAllowed();
    m[id] = true;
    try { localStorage.setItem(ALLOW_KEY, JSON.stringify(m)); } catch (e) {}
  }


  function cfg() {
    return (C && C.tools) || {};
  }

  /* ================= 注册 ================= */

  var Tools = NS.tools = {};

  Tools.alwaysAllowed = alwaysAllowed;
  Tools.forgetAlways = function (id) {
    var m = alwaysAllowed();
    delete m[id];
    try { localStorage.setItem(ALLOW_KEY, JSON.stringify(m)); } catch (e) {}
  };

  Tools.register = function (id, def) {
    id = String(id || '').trim().toLowerCase();
    if (!id || !def || typeof def.run !== 'function') return false;
    registry[id] = {
      id: id,
      label: def.label || id,
      desc: def.desc || '',
      run: def.run,
      danger: !!def.danger
    };
    return true;
  };

  Tools.list = function () {
    return Object.keys(registry).map(function (k) {
      var t = registry[k];
      return { id: t.id, label: t.label, desc: t.desc, danger: t.danger };
    });
  };

  Tools.has = function (id) { return !!registry[String(id || '').toLowerCase()]; };

  /* ================= 解析标记 ================= */

  /**
   * 从回复里抽出 [[call:id {...}]]，返回干净文本 + 调用列表（对用户不可见的部分已剥离）
   */
  Tools.parse = function (text) {
    var calls = [];
    var clean = String(text || '').replace(/\[\[call[:：]\s*([a-z0-9_-]{2,24})(?:\s+(\{[^\]]{0,300}\}))?\s*\]\]/gi, function (_, id, args) {
      var c = { id: id.toLowerCase(), args: null, raw: _ };
      if (args) {
        try { c.args = JSON.parse(args); } catch (e) { c.args = null; }
      }
      if (cfg().enabled !== false) calls.push(c);
      return '';
    }).replace(/\[\[call[:：]?[^\]]*$/gi, '').replace(/\n{3,}/g, '\n\n').trim();

    return { text: clean, calls: calls };
  };

  /* ================= 执行 ================= */

  Tools.exec = function (call) {
    var t = registry[call && call.id];
    if (!t) return Promise.resolve({ ok: false, msg: T('tools.notOpen', { id: (call && call.id) }) });
    try {
      var r = t.run(call.args || {});
      return Promise.resolve(r).then(function (v) {
        return { ok: true, msg: typeof v === 'string' ? v : '' };
      }).catch(function (e) {
        return { ok: false, msg: (e && e.message) || T('tools.fail') };
      });
    } catch (e) {
      return Promise.resolve({ ok: false, msg: (e && e.message) || T('tools.fail') });
    }
  };

  /* ================= 确认卡 ================= */

  /**
   * 在消息气泡里插一张"是否允许"的卡
   * @param {HTMLElement} host 气泡里放卡的容器
   * @param {Object} call    { id, args }
   */
  Tools.card = function (host, call) {
    if (!host || !call) return null;
    var t = registry[call.id];

    // 之前点过「总是允许」→ 直接执行，不再打扰
    if (t && alwaysAllowed()[call.id]) {
      Tools.exec(call).then(function (r) {
        U.emit('tool', { id: call.id, ok: r.ok, msg: r.msg, auto: true });
      });
      return null;
    }
    var box = document.createElement('div');
    box.className = 'xl-call';

    var head = document.createElement('div');
    head.className = 'xl-call-head';
    head.textContent = t ? T('tools.want', { label: t.label }) : T('tools.unreg', { id: call.id });
    box.appendChild(head);

    var sub = document.createElement('div');
    sub.className = 'xl-call-sub';
    sub.textContent = t ? (t.desc || T('tools.confirm')) : T('tools.unregHint');
    box.appendChild(sub);

    var row = document.createElement('div');
    row.className = 'xl-call-actions';

    var ok = document.createElement('button');
    ok.type = 'button';
    ok.className = 'xl-call-ok';
    ok.textContent = T('tools.allow');

    var all = document.createElement('button');
    all.type = 'button';
    all.className = 'xl-call-no';
    all.textContent = T('tools.always');
    all.title = T('tools.alwaysHint');

    var no = document.createElement('button');
    no.type = 'button';
    no.className = 'xl-call-no';
    no.textContent = T('tools.ignore');

    row.appendChild(ok);
    row.appendChild(all);
    row.appendChild(no);
    box.appendChild(row);

    var tipLine = document.createElement('div');
    tipLine.className = 'xl-call-tip';
    box.appendChild(tipLine);

    function done(text, cls) {
      row.style.display = 'none';
      tipLine.textContent = text;
      tipLine.className = 'xl-call-tip ' + (cls || '');
      box.classList.add('is-done');
    }

    all.addEventListener('click', function () {
      if (!t) { done(T('tools.notOpen', { id: call && call.id }), 'bad'); return; }
      allowAlways(call.id);
      done(T('tools.allowed'), 'good');
      U.emit('tool', { id: call.id, ok: true, remembered: true });
    });

    no.addEventListener('click', function () {
      done(T('tools.ignored'), 'muted');
      U.emit('tool', { id: call.id, ok: false, ignored: true });
    });

    ok.addEventListener('click', function () {
      if (!t) { done(T('tools.notOpen', { id: call && call.id }), 'bad'); return; }
      ok.disabled = true;
      no.disabled = true;
      row.style.display = 'none';
      tipLine.textContent = T('tools.executing');
      Tools.exec(call).then(function (r) {
        done(r.ok ? T('tools.executed') + (r.msg ? ': ' + r.msg : '.') : T('tools.failed', { msg: r.msg || '' }), r.ok ? 'good' : 'bad');
        U.emit('tool', { id: call.id, ok: r.ok, msg: r.msg });
      });
    });

    host.appendChild(box);
    return box;
  };

  /* ================= 内置动作 ================= */

  // 挥手：确认后动一下，用来验证「调用 + 同意」链路
  Tools.register('wave', {
    label: T('tools.lab.wave'),
    desc: T('tools.desc.wave'),
    run: function () {
      if (!NS.character || !NS.character.wave) return T('tools.err.rig');
      NS.character.wave();
      return T('tools.res.wave');
    }
  });

  // 打开链接：只允许站内/工作室域名，避免被诱导跳外站
  Tools.register('open', {
    label: T('tools.lab.open'),
    desc: T('tools.desc.open'),
    run: function (args) {
      var url = String((args && args.url) || '');
      if (!/^https:\/\//i.test(url)) return T('tools.err.https');
      var host = '';
      try { host = new URL(url).hostname; } catch (e) { return T('tools.err.url'); }
      var okHost = /\.leleleling\.site$/i.test(host) || host === 'leleleling.site' || host === location.hostname;
      if (!okHost) return T('tools.err.host', { host: host });
      window.open(url, '_blank', 'noopener');
      return T('tools.res.open');
    }
  });

  // 复制一段文本到剪贴板
  Tools.register('copy', {
    label: T('tools.lab.copy'),
    desc: T('tools.desc.copy'),
    run: function (args) {
      var text = String((args && (args.text || args.value)) || '').slice(0, 2000);
      if (!text) return T('tools.err.empty');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).then(function () { return T('tools.res.copy'); });
      }
      return T('tools.err.clip');
    }
  });

  // 切换角色形象
  Tools.register('gender', {
    label: T('tools.lab.gender'),
    desc: T('tools.desc.gender'),
    run: function (args) {
      var v = String((args && args.value) || '').toLowerCase();
      if (v !== 'boy' && v !== 'girl') return T('tools.err.gender');
      if (!NS.setGender) return T('tools.err.rig');
      NS.setGender(v);
      return T('tools.res.gender');
    }
  });

  // 指位置：把页面上的某个元素圈出来（只画，不点）
  Tools.register('point', {
    label: T('tools.lab.point'),
    desc: T('tools.desc.point'),
    run: function (args) {
      if (!NS.perceive) return T('tools.err.perceive');
      var id = (args && (args.element || args.id)) || '';
      if (!id) return T('tools.err.target');
      NS.perceive.draw([String(id).toLowerCase()]);
      return T('tools.res.point', { id: id });
    }
  });

  Tools.enabled = function () {
    return cfg().enabled !== false;
  };
})();
