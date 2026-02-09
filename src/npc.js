import * as config from '../config/index.js'
import Goods from "./goods.js";

const {
    npc,
    cityShop,
    shopItems,
    cityToWorld,
    nameToItem,
    jewel,
    marketItems,
    ship,
    npcs,
    fbNpc,
    shipNpc,
    monsters,
    scp // 导入 scp 数据
} = config;

// 全局市场价格下降记录
let globalMarketPriceReductions = {};

/*
    101: '出航',
    102: '船老板',
    103: '渔夫'
    104: '传送',
    105: '商人'
    106: '珠宝商',
    107: '神父',
    108: '证婚人'
    109: '铁匠'
    110: '赌场老板'
    111: '市场商人'
    112: '女巫'
*/
const pages = {
    101: 'navigation',//出航
    102: 'shop?shopType=102',
    103: 'shop?shopType=103',
    104: 'teleport', //传送
    105: 'merchant', // 商人主页面
    106: 'jeweler', // 珠宝商主页面
    107: 'priest', // 神父主页面
    108: 'marriage',
    109: 'blacksmith', // 铁匠主页面
    110: 'casino', // 赌场老板主页面
    111: 'market', // 市场商人主页面
    112: 'witch', // 女巫主页面
    120: npc => `trial?npc=${npc.name}`, // 副本
}

// 宝石等级映射
const gemLevels = {
    '小': 1,
    '中': 2,
    '高': 3,
    '完美': 4
};

// 宝石类型映射
const gemTypes = {
    '蛇牙': {name: '蛇牙', effect: 'poison', effectName: '中毒'},
    '天金石': {name: '天金石', effect: 'critical', effectName: '致命一击'},
    '金丝藤': {name: '金丝藤', effect: 'reflect', effectName: '反弹'},
    '绿宝石': {name: '绿宝石', effect: 'paralysis', effectName: '麻痹'},
    '黑曜石': {name: '黑曜石', effect: 'weak', effectName: '虚弱'},
    '红骷髅': {name: '红骷髅', effect: 'curse', effectName: '诅咒'},
    '鲸须': {name: '鲸须', effect: 'antiCritical', effectName: '抗致命'},
    '乌金': {name: '乌金', effect: 'antiCurse', effectName: '抗诅咒'},
    '水清石': {name: '水清石', effect: 'antiParalysis', effectName: '抗麻痹'},
    '黄玉石': {name: '黄玉石', effect: 'antiWeak', effectName: '抗虚弱'},
    '锆石': {name: '锆石', effect: 'antiPoison', effectName: '抗中毒'}
};

export default class Npc {
    constructor(city, play, backpack, task) {
        this.city = city
        this.play = play
        this.backpack = backpack
        // 使用从config导入的scp数据，用于市场商人价格计算
        this.scpData = scp;
        this.task = task;
        // 用于存储市场价格下降记录，每个Npc实例独立存储
        this.marketPriceReductions = {};
    }

    // 公开scp数据和价格下降记录，供模板使用
    get scp() {
        return this.scpData;
    }

    get reductions() {
        return this.marketPriceReductions;
    }

    // 提供方法更新全局价格下降记录
    static updatePriceReduction(priceKey, reductionData) {
        globalMarketPriceReductions[priceKey] = reductionData;
    }

    // 提供方法清理过期的价格下降记录
    static cleanupExpiredReductions() {
        const currentTime = Date.now();
        for (const key in globalMarketPriceReductions) {
            if (currentTime - globalMarketPriceReductions[key].timestamp >= 60 * 60 * 1000) {
                delete globalMarketPriceReductions[key];
            }
        }
    }

    exchangeCoin({changeType, count}) {
        // type 1: 金贝兑换银币, type 2: 银币兑换金贝
        let type = parseInt(changeType);
        count = parseInt(count);

        // 检查参数有效性
        if (isNaN(type) || (type !== 1 && type !== 2) || isNaN(count) || count <= 0) {
            return {
                tip: '参数错误'
            };
        }

        if (type === 1) {
            // 金贝兑换银币: 1金贝 = 300银币
            if (this.play.gold < count) {
                return {
                    tip: '金贝不足'
                };
            }

            this.play.gold -= count;
            this.play.copper += count * 300 * 1000; // 银币转换为铜币存储

            return {
                tip: `成功兑换: 消耗${count}金贝，获得${count * 300}银币`
            };
        } else {
            // 银币兑换金贝: 500银币 = 1金贝
            const silverNeeded = count * 500 * 1000; // 需要的银币转换为铜币
            if (this.play.copper < silverNeeded) {
                return {
                    tip: '银币不足'
                };
            }

            this.play.copper -= silverNeeded;
            this.play.gold += count;

            return {
                tip: `成功兑换: 消耗${count * 500}银币，获得${count}金贝`
            };
        }
    }

    // 计算玩家所有船只的总载重能力
    calculateTotalShipWeight() {
        let totalWeight = 0;
        const backpackItems = this.backpack.getStatus().items;

        // 遍历背包中的所有物品，查找类型为12（船）的物品
        backpackItems.forEach(item => {
            if (item.type === 12 && item.info && item.info.weight) {
                totalWeight += item.info.weight * item.num;
            }
        });

        return totalWeight;
    }

    // 计算背包中市场商品的总重量
    calculateMarketItemsWeight() {
        let totalWeight = 0;
        const backpackItems = this.backpack.getStatus().items;

        // 遍历背包中的所有物品，查找类型为11（市场商品）的物品
        backpackItems.forEach(item => {
            if (item.type === 11) {
                // 市场商品默认重量为1，如果配置中有weight属性则使用配置值
                const itemWeight = (item.info && item.info.weight) ? item.info.weight : 1;
                totalWeight += itemWeight * item.num;
            }
        });

        return totalWeight;
    }

    buy(type, index, count = 1) {
        const item = this.getShopItems(type)[index]
        const price = item.price * count
        const priceType = item.priceType || "copper";

        // 检查是否是购买市场商品（类型111是市场商人）
        if (type == 111) {
            // 计算购买这些商品将增加的重量
            const itemWeight = item.weight || 1;
            const additionalWeight = itemWeight * count;

            // 计算当前背包中市场商品的重量
            const currentMarketItemsWeight = this.calculateMarketItemsWeight();

            // 计算船只总载重能力
            const totalShipWeight = this.calculateTotalShipWeight();

            // 如果增加后超过船只载重能力，返回提示
            if (currentMarketItemsWeight + additionalWeight > totalShipWeight) {
                return {
                    tip: `购买失败：商品总重量超过船只载重能力。当前船只总载重：${totalShipWeight}，已用载重：${currentMarketItemsWeight}，尝试增加：${additionalWeight}`
                }
            }
        }
        // 如果是购买船只（类型102），检查玩家等级是否满足购买多个船只的条件
        if (type == 102) {
            // 计算玩家当前等级可以购买的船只数量
            const maxShips = Math.min(6, Math.floor(this.play.level / 10) + 1);

            // 计算背包中已有的船只数量
            const ships = this.backpack.getItemsByType(12);
            let currentShipsCount = 0;
            ships.forEach(ship => {
                currentShipsCount += ship.num;
            });

            // 如果已有的船只数量已经达到上限，不允许购买
            if (currentShipsCount >= maxShips) {
                return {
                    tip: `购买失败：您当前等级最多可以拥有${maxShips}艘船`
                };
            }

            // 检查购买后是否会超过上限
            if (currentShipsCount + count > maxShips) {
                const canBuyCount = maxShips - currentShipsCount;
                return {
                    tip: `购买失败：您当前等级最多可以拥有${maxShips}艘船，当前已有${currentShipsCount}艘，最多只能再购买${canBuyCount}艘`
                };
            }
        }
        // 检查价格类型并验证玩家是否有足够货币
        if (priceType === "gold") {
            if (this.play.gold < price) {
                return {
                    tip: '金贝不足，购买失败'
                }
            }
        } else {
            // 默认为铜币
            if (this.play.copper < price) {
                return {
                    tip: '铜币不足，购买失败'
                }
            }
        }

        // 1:装备 2:商店物品 3:任务 4:材料  5:宝石 6:宠物 7:卡片 8:图纸  9:礼包 10:其他 11:市场商品 12: 船
        //',
        //     102: '船老板',
        //     103: '渔夫'
        //     104: '传送',
        //     105: '商人'
        //     106: '珠宝商',
        //     107: '神父',
        //     108: '证婚人'
        //     109: '铁匠'
        //     110: '赌场老板'
        //     111: '市场商人'
        //     112: '女巫'

        const itemType = item.type || {
            105: 2,
            106: 5,
            109: 9,
            111: 11,
            102: 12,
            103: 10,
        }[type] || 2;

        // 检查背包是否超重（在购买前检查）
        // 只有类型为1,2,3,4,5的物品才影响背包重量
        if ([1, 2, 3, 4, 5].includes(itemType)) {
            const backpackStatus = this.backpack.getStatus();
            // 检查添加物品后是否会超出背包容量
            if (backpackStatus.weight + count > backpackStatus.maxWeight) {
                return {
                    tip: '背包空间不足，购买失败'
                };
            }
        }

        // 扣除相应货币
        if (priceType === "gold") {
            this.play.gold -= price;
        } else {
            // 默认为铜币
            this.play.copper -= price;
        }

        this.backpack.addItem(new Goods({
            name: item.name,
            type: itemType,
            num: count,
            info: item
        }))

        // 如果购买的是体力宝类物品（type 45），立即更新加成
        if (itemType === 45) {
            this.play.updateStaminaBonus();
        }

        return {
            tip: '购买成功'
        }
    }

    // 卖出物品
    sell(itemName, npcType) {
        npcType = +npcType
        // 查找背包中的物品
        const backpackItems = this.backpack.getStatus().items;
        const itemIndex = backpackItems.findIndex(item => item.name === itemName);

        if (itemIndex === -1) {
            return {
                tip: '未找到该物品'
            }
        }

        const item = backpackItems[itemIndex];

        // 检查是否已装备
        if (item.type === 1 && item.status === 2) {
            return {
                tip: '无法卖出已装备的物品'
            }
        }

        // 获取物品价格
        let price = 1; // 默认最少1铜币

        if (npcType === 111) { // 市场商人
            // 市场商人只能卖出类型为11的市场商品
            if (item.type !== 11) {
                return {
                    tip: '市场商人只能收购市场商品'
                }
            }

            // 获取当前城市
            const city = this.city._city;

            // 从scp.json获取物品价格
            if (this.scpData[city] && this.scpData[city][itemName]) {
                price = this.scpData[city][itemName];
            } else {
                return {
                    tip: `该物品在${city}无法卖出`
                }
            }

            // 检查是否有价格下降记录
            const priceKey = `${city}-${itemName}`;
            const currentTime = Date.now();
            let reductionCount = 0;

            if (this.marketPriceReductions[priceKey]) {
                const {timestamp, reductions} = this.marketPriceReductions[priceKey];
                // 如果距离上次价格下降不到1小时，应用价格下降
                if (currentTime - timestamp < 60 * 60 * 1000) {
                    reductionCount = Math.min(5, reductions); // 最多下降5次
                } else {
                    // 超过1小时，重置价格下降记录
                    delete this.marketPriceReductions[priceKey];
                }
            }

            // 应用价格下降（每次下降10%）
            if (reductionCount > 0) {
                price = Math.floor(price * Math.pow(0.9, reductionCount));
                // 确保价格至少为1铜币
                price = Math.max(1, price);
            }
        } else if (npcType === 105) { // 普通商人
            // 检查物品类型是否允许卖出（1:装备 2:商店物品 4:材料 5:宝石 10:其他）
            if (![1, 2, 4, 5, 10].includes(item.type)) {
                return {
                    tip: '该物品不能卖出'
                }
            }
            // 获取普通商人处该物品的购买价格的20%
            const merchantItemsList = this.getShopItems(105);
            const merchantItem = merchantItemsList.find(i => i.name === itemName);
            if (merchantItem) {
                // 如果商人售卖此物品，按20%计算价格，最低1铜币
                price = Math.max(1, Math.floor(merchantItem.price * 0.2));
            }
            // 如果商人不卖此物品，默认1铜币
        }

        // 计算总价格（考虑数量）
        const totalPrice = price * item.num;

        // 如果是市场商人卖出，更新价格下降记录
        if (npcType === 111) {
            const city = this.city._city;
            const priceKey = `${city}-${itemName}`;
            const soldQuantity = item.num;
            const reductionIncrease = Math.floor(soldQuantity / 100); // 每100个物品价格下降一次

            if (reductionIncrease > 0) {
                const currentTime = Date.now();
                let currentReductions = 0;

                if (this.marketPriceReductions[priceKey]) {
                    const {timestamp, reductions} = this.marketPriceReductions[priceKey];
                    // 如果距离上次价格下降不到1小时，累加下降次数
                    if (currentTime - timestamp < 60 * 60 * 1000) {
                        currentReductions = Math.min(5, reductions + reductionIncrease);
                    } else {
                        // 超过1小时，重新开始计数
                        currentReductions = reductionIncrease;
                    }
                } else {
                    currentReductions = reductionIncrease;
                }

                // 更新价格下降记录（最多5次）
                this.marketPriceReductions[priceKey] = {
                    timestamp: currentTime,
                    reductions: Math.min(5, currentReductions)
                };
            }
        }

        // 增加玩家铜币
        this.play.copper += totalPrice;

        const {name, num} = item
        // 从背包中移除物品
        this.backpack.removeItem(item.id, item.num);

        return {
            tip: `成功卖出 ${name} x${num}，获得 ${totalPrice} 铜币`
        }
    }

    // 合成宝石
    craftGem(gemName) {
        const backpackItems = this.backpack.getStatus().items;
        const city = this.city._city;

        // 确定低级宝石和高级宝石的名称以及合成费用
        let lowGemName, highGemName, cost;
        if (gemName.startsWith('小')) {
            // 中级宝石合成
            lowGemName = gemName;
            highGemName = gemName.replace('小', '中');
            cost = 50;
        } else if (gemName.startsWith('中')) {
            // 高级宝石合成，仅在雅典或更高级城市可用
            if (city !== '雅典' && city !== '伦敦') {
                return {tip: '高级宝石合成只能在雅典或伦敦进行'};
            }
            lowGemName = gemName;
            highGemName = gemName.replace('中', '高');
            cost = 150;
        } else if (gemName.startsWith('高')) {
            // 完美宝石合成，仅在伦敦可用
            if (city !== '伦敦') {
                return {tip: '完美宝石合成只能在伦敦进行'};
            }
            lowGemName = gemName;
            highGemName = gemName.replace('高', '完美');
            cost = 450;
        } else {
            return {tip: '无效的宝石类型'};
        }

        // 检查是否有足够的铜币
        if (this.play.copper < cost) {
            return {tip: `合成${highGemName}需要${cost}铜币`};
        }

        // 查找低级宝石（考虑数量）
        let lowGemItem = null;
        let lowGemIndex = -1;
        for (let i = 0; i < backpackItems.length; i++) {
            if (backpackItems[i].name === lowGemName) {
                lowGemItem = backpackItems[i];
                lowGemIndex = i;
                break;
            }
        }

        // 检查是否存在低级宝石且数量足够
        if (!lowGemItem || lowGemItem.num < 3) {
            return {tip: `合成${highGemName}需要3个${lowGemName}，你只有${lowGemItem ? lowGemItem.num : 0}个`};
        }

        // 查找高级宝石模板
        const highGemTemplate = jewel.find(item => item.name === highGemName);
        if (!highGemTemplate) {
            return {tip: `无法找到${highGemName}的模板`};
        }

        // 扣除合成费用
        this.play.copper -= cost;

        // 减少低级宝石数量或移除物品
        this.backpack.removeItem(lowGemIndex, 3);

        // 添加合成后的高级宝石
        this.backpack.addItem(new Goods({
            name: highGemTemplate.name,
            type: 5, // 宝石类型
            num: 1,
            info: highGemTemplate
        }));

        return {tip: `成功合成 ${highGemTemplate.name}！`};
    }

    // 镶嵌宝石
    inlayGem(gemId, itemId, socketIndex) {
        const backpackItems = this.backpack.getStatus().items;

        let item = null;
        let itemBackpackIndex = -1;
        for (let i = 0; i < backpackItems.length; i++) {
            if (backpackItems[i].id === itemId) {
                item = backpackItems[i];
                itemBackpackIndex = i;
                break;
            }
        }

        if (!item) {
            return {tip: '未找到指定装备'};
        }

        // 检查是否为装备
        if (item.type !== 1) {
            return {tip: '只能对装备进行宝石镶嵌'};
        }

        // 确保装备有sockets属性
        if (!item.info.sockets) {
            // 根据装备等级计算孔位数 (1-200级对应1-4个孔位)
            const socketsCount = Math.max(1, Math.min(4, Math.ceil(item.info.level / 50)));
            item.info.sockets = Array(socketsCount).fill(null);
        }

        // 检查孔位索引是否有效
        socketIndex = parseInt(socketIndex);
        if (socketIndex < 0 || socketIndex >= item.info.sockets.length) {
            return {tip: '无效的孔位索引'};
        }

        let gemItem = null;
        let gemItemBackpackIndex = -1;
        for (let i = 0; i < backpackItems.length; i++) {
            if (backpackItems[i].id === gemId) {
                if (backpackItems[i].type === 5) {
                    gemItem = backpackItems[i];
                    gemItemBackpackIndex = i;
                }
                break;
            }
        }

        // 检查是否有可用的宝石
        if (!gemItem) {
            return {tip: '背包中没有可用的宝石'};
        }

        if (gemItem.num <= 0) {
            return {tip: '宝石数量不足'};
        }

        if (gemItem.status === 2) {
            return {tip: '不能使用已装备的宝石'};
        }

        // 保存原来的宝石（如果有的话）
        const oldGem = item.info.sockets[socketIndex];

        // 镶嵌宝石（复制宝石信息）
        item.info.sockets[socketIndex] = {
            name: gemItem.name,
            type: gemItem.type,
            info: {...gemItem.info}
        };

        // 减少宝石数量
        this.backpack.removeItem(gemItem.id);

        let tipMessage = `成功在${item.name}的孔位${socketIndex + 1}镶嵌${gemItem.name}`;
        if (oldGem) {
            tipMessage += `，替换掉原来的${oldGem.name}`;
        }

        return {tip: tipMessage + '！'};
    }

    getShopItems(type) {
        type = +type
        const city = this.city._city
        if (type === 1) {
            return shopItems.filter(v => {
                return v.sellPosition?.includes(1)
            })
        }
        //商人
        if (type === 105) {
            let items
            if (cityShop[city]) {
                items = cityShop[city]
            } else {
                let world = cityToWorld[city]
                items = cityShop[world]
            }
            items = items.map(v => {
                const k = nameToItem[v.name]
                return {
                    ...k,
                    price: v.value || k.price
                }
            })
            return items
        }
        //船老板
        if (type === 102) {
            return ship[city] || ship.威尼斯
        }
        //渔夫
        if (type === 103) {
            return shopItems.filter(v => {
                return v.type === 8
            })
        }
        //珠宝商 - 只返回小级宝石
        if (type === 106) {
            return jewel.filter(item => item.name.startsWith('小'))
        }
        //铁匠
        if (type === 109) {

        }
        //市场商人
        if (type === 111) {
            const obj = marketItems[city]
            return Object.keys(obj || {}).map(k => {
                return {
                    name: k,
                    price: obj[k],
                }
            })
        }
        return []

    }

    getHref(npc) {
        let {type} = npc
        if (typeof pages[type] === 'string') {
            return pages[type]
        }
        if (typeof pages[type] === 'function') {
            return pages[type](npc)
        }
        // 修改默认返回的链接，使用直接任务处理页面
        return `npc-task-direct?npc=${npc.name}`
    }

    getStatus(isMonsters = false) {
        if (shipNpc[this.city._city]?.[this.city._position]) {
            const arr = shipNpc[this.city._city][this.city._position]
            const shipNpcTypes = [49]
            if (!isMonsters) {
                return arr.filter(v => {
                    return shipNpcTypes.includes(v.type)
                })
            }
            // 使用城市缓存获取船副本怪物
            let shipMonsters = this.city.getMonsterCache(this.play);
            shipMonsters = (shipMonsters || []).filter(v => {
                return [45, 55].includes(v.type) // 船副本怪物类型
            })
            return shipMonsters
        }
        if (fbNpc[this.city._city]?.[this.city._position]) {
            const arr = fbNpc[this.city._city][this.city._position]
            const fbNpcTypes = [60]
            if (!isMonsters) {
                return arr.filter(v => {
                    return fbNpcTypes.includes(v.type)
                })
            }
            // 使用城市缓存获取副本怪物
            let fbMonsters = this.city.getMonsterCache(this.play);
            fbMonsters = (fbMonsters || []).filter(v => {
                return [6, 50].includes(v.type) // 副本怪物类型
            })
            return fbMonsters
        }
        const currentAddress = this.city._city + this.city._position
        if (!isMonsters) {
            let arr = npcs[this.city._city][this.city._position] || []

            // 获取与任务相关的NPC
            const taskRelatedNpcs = {}

            // 获取任务系统实例
            const taskSystem = this.task

            if (taskSystem) {
                // 获取所有任务
                const allTasks = taskSystem.getAllTasks()

                // 添加已接受任务的接收NPC和提交NPC
                allTasks.forEach(task => {
                    if (taskSystem.isTaskAccepted(task.index) && !taskSystem.isTaskCompleted(task.index)) {
                        if (currentAddress === task.receiveLocation && task.receiveNpc) {
                            taskRelatedNpcs[task.receiveNpc] = true
                        }
                        if (currentAddress === task.submitLocation && task.submitNpc) {
                            taskRelatedNpcs[task.submitNpc] = true
                        }
                    }
                })

                // 添加未接任务的接收NPC
                const availableTasks = taskSystem.getAvailableTasksForNpc('')
                availableTasks.forEach(task => {
                    if (currentAddress === task.receiveLocation && task.receiveNpc) {
                        taskRelatedNpcs[task.receiveNpc] = true
                    }
                })
            }
            arr = (arr || []).filter(v => {
                return ![10].includes(v.type) && !taskRelatedNpcs[v.name]
            })
            Object.keys(taskRelatedNpcs).forEach(v => {
                arr.unshift({
                    name: v,
                    level: 1,
                    type: 1,
                })
            })
            return arr
        }
        const taskMonsters = {}
        const taskSystem = this.task
        const allTasks = taskSystem.getAllTasks()
        // 添加已接受未完成任务
        allTasks.forEach(task => {
            if (taskSystem.isTaskAccepted(task.index) && !taskSystem.isTaskCompleted(task.index)) {
                if (currentAddress === task.targetAddress && task.targetName) {
                    taskMonsters[task.targetName] = true
                }
            }
        })
        
        // 使用城市缓存获取怪物
        let arr = this.city.getMonsterCache(this.play);
        arr = (arr || []).filter(v => {
            return [3, 4, 5].includes(v.type)
        })
        Object.keys(taskMonsters).forEach(v => {
            if (arr.some(v => taskMonsters[v.name])) {
                return
            }
            arr.unshift(this.findMonsterByName(v))
        })
        return arr
    }

    findMonsterByName(name) {
        let arr = monsters[this.city._city][this.city._position]
        let res = arr?.find?.(v => v.name === name)
        if (res) {
            return res
        }
        Object.values(monsters).some(vs => {
            res = vs?.find?.(v => v.name === name)
            if (res) {
                return true
            }
        })
        if (res) {
            return res
        }
        return {
            name,
            level: this.play.level + 5,
            type: 5,
        }
    }
}