import {exp as expConfig, equipment as zbData, shopItems, sets} from '../config/index.js';
import Goods, {getGoodsByName} from './goods.js';

export default class Play {
    constructor(equipment, backpack) {
        this.equipment = equipment;
        this.backpack = backpack;
        // 成长系统
        this.level = 1;   // 当前等级（1-100）
        this.exp = 0;     // 当前经验值（达到升级要求后清零）
        //金贝，银贝，铜币
        this.gold = 0;
        this.copper = 0;
        // 声望和幸运属性
        this.reputation = 0;  // 声望
        this.luck = 0;       // 幸运
        // 战斗属性
        this._health = this._calculateStat(100, 20);        // 生命值（归零时角色死亡）
        this.currentHealth = this._health;
        this._attack = this._calculateStat(50, 3);     // 基础攻击力（影响伤害计算）
        this._maxAttack = this._calculateStat(80, 3);
        this._defense = this._calculateStat(4, 1);    // 基础防御力（影响受伤减免）
        this._agility = this._calculateStat(3, 2);     // 敏捷度（影响闪避率和暴击率）
        this._morale = 50;     // 士气值（影响技能释放成功率）

        // 异常状态属性
        this.statusEffects = {
            slow: false,      // 缓慢
            weak: false,      // 虚弱
            curse: false,     // 诅咒
            depressed: false, // 沮丧
            poison: 0,        // 中毒 (剩余回合数)
            paralysis: false  // 麻痹
        };

        // 抗性属性
        this.resistances = {
            slow: 0,          // 抗缓慢
            weak: 0,          // 抗虚弱
            curse: 0,         // 抗诅咒
            depressed: 0,     // 抗沮丧
            poison: 0,        // 抗中毒
            paralysis: 0      // 抗麻痹
        };

        // 造成异常状态的百分比属性
        this.inflictStatusChances = {
            slow: 0,          // 造成缓慢的概率
            weak: 0,          // 造成虚弱的概率
            curse: 0,         // 造成诅咒的概率
            depressed: 0,     // 造成沮丧的概率
            poison: 0,        // 造成中毒的概率
            paralysis: 0      // 造成麻痹的概率
        };

        // 经验配置
        this.expConfig = expConfig;

        // 添加体力宝相关属性
        this.staminaItems = []; // 存储拥有的体力宝
        this.staminaBonus = 0; // 当前体力宝提供的额外体力值
        this.currentStaminaItem = null; // 当前生效的体力宝
    }

    get equipProperty() {
        const {
            weapon,
            offhand,
            headgear,
            clothes,
            belt,
            shoes,
            accessories,
        } = this.equipment.getStatus();
        let attack = 0;
        let maxAttack = 0;
        let defense = 0;
        let agility = 0;
        let morale = 0;
        let health = 0;

        // 初始化异常状态抗性和施加概率
        let resistances = {
            slow: 0,
            weak: 0,
            curse: 0,
            depressed: 0,
            poison: 0,
            paralysis: 0
        };

        let inflictStatusChances = {
            slow: 0,
            weak: 0,
            curse: 0,
            depressed: 0,
            poison: 0,
            paralysis: 0
        };

        [weapon, offhand, headgear, clothes, belt, shoes, ...accessories].forEach(item => {
            if (item) {
                attack += item.info.attack || 0;
                maxAttack += item.info.maxAttack || 0;
                defense += item.info.defense || 0;
                agility += item.info.agility || 0;
                morale += item.info.morale || 0;
                health += item.info.health || 0;

                // 添加装备提供的异常状态抗性
                if (item.info.slowRes) resistances.slow += item.info.slowRes;
                if (item.info.weakRes) resistances.weak += item.info.weakRes;
                if (item.info.curseRes) resistances.curse += item.info.curseRes;
                if (item.info.depressedRes) resistances.depressed += item.info.depressedRes;
                if (item.info.poisonRes) resistances.poison += item.info.poisonRes;
                if (item.info.paralysisRes) resistances.paralysis += item.info.paralysisRes;

                // 添加装备提供的异常状态施加概率
                if (item.info.slowInflict) inflictStatusChances.slow += item.info.slowInflict * 0.01; // 转换为小数
                if (item.info.weakInflict) inflictStatusChances.weak += item.info.weakInflict * 0.01;
                if (item.info.curseInflict) inflictStatusChances.curse += item.info.curseInflict * 0.01;
                if (item.info.depressedInflict) inflictStatusChances.depressed += item.info.depressedInflict * 0.01;
                if (item.info.poisonInflict) inflictStatusChances.poison += item.info.poisonInflict * 0.01;
                if (item.info.paralysisInflict) inflictStatusChances.paralysis += item.info.paralysisInflict * 0.01;
                
                // 添加装备上镶嵌的宝石属性
                if (item.info.sockets) {
                    item.info.sockets.forEach(socket => {
                        if (socket && socket.info) {
                            // 根据宝石的feature属性确定效果类型
                            switch (socket.info.feature) {
                                case 1: // 中毒概率
                                    inflictStatusChances.poison += (socket.info.percent || 0) * 0.01;
                                    break;
                                case 4: // 麻痹概率
                                    inflictStatusChances.paralysis += (socket.info.percent || 0) * 0.01;
                                    break;
                                case 5: // 虚弱概率
                                    inflictStatusChances.weak += (socket.info.percent || 0) * 0.01;
                                    break;
                                case 6: // 诅咒概率
                                    inflictStatusChances.curse += (socket.info.percent || 0) * 0.01;
                                    break;
                                case 7: // 抗致命概率（这里作为抗性处理）
                                    resistances.critical += (socket.info.percent || 0) * 0.01;
                                    break;
                                case 8: // 抗诅咒概率
                                    resistances.curse += (socket.info.percent || 0) * 0.01;
                                    break;
                                case 9: // 抗麻痹概率
                                    resistances.paralysis += (socket.info.percent || 0) * 0.01;
                                    break;
                                case 10: // 抗虚弱概率
                                    resistances.weak += (socket.info.percent || 0) * 0.01;
                                    break;
                                case 11: // 抗中毒概率
                                    resistances.poison += (socket.info.percent || 0) * 0.01;
                                    break;
                            }
                        }
                    });
                }
            }
        });

        // 计算套装属性加成
        const setBonuses = this.calculateSetBonuses();
        attack += setBonuses.attack || 0;
        maxAttack += setBonuses.maxAttack || 0;
        defense += setBonuses.defense || 0;
        agility += setBonuses.agility || 0;
        morale += setBonuses.morale || 0;
        health += setBonuses.health || 0;

        // 添加套装提供的异常状态施加概率
        if (setBonuses.slowInflict) inflictStatusChances.slow += setBonuses.slowInflict * 0.01;
        if (setBonuses.weakInflict) inflictStatusChances.weak += setBonuses.weakInflict * 0.01;
        if (setBonuses.curseInflict) inflictStatusChances.curse += setBonuses.curseInflict * 0.01;
        if (setBonuses.depressedInflict) inflictStatusChances.depressed += setBonuses.depressedInflict * 0.01;
        if (setBonuses.poisonInflict) inflictStatusChances.poison += setBonuses.poisonInflict * 0.01;
        if (setBonuses.paralysisInflict) inflictStatusChances.paralysis += setBonuses.paralysisInflict * 0.01;
        if (setBonuses.criticalChance) inflictStatusChances.critical = (inflictStatusChances.critical || 0) + setBonuses.criticalChance * 0.01;

        // 更新抗性和施加概率
        this.resistances = resistances;
        this.inflictStatusChances = inflictStatusChances;

        return {
            attack,
            maxAttack,
            defense,
            agility,
            morale,
            health
        }
    }

    // 计算套装属性加成
    calculateSetBonuses() {
        const equippedItems = this.equipment.getStatus();
        const items = [
            equippedItems.weapon,
            equippedItems.offhand,
            equippedItems.headgear,
            equippedItems.clothes,
            equippedItems.belt,
            equippedItems.shoes,
            ...equippedItems.accessories
        ].filter(item => item !== null);

        // 统计每个套装的装备数量
        const setCounts = {};
        const itemNames = items.map(item => item.name);

        for (const setName in sets) {
            const set = sets[setName];
            let count = 0;
            
            for (const itemName of set.items) {
                if (itemNames.includes(itemName)) {
                    count++;
                }
            }
            
            if (count > 0) {
                setCounts[setName] = count;
            }
        }

        // 计算套装属性加成
        const bonuses = {
            attack: 0,
            maxAttack: 0,
            defense: 0,
            agility: 0,
            morale: 0,
            health: 0
        };

        for (const setName in setCounts) {
            const count = setCounts[setName];
            const set = sets[setName];
            
            // 查找适合当前装备数量的最高加成
            let bestBonusLevel = 0;
            for (const bonusLevel in set.bonuses) {
                if (parseInt(bonusLevel) <= count && parseInt(bonusLevel) > bestBonusLevel) {
                    bestBonusLevel = parseInt(bonusLevel);
                }
            }
            
            // 应用加成
            if (bestBonusLevel > 0) {
                const bonus = set.bonuses[bestBonusLevel];
                bonuses.attack += bonus.attack || 0;
                bonuses.maxAttack += bonus.maxAttack || 0;
                bonuses.defense += bonus.defense || 0;
                bonuses.agility += bonus.agility || 0;
                bonuses.morale += bonus.morale || 0;
                bonuses.health += bonus.health || 0;
                
                // 套装特殊效果
                bonuses.slowInflict = (bonuses.slowInflict || 0) + (bonus.slowInflict || 0);
                bonuses.weakInflict = (bonuses.weakInflict || 0) + (bonus.weakInflict || 0);
                bonuses.curseInflict = (bonuses.curseInflict || 0) + (bonus.curseInflict || 0);
                bonuses.depressedInflict = (bonuses.depressedInflict || 0) + (bonus.depressedInflict || 0);
                bonuses.poisonInflict = (bonuses.poisonInflict || 0) + (bonus.poisonInflict || 0);
                bonuses.paralysisInflict = (bonuses.paralysisInflict || 0) + (bonus.paralysisInflict || 0);
                bonuses.criticalChance = (bonuses.criticalChance || 0) + (bonus.criticalChance || 0);
            }
        }

        return bonuses;
    }

    // 获取当前激活的套装信息
    getActiveSets() {
        const equippedItems = this.equipment.getStatus();
        const items = [
            equippedItems.weapon,
            equippedItems.offhand,
            equippedItems.headgear,
            equippedItems.clothes,
            equippedItems.belt,
            equippedItems.shoes,
            ...equippedItems.accessories
        ].filter(item => item !== null);

        const itemNames = items.map(item => item.name);
        const activeSets = [];

        for (const setName in sets) {
            const set = sets[setName];
            let equippedCount = 0;
            
            for (const itemName of set.items) {
                if (itemNames.includes(itemName)) {
                    equippedCount++;
                }
            }
            
            if (equippedCount > 0) {
                // 查找适合当前装备数量的最高加成
                let bestBonusLevel = 0;
                for (const bonusLevel in set.bonuses) {
                    if (parseInt(bonusLevel) <= equippedCount && parseInt(bonusLevel) > bestBonusLevel) {
                        bestBonusLevel = parseInt(bonusLevel);
                    }
                }
                
                activeSets.push({
                    name: set.name,
                    description: set.description,
                    equippedCount: equippedCount,
                    totalCount: set.items.length,
                    bonusLevel: bestBonusLevel,
                    bonuses: bestBonusLevel > 0 ? set.bonuses[bestBonusLevel] : {}
                });
            }
        }

        return activeSets;
    }

    // 添加装备时更新体力宝加成
    equip(id) {
        const item = this.backpack.getItemById(id);
        if (item) {
            // 添加等级校验
            if (item.info && item.info.level && item.info.level > this.level) {
                return {success: false, tip: `物品等级要求: ${item.info.level}级，当前角色等级: ${this.level}级`};
            }
            this.equipment.equip(item);
            // 更新体力宝加成
            this.updateStaminaBonus();
        }
    }

    // 使用物品方法
    useItem(id) {
        const item = this.backpack.getItemById(id);
        if (!item) return {success: false, tip: "物品不存在！"};

        if (item.type !== 3 && item.type !== 4) {
            return {success: false, tip: "该物品不能使用！"};
        }

        if (item.num <= 0) {
            return {success: false, tip: "物品数量不足！"};
        }

        // 执行使用逻辑
        if (item.type === 3) { // 异常状态清除类物品
            if (item.info && item.info.clear) {
                let tip = "";
                // 清除指定的状态
                if (item.info.clear.includes("all")) {
                    // 清除所有异常状态
                    this.statusEffects.slow = false;
                    this.statusEffects.weak = false;
                    this.statusEffects.curse = false;
                    this.statusEffects.depressed = false;
                    this.statusEffects.poison = 0;
                    this.statusEffects.paralysis = false;
                    tip = "你使用了" + item.name + "，清除了所有异常状态！";
                } else {
                    // 清除特定状态
                    const cleared = [];
                    if (item.info.clear.includes("slowness") && this.statusEffects.slow) {
                        this.statusEffects.slow = false;
                        cleared.push("缓慢");
                    }
                    if (item.info.clear.includes("weakness") && this.statusEffects.weak) {
                        this.statusEffects.weak = false;
                        cleared.push("虚弱");
                    }
                    if (item.info.clear.includes("curse") && this.statusEffects.curse) {
                        this.statusEffects.curse = false;
                        cleared.push("诅咒");
                    }
                    if (item.info.clear.includes("depression") && this.statusEffects.depressed) {
                        this.statusEffects.depressed = false;
                        cleared.push("沮丧");
                    }
                    if (item.info.clear.includes("poison") && this.statusEffects.poison > 0) {
                        this.statusEffects.poison = 0;
                        cleared.push("中毒");
                    }
                    if (item.info.clear.includes("paralysis") && this.statusEffects.paralysis) {
                        this.statusEffects.paralysis = false;
                        cleared.push("麻痹");
                    }

                    if (cleared.length > 0) {
                        tip = "你使用了" + item.name + "，清除了" + cleared.join("、") + "状态！";
                    } else {
                        tip = "你使用了" + item.name + "，但没有可清除的异常状态。";
                    }
                }

                this.backpack.removeItem(id);

                // 更新体力宝加成
                this.updateStaminaBonus();

                return {success: true, tip};
            }
        } else if (item.type === 4) { // 生命恢复类物品
            if (item.info && item.info.heal) {
                const healAmount = item.info.heal;
                const maxHealth = this.health;
                const currentHealth = this.currentHealth;
                const newHealth = Math.min(maxHealth, currentHealth + healAmount);
                const actualHeal = newHealth - currentHealth;

                this.currentHealth = newHealth;
                const tip = "你使用了" + item.name + "，恢复了" + actualHeal + "点生命值！";

                this.backpack.removeItem(id);

                // 更新体力宝加成
                this.updateStaminaBonus();

                return {success: true, tip};
            }
        }

        return {success: false, tip: "无法使用该物品！"};
    }

    _calculateStat(base, increment) {
        return Math.floor(base + (this.level - 1) * increment);
    }

    // 战斗属性访问器
    get health() {
        let h = this.equipProperty.health;
        return this._health + h + this.staminaBonus;
    }

    set health(value) {
        this._health = value;
    }

    // 获取考虑异常状态的敏捷值
    get agility() {
        let a = this.equipProperty.agility;
        let agility = this._agility + a;

        // 缓慢状态减少10%敏捷
        if (this.statusEffects.slow) {
            agility = Math.floor(agility * 0.9);
        }

        return agility;
    }

    set agility(value) {
        this._agility = value;
    }

    // 获取考虑异常状态的攻击力
    get attack() {
        let a = this.equipProperty.attack;
        let attack = this._attack + a;

        // 虚弱状态减少10%攻击力
        if (this.statusEffects.weak) {
            attack = Math.floor(attack * 0.9);
        }

        return attack;
    }

    set attack(value) {
        this._attack = value;
    }

    // 获取考虑异常状态的最大攻击力
    get maxAttack() {
        let m = this.equipProperty.maxAttack;
        let maxAttack = this._maxAttack + m;

        // 虚弱状态减少10%最大攻击力
        if (this.statusEffects.weak) {
            maxAttack = Math.floor(maxAttack * 0.9);
        }

        return maxAttack;
    }

    set maxAttack(value) {
        this._maxAttack = value;
    }

    // 获取考虑异常状态的防御力
    get defense() {
        let d = this.equipProperty.defense;
        let defense = this._defense + d;

        // 沮丧状态减少10%防御力
        if (this.statusEffects.depressed) {
            defense = Math.floor(defense * 0.9);
        }

        return defense;
    }

    set defense(value) {
        this._defense = value;
    }

    // 获取考虑异常状态的士气值
    get morale() {
        let m = this.equipProperty.morale;
        let morale = this._morale + m;

        // 沮丧状态减少5点士气
        if (this.statusEffects.depressed) {
            morale -= 5;
        }

        return morale;
    }

    set morale(value) {
        this._morale = value;
    }

    addMorale(amount) {
        this._morale += amount;
        if (this._morale < 0) {
            this._morale = 0;
        }
    }

    addCopper(amount) {
        this.copper += parseInt(amount);
        if (this.copper < 0) {
            this.copper = 0;
        }
    }

    // 添加声望
    addReputation(amount) {
        this.reputation += amount;
    }

    // 添加幸运
    addLuck(amount) {
        this.luck += amount;
        if (this.luck > 100) {
            this.luck = 100;
        }
        if (this.luck < 0) {
            this.luck = 0;
        }
    }

    // 成长系统方法
    /**
     * 增加经验值
     * @param {number} amount - 获得经验值
     */
    addExp(amount) {
        this.exp += amount;
        while (this.exp >= this.getExpToNextLevel()) {
            this.levelUp();
        }
    }

    /** 计算升级所需经验 */
    getExpToNextLevel() {
        // 使用配置文件中的经验值
        return this.expConfig[this.level] || 0;
    }

    /** 升级属性提升 */
    levelUp() {
        this.level++;
        this._health += 10 + Math.floor(this.level / 5);
        this._attack += 2 + Math.floor(this.level / 10);
        this._defense += 1 + Math.floor(this.level / 15);
        this._agility += 1;
        this._morale += 5;
    }

    /**
     * 处理任务奖励
     * @param {object} prize - 任务奖励对象
     */
    addPrize(prize) {
        // 遍历奖励对象的所有键
        for (const [key, value] of Object.entries(prize)) {
            switch (key) {
                case '经验':
                    this.addExp(value);
                    break;
                case '声望':
                    this.addReputation(value);
                    break;
                case '金贝':
                    this.gold += value;
                    break;
                case '银贝':
                    this.copper += value * 1000;
                    break;
                case '铜贝':
                    this.addCopper(value);
                    break;
                case '幸运':
                    this.addLuck(value);
                    break;
                default:
                    // 处理物品奖励 - 使用getGoodsByName方法
                    const rewardItem = getGoodsByName(key, value);
                    this.backpack.addItem(rewardItem);

                    // 如果是体力宝类物品（type 45），立即更新加成
                    if (rewardItem.type === 45) {
                        this.updateStaminaBonus();
                    }
                    break;
            }
        }
    }

    // 应用异常状态的方法
    applyStatusEffect(effectName) {
        switch (effectName) {
            case 'slow':
                if (Math.random() > this.resistances.slow) {
                    this.statusEffects.slow = true;
                }
                break;
            case 'weak':
                if (Math.random() > this.resistances.weak) {
                    this.statusEffects.weak = true;
                }
                break;
            case 'curse':
                if (Math.random() > this.resistances.curse) {
                    this.statusEffects.curse = true;
                }
                break;
            case 'depressed':
                if (Math.random() > this.resistances.depressed) {
                    this.statusEffects.depressed = true;
                }
                break;
            case 'poison':
                if (Math.random() > this.resistances.poison) {
                    this.statusEffects.poison = 3; // 持续3回合
                }
                break;
            case 'paralysis':
                if (Math.random() > this.resistances.paralysis) {
                    this.statusEffects.paralysis = true;
                }
                break;
        }
    }

    // 处理每回合的状态效果
    processStatusEffects() {
        const effectsLog = [];

        // 处理中毒状态
        if (this.statusEffects.poison > 0) {
            const poisonDamage = Math.floor(this.health * 0.1);
            this.currentHealth = Math.max(0, this.currentHealth - poisonDamage);
            effectsLog.push("你受到中毒效果影响，损失了10%当前生命值");
            this.statusEffects.poison--;

            if (this.statusEffects.poison === 0) {
                effectsLog.push("你的中毒状态已解除");
            }
        }

        // 清除临时麻痹状态
        if (this.statusEffects.paralysis) {
            this.statusEffects.paralysis = false;
            effectsLog.push("你的麻痹状态已解除");
        }

        return effectsLog;
    }

    // 检查是否被麻痹
    isParalyzed() {
        if (this.statusEffects.paralysis) {
            // 50%概率无法行动
            return Math.random() < 0.5;
        }
        return false;
    }

    // 检查诅咒效果
    checkCurseEffect() {
        if (this.statusEffects.curse) {
            // 10%概率对自己造成5%最大HP的伤害
            if (Math.random() < 0.1) {
                const curseDamage = Math.floor(this.health * 0.05);
                this.currentHealth = Math.max(0, this.currentHealth - curseDamage);
                return true;
            }
        }
        return false;
    }

    // 状态获取方法
    /** 获取完整角色状态 */
    getStatus() {
        // 更新体力宝加成
        this.updateStaminaBonus();

        // 获取当前生效的体力宝信息
        let currentStaminaAllHp = 0;
        if (this.currentStaminaItem && this.currentStaminaItem.info && this.currentStaminaItem.info.allHp) {
            currentStaminaAllHp = this.currentStaminaItem.info.allHp;
        }

        return {
            gold: this.gold,
            copper: this.copper,
            showSilver: this.showSilver,
            showCopper: this.showCopper,
            level: this.level,
            exp: `${this.exp}/${this.getExpToNextLevel()}`,
            health: this.health,
            attack: this.attack,
            maxAttack: this.maxAttack,
            defense: this.defense,
            agility: this.agility,
            morale: this.morale,
            currentHealth: this.currentHealth,
            reputation: this.reputation,  // 声望
            luck: this.luck,              // 幸运
            statusEffects: this.statusEffects,
            resistances: this.resistances,
            inflictStatusChances: this.inflictStatusChances,
            staminaBonus: this.staminaBonus,  // 体力宝加成
            currentStaminaAllHp: currentStaminaAllHp  // 当前体力宝的allHp值
        };
    }

    // 获取体力宝信息
    getStaminaItems() {
        // 从背包中查找type为45的物品（体力宝类）
        const staminaItems = this.backpack.getItemsByType(45);
        return staminaItems;
    }

    // 更新体力宝加成
    updateStaminaBonus() {
        // 获取所有体力宝物品
        const staminaItems = this.getStaminaItems();

        // 如果没有体力宝，清除加成
        if (staminaItems.length === 0) {
            this.staminaBonus = 0;
            this.currentStaminaItem = null;
            return {
                item: null,
                bonus: 0
            };
        }

        // 按照物品名称排序
        staminaItems.sort((a, b) => a.name.localeCompare(b.name));

        // 检查当前生效的体力宝是否还在背包中
        if (this.currentStaminaItem) {
            const currentItem = staminaItems.find(item => item.id === this.currentStaminaItem.id);
            if (currentItem) {
                // 当前生效的体力宝还在背包中，保持其生效状态
                if (currentItem.info && currentItem.info.addHp) {
                    this.staminaBonus = currentItem.info.addHp;
                    return {
                        item: currentItem,
                        bonus: this.staminaBonus
                    };
                }
            }
        }

        // 如果没有当前生效的体力宝或者当前生效的体力宝已不存在，选择第一个
        const firstItem = staminaItems[0];
        if (firstItem.info && firstItem.info.addHp) {
            this.staminaBonus = firstItem.info.addHp;
            this.currentStaminaItem = firstItem; // 记录当前生效的体力宝
            return {
                item: firstItem,
                bonus: this.staminaBonus
            };
        }

        // 如果第一个体力宝没有addHp属性，清除加成
        this.staminaBonus = 0;
        this.currentStaminaItem = null;
        return {
            item: null,
            bonus: 0
        };
    }

    // 使用体力宝恢复体力
    useStaminaItem() {
        // 获取所有体力宝物品
        const staminaItems = this.getStaminaItems();

        // 按照物品名称排序
        staminaItems.sort((a, b) => a.name.localeCompare(b.name));

        // 只取第一个生效（如果有）
        if (staminaItems.length > 0) {
            const firstItem = staminaItems[0];
            // 检查是否有allHp属性（用于恢复体力的总量）
            if (firstItem.info && firstItem.info.allHp) {
                const maxHealth = this.health;
                const currentHealth = this.currentHealth;
                const missingHealth = maxHealth - currentHealth;

                // 如果已经满血，不需要使用
                if (missingHealth <= 0) {
                    return {
                        success: false,
                        tip: "体力充沛，无需使用体力宝！"
                    };
                }

                // 恢复体力，最多恢复allHp点体力
                const healAmount = Math.min(firstItem.info.allHp, missingHealth);
                this.currentHealth = currentHealth + healAmount;

                // 从背包中移除该物品
                this.backpack.removeItem(firstItem.id);

                // 如果使用的正是当前生效的体力宝，需要清除当前生效的体力宝记录
                if (this.currentStaminaItem && this.currentStaminaItem.id === firstItem.id) {
                    this.currentStaminaItem = null;
                }

                // 更新体力宝加成（可能需要切换到下一个体力宝）
                this.updateStaminaBonus();

                return {
                    success: true,
                    tip: `使用了${firstItem.name}，恢复了${healAmount}点体力！`,
                    item: firstItem
                };
            }
        }

        return {
            success: false,
            tip: "没有可用的体力宝！"
        };
    }

    get showCopper() {
        return this.copper % 1000;
    }

    get showSilver() {
        return Math.floor(this.copper / 1000);
    }
}