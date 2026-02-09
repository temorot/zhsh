import * as config from '../config/index.js'

export default class Trial {
    constructor(city, task, play) {
        this.city = city;
        this.task = task;
        this.play = play;
        this.trialData = {}; // 存储副本进度数据，使用对象替代Map
    }

    levelTrial() {
        const trialConfig = config.trial.find(i => i.name === this.city._city);
        if (trialConfig) {
            // 清除任务标记，使用对象替代Set
            delete this.task.acceptedTasks[trialConfig.index];
            // 恢复进入副本前的位置
            this.city.moveCityAndLocation(trialConfig.receiveLocation);
        }
        // 清除副本数据
        delete this.trialData[this.play.id];
    }

    enterTrial(name) {
        const trialConfig = config.trial.find(i => i.name === name);
        if (trialConfig) {
            // 添加等级校验
            // 设置副本位置信息
            this.city._city = name;

            this.city._position = trialConfig.submitLocation;
            this.city._coordinates = null;
            // 初始化副本数据，使用对象替代Map
            this.trialData[this.play.id] = {
                name: name,
                startTime: Date.now(),
                targets: this.initializeTargets(trialConfig.target),
                finished: false
            };
            // 标记任务为已接受，使用对象替代Set
            if (trialConfig.index !== undefined) {
                this.task.acceptedTasks[trialConfig.index] = true;
            }
        }
    }

    // 初始化副本目标
    initializeTargets(target) {
        const targets = {};

        // 初始化怪物目标
        if (target.monsters) {
            target.monsters.forEach(monster => {
                targets[`monster_${monster.name}`] = {
                    type: 'monster',
                    name: monster.name,
                    current: 0,
                    required: monster.quantity
                };
            });
        }

        // 初始化物品目标
        if (target.items) {
            target.items.forEach(item => {
                targets[`item_${item.name}`] = {
                    type: 'item',
                    name: item.name,
                    current: 0,
                    required: item.quantity
                };
            });
        }

        return targets;
    }

    // 获取玩家的副本数据
    getPlayerTrialData() {
        return this.trialData[this.play.id];
    }

    // 获取副本配置信息
    getTrialConfig(name) {
        return config.trial.find(i => i.name === name);
    }

    // 是否在副本中
    isInTrial() {
        const trialNames = config.trial.map(t => t.name);
        return trialNames.includes(this.city._city);
    }

    // 获取剩余时间（秒）
    getRemainingTime() {
        const trialInfo = this.trialData[this.play.id];
        if (!trialInfo) return 0;

        const trialConfig = this.getTrialConfig(trialInfo.name);
        if (!trialConfig || !trialConfig.timeLimit) return 0;

        // 处理时间限制格式，例如 "50分钟"
        const timeLimitMinutes = parseInt(trialConfig.timeLimit);
        const elapsedMs = Date.now() - trialInfo.startTime;
        const remainingMs = timeLimitMinutes * 60 * 1000 - elapsedMs;

        return Math.max(0, Math.floor(remainingMs / 1000));
    }

    // 检查副本是否超时
    isTrialTimeout() {
        return this.getRemainingTime() <= 0;
    }

}