/*!
 * 小了 SDK - 了了了科学实时数据（science.leleleling.site）
 *
 * 为什么单独一个文件：
 *   科普站是独立项目，视频会一直更新，不能把清单写死在知识库里。
 *   这里只做三件事：
 *     1) 读官网公开数据（data/main_video_data.json，10 分钟缓存）；
 *     2) 按用户语言挑出最新几条，补上 YouTube 视频 ID（详情接口里有）；
 *     3) 给前端一段极短的上下文 + 一张数据卡。
 * 站上数据读不到时静默失败，不阻塞聊天，也不要编造视频。
 */
(function () {
  'use strict';

  var NS = window.Xiaole;
  if (!NS) return;

  var S = (NS.science = {});
  var I = NS.i18n;
  var T = function (k, v) { return I ? I.t(k, v) : k; };

  var SITE = 'https://science.leleleling.site';
  var LIST_URL = SITE + '/data/main_video_data.json';
  var DETAIL_BASE = SITE + '/data/videos/data/';
  var TTL = 10 * 60 * 1000;
  var KEY = 'xl-free-sci-list';

  function cGet(key, ttl) {
    try {
      var raw = sessionStorage.getItem(key);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || Date.now() - o.t > ttl) return null;
      if (!o.v) return null;
      if (o.v.expire && Date.now() > o.v.expire) return null;
      return o.v;
    } catch (e) { return null; }
  }

  function cSet(key, v, expireAt) {
    try {
      sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), v: v, expire: expireAt || 0 }));
    } catch (e) {}
  }

  function jget(url, ms) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, ms || 8000);
    var opt = { cache: 'no-store', headers: { Accept: 'application/json' } };
    if (ctl) opt.signal = ctl.signal;
    return fetch(url, opt).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).finally(function () { clearTimeout(timer); });
  }

  var en = function () { return !!(I && I.en); };

  // ytId -> {title, date}：视频卡要标题时先来这里查，不用再去第三方接口
  var BY_YT = {};

  function titleOf(v) {
    return en() ? (v.title_en || v.title_zh || '') : (v.title_zh || v.title_en || '');
  }

  /** 站上详情里取 YouTube ID：sources[].embed = https://www.youtube.com/embed/<id> */
  function ytIdFrom(detail) {
    var src = (detail && detail.sources) || [];
    for (var i = 0; i < src.length; i++) {
      if (String(src[i].platform || '').toLowerCase() === 'youtube') {
        var e = String(src[i].embed || src[i].url || '');
        var m = e.match(/[\/=]([A-Za-z0-9_-]{11})(?:[?&#]|$)/);
        if (m) return m[1];
      }
    }
    return '';
  }

  /* ================= 读取 ================= */

  S.list = function () {
    var hit = cGet(KEY, TTL);
    if (hit) return Promise.resolve(hit);
    return jget(LIST_URL, 10000).then(function (arr) {
      var list = Array.isArray(arr) ? arr : [];
      // 主表可能是瘦索引，没有 ID 也没关系，详情里再补
      cSet(KEY, { list: list, at: Date.now() }, 0);
      return { list: list, at: Date.now() };
    });
  };

  /** 挑出"主语言 + 长视频"的最近 n 条，并补 YouTube ID */
  S.latest = function (n) {
    n = n || 3;
    var lang = en() ? 'en' : 'zh';
    return S.list().then(function (data) {
      var all = (data && data.list) || [];
      function pick(type, la) {
        return all.filter(function (v) {
          return String(v.lang || '') === la && String(v.type || '') === type;
        }).sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
      }
      // 主语言长视频优先，不够时用另一语言/短视频补
      var pool = pick('long', lang).concat(pick('short', lang), pick('long', en() ? 'zh' : 'en'));
      // 同一期有中文长版/英文版/Shorts 好几个文件，这里按 series 去重，避免"一期占三条"
      var seen = {};
      var out = [];
      for (var i = 0; i < pool.length && out.length < n; i++) {
        var v = pool[i];
        var key = v.series || v.id;
        if (!v.id || seen[key]) continue;
        seen[key] = 1;
        out.push(v);
      }
      return Promise.all(all.map(function (v) {
        return jget(DETAIL_BASE + encodeURIComponent(v.id) + '.json', 8000)
          .then(function (d) { return { v: v, d: d, yt: ytIdFrom(d) }; })
          .catch(function () { return { v: v, d: null, yt: '' }; });
      })).then(function (allItems) {
        // 顺手把全站视频的 YouTube ID → 标题记下来，视频卡就不用再问 YouTube 要标题了
        allItems.forEach(function (it) {
          if (it.yt) BY_YT[it.yt] = { title: titleOf(it.v), date: it.v.date || '', id: it.v.id };
        });
        var byId = {};
        allItems.forEach(function (it) { byId[it.v.id] = it; });
        return out.map(function (v) { return byId[v.id] || { v: v, d: null, yt: '' }; });
      });
    });
  };

  /** 给视频卡用：按 YouTube ID 查标题（标题来自官网数据，不是猜的） */
  S.byYt = function (ytId) {
    return BY_YT[String(ytId || '')] || null;
  };

  /* ================= 意图识别 ================= */

  S.detect = function (text) {
    var s = String(text || '');
    // "最新一期""上一期""更新了吗"这类没带"视频"两个字，但问的就是片单，也要读
    var vague = /(最新|最近|上一?期|哪一期|哪期|几期|更新|新视频|片单|分集|讲过什|有什么片|看过什)/.test(s)
      || /(latest|newest|new (video|episode)|which episode|how many episodes|what have you (made|published)|last episode)/i.test(s);
    if (!/(了了了科学|lelele science|科普|频道|视频|youtube|油管|短片|shorts|video|channel)/i.test(s) && !vague) return false;
    // 排除"生图/画图"这类：用户要图不要视频
    if (/(画|生成图片|配图|海报|logo)/i.test(s) && !/(视频|频道|科普)/i.test(s)) return false;
    return true;
  };

  /* ================= 给前端用 ================= */

  /**
   * 返回 { ok, rows, context, title, site, videos }
   * rows/context 已经按当前语言组织好，直接塞给模型与数据卡。
   */
  S.brief = function () {
    return S.latest(3).then(function (items) {
      if (!items || !items.length) throw new Error('empty');

      var rows = items.map(function (it) {
        var t = titleOf(it.v);
        var d = it.v.duration ? ' · ' + it.v.duration : '';
        return { k: t + d, v: it.v.date || '' };
      });
      rows.push({ k: en() ? 'Website' : '官网', v: 'science.leleleling.site' });

      var lines = items.map(function (it, i) {
        var parts = [];
        parts.push((i + 1) + '. ' + titleOf(it.v));
        if (it.v.date) parts.push(it.v.date);
        if (it.v.duration) parts.push(it.v.duration);
        parts.push(it.v.type === 'short' ? 'Shorts' : 'long');
        parts.push('YouTube ID ' + (it.yt || '（没取到）'));
        if (it.d) {
          var hook = en() ? (it.d.hook_en || '') : (it.d.hook || '');
          if (hook) parts.push(String(hook).replace(/\s+/g, ' ').slice(0, 90));
        }
        return parts.join(' · ');
      });
      var total = '?';
      try {
        total = items.length;
      } catch (e) {}

      var head = en()
        ? '[Lelele Science · live data from ' + SITE + '/ · fetched just now]'
        : '【了了了科学 · 刚读了官网 ' + SITE + '/ 】';
      var body = (en()
        ? 'Latest ' + total + ' videos (newest first):\n'
        : '官网最新 ' + total + ' 条（新的在前）：\n') + lines.join('\n');
      var tail = en()
        ? '\nRules: answer with these real titles/dates only; "latest" = item 1; emit [[yt:ID]] on its own line for the video you mention (max 2); never invent videos; the site also has long.html (long-form) and shorts.html (Shorts) pages. Give https://science.leleleling.site/ as the website.'
        : '\n规则：只按上面这份真实清单回答，不要编造；"最新一期"就是第 1 条；提到哪条就在单独一行输出 [[yt:视频ID]]（最多两个），卡片必须和正文同一条；官网还有 long.html（横屏长视频）与 shorts.html（Shorts）两个子页；给官网时用 https://science.leleleling.site/ 。';

      return {
        ok: true,
        tool: 'science',
        title: en() ? 'Lelele Science · latest videos' : '了了了科学 · 最新视频',
        site: SITE + '/',
        siteName: en() ? 'Science site' : '科普官网',
        rows: rows,
        videos: items.map(function (it) {
          return { id: it.v.id, title: titleOf(it.v), date: it.v.date, type: it.v.type, yt: it.yt };
        }),
        context: head + '\n' + body + tail
      };
    });
  };

  S.clearCache = function () {
    try { sessionStorage.removeItem(KEY); } catch (e) {}
  };
})();