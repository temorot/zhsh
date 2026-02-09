class Gang {
    constructor(database = null) {
        this.db = database;
        // 帮会信息
        this.id = null;
        this.name = '';
        this.level = 1;
        this.fund = 0;
        this.notice = '';
        this.maxMembers = 50;
        // 用户在帮会中的信息
        this.role = ''; // leader, elder, member
        this.contribution = 0;
    }

    /**
     * 初始化帮会数据
     * @param {number} userId - 用户ID
     * @returns {boolean} 是否初始化成功
     */
    init(userId) {
        if (!this.db) return false;

        const gangInfo = this.db.getUserGang(userId);
        if (gangInfo) {
            this.id = gangInfo.id;
            this.name = gangInfo.name;
            this.level = gangInfo.level;
            this.fund = gangInfo.fund;
            this.notice = gangInfo.notice;
            this.maxMembers = gangInfo.max_members;
            this.role = gangInfo.role;
            this.contribution = gangInfo.contribution;
            return true;
        }
        return false;
    }

    /**
     * 创建帮会
     * @param {string} name - 帮会名称
     * @param {number} leaderId - 帮主ID
     * @param {string} leaderName - 帮主名称
     * @returns {object} 创建结果
     */
    create(name, leaderId, leaderName) {
        if (!this.db) {
            return { success: false, tip: '数据库未初始化' };
        }

        // 检查帮会名称是否已存在
        const existingGang = this.db.getGangByName(name);
        if (existingGang) {
            return { success: false, tip: '帮会名称已存在' };
        }

        try {
            const gangInfo = this.db.createGang(name, leaderId, leaderName);
            if (gangInfo) {
                this.id = gangInfo.id;
                this.name = gangInfo.name;
                this.level = gangInfo.level;
                this.fund = gangInfo.fund;
                this.notice = gangInfo.notice;
                this.maxMembers = gangInfo.max_members;
                this.role = 'leader';
                this.contribution = 0;
                return { success: true, tip: '帮会创建成功' };
            } else {
                return { success: false, tip: '帮会创建失败' };
            }
        } catch (error) {
            console.error('创建帮会错误:', error);
            return { success: false, tip: '帮会创建失败：' + error.tip };
        }
    }

    /**
     * 获取帮会列表
     * @returns {Array} 帮会列表
     */
    getGangList() {
        if (!this.db) return [];
        return this.db.getGangList();
    }

    /**
     * 加入帮会
     * @param {number} gangId - 帮会ID
     * @param {number} userId - 用户ID
     * @param {string} username - 用户名
     * @returns {object} 加入结果
     */
    joinGang(gangId, userId, username) {
        if (!this.db) {
            return { success: false, tip: '数据库未初始化' };
        }

        // 检查是否已经有帮会
        const currentGang = this.db.getUserGang(userId);
        if (currentGang) {
            return { success: false, tip: '您已经有帮会了' };
        }

        // 检查帮会是否存在
        const gang = this.db.getGangById(gangId);
        if (!gang) {
            return { success: false, tip: '帮会不存在' };
        }

        // 检查帮会人数是否已满
        const members = this.db.getGangMembers(gangId);
        if (members.length >= gang.max_members) {
            return { success: false, tip: '帮会人数已满' };
        }

        // 添加成员
        const result = this.db.addGangMember(gangId, userId, username);
        if (result) {
            this.id = gang.id;
            this.name = gang.name;
            this.level = gang.level;
            this.fund = gang.fund;
            this.notice = gang.notice;
            this.maxMembers = gang.max_members;
            this.role = 'member';
            this.contribution = 0;
            return { success: true, tip: '成功加入帮会' };
        } else {
            return { success: false, tip: '加入帮会失败' };
        }
    }

    /**
     * 退出帮会
     * @param {number} userId - 用户ID
     * @returns {object} 退出结果
     */
    leaveGang(userId) {
        if (!this.db) {
            return { success: false, tip: '数据库未初始化' };
        }

        if (!this.id) {
            return { success: false, tip: '您没有加入任何帮会' };
        }

        // 检查是否是帮主
        if (this.role === 'leader') {
            // 如果是帮主，则解散帮会
            return this.disbandGang(userId);
        }

        const result = this.db.removeGangMember(this.id, userId);
        if (result) {
            // 清空当前帮会信息
            this.id = null;
            this.name = '';
            this.level = 1;
            this.fund = 0;
            this.notice = '';
            this.maxMembers = 50;
            this.role = '';
            this.contribution = 0;
            return { success: true, tip: '成功退出帮会' };
        } else {
            return { success: false, tip: '退出帮会失败' };
        }
    }

    /**
     * 解散帮会（仅帮主可以操作）
     * @param {number} userId - 帮主ID
     * @returns {object} 解散结果
     */
    disbandGang(userId) {
        if (!this.db) {
            return { success: false, tip: '数据库未初始化' };
        }

        if (!this.id) {
            return { success: false, tip: '您没有加入任何帮会' };
        }

        // 检查是否是帮主
        if (this.role !== 'leader') {
            return { success: false, tip: '只有帮主可以解散帮会' };
        }

        try {
            // 删除帮会所有成员
            const deleteMembersSql = `DELETE FROM gang_members WHERE gang_id = ?`;
            this.db.executeSQL(deleteMembersSql, [this.id], 'run');
            
            // 删除帮会仓库物品
            const deleteStorageSql = `DELETE FROM gang_storage WHERE gang_id = ?`;
            this.db.executeSQL(deleteStorageSql, [this.id], 'run');
            
            // 删除帮会捐献记录
            const deleteDonationsSql = `DELETE FROM gang_donations WHERE gang_id = ?`;
            this.db.executeSQL(deleteDonationsSql, [this.id], 'run');
            
            // 删除帮会本身
            const deleteGangSql = `DELETE FROM gangs WHERE id = ?`;
            this.db.executeSQL(deleteGangSql, [this.id], 'run');

            // 清空当前帮会信息
            this.id = null;
            this.name = '';
            this.level = 1;
            this.fund = 0;
            this.notice = '';
            this.maxMembers = 50;
            this.role = '';
            this.contribution = 0;
            
            return { success: true, tip: '帮会已成功解散' };
        } catch (error) {
            console.error('解散帮会错误:', error);
            return { success: false, tip: '解散帮会失败：' + error.message };
        }
    }

    /**
     * 获取帮会成员列表
     * @returns {Array} 成员列表
     */
    getMembers() {
        if (!this.db || !this.id) return [];
        return this.db.getGangMembers(this.id);
    }

    /**
     * 获取帮会仓库物品列表
     * @returns {Array} 物品列表
     */
    getStorageItems() {
        if (!this.db || !this.id) return [];
        return this.db.getGangStorageItems(this.id);
    }
    
    /**
     * 根据ID获取帮会仓库中的单个物品
     * @param {number} itemId - 物品ID
     * @returns {object|null} 物品信息
     */
    getStorageItemById(itemId) {
        if (!this.db || !this.id) return null;
        return this.db.getGangStorageItemById(itemId, this.id);
    }

    /**
     * 添加物品到帮会仓库
     * @param {string} itemName - 物品名称
     * @param {number} itemLevel - 物品等级
     * @param {object} itemInfo - 物品详细信息
     * @returns {object} 添加结果
     */
    addItemToStorage(itemName, itemLevel, itemInfo = null) {
        if (!this.db || !this.id) {
            return { success: false, tip: '帮会信息未初始化' };
        }

        // 检查权限（只有帮众及以上可以操作）
        if (!this.role) {
            return { success: false, tip: '您没有权限执行此操作' };
        }

        // 将物品信息序列化为JSON字符串存储
        const itemInfoStr = itemInfo ? JSON.stringify(itemInfo) : null;
        
        const result = this.db.addItemToGangStorage(this.id, itemName, itemLevel, itemInfoStr);
        if (result === true) {
            return { success: true, tip: '物品已存入帮会仓库' };
        } else {
            return { success: false, tip: '存入帮会仓库失败' };
        }
    }

    /**
     * 从帮会仓库取出物品
     * @param {number} storageId - 仓库物品ID
     * @returns {object} 取出结果
     */
    removeItemFromStorage(storageId) {
        if (!this.db || !this.id) {
            return { success: false, tip: '帮会信息未初始化' };
        }

        // 检查权限（只有帮众及以上可以操作）
        if (!this.role) {
            return { success: false, tip: '您没有权限执行此操作' };
        }

        const result = this.db.removeItemFromGangStorage(storageId, this.id);
        if (result === true) {
            return { success: true, tip: '物品已从帮会仓库取出' };
        } else {
            return { success: false, tip: '从帮会仓库取出物品失败' };
        }
    }

    /**
     * 捐献资源到帮会
     * @param {number} userId - 用户ID
     * @param {string} username - 用户名
     * @param {string} donationType - 捐献类型 (silver, gold, token)
     * @param {number} amount - 捐献数量
     * @param {number} contribution - 获得的贡献值
     * @returns {object} 捐献结果
     */
    donate(userId, username, donationType, amount, contribution) {
        if (!this.db || !this.id) {
            return { success: false, tip: '帮会信息未初始化' };
        }

        // 检查权限（只有帮众及以上可以操作）
        if (!this.role) {
            return { success: false, tip: '您没有权限执行此操作' };
        }

        const result = this.db.recordGangDonation(
            this.id, 
            userId, 
            username, 
            donationType, 
            amount, 
            contribution
        );

        if (result) {
            // 更新本地贡献值
            this.contribution += contribution;
            return { success: true, tip: `捐献成功，获得${contribution}贡献值` };
        } else {
            return { success: false, tip: '捐献失败' };
        }
    }

    /**
     * 获取帮会捐献记录
     * @param {number} limit - 限制返回的记录数量
     * @returns {Array} 捐献记录列表
     */
    getDonationRecords(limit = 10) {
        if (!this.db || !this.id) return [];
        return this.db.getGangDonations(this.id, limit);
    }

    /**
     * 获取帮会商店物品列表
     * @returns {Array} 商店物品列表
     */
    getShopItems() {
        // 这里应该从配置文件或数据库中获取商店物品列表
        // 暂时返回示例数据
        return [
            {
                id: 1,
                name: '龙泉水',
                level: 1,
                price: 100,
                monthlyLimit: 80,
                image: '/profile/upload/2025/04/13/longquan_20250413201822A001.jpg'
            },
            {
                id: 2,
                name: '灵魂结晶',
                level: 60,
                price: 100,
                monthlyLimit: 50,
                image: ''
            },
            {
                id: 3,
                name: '义薄云天衣（14天）',
                level: 1,
                price: 1500,
                monthlyLimit: 1,
                image: 'fashion_box_14d.png'
            }
        ];
    }

    /**
     * 获取帮会状态信息
     * @returns {object} 帮会状态信息
     */
    getStatus() {
        return {
            id: this.id,
            name: this.name,
            level: this.level,
            fund: this.fund,
            notice: this.notice,
            maxMembers: this.maxMembers,
            role: this.role,
            contribution: this.contribution
        };
    }
}

export default Gang;