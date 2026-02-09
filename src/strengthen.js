export default class Strengthen {
    /**
     * 计算强化消耗和成功率
     * @param {number} currentLevel - 当前强化等级
     * @returns {object} 包含消耗和成功率的对象
     */
    calculateStrengthenCost(currentLevel) {
        let successRate = 100;
        let costCoins = 0;
        let costMaterials = [];

        if (currentLevel < 3) {
            // 1-3级强化
            costCoins = Math.pow(2, currentLevel) * 1000;
            successRate = 100 - (currentLevel * 5);
        } else if (currentLevel < 6) {
            // 4-6级强化
            costCoins = Math.pow(2, currentLevel) * 2000;
            successRate = 90 - ((currentLevel - 3) * 10);
            costMaterials.push({name: "龙泉水", count: 1});
        } else if (currentLevel < 15) {
            // 7-15级强化
            costCoins = Math.pow(2, currentLevel) * 5000;
            successRate = 80 - ((currentLevel - 6) * 5);
            costMaterials.push({name: "龙泉水", count: 1});
            costMaterials.push({name: "正龙泉水", count: 1});
        } else {
            // 15级以上无法强化
            successRate = 0;
        }

        return {
            successRate,
            costCoins,
            costMaterials
        };
    }

    /**
     * 执行强化操作
     * @param {object} item - 装备对象
     * @param {object} play - 玩家对象
     * @param {object} backpack - 背包对象
     * @returns {object} 强化结果
     */
    doStrengthen(item, play, backpack) {
        const currentLevel = item.info.strengthenLevel || 0;

        // 检查是否可以强化
        if (currentLevel >= 15) {
            return {
                success: false,
                message: "装备已达到最高强化等级！",
                code: "MAX_LEVEL"
            };
        }

        // 计算消耗
        const costInfo = this.calculateStrengthenCost(currentLevel);

        // 检查资源是否足够
        if (play.money < costInfo.costCoins) {
            return {
                success: false,
                message: "铜币不足！",
                code: "INSUFFICIENT_COINS"
            };
        }

        // 检查材料是否足够
        for (const material of costInfo.costMaterials) {
            if (!backpack.hasItem(material.name, material.count)) {
                return {
                    success: false,
                    message: "材料不足：" + material.name,
                    code: "INSUFFICIENT_MATERIAL"
                };
            }
        }

        // 扣除费用
        play.money -= costInfo.costCoins;

        // 扣除材料
        for (const material of costInfo.costMaterials) {
            backpack.removeItem(material.name,material.count);
        }

        // 判断是否强化成功
        const isSuccess = Math.random() * 100 < costInfo.successRate;

        if (isSuccess) {
            // 强化成功
            if (!item.info.strengthenLevel) {
                item.info.strengthenLevel = 0;
            }
            item.info.strengthenLevel++;

            let resultMsg = `强化成功！装备 ${item.name} 现在是 +${item.info.strengthenLevel} 级。`;

            // 6级开始可能出现异常属性
            let abnormalAttr = null;
            if (item.info.strengthenLevel >= 6) {
                // 20%概率出现异常属性加成
                if (Math.random() < 0.2) {
                    if (!item.info.abnormalAttrs) {
                        item.info.abnormalAttrs = [];
                    }

                    // 随机选择一种异常状态效果，类似于宝石效果
                    const abnormalStatusEffects = [
                        { name: "slowInflict", displayName: "迟缓攻" },
                        { name: "weakInflict", displayName: "虚弱攻" },
                        { name: "curseInflict", displayName: "诅咒攻" },
                        { name: "depressedInflict", displayName: "沮丧攻" },
                        { name: "poisonInflict", displayName: "毒攻" },
                        { name: "paralysisInflict", displayName: "麻痹攻" }
                    ];
                    
                    const selectedEffect = abnormalStatusEffects[Math.floor(Math.random() * abnormalStatusEffects.length)];
                    const effectValue = Math.floor(Math.random() * 5) + 1; // 1-5点属性加成

                    abnormalAttr = {
                        name: selectedEffect.name,
                        displayName: selectedEffect.displayName,
                        value: effectValue
                    };

                    item.info.abnormalAttrs.push(abnormalAttr);
                    resultMsg += ` 并且获得了异常属性加成: ${selectedEffect.displayName}+${effectValue}！`;
                }
            }

            return {
                success: true,
                message: resultMsg,
                abnormalAttr: abnormalAttr,
                newLevel: item.info.strengthenLevel
            };
        } else {
            // 强化失败
            return {
                success: false,
                message: `强化失败！装备 ${item.name} 强化等级未提升。`,
                code: "STRENGTHEN_FAILED"
            };
        }
    }

    /**
     * 获取装备强化属性加成
     * @param {object} item - 装备对象
     * @returns {object} 属性加成对象
     */
    getStrengthenAttributes(item) {
        const attributes = {
            attack: 0,
            defense: 0,
            agility: 0,
            morale: 0,
            health: 0
        };

        if (item.info.strengthenLevel) {
            const strengthenLevel = item.info.strengthenLevel;
            // 每级强化提供基础属性加成
            attributes.attack += strengthenLevel;
            attributes.defense += strengthenLevel;
            attributes.agility += Math.floor(strengthenLevel / 2);
            attributes.morale += Math.floor(strengthenLevel / 3);
            attributes.health += strengthenLevel * 2;
        }

        // 计算异常属性加成
        if (item.info.abnormalAttrs) {
            for (const attr of item.info.abnormalAttrs) {
                // 异常属性现在是状态效果，不直接增加基础属性
                // 这些属性在战斗中通过 inflictStatusChances 使用
                // 参考 monster.js 中的实现
                
                // 兼容旧版本的属性加成（攻击+、防御+等）
                switch (attr.name) {
                    case "攻击+":
                        attributes.attack += attr.value;
                        break;
                    case "防御+":
                        attributes.defense += attr.value;
                        break;
                    case "敏捷+":
                        attributes.agility += attr.value;
                        break;
                    case "士气+":
                        attributes.morale += attr.value;
                        break;
                    case "生命+":
                        attributes.health += attr.value;
                        break;
                }
            }
        }

        return attributes;
    }
}