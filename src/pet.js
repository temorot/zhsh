export default class Pet {
    constructor(name, type) {
        // 基本属性
        this.name = name;
        this.type = type;
        this.level = 1;
        this.exp = 0;
        
        // 宠物状态属性
        this.hunger = 1000; // 饱食度 (0-1000)
        this.cleanliness = 1000; // 清洁度 (0-1000)
        this.mood = 1000; // 心情 (0-1000)
        
        // 资质和天赋
        this.qualification = "普通"; // 资历
        this.talent = "普通"; // 天赋
        
        // 技能相关
        this.skills = [];
        
        // 其他属性
        this.isFighting = false; // 是否出战
        this.isBound = false; // 是否绑定
    }
    
    // 根据宠物类型和等级计算攻击力
    get attack() {
        // 基础攻击力基于类型和等级
        let baseAttack = this.level * 5;
        
        // 根据宠物类型调整
        switch (this.type) {
            case "暗狼":
                baseAttack *= 1.2; // 专攻型
                break;
            case "龙猫":
                baseAttack *= 0.8; // 主敏次攻型
                break;
            case "月虎":
                baseAttack *= 1.0; // 攻防参半型
                break;
            case "霸熊":
                baseAttack *= 0.7; // 专防型
                break;
            default:
                baseAttack *= 1.0;
        }
        
        // 根据资质调整
        switch (this.qualification) {
            case "极差":
                baseAttack *= 0.7;
                break;
            case "较差":
                baseAttack *= 0.85;
                break;
            case "普通":
                baseAttack *= 1.0;
                break;
            case "上佳":
                baseAttack *= 1.15;
                break;
            case "超群":
                baseAttack *= 1.3;
                break;
        }
        
        return Math.floor(baseAttack);
    }
    
    // 根据宠物类型和等级计算防御力
    get defense() {
        // 基础防御力基于类型和等级
        let baseDefense = this.level * 3;
        
        // 根据宠物类型调整
        switch (this.type) {
            case "暗狼":
                baseDefense *= 0.7; // 专攻型
                break;
            case "龙猫":
                baseDefense *= 0.8; // 主敏次攻型
                break;
            case "月虎":
                baseDefense *= 1.0; // 攻防参半型
                break;
            case "霸熊":
                baseDefense *= 1.3; // 专防型
                break;
            default:
                baseDefense *= 1.0;
        }
        
        // 根据资质调整
        switch (this.qualification) {
            case "极差":
                baseDefense *= 0.7;
                break;
            case "较差":
                baseDefense *= 0.85;
                break;
            case "普通":
                baseDefense *= 1.0;
                break;
            case "上佳":
                baseDefense *= 1.15;
                break;
            case "超群":
                baseDefense *= 1.3;
                break;
        }
        
        return Math.floor(baseDefense);
    }
    
    // 根据宠物类型和等级计算敏捷度
    get agility() {
        // 基础敏捷度基于类型和等级
        let baseAgility = this.level * 4;
        
        // 根据宠物类型调整
        switch (this.type) {
            case "暗狼":
                baseAgility *= 1.0; // 专攻型
                break;
            case "龙猫":
                baseAgility *= 1.3; // 主敏次攻型
                break;
            case "月虎":
                baseAgility *= 1.0; // 攻防参半型
                break;
            case "霸熊":
                baseAgility *= 0.7; // 专防型
                break;
            default:
                baseAgility *= 1.0;
        }
        
        // 根据资质调整
        switch (this.qualification) {
            case "极差":
                baseAgility *= 0.7;
                break;
            case "较差":
                baseAgility *= 0.85;
                break;
            case "普通":
                baseAgility *= 1.0;
                break;
            case "上佳":
                baseAgility *= 1.15;
                break;
            case "超群":
                baseAgility *= 1.3;
                break;
        }
        
        return Math.floor(baseAgility);
    }
    
    // 喂食功能
    feed(food) {
        if (this.hunger >= 1000) {
            return { success: false, message: "宠物已经很饱了，不需要再喂食了" };
        }
        
        const increase = food.info.add || 0;
        this.hunger = Math.min(1000, this.hunger + increase);
        
        // 消耗道具
        food.num--;
        if (food.num <= 0) {
            // 从背包中移除该物品
            // 这里需要在实际实现中处理背包逻辑
        }
        
        return { success: true, message: `成功喂食${food.name}，宠物饱食度增加${increase}` };
    }
    
    // 清洁功能
    clean(cleaner) {
        if (this.cleanliness >= 1000) {
            return { success: false, message: "宠物已经很干净了，不需要再清洁了" };
        }
        
        const increase = cleaner.info.add || 0;
        this.cleanliness = Math.min(1000, this.cleanliness + increase);
        
        // 消耗道具
        cleaner.num--;
        if (cleaner.num <= 0) {
            // 从背包中移除该物品
            // 这里需要在实际实现中处理背包逻辑
        }
        
        return { success: true, message: `成功使用${cleaner.name}清洁宠物，宠物清洁度增加${increase}` };
    }
    
    // 孵化宠物蛋
    static hatchFromEgg(eggType, petType) {
        // 创建新宠物
        const newPet = new Pet(petType, petType);
        
        // 根据蛋的类型设置初始属性
        if (eggType === "ancient") {
            // 远古宠物蛋可能有更好属性
            newPet.qualification = "上佳";
        }
        
        return newPet;
    }
    
    // 获取宠物状态
    getStatus() {
        return {
            name: this.name,
            type: this.type,
            level: this.level,
            exp: this.exp,
            hunger: this.hunger,
            cleanliness: this.cleanliness,
            mood: this.mood,
            attack: this.attack,
            defense: this.defense,
            agility: this.agility,
            qualification: this.qualification,
            talent: this.talent,
            isFighting: this.isFighting,
            isBound: this.isBound
        };
    }
}