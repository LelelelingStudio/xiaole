/*!
 * 小了 - 免注册前端数据工具
 * 只用「不需要 key、允许跨域」的公开接口，失败静默降级，绝不阻塞聊天。
 */
(function () {
  'use strict';

  var NS = (window.Xiaole = window.Xiaole || {});
  var C = NS.config || {};
  var I = NS.i18n;
  var T = function (k, v) { return I ? I.t(k, v) : k; };

  var API = (NS.freeapi = {});
  var mem = {};

  function cGet(key, ttl) {
    try {
      var raw = sessionStorage.getItem('xl-free-' + key);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || Date.now() - o.t > ttl) return null;
      return o.v;
    } catch (e) { return null; }
  }

  function cSet(key, v) {
    try { sessionStorage.setItem('xl-free-' + key, JSON.stringify({ t: Date.now(), v: v })); } catch (e) {}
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

  // 中文城市名 → 经纬度（Open-Meteo 的地理编码，免 key、CORS *）
  function geocode(name) {
    var key = 'geo-' + name;
    var hit = cGet(key, 6 * 3600 * 1000);
    if (hit) return Promise.resolve(hit);
    return jget('https://geocoding-api.open-meteo.com/v1/search?count=1&language=' +
      (I && I.en ? 'en' : 'zh') + '&format=json&name=' + encodeURIComponent(name)).then(function (d) {
      var r = (d && d.results && d.results[0]) || null;
      if (!r) return null;
      var out = { name: r.name, country: r.country, lat: r.latitude, lon: r.longitude, admin: r.admin1 || '' };
      cSet(key, out);
      return out;
    });
  }

  function approxCity() {
    var hit = cGet('ip', 30 * 60 * 1000);
    if (hit) return Promise.resolve(hit);
    return jget('https://ipwho.is/').then(function (d) {
      if (!d || d.success === false) return null;
      var out = { city: d.city, region: d.region, country: d.country, lat: d.latitude, lon: d.longitude, ip: d.ip };
      cSet('ip', out);
      return out;
    });
  }

  var WCODE = {
    zh: { 0: '晴', 1: '大致晴', 2: '多云', 3: '阴', 45: '有雾', 48: '雾凇', 51: '小毛毛雨', 53: '毛毛雨', 55: '大毛毛雨', 56: '冻毛毛雨', 57: '强冻毛毛雨', 61: '小雨', 63: '中雨', 65: '大雨', 66: '冻雨', 67: '强冻雨', 71: '小雪', 73: '中雪', 75: '大雪', 77: '雪粒', 80: '阵雨', 81: '强阵雨', 82: '暴雨', 85: '阵雪', 86: '强阵雪', 95: '雷阵雨', 96: '雷阵雨伴冰雹', 99: '强雷暴伴冰雹' },
    en: { 0: 'Clear', 1: 'Mostly clear', 2: 'Partly cloudy', 3: 'Overcast', 45: 'Fog', 48: 'Rime fog', 51: 'Light drizzle', 53: 'Drizzle', 55: 'Heavy drizzle', 56: 'Freezing drizzle', 57: 'Freezing drizzle', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Freezing rain', 67: 'Freezing rain', 71: 'Light snow', 73: 'Snow', 75: 'Heavy snow', 77: 'Snow grains', 80: 'Showers', 81: 'Heavy showers', 82: 'Violent showers', 85: 'Snow showers', 86: 'Heavy snow showers', 95: 'Thunderstorm', 96: 'Thunderstorm with hail', 99: 'Severe thunderstorm with hail' }
  };

  API.weather = function (city) {
    var p = city ? geocode(city) : approxCity().then(function (x) {
      return x ? { name: x.city, country: x.country, lat: x.lat, lon: x.lon } : null;
    });
    return Promise.resolve(p).then(function (g) {
      if (!g) throw new Error('no place');
      var key = 'wx-' + g.lat.toFixed(2) + '-' + g.lon.toFixed(2);
      var hit = cGet(key, 10 * 60 * 1000);
      var get = hit ? Promise.resolve(hit) : jget('https://api.open-meteo.com/v1/forecast?latitude=' + g.lat +
        '&longitude=' + g.lon + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m' +
        '&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=3').then(function (d) {
        cSet(key, d);
        return d;
      });
      return get.then(function (d) {
        var cur = d.current || {};
        var daily = d.daily || {};
        var lang = I && I.en ? 'en' : 'zh';
        var desc = (WCODE[lang][cur.weather_code] || '—');
        var place = (g.name || '') + (g.admin && g.admin !== g.name ? '，' + g.admin : '');
        var rows = [
          { k: lang === 'en' ? 'Now' : '现在', v: Math.round(cur.temperature_2m) + '°C · ' + desc },
          { k: lang === 'en' ? 'Feels like' : '体感', v: Math.round(cur.apparent_temperature) + '°C' },
          { k: lang === 'en' ? 'Humidity' : '湿度', v: Math.round(cur.relative_humidity_2m) + '%' },
          { k: lang === 'en' ? 'Wind' : '风速', v: Math.round(cur.wind_speed_10m) + ' km/h' }
        ];
        if (daily.time) {
          for (var i = 0; i < Math.min(3, daily.time.length); i++) {
            rows.push({
              k: (i === 0 ? (lang === 'en' ? 'Today' : '今天') : daily.time[i].slice(5)) ,
              v: Math.round(daily.temperature_2m_min[i]) + '~' + Math.round(daily.temperature_2m_max[i]) + '°C · ' +
                (WCODE[lang][daily.weather_code[i]] || '—')
            });
          }
        }
        var ctx = (lang === 'en'
          ? 'Live weather for ' + g.name + ' (' + new Date().toISOString().slice(0, 10) + '): '
          : '实时天气（' + g.name + '，' + new Date().toISOString().slice(0, 10) + '）：')
          + rows.map(function (r) { return r.k + ' ' + r.v; }).join('；') +
          '。数据来源 Open-Meteo。回答时直接用这些数据，不要编造。';
        return {
          ok: true, tool: 'weather', title: T('free.weather') + ' · ' + g.name,
          rows: rows, site: 'https://open-meteo.com/', siteName: 'Open-Meteo', context: ctx
        };
      });
    });
  };

  API.wiki = function (q) {
    var lang = I && I.en ? 'en' : 'zh';
    var host = lang === 'en' ? 'en.wikipedia.org' : 'zh.wikipedia.org';
    var key = 'wiki-' + lang + '-' + q;
    var hit = cGet(key, 12 * 3600 * 1000);
    var get = hit ? Promise.resolve(hit) : jget('https://' + host + '/w/api.php?action=query&format=json&origin=*' +
      '&generator=search&gsrsearch=' + encodeURIComponent(q) + '&gsrlimit=1&prop=extracts|info|pageimages' +
      '&inprop=url&piprop=thumbnail&pithumbsize=240&exintro=1&explaintext=1&redirects=1').then(function (d) {
      cSet(key, d); return d;
    });
    return get.then(function (d) {
      var pages = (d && d.query && d.query.pages) || {};
      var p = null;
      Object.keys(pages).forEach(function (k) { if (!p) p = pages[k]; });
      if (!p || !p.extract) throw new Error('no page');
      var text = String(p.extract).replace(/\s+/g, ' ').slice(0, 600);
      return {
        ok: true, tool: 'wiki', title: T('free.wiki') + ' · ' + p.title,
        rows: [{ k: p.title, v: text + (text.length >= 600 ? '…' : '') }],
        thumb: p.thumbnail && p.thumbnail.source,
        site: p.fullurl || ('https://' + host), siteName: 'Wikipedia',
        context: (lang === 'en' ? 'Wikipedia extract: ' : '维基百科摘要：') + p.title + ' — ' + text
      };
    });
  };

  var CUR = [
    { code: 'CNY', names: ['人民币', '元', 'rmb', 'cny', 'yuan'] },
    { code: 'USD', names: ['美元', '美金', 'usd', 'dollar'] },
    { code: 'EUR', names: ['欧元', 'eur', 'euro'] },
    { code: 'JPY', names: ['日元', 'jpy', 'yen'] },
    { code: 'GBP', names: ['英镑', 'gbp', 'pound'] },
    { code: 'KRW', names: ['韩元', 'krw', 'won'] },
    { code: 'HKD', names: ['港币', '港元', 'hkd'] }
  ];

  function findCur(text, fallback) {
    var s = String(text || '').toLowerCase();
    for (var i = 0; i < CUR.length; i++) {
      for (var j = 0; j < CUR[i].names.length; j++) {
        if (s.indexOf(CUR[i].names[j]) >= 0) return CUR[i].code;
      }
    }
    return fallback;
  }

  API.fx = function (text) {
    var base = 'USD';
    var s = String(text || '').toLowerCase();
    if (/人民币|rmb|cny|元/.test(s)) base = 'CNY';
    if (/欧元|eur/.test(s)) base = 'EUR';
    if (/日元|jpy/.test(s)) base = 'JPY';
    if (/英镑|gbp/.test(s)) base = 'GBP';
    var key = 'fx-' + base;
    var hit = cGet(key, 30 * 60 * 1000);
    var get = hit ? Promise.resolve(hit) : jget('https://open.er-api.com/v6/latest/' + base).then(function (d) {
      cSet(key, d); return d;
    });
    return get.then(function (d) {
      if (!d || !d.rates) throw new Error('no fx');
      var lang = I && I.en ? 'en' : 'zh';
      var want = ['CNY', 'USD', 'EUR', 'JPY', 'GBP', 'KRW', 'HKD'].filter(function (c) { return c !== base; });
      var rows = want.slice(0, 6).map(function (c) {
        return { k: '1 ' + base + ' → ' + c, v: (d.rates[c] || 0).toFixed(c === 'JPY' || c === 'KRW' ? 2 : 4) };
      });
      var ctx = (lang === 'en' ? 'Live exchange rates (base ' + base + ', ' + (d.time_last_update_utc || '') + '): ' : '实时汇率（基准 ' + base + '）：') +
        rows.map(function (r) { return r.k + ' ' + r.v; }).join('；') + '。数据来源 open.er-api.com。';
      return { ok: true, tool: 'fx', title: T('free.fx') + ' · ' + base, rows: rows, site: 'https://www.exchangerate-api.com/', siteName: 'open.er-api.com', context: ctx };
    });
  };

  API.crypto = function (text) {
    var s = String(text || '').toLowerCase();
    var ids = [];
    if (/bitcoin|btc|比特币/.test(s)) ids.push('bitcoin');
    if (/ethereum|eth|以太坊|以太币/.test(s)) ids.push('ethereum');
    if (/dogecoin|doge|狗狗币/.test(s)) ids.push('dogecoin');
    if (/solana|sol/.test(s)) ids.push('solana');
    if (!ids.length) ids = ['bitcoin', 'ethereum'];
    var vs = /美元|usd/.test(s) ? 'usd' : 'cny';
    var key = 'cg-' + ids.join(',') + '-' + vs;
    var hit = cGet(key, 10 * 60 * 1000);
    var get = hit ? Promise.resolve(hit) : jget('https://api.coingecko.com/api/v3/simple/price?ids=' +
      ids.join(',') + '&vs_currencies=' + vs + '&include_24hr_change=true').then(function (d) { cSet(key, d); return d; });
    return get.then(function (d) {
      var lang = I && I.en ? 'en' : 'zh';
      var rows = ids.map(function (id) {
        var o = d[id] || {};
        return { k: id, v: (o[vs] != null ? o[vs].toLocaleString() + ' ' + vs.toUpperCase() : '—') +
          (o[vs + '_24h_change'] != null ? ' · 24h ' + o[vs + '_24h_change'].toFixed(2) + '%' : '') };
      });
      return {
        ok: true, tool: 'crypto', title: T('free.crypto'), rows: rows,
        site: 'https://www.coingecko.com/', siteName: 'CoinGecko',
        context: (lang === 'en' ? 'Live crypto prices: ' : '实时币价：') + rows.map(function (r) { return r.k + ' ' + r.v; }).join('；') +
          '。仅供参考，不是投资建议，数据来源 CoinGecko。'
      };
    });
  };

  API.book = function (q) {
    var key = 'book-' + q;
    var hit = cGet(key, 12 * 3600 * 1000);
    var get = hit ? Promise.resolve(hit) : jget('https://openlibrary.org/search.json?limit=3&q=' + encodeURIComponent(q)).then(function (d) { cSet(key, d); return d; });
    return get.then(function (d) {
      var docs = (d && d.docs) || [];
      if (!docs.length) throw new Error('no book');
      var rows = docs.slice(0, 3).map(function (b) {
        return { k: b.title + (b.author_name ? ' · ' + b.author_name[0] : ''), v: (b.first_publish_year || '') + (b.edition_count ? ' · ' + b.edition_count + ' editions' : '') };
      });
      return { ok: true, tool: 'book', title: T('free.book'), rows: rows, site: 'https://openlibrary.org/', siteName: 'Open Library',
        context: '书籍检索结果：' + rows.map(function (r) { return r.k + ' ' + r.v; }).join('；') };
    });
  };

  API.paper = function (q) {
    var key = 'paper-' + q;
    var hit = cGet(key, 12 * 3600 * 1000);
    var get = hit ? Promise.resolve(hit) : jget('https://api.openalex.org/works?per_page=3&search=' + encodeURIComponent(q)).then(function (d) { cSet(key, d); return d; });
    return get.then(function (d) {
      var rows = ((d && d.results) || []).map(function (w) {
        return { k: w.title, v: (w.publication_year || '') + ' · ' + (w.cited_by_count || 0) + ' citations' };
      });
      if (!rows.length) throw new Error('no paper');
      return { ok: true, tool: 'paper', title: T('free.paper'), rows: rows, site: 'https://openalex.org/', siteName: 'OpenAlex',
        context: '论文检索：' + rows.map(function (r) { return r.k + ' (' + r.v + ')'; }).join('；') };
    });
  };

  API.archive = function (url) {
    var key = 'arc-' + url;
    var hit = cGet(key, 6 * 3600 * 1000);
    return (hit ? Promise.resolve(hit) : jget('https://archive.org/wayback/available?url=' + encodeURIComponent(url)).then(function (d) { cSet(key, d); return d; }))
      .then(function (d) {
        var c = d && d.archived_snapshots && d.archived_snapshots.closest;
        if (!c) throw new Error('no snapshot');
        return {
          ok: true, tool: 'archive', title: T('free.archive'),
          rows: [{ k: c.timestamp, v: c.url }], site: c.url, siteName: 'Wayback Machine',
          context: '网页存档：' + url + ' 最近一次快照 ' + c.timestamp + '（' + c.url + '）'
        };
      });
  };

  API.quake = function () {
    var hit = cGet('quake', 10 * 60 * 1000);
    return (hit ? Promise.resolve(hit) : jget('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/significant_month.geojson').then(function (d) { cSet('quake', d); return d; }))
      .then(function (d) {
        var fs = (d && d.features) || [];
        if (!fs.length) throw new Error('no quake');
        var rows = fs.slice(0, 4).map(function (f) {
          var p = f.properties || {};
          return { k: new Date(p.time).toISOString().slice(0, 10), v: 'M' + (p.mag != null ? p.mag.toFixed(1) : '?') + ' · ' + (p.place || '') };
        });
        return { ok: true, tool: 'quake', title: T('free.quake'), rows: rows, site: 'https://earthquake.usgs.gov/', siteName: 'USGS',
          context: '近 30 天全球显著地震：' + rows.map(function (r) { return r.k + ' ' + r.v; }).join('；') };
      });
  };

  API.dev = function (text) {
    var s = String(text || '');
    var npm = s.match(/(?:npm\s+|npm包\s*)([\w@/.-]+)/i);
    if (npm) {
      var name = npm[1].replace(/^npm\s+/i, '');
      return jget('https://registry.npmjs.org/' + encodeURIComponent(name).replace('%40', '@')).then(function (d) {
        var latest = (d['dist-tags'] || {}).latest;
        return { ok: true, tool: 'dev', title: 'npm · ' + (d.name || name),
          rows: [{ k: 'latest', v: latest || '—' }, { k: 'description', v: String(d.description || '').slice(0, 160) }],
          site: 'https://www.npmjs.com/package/' + name, siteName: 'npm',
          context: 'npm 包 ' + name + ' 最新版本 ' + latest + '：' + (d.description || '') };
      });
    }
    var pip = s.match(/(?:pypi\s+|pip\s+install\s+)([\w.-]+)/i);
    if (pip) {
      var pn = pip[1];
      return jget('https://pypi.org/pypi/' + encodeURIComponent(pn) + '/json').then(function (d) {
        var info = d.info || {};
        return { ok: true, tool: 'dev', title: 'PyPI · ' + (info.name || pn),
          rows: [{ k: 'version', v: info.version || '—' }, { k: 'summary', v: String(info.summary || '').slice(0, 160) }],
          site: info.project_url || ('https://pypi.org/project/' + pn + '/'), siteName: 'PyPI',
          context: 'PyPI 包 ' + pn + ' 版本 ' + info.version + '：' + (info.summary || '') };
      });
    }
    return Promise.reject(new Error('no package'));
  };

  /* ============ 了了了游实时榜单（analytics 已放行 *.leleleling.site） ============ */

  var RANK_API = 'https://analytics.leleleling.site/api/breakdown?site=1&cmp=1&limit=1000&dim=event&range=30d';
  var GAME_DB = 'https://game.leleleling.site/main_game_data.json';

  API.detectGameRank = function (text) {
    var s = String(text || '');
    var aboutGame = /(了了了游|游戏|game|小游戏)/i.test(s);
    var aboutRank = /(排行|排名|榜单|榜|热榜|top\s*10|top\s*3|ranking|leaderboard|most played|热门)/i.test(s);
    return !!(aboutGame && aboutRank);
  };

  API.gameRanking = function () {
    var cacheKey = 'game-rank-30d';
    var hit = cGet(cacheKey, 10 * 60 * 1000);
    if (hit) return Promise.resolve(hit);

    return Promise.all([jget(RANK_API, 12000), jget(GAME_DB, 12000)]).then(function (res) {
      var events = (res[0] && res[0].breakdowns && res[0].breakdowns.event) || [];
      var catalog = res[1] || [];
      if (!events.length) throw new Error('no events');

      // 与官网排行榜同口径：事件名里的 id / 中英文名 / 旧名都归一到同一款游戏
      var lookup = {};
      var display = function (g) { return g.name_zh || g.name || g.name_en || ''; };
      catalog.forEach(function (g) {
        [g.id, g.name_zh, g.name_en, g.name, g.title].concat(g.previousNames || []).forEach(function (n) {
          if (n) lookup[String(n).trim().toLowerCase()] = display(g);
        });
      });

      var agg = {};
      events.forEach(function (e) {
        var name = String(e.name || '');
        if (name.indexOf('play-game_') !== 0) return;
        var raw = name.slice(10);
        var label = lookup[raw.trim().toLowerCase()] || raw;
        if (!agg[label]) agg[label] = { play: 0, visits: 0 };
        agg[label].play += Number(e.value) || 0;
        agg[label].visits += Number(e.visits) || 0;
      });

      var list = Object.keys(agg).map(function (k) {
        return { name: k, play: agg[k].play, visits: agg[k].visits };
      }).sort(function (a, b) { return b.play - a.play; });

      var top = list.slice(0, 10);
      var en = !!(I && I.en);
      var unit = en ? ' plays' : ' 次';
      var rows = top.map(function (g, i) {
        return { k: (i + 1) + '. ' + g.name, v: g.play + unit };
      });
      var when = new Date();
      var dateStr = when.getFullYear() + '-' + String(when.getMonth() + 1).padStart(2, '0') + '-' + String(when.getDate()).padStart(2, '0');
      var topLine = top.slice(0, 5).map(function (g, i) {
        return (i + 1) + '. ' + g.name + ' ' + g.play + unit;
      }).join(en ? '; ' : '；');

      var out = {
        ok: true, tool: 'ranking', title: T('free.rankingTitle') || '了了了游 · 近 30 天游玩榜',
        site: 'https://game.leleleling.site',
        rows: rows,
        text: topLine,
        context: en
          ? '[Lelele Game live ranking · plays in the last 30 days · fetched ' + dateStr + ']\n' +
            catalog.length + ' games on the platform. Top 5 by plays: ' + topLine + '\n' +
            '(Freshly fetched from the live stats API. When asked about rankings/top 3/popular games, answer with names and play counts directly; you may mention the site also has Overall / Favorites / Plays tabs.)'
          : '【了了了游实时榜单 · 近 30 天游玩次数 · 抓取于 ' + dateStr + '】\n' +
            '全站 ' + catalog.length + ' 款游戏；游玩榜前 5：' + topLine + '\n' +
            '（这是刚刚实时抓取的官网统计数据，问排行/前三/热门直接给名次和次数；另可提示用户官网还有总榜、收藏榜、游玩榜三栏。）'
      };
      cSet(cacheKey, out);
      return out;
    });
  };

  /* ================= 意图识别 ================= */

  function cityFrom(text) {
    var s = String(text || '');
    var m = s.match(/(?:天气|气温|weather|forecast|temperature)[^，。,.?!?]{0,12}?(?:在|in|of)?\s*([\u4e00-\u9fa5]{2,8}|[A-Za-z][A-Za-z .'-]{1,20})/i);
    if (m) {
      var c = (m[1] || '').replace(/(今天|明天|后天|现在|怎么样|如何|咋样|的天气|天气|冷不冷|热不热)/g, '')
        .replace(/^(in|at|for|of)\s+/i, '')
        .replace(/\b(today|tomorrow|tonight|now|this week|like|please)\b/ig, '')
        .replace(/\s+/g, ' ').trim();
      if (c && !/^(天气|怎么样|如何|今天|明天|in|at|for|of)$/i.test(c)) return c;
    }
    var before = s.match(/([\u4e00-\u9fa5]{2,8})(?:今天|明天|后天|现在|这周)?的?天气/);
    if (before) {
      var c2 = String(before[1] || '').replace(/(今天|明天|后天|现在|这周|的)/g, '').trim();
      if (c2) return c2;
    }
    var en = s.match(/weather\s*(?:in|for|of)?\s*([A-Za-z][A-Za-z .'-]{1,20})/i);
    if (en) {
      var c3 = en[1].replace(/^(in|at|for|of)\s+/i, '')
        .replace(/\b(today|tomorrow|tonight|now|this week|like|please)\b/ig, '')
        .replace(/\s+/g, ' ').trim();
      if (c3) return c3;
    }
    return '';
  }

  API.detect = function (text) {
    var s = String(text || '');
    if (/(天气|气温|下雨|下雪|冷不冷|热不热|weather|temperature|forecast|rain|snow)/i.test(s)) {
      return { tool: 'weather', run: function () { return API.weather(cityFrom(s)); } };
    }
    if (/(汇率|兑换|换汇|exchange rate|currency)/i.test(s)) {
      return { tool: 'fx', run: function () { return API.fx(s); } };
    }
    if (/(比特币|以太坊|狗狗币|币价|bitcoin|ethereum|dogecoin|crypto)/i.test(s)) {
      return { tool: 'crypto', run: function () { return API.crypto(s); } };
    }
    if (/(维基百科|维基|wiki)\b/i.test(s)) {
      var q1 = s.replace(/.*?(维基百科|维基|wiki)/i, '').replace(/[？?。.]/g, '').trim();
      if (q1) return { tool: 'wiki', run: function () { return API.wiki(q1.slice(0, 40)); } };
    }
    if (/(地震|earthquake)/i.test(s)) return { tool: 'quake', run: function () { return API.quake(); } };
    if (/(网页存档|存档|快照|wayback|archive)/i.test(s)) {
      var u = s.match(/https?:\/\/[^\s，。]+/);
      if (u) return { tool: 'archive', run: function () { return API.archive(u[0]); } };
    }
    if (/\b(npm|pypi|pip install)\b/i.test(s)) {
      return { tool: 'dev', run: function () { return API.dev(s); } };
    }
    return null;
  };

  /* ================= YouTube 探测 ================= */

  var YT_ID = 'WlydXS5E8w0';
  var ytCache = null;

  // 图片探测：不依赖 CORS，能加载缩略图就说明这个网络能到 YouTube
  function imgPing(url, ms) {
    return new Promise(function (resolve) {
      var done = false;
      var img = new Image();
      var timer = setTimeout(function () { if (!done) { done = true; resolve(false); } }, ms || 6000);
      img.onload = function () { if (!done) { done = true; clearTimeout(timer); resolve(true); } };
      img.onerror = function () { if (!done) { done = true; clearTimeout(timer); resolve(false); } };
      img.src = url;
    });
  }

  function jtext(url, ms) {
    return new Promise(function (resolve, reject) {
      var ac = null;
      try { ac = new AbortController(); } catch (e) {}
      var timer = setTimeout(function () { try { ac && ac.abort(); } catch (e) {} reject(new Error('timeout')); }, ms || 8000);
      fetch(url, { signal: ac ? ac.signal : undefined, cache: 'no-store' })
        .then(function (r) { clearTimeout(timer); if (!r.ok) throw new Error('http ' + r.status); return r.text(); })
        .then(resolve).catch(reject);
    });
  }

  function netPing(url, ms) {
    return new Promise(function (resolve) {
      var done = false;
      var ac = null;
      try { ac = new AbortController(); } catch (e) {}
      var timer = setTimeout(function () { if (done) return; done = true; try { ac && ac.abort(); } catch (e) {} resolve(false); }, ms || 6000);
      fetch(url, { mode: 'no-cors', cache: 'no-store', signal: ac ? ac.signal : undefined })
        .then(function () { if (done) return; done = true; clearTimeout(timer); resolve(true); })
        .catch(function () { if (done) return; done = true; clearTimeout(timer); resolve(false); });
    });
  }

  API.probeYouTube = function () {
    if (ytCache) return Promise.resolve(ytCache);
    var saved = cGet('yt', 30 * 60 * 1000);
    if (saved) { ytCache = saved; return Promise.resolve(saved); }

    var fallback = function () {
      return Promise.all([
        imgPing('https://i.ytimg.com/vi/' + YT_ID + '/hqdefault.jpg', 6000),
        netPing('https://www.youtube.com/favicon.ico', 6000)
      ]).then(function (r) {
        var ok = !!(r[0] || r[1]);
        ytCache = { ok: ok, id: YT_ID, title: T('yt.fallbackTitle'), author: T('yt.fallbackAuthor'), authorUrl: 'https://www.youtube.com/@LeleleScience' };
        API._ytMeta = ytCache;
        cSet('yt', ytCache);
        return ytCache;
      });
    };

    return jget('https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=' + YT_ID + '&format=json', 6000)
      .then(function (d) {
        ytCache = { ok: true, id: YT_ID, title: d.title, author: d.author_name, authorUrl: d.author_url };
        cSet('yt', ytCache);
        API._ytMeta = ytCache;
        return ytCache;
      })
      .catch(fallback);
  };

  /** 单条视频的标题/作者：按 id 取 oembed，失败就返回空标题（不冒用别的视频信息） */
  API.probeVideo = function (id) {
    id = String(id || '').trim();
    if (!id) return Promise.resolve(null);
    var key = 'vid:' + id;
    // 科普站自己的数据里就有这条的标题，排在最前（比缓存、比第三方都准）
    var sci = NS.science && NS.science.byYt ? NS.science.byYt(id) : null;
    if (sci && sci.title) {
      var local = { id: id, ok: true, title: sci.title, author: T('yt.fallbackAuthor') };
      cSet(key, local);
      return Promise.resolve(local);
    }
    var hit = cGet(key, 12 * 3600 * 1000);
    if (hit && hit.title) return Promise.resolve(hit);
    // 2) noembed 带 CORS，能直接读；YouTube 官方 oembed 在浏览器里通常被跨域挡住，放最后
    return jget('https://noembed.com/embed?url=https://www.youtube.com/watch?v=' + encodeURIComponent(id), 6000)
      .then(function (d) {
        if (!d || !d.title) throw new Error('no title');
        var out = { id: id, ok: true, title: d.title, author: d.author_name || '' };
        cSet(key, out);
        return out;
      })
      .catch(function () { return null; })
      .then(function (got) {
        if (got) return got;
        return jget('https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=' + encodeURIComponent(id) + '&format=json', 6000).then(function (d) {
          var out = { id: id, ok: true, title: d.title || '', author: d.author_name || '' };
          cSet(key, out);
          return out;
        });
      })
      .then(function (d) {
        var out = { id: id, ok: true, title: d.title || '', author: d.author_name || '' };
        cSet(key, out);
        return out;
      })
      .catch(function () {
        // 失败不写缓存：接口偶尔抽一下，别让一张空白卡挂 12 小时
        return { id: id, ok: false, title: '', author: '' };
      });
  };

  API.youtube = function () {
    return API.probeYouTube().then(function (y) {
      return {
        ok: true, tool: 'yt', title: T('yt.title'),
        rows: [
          { k: y.title || T('yt.fallbackTitle'), v: '@LeleleScience' },
          { k: (I && I.en) ? 'Website' : '官网', v: 'science.leleleling.site' }
        ],
        site: 'https://science.leleleling.site/', siteName: (I && I.en) ? 'Science site' : '科普官网',
        context: (I && I.en)
          ? 'Studio science channel "Lelele Science": website https://science.leleleling.site/ · YouTube https://www.youtube.com/@LeleleScience — videos include "' + (y.title || T('yt.fallbackTitle')) + '" and "What Is GitHub, Really?". Give the website link first, then YouTube.'
          : '工作室的科普频道「了了了科学 Lelele Science」：官网 https://science.leleleling.site/ ，YouTube https://www.youtube.com/@LeleleScience 。' +
            '已上线《AI 开始研究数学家的难题了？》和《GitHub 是什么？不只是程序员的代码网站》。回答时先给官网链接，再看片需求给 YouTube。'
      };
    });
  };


  /* ===== 工作室官网实时详情（免 key 的网页转文本） ===== */
  var SITES = [
    { id: 'game', aliases: ['了了了游', 'lelele game', '游戏平台', '小游戏'], url: 'https://game.leleleling.site' },
    { id: 'read', aliases: ['了了了读', 'lelele read', '阅读', '读书'], url: 'https://read.leleleling.site' },
    { id: 'farmer', aliases: ['happy farmer', '爱种地的农民', '农场'], url: 'https://happyfarmer.game.leleleling.site' },
    { id: 'timepin', aliases: ['timepin', '时光扣', '任务管理'], url: 'https://timepin-tools.leleleling.site' },
    { id: 'lsfp', aliases: ['lsfp', '图片格式', '压缩'], url: 'https://lsfp.leleleling.site' },
    { id: 'search', aliases: ['了了了搜', 'lelele search', '聚合搜索'], url: 'https://search.leleleling.site' },
    { id: 'transfer', aliases: ['了了了传输', 'lelele transfer', '传文件', 'p2p'], url: 'https://transferassistant.leleleling.site' },
    { id: 'sudoku', aliases: ['数独', 'sudoku'], url: 'https://sudoku.leleleling.site' },
    { id: 'chess', aliases: ['lelele chess', '国际象棋', '下棋'], url: 'https://chess.leleleling.site' },
    { id: 'bibletree', aliases: ['bibletree', '圣经', '人物关系'], url: 'https://bibletree.leleleling.site' },
    { id: 'cleaner', aliases: ['了了了清理', 'cleaner', '清理工具'], url: 'https://cleaner.leleleling.site' },
    { id: 'science', aliases: ['了了了科学', 'lelele science', '科普', '视频', '频道'], url: 'https://science.leleleling.site' }
  ];
  var SITE_INTENT = /(详情|具体|怎么用|怎么玩|有什么|有哪些|排行|榜单|前[三1-9]|最新|更新|介绍|功能|价格|收费|好玩|推荐|官网|打开|地址)/;

  function siteOf(text) {
    var s = String(text || '').toLowerCase();
    for (var i = 0; i < SITES.length; i++) {
      for (var j = 0; j < SITES[i].aliases.length; j++) {
        if (s.indexOf(String(SITES[i].aliases[j]).toLowerCase()) >= 0) return SITES[i];
      }
    }
    return null;
  }

  /** 用户问“我们某个产品的详情”时，返回官网地址；否则 null */
  API.detectSite = function (text) {
    var t = String(text || '');
    if (!SITE_INTENT.test(t)) return null;
    var p = siteOf(t);
    return p ? p.url : null;
  };

  function htmlToText(html) {
    try {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      doc.querySelectorAll('script,style,noscript').forEach(function (n) { n.remove(); });
      var title = (doc.title || '').trim();
      var text = (doc.body ? doc.body.textContent : '').replace(/\s+/g, ' ').trim();
      return { title: title, text: text };
    } catch (e) {
      return { title: '', text: String(html || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() };
    }
  }

  /** 读取工作室官网（*.leleleling.site）的实时正文：优先免 key 跨域代理，再试 r.jina.ai */
  API.siteRead = function (url, max) {
    var u = String(url || '');
    if (!/^https:\/\/[a-z0-9.-]+\.leleleling\.site\/?$/i.test(u)) {
      return Promise.reject(new Error('site not allowed'));
    }
    var key = 'site:' + u;
    var saved = cGet(key, 10 * 60 * 1000);
    if (saved) return Promise.resolve(saved);
    // 抓取失败记住 10 分钟，避免每次提问都白等两轮超时
    if (cGet(key + ':fail', 10 * 60 * 1000)) return Promise.reject(new Error('site unreachable'));

    var viaProxy = function () {
      return jtext('https://api.allorigins.win/raw?url=' + encodeURIComponent(u), 12000).then(function (html) {
        var t = htmlToText(html);
        if (!t.text || t.text.length < 30) throw new Error('empty');
        return t;
      });
    };
    var viaJina = function () {
      return jtext('https://r.jina.ai/' + u, 15000).then(function (txt) {
        var body = String(txt || '');
        var title = (body.match(/Title:\s*(.+)/) || [])[1] || '';
        var content = body.replace(/^Title:[\s\S]*?Markdown Content:\s*/i, '').replace(/!\[Image[^\]]*\]\([^)]*\)/g, '').trim();
        if (!content || content.length < 30) throw new Error('empty');
        return { title: title.trim(), text: content };
      });
    };

    return viaProxy().catch(viaJina).then(function (t) {
      var txt = (t.text || '').slice(0, max || 5000);
      var out = {
        ok: true, tool: 'site', url: u, title: t.title,
        text: txt,
        context: '【官网实时内容 ' + u + '】\n' + txt + '\n（这是刚抓取的官网正文，回答具体功能/榜单/最新内容时以它为准；没写到的就说官网暂未列出。）'
      };
      cSet(key, out);
      return out;
    }).catch(function (err) {
      cSet(key + ':fail', 1);
      throw err;
    });
  };

  API.clearCache = function () {
    try {
      for (var i = sessionStorage.length - 1; i >= 0; i--) {
        var k = sessionStorage.key(i);
        if (k && k.indexOf('xl-free-') === 0) sessionStorage.removeItem(k);
      }
    } catch (e) {}
    ytCache = null;
  };
})();
