import express from 'express';
import session from 'express-session';
import ejs from 'ejs';
import * as config from './config/index.js'
import User from './src/user.js'
import UserDatabase from './src/database.js'
import Fishing from './src/fish.js';
import requireContext from './requireContext.cjs'

const app = express();
const port = 3000;

// 初始化数据库
const db = new UserDatabase();

// 配置会话
app.use(session({
    secret: 'zhsh_game_secret',
    resave: false,
    saveUninitialized: false,
    cookie: {secure: false, maxAge: 24 * 60 * 60 * 1000} // 24小时
}));

const files = (
    typeof require !== "undefined" ? require.context : requireContext
)("./views", true, /\.ejs$/);

function getFile(path) {
    if (!path.startsWith(".")) {
        path = './' + path;
    }
    return files(path + ".ejs") || "-";
}

app.render = function render(name, options, callback) {
    const fileName = name;
    callback(
        null,
        ejs.render(getFile(name), options, {
            fileName,
            includer(p) {
                return {
                    template: getFile(p),
                };
            },
        })
    );
};
ejs.fileLoader = (name) => {
    return getFile(name);
};
app.use(express.static('./'));

// 添加解析请求体的中间件
app.use(express.urlencoded({extended: true}));
app.use(express.json());

// 配置会话
app.use(session({
    secret: 'zhsh_game_secret',
    resave: false,
    saveUninitialized: false,
    cookie: {secure: false, maxAge: 24 * 60 * 60 * 1000} // 24小时
}));

const userCache = {};
// 检查用户是否已登录的中间件
const requireAuth = (req, res, next) => {
    const userId = req.session?.userId;
    if (userId) {
        // 动态加载当前登录用户的数据
        const currentUser = db.getUserById(userId);
        const savedUserData = db.loadUserData(currentUser.id);

        req.user = userCache[currentUser.id];
        if (userCache[currentUser.id]) {
            req.user = userCache[currentUser.id];
            req.user.avatar = currentUser.avatar; // 添加用户头像
            next();
            return;
        }
        // 在请求对象中创建用户实例
        if (savedUserData) {
            // 如果数据库中有保存的用户数据，则加载它
            req.user = new User(currentUser.nickname, currentUser.id, db);
            req.user.avatar = currentUser.avatar; // 添加用户头像
            req.user.restoreState(savedUserData);
        } else {
            // 否则创建新用户
            req.user = new User(currentUser.nickname, currentUser.id, db);
            req.user.avatar = currentUser.avatar; // 添加用户头像
        }
        // 缓存用户实例
        userCache[currentUser.id] = req.user;
        next();
    } else {
        res.redirect('/login');
    }
};

// 添加全局变量到所有模板
app.use((req, res, next) => {
    res.locals.jewel = config.jewel;
    // 将当前登录用户信息添加到模板变量中
    if (req.session && req.session.user) {
        res.locals.currentUser = req.session.user;
    }
    next();
});

// 登录页面路由
app.get('/login', (req, res) => {
    // 如果用户已经登录，重定向到主页面
    if (req.session.userId) {
        res.redirect('/main');
        return;
    }
    res.render('pages/login');
});

// 注册页面路由
app.get('/register', (req, res) => {
    // 如果用户已经登录，重定向到主页面
    if (req.session.userId) {
        res.redirect('/main');
        return;
    }
    res.render('pages/register');
});

// 处理注册请求
app.post('/register', async (req, res) => {
    const {username, password, nickname, gender} = req.body;

    // 检查必填字段
    if (!username || !password || !nickname) {
        return res.render('pages/register', {errorMessage: '请填写所有必填字段'});
    }

    // 检查用户名是否已存在
    if (db.getUserByUsername(username)) {
        return res.render('pages/register', {errorMessage: '该账号已存在，请选择其他账号'});
    }

    // 注册用户
    const newUser = db.registerUser(username, password, nickname, gender);

    if (newUser) {
        // 注册成功，重定向到登录页面
        res.redirect('/login');
    } else {
        // 注册失败
        res.render('pages/register', {errorMessage: '注册失败，请稍后重试'});
    }
});

// 处理登录请求
app.post('/login', (req, res) => {
    const {username, password} = req.body;

    // 检查必填字段
    if (!username || !password) {
        return res.render('pages/login', {errorMessage: '请填写账号和密码'});
    }

    // 验证用户
    const user = db.authenticateUser(username, password);

    if (user) {
        // 登录成功，设置会话
        req.session.userId = user.id;
        req.session.user = user;
        res.redirect('/main');
    } else {
        // 登录失败
        res.render('pages/login', {errorMessage: '账号或密码错误'});
    }
});

// 登出路由
app.get('/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/login');
});

app.get('/:page', requireAuth, (req, res) => {
    const page = req.params.page;
    const query = req.query;
    const {type} = query;
    let mergeObj = {}

    try {
        // 处理聊天消息发送
        if (page === 'chat' && type === 'sendChatMessage') {
            const {message, channel = 'public'} = query;
            let targetUserId = null;
            if (message) {
                // 检查权限
                let canSend = true;

                switch (channel) {
                    case 'gang':
                        // 检查用户是否有帮会
                        const gangInfo = req.user.gang.getStatus();
                        if (!gangInfo || !gangInfo.id) {
                            canSend = false;
                        }
                        break;

                    case 'team':
                        // 检查用户是否有队伍
                        const teamInfo = req.user.team.getMyTeam(req.user.id);
                        if (!teamInfo) {
                            canSend = false;
                        }
                        break;

                    case 'private':
                        // 私聊需要目标用户ID
                        if (query.targetUserId) {
                            targetUserId = parseInt(query.targetUserId);
                        } else {
                            canSend = false;
                        }
                        break;
                }

                // 获取帮会或队伍ID
                let gangId = null;
                let teamId = null;

                if (channel === 'gang') {
                    const gangInfo = req.user.gang.getStatus();
                    gangId = gangInfo ? gangInfo.id : null;
                } else if (channel === 'team') {
                    const teamInfo = req.user.team.getMyTeam(req.user.id);
                    teamId = teamInfo ? teamInfo.id : null;
                }

                if (canSend) {
                    req.user.chat.sendMessage(
                        req.user.nickname,
                        req.user.id,
                        message,
                        channel,
                        targetUserId,
                        gangId,
                        teamId
                    );
                }
            }
            // 重定向以刷新页面
            if (channel === 'private' && targetUserId) {
                return res.redirect(`/chat?channel=${channel}&targetUserId=${targetUserId}`);
            } else {
                return res.redirect(`/chat?channel=${channel}`);
            }
        }

        // 处理频道切换
        if (page === 'chat' && type === 'channel') {
            const {channel = 'public'} = query;
            // 检查权限
            let canAccess = true;

            switch (channel) {
                case 'gang':
                    // 检查用户是否有帮会
                    const gangInfo = req.user.gang.getStatus();
                    if (!gangInfo || !gangInfo.id) {
                        canAccess = false;
                    }
                    break;

                case 'team':
                    // 检查用户是否有队伍
                    const teamInfo = req.user.team.getMyTeam(req.user.id);
                    if (!teamInfo) {
                        canAccess = false;
                    }
                    break;
            }

            if (canAccess) {
                return res.redirect(`/chat?channel=${channel}`);
            } else {
                // 如果没有权限，重定向到公共频道
                return res.redirect('/chat?channel=public');
            }
        }

        // 处理发送物品
        if (page === 'select-item' && type === 'sendItem') {
            const {targetUserId} = query;
            const {itemId, itemName, itemType, itemInfo, quantity} = req.query;
            
            if (targetUserId && itemId) {
                // 获取目标用户信息
                const targetUser = db.getUserById(targetUserId);
                if (targetUser) {
                    // 从发送方背包中移除物品
                    const item = req.user.backpack.getItemById(itemId);
                    if (item) {
                        const qty = parseInt(quantity) || 1;
                        if (item.num >= qty) {
                            // 移除物品
                            for (let i = 0; i < qty; i++) {
                                req.user.backpack.removeItem(itemId);
                            }
                            
                            // 创建邮件附件
                            const attachment = [{
                                name: itemName,
                                type: parseInt(itemType),
                                num: qty,
                                info: itemInfo ? JSON.parse(itemInfo) : {}
                            }];
                            
                            // 发送邮件
                            const mailResult = req.user.sendMail(
                                targetUserId,
                                targetUser.nickname,
                                '物品赠送',
                                `${req.user.nickname} 给你发送了物品`,
                                attachment
                            );
                            
                            mergeObj = {
                                tip: mailResult.message
                            };
                        } else {
                            mergeObj = {
                                tip: '物品数量不足'
                            };
                        }
                    } else {
                        mergeObj = {
                            tip: '物品不存在'
                        };
                    }
                } else {
                    mergeObj = {
                        tip: '目标用户不存在'
                    };
                }
            }
        }

        // 处理领取邮件附件
        if (page === 'mail-detail' && type === 'claimItems') {
            const {mailId} = query;
            if (mailId) {
                const {message} = req.user.claimMailItems(parseInt(mailId));
                mergeObj = {
                    tip: message
                }
            }
        }

        // 只有在不是特殊页面或者type不为空时才执行exec
        if (type && !['team', 'my-team', 'chat'].includes(page)) {
            let params = (query.params || '').split(',').filter(Boolean);
            if (!params.length) {
                params.push(query)
            }
            mergeObj = req.user.exec(type, params)
        }

        // 处理特殊页面
        const renderParams = req.user.handleSpecialPage(page, query, config);
        mergeObj = {
            tip: '',
            page,
            ...renderParams,
            ...mergeObj,
            ...config,
            query,
            user: req.user
        }

        // 处理物品选择页面
        if (page === 'select-item') {
            const targetUserId = query.targetUserId;
            if (targetUserId) {
                const targetUser = db.getUserById(targetUserId);
                if (targetUser) {
                    mergeObj.targetUser = targetUser;
                }
            }
        }

        // 处理邮件列表页面
        if (page === 'mail-list') {
            mergeObj.mails = req.user.getMailList();
        }

        // 处理邮件详情页面
        if (page === 'mail-detail') {
            const mailId = query.mailId;
            if (mailId) {
                mergeObj.mail = req.user.getMailDetail(parseInt(mailId));
                // 标记为已读
                if (mergeObj.mail) {
                    req.user.markMailAsRead(parseInt(mailId));
                }
            }
        }

        if (page === 'online-users') {
            // 处理在线用户页面
            const onlineUsers = req.user.getOnlineUsersInLocation();
            const currentUserCity = req.user.city._city;
            const currentUserPosition = req.user.city._position;

            mergeObj = {
                ...mergeObj,
                onlineUsers: onlineUsers,
                currentCity: currentUserCity,
                currentPosition: currentUserPosition
            };
        }
        // 在每次请求后保存用户数据到数据库
        db.saveUserData(req.user.id, req.user.getFullState());
        // 检查用户当前状态并根据状态限制访问特定页面
        const userStatus = req.user.getUserStatus();

        let redirectPage = mergeObj.page
        // 根据状态限制页面访问
        if (userStatus === '打怪' && ['fishing', 'trial', 'trial-map', 'voyage', 'main'].includes(redirectPage)) {
            // 打怪状态不能进入钓鱼、副本、航行及main页面，跳转到attack页面
            return res.redirect('/attack');
        }

        if (userStatus === '钓鱼' && ['attack', 'trial', 'trial-map', 'voyage', 'main', 'attack-win'].includes(redirectPage)) {
            // 钓鱼状态不能进入打怪、副本、航行及main页面，跳转到fishing页面
            return res.redirect('/fishing');
        }

        if (userStatus === '副本' && ['fishing', 'voyage', 'main'].includes(redirectPage)) {
            // 副本状态不能进入钓鱼、航行及main页面，跳转到trial-map页面
            return res.redirect('/trial-map');
        }

        if (userStatus === '航行' && redirectPage === 'main') {
            // 航行状态不能进入main页面，跳转到voyage页面
            return res.redirect('/voyage');
        }
        res.render('template', mergeObj);
    } catch (error) {
        // 在每次请求后保存用户数据到数据库
        db.saveUserData(req.user.id, req.user.getFullState());

        res.render('template', {
            tip: error.message,
            page,
            ...config,
            query,
            user: req.user,
            ...mergeObj
        });
    }
});

// 处理POST请求
app.post('/:page', requireAuth, (req, res) => {
    const page = req.params.page;
    const query = req.query;
    const {type} = query;
    let mergeObj = {}

    try {
        // 检查用户当前状态并根据状态限制访问特定页面
        const userStatus = req.user.getUserStatus();

        // 根据状态限制页面访问
        if (userStatus === '打怪' && ['fishing', 'trial', 'trial-map', 'voyage', 'main', 'attack-win'].includes(page)) {
            // 打怪状态不能进入钓鱼、副本、航行及main页面，跳转到attack页面
            return res.redirect('/attack');
        }

        if (userStatus === '钓鱼' && ['attack', 'trial', 'trial-map', 'voyage', 'main', 'attack-win'].includes(page)) {
            // 钓鱼状态不能进入打怪、副本、航行及main页面，跳转到fishing页面
            return res.redirect('/fishing');
        }

        if (userStatus === '副本' && ['fishing', 'voyage', 'main'].includes(page)) {
            // 副本状态不能进入钓鱼、航行及main页面，跳转到trial-map页面
            return res.redirect('/trial-map');
        }

        if (userStatus === '航行' && page === 'main') {
            // 航行状态不能进入main页面，跳转到voyage页面
            return res.redirect('/voyage');
        }

        // 处理创建帮会的POST请求
        if (page === 'my-gang' && type === 'createGang') {
            const gangName = req.body.gangName;
            if (gangName) {
                mergeObj = req.user.createGang(gangName);
            }
        }

        // 处理退出帮会请求
        if (type === 'leaveGang') {
            mergeObj = req.user.leaveGang();
        }

        // 处理婚姻系统的POST请求
        if (page === 'marriage') {
            switch (type) {
                case 'propose':
                    const targetUserId = req.query.targetUserId;
                    if (targetUserId) {
                        mergeObj = req.user.proposeMarriage(parseInt(targetUserId));
                    }
                    break;
                case 'acceptProposal':
                    const proposalId = req.query.proposalId;
                    if (proposalId) {
                        mergeObj = req.user.acceptMarriageProposal(parseInt(proposalId));
                    }
                    break;
                case 'rejectProposal':
                    const rejectProposalId = req.query.proposalId;
                    if (rejectProposalId) {
                        mergeObj = req.user.rejectMarriageProposal(parseInt(rejectProposalId));
                    }
                    break;
                case 'requestDivorce':
                    mergeObj = req.user.requestDivorce();
                    break;
                case 'hostWedding':
                    // 这里可以添加举办婚宴的逻辑
                    mergeObj = {tip: '婚宴功能正在开发中'};
                    break;
            }
        }

        // 在每次请求后保存用户数据到数据库
        db.saveUserData(req.user.id, req.user.getFullState());

        // 处理特殊页面
        const renderParams = req.user.handleSpecialPage(page, query, config);
        res.render('template', {tip: '', ...renderParams, ...mergeObj});
    } catch (error) {
        // 在每次请求后保存用户数据到数据库
        db.saveUserData(req.user.id, req.user.getFullState());

        res.render('template', {
            tip: error.message,
            page,
            ...config,
            query,
            user: req.user,
            ...mergeObj
        });
    }
});

app.get('/fishing', (req, res) => {
    try {
        const user = getUser(req);
        const type = req.query.type;
        const tip = req.query.tip;

        // 创建钓鱼实例
        const fishing = new Fishing(user, user.sailing);

        // 如果有操作类型
        if (type) {
            switch (type) {
                case 'fishing.startFishing':
                    const rodIndex = parseInt(req.query.rodIndex) || 0;
                    const baitIndex = parseInt(req.query.baitIndex) || 0;

                    try {
                        const result = fishing.startFishing(rodIndex, baitIndex);
                        return res.redirect('/fishing');
                    } catch (error) {
                        return res.redirect(`/fishing?tip=${encodeURIComponent(error.message)}`);
                    }

                case 'fishing.cast':
                    try {
                        const result = fishing.cast();
                        return res.redirect(`/fishing?tip=${encodeURIComponent(result.message)}`);
                    } catch (error) {
                        return res.redirect(`/fishing?tip=${encodeURIComponent(error.message)}`);
                    }

                case 'fishing.wait':
                    try {
                        const result = fishing.wait();
                        if (result.end) {
                            // 钓鱼结束，重置为等待状态
                            fishing.fishingState.step = 'waiting';
                            fishing.fishingState.waitCount = 0;
                            fishing.fishingState.reelInCount = 0;
                            fishing.fishingState.letOutCount = 0;
                            return res.redirect(`/fishing?tip=${encodeURIComponent(result.tip)}`);
                        }
                        return res.redirect(`/fishing?tip=${encodeURIComponent(result.tip)}`);
                    } catch (error) {
                        return res.redirect(`/fishing?tip=${encodeURIComponent(error.message)}`);
                    }

                case 'fishing.reelIn':
                    try {
                        const result = fishing.reelIn();
                        if (result.end) {
                            // 钓鱼结束，重置为等待状态
                            fishing.fishingState.step = 'waiting';
                            fishing.fishingState.waitCount = 0;
                            fishing.fishingState.reelInCount = 0;
                            fishing.fishingState.letOutCount = 0;
                            if (result.fish) {
                                return res.redirect(`/fishing?tip=${encodeURIComponent(result.tip + ' 获得: ' + result.fish.name)}`);
                            }
                            return res.redirect(`/fishing?tip=${encodeURIComponent(result.tip)}`);
                        }
                        return res.redirect(`/fishing?tip=${encodeURIComponent(result.tip)}`);
                    } catch (error) {
                        return res.redirect(`/fishing?tip=${encodeURIComponent(error.message)}`);
                    }

                case 'fishing.letOut':
                    try {
                        const result = fishing.letOut();
                        if (result.end) {
                            // 钓鱼结束，重置为等待状态
                            fishing.fishingState.step = 'waiting';
                            fishing.fishingState.waitCount = 0;
                            fishing.fishingState.reelInCount = 0;
                            fishing.fishingState.letOutCount = 0;
                            return res.redirect(`/fishing?tip=${encodeURIComponent(result.tip)}`);
                        }
                        return res.redirect(`/fishing?tip=${encodeURIComponent(result.tip)}`);
                    } catch (error) {
                        return res.redirect(`/fishing?tip=${encodeURIComponent(error.message)}`);
                    }
            }
        }

        // 获取钓鱼状态和可用的鱼竿、鱼饵
        const fishingState = fishing.getFishingStatus();
        const rods = fishing.getRods();
        const baits = fishing.getBaits();

        res.render('pages/fishing', {
            user,
            tip,
            fishingState,
            rods,
            baits
        });
    } catch (error) {
        console.error('/fishing error:', error);
        res.redirect('/main?tip=' + encodeURIComponent('系统错误: ' + error.message));
    }
});

app.get('/voyage', requireAuth, (req, res) => {
    try {
        const user = getUser(req);
        const type = req.query.type;
        const tip = req.query.tip;

        // 检查用户当前状态并根据状态限制访问特定页面
        const userStatus = user.getUserStatus();

        // 根据状态限制页面访问
        if (userStatus === '打怪' && ['main'].includes('voyage')) {
            // 打怪状态不能进入main页面，跳转到attack页面
            return res.redirect('/attack');
        }

        if (userStatus === '钓鱼' && ['main'].includes('voyage')) {
            // 钓鱼状态不能进入main页面，跳转到fishing页面
            return res.redirect('/fishing');
        }

        if (userStatus === '副本' && ['main'].includes('voyage')) {
            // 副本状态不能进入main页面，跳转到trial-map页面
            return res.redirect('/trial-map');
        }

        if (userStatus === '航行' && 'main' === 'main') {
            // 航行状态不能进入main页面，跳转到voyage页面
            // 这里是正常的，不需要跳转
        }

        // 如果有操作类型
        if (type) {
            switch (type) {
                case 'sailing.sail':
                    try {
                        const sailResult = user.sail();

                        // 检查是否遇到副本
                        if (sailResult.type === 'encounter') {
                            return res.redirect(`/voyage?tip=在航行途中，${sailResult.tip} 突然你遇到了${sailResult.name}！`);
                        }

                        if (sailResult.arrived) {
                            return res.redirect(`/main?tip=已到达${sailResult.city}`);
                        }
                        return res.redirect('/voyage');
                    } catch (error) {
                        return res.redirect(`/voyage?tip=${encodeURIComponent(error.message)}`);
                    }

                case 'sailing.toggleAutoSailing':
                    try {
                        const autoSailResult = user.toggleAutoSailing();
                        return res.redirect('/voyage');
                    } catch (error) {
                        return res.redirect(`/voyage?tip=${encodeURIComponent(error.message)}`);
                    }

                case 'sailing.returnSailing':
                    try {
                        user.returnSailing();
                        return res.redirect('/voyage');
                    } catch (error) {
                        return res.redirect(`/voyage?tip=${encodeURIComponent(error.message)}`);
                    }

                case 'sailing.diving':
                    try {
                        const diveResult = user.diving();

                        // 检查是否遇到潜水副本
                        if (diveResult.type === 'encounter') {
                            return res.redirect(`/voyage?tip=在潜水探索中，${diveResult.tip} 突然你发现了${diveResult.name}！`);
                        }

                        // 普通潜水结果
                        return res.redirect('/voyage');
                    } catch (error) {
                        return res.redirect(`/voyage?tip=${encodeURIComponent(error.message)}`);
                    }
            }
        }

        res.render('pages/voyage', {
            user,
            tip
        });
    } catch (error) {
        console.error('/voyage error:', error);
        res.redirect('/main?tip=' + encodeURIComponent('系统错误: ' + error.message));
    }
});

app.listen(port, () => {
    console.log(`Server is running on port ${port}`);
});