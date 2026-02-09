export default class Backpack {
    constructor() {
        this.items = []
        this.maxWeight = 200
    }

    getItemInfo(id) {
        const index = this.items.findIndex(item => item.id === id);
        if (index === -1) {
            return null;
        }
        const item = this.items[index];
        return {
            ...item,
            index,
        }
    }

    removeItem(id) {
        const index = this.items.findIndex(item => item.id === id);
        if (index < 0) {
            return
        }
        if (!this.items[index]) {
            return;
        }
        this.items[index].num--;
        if (this.items[index].num <= 0) {
            this.items.splice(index, 1);
        }
    }

    removeItemByName(name, num = 1) {
        const item = this.getItemByName(name);
        if (item) {
            this.removeItem(item.id, num);
        }
    }

    getItemByName(name) {
        return this.items.find(item => item.name === name);
    }

    setItemStatus(id, status) {
        const index = this.items.findIndex(item => item.id === id);
        if (index < 0) {
            return;
        }
        this.items[index].status = status;
    }

    mergeInfo(info) {
        if (!info.info) {
            return info
        }
        const merge = {
            ...info
        };
        if (Object.keys(info.info).length === 0) {
            delete merge.info;
            return merge;
        }
        return info.info;
    }

    addItem({name, type = 10, num = 1, status = 1, info}) {
        // 1:装备 2:药品 3:任务 4:材料  5:宝石 6:宠物 7:卡片 8:图纸  9:礼包 10:其他
        num = +num
        // 检查是否已存在相同名称和类型的非装备物品
        if (type !== 1) { // 非装备物品
            const existingItemIndex = this.items.findIndex(item =>
                item.name === name && item.type === type && item.status !== 2);
            if (existingItemIndex !== -1) {
                // 如果找到了，增加数量而不是添加新物品
                this.items[existingItemIndex].num += num;
                return;
            }
        }

        // 添加新物品
        this.items.push({
            id: this.generateUniqueId(),
            name,
            type,
            num,
            //1:未装备 2:已装备
            status,
            info: this.mergeInfo(info)
        });
    }

    // 生成唯一ID
    generateUniqueId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
    }

    // 添加 hasItem 方法用于检查背包中是否有足够的指定物品
    hasItem(itemName, quantity) {
        let totalCount = 0;

        // 遍历背包中的所有物品
        for (const item of this.items) {
            // 查找匹配名称的物品
            if (item.name === itemName) {
                // 累加物品数量（对于非装备类物品）
                if (item.type !== 1) {
                    totalCount += item.num;
                } else {
                    // 对于装备类物品，每个装备计为1个
                    totalCount += 1;
                }
            }
        }

        // 返回是否满足所需数量
        return totalCount >= quantity;
    }

    // 获取特定类型的物品
    getItemsByType(type) {
        return this.items.filter(item => item.type === type);
    }

    // 获取可以用于宠物的物品（饲料和清洁剂）
    getPetItems() {
        // 25: 宠物饲料, 26: 宠物清洁剂
        return this.items.filter(item => item.type === 25 || item.type === 26);
    }

    // 根据ID查找物品在数组中的索引
    findItemIndexById(id) {
        return this.items.findIndex(item => item.id === id);
    }

    // 根据ID获取物品
    getItemById(id) {
        return this.items.find(item => item.id === id);
    }

    get weight() {
        // 只计算类型为1,2,3,4,5的物品重量，并考虑叠加数量
        return this.items.reduce((totalWeight, item) => {
            if ([1, 2, 3, 4, 5].includes(item.type)) {
                return totalWeight + item.num;
            }
            return totalWeight;
        }, 0);
    }

    getStatus() {
        return {
            items: this.items,
            maxWeight: this.maxWeight,
            weight: this.weight
        };
    }
}