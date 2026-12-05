/*!
 * 小了 SDK - 站点上下文与按需文档（最小的了了了游版）
 *
 * 目标：不把整站内容塞进提示词，只告诉她
 *   1) 现在在哪个页面、URL 带了什么参数、这个参数指向哪个对象；
 *   2) 有哪几份文档可以读、什么时候该读。
 * 需要细节时模型自己写 [[read:game 30]]，SDK 去宿主站点取数据，再续答，
 * 一次最多补 2 轮，避免上下文爆炸。
 *
 * 宿主可覆盖：
 *   data-site-docs="off"           关掉按需读取
 *   data-site-docs-base="/xxx/"    宿主数据根路径（默认 '/'）
 *   data-site-docs-max="2"         最多自动续答轮数
 *   也可以通过 window.XIAOLE_SITE = { base, maxRounds, docsBase } 自定义
 */
(function () {
  'use strict';

  var NS = window.Xiaole;
  if (!NS) return;

  var C = NS.config;
  var U = NS.utils;

  function cfg() {
    return (C && C.site) || {};
  }

  var API = (NS.site = {});

  /* ================= 宿主覆盖 ================= */

  var hostCfg = (window.XIAOLE_SITE && typeof window.XIAOLE_SITE === 'object') ? window.XIAOLE_SITE : {};

  function docsBase() {
    return hostCfg.base || cfg().base || '/';
  }

  function docsRoot() {
    var base = (C.baseUrl || '').replace(/\/$/, '');
    var d = hostCfg.docsBase || cfg().docsBase || 'kb/game/';
    return base + '/' + String(d).replace(/^\/+/, '');
  }

  function maxRounds() {
    var n = parseInt(hostCfg.maxRounds || cfg().maxRounds || 2, 10);
    return n >= 0 && n <= 4 ? n : 2;
  }

  /* ================= 当前页面 ================= */

  // 只认这些参数，其余一律不往模型那边带（避免把 token、邮箱之类捎出去）
  var SAFE_PARAMS = ['id', 'lang', 'game', 'q', 'tag', 'category', 'author', 'sort', 'page'];

  function safeQuery() {
    var out = [];
    try {
      var q = new URLSearchParams(location.search);
      SAFE_PARAMS.forEach(function (k) {
        var v = q.get(k);
        if (v != null && String(v).length <= 60) out.push(k + '=' + String(v));
      });
    } catch (e) {}
    return out.join('&');
  }

  /**
   * 从 URL 解析当前对象。只做规则匹配，不猜。
   * 返回 { type, id, label }
   */
  function resolve() {
    var path = location.pathname || '/';
    var q = {};
    try {
      var p = new URLSearchParams(location.search);
      SAFE_PARAMS.forEach(function (k) { q[k] = p.get(k); });
    } catch (e) {}

    function num(v) {
      var n = parseInt(v, 10);
      return n > 0 ? n : 0;
    }

    if (/\/game\.html$/i.test(path) && num(q.id)) {
      return { type: 'game', id: num(q.id), label: '游戏详情页' };
    }
    if (/\/play\.html$/i.test(path) && num(q.id)) {
      return { type: 'game', id: num(q.id), label: '游戏播放器' };
    }
    if (/\/share\.html$/i.test(path) && num(q.id)) {
      return { type: 'game', id: num(q.id), label: '成绩分享页' };
    }
    if (/\/author\.html$/i.test(path) && num(q.id)) {
      return { type: 'author', id: num(q.id), label: '作者主页' };
    }
    if (/\/dashboard\.html$/i.test(path)) return { type: 'dashboard', id: 0, label: '开发者后台' };
    if (/\/submit\.html$/i.test(path)) return { type: 'submit', id: 0, label: '投稿页' };
    if (/\/lgstore\.html$/i.test(path)) return { type: 'store', id: 0, label: '我的离线游戏' };
    if (/\/mycollection\.html$/i.test(path)) return { type: 'collection', id: 0, label: '我的收藏' };
    if (/\/user-login\.html$/i.test(path)) return { type: 'login', id: 0, label: '玩家登录' };
    if (/\/login\.html$/i.test(path)) return { type: 'login', id: 0, label: '开发者登录' };
    if (/^\/$|^\/index\.html$/i.test(path)) return { type: 'home', id: 0, label: '首页' };
    return { type: 'other', id: 0, label: '' };
  }

  /**
   * 每轮请求附加的上下文（很短，不含正文）
   */
  API.context = function () {
    if (cfg().enabled === false) return '';
    var e = resolve();
    var lines = [];
    lines.push('【当前页面】' + (document.title || '') + '｜' + e.label + '｜' +
      location.origin + location.pathname + (safeQuery() ? '?' + safeQuery() : ''));
    if (e.id) lines.push('【当前对象】' + e.type + ' id=' + e.id + '（需要具体内容时读文档，不要瞎猜）');
    var docs = cfg().index;
    if (docs && docs.length) {
      lines.push('【可读文档】' + docs.map(function (d) {
        return d.id + (d.needId ? '(需带 id)' : '') + '：' + d.title;
      }).join('；'));
    }
    return lines.join('\n');
  };

  /* ================= 文档 ================= */

  var cache = {};

  function fetchJSON(url) {
    return fetch(url, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    });
  }

  // 静态说明文档：kb/game/<name>.json
  function kbDoc(name) {
    var key = 'kb:' + name;
    if (cache[key]) return Promise.resolve(cache[key]);
    return fetchJSON(docsRoot() + name + '.json').then(function (d) {
      cache[key] = d;
      return d;
    });
  }

  // 宿主站点数据：/game/data/N.json 这类
  function hostJSON(path) {
    var key = 'h:' + path;
    if (cache[key]) return Promise.resolve(cache[key]);
    return fetchJSON(docsBase() + path.replace(/^\/+/, '')).then(function (d) {
      cache[key] = d;
      return d;
    });
  }

  function text(v, max) {
    var s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
    if (max && s.length > max) s = s.slice(0, max) + '…';
    return s;
  }

  function fmtGame(g) {
    if (!g) return '';
    var o = [];
    o.push('游戏 id ' + g.id + '《' + (g.name_zh || '') + (g.name_en ? ' / ' + g.name_en : '') + '》');
    if (g.version) o.push('当前版本 ' + g.version);
    if (g.category_zh) o.push('分类 ' + g.category_zh);
    if (g.ageRating_zh) o.push('适龄 ' + g.ageRating_zh);
    if (g.type) o.push('类型 ' + (g.type === 'local' ? '本站托管' : '外网链接'));
    if (g.url) o.push('地址 ' + g.url);
    if (g.summary) o.push('一句话 ' + g.summary);
    var desc = text(g.description_zh || g.description_en, 260);
    if (desc) o.push('简介 ' + desc);
    var log = (g.updateLog_zh || [])[0];
    if (log) o.push('最近更新 ' + log.version + '（' + log.date + '）' + text(log.content, 120));
    return o.join('｜');
  }

  var READERS = {
    'site-rules': function () {
      return kbDoc('site-rules').then(function (d) { return text(d.detail || d.text || '', 2400); });
    },
    'data-map': function () {
      return kbDoc('data-map').then(function (d) { return text(d.detail || d.text || '', 2400); });
    },
    'pages': function () {
      return kbDoc('pages').then(function (d) { return text(d.detail || d.text || '', 2000); });
    },
    'game': function (id) {
      var n = parseInt(id, 10);
      if (!(n > 0)) return Promise.reject(new Error('需要游戏 id'));
      return hostJSON('game/data/' + n + '.json').then(fmtGame);
    },
    'author': function (id) {
      var n = parseInt(id, 10);
      if (!(n > 0)) return Promise.reject(new Error('需要作者 id'));
      return hostJSON('authors/data/' + n + '.json').then(function (a) {
        var o = ['作者 id ' + n];
        if (a.name_zh || a.name_en) o.push(text(a.name_zh || a.name_en, 40));
        if (a.bio_zh || a.bio) o.push('简介 ' + text(a.bio_zh || a.bio, 200));
        if (typeof a.games_count === 'number') o.push('已发布 ' + a.games_count + ' 款');
        if (a.level || a.authorlevel) o.push('等级 ' + (a.level || ('Lv.' + a.authorlevel)));
        return o.join('｜');
      });
    },
    'rank': function () {
      var api = 'https://analytics.leleleling.site/api/breakdown?site=1&cmp=1&limit=1000&dim=event&range=30d';
      return Promise.all([fetchJSON(api), hostJSON('main_game_data.json')]).then(function (res) {
        var ev = (res[0] && res[0].breakdowns && res[0].breakdowns.event) || [];
        var arr = res[1] || [];
        var byId = {};
        var byName = {};
        arr.forEach(function (g) {
          byId[String(g.id)] = g.name_zh || g.name_en || ('id ' + g.id);
          if (g.name_zh) byName[String(g.name_zh).toLowerCase()] = g.name_zh;
          if (g.name_en) byName[String(g.name_en).toLowerCase()] = g.name_zh || g.name_en;
        });
        var list = ev.filter(function (x) { return /^play-game[_-]/.test(x.name || ''); })
          .map(function (x) {
            var key = String(x.name).replace(/^play-game[_-]/, '');
            return { label: byId[key] || byName[key.toLowerCase()] || key, n: Number(x.value) || 0 };
          })
          .sort(function (a, b) { return b.n - a.n; })
          .slice(0, 10);
        if (!list.length) return '没有取到榜单数据。';
        return '近 30 天游玩量前 ' + list.length + ' 名：\n' + list.map(function (x, i) {
          return (i + 1) + '. ' + x.label + ' ' + x.n + ' 次';
        }).join('\n') + '\n\n（数据来自站点统计，可直接引用，不要在此基础上另编数字。）';
      });
    },
    'list': function () {
      return hostJSON('main_game_data.json').then(function (arr) {
        var rows = (arr || []).slice(0, 80).map(function (g) {
          return g.id + ' ' + (g.name_zh || '') + (g.version ? ' ' + g.version : '') +
            (g.category_zh ? ' ' + g.category_zh : '');
        });
        return '站内游戏共 ' + (arr || []).length + ' 款（id 名称 版本 分类）：\n' + rows.join('\n') +
          '\n\n（这张表只有 id、名称、版本、分类，没有游玩量或排名；要谈热门请读 rank，' +
          '要说某款具体情况请读 game <id>。）';
      });
    }
  };

  API.read = function (name, arg) {
    name = String(name || '').toLowerCase();
    var fn = READERS[name];
    if (!fn) return Promise.resolve('');
    return fn(arg).catch(function (e) {
      return '（读取 ' + name + (arg ? ' ' + arg : '') + ' 失败：' + ((e && e.message) || '未知原因') + '）';
    });
  };

  /** 文档清单，供提示词里列“能读什么” */
  API.setIndex = function (list) {
    if (!C.site) C.site = {};
    C.site.index = Array.isArray(list) ? list : [];
  };

  /* ================= 默认文档清单 ================= */

  if (!C.site) C.site = {};
  if (!C.site.index) {
    C.site.index = [
      { id: 'game', title: '某款游戏的数据', needId: true },
      { id: 'author', title: '某个作者', needId: true },
      { id: 'list', title: '全部游戏列表' },
      { id: 'rank', title: '近 30 天游玩榜' },
      { id: 'site-rules', title: '站内回复规则' },
      { id: 'data-map', title: '数据都在哪' },
      { id: 'pages', title: '页面与参数' }
    ];
  }

  /* ================= 标记解析 ================= */

  // [[read:game 30]] / [[read：site-rules]]
  var READ_RE = /\[\[read[:：]\s*([a-z0-9_-]{2,24})(?:[\s:：]+([\w.\/-]{1,40}))?\s*\]\]/gi;

  API.parse = function (input) {
    var reads = [];
    var clean = String(input || '').replace(READ_RE, function (_, name, arg) {
      reads.push({ name: String(name).toLowerCase(), arg: arg || '' });
      return '';
    }).replace(/\n{3,}/g, '\n\n').trim();
    return { text: clean, reads: reads };
  };

  /** 把一批读取结果拼成续答上下文 */
  API.buildContext = function (reads) {
    return Promise.all((reads || []).slice(0, 4).map(function (r) {
      return API.read(r.name, r.arg).then(function (body) {
        return { title: r.name + (r.arg ? ' ' + r.arg : ''), body: body };
      });
    })).then(function (list) {
      var parts = list.filter(function (x) { return x.body; }).map(function (x) {
        return '【站点资料 · ' + x.title + '】\n' + x.body;
      });
      if (!parts.length) return '';
      return parts.join('\n\n') +
        '\n\n（以上是刚查到的站点资料，请直接基于它回答我上一个问题，不要复述资料、不要说明查询过程。）';
    });
  };

  API.remaining = function () {
    return maxRounds();
  };
})();