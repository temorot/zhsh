export default class Equipment {
    constructor() {

        // 装备系统
        this._weapon = null;   // 主武器（剑/斧/弓等）  1
        this._offhand = null;  // 副手装备（盾牌/法器/匕首等） 7
        this._headgear = null; // 头部防具（头盔/头巾等）   2
        this._clothes = null;  // 身体防具（铠甲/皮甲/布衣等）3
        this._belt = null;     // 腰部装备（腰带/腰包等）  4
        this._shoes = null;    // 足部装备（靴子/铁鞋等）  5
        this._accessories = [  // 饰品栏（3个插槽）  6
            null, null, null   // 可装备戒指/项链/护符等
        ];
    }

    equip(item) {
        this[{
            1: 'equipWeapon',
            7: 'equipOffhand',
            2: 'equipHeadgear',
            3: 'equipClothes',
            4: 'equipBelt',
            5: 'equipShoes',
            6: 'equipAccessory'
        }[item.info.type]](item)
    }

    // 装备操作方法
    equipWeapon(item) {
        item.status = 2;
        if (this._weapon) {
            this._weapon.status = 1;
        }
        this._weapon = item;
    }

    equipOffhand(item) {
        item.status = 2;
        if (this._offhand) {
            this._offhand.status = 1;
        }
        this._offhand = item;
    }

    equipHeadgear(item) {
        item.status = 2;
        if (this._headgear) {
            this._headgear.status = 1;
        }
        this._headgear = item;
    }

    equipClothes(item) {
        item.status = 2;
        if (this._clothes) {
            this._clothes.status = 1;
        }
        this._clothes = item;
    }

    equipBelt(item) {
        item.status = 2;
        if (this._belt) {
            this._belt.status = 1;
        }
        this._belt = item;
    }

    equipShoes(item) {
        item.status = 2;
        if (this._shoes) {
            this._shoes.status = 1;
        }
        this._shoes = item;
    }

    /**
     * 装备饰品
     * @param {object} item - 饰品对象
     * @param {number} slot - 插槽位置(0-2)
     */
    equipAccessory(item, slot = this._accessories.length) {
        if (slot >= 0 && slot < 3) {
            item.status = 2;
            if (this._accessories[slot]) {
                this._accessories[slot].status = 1;
            }
            this._accessories[slot] = item;
        }
    }

    // 获取装备属性加成
    getEquipmentAttributes() {
        const attributes = {
            attack: 0,
            defense: 0,
            agility: 0,
            morale: 0,
            health: 0
        };

        // 获取所有已装备的装备
        const equippedItems = [
            this._weapon,
            this._offhand,
            this._headgear,
            this._clothes,
            this._belt,
            this._shoes,
            ...this._accessories
        ].filter(item => item !== null);

        // 计算基础属性
        for (const item of equippedItems) {
            if (item.info.attack) attributes.attack += parseInt(item.info.attack);
            if (item.info.defense) attributes.defense += parseInt(item.info.defense);
            if (item.info.agility) attributes.agility += parseInt(item.info.agility);
            if (item.info.morale) attributes.morale += parseInt(item.info.morale);
            if (item.info.health) attributes.health += parseInt(item.info.health);
            
            // 计算强化属性加成
            // 注意：这里我们不再直接引用Strengthen类，因为Equipment类不应该依赖于它
            // 强化属性应该已经包含在item.info中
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
                    // 新的异常属性是状态效果，不是直接增加属性值
                    // 这些属性在play.js中处理，通过inflictStatusChances使用
                    // 参考play.js中的实现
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
        }

        return attributes;
    }

    // 状态获取方法
    /** 获取完整角色状态 */
    getStatus() {
        return {
            weapon: this._weapon,
            offhand: this._offhand,
            headgear: this._headgear,
            clothes: this._clothes,
            belt: this._belt,
            shoes: this._shoes,
            accessories: this._accessories,
        };
    }
}