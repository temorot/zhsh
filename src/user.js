import Play from './play.js';
import Monster from "./monster.js";
import Npc from "./npc.js";
import City from "./city.js";
import Equipment from "./equipment.js";
import Backpack from "./backpack.js";
import Sailing from "./sailing.js";
import Chat from "./chat.js";
import Team from "./team.js";
import ChatHandler from "./chatHandler.js";
import TeamHandler from "./teamHandler.js";
import Task from "./task.js";
import Gang from "./gang.js";
import Goods from "./goods.js";
import PetManager from "./petManager.js";
import Trial from "./trial.js";
import Fish from "./fish.js";
import Strengthen from "./strengthen.js";

export default class User {
    constructor(nickname, id, database = null) {
        this.nickname = nickname;
        this.id = id;
        this.backpack = new Backpack();
        this.equipment = new Equipment();
        // 初始化任务系统
        this.play = new Play(this.equipment, this.backpack);
        this.city = new City();
        this.task = new Task(this.backpack, this.city, this.play);
        this.npc = new Npc(this.city, this.play, this.backpack, this.task);
        this.sailing = new Sailing(this.play, this.city);
        this.trial = new Trial(this.city, this.task, this.play);
        // 初始化聊天系统
        this.chat = new Chat(database, id);
        // 初始化队伍系统
        this.team = new Team(database);
        // 初始化帮会系统
        this.gang = new Gang(database);
        this.gang.init(id);
        // 初始化宠物管理系统
        this.petManager = new PetManager(id, database, this.backpack, this.play);
        this.monster = new Monster(this.play, this.city, this.backpack, this.task, this.petManager);
        // 初始化自动攻击状态
        this.isAutoAttackEnabled = false;
        this.fish = new Fish(this.play, this.sailing);
        // 初始化强化系统
        this.strengthen = new Strengthen();
        // 初始化药品栏设置
        this.medicineSettings = [];
    }

    getPlay() {
        // 每次获取Play实例时更新体力宝加成
        this.play.updateStaminaBonus();
        return this.play;
    }

    getCity() {
        return this.city.getStatus()
    }

    getNpc(isMonsters) {
        return this.npc.getStatus(isMonsters)
    }

    getEquipment() {
        return this.equipment.getStatus()
    }

    getBackpack() {
        return this.backpack.getStatus()
    }

    getMonster() {
        return this.monster.getStatus()
    }

    // 切换自动攻击状态
    toggleAutoAttack() {
        this.isAutoAttackEnabled = !this.isAutoAttackEnabled;
    }

    getSailing() {
        return this.sailing.getSailingStatus()
    }

    // 发送聊天消息
    sendChatMessage(message, channel = 'public', targetUserId = null, gangId = null, teamId = null) {
        return this.chat.sendMessage(this.nickname, this.id, message, channel, targetUserId, gangId, teamId);
    }

    // 获取私聊会话列表
    getPrivateChatSessions() {
        if (this.chat.db) {
            return this.chat.db.getPrivateChatSessions(this.id);
        }
        return [];
    }

    // 获取聊天消息
    getChatMessages(limit = 50) {
        return this.chat.getMessages(limit);
    }
    // 创建队伍
    createTeam(teamName, teamType, target) {
        return this.team.createTeam(this, teamName, teamType, target);
    }

    // 加入队伍
    joinTeam(teamId) {
        return this.team.joinTeam(this.id, this.nickname, this.play.level, teamId);
    }

    // 退出队伍
    leaveTeam(teamId) {
        return this.team.leaveTeam(this.id, teamId);
    }

    // 解散队伍
    disbandTeam(teamId) {
        return this.team.disbandTeam(this.id, teamId);
    }

    // 获取队伍列表
    getTeams(page = 1, pageSize = 10) {
        return this.team.getTeams(page, pageSize);
    }

    // 获取我的队伍
    getMyTeam() {
        return this.team.getMyTeam(this.id);
    }

    // 帮会相关方法
    createGang(name) {
        return this.gang.create(name, this.id, this.nickname);
    }

    joinGang(gangId) {
        return this.gang.joinGang(gangId, this.id, this.nickname);
    }

    leaveGang() {
        return this.gang.leaveGang(this.id);
    }

    donateToGang(donationType, amount, contribution) {
        // 确保amount和contribution是数字类型
        const amountNum = parseInt(amount, 10);
        const contributionNum = parseInt(contribution, 10);

        // 检查参数是否为有效数字
        if (isNaN(amountNum) || isNaN(contributionNum)) {
            return {success: false, message: '参数错误：捐献数量和贡献值必须是数字'};
        }

        return this.gang.donate(this.id, this.nickname, donationType, amountNum, contributionNum);
    }

    addGangStorageItem(itemId) {
        // 获取背包中的物品
        const backpackItems = this.backpack.getStatus().items;
        // 使用id属性查找物品（装备类型为1）
        const equipItems = backpackItems.filter(item => item.type === 1);
        const item = equipItems.find(item => item.id === itemId);

        if (!item) {
            return {success: false, message: '物品不存在'};
        }

        // 添加到帮会仓库（包含物品的完整信息）
        const result = this.gang.addItemToStorage(item.name, item.level, item.info);

        // 如果添加成功，从背包中移除物品
        if (result.success) {
            // 根据物品的id属性从背包中移除物品
            this.backpack.removeItem(item.id);
        }

        // 无论是否成功都返回结果，以便前端显示消息
        return result;
    }

    removeGangStorageItem(storageId) {
        // 先获取物品信息
        const item = this.gang.getStorageItemById(storageId);
        if (!item) {
            return {success: false, message: '物品不存在'};
        }

        // 从仓库中移除物品
        const result = this.gang.removeItemFromStorage(storageId);

        // 如果移除成功，将物品添加到背包中
        if (result.success) {
            // 使用Goods类创建物品并添加到背包（包含完整信息）
            const goods = new Goods({
                name: item.item_name,
                type: 1, // 装备类型
                num: 1,
                info: item.item_info
            });
            this.backpack.addItem(goods);
        }

        return result;
    }

    getBackpackItems() {
        // 获取背包中的所有物品，并筛选出装备类物品（类型为1的物品）
        return this.backpack.getStatus().items.filter(item => item.type === 1);
    }

    // 任务系统相关方法
    acceptTask(taskIndex) {
        return this.task.acceptTask(taskIndex);
    }

    submitTask(taskIndex) {
        return this.task.submitTask(taskIndex);
    }

    // 好友系统相关方法
    addFriend(friendId) {
        const db = this.chat.db;
        if (!db) {
            return {success: false, message: '数据库连接失败'};
        }

        // 不能添加自己为好友
        if (this.id === friendId) {
            return {success: false, message: '不能添加自己为好友'};
        }

        const result = db.addFriendRequest(this.id, friendId);
        if (result) {
            return {success: true, message: '好友申请已发送'};
        } else {
            return {success: false, message: '好友申请发送失败，可能已发送过申请或已经是好友'};
        }
    }

    setMedicine({slot, itemId}) {
        slot = +slot
        if (slot >= 0 && slot < 6 && itemId) {
            var item = this.backpack.getItemById(itemId);
            if (item && (item.type === 3 || item.type === 4)) {
                // 初始化药品栏设置（如果不存在）
                if (!this.medicineSettings) {
                    this.medicineSettings = [];
                }

                // 设置药品栏
                this.medicineSettings[slot] = {
                    id: item.id,
                    name: item.name
                };

                return {
                    tip: '药品设置成功'
                }
            }
        }
    }

    clearMedicineSettings() {
        this.medicineSettings = [];
        return {
            tip: '药品栏已清空'
        }
    }

    /**
     * 接受好友申请
     * @param {number} friendId - 好友ID（发起申请的人）
     * @returns {object} 操作结果
     */
    acceptFriendRequest(friendId) {
        const db = this.chat.db;
        if (!db) {
            return {success: false, message: '数据库连接失败'};
        }

        const result = db.acceptFriendRequest(this.id, friendId);
        if (result) {
            return {success: true, message: '已接受好友申请'};
        } else {
            return {success: false, message: '接受好友申请失败'};
        }
    }

    rejectFriendRequest(friendId) {
        return this.removeFriend(friendId);
    }

    removeFriend(friendId) {
        const db = this.chat.db;
        if (!db) {
            return {success: false, message: '数据库连接失败'};
        }

        const result = db.removeFriend(this.id, friendId);
        if (result) {
            return {success: true, message: '已删除好友'};
        } else {
            return {success: false, message: '删除好友失败'};
        }
    }

    getFriends() {
        const db = this.chat.db;
        if (!db) {
            return [];
        }

        return db.getFriends(this.id);
    }

    getFriendRequests() {
        const db = this.chat.db;
        if (!db) {
            return [];
        }

        return db.getFriendRequests(this.id);
    }

    /**
     * 获取当前位置的在线用户列表
     * @returns {Array} 在线用户列表
     */
    getOnlineUsersInLocation() {
        // 获取数据库实例
        const db = this.chat.db;
        if (!db) {
            return [];
        }

        // 获取当前用户的位置信息
        const currentUserCity = this.city._city;
        const currentUserPosition = this.city._position;
        const currentUserId = this.id;
        const currentTime = Date.now();

        // 获取所有用户数据
        const sql = 'SELECT id, username, nickname FROM users';
        const allUsers = db.executeSQL(sql, [], 'all');

        // 过滤出在同一位置且在线的用户（5分钟内有活动）
        const onlineUsers = allUsers.filter(user => {
            // 排除自己
            if (user.id === currentUserId) {
                return false;
            }

            // 获取该用户的游戏数据
            const userData = db.loadUserData(user.id);
            if (!userData || !userData.city || !userData.updated_at) {
                return false;
            }

            // 检查位置是否相同
            if (userData.city._city !== currentUserCity ||
                userData.city._position !== currentUserPosition) {
                return false;
            }

            // 检查最后活动时间是否在5分钟内 (300000毫秒)
            const lastActiveTime = new Date(userData.updated_at).getTime();
            if (currentTime - lastActiveTime > 300000) {
                return false;
            }

            // 添加用户昵称到返回数据中
            user.nickname = user.nickname || user.username;
            return true;
        });

        return onlineUsers;
    }

    // 处理特殊页面的统一入口
    handleSpecialPage(page, query, config) {
        switch (page) {
            case 'chat':
                const channel = query.channel || 'public';
                // 获取聊天消息
                let chatMessages = [];
                let targetUserInfo = null;
                let privateChatSessions = [];

                // 获取私聊会话列表
                privateChatSessions = this.getPrivateChatSessions();

                // 根据频道类型处理消息获取
                switch (channel) {
                    case 'private':
                        if (query.targetUserId) {
                            const targetUserId = parseInt(query.targetUserId);
                            // 获取目标用户信息
                            if (this.chat.db) {
                                targetUserInfo = this.chat.db.getUserById(targetUserId);
                            }

                            // 从数据库加载私聊消息
                            if (this.chat.db) {
                                const privateMessages = this.chat.db.getChatMessages(50, 'private', this.id);
                                chatMessages = privateMessages.map(msg => ({
                                    id: msg.id,
                                    user: msg.username,
                                    userId: msg.user_id,
                                    targetUserId: msg.target_user_id, // 添加targetUserId字段
                                    message: msg.message,
                                    channel: msg.type || 'private',
                                    timestamp: new Date(msg.created_at)
                                })).filter(msg =>
                                    (msg.userId === this.id && msg.targetUserId === targetUserId) ||
                                    (msg.userId === targetUserId && msg.targetUserId === this.id)
                                );
                            }
                        }
                        break;

                    case 'gang':
                        // 检查用户是否有帮会
                        const gangInfo = this.gang.getStatus();
                        if (gangInfo && gangInfo.id) {
                            // 重新从数据库加载帮会聊天消息
                            if (this.chat.db) {
                                const gangMessages = this.chat.db.getChatMessages(50, 'gang', this.id);
                                chatMessages = gangMessages.map(msg => ({
                                    id: msg.id,
                                    user: msg.username,
                                    userId: msg.user_id,
                                    message: msg.message,
                                    channel: msg.type || 'gang',
                                    timestamp: new Date(msg.created_at)
                                }));
                            }
                        }
                        break;

                    case 'team':
                        // 检查用户是否有队伍
                        const teamInfo = this.team.getMyTeam(this.id);
                        if (teamInfo) {
                            // 重新从数据库加载队伍聊天消息
                            if (this.chat.db) {
                                const teamMessages = this.chat.db.getChatMessages(50, 'team', this.id);
                                chatMessages = teamMessages.map(msg => ({
                                    id: msg.id,
                                    user: msg.username,
                                    userId: msg.user_id,
                                    message: msg.message,
                                    channel: msg.type || 'team',
                                    timestamp: new Date(msg.created_at)
                                }));
                            }
                        }
                        break;

                    default:
                        // 公共频道或其他默认频道
                        chatMessages = this.chat.getMessages(50, channel);
                }

                return {
                    chatMessages: chatMessages,
                    channel: channel,
                    targetUser: targetUserInfo,
                    privateChatSessions: privateChatSessions
                };
            case 'team':
                return TeamHandler.handleTeamRequest(this, query, config);
            case 'my-team':
                return TeamHandler.handleMyTeamRequest(this, query, config);
            case 'voyage':
                const sailing = this.sailing;
                return {
                    tip: '',
                    page,
                    ...config,
                    query,
                    user: this,
                    sailingStatus: sailing.getSailingStatus()
                };
            case 'task':
                const taskIndexParam = query.params ? parseInt(query.params) : null;
                let taskInfo = null;

                if (taskIndexParam !== null) {
                    const taskData = this.task.getTaskData(taskIndexParam);
                    if (taskData) {
                        taskInfo = {
                            ...taskData,
                            isAccepted: this.task.isTaskAccepted(taskIndexParam),
                            isCompleted: this.task.isTaskCompleted(taskIndexParam)
                        };
                    }
                }

                return {
                    tip: '',
                    page: 'task',
                    ...config,
                    query,
                    user: this,
                    taskInfo
                };
            case 'task-list':
                return {
                    tip: '',
                    page: 'task-list',
                    ...config,
                    query,
                    user: this
                };
            case 'npc-tasks':
                return {
                    tip: '',
                    page: 'npc-tasks',
                    ...config,
                    query,
                    user: this
                };
            case 'npc-task-direct':
                return {
                    tip: '',
                    page: 'npc-task-direct',
                    ...config,
                    query,
                    user: this
                };
            case 'task-detail':
                const taskDetailIndex = query.taskIndex ? parseInt(query.taskIndex) : null;
                let detailTaskInfo = null;

                if (taskDetailIndex !== null) {
                    const taskData = this.task.getTaskData(taskDetailIndex);
                    if (taskData) {
                        detailTaskInfo = {
                            ...taskData,
                            isAccepted: this.task.isTaskAccepted(taskDetailIndex),
                            isCompleted: this.task.isTaskCompleted(taskDetailIndex)
                        };
                    }
                }

                return {
                    tip: '',
                    page: 'task-detail',
                    ...config,
                    query,
                    user: this,
                    taskInfo: detailTaskInfo
                };
            // 帮会相关页面
            case 'my-gang':
                return {
                    tip: '',
                    page: 'my-gang',
                    ...config,
                    query,
                    user: this,
                    gangInfo: this.gang.getStatus(),
                    gangMembers: this.gang.getMembers(),
                    gangMembersCount: this.gang.getMembers().length
                };
            case 'gang-detail':
                // 获取帮会ID
                const gangId = query.id ? parseInt(query.id) : null;
                if (!gangId) {
                    return {
                        tip: '',
                        page: 'gang-detail',
                        ...config,
                        query,
                        user: this,
                        gang: null
                    };
                }

                // 检查用户是否是该帮会成员
                const userGang = this.gang.getStatus();
                const isMember = userGang && userGang.id === gangId;

                // 如果是自己的帮会，直接跳转到my-gang页面
                if (isMember) {
                    return {
                        tip: '',
                        page: 'my-gang',
                        ...config,
                        query,
                        user: this,
                        gangInfo: userGang,
                        gangMembers: this.gang.getMembers(),
                        gangMembersCount: this.gang.getMembers().length
                    };
                }

                // 获取帮会信息
                const targetGang = this.gang.db ? this.gang.db.getGangById(gangId) : null;
                const gangMembers = this.gang.db ? this.gang.db.getGangMembers(gangId) : [];

                return {
                    tip: '',
                    page: 'gang-detail',
                    ...config,
                    query,
                    user: this,
                    gang: targetGang,
                    gangMembers: gangMembers,
                    isMember: isMember
                };
            case 'gang-list':
                return {
                    tip: '',
                    page: 'gang-list',
                    ...config,
                    query,
                    user: this,
                    gangList: this.gang.getGangList()
                };
            case 'gang-store':
                return {
                    tip: '',
                    page: 'gang-store',
                    ...config,
                    query,
                    user: this,
                    gangInfo: this.gang.getStatus(),
                    storageItems: this.gang.getStorageItems()
                };
            case 'gang-store-deposit':
                return {
                    tip: '',
                    page: 'gang-store-deposit',
                    ...config,
                    query,
                    user: this,
                    gangInfo: this.gang.getStatus(),
                    storageItems: this.gang.getStorageItems(),
                    backpackItems: this.getBackpackItems()
                };
            case 'gang-member':
                return {
                    tip: '',
                    page: 'gang-member',
                    ...config,
                    query,
                    user: this,
                    gangInfo: this.gang.getStatus(),
                    gangMembers: this.gang.getMembers()
                };
            case 'gang-donation':
                return {
                    tip: '',
                    page: 'gang-donation',
                    ...config,
                    query,
                    user: this,
                    gangInfo: this.gang.getStatus(),
                    donationRecords: this.gang.getDonationRecords()
                };
            case 'gang-shop':
                return {
                    tip: '',
                    page: 'gang-shop',
                    ...config,
                    query,
                    user: this,
                    gangInfo: this.gang.getStatus(),
                    shopItems: this.gang.getShopItems()
                };
            case 'create-gang':
                return {
                    tip: '',
                    page: 'create-gang',
                    ...config,
                    query,
                    user: this,
                    gangInfo: this.gang.getStatus()
                };
            case 'role-status':
                // 处理角色状态页面
                const userId = query.userId;
                let targetUser = this;

                // 如果查询参数中有userId且不等于当前用户ID，则查找其他用户
                if (userId && userId !== this.id) {
                    // 从数据库获取目标用户信息
                    const db = this.chat.db; // 使用聊天系统中的数据库实例
                    if (db) {
                        const userData = db.getUserById(userId);
                        if (userData) {
                            // 创建目标用户实例
                            targetUser = new User(userData.nickname, userData.id, db);
                            // 恢复用户状态
                            const savedUserData = db.loadUserData(userId);
                            if (savedUserData) {
                                targetUser.restoreState(savedUserData);
                            }
                        }
                    }

                    // 返回角色状态页面数据（查看他人信息）
                    return {
                        tip: '',
                        page: 'role-status',
                        ...config,
                        query,
                        user: this, // 当前用户
                        targetUser: targetUser, // 目标用户
                        isSelf: false // 标记不是查看自己的信息
                    };
                } else {
                    // 返回角色状态页面数据（查看自己信息）
                    return {
                        tip: '',
                        page: 'role-status',
                        ...config,
                        query,
                        user: this,
                        targetUser: this,
                        isSelf: true // 标记是查看自己的信息
                    };
                }
            case 'friend':
                // 处理好友页面
                const action = query.action;
                const friendUserId = query.userId ? parseInt(query.userId) : null;
                let message = null;

                // 处理好友操作
                if (action && friendUserId) {
                    switch (action) {
                        case 'add':
                            const addResult = this.addFriend(friendUserId);
                            message = {type: addResult.success ? 'success' : 'error', text: addResult.message};
                            break;
                        case 'accept':
                            const acceptResult = this.acceptFriendRequest(friendUserId);
                            message = {type: acceptResult.success ? 'success' : 'error', text: acceptResult.message};
                            break;
                        case 'reject':
                            const rejectResult = this.rejectFriendRequest(friendUserId);
                            message = {type: rejectResult.success ? 'success' : 'error', text: rejectResult.message};
                            break;
                        case 'remove':
                            const removeResult = this.removeFriend(friendUserId);
                            message = {type: removeResult.success ? 'success' : 'error', text: removeResult.message};
                            break;
                    }
                }

                // 获取好友列表或好友申请列表
                const showRequests = query.show === 'requests';
                const friends = showRequests ? null : this.getFriends();
                const friendRequests = showRequests ? this.getFriendRequests() : null;

                return {
                    tip: '',
                    page: 'friend',
                    ...config,
                    query,
                    user: this,
                    friends,
                    friendRequests,
                    showRequests,
                    message
                };
            case 'pet':
                // 获取用户的宠物列表
                const pets = this.petManager.getPets();

                // 如果有选中的宠物，获取其详细信息
                let selectedPet = null;
                if (typeof query.petIndex !== 'undefined') {
                    const petIndex = parseInt(query.petIndex);
                    if (!isNaN(petIndex) && petIndex >= 0 && petIndex < pets.length) {
                        selectedPet = pets[petIndex];
                    }
                } else if (pets.length > 0) {
                    // 默认选择第一只宠物
                    selectedPet = pets[0];
                }

                return {
                    tip: '',
                    page: 'pet',
                    ...config,
                    query,
                    user: this,
                    pets,
                    selectedPet
                };
            case 'pet-hatch':
                // 获取背包中的宠物蛋数量
                const normalEggs = this.backpack.getItemsByType(20).filter(egg =>
                    egg.name === "宠物蛋").reduce((total, egg) => total + egg.num, 0);

                const ancientEggs = this.backpack.getItemsByType(20).filter(egg =>
                    egg.name === "高级宠物蛋").reduce((total, egg) => total + egg.num, 0);

                return {
                    tip: '',
                    page: 'pet-hatch',
                    ...config,
                    query,
                    user: this,
                    normalEggs,
                    ancientEggs
                };
            case 'pet-tool':
                // 根据action参数确定显示的物品类型
                let items = [];
                if (query.action === 'feed') {
                    // 获取饲料类物品
                    items = this.backpack.getItemsByType(25);
                } else if (query.action === 'clean') {
                    // 获取清洁剂类物品
                    items = this.backpack.getItemsByType(26);
                } else if (query.action === 'grow') {
                    // 获取成长类物品（暂时为空，可以后续添加相关物品）
                    items = this.backpack.getItemsByType(27);
                } else {
                    // 获取所有宠物用品
                    items = this.backpack.getPetItems();
                }

                // 为每个物品添加索引信息
                items = items.map((item) => ({
                    ...item,
                    id: this.backpack.getItemById(item.id) ? item.id : null
                }));

                return {
                    tip: '',
                    page: 'pet-tool',
                    ...config,
                    query,
                    user: this,
                    items
                };

            // 婚姻系统相关页面
            case 'marriage':
                // 婚姻主页面
                const marriageInfo = this.getMarriageInfo();
                const receivedProposals = this.getReceivedMarriageProposals();
                const sentProposals = this.getSentMarriageProposals();
                const eligibleFriends = this.getEligibleFriendsForMarriage();

                return {
                    tip: '',
                    page: 'marriage',
                    ...config,
                    query,
                    user: this,
                    marriageInfo,
                    receivedProposals,
                    sentProposals,
                    eligibleFriends
                };

            case 'marriage-propose':
                // 发起求婚页面
                const allFriends = this.getFriends();
                const eligibleFriendsForProposal = allFriends.filter(friend => {
                    // 排除已经结婚的和已经有求婚申请的
                    return !this.isMarriedTo(friend.id) && !this.getMarriageProposalWith(friend.id);
                });

                return {
                    tip: '',
                    page: 'marriage-propose',
                    ...config,
                    query,
                    user: this,
                    friends: eligibleFriendsForProposal
                };

            case 'marriage-wedding':
                // 举办婚宴页面
                const userMarriageInfo = this.getMarriageInfo();
                if (!userMarriageInfo) {
                    return {
                        tip: '您尚未结婚，无法举办婚宴',
                        page: 'marriage',
                        ...config,
                        query,
                        user: this,
                        marriageInfo: null,
                        receivedProposals: this.getReceivedMarriageProposals(),
                        sentProposals: this.getSentMarriageProposals(),
                        eligibleFriends: this.getEligibleFriendsForMarriage()
                    };
                }

                return {
                    tip: '',
                    page: 'marriage-wedding',
                    ...config,
                    query,
                    user: this,
                    marriageInfo: userMarriageInfo
                };

            case 'marriage-divorce':
                // 强制离婚页面
                const divorceMarriageInfo = this.getMarriageInfo();
                if (!divorceMarriageInfo) {
                    return {
                        tip: '您尚未结婚，无法申请离婚',
                        page: 'marriage',
                        ...config,
                        query,
                        user: this,
                        marriageInfo: null,
                        receivedProposals: this.getReceivedMarriageProposals(),
                        sentProposals: this.getSentMarriageProposals(),
                        eligibleFriends: this.getEligibleFriendsForMarriage()
                    };
                }

                return {
                    tip: '',
                    page: 'marriage-divorce',
                    ...config,
                    query,
                    user: this,
                    marriageInfo: divorceMarriageInfo
                };

            default:
                return {
                    tip: '',
                    page,
                    ...config,
                    query,
                    user: this
                };
        }
    }

    exec(type, params) {
        params = params || []
        if (this[type]) {
            return this[type](...params)
        }
        const [t1, t2] = type.split('.')
        return this[t1]?.[t2]?.(...params)
    }

    getStatus() {
        return {
            nickname: this.nickname,
            id: this.id,
        };
    }

    // 获取完整的用户状态用于保存到数据库
    getFullState() {
        const res = {
            nickname: this.nickname,
            id: this.id,
            // 不再需要保存聊天消息，因为已经独立存储在数据库中
            chat: this.chat.getState(),
            // 不再需要保存队伍信息，因为已经独立存储在数据库中
            team: this.team.getState(),
            // 帮会信息通过数据库存储，不需要保存在用户状态中
            isAutoAttackEnabled: this.isAutoAttackEnabled,
        }
        const modalNames = ['backpack', 'equipment', 'play', 'city', 'monster', 'npc', 'task', 'medicineSettings', 'trial', 'petManager', 'sailing'];
        const excludedKeys = ['db'];
        modalNames.forEach(name => {
            const r = {}
            Object.keys(this[name]).forEach(key => {
                if (modalNames.includes(key) || excludedKeys.includes(key)) {
                    return
                }
                r[key] = this[name][key];
            })
            res[name] = r;
        });
        return res;
    }

    // 神父功能：祈祷（回满血）
    priest_pray() {
        // 检查是否有足够的铜币
        /*        if (this.play.copper < 1000) {
                    return {tip: '你的铜币不足1000，无法进行祈祷！'};
                }

                // 扣除费用
                this.play.copper -= 1000;*/

        // 执行功能
        const maxHealth = this.play.health;
        this.play.currentHealth = maxHealth;
        return {tip: '你进行了祈祷，生命值已完全恢复！'};
    }

    // 神父功能：忏悔（减少4点罪恶值）
    priest_repent() {
        // 检查是否有足够的铜币
        if (this.play.copper < 1000) {
            return {tip: '你的铜币不足1000，无法进行忏悔！'};
        }

        // 扣除费用
        this.play.copper -= 1000;

        // 这里使用reputation属性存储罪恶值
        const currentReputation = this.play.reputation;
        this.play.reputation = Math.max(0, currentReputation - 4);
        return {tip: '你进行了忏悔，罪恶值减少了4点！'};
    }

    // 女巫功能：占卜（增加5点幸运值，最多到70）
    witch_divine() {
        // 检查是否有足够的铜币
        if (this.play.copper < 1000) {
            return {tip: '你的铜币不足1000，无法进行占卜！'};
        }

        // 扣除费用
        this.play.copper -= 1000;

        const currentLuck = this.play.luck;
        if (currentLuck >= 70) {
            return {tip: '你的幸运值已经达到上限！'};
        }

        const newLuck = Math.min(70, currentLuck + 5);
        this.play.luck = newLuck;
        return {tip: `你进行了占卜，幸运值增加了${newLuck - currentLuck}点！`};
    }

    // 赌场功能：赌大小
    casino_dice() {
        // 检查是否有足够的铜币
        if (this.play.copper < 1000) {
            return {tip: '你的铜币不足1000，无法进行赌博！'};
        }

        // 扣除费用
        this.play.copper -= 1000;

        // 生成随机数1-6代表骰子点数
        const playerGuess = Math.floor(Math.random() * 6) + 1;
        const diceResult = Math.floor(Math.random() * 6) + 1;

        if (playerGuess === diceResult) {
            // 猜对了，赢得1银贝
            this.play.copper += 1000;
            return {tip: `骰子结果是${diceResult}点，你猜对了！赢得1银贝。`};
        } else {
            // 猜错了，输掉1银贝
            this.play.copper -= 1000;
            return {tip: `骰子结果是${diceResult}点，你猜错了！输掉1银贝。`};
        }
    }

    // 赌场功能：石头剪刀布
    casino_rps() {
        // 检查是否有足够的铜币
        if (this.play.copper < 1000) {
            return {tip: '你的铜币不足1000，无法进行赌博！'};
        }

        // 扣除费用
        this.play.copper -= 1000;

        // 生成玩家和庄家的选择（0=石头，1=剪刀，2=布）
        const playerChoice = Math.floor(Math.random() * 3);
        const bankerChoice = Math.floor(Math.random() * 3);

        const choices = ['石头', '剪刀', '布'];
        const playerChoiceText = choices[playerChoice];
        const bankerChoiceText = choices[bankerChoice];

        // 判断胜负
        if (playerChoice === bankerChoice) {
            // 平局
            return {tip: `你出了${playerChoiceText}，庄家出了${bankerChoiceText}，平局！`};
        } else if (
            (playerChoice === 0 && bankerChoice === 1) ||
            (playerChoice === 1 && bankerChoice === 2) ||
            (playerChoice === 2 && bankerChoice === 0)
        ) {
            // 玩家胜利
            this.play.copper += 1000;
            return {tip: `你出了${playerChoiceText}，庄家出了${bankerChoiceText}，你赢了！赢得1银贝。`};
        } else {
            // 玩家失败
            this.play.copper -= 1000;
            return {tip: `你出了${playerChoiceText}，庄家出了${bankerChoiceText}，你输了！输掉1银贝。`};
        }
    }

    // 从保存的数据中恢复用户状态
    restoreState(state) {
        if (!state) return;

        this.nickname = state.nickname;
        this.id = state.id;
        // 恢复自动攻击状态
        this.isAutoAttackEnabled = state.isAutoAttackEnabled || false;
        const modalNames = ['backpack', 'equipment', 'play', 'city', 'monster', 'npc', 'task', 'trial', 'petManager', 'sailing'];
        const excludedKeys = ['db'];
        modalNames.forEach(name => {
            if (state[name]) {
                Object.keys(state[name]).forEach(key => {
                    if (modalNames.includes(key) || excludedKeys.includes(key)) {
                        return
                    }
                    this[name][key] = state[name][key];
                })
            }
        });

        // 恢复聊天状态（消息将从数据库加载）
        if (state.chat) {
            this.chat.restoreState(state.chat);
        }

        // 恢复队伍状态（队伍信息将从数据库加载）
        if (state.team) {
            this.team.restoreState(state.team);
        }

        // 恢复任务状态
        if (state.task) {
            this.task.restoreState(state.task);
        }

        // 初始化帮会系统
        this.gang.init(this.id);
    }

    // 婚姻系统相关方法
    // 获取可求婚的好友列表（亲密度≥700且对方未有伴侣）
    getEligibleFriendsForMarriage() {
        const db = this.chat.db;
        if (!db) {
            return [];
        }

        // 获取所有好友
        const friends = db.getFriends(this.id);

        // 过滤出符合求婚条件的好友（亲密度≥700且未结婚）
        const eligibleFriends = friends.filter(friend => {
            // 检查亲密度（这里简化处理，实际应该有一个亲密度系统）
            // 检查对方是否已婚（这里简化处理，实际应该查询婚姻表）
            return true; // 简化处理，实际应根据具体逻辑判断
        });

        return eligibleFriends;
    }

    // 发起求婚
    proposeMarriage(targetUserId) {
        const db = this.chat.db;
        if (!db) {
            return {success: false, message: '数据库连接失败'};
        }

        // 检查是否已经是夫妻
        const isMarried = this.isMarriedTo(targetUserId);
        if (isMarried) {
            return {success: false, message: '你们已经是夫妻了'};
        }

        // 检查是否已经求婚
        const existingProposal = this.getMarriageProposalWith(targetUserId);
        if (existingProposal) {
            return {success: false, message: '求婚申请已发送，请等待对方回应'};
        }

        // 创建求婚申请
        const sql = `
            INSERT INTO marriage_proposals (proposer_id, proposee_id, status, created_at)
            VALUES (?, ?, 'pending', CURRENT_TIMESTAMP)
        `;

        try {
            db.executeSQL(sql, [this.id, targetUserId], 'run');
            return {success: true, message: '求婚申请已发送'};
        } catch (error) {
            console.error('求婚申请失败:', error);
            return {success: false, message: '求婚申请发送失败'};
        }
    }

    // 获取收到的求婚申请
    getReceivedMarriageProposals() {
        const db = this.chat.db;
        if (!db) {
            return [];
        }

        const sql = `
            SELECT p.*, u.nickname as proposer_nickname
            FROM marriage_proposals p
                     JOIN users u ON p.proposer_id = u.id
            WHERE p.proposee_id = ?
              AND p.status = 'pending'
        `;

        return db.executeSQL(sql, [this.id], 'all');
    }

    // 获取发出的求婚申请
    getSentMarriageProposals() {
        const db = this.chat.db;
        if (!db) {
            return [];
        }

        const sql = `
            SELECT p.*, u.nickname as proposee_nickname
            FROM marriage_proposals p
                     JOIN users u ON p.proposee_id = u.id
            WHERE p.proposer_id = ?
              AND p.status = 'pending'
        `;

        return db.executeSQL(sql, [this.id], 'all');
    }

    // 检查两人是否已婚
    isMarriedTo(userId) {
        const db = this.chat.db;
        if (!db) {
            return false;
        }

        const sql = `
            SELECT *
            FROM marriages
            WHERE (user1_id = ? AND user2_id = ?)
               OR (user1_id = ? AND user2_id = ?)
                AND status = 'married'
        `;

        const result = db.executeSQL(sql, [this.id, userId, userId, this.id], 'get');
        return !!result;
    }

    // 获取与某人的求婚申请状态
    getMarriageProposalWith(userId) {
        const db = this.chat.db;
        if (!db) {
            return null;
        }

        const sql = `
            SELECT *
            FROM marriage_proposals
            WHERE ((proposer_id = ? AND proposee_id = ?) OR (proposer_id = ? AND proposee_id = ?))
              AND status = 'pending'
        `;

        return db.executeSQL(sql, [this.id, userId, userId, this.id], 'get');
    }

    // 接受求婚
    acceptMarriageProposal(proposalId) {
        const db = this.chat.db;
        if (!db) {
            return {success: false, message: '数据库连接失败'};
        }

        // 获取求婚信息
        const proposalSql = `SELECT *
                             FROM marriage_proposals
                             WHERE id = ?
                               AND proposee_id = ?`;
        const proposal = db.executeSQL(proposalSql, [proposalId, this.id], 'get');

        if (!proposal) {
            return {success: false, message: '求婚申请不存在'};
        }

        // 检查求婚是否已过期（24小时内有效）
        const createdTime = new Date(proposal.created_at);
        const now = new Date();
        const diffHours = (now - createdTime) / (1000 * 60 * 60);

        if (diffHours > 24) {
            // 标记为过期
            const expireSql = `UPDATE marriage_proposals
                               SET status = 'expired'
                               WHERE id = ?`;
            db.executeSQL(expireSql, [proposalId], 'run');
            return {success: false, message: '求婚申请已过期'};
        }

        // 更新求婚状态为已接受
        const updateProposalSql = `UPDATE marriage_proposals
                                   SET status = 'accepted'
                                   WHERE id = ?`;
        db.executeSQL(updateProposalSql, [proposalId], 'run');

        // 创建婚姻关系
        const createMarriageSql = `
            INSERT INTO marriages (user1_id, user2_id, status, created_at)
            VALUES (?, ?, 'married', CURRENT_TIMESTAMP)
        `;
        db.executeSQL(createMarriageSql, [proposal.proposer_id, proposal.proposee_id], 'run');

        return {success: true, message: '已接受求婚，恭喜你们成为夫妻！'};
    }

    // 拒绝求婚
    rejectMarriageProposal(proposalId) {
        const db = this.chat.db;
        if (!db) {
            return {success: false, message: '数据库连接失败'};
        }

        // 更新求婚状态为已拒绝
        const sql = `UPDATE marriage_proposals
                     SET status = 'rejected'
                     WHERE id = ?
                       AND proposee_id = ?`;
        const result = db.executeSQL(sql, [proposalId, this.id], 'run');

        if (result) {
            return {success: true, message: '已拒绝求婚申请'};
        } else {
            return {success: false, message: '操作失败'};
        }
    }

    // 获取婚姻信息
    getMarriageInfo() {
        const db = this.chat.db;
        if (!db) {
            return null;
        }

        const sql = `
            SELECT m.*,
                   u1.nickname as user1_nickname,
                   u2.nickname as user2_nickname
            FROM marriages m
                     JOIN users u1 ON m.user1_id = u1.id
                     JOIN users u2 ON m.user2_id = u2.id
            WHERE (m.user1_id = ? OR m.user2_id = ?)
              AND m.status = 'married'
        `;

        return db.executeSQL(sql, [this.id, this.id], 'get');
    }

    // 获取婚姻状态文本
    getMarriageStatus() {
        const marriageInfo = this.getMarriageInfo();
        if (!marriageInfo) {
            return '单身';
        }

        // 判断自己是user1还是user2，以确定配偶是谁
        if (marriageInfo.user1_id == this.id) {
            return '已婚(' + marriageInfo.user2_nickname + ')';
        } else {
            return '已婚(' + marriageInfo.user1_nickname + ')';
        }
    }

    // 申请离婚
    requestDivorce() {
        const db = this.chat.db;
        if (!db) {
            return {success: false, message: '数据库连接失败'};
        }

        // 检查是否已婚
        const marriageInfo = this.getMarriageInfo();
        if (!marriageInfo) {
            return {success: false, message: '您尚未结婚'};
        }

        // 更新婚姻状态为离婚
        const sql = `UPDATE marriages
                     SET status = 'divorced'
                     WHERE id = ?`;
        const result = db.executeSQL(sql, [marriageInfo.id], 'run');

        if (result) {
            return {success: true, message: '已成功离婚'};
        } else {
            return {success: false, message: '离婚申请失败'};
        }
    }

    // 获取角色当前状态，优先级从高到低：打怪，钓鱼，副本，航行，正常
    getUserStatus() {
        // 检查是否在打怪
        if (this.monster.name) {
            return '打怪';
        }

        // 检查是否在钓鱼
        if (this.fish.fishingState) {
            return '钓鱼';
        }

        // 检查是否在副本
        if (this.trial.isInTrial()) {
            return '副本';
        }

        // 检查是否在航行
        if (this.sailing.sailingState) {
            return '航行';
        }

        // 正常状态
        return '正常';
    }

    // 邮件系统相关方法

    /**
     * 发送邮件
     * @param {number} receiverId - 接收者ID
     * @param {string} receiverName - 接收者名称
     * @param {string} subject - 邮件主题
     * @param {string} content - 邮件内容
     * @param {Array} items - 邮件附件物品列表
     * @returns {object} 发送结果
     */
    sendMail(receiverId, receiverName, subject, content, items = []) {
        const db = this.chat.db;
        if (!db) {
            return {success: false, message: '数据库连接失败'};
        }

        // 发送邮件
        const result = db.sendMail(
            this.id,
            this.nickname,
            receiverId,
            receiverName,
            subject,
            content,
            items
        );

        if (result) {
            return {success: true, message: '邮件发送成功'};
        } else {
            return {success: false, message: '邮件发送失败'};
        }
    }

    /**
     * 获取邮件列表
     * @param {number} limit - 限制返回的邮件数量
     * @returns {Array} 邮件列表
     */
    getMailList(limit = 50) {
        const db = this.chat.db;
        if (!db) {
            return [];
        }

        return db.getUserMails(this.id, limit);
    }

    /**
     * 获取邮件详情
     * @param {number} mailId - 邮件ID
     * @returns {object|null} 邮件详情
     */
    getMailDetail(mailId) {
        const db = this.chat.db;
        if (!db) {
            return null;
        }

        return db.getMailById(mailId, this.id);
    }

    /**
     * 标记邮件为已读
     * @param {number} mailId - 邮件ID
     * @returns {boolean} 是否标记成功
     */
    markMailAsRead(mailId) {
        const db = this.chat.db;
        if (!db) {
            return false;
        }

        return db.markMailAsRead(mailId, this.id);
    }

    /**
     * 领取邮件附件
     * @param {number} mailId - 邮件ID
     * @returns {object} 领取结果
     */
    claimMailItems(mailId) {
        const db = this.chat.db;
        if (!db) {
            return {success: false, message: '数据库连接失败'};
        }

        // 获取邮件详情
        const mail = db.getMailById(mailId, this.id);
        if (!mail) {
            return {success: false, message: '邮件不存在'};
        }

        // 检查是否已领取
        if (mail.is_claimed) {
            return {success: false, message: '附件已领取'};
        }

        // 将物品添加到背包
        if (mail.items && mail.items.length > 0) {
            mail.items.forEach(item => {
                this.backpack.addItem({
                    name: item.name,
                    type: item.type,
                    num: item.num,
                    info: item.info
                });
            });
        }

        // 标记为已领取
        const result = db.claimMailItems(mailId, this.id);
        if (result) {
            return {success: true, message: '附件领取成功'};
        } else {
            return {success: false, message: '附件领取失败'};
        }
    }

}
