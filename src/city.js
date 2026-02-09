import * as config from '../config/index.js'

const {
    cityMap,
    insideMap,
    cityToWorld,
    monsters,
    shipNpc,
    fbNpc
} = config;

export default class City {
    constructor() {
        // 位置信息
        this._city = "威尼斯";         // 当前所在城市名称
        this._position = "酒馆";         // 当前所在地址名称
        this._coordinates = null; // 地图网格坐标
        // 怪物缓存
        this.monsterCache = {}; // 缓存怪物群
        this.cacheExpirations = {}; // 缓存过期时间
    }

    resetCity() {
        this._city = "威尼斯";
        this._position = "福利院";
        this._coordinates = null;
    }

    get coordinates() {
        if (this._coordinates) {
            return this._coordinates
        }
        const arr = cityMap[this._city]      // 当前所在城市名称
        const position = this.position;
        let x, y;
        arr.some((item, i) => {
            return item.some((p, j) => {
                if (p === position) {
                    x = j;
                    y = i;
                    return true;
                }
            })
        })
        return {x, y}
    }

    set coordinates(value) {
        this._coordinates = value
    }

    get position() {
        return this._position;
    }

    set position(value) {
        this._position = value;
    }

    getPositionByCity(l, city) {
        // 先把城市名从l中移除
        let locationName = l;
        if (l.startsWith(city)) {
            locationName = l.substring(city.length);
        }

        // 获取当前城市的insideMap配置
        const cityConfig = insideMap[city];
        if (!cityConfig) {
            return;
        }

        const {w, n} = cityConfig;

        // 如果没有w或n配置，则不修改position
        if (!w && !n) {
            return;
        }

        // 创建一个包含所有可能匹配项的数组
        let candidates = [...(n || [])]; // 添加所有n中的元素
        Object.keys(w || {}).forEach(key => candidates.push(key)); // 添加w中的所有键

        // 查找locationName中最匹配candidates中任意一项的部分
        let bestMatch = null;

        for (const candidate of candidates) {
            // 如果locationName包含candidate，则认为这是一个好的匹配
            if (locationName === candidate) {
                bestMatch = candidate;
                break;
            }
        }

        if (bestMatch) {
            return bestMatch
        }
        //如果有多个匹配，选择最后一个匹配，如：北城门外的矿山。选择矿山
        let matches = [];
        for (const candidate of candidates) {
            // 如果locationName包含candidate，则认为这是一个好的匹配
            if (locationName.includes(candidate)) {
                matches.push(candidate);
            }
        }

        if (matches.length > 0) {
            bestMatch = matches[matches.length - 1];
        }
        // 只有找到匹配项时才更新position
        return bestMatch
    }

    getCityByName(name) {
        let res = null
        Object.keys(insideMap).some(city => {
            if (name.startsWith(city)) {
                res = city
                return true
            }
        })
        if (res) {
            return res
        }

        Object.keys(insideMap).some(city => {
            if (name.includes(city)) {
                res = city
                return true
            }
        })
        return res
    }

    moveCityAndLocation(name) {
        const city = this.getCityByName(name)
        if (city) {
            this.moveTo(city)
            this.moveLocation(name)
        }
    }

    // 传"威尼斯福利院"，找到"福利院"三个字，根据config/insideMap.json和this._city把position换成"福利院"
    moveLocation(l) {
        const position = this.getPositionByCity(l, this._city);
        if (position) {
            this.moveToPosition(position);
        }
    }

    move(dir) {
        let {x, y} = this.coordinates
        switch (dir) {
            case "东":
                x++;
                break;
            case "南":
                y++;
                break;
            case "西":
                x--;
                break;
            case "北":
                y--;
                break;
        }
        this._coordinates = {x, y}
        this._position = cityMap[this._city][y][x]
    }

    // 位置操作方法，如跳到威尼斯酒馆，传酒馆
    moveToPosition(position) {
        this._position = position;
        this._coordinates = null;
    }

    // 位置操作方法
    moveTo(city) {
        this._city = city;
        this._position = "码头";
        this._coordinates = null;
    }


    getInsideMap() {
        return insideMap[this._city].n
    }

    getDirs() {
        const arr = cityMap[this._city]
        const {x, y} = this.coordinates
        const obj = {
            东: arr[y]?.[x + 1],
            南: arr[y + 1]?.[x],
            西: arr[y]?.[x - 1],
            北: arr[y - 1]?.[x],
        }
        return Object.keys(obj).filter(v => obj[v]).map(v => {
            return {
                value: v,
                label: obj[v]
            }
        })
    }

    /**
     * 生成怪物缓存的键名
     * @returns {string} 缓存键名
     */
    getMonsterCacheKey() {
        const coordinatesStr = this._coordinates ? `${this._coordinates.x},${this._coordinates.y}` : 'null';
        return `${this._city}-${this._position}-${coordinatesStr}`;
    }

    /**
     * 获取当前位置的怪物缓存
     * @param {Play} play - 玩家对象
     * @returns {Array|null} 怪物数组或null
     */
    getMonsterCache(play) {
        const cacheKey = this.getMonsterCacheKey();
        const cache = this.monsterCache[cacheKey];
        const expiration = this.cacheExpirations[cacheKey];

        // 如果缓存存在且未过期，直接返回
        if (cache && expiration && Date.now() < expiration) {
            return cache.monsters;
        }

        // 缓存不存在或已过期，清除旧缓存并重新生成
        delete this.monsterCache[cacheKey];
        delete this.cacheExpirations[cacheKey];
        return this.generateMonsterCache(play);
    }

    /**
     * 生成新的怪物缓存
     * @param {Play} play - 玩家对象
     * @returns {Array} 新生成的怪物数组
     */
    generateMonsterCache(play) {
        const cacheKey = this.getMonsterCacheKey();

        // 获取当前位置的怪物列表
        let monsterList = [];

        // 根据不同的地图类型从不同的配置文件中获取怪物数据
        if (shipNpc[this._city] && shipNpc[this._city][this._position]) {
            // 船副本怪物
            monsterList = shipNpc[this._city][this._position];
        } else if (fbNpc[this._city] && fbNpc[this._city][this._position]) {
            // 普通副本怪物
            monsterList = fbNpc[this._city][this._position];
        } else if (monsters[this._city] && monsters[this._city][this._position]) {
            // 普通地图怪物
            monsterList = monsters[this._city][this._position];
        }

        // 过滤出可战斗的怪物类型
        let availableMonsterTypes = [];
        if (shipNpc[this._city] && shipNpc[this._city][this._position]) {
            // 船副本怪物类型
            availableMonsterTypes = [45, 55];
        } else if (fbNpc[this._city] && fbNpc[this._city][this._position]) {
            // 普通副本怪物类型
            availableMonsterTypes = [6, 50];
        } else {
            // 普通地图怪物类型
            availableMonsterTypes = [3, 4, 5];
        }

        const availableMonsters = monsterList.filter(monster =>
            availableMonsterTypes.includes(monster.type)
        );

        // 如果没有可用怪物，返回空数组
        if (availableMonsters.length === 0) {
            const cacheData = {
                monsters: [],
                timestamp: Date.now()
            };
            this.monsterCache[cacheKey] = cacheData;
            this.cacheExpirations[cacheKey] = Date.now() + 5 * 60 * 1000; // 5分钟后过期
            return [];
        }

        // 随机选择1-3种怪物类型
        const selectedTypes = [];
        const typesToSelect = Math.min(availableMonsters.length, Math.floor(Math.random() * 3) + 1);

        // 随机打乱并选择指定数量的怪物类型
        const shuffled = [...availableMonsters].sort(() => 0.5 - Math.random());
        for (let i = 0; i < typesToSelect && i < shuffled.length; i++) {
            // 避免重复添加同名怪物
            if (!selectedTypes.some(m => m.name === shuffled[i].name)) {
                selectedTypes.push(shuffled[i]);
            }
        }

        // 总共生成3-5个怪物实例
        const totalMonsters = Math.floor(Math.random() * 3) + 3; // 3-5个
        const generatedMonsters = [];

        // 分配怪物数量给选中的类型
        let remaining = totalMonsters;
        for (let i = 0; i < selectedTypes.length; i++) {
            // 为当前类型分配怪物数量，确保至少1个
            const maxAllocatable = remaining - (selectedTypes.length - i - 1); // 为后续类型保留至少1个
            const count = i === selectedTypes.length - 1 ? remaining : Math.floor(Math.random() * maxAllocatable) + 1;

            for (let j = 0; j < count; j++) {
                // 创建怪物副本并调整等级
                const baseMonster = {...selectedTypes[i]};
                let newLevel = baseMonster.level;

                // 在现有等级基础上加减20%随机变化，但限制在±10范围内，且在1-210之间
                if (newLevel) {
                    // 计算20%的变化值
                    const percentChange = Math.floor(newLevel * 0.2);
                    // 限制在±10范围内
                    const maxChange = Math.min(percentChange, 10);
                    // 生成随机变化值
                    const change = Math.floor(Math.random() * (maxChange * 2 + 1)) - maxChange;
                    // 应用变化并限制在1-210范围内
                    newLevel = Math.max(1, Math.min(210, newLevel + change));
                }

                generatedMonsters.push({
                    ...baseMonster,
                    level: newLevel,
                    id: `${baseMonster.name}-${Date.now()}-${Math.random()}` // 添加唯一ID
                });
            }

            remaining -= count;
        }

        // 存储到缓存中，设置5分钟后过期
        const cacheData = {
            monsters: generatedMonsters,
            timestamp: Date.now()
        };
        this.monsterCache[cacheKey] = cacheData;
        this.cacheExpirations[cacheKey] = Date.now() + 5 * 60 * 1000; // 5分钟后过期

        return generatedMonsters;
    }

    /**
     * 从缓存中移除被击败的怪物
     * @param {string} monsterId - 被击败的怪物ID
     */
    removeDefeatedMonster(monsterId) {
        const cacheKey = this.getMonsterCacheKey();
        const cache = this.monsterCache[cacheKey];

        if (cache) {
            // 过滤掉被击败的怪物
            cache.monsters = cache.monsters.filter(monster => monster.id !== monsterId);
            cache.timestamp = Date.now(); // 更新时间戳

            // 注意：即使没有剩余怪物，也不清除缓存，等待自然过期
            // 只更新时间戳以确保缓存不会被误认为已过期
        }
    }

    /**
     * 清除当前位置的怪物缓存
     */
    clearMonsterCache() {
        const cacheKey = this.getMonsterCacheKey();
        delete this.monsterCache[cacheKey];
        delete this.cacheExpirations[cacheKey];
    }

    // 状态获取方法
    /** 获取完整角色状态 */
    getStatus() {
        const world = cityToWorld[this._city]
        return {
            city: this._city,
            position: this._position,
            coordinates: this._coordinates,
            world,
        };
    }
}