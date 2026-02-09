import {getGoodsByName, getLevelGoods} from "./goods.js";
import Pet from "./pet.js";
import * as config from '../config/index.js';

export default class Monster {
    constructor(play, city, backpack, task, petManager) {
        this.play = play
        this.city = city
        this.backpack = backpack
        this.task = task
        this.petManager = petManager
    }

    getRandomBetween(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    /**
     * 计算战斗伤害
     * @param {Object} attacker - 攻击者属性 {attack, defense, agility}
     * @param {Object} defender - 防御者属性 {attack, defense, agility}
     * @returns {Object} 包含伤害值和是否暴击
     */
    calculateDamage(attacker, defender) {
        const attack = this.getRandomBetween(attacker.attack, attacker.maxAttack)
        // 基础伤害公式：攻击力 * (1 - 防御减伤率)
        const defenseRate = Math.min(0.99, defender.defense / (defender.defense + 300));
        let damage = attack * (1 - defenseRate);

        // 敏捷影响：每10点敏捷差增加1%伤害
        const agilityDiff = attacker.agility - defender.agility;
        const agilityBonus = 1 + Math.max(-0.3, Math.min(0.3, agilityDiff / 1000));
        damage *= agilityBonus;

        // 暴击判定：15%基础暴击率 + 每50点敏捷差增加1%
        const critChance = 0.15 + Math.max(0, agilityDiff / 5000);
        const isCritical = Math.random() < critChance;

        if (isCritical) {
            damage *= 2; // 暴击伤害翻倍
        }

        // 确保最小伤害为1
        damage = Math.max(1, Math.round(damage));

        return {
            damage,
            isCritical
        };
    }

    out() {
        this.name = null
        this.play.addCopper(this.outPrice)
        return {
            tip: '撤退成功',
            page: 'tip',
        };
    }

    pickUp(index) {
        const good = this.winGoods.splice(index, 1)?.[0]
        if (!good) {
            return
        }
        this.backpack.addItem(good)
    }

    attackUser({targetUserId}){

    }

    assault(name, level) {
        this.outPrice = 500;
        if (!this.name) {
            // 尝试从城市缓存中获取怪物
            const cachedMonsters = this.city.getMonsterCache(this.play);
            let cachedMonster = null;
            
            // 查找匹配的怪物
            if (cachedMonsters && cachedMonsters.length > 0) {
                cachedMonster = cachedMonsters.find(monster => monster.name === name);
            }

            this.name = name;
            // 如果从缓存中找到了怪物，使用缓存中的等级和ID
            if (cachedMonster) {
                this.level = Math.max(1, cachedMonster.level);
                this.id = cachedMonster.id; // 保存怪物ID，用于后续从缓存中删除
            } else {
                this.level = Math.max(1, level);
                this.id = null;
            }

            // 获取怪物类型并设置属性
            const monsterType = this._getMonsterType(name);
            this._setMonsterStats(monsterType);

            // 使用名称查询monsterDrops来获取装备掉落
            this.goods = [];
            if (config.monsterDrops && config.monsterDrops[name]) {
                // 从monsterDrops中获取该怪物的掉落装备
                const monsterDropItems = config.monsterDrops[name];
                this.goods = monsterDropItems.map(itemName => {
                    return getGoodsByName(itemName, 1);
                });
            } else {
                // 如果在monsterDrops中找不到，则使用原来的等级匹配方式
                this.goods = getLevelGoods(this.level);
            }

            const items = config.monsterItems[name]
            if (items?.length) {
                this.monsterGoods = items.map(item => getGoodsByName(item, 1))
            } else {
                this.monsterGoods = []
            }
            this.exp = this.level * 2
            this.copper = this.level * 5
            this.winGoods = []
            this.winName = null

            // 添加异常状态属性
            this.statusEffects = {
                slow: false,      // 缓慢
                weak: false,      // 虚弱
                curse: false,     // 诅咒
                depressed: false, // 沮丧
                poison: 0,        // 中毒 (剩余回合数)
                paralysis: false  // 麻痹
            };

            // 添加抗性属性
            this.resistances = {
                slow: 0,          // 抗缓慢
                weak: 0,          // 抗虚弱
                curse: 0,         // 抗诅咒
                depressed: 0,     // 抗沮丧
                poison: 0,        // 抗中毒
                paralysis: 0      // 抗麻痹
            };

            // 添加造成异常状态的百分比属性
            this.inflictStatusChances = {
                slow: 0,        // 造成缓慢的概率 (默认0%)
                weak: 0,        // 造成虚弱的概率 (默认0%)
                curse: 0,       // 造成诅咒的概率 (默认0%)
                depressed: 0,   // 造成沮丧的概率 (默认0%)
                poison: 0,      // 造成中毒的概率 (默认0%)
                paralysis: 0    // 造成麻痹的概率 (默认0%)
            };
            
            // 根据怪物类型设置异常属性和抗性
            this._setStatusPropertiesByType(monsterType);

            return
        }

        // 战斗日志
        const battleLog = [];

        // 处理玩家的状态效果
        const playerEffectsLog = this.play.processStatusEffects();
        battleLog.push(...playerEffectsLog);

        // 检查玩家是否被麻痹
        const isPlayerParalyzed = this.play.isParalyzed();
        if (isPlayerParalyzed) {
            battleLog.push("你受到麻痹效果影响，无法行动！");
        }

        // 检查玩家诅咒效果
        const isPlayerCursed = this.play.checkCurseEffect();
        if (isPlayerCursed) {
            battleLog.push("你受到诅咒效果影响，受到了来自自身的伤害！");
        }

        // 玩家攻击怪物（如果玩家未被麻痹）
        let playerDamage = {damage: 0, isCritical: false};
        if (!isPlayerParalyzed && this.currentHealth > 0) {
            playerDamage = this.calculateDamage(this.play, this);
            this.currentHealth = this.currentHealth - playerDamage.damage;

            // 根据玩家的异常状态施加概率尝试给怪物施加异常状态
            this.applyStatusEffectsFromAttacker(this.play.inflictStatusChances, this);

            if (playerDamage.isCritical) {
                battleLog.push(`你对 ${this.name} 造成了 ${playerDamage.damage} 点暴击伤害！`);
            } else {
                battleLog.push(`你对 ${this.name} 造成了 ${playerDamage.damage} 点伤害`);
            }
        }

        // 宠物攻击怪物（如果宠物存在且怪物还活着）
        let petDamage = {damage: 0, isCritical: false};
        const fightingPet = this.petManager?.getUserPets()?.find(pet => pet.isFighting);

        if (fightingPet && this.currentHealth > 0) {
            // 创建临时宠物对象用于计算属性
            const pet = new Pet(fightingPet.name, fightingPet.type);
            Object.assign(pet, fightingPet);

            // 计算宠物伤害
            petDamage = this.calculateDamage({
                attack: pet.attack,
                maxAttack: pet.attack,
                defense: pet.defense,
                agility: pet.agility
            }, this);

            this.currentHealth = this.currentHealth - petDamage.damage;

            // 宠物只会造成伤害和异常状态，不会被攻击
            // 根据宠物的异常状态施加概率尝试给怪物施加异常状态
            // 这里我们给宠物一个基础的异常状态施加概率
            const petInflictChances = {
                slow: 0.05,
                weak: 0.05,
                curse: 0.05,
                depressed: 0.05,
                poison: 0.05,
                paralysis: 0.05
            };
            this.applyStatusEffectsFromAttacker(petInflictChances, this);

            if (petDamage.isCritical) {
                battleLog.push(`${pet.name} 对 ${this.name} 造成了 ${petDamage.damage} 点暴击伤害！`);
            } else {
                battleLog.push(`${pet.name} 对 ${this.name} 造成了 ${petDamage.damage} 点伤害`);
            }
        }

        // 处理怪物的状态效果
        const monsterEffectsLog = this.processStatusEffects();
        battleLog.push(...monsterEffectsLog);

        // 检查怪物是否被麻痹
        const isMonsterParalyzed = this.isParalyzed();
        if (isMonsterParalyzed) {
            battleLog.push(`${this.name} 受到麻痹效果影响，无法行动！`);
        }

        // 检查怪物诅咒效果
        const isMonsterCursed = this.checkCurseEffect();
        if (isMonsterCursed) {
            battleLog.push(`${this.name} 受到诅咒效果影响，受到了来自自身的伤害！`);
        }

        // 怪物攻击玩家（如果怪物未被麻痹且玩家还活着）
        let monsterDamage = {damage: 0, isCritical: false};
        if (!isMonsterParalyzed && this.play.currentHealth > 0 && this.currentHealth > 0) {
            monsterDamage = this.calculateDamage(this, this.play);
            this.play.currentHealth = this.play.currentHealth - monsterDamage.damage;

            // 根据怪物的异常状态施加概率尝试给玩家施加异常状态
            this.applyStatusEffectsFromAttacker(this.inflictStatusChances, this.play);

            if (monsterDamage.isCritical) {
                battleLog.push(`${this.name} 对你造成了 ${monsterDamage.damage} 点暴击伤害！`);
            } else {
                battleLog.push(`${this.name} 对你造成了 ${monsterDamage.damage} 点伤害`);
            }
        }

        // 检查是否需要自动使用体力宝（放在所有攻击动作之后）
        // 只有玩家还活着时才使用体力宝
        if (this.play.currentHealth > 0) {
            const maxHealth = this.play.health;
            const currentHealth = this.play.currentHealth;
            const healthPercentage = currentHealth / maxHealth;

            // 如果体力低于50%，尝试自动使用体力宝
            if (healthPercentage < 0.5) {
                const useResult = this.play.useStaminaItem();
                if (useResult.success) {
                    battleLog.push(useResult.tip);
                }
            }
        }

        // 战斗结果判定
        if (this.play.currentHealth <= 0) {
            const monsterName = this.name;
            this.name = null
            this.play.currentHealth = 1;
            this.city.resetCity();

            // 添加丢失所有市场商品
            let lostSupplies = 0;
            const marketGoods = this.backpack.getItemsByType(11);
            marketGoods.forEach(item => {
                // 累计丢失的市场商品数量
                lostSupplies += item.num;
                // 从背包中移除所有市场商品
                while (item.num > 0) {
                    this.backpack.removeItem(item.id, item.num);
                }
            });

            return {
                tip: '你被击败了',
                page: 'attack-loss',
                monsterName,
                lostSupplies
            };
        }

        if (this.currentHealth <= 0) {
            this.winName = this.name
            this.play.addExp(this.exp)
            this.play.addCopper(this.copper)
            this.name = null

            // 从城市缓存中移除被击败的怪物
            if (this.id) {
                this.city.removeDefeatedMonster(this.id);
            }

            // 计算掉落物品
            this.winGoods = []

            // 装备掉落：20%概率掉落1个装备
            if (this.goods?.length && Math.random() < 0.2) {
                // 根据权重选择装备，低等级装备高概率，高等级装备低概率，套装装备极低概率
                const weightedEquipment = this._getWeightedEquipment(this.goods);
                if (weightedEquipment) {
                    this.winGoods.push(weightedEquipment);
                }
            }

            // 物品掉落：每个物品40%概率掉落
            if (this.monsterGoods?.length) {
                for (const item of this.monsterGoods) {
                    if (Math.random() < 0.4) {
                        this.winGoods.push(item);
                    }
                }
            }

            // 记录击杀怪物（用于任务系统）
            this.task.recordKill(this.winName);

            return {
                page: 'attack-win',
                battleLog: battleLog
            };
        }

        // 返回战斗日志和伤害统计
        return {
            battleLog: battleLog,
            playerDamage: playerDamage.damage,
            petDamage: petDamage.damage,
            monsterDamage: monsterDamage.damage
        };
    }

    /**
     * 获取怪物类型
     * @param {string} name - 怪物名称
     * @returns {number} 怪物类型
     */
    _getMonsterType(name) {
        const {shipNpc, monsters, fbNpc} = config;
        const city = this.city._city;
        const position = this.city._position;

        // 检查是否是船副本怪物
        if (shipNpc[city] && shipNpc[city][position]) {
            const shipMonster = shipNpc[city][position].find(monster => monster.name === name);
            if (shipMonster) {
                return shipMonster.type;
            }
        }

        // 检查是否是副本怪物
        if (fbNpc[city] && fbNpc[city][position]) {
            const fbMonster = fbNpc[city][position].find(monster => monster.name === name);
            if (fbMonster) {
                return fbMonster.type;
            }
        }

        // 检查是否是普通怪物
        if (monsters[city] && monsters[city][position]) {
            const normalMonster = monsters[city][position].find(monster => monster.name === name);
            if (normalMonster) {
                return normalMonster.type;
            }
        }

        // 默认返回普通怪物类型
        return 5;
    }

    /**
     * 根据怪物类型设置属性
     * 属性从小到大是 5 < 40 < 50 < 45 < 6 < 55
     * @param {number} type - 怪物类型
     */
    _setMonsterStats(type) {
        // 检查是否是植物(3)或矿物(4)类型怪物
        if (type === 3 || type === 4) {
            // 固定攻击力为1
            this.attack = 1;
            this.maxAttack = 1;
            
            // 固定防御力为10000
            this.defense = 10000;
            
            // 血量在200-500之间，根据等级线性增长
            // 最小值200，最大值500，等级1-210映射到这个范围
            const minHealth = 200;
            const maxHealth = 500;
            const minLevel = 1;
            const maxLevel = 210;
            
            // 计算血量，等级越高血量越高
            this.health = Math.floor(minHealth + (maxHealth - minHealth) * (this.level - minLevel) / (maxLevel - minLevel));
            this.currentHealth = this.health;
            
            // 敏捷度设为1
            this.agility = 1;
            return;
        }

        // 基础属性值
        let baseHealth = 50;
        let baseAttack = 8;
        let baseMaxAttack = 12;
        let baseDefense = 8;
        let baseAgility = 5;

        // 增量值（每级增加）
        let healthIncrement = 20;
        let attackIncrement = 4;
        let maxAttackIncrement = 6;
        let defenseIncrement = 3;
        let agilityIncrement = 2;

        // 根据怪物类型调整属性倍数
        let multiplier = 1.0;
        switch (type) {
            case 40: // 船副本怪物
                multiplier = 1.5;
                break;
            case 50: // 副本怪
                multiplier = 2.0;
                break;
            case 45: // 船副本boss
                multiplier = 2.5;
                break;
            case 6: // 任务boss
                multiplier = 3.0;
                break;
            case 55: // 副本boss
                multiplier = 3.5;
                break;
            case 5: // 普通怪物
            default:
                multiplier = 1.0;
                break;
        }

        // BOSS类怪物（45, 6, 55）血量额外乘以10
        let healthMultiplier = multiplier;
        if ([45, 6, 55].includes(type)) {
            healthMultiplier = multiplier * 10;
        }

        // 应用倍数调整基础值
        baseHealth *= healthMultiplier;
        baseAttack *= multiplier;
        baseMaxAttack *= multiplier;
        baseDefense *= multiplier;
        baseAgility *= multiplier;

        // 应用倍数调整增量值
        healthIncrement *= healthMultiplier;
        attackIncrement *= multiplier;
        maxAttackIncrement *= multiplier;
        defenseIncrement *= multiplier;
        agilityIncrement *= multiplier;

        // 计算最终属性
        this.health = this._calculateStat(baseHealth, healthIncrement);
        this.currentHealth = this.health;
        this.attack = this._calculateStat(baseAttack, attackIncrement);
        this.maxAttack = this._calculateStat(baseMaxAttack, maxAttackIncrement);
        this.defense = this._calculateStat(baseDefense, defenseIncrement);
        this.agility = this._calculateStat(baseAgility, agilityIncrement);
    }
    
    /**
     * 根据怪物类型设置异常属性和抗性
     * @param {number} type - 怪物类型
     */
    _setStatusPropertiesByType(type) {
        // 检查是否是植物(3)或矿物(4)类型怪物
        if (type === 3 || type === 4) {
            // 植物和矿物类型怪物：高抗性，0异常
            this._setHighResistanceLowInfliction();
            return;
        }
        
        // 根据怪物类型设置异常属性和抗性
        if ([5, 40, 50].includes(type)) {
            // 普通怪：两种属性都偏低
            this._setLowResistanceAndInfliction(type);
        } else if ([6, 45, 55].includes(type)) {
            // BOSS：两种属性都高
            this._setHighResistanceAndInfliction(type);
        }
    }
    
    /**
     * 设置高抗性低异常属性（植物和矿物类型）
     */
    _setHighResistanceLowInfliction() {
        // 高抗性，范围在0-80%之间，每个有高有低
        this.resistances.slow = parseFloat(this._getRandomHighValue(0.4, 0.8).toFixed(4));
        this.resistances.weak = parseFloat(this._getRandomHighValue(0.3, 0.8).toFixed(4));
        this.resistances.curse = parseFloat(this._getRandomHighValue(0.5, 0.8).toFixed(4));
        this.resistances.depressed = parseFloat(this._getRandomHighValue(0.4, 0.8).toFixed(4));
        this.resistances.poison = parseFloat(this._getRandomHighValue(0.6, 0.8).toFixed(4));
        this.resistances.paralysis = parseFloat(this._getRandomHighValue(0.5, 0.8).toFixed(4));
        
        // 0异常属性
        this.inflictStatusChances.slow = 0;
        this.inflictStatusChances.weak = 0;
        this.inflictStatusChances.curse = 0;
        this.inflictStatusChances.depressed = 0;
        this.inflictStatusChances.poison = 0;
        this.inflictStatusChances.paralysis = 0;
    }
    
    /**
     * 设置低抗性和低异常属性（普通怪物）
     * @param {number} type - 怪物类型
     */
    _setLowResistanceAndInfliction(type) {
        // 抗性设置：5 < 40 < 50，范围在0-40%之间
        let minValue = 0, maxValue = 0.4;
        if (type === 5) {
            minValue = 0;
            maxValue = 0.2;
        } else if (type === 40) {
            minValue = 0.1;
            maxValue = 0.3;
        } else if (type === 50) {
            minValue = 0.2;
            maxValue = 0.4;
        }
        
        this.resistances.slow = parseFloat(this._getRandomValueByLevel(minValue, maxValue).toFixed(4));
        this.resistances.weak = parseFloat(this._getRandomValueByLevel(minValue, maxValue).toFixed(4));
        this.resistances.curse = parseFloat(this._getRandomValueByLevel(minValue, maxValue).toFixed(4));
        this.resistances.depressed = parseFloat(this._getRandomValueByLevel(minValue, maxValue).toFixed(4));
        this.resistances.poison = parseFloat(this._getRandomValueByLevel(minValue, maxValue).toFixed(4));
        this.resistances.paralysis = parseFloat(this._getRandomValueByLevel(minValue, maxValue).toFixed(4));
        
        // 异常属性设置：范围在0-40%之间
        this.inflictStatusChances.slow = parseFloat(this._getRandomValueByLevel(0, 0.4).toFixed(4));
        this.inflictStatusChances.weak = parseFloat(this._getRandomValueByLevel(0, 0.4).toFixed(4));
        this.inflictStatusChances.curse = parseFloat(this._getRandomValueByLevel(0, 0.4).toFixed(4));
        this.inflictStatusChances.depressed = parseFloat(this._getRandomValueByLevel(0, 0.4).toFixed(4));
        this.inflictStatusChances.poison = parseFloat(this._getRandomValueByLevel(0, 0.4).toFixed(4));
        this.inflictStatusChances.paralysis = parseFloat(this._getRandomValueByLevel(0, 0.4).toFixed(4));
    }
    
    /**
     * 设置高抗性和高异常属性（BOSS）
     * @param {number} type - 怪物类型
     */
    _setHighResistanceAndInfliction(type) {
        // 抗性设置：6 < 45 < 55，范围在0-80%之间
        let minResist = 0, maxResist = 0.8;
        if (type === 6) {
            minResist = 0;
            maxResist = 0.5;
        } else if (type === 45) {
            minResist = 0.2;
            maxResist = 0.7;
        } else if (type === 55) {
            minResist = 0.4;
            maxResist = 0.8;
        }
        
        this.resistances.slow = parseFloat(this._getRandomValueByLevel(minResist, maxResist).toFixed(4));
        this.resistances.weak = parseFloat(this._getRandomValueByLevel(minResist, maxResist).toFixed(4));
        this.resistances.curse = parseFloat(this._getRandomValueByLevel(minResist, maxResist).toFixed(4));
        this.resistances.depressed = parseFloat(this._getRandomValueByLevel(minResist, maxResist).toFixed(4));
        this.resistances.poison = parseFloat(this._getRandomValueByLevel(minResist, maxResist).toFixed(4));
        this.resistances.paralysis = parseFloat(this._getRandomValueByLevel(minResist, maxResist).toFixed(4));
        
        // 异常属性设置：范围在0-80%之间，BOSS最高80%，其他怪物最高40%
        let minInflict = 0, maxInflict = 0.8;
        if (type === 6) {
            minInflict = 0;
            maxInflict = 0.5;
        } else if (type === 45) {
            minInflict = 0.2;
            maxInflict = 0.7;
        } else if (type === 55) {
            minInflict = 0.4;
            maxInflict = 0.8;
        }
        
        this.inflictStatusChances.slow = parseFloat(this._getRandomValueByLevel(minInflict, maxInflict).toFixed(4));
        this.inflictStatusChances.weak = parseFloat(this._getRandomValueByLevel(minInflict, maxInflict).toFixed(4));
        this.inflictStatusChances.curse = parseFloat(this._getRandomValueByLevel(minInflict, maxInflict).toFixed(4));
        this.inflictStatusChances.depressed = parseFloat(this._getRandomValueByLevel(minInflict, maxInflict).toFixed(4));
        this.inflictStatusChances.poison = parseFloat(this._getRandomValueByLevel(minInflict, maxInflict).toFixed(4));
        this.inflictStatusChances.paralysis = parseFloat(this._getRandomValueByLevel(minInflict, maxInflict).toFixed(4));
    }
    
    /**
     * 根据等级获取随机值，等级越高值越高
     * @param {number} min - 最小值
     * @param {number} max - 最大值
     * @returns {number} 随机值
     */
    _getRandomValueByLevel(min, max) {
        // 根据等级计算比例，等级1-210映射到0-1
        const levelRatio = (this.level - 1) / 209;
        // 基础值为最小值，随着等级提升逐渐增加
        const baseValue = min;
        // 等级加成部分，随着等级提升逐渐接近最大值
        const levelBonus = (max - min) * levelRatio;
        // 最终值在min和max之间，且随等级递增
        let value = baseValue + levelBonus;
        // 添加一些随机性，但不偏离等级趋势
        value += (Math.random() - 0.5) * (max - min) * 0.2;
        // 确保值在范围内
        return Math.max(min, Math.min(max, value));
    }
    
    /**
     * 获取高随机值
     * @param {number} min - 最小值
     * @param {number} max - 最大值
     * @returns {number} 随机值
     */
    _getRandomHighValue(min, max) {
        // 根据等级计算比例，等级1-210映射到0-1
        const levelRatio = (this.level - 1) / 209;
        // 基础值为最小值，随着等级提升逐渐增加
        const baseValue = min;
        // 等级加成部分，随着等级提升逐渐接近最大值
        const levelBonus = (max - min) * levelRatio;
        // 最终值在min和max之间，且随等级递增
        let value = baseValue + levelBonus;
        // 添加一些随机性，但整体偏高
        value += Math.random() * (max - min) * 0.3;
        // 确保值在范围内
        return Math.max(min, Math.min(max, value));
    }

    _calculateStat(base, increment) {
        return Math.floor(base + (this.level - 1) * increment * (0.9 + Math.random() * 0.2));
    }

    _getWeightedEquipment(equipmentList) {
        if (!equipmentList || equipmentList.length === 0) {
            return null;
        }

        // 创建带权重的装备列表
        const weightedEquipments = equipmentList.map(item => {
            // 获取装备实际信息
            let equipmentInfo = null;
            let itemName = null;
            
            // 判断item是字符串还是对象
            if (typeof item === 'string') {
                itemName = item;
                // 从config.equipment中获取装备信息
                equipmentInfo = config.equipment[itemName];
            } else if (item && typeof item === 'object') {
                itemName = item.name;
                equipmentInfo = item.info || config.equipment[itemName];
            }

            // 如果是套装装备（以+开头或者在sets配置中），设置极低权重
            if (itemName && (itemName.startsWith('+') || this._isSetEquipment(itemName))) {
                return {
                    item: item,
                    weight: 1  // 极低权重，确保套装装备稀有性
                };
            }

            // 根据装备等级设置权重，实现70%低级装备，29%高级装备的分布
            let weight = 70; // 默认权重（低级装备）
            if (equipmentInfo && equipmentInfo.level) {
                const level = equipmentInfo.level;
                // 根据等级调整权重，使高级装备有较低但合理的权重
                // 1-30级装备保持高权重(70)
                // 31-100级装备权重逐渐降低到约30
                // 101-210级装备权重逐渐降低到29（不低于29）
                if (level > 30 && level <= 100) {
                    // 31-100级装备权重从70逐渐降低到30
                    weight = Math.max(30, 70 - Math.floor((level - 30) * (40 / 70)));
                } else if (level > 100) {
                    // 101-210级装备权重从30逐渐降低到29
                    weight = Math.max(29, 30 - Math.floor((level - 100) * (1 / 110)));
                }
            }

            return {
                item: item,
                weight: weight
            };
        });

        // 计算总权重
        const totalWeight = weightedEquipments.reduce((sum, equip) => sum + equip.weight, 0);

        // 根据权重随机选择装备
        let random = Math.random() * totalWeight;
        for (const equip of weightedEquipments) {
            random -= equip.weight;
            if (random <= 0) {
                // 如果item是字符串，需要转换为Goods对象
                if (typeof equip.item === 'string') {
                    return getGoodsByName(equip.item, 1);
                }
                return equip.item;
            }
        }

        // 如果没有选中任何装备，则返回列表中的第一个
        const firstItem = equipmentList[0];
        if (typeof firstItem === 'string') {
            return getGoodsByName(firstItem, 1);
        }
        return firstItem;
    }

    _isSetEquipment(itemName) {
        // 检查装备是否属于套装
        for (const setName in config.sets) {
            const set = config.sets[setName];
            if (set.items && set.items.includes(itemName)) {
                return true;
            }
        }
        return false;
    }

    // 获取考虑异常状态的敏捷值
    get agility() {
        let agility = this._agility;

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
        let attack = this._attack;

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
        let maxAttack = this._maxAttack;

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
        let defense = this._defense;

        // 沮丧状态减少10%防御力
        if (this.statusEffects.depressed) {
            defense = Math.floor(defense * 0.9);
        }

        return defense;
    }

    set defense(value) {
        this._defense = value;
    }

    // 应用异常状态的方法
    applyStatusEffect(effectName, target) {
        switch (effectName) {
            case 'slow':
                if (Math.random() > target.resistances.slow) {
                    target.statusEffects.slow = true;
                    return true;
                }
                break;
            case 'weak':
                if (Math.random() > target.resistances.weak) {
                    target.statusEffects.weak = true;
                    return true;
                }
                break;
            case 'curse':
                if (Math.random() > target.resistances.curse) {
                    target.statusEffects.curse = true;
                    return true;
                }
                break;
            case 'depressed':
                if (Math.random() > target.resistances.depressed) {
                    target.statusEffects.depressed = true;
                    return true;
                }
                break;
            case 'poison':
                if (Math.random() > target.resistances.poison) {
                    target.statusEffects.poison = 3; // 持续3回合
                    return true;
                }
                break;
            case 'paralysis':
                if (Math.random() > target.resistances.paralysis) {
                    target.statusEffects.paralysis = true;
                    return true;
                }
                break;
        }
        return false;
    }

    // 根据攻击者的异常状态施加概率给目标施加异常状态
    applyStatusEffectsFromAttacker(attackerChances, target) {
        const appliedEffects = [];
        Object.keys(attackerChances).forEach(status => {
            if (attackerChances[status] > 0 && Math.random() < attackerChances[status]) {
                const applied = this.applyStatusEffect(status, target);
                if (applied) {
                    appliedEffects.push(status);
                }
            }
        });

        return appliedEffects;
    }

    // 处理每回合的状态效果
    processStatusEffects() {
        const effectsLog = [];

        // 处理中毒状态
        if (this.statusEffects.poison > 0) {
            const poisonDamage = Math.floor(this.health * 0.1);
            this.currentHealth = Math.max(0, this.currentHealth - poisonDamage);
            effectsLog.push(`${this.name} 受到中毒效果影响，损失了10%当前生命值`);
            this.statusEffects.poison--;

            if (this.statusEffects.poison === 0) {
                effectsLog.push(`${this.name} 的中毒状态已解除`);
            }
        }

        // 清除临时麻痹状态
        if (this.statusEffects.paralysis) {
            this.statusEffects.paralysis = false;
            effectsLog.push(`${this.name} 的麻痹状态已解除`);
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

    getStatus() {
        return {
            winGoods: this.winGoods,
            goods: this.goods,
            winName: this.winName,
            exp: this.exp,
            copper: this.copper,
            level: this.level,
            name: this.name,
            currentHealth: this.currentHealth,
            health: this.health,
            attack: this.attack,
            maxAttack: this.maxAttack,
            defense: this.defense,
            agility: this.agility,
            statusEffects: this.statusEffects,
            resistances: this.resistances,
            inflictStatusChances: this.inflictStatusChances
        };
    }
}