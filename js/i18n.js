/* Moonpot Kitchens — UI language (English default, 中文 switch). */
'use strict';
const I18N = {
  en: {
    title: 'Moonpot Kitchens', tagline: 'A cozy co-op cooking adventure', play: 'Play',
    solo: 'Solo', soloD: 'Just you, arrow keys.', local: 'Two on one keyboard', localD: 'Great for testing: P1 WASD, P2 arrows.',
    host: 'Host online game', hostD: 'Make a room code and share it.', join: 'Join with code', joinD: 'Type your friend’s code.',
    character: 'My character', back: 'Back', start: 'Start', save: 'Save', name: 'Name', species: 'Species', body: 'Fur / skin colour',
    acc: 'Accent colour', apron: 'Apron', hat: 'Hat', face: 'Face', backItem: 'Back', eyes: 'Eyes', random: 'Surprise me!',
    locked: 'Locked', unlockHint: 'Find it in the world', coop: 'Co-op adventure', coopD: 'Cook together, explore together.',
    versus: 'Versus 2v2', versusD: 'Two teams race in matching kitchens.', mode: 'Mode', roomCode: 'Room code',
    shareCode: 'Share this code with your friends. They choose “Join with code”.', waiting: 'Waiting for players…',
    players: 'Players', team: 'Team', teamA: 'Sun team', teamB: 'Moon team', switchTeam: '← → switch team',
    hostStarts: 'Waiting for the host to start…', connecting: 'Connecting…', joinFail: 'Could not connect. Check the code and try again.',
    netFail: 'Online play could not start. Your network may block peer-to-peer connections.', lost: 'Connection lost.',
    enterCode: 'Room code', joinBtn: 'Join', worldMap: 'World Map', kitchen: 'Kitchen', area: 'Area',
    mapHelp: '← → choose · Space to enter · Esc menu', mapHelpClient: 'The host is choosing where to go…',
    lockedNode: 'Locked', needArea: 'Explore {a} to unlock', needStar: 'Earn a star in {k} to unlock',
    time: 'Time', score: 'Score', orders: 'Orders', results: 'Results', served: 'Served', missed: 'Missed',
    continue: 'Space to continue', hostContinue: 'Waiting for the host…', youWin: 'wins!', tie: 'It’s a tie!',
    paused: 'Paused', resume: 'Resume', toMap: 'Back to map', quit: 'Quit to title',
    basket: 'Basket', areaDone: 'Area complete! {k} is now open.', areaDoneLast: 'Area complete!', gateOpen: 'A secret gate opened!',
    newItem: 'Unlocked: {i}!', gatherHud: 'Gathered {n} / {m}', fetchHud: 'Find the {i}', fetchGot: 'Bring the {i} back!', simonWatch: 'Watch the order…',
    simonGo: 'Your turn! Step in order: {n} / {m}', chaseHud: 'Catch it!', letsGo: 'Let’s go!', notYet: 'Not yet', yes: 'Yes', no: 'No',
    waitTrial: 'Finish the task you already started first!', talk: 'Space', controlsSolo: 'Arrows move · Space grab/drop · X chop/wash/spray',
    controlsLocal: 'P1: WASD + F grab, G use  ·  P2: Arrows + K / Enter grab, L / Shift use', newOrder: 'New order!',
    fire: 'Fire!', tipTitle: 'Tip', challenge: 'Challenge', stars: 'Stars', best: 'Best', go: 'Cook!', ready: 'Ready?',
    trialFail: 'Not this time. Talk to them to try again.', rewardGot: 'Got {i}!', how: 'How to play',
    howText: 'Grab ingredients from crates, chop them on boards, cook in pots, pans and ovens, put everything on a clean plate and serve at the glowing window. Wash dirty plates at the sink. Burnt food catches fire: grab the red extinguisher and hold X!',
    copy: 'Copy', copied: 'Copied!', you: 'you', p: 'P', online: 'Online', offline: 'Same device',
    freeplay: 'All kitchens unlocked for versus.',
    gift: 'Help the locals to earn {i} for the next kitchen. Open the secret gate for a prize!',
  },
  zh: {
    title: '月锅厨房', tagline: '温馨的合作烹饪冒险', play: '开始',
    solo: '单人', soloD: '只有你，用方向键。', local: '同一键盘双人', localD: '适合测试：玩家1 WASD，玩家2 方向键。',
    host: '创建联机房间', hostD: '生成房间码并分享给朋友。', join: '输入房间码加入', joinD: '输入朋友给你的房间码。',
    character: '我的角色', back: '返回', start: '开始', save: '保存', name: '名字', species: '种族', body: '毛色 / 肤色',
    acc: '点缀色', apron: '围裙', hat: '帽子', face: '脸部', backItem: '背饰', eyes: '眼睛', random: '随机一下！',
    locked: '未解锁', unlockHint: '在世界中寻找', coop: '合作冒险', coopD: '一起做饭，一起探险。',
    versus: '2v2 对战', versusD: '两队在相同的厨房里比赛。', mode: '模式', roomCode: '房间码',
    shareCode: '把房间码分享给朋友，他们选择“输入房间码加入”。', waiting: '等待玩家加入……',
    players: '玩家', team: '队伍', teamA: '太阳队', teamB: '月亮队', switchTeam: '← → 切换队伍',
    hostStarts: '等待房主开始……', connecting: '连接中……', joinFail: '连接失败，请检查房间码后重试。',
    netFail: '联机无法启动，你的网络可能阻止了点对点连接。', lost: '连接已断开。',
    enterCode: '房间码', joinBtn: '加入', worldMap: '世界地图', kitchen: '厨房', area: '区域',
    mapHelp: '← → 选择 · 空格进入 · Esc 菜单', mapHelpClient: '房主正在选择目的地……',
    lockedNode: '未解锁', needArea: '探索「{a}」后解锁', needStar: '在「{k}」获得一颗星后解锁',
    time: '时间', score: '分数', orders: '订单', results: '结算', served: '已上菜', missed: '错过',
    continue: '按空格继续', hostContinue: '等待房主……', youWin: '获胜！', tie: '平局！',
    paused: '已暂停', resume: '继续', toMap: '返回地图', quit: '回到标题',
    basket: '篮子', areaDone: '区域完成！「{k}」已开放。', areaDoneLast: '区域完成！', gateOpen: '一扇秘密之门打开了！',
    newItem: '解锁：{i}！', gatherHud: '已收集 {n} / {m}', fetchHud: '寻找{i}', fetchGot: '把{i}带回去！', simonWatch: '记住顺序……',
    simonGo: '轮到你们！按顺序踩：{n} / {m}', chaseHud: '抓住它！', letsGo: '出发！', notYet: '等一下', yes: '是', no: '否',
    waitTrial: '先完成已经开始的任务吧！', talk: '空格', controlsSolo: '方向键移动 · 空格 拿/放 · X 切菜/洗碗/灭火',
    controlsLocal: '玩家1：WASD + F 拿放，G 操作 · 玩家2：方向键 + K / 回车 拿放，L / Shift 操作', newOrder: '新订单！',
    fire: '着火了！', tipTitle: '提示', challenge: '挑战', stars: '星星', best: '最佳', go: '开饭！', ready: '准备好了吗？',
    trialFail: '这次没成功，再和他们说话重试吧。', rewardGot: '获得{i}！', how: '玩法',
    howText: '从箱子里拿食材，在砧板上切好，用锅、平底锅和烤箱烹饪，把所有东西放到干净的盘子上，送到发光的出餐窗口。在水槽里洗脏盘子。食物烧焦会着火：拿起红色灭火器，按住 X！',
    copy: '复制', copied: '已复制！', you: '你', p: '玩家', online: '联机', offline: '同设备',
    freeplay: '对战模式中所有厨房都已解锁。',
    gift: '帮助这里的居民，为下一间厨房赢得{i}。打开秘密之门还有奖励！',
  },
};
const Lang = {
  cur: (() => { try { return localStorage.getItem('moonpot-lang') || 'en'; } catch (e) { return 'en'; } })(),
  set(l) { this.cur = l; try { localStorage.setItem('moonpot-lang', l); } catch (e) {} document.documentElement.lang = l === 'zh' ? 'zh-CN' : 'en'; },
};
function t(key, params) {
  let s = (I18N[Lang.cur] && I18N[Lang.cur][key]) || I18N.en[key] || key;
  if (params) for (const k in params) s = s.replace('{' + k + '}', params[k]);
  return s;
}
const tr = o => o ? (o[Lang.cur] || o.en) : '';
