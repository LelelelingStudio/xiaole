/*!
 * 小了 SDK - 多语言（中 / 英）
 * 用法：页面地址带 ?lang=en 切英文；?lang=zh 切回中文。
 * 所有用户能看到的文案都从这里取，不要再往业务代码里硬写中文。
 */
(function () {
  'use strict';

  var NS = (window.Xiaole = window.Xiaole || {});
  var C = (NS.config = NS.config || {});

  var ZH = {
    // 通用
    'common.send': '发送',
    'common.cancel': '取消',
    'common.generate': '生成',
    'common.generating': '生成中…',
    'common.saveImage': '保存图片',
    'common.close': '关闭',
    'common.retry': '重试',
    'common.stop': '停止',
    'common.copy': '复制',
    'common.copied': '已复制',
    'common.copyFail': '复制失败',
    'common.copyImage': '复制图片',
    'common.copyLink': '复制链接',
    'common.download': '下载',
    'common.saved': '已保存',
    'common.delete': '删除',
    'common.search': '搜索',
    'common.more': '更多',
    'common.rename': '重命名',
    'common.think': '思考中…',
    'common.thinkDone': '思考过程',
    'common.you': '你',
    'common.assistant': '小',
    'common.newChat': '开启新对话',
    'common.menu': '对话列表',
    'common.expired': '这张图已过期（本地缓存超过 7 天）',
    'common.error': '网络开小差了，稍后再试试',
    'common.interrupted': '（已中断）',
    // 整页
    'page.placeholder': '和小了说点什么…',
    'page.subtitle': '了了了岭工作室 · AI 助手',
    'page.migrateTitle': '已迁移到小了',
    'page.migrateBody': 'al.leleleling.site 的对话已经搬到小了，以后在这里直接聊就可以啦。',
    'page.migrateOk': '知道了',
    'page.newConv': '+ 新建',
    'page.sidebarEmpty': '还没有对话，点「+ 新建」开始',
    'page.sidebarFoot': '🔒 对话与记忆只存在本地浏览器，不上传<br>换浏览器 / 清理站点数据 / 换设备会丢失',
    'page.pagesPromo': '想把作品发到网上？试试 LelelePages',
    'page.exportImage': '导出图片',
    'page.memory': '记忆',
    'page.titleHint': '双击可重命名',
    'page.imgPlaceholder': '描述你想要的画面，例如：一只在窗台上的橘猫',
    'page.imgToggle': '生成图片',
    'page.imgGlyph': '🖼️',
    'page.tableSave': '表格存为 CSV',
    'page.convCount': '条',
    'page.convNew': '新对话',
    'page.deleteConfirm': '删除「{title}」？本地记录不可恢复。',
    'page.thinking': '小了正在思考…',
    'page.imgRemaining': '今日剩余 {n} 次',
    'page.imgNone': '今日次数已用完',
    'page.needPrompt': '先写一句画面描述吧',
    'page.maxImages': '一次最多两张图',
    'page.badImage': '这张图读不出来',
    'page.lookAtImage': '看看这张图',
    'page.drawOne': '画一张图：{prompt}',
    'page.imgCaption': '画面描述：{prompt}',
    'page.imgRetryIn': '{n}s 后可重试',
    'page.regen': '重新生成',
    'page.regeneratePrompt': '重新生成',
    'page.drawing': ['小了正在打草稿…', '正在挑选颜色…', '在画布上铺底色…', '慢慢补细节…', '快好了，再等一下下…'],
    'page.welcome': [
      '哈喽～我是小了，有什么我可以帮你的吗？',
      '你好呀，我是小了，随时都可以和我聊聊。',
      '嗨！我是小了，不管是问题还是闲聊都可以哦。',
      '你来了，我是小了，准备好开始对话啦。',
      '哈喽哈喽，我是小了，有什么想知道的吗？',
      '你好，我是小了，很高兴能和你交流。',
      '嗨～我是小了，尽管把你的想法告诉我吧。',
      '我是小了！我们可以聊天、提问、生成图片。',
      '你好呀，我是小了，今天想做点什么呢？',
      '哈喽，我是小了，有问题尽管跟我说。'
    ],
    // 记忆面板
    'stat.title': '使用情况',
    'stat.convs': '对话',
    'stat.messages': '消息',
    'stat.today': '今日消息',
    'stat.images': '生图',
    'stat.memory': '记忆',
    'stat.hint': '这些数字只在你的浏览器里算出来，没有上传；清站点数据或换设备后会重新开始。',
    'mem.title': '她记住的事',
    'mem.sub': '全部只存这台浏览器的本地存储，不上传。更换浏览器、清理站点数据或换设备后，这些内容会一起丢失。',
    'mem.empty': '还没有记住什么。聊的时候可以让她记住你的习惯。',
    'mem.clear': '清空记忆',
    'mem.actions': '你允许过的动作',
    'mem.noActions': '还没有「总是允许」的动作。',
    'mem.undo': '撤销',
    'mem.storage': '存储空间',
    'mem.reading': '正在读取…',
    'mem.persistReq': '申请持久存储',
    'mem.persistHint': '持久存储能让浏览器更不容易自动清理这些数据，但手动清站点数据、换浏览器或换设备仍然会丢失。',
    'mem.backup': '备份',
    'mem.stats': '正在统计…',
    'mem.items': '共 {n} 项，约 {kb} KB 文本。',
    'mem.notSupported': '当前浏览器不支持查询存储空间。',
    'mem.used': '已用 {used}{quota}，{persisted}',
    'mem.enabled': '已开启持久存储。',
    'mem.disabled': '未开启持久存储。',
    'mem.persistYes': '已获得持久存储。',
    'mem.persistNo': '浏览器没有授予持久存储，数据仍可能被自动清理。',
    'mem.applying': '申请中…',
    'mem.on': '已开启',
    'mem.imported': '已导入 {n} 项，刷新页面后生效。',
    'mem.importFail': '导入失败',
    'mem.backupStarted': '备份已开始下载。',
    'mem.export': '导出备份',
    'mem.import': '导入备份',
    'mem.backupHint': '导出的 JSON 含全部对话、记忆、允许记录和设置，不含生图缓存。换浏览器或换设备时导入它就能恢复。',
    'tools.allowed': '已允许，以后这个动作不会再问你。',
    'tools.lab.wave': '挥手',
    'tools.desc.wave': '让小了朝你挥一下手，大约 1.6 秒。',
    'tools.err.rig': '角色还没准备好',
    'tools.res.wave': '挥手完成',
    'tools.lab.open': '打开页面',
    'tools.desc.open': '在新标签打开一个工作室页面，不会提交任何表单。',
    'tools.err.https': '地址必须以 https:// 开头',
    'tools.err.url': '地址不合法',
    'tools.err.host': '只能打开了了了岭工作室的页面：{host}',
    'tools.res.open': '已在新标签打开',
    'tools.lab.copy': '复制文本',
    'tools.desc.copy': '把这段文字放进你的剪贴板。',
    'tools.err.empty': '没有要复制的内容',
    'tools.res.copy': '已复制',
    'tools.err.clip': '当前浏览器不支持自动复制',
    'tools.lab.gender': '切换角色',
    'tools.desc.gender': '把地标上的小了换成另一个形象。',
    'tools.err.gender': '只能选 boy 或 girl',
    'tools.res.gender': '已切换',
    'tools.lab.point': '指出位置',
    'tools.desc.point': '在页面上圈出目标，不会替你点击。',
    'tools.err.perceive': '页面感知没开',
    'tools.err.target': '缺少目标元素',
    'tools.res.point': '已标出 {id}',
    'tools.want': '小了想为你执行：{label}',
    'tools.unreg': '小了想执行一个未开放的动作：{id}',
    'tools.confirm': '需要你确认后才会执行。',
    'tools.unregHint': '这个动作没有在宿主里注册，不会执行。',
    'tools.allow': '允许',
    'tools.always': '总是允许',
    'tools.alwaysHint': '以后这个动作不再询问，可在浏览器站点数据里清除',
    'tools.ignore': '忽略',
    'tools.executing': '执行中…',
    'tools.executed': '已执行',
    'tools.failed': '没成功：{msg}',
    'tools.notOpen': '这个动作没有开放：{id}',
    'tools.fail': '执行失败',
    'tools.ignored': '已忽略，什么都没执行。',
    // 划词 / 指令
    'quick.ask': '问小了',
    'quick.prefill': '关于这段内容：\n',
    'quick.helpTitle': '可以这样用：',
    'quick.customLabel': '你自定义的：',
    'quick.cmd.summary': '把随后的内容整理成要点',
    'quick.cmd.translate': '翻译成英文（/翻译 中 … 译成中文）',
    'quick.cmd.image': '按提示词直接生成一张图',
    'quick.cmd.help': '看这些指令',
    // 顶栏 / 导出
    'extras.search': '搜索',
    'extras.searchTitle': '搜索聊天记录',
    'extras.theme': '主题:{v}',
    'extras.themeDark': '深',
    'extras.themeLight': '浅',
    'extras.themeAuto': '自动',
    'extras.exportMd': '导出 MD',
    'extras.exportPdf': '导出 PDF',
    'extras.cmd': '自定义指令',
    'extras.exportJson': '导出记录',
    'extras.importJson': '导入记录',
    'extras.exportJsonTip': '导出对话记录（不含系统提示词）',
    'extras.importJsonTip': '导入对话记录',
    'extras.snapshot': '本地快照',
    'extras.more': '更多',
    'extras.searchPlaceholder': '搜聊天记录…',
    'extras.searchEmpty': '没找到相关消息',
    'extras.searchConvHit': '（对话标题命中）',
    'extras.searchUnnamed': '未命名对话',
    'extras.searchEmptyConv': '（空对话）',
    'extras.untitled': '小了对话',
    'extras.imgDesc': '画面描述：',
    'extras.exportBy': '由小了导出 · ',
    'extras.notXiaoleFile': '这个文件不是小了的对话记录',
    'extras.imported': '已导入 {n} 条（系统提示词按本机的来，所以导进小了上下文才完整）',
    'extras.customHelp': '一行一条，格式：名字=提示词\n（提示词里的 {内容} 会被替换成 /名字 后面写的内容）\n留空则清空自定义指令。',
    'extras.customSaved': '已保存 {n} 条自定义指令',
    'extras.snapshotOn': '已开启每周本地快照（只存在这台设备）',
    'extras.snapshotToast': '只存在本机，不上传',
    'extras.snapshotSaved': '本地快照已更新',
    'extras.fileNotReady': '这个对话还没有内容',
    'extras.fileExporting': '正在生成图片…',
    'extras.fileNoModule': '导出模块没加载',
    'extras.backupStarted': '备份已开始下载',
    'extras.backupNoModule': '备份模块没加载',
    // 浮窗菜单 / 记忆
    'ui.history': '历史对话',
    'ui.collapse': '收起',
    'ui.menuMemory': '记忆与备份',
    'ui.menuBackup': '导出备份',
    'ui.menuExportImage': '导出对话图片',
    'ui.imageTitle': '画一张图',
    'ui.imagePlaceholder': '描述你想要的画面，例如：一只在窗台上的橘猫',
    'ui.exportThis': '导出这张图',
    'ui.exportFailed': '导出失败',
    'ui.remembered': '已记住：{v}',
    'ui.sound': '音效',
    'ui.soundOn': '开',
    'ui.soundOff': '关',
    'ui.theme': '主题',
    'ui.gender': '切换性别',
    'ui.hide': '隐藏小了',
    'ui.show': '显示小了',
    'ui.limit': '上下文到达上限，请前往小了网页版继续对话，或者开启新对话',
    'ui.imageLimit': '今日生图次数已用完（每天 10 次）',
    'ui.gotoPage': '去网页版继续（带上上下文）',
    'ui.convEmpty': '还没有其他对话',
    'ui.scratch': '先写一句画面描述吧',
    // 免费数据
    'free.title': '本地查到的数据',
    'free.source': '来源',
    'free.failed': '这条数据没查到，我按自己的知识来答',
    'free.weather': '天气',
    'free.rankingTitle': '了了了游 · 近 30 天游玩榜',
    'yt.fallbackTitle': 'AI 开始研究数学家的难题了？',
    'yt.fallbackAuthor': '了了了科学（Lelele Science）',
    'free.wiki': '维基百科',
    'free.ip': '网络位置',
    'free.fx': '汇率',
    'free.crypto': '加密货币',
    'free.book': '图书',
    'free.paper': '论文',
    'free.archive': '网页存档',
    'free.quake': '地震',
    'free.dev': '开发包',
    'free.yt': '视频',
    'free.cardOpen': '打开来源',
    // YouTube
    'yt.title': '了了了科学 · YouTube',
    'yt.watch': '去 YouTube 观看',
    'yt.blocked': '当前网络看不了 YouTube，点上面链接用其它网络打开',
    'yt.suggest': '介绍一下你们的视频',
    'yt.intro': '我们有一个科普频道「了了了科学」，主要讲 AI、数学和科学里那些反直觉的问题。'
  };

  var EN = {
    'common.send': 'Send',
    'common.cancel': 'Cancel',
    'common.generate': 'Generate',
    'common.generating': 'Generating…',
    'common.saveImage': 'Save image',
    'common.close': 'Close',
    'common.retry': 'Retry',
    'common.stop': 'Stop',
    'common.copy': 'Copy',
    'common.copied': 'Copied',
    'common.copyFail': 'Copy failed',
    'common.copyImage': 'Copy image',
    'common.copyLink': 'Copy link',
    'common.download': 'Download',
    'common.saved': 'Saved',
    'common.delete': 'Delete',
    'common.search': 'Search',
    'common.more': 'More',
    'common.rename': 'Rename',
    'common.think': 'Thinking…',
    'common.thinkDone': 'Reasoning',
    'common.you': 'You',
    'common.assistant': 'XiaoLe',
    'common.newChat': 'New chat',
    'common.menu': 'Conversations',
    'common.expired': 'This image expired (local cache is over 7 days old)',
    'common.error': 'Network hiccup. Please try again in a moment.',
    'common.interrupted': '(interrupted)',
    'page.placeholder': 'Message XiaoLe…',
    'page.subtitle': 'Leleleling Studio · AI assistant',
    'page.migrateTitle': 'Moved to Xiaole',
    'page.migrateBody': 'Chats from al.leleleling.site have moved to Xiaole. Just talk here from now on.',
    'page.migrateOk': 'Got it',
    'page.newConv': '+ New',
    'page.sidebarEmpty': 'No conversations yet. Tap “+ New” to start.',
    'page.sidebarFoot': '🔒 Chats and memories stay in this browser only and are never uploaded.<br>Switching browser, clearing site data, or changing devices loses them.',
    'page.pagesPromo': 'Want to put your work online? Try LelelePages',
    'page.exportImage': 'Export image',
    'page.memory': 'Memory',
    'page.titleHint': 'Double-click to rename',
    'page.imgPlaceholder': 'Describe the picture you want, e.g. an orange cat on a windowsill',
    'page.imgToggle': 'Generate image',
    'page.imgGlyph': '🖼️',
    'page.tableSave': 'Save table as CSV',
    'page.convCount': 'messages',
    'page.convNew': 'New chat',
    'page.deleteConfirm': 'Delete “{title}”? This local record cannot be recovered.',
    'page.thinking': 'XiaoLe is thinking…',
    'page.imgRemaining': '{n} generations left today',
    'page.imgNone': 'No generations left today',
    'page.needPrompt': 'Write a short description first',
    'page.maxImages': 'Two images at most',
    'page.badImage': "This image can't be read",
    'page.lookAtImage': 'Take a look at this image',
    'page.drawOne': 'Draw an image: {prompt}',
    'page.imgCaption': 'Prompt: {prompt}',
    'page.imgRetryIn': 'Retry in {n}s',
    'page.regen': 'Regenerate',
    'page.regeneratePrompt': 'Regenerate',
    'page.drawing': ['Sketching…', 'Picking colors…', 'Blocking in the base…', 'Adding details…', 'Almost done…'],
    'page.welcome': [
      'Hi! I’m XiaoLe. What can I help you with?',
      'Hello, I’m XiaoLe. Chat with me anytime.',
      'Hey! I’m XiaoLe — questions or small talk, both work.',
      'You’re here! I’m XiaoLe, ready when you are.',
      'Hi hi, I’m XiaoLe. Curious about anything?',
      'Hello, I’m XiaoLe. Nice to meet you.',
      'Hey, I’m XiaoLe. Tell me what’s on your mind.',
      'I’m XiaoLe! We can chat, ask questions, and make images.',
      'Hi, I’m XiaoLe. What would you like to do today?',
      'Hello, I’m XiaoLe. Ask me anything.'
    ],
    'stat.title': 'Usage',
    'stat.convs': 'Chats',
    'stat.messages': 'Messages',
    'stat.today': 'Today',
    'stat.images': 'Images',
    'stat.memory': 'Memories',
    'stat.hint': 'These numbers are computed in your browser only and never uploaded. Clearing site data or changing devices starts them over.',
    'mem.title': 'What she remembers',
    'mem.sub': 'Everything is stored in this browser only and never uploaded. Changing browser, clearing site data, or switching devices loses it.',
    'mem.empty': 'Nothing remembered yet. Chat with her and she can remember your habits.',
    'mem.clear': 'Clear memory',
    'mem.actions': 'Actions you allowed',
    'mem.noActions': 'No “always allow” actions yet.',
    'mem.undo': 'Undo',
    'mem.storage': 'Storage',
    'mem.reading': 'Reading…',
    'mem.persistReq': 'Request persistent storage',
    'mem.persistHint': 'Persistent storage makes the browser less likely to clear this data, but manual clearing, changing browser, or switching devices still loses it.',
    'mem.backup': 'Backup',
    'mem.stats': 'Counting…',
    'mem.items': '{n} items, about {kb} KB of text.',
    'mem.notSupported': 'This browser cannot report storage usage.',
    'mem.used': 'Used {used}{quota}, {persisted}',
    'mem.enabled': 'persistent storage is on.',
    'mem.disabled': 'persistent storage is off.',
    'mem.persistYes': 'Persistent storage granted.',
    'mem.persistNo': 'The browser did not grant persistent storage; data may still be cleared.',
    'mem.applying': 'Requesting…',
    'mem.on': 'On',
    'mem.imported': 'Imported {n} items. Refresh the page to apply.',
    'mem.importFail': 'Import failed',
    'mem.backupStarted': 'Backup download started.',
    'mem.export': 'Export backup',
    'mem.import': 'Import backup',
    'mem.backupHint': 'The exported JSON contains all chats, memories, permissions, and settings — no image cache. Import it to restore on another browser or device.',
    'tools.allowed': 'Allowed. This action will not ask again.',
    'tools.lab.wave': 'Wave',
    'tools.desc.wave': 'Make XiaoLe wave at you for about 1.6 seconds.',
    'tools.err.rig': 'The character is not ready yet',
    'tools.res.wave': 'Waved',
    'tools.lab.open': 'Open page',
    'tools.desc.open': 'Open a studio page in a new tab. No form is submitted.',
    'tools.err.https': 'The address must start with https://',
    'tools.err.url': 'Invalid address',
    'tools.err.host': 'Only Leleleling Studio pages can be opened: {host}',
    'tools.res.open': 'Opened in a new tab',
    'tools.lab.copy': 'Copy text',
    'tools.desc.copy': 'Put this text on your clipboard.',
    'tools.err.empty': 'Nothing to copy',
    'tools.res.copy': 'Copied',
    'tools.err.clip': 'This browser cannot copy automatically',
    'tools.lab.gender': 'Switch character',
    'tools.desc.gender': 'Swap the character on the landmark for the other look.',
    'tools.err.gender': 'Only boy or girl is allowed',
    'tools.res.gender': 'Switched',
    'tools.lab.point': 'Point out a spot',
    'tools.desc.point': 'Circle the target on the page without clicking it.',
    'tools.err.perceive': 'Page perception is off',
    'tools.err.target': 'Target element missing',
    'tools.res.point': 'Marked {id}',
    'tools.want': 'XiaoLe wants to run: {label}',
    'tools.unreg': 'XiaoLe wants to run an unregistered action: {id}',
    'tools.confirm': 'It runs only after you confirm.',
    'tools.unregHint': 'This action is not registered by the host, so it will not run.',
    'tools.allow': 'Allow',
    'tools.always': 'Always allow',
    'tools.alwaysHint': 'Stop asking for this action. You can clear it in browser site data.',
    'tools.ignore': 'Ignore',
    'tools.executing': 'Running…',
    'tools.executed': 'Done',
    'tools.failed': 'Failed: {msg}',
    'tools.notOpen': 'This action is not available: {id}',
    'tools.fail': 'Failed',
    'tools.ignored': 'Ignored. Nothing was run.',
    'quick.ask': 'Ask XiaoLe',
    'quick.prefill': 'About this passage:\n',
    'quick.helpTitle': 'Commands you can use:',
    'quick.customLabel': 'Your custom commands:',
    'quick.cmd.summary': 'Turn the following text into key points',
    'quick.cmd.translate': 'Translate to English (/translate zh … for Chinese)',
    'quick.cmd.image': 'Generate an image from the prompt',
    'quick.cmd.help': 'Show these commands',
    'extras.search': 'Search',
    'extras.searchTitle': 'Search chats',
    'extras.theme': 'Theme: {v}',
    'extras.themeDark': 'Dark',
    'extras.themeLight': 'Light',
    'extras.themeAuto': 'Auto',
    'extras.exportMd': 'Export MD',
    'extras.exportPdf': 'Export PDF',
    'extras.cmd': 'Custom commands',
    'extras.exportJson': 'Export chat',
    'extras.importJson': 'Import chat',
    'extras.exportJsonTip': 'Export chat log (without the system prompt)',
    'extras.importJsonTip': 'Import a chat log',
    'extras.snapshot': 'Snapshot',
    'extras.more': 'More',
    'extras.searchPlaceholder': 'Search messages…',
    'extras.searchEmpty': 'No matching messages',
    'extras.searchConvHit': '(title match)',
    'extras.searchUnnamed': 'Untitled chat',
    'extras.searchEmptyConv': '(empty chat)',
    'extras.untitled': 'Chat with XiaoLe',
    'extras.imgDesc': 'Prompt: ',
    'extras.exportBy': 'Exported by XiaoLe · ',
    'extras.notXiaoleFile': 'This file is not a XiaoLe chat log',
    'extras.imported': 'Imported {n} messages (the system prompt comes from this device, so context is only complete inside XiaoLe)',
    'extras.customHelp': 'One per line: name=prompt\n({content} in the prompt is replaced by the text after /name)\nLeave empty to clear custom commands.',
    'extras.customSaved': 'Saved {n} custom commands',
    'extras.snapshotOn': 'Weekly local snapshot is on (this device only)',
    'extras.snapshotToast': 'Stored on this device only, never uploaded',
    'extras.snapshotSaved': 'Snapshot updated',
    'extras.fileNotReady': 'This chat has no content yet',
    'extras.fileExporting': 'Rendering image…',
    'extras.fileNoModule': 'Export module not loaded',
    'extras.backupStarted': 'Backup download started',
    'extras.backupNoModule': 'Backup module not loaded',
    'ui.history': 'Conversations',
    'ui.collapse': 'Collapse',
    'ui.menuMemory': 'Memory & backup',
    'ui.menuBackup': 'Export backup',
    'ui.menuExportImage': 'Export chat as image',
    'ui.imageTitle': 'Draw an image',
    'ui.imagePlaceholder': 'Describe the picture you want, e.g. an orange cat on a windowsill',
    'ui.exportThis': 'Export this image',
    'ui.exportFailed': 'Export failed',
    'ui.remembered': 'Remembered: {v}',
    'ui.sound': 'Sound',
    'ui.soundOn': 'On',
    'ui.soundOff': 'Off',
    'ui.theme': 'Theme',
    'ui.gender': 'Switch character',
    'ui.hide': 'Hide XiaoLe',
    'ui.show': 'Show XiaoLe',
    'ui.limit': 'Context limit reached. Continue on the web version, or start a new chat.',
    'ui.imageLimit': 'No image generations left today (10 per day)',
    'ui.gotoPage': 'Continue on the web version (with context)',
    'ui.convEmpty': 'No other conversations',
    'ui.scratch': 'Write a short description first',
    'free.title': 'Data found locally',
    'free.source': 'Source',
    'free.failed': 'No data for that. I’ll answer from my own knowledge.',
    'free.weather': 'Weather',
    'free.rankingTitle': 'Lelele Game · Top 30-day plays',
    'yt.fallbackTitle': 'AI Is Now Working on Mathematicians’ Problems',
    'yt.fallbackAuthor': 'Lelele Science',
    'free.wiki': 'Wikipedia',
    'free.ip': 'Network location',
    'free.fx': 'Exchange rates',
    'free.crypto': 'Crypto',
    'free.book': 'Books',
    'free.paper': 'Papers',
    'free.archive': 'Web archive',
    'free.quake': 'Earthquakes',
    'free.dev': 'Packages',
    'free.yt': 'Videos',
    'free.cardOpen': 'Open source',
    'yt.title': 'Lelele Science · YouTube',
    'yt.watch': 'Watch on YouTube',
    'yt.blocked': 'YouTube is not reachable on this network. Use the link above on another network.',
    'yt.suggest': 'Tell me about your videos',
    'yt.intro': 'We run a science channel called Lelele Science, covering AI, math, and counter-intuitive ideas in science.'
  };

  /**
   * 语言判定优先级：
   *   1. 宿主显式指定 <script src="…/xiaole.js" data-lang="en">
   *   2. 页面地址 ?lang=en / ?lang=zh
   *   3. 用户上次在小了里选过的语言（localStorage）
   *   4. 宿主页面自身的语言（<html data-lang> / <html lang>），用于跟着站点切换
   *   5. 默认中文
   * 3 排在 4 前面是为了不改变老接入站点的行为：那些站点 html lang 恒为中文，
   * 但用户可能已经用 ?lang=en 切过并存在 localStorage 里。
   */
  function readLang() {
    var lang = '';
    try {
      var forced = window.__XL_HOST_LANG || '';
      if (/^en/i.test(forced)) lang = 'en';
      else if (/^zh/i.test(forced)) lang = 'zh';
    } catch (e) {}
    try {
      if (!lang) {
        var p = new URLSearchParams(location.search).get('lang');
        if (p) lang = /^en/i.test(p) ? 'en' : 'zh';
      }
      if (!lang) {
        var saved = localStorage.getItem('lelele-xiaole-lang');
        if (saved) lang = saved === 'en' ? 'en' : 'zh';
      }
    } catch (e) {}
    if (!lang) {
      try {
        var el = document.documentElement;
        var hostLang = (el.getAttribute('data-lang') || el.getAttribute('lang') || '').toLowerCase();
        if (/^en/.test(hostLang)) lang = 'en';
        else if (/^zh/.test(hostLang)) lang = 'zh';
      } catch (e) {}
    }
    return lang || 'zh';
  }

  var lang = readLang();

  function t(key, vars) {
    var table = lang === 'en' ? EN : ZH;
    var v = table[key];
    if (v == null) v = ZH[key];
    if (v == null) v = key;
    if (vars) {
      v = String(v).replace(/\{(\w+)\}/g, function (m, k) {
        return vars[k] != null ? vars[k] : m;
      });
    }
    return v;
  }

  function pick(zh, en) {
    return lang === 'en' ? (en == null ? zh : en) : zh;
  }

  var I18N = (NS.i18n = {
    lang: lang,
    en: lang === 'en',
    t: t,
    pick: pick,
    setLang: function (next) {
      try { localStorage.setItem('lelele-xiaole-lang', next === 'en' ? 'en' : 'zh'); } catch (e) {}
      var url = new URL(location.href);
      url.searchParams.set('lang', next === 'en' ? 'en' : 'zh');
      location.href = url.toString();
    }
  });

  // 页面语言属性 + 标题
  // 注意：只有跑在小了自己的站点上才动 document.title / meta，宿主页面一律不碰
  try {
    var ownSite = window.__XL_OWN_SITE !== false;
    if (ownSite) document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
    if (lang === 'en' && ownSite) {
      document.title = 'XiaoLe · Leleleling Studio AI assistant';
      var md = document.querySelector('meta[name="description"]');
      if (md) md.setAttribute('content', 'XiaoLe, the AI assistant of Leleleling Studio. Chat, generate images, and look things up.');
    }
  } catch (e) {}

  // 把配置里会被直接读取的数组/文案换掉
  function applyConfig() {
    if (lang !== 'en') return;
    C.text = C.text || {};
    var map = {
      placeholder: 'page.placeholder',
      send: 'common.send',
      newChat: 'common.newChat',
      menuGender: 'ui.gender',
      menuHide: 'ui.hide',
      menuNewChat: 'common.newChat',
      menuSound: 'ui.sound',
      menuHistory: 'ui.history',
      gotoPage: 'ui.gotoPage',
      convEmpty: 'ui.convEmpty',
      showAgain: 'ui.show',
      limitTip: 'ui.limit',
      imageLimitTip: 'ui.imageLimit',
      errorMsg: 'common.error',
      loading: 'page.thinking',
      searchPlaceholder: 'extras.searchPlaceholder',
      searchEmpty: 'extras.searchEmpty',
      stop: 'common.stop',
      retry: 'common.retry',
      imgExpired: 'common.expired',
      themeLight: 'extras.themeLight',
      themeDark: 'extras.themeDark',
      themeAuto: 'extras.themeAuto',
      snapshotOn: 'extras.snapshotOn',
      quotaTip: 'Storage is full — the oldest chats were cleared automatically'
    };
    Object.keys(map).forEach(function (k) { C.text[k] = t(map[k]); });

    C.welcome = t('page.welcome');
    if (C.suggestions) {
      C.suggestions.title = 'Try asking';
      C.suggestions.items = [
        'Introduce yourself',
        'What can you do for me?',
        'What products does Leleleling Studio have?',
        'Write a social media post for me',
        'Tell me a cold joke'
      ];
    }
    if (C.idleTalk) {
      C.idleTalk.lines = [
        'Busy? Want to chat for a bit?',
        'I’m right here whenever you need me.',
        'Want me to draw something?',
        'Stuck on something? Let’s think it through.',
        'Tap me and we can talk.',
        'Remember to drink some water.',
        'Want a cold joke? Tap me.'
      ];
    }
    if (C.image) {
      C.image.sizes = [
        { label: 'Square 1:1', value: '1024x1024' },
        { label: 'Portrait 9:16', value: '1024x1536' },
        { label: 'Landscape 16:9', value: '1536x1024' },
        { label: 'Landscape 4:3', value: '1280x960' }
      ];
      C.image.templates = [
        { name: 'Avatar', prompt: 'A cute anime girl avatar, front view, light blue gradient background, clean lines' },
        { name: 'Poster', prompt: 'Vertical poster, topic: , leave room for the title, clean layout, flat illustration' },
        { name: 'Sticker', prompt: 'An exaggerated funny sticker, white outline, solid background' },
        { name: 'Product shot', prompt: 'Product on white background, centered, soft shadow, commercial photography' }
      ];
      C.image.watermark.text = 'Made with Lelele AI';
    }
    if (C.perceive && C.perceive.pointer) C.perceive.pointer.label = 'Right here';
    // 模型输出语言 + 语气
    C.langDirective = 'IMPORTANT: The user interface language is English. Answer in English unless the user explicitly asks for another language. Keep the same persona (XiaoLe), the same rules, and the same marker formats.';
    C.basePrompt = C.basePrompt + '\n' + C.langDirective;
  }

  applyConfig();
})();
