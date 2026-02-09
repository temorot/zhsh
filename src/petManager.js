import Pet from './pet.js';

export default class PetManager {
    constructor(userId, database, backpack, play) {
        this.userId = userId;
        this.db = database;
        this.play = play;
        this.backpack = backpack;
    }

    // 获取用户的所有宠物
    getUserPets() {
        if (!this.db) return [];
        return this.db.getUserPets(this.userId);
    }

    // 添加新宠物
    addPet(petData) {
        if (!this.db) return false;
        return this.db.addPet(this.userId, petData);
    }

    // 更新宠物信息
    updatePet(petId, petData) {
        if (!this.db) return false;
        return this.db.updatePet(this.userId, petId, petData);
    }

    // 删除宠物
    removePet(petId) {
        if (!this.db) return false;
        return this.db.removePet(this.userId, petId);
    }

    // 根据ID获取特定宠物
    getPetById(petId) {
        if (!this.db) return null;
        return this.db.getPetById(this.userId, petId);
    }

    // 选择宠物（设置为出战状态）
    selectPet(petId) {
        if (!this.db) return false;
        return this.db.selectPet(this.userId, petId);
    }

    // 喂食宠物
    feedPet(petId, foodValue) {
        if (!this.db) return false;
        return this.db.feedPet(this.userId, petId, foodValue);
    }

    // 清洁宠物
    cleanPet(petId, cleanValue) {
        if (!this.db) return false;
        return this.db.cleanPet(this.userId, petId, cleanValue);
    }

    // 宠物成长
    growPet(petId, growValue) {
        if (!this.db) return false;
        return this.db.growPet(this.userId, petId, growValue);
    }

    // 获取用户宠物列表的方法
    getPets() {
        return this.getUserPets();
    }

    // 宠物孵化功能
    hatch(eggType) {
        const backpack = this.backpack;
        const eggName = eggType === "normal" ? "宠物蛋" : "高级宠物蛋";

        // 查找背包中的宠物蛋
        let eggsToRemove = 1;
        const eggs = backpack.getItemsByType(20).filter(item => item.name === eggName);

        // 检查是否有足够的宠物蛋
        const totalEggs = eggs.reduce((sum, egg) => sum + egg.num, 0);
        if (totalEggs < eggsToRemove) {
            return {success: false, tip: `你的${eggName}数量不足，无法孵化`};
        }

        // 消耗宠物蛋
        const egg = eggs[0];
        backpack.removeItem(egg.id);

        // 定义可孵化的宠物类型
        const petTypes = eggType === "normal"
            ? ["暗狼", "龙猫", "月虎", "霸熊"]
            : ["圣龙", "麒麟"];

        // 随机选择一个宠物类型
        const randomIndex = Math.floor(Math.random() * petTypes.length);
        const petType = petTypes[randomIndex];

        // 创建新宠物
        const newPet = Pet.hatchFromEgg(eggType, petType);
        const petData = newPet.getStatus();

        // 添加宠物到数据库
        const petId = this.addPet(petData);

        if (petId) {
            return {
                success: true,
                tip: `恭喜你成功孵化出一只${petType}！`
            };
        } else {
            return {
                success: false,
                tip: "孵化失败，请重试"
            };
        }
    }

    // 宠物喂食功能
    feed(itemId) {
        const backpack = this.backpack;
        // 查找物品
        const item = backpack.getItemById(itemId);
        if (!item) {
            return {success: false, tip: "无效的物品"};
        }

        // 检查物品类型是否为宠物饲料
        if (item.type !== 25) {
            return {success: false, tip: "该物品不能用于喂食宠物"};
        }

        // 检查物品数量
        if (item.num <= 0) {
            return {success: false, tip: "物品数量不足"};
        }

        // 减少物品数量
        backpack.removeItem(item.id);

        // 获取当前选中的宠物
        const pets = this.getUserPets();
        const selectedPet = pets.find(pet => pet.isFighting) || pets[0];

        if (!selectedPet) {
            return {success: false, tip: "没有选中的宠物"};
        }

        // 喂食宠物
        const feedValue = item.info.add || 0;
        const success = this.feedPet(selectedPet.id, feedValue);

        if (success) {
            return {
                success: true,
                tip: `使用了${item.name}，宠物饱食度增加${feedValue}`
            };
        } else {
            return {success: false, tip: "喂食失败"};
        }
    }

    // 宠物清洁功能
    clean(itemId) {
        const backpack = this.backpack;
        // 查找物品
        const item = backpack.getItemById(itemId);
        if (!item) {
            return {success: false, tip: "无效的物品"};
        }

        // 检查物品类型是否为宠物清洁剂
        if (item.type !== 26) {
            return {success: false, tip: "该物品不能用于清洁宠物"};
        }

        // 检查物品数量
        if (item.num <= 0) {
            return {success: false, tip: "物品数量不足"};
        }

        // 减少物品数量
        backpack.removeItem(item.id);

        // 获取当前选中的宠物
        const pets = this.getUserPets();
        const selectedPet = pets.find(pet => pet.isFighting) || pets[0];

        if (!selectedPet) {
            return {success: false, tip: "没有选中的宠物"};
        }

        // 清洁宠物
        const cleanValue = item.info.add || 0;
        const success = this.cleanPet(selectedPet.id, cleanValue);

        if (success) {
            return {
                success: true,
                tip: `使用了${item.name}，宠物清洁度增加${cleanValue}`
            };
        } else {
            return {success: false, tip: "清洁失败"};
        }
    }

    // 使用道具（喂食、清洁等）
    use(itemId) {
        // 获取背包
        const backpack = this.backpack;

        // 查找物品
        const item = backpack.getItemById(itemId);
        if (!item) {
            return {success: false, tip: "无效的物品"};
        }

        // 根据物品类型决定使用方式
        if (item.type === 25) {
            // 宠物饲料
            return this.feed(item.id);
        } else if (item.type === 26) {
            // 宠物清洁剂
            return this.clean(item.id);
        } else if (item.type === 27) {
            // 宠物成长
            return this.grow(item.id);
        } else {
            return {success: false, tip: "该物品不能用于宠物"};
        }
    }

    // 宠物成长功能
    grow(itemId) {
        const backpack = this.backpack;
        // 查找物品
        const item = backpack.getItemById(itemId);
        if (!item) {
            return {success: false, tip: "无效的物品"};
        }

        // 检查物品类型是否为宠物成长道具
        if (item.type !== 27) {
            return {success: false, tip: "该物品不能用于宠物成长"};
        }

        // 检查物品数量
        if (item.num <= 0) {
            return {success: false, tip: "物品数量不足"};
        }

        // 减少物品数量
        backpack.removeItem(item.id);

        // 获取当前选中的宠物
        const pets = this.getUserPets();
        const selectedPet = pets.find(pet => pet.isFighting) || pets[0];

        if (!selectedPet) {
            return {success: false, tip: "没有选中的宠物"};
        }

        // 成长宠物
        const growValue = item.info.add || 0;
        const result = this.growPet(selectedPet.id, growValue);

        if (result && result.success) {
            return {success: true, tip: result.message};
        } else {
            return {success: false, tip: result ? result.message : "成长失败"};
        }
    }

    // 让宠物休息
    rest() {
        // 获取当前选中的宠物
        const pets = this.getUserPets();
        const selectedPet = pets.find(pet => pet.isFighting);

        if (!selectedPet) {
            return {success: false, tip: "没有正在出战的宠物"};
        }

        // 更新宠物状态为休息（isFighting = false）
        const success = this.updatePet(selectedPet.id, {...selectedPet, isFighting: false});

        if (success) {
            return {success: true, tip: `${selectedPet.name}已进入休息状态`};
        } else {
            return {success: false, tip: "操作失败"};
        }
    }

    // 让宠物出战
    fight(index) {
        // 获取所有宠物
        const pets = this.getUserPets();

        if (pets.length === 0) {
            return {success: false, tip: "你还没有宠物"};
        }

        // 查找当前出战的宠物
        const fightingPet = pets.find(pet => pet.isFighting);

        // 如果已经有出战的宠物，先让它休息
        if (fightingPet) {
            this.updatePet(fightingPet.id, {...fightingPet, isFighting: false});
        }

        // 选择第一只宠物出战（或者可以选择特定的宠物）
        const petToFight = pets[index || 0];
        const success = this.updatePet(petToFight.id, {...petToFight, isFighting: true});

        if (success) {
            return {success: true, tip: `${petToFight.name}已出战`};
        } else {
            return {success: false, tip: "操作失败"};
        }
    }

    // 绑定/解绑宠物
    toggleBind() {
        // 获取当前选中的宠物
        const pets = this.getUserPets();
        const selectedPet = pets.find(pet => pet.isFighting) || pets[0];

        if (!selectedPet) {
            return {success: false, tip: "没有选中的宠物"};
        }

        // 切换绑定状态
        const newBindState = !selectedPet.isBound;
        const success = this.updatePet(selectedPet.id, {...selectedPet, isBound: newBindState});

        if (success) {
            const action = newBindState ? "绑定" : "解除绑定";
            return {success: true, tip: `已${action}${selectedPet.name}`};
        } else {
            return {success: false, tip: "操作失败"};
        }
    }

    // 丢弃宠物
    discard() {
        // 获取当前选中的宠物
        const pets = this.getUserPets();
        const selectedPet = pets.find(pet => pet.isFighting) || pets[0];

        if (!selectedPet) {
            return {success: false, tip: "没有选中的宠物"};
        }

        // 删除宠物
        const success = this.removePet(selectedPet.id);

        if (success) {
            return {success: true, tip: `已丢弃${selectedPet.name}`};
        } else {
            return {success: false, tip: "丢弃失败"};
        }
    }
}