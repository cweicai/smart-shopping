/**
 * ============================================
 * Smart Shopping List - 智能购物清单
 * 完整单页应用(SPA) JavaScript 代码
 * ============================================
 */

// ============================================
// 1. 数据存储模块 (Store)
// ============================================
const Store = (() => {
  const PREFIX = 'ssl_';

  return {
    /**
     * 获取存储数据
     * @param {string} key - 键名
     * @returns {*} 解析后的数据，不存在返回null
     */
    get(key) {
      try {
        const raw = localStorage.getItem(PREFIX + key);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        console.error('Store.get 错误:', e);
        return null;
      }
    },

    /**
     * 存储数据
     * @param {string} key - 键名
     * @param {*} value - 要存储的值
     */
    set(key, value) {
      try {
        localStorage.setItem(PREFIX + key, JSON.stringify(value));
      } catch (e) {
        console.error('Store.set 错误:', e);
      }
    },

    /**
     * 删除指定键
     * @param {string} key - 键名
     */
    remove(key) {
      try {
        localStorage.removeItem(PREFIX + key);
      } catch (e) {
        console.error('Store.remove 错误:', e);
      }
    },

    /**
     * 清空所有应用数据
     */
    clear() {
      try {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith(PREFIX)) {
            keys.push(k);
          }
        }
        keys.forEach(k => localStorage.removeItem(k));
      } catch (e) {
        console.error('Store.clear 错误:', e);
      }
    }
  };
})();


// ============================================
// 2. 路由模块 (Router)
// ============================================
const Router = (() => {
  let routes = [];
  let currentRoute = null;

  return {
    /**
     * 初始化路由
     */
    init() {
      // 监听hash变化
      window.addEventListener('hashchange', () => this.handleRoute());
      // 初始加载
      this.handleRoute();
    },

    /**
     * 注册路由表
     * @param {Array} routeList - 路由列表
     */
    register(routeList) {
      routes = routeList;
    },

    /**
     * 处理路由跳转
     */
    handleRoute() {
      const hash = window.location.hash || '#/';
      let matched = null;
      let params = {};

      // 精确匹配
      for (const route of routes) {
        if (hash === route.path) {
          matched = route;
          break;
        }
        // 带参数的路由匹配，如 #/dish/:id
        const routeParts = route.path.split('/');
        const hashParts = hash.split('/');
        if (routeParts.length === hashParts.length) {
          let isMatch = true;
          for (let i = 0; i < routeParts.length; i++) {
            if (routeParts[i].startsWith(':')) {
              const paramName = routeParts[i].slice(1);
              params[paramName] = hashParts[i];
            } else if (routeParts[i] !== hashParts[i]) {
              isMatch = false;
              break;
            }
          }
          if (isMatch) {
            matched = route;
            break;
          }
        }
      }

      if (matched) {
        // 页面切换动画
        const app = document.getElementById('app');
        if (currentRoute && currentRoute !== matched) {
          app.classList.add('page-exit');
          setTimeout(() => {
            app.classList.remove('page-exit');
            matched.handler(params);
            app.classList.add('page-enter');
            setTimeout(() => app.classList.remove('page-enter'), 300);
          }, 200);
        } else {
          matched.handler(params);
        }
        currentRoute = matched;
      } else {
        // 未匹配路由，跳转首页
        window.location.hash = '#/';
      }
    },

    /**
     * 导航到指定路由
     * @param {string} path - 路由路径
     */
    navigate(path) {
      window.location.hash = path;
    },

    /**
     * 获取当前路由路径
     * @returns {string}
     */
    getCurrentPath() {
      return window.location.hash || '#/';
    }
  };
})();


// ============================================
// 3. 状态管理模块 (State)
// ============================================
const State = (() => {
  // 内部状态
  let _state = {
    currentUser: null,         // 用户信息
    currentList: null,         // 当前购物清单
    allLists: [],              // 所有清单列表
    history: [],               // 历史记录
    settings: {                // 设置
      darkMode: false,
      soundEnabled: true
    },
    selectedIngredients: [],   // 当前选中的食材临时列表
    ingredientsData: [],       // 食材数据（从JSON加载）
    dishesData: [],            // 菜品数据（从JSON加载）
    // 菜品详情页临时状态
    dishDetailServings: 2,     // 当前菜品详情页的人数
    dishDetailModified: {}     // 修改过的食材数量 { ingredientId: newQty }
  };

  // 监听器列表
  const _listeners = {};

  return {
    /**
     * 获取状态
     * @param {string} key - 状态键名
     * @returns {*}
     */
    get(key) {
      return key ? _state[key] : { ..._state };
    },

    /**
     * 设置状态并自动持久化
     * @param {string} key - 状态键名
     * @param {*} value - 新值
     */
    set(key, value) {
      const oldValue = _state[key];
      _state[key] = value;

      // 自动持久化到Store
      const persistKeys = ['currentUser', 'currentList', 'allLists', 'history', 'settings'];
      if (persistKeys.includes(key)) {
        Store.set(key, value);
      }

      // 通知监听器
      if (_listeners[key]) {
        _listeners[key].forEach(fn => fn(value, oldValue));
      }
    },

    /**
     * 批量更新状态
     * @param {Object} updates - 键值对
     */
    batchUpdate(updates) {
      Object.entries(updates).forEach(([key, value]) => {
        this.set(key, value);
      });
    },

    /**
     * 注册状态变更监听器
     * @param {string} key - 状态键名
     * @param {Function} callback - 回调函数
     */
    on(key, callback) {
      if (!_listeners[key]) {
        _listeners[key] = [];
      }
      _listeners[key].push(callback);
    },

    /**
     * 从localStorage恢复状态
     */
    restore() {
      const persistKeys = ['currentUser', 'currentList', 'allLists', 'history', 'settings'];
      persistKeys.forEach(key => {
        const saved = Store.get(key);
        if (saved !== null) {
          _state[key] = saved;
        }
      });
    },

    /**
     * 重置所有状态
     */
    reset() {
      _state.currentUser = null;
      _state.currentList = null;
      _state.allLists = [];
      _state.history = [];
      _state.settings = { darkMode: false, soundEnabled: true };
      _state.selectedIngredients = [];
      _state.dishDetailServings = 2;
      _state.dishDetailModified = {};
      Store.clear();
    }
  };
})();


// ============================================
// 4. 工具函数模块 (Utils)
// ============================================
const Utils = (() => {
  return {
    /**
     * 生成唯一ID
     * @returns {string}
     */
    generateId() {
      return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
    },

    /**
     * 格式化日期
     * @param {Date|string} date - 日期对象或字符串
     * @param {string} format - 格式类型 'full'|'date'|'time'|'relative'
     * @returns {string}
     */
    formatDate(date, format = 'full') {
      const d = date instanceof Date ? date : new Date(date);
      if (isNaN(d.getTime())) return '';

      const year = d.getFullYear();
      const month = d.getMonth() + 1;
      const day = d.getDate();
      const hours = d.getHours().toString().padStart(2, '0');
      const minutes = d.getMinutes().toString().padStart(2, '0');

      switch (format) {
        case 'full':
          return `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')} ${hours}:${minutes}`;
        case 'date':
          return `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
        case 'time':
          return `${hours}:${minutes}`;
        case 'relative': {
          const now = new Date();
          const diff = now - d;
          const minutes = Math.floor(diff / 60000);
          const hours = Math.floor(diff / 3600000);
          const days = Math.floor(diff / 86400000);
          if (minutes < 1) return '刚刚';
          if (minutes < 60) return `${minutes}分钟前`;
          if (hours < 24) return `${hours}小时前`;
          if (days < 30) return `${days}天前`;
          return `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
        }
        default:
          return `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
      }
    },

    /**
     * 获取当前季节信息
     * @returns {Object} { month, seasonName, seasonTag, recommendation }
     */
    getSeasonInfo() {
      const now = new Date();
      const month = now.getMonth() + 1;
      let seasonName = '';
      let seasonTag = '';
      let recommendation = '';

      const monthNames = ['', '一月', '二月', '三月', '四月', '五月', '六月',
        '七月', '八月', '九月', '十月', '十一月', '十二月'];

      if ([3, 4, 5].includes(month)) {
        seasonName = '春季';
        seasonTag = `${monthNames[month]}·春日时鲜`;
        recommendation = '春暖花开，正是品尝春笋、荠菜、香椿的好时节';
      } else if ([6, 7, 8].includes(month)) {
        seasonName = '夏季';
        seasonTag = `${monthNames[month]}·夏日清凉`;
        recommendation = '炎炎夏日，来点黄瓜、苦瓜、丝瓜消消暑';
      } else if ([9, 10, 11].includes(month)) {
        seasonName = '秋季';
        seasonTag = `${monthNames[month]}·秋日丰收`;
        recommendation = '秋高气爽，莲藕、南瓜、螃蟹正当季';
      } else {
        seasonName = '冬季';
        seasonTag = `${monthNames[month]}·冬日暖食`;
        recommendation = '寒冬腊月，萝卜、白菜、羊肉暖身又暖心';
      }

      return { month, seasonName, seasonTag, recommendation };
    },

    /**
     * 获取当季食材
     * @param {Array} ingredients - 全部食材列表
     * @returns {Array} 当季食材
     */
    getCurrentSeasonIngredients(ingredients) {
      const { month } = this.getSeasonInfo();
      return ingredients.filter(item => item.season && item.season.includes(month));
    },

    /**
     * 智能算量引擎
     * @param {Object} dish - 菜品对象
     * @param {number} servings - 用餐人数
     * @param {Object} modifiedQuantities - 手动修改的食材数量 { ingredientId: qty }
     * @returns {Object} { servings, warnings, ingredients }
     */
    calculateServings(dish, servings, modifiedQuantities = {}) {
      if (!dish || !dish.ingredients) {
        return { servings, warnings: [], ingredients: [] };
      }

      const ingredients = dish.ingredients.map(ing => {
        // 如果该食材被手动修改过，使用修改后的值
        if (modifiedQuantities[ing.ingredientId] !== undefined) {
          return {
            ...ing,
            totalQty: modifiedQuantities[ing.ingredientId],
            isModified: true
          };
        }
        // 否则按人均标准量 * 人数计算
        return {
          ...ing,
          totalQty: Math.round(ing.perPersonQty * servings * 100) / 100,
          isModified: false
        };
      });

      const warnings = [];

      // 检查是否有手动修改的食材，反算适合人数
      const modifiedIngs = ingredients.filter(i => i.isModified);
      if (modifiedIngs.length > 0) {
        // 计算每种修改过的食材对应的适合人数
        const servingEstimates = modifiedIngs.map(ing => {
          const est = ing.perPersonQty > 0 ? ing.totalQty / ing.perPersonQty : Infinity;
          return {
            name: ing.name,
            estimated: Math.round(est * 10) / 10,
            perPerson: ing.perPersonQty,
            current: ing.totalQty
          };
        });

        // 取最小值作为适合人数
        const validEstimates = servingEstimates.filter(e => e.estimated !== Infinity);
        if (validEstimates.length > 0) {
          const minServing = Math.min(...validEstimates.map(e => e.estimated));
          const roundedServing = Math.round(minServing);

          warnings.push(`当前食材量约够${roundedServing}人食用`);

          // 检查是否有食材偏少
          servingEstimates.forEach(est => {
            if (est.estimated !== Infinity && est.estimated < servings) {
              const needed = Math.round(est.perPerson * servings * 100) / 100;
              warnings.push(`${est.name}偏少，建议增加至${needed}${dish.ingredients.find(i => i.name === est.name)?.unit || ''}可满足${servings}人`);
            }
          });
        }
      }

      return { servings, warnings, ingredients };
    },

    /**
     * 防抖函数
     * @param {Function} fn - 要防抖的函数
     * @param {number} delay - 延迟毫秒数
     * @returns {Function}
     */
    debounce(fn, delay = 300) {
      let timer = null;
      return function (...args) {
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => {
          fn.apply(this, args);
        }, delay);
      };
    },

    /**
     * 显示提示消息
     * @param {string} message - 提示内容
     * @param {string} type - 类型 'success'|'error'|'info'|'warning'
     */
    showToast(message, type = 'info') {
      Components.renderToast(message, type);
    }
  };
})();


// ============================================
// 5. 页面渲染模块 (Pages)
// ============================================
const Pages = (() => {

  // ---------- 5.1 LoginPage ----------
  const LoginPage = {
    render() {
      const app = document.getElementById('app');
      app.innerHTML = `
        <div class="login-page">
          <div class="login-card">
            <span class="login-logo">🛒</span>
            <h1 class="login-title">智能购物清单</h1>
            <p class="login-desc">轻松管理你的采购清单<br>让每一次购物都井井有条</p>
            <button class="login-btn btn-wechat" data-action="wechat-login">
              <span>💬</span> 微信一键登录
            </button>
            <button class="login-btn btn-phone" data-action="phone-login">
              <span>📱</span> 手机号登录
            </button>
            <div class="login-divider">或</div>
            <span class="guest-link" data-action="guest-login">游客模式体验 →</span>
          </div>
        </div>
      `;
    },

    /**
     * 模拟微信登录
     */
    wechatLogin() {
      // 模拟授权过程
      const nicknames = ['微信用户', '小明', '吃货达人', '美食家', '厨房新手', '采购小能手'];
      const avatarEmojis = ['😀', '😎', '🧑‍🍳', '👩‍🍳', '🥳', '🤩'];
      const idx = Math.floor(Math.random() * nicknames.length);

      const user = {
        id: Utils.generateId(),
        nickname: nicknames[idx],
        avatar: avatarEmojis[idx],
        loginType: 'wechat',
        loginTime: new Date().toISOString()
      };

      State.set('currentUser', user);
      Utils.showToast('登录成功', 'success');
      Router.navigate('#/');
    },

    /**
     * 显示手机号登录弹窗
     */
    showPhoneLoginModal() {
      Components.renderModal({
        title: '手机号登录',
        content: `
          <div style="padding: 8px 0;">
            <div style="margin-bottom: 16px;">
              <label style="font-size: 13px; color: var(--color-text-secondary); display: block; margin-bottom: 6px;">手机号</label>
              <input type="tel" id="phone-input" placeholder="请输入手机号" maxlength="11"
                style="width: 100%; height: 44px; padding: 0 12px; border: 1px solid var(--color-border); border-radius: 10px; font-size: 15px; background: var(--color-bg-tertiary); color: var(--color-text-primary);" />
            </div>
            <div>
              <label style="font-size: 13px; color: var(--color-text-secondary); display: block; margin-bottom: 6px;">验证码</label>
              <div style="display: flex; gap: 8px;">
                <input type="text" id="code-input" placeholder="请输入验证码" maxlength="6"
                  style="flex: 1; height: 44px; padding: 0 12px; border: 1px solid var(--color-border); border-radius: 10px; font-size: 15px; background: var(--color-bg-tertiary); color: var(--color-text-primary);" />
                <button id="send-code-btn" class="btn-secondary btn-sm" style="white-space: nowrap;">发送验证码</button>
              </div>
            </div>
            <p style="font-size: 11px; color: var(--color-text-tertiary); margin-top: 8px;">提示：验证码固定为 123456</p>
          </div>
        `,
        confirmText: '登录',
        onConfirm: () => {
          const phone = document.getElementById('phone-input')?.value?.trim();
          const code = document.getElementById('code-input')?.value?.trim();

          if (!phone || phone.length !== 11) {
            Utils.showToast('请输入正确的手机号', 'error');
            return false; // 阻止关闭
          }
          if (code !== '123456') {
            Utils.showToast('验证码错误', 'error');
            return false;
          }

          const user = {
            id: Utils.generateId(),
            nickname: phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2'),
            avatar: '📱',
            phone: phone,
            loginType: 'phone',
            loginTime: new Date().toISOString()
          };

          State.set('currentUser', user);
          Utils.showToast('登录成功', 'success');
          Router.navigate('#/');
          return true;
        }
      });
    },

    /**
     * 游客模式登录
     */
    guestLogin() {
      const user = {
        id: Utils.generateId(),
        nickname: '游客',
        avatar: '👤',
        loginType: 'guest',
        loginTime: new Date().toISOString()
      };

      State.set('currentUser', user);
      Utils.showToast('已进入游客模式', 'info');
      Router.navigate('#/');
    }
  };

  // ---------- 5.2 HomePage ----------
  const HomePage = {
    /** 当前展开的分类 */
    expandedCategory: null,
    /** 搜索关键词 */
    searchKeyword: '',

    render() {
      const user = State.get('currentUser') || {};
      const seasonInfo = Utils.getSeasonInfo();
      const allIngredients = State.get('ingredientsData') || [];
      const selectedIngredients = State.get('selectedIngredients') || [];
      const selectedCount = selectedIngredients.length;

      // 获取当季食材
      const seasonIngredients = Utils.getCurrentSeasonIngredients(allIngredients).slice(0, 20);

      // 获取分类列表
      const categories = this.getCategories(allIngredients);

      // 搜索过滤
      let filteredIngredients = allIngredients;
      if (this.searchKeyword) {
        const kw = this.searchKeyword.toLowerCase();
        filteredIngredients = allIngredients.filter(i =>
          i.name.toLowerCase().includes(kw) || i.categoryName.includes(kw)
        );
      }

      // 当前分类的食材
      const categoryIngredients = this.expandedCategory
        ? filteredIngredients.filter(i => i.category === this.expandedCategory)
        : [];

      const app = document.getElementById('app');
      app.innerHTML = `
        <div class="page active" id="page-home">
          <!-- 顶部问候 -->
          <div class="home-greeting">
            <div class="greeting-text">
              <span class="greeting-name">${user.nickname || '你好'}</span>，今天买什么？
            </div>
            <div class="greeting-sub">${seasonInfo.recommendation}</div>
            <div class="season-tag">🌿 ${seasonInfo.seasonTag}</div>
          </div>

          <!-- 搜索框 -->
          <div style="padding: 0 var(--spacing-lg); margin-bottom: 16px;">
            <div class="search-bar">
              <span class="search-icon">🔍</span>
              <input class="search-input" type="text" placeholder="搜索食材..." value="${this.searchKeyword}" data-action="home-search" />
              ${this.searchKeyword ? '<span class="search-clear visible" data-action="home-search-clear">✕</span>' : '<span class="search-clear"></span>'}
            </div>
          </div>

          ${this.searchKeyword ? `
            <!-- 搜索结果 -->
            <div class="ingredient-list">
              <div class="list-header">
                <span class="section-title">搜索结果 (${filteredIngredients.length})</span>
              </div>
              ${filteredIngredients.length === 0 ? `
                <div class="empty-state">
                  <div class="empty-icon">🔍</div>
                  <div class="empty-title">未找到相关食材</div>
                  <div class="empty-desc">换个关键词试试吧</div>
                </div>
              ` : filteredIngredients.slice(0, 30).map(item => this.renderIngredientItem(item, selectedIngredients)).join('')}
            </div>
          ` : `
            <!-- 当季推荐 -->
            <div class="seasonal-scroll">
              <div class="section-title">🌿 当季推荐</div>
              <div class="scroll-container">
                ${seasonIngredients.map(item => `
                  <div class="seasonal-tag ${selectedIngredients.some(s => s.id === item.id) ? 'selected' : ''}"
                    data-action="add-seasonal-ingredient" data-id="${item.id}">
                    <span class="tag-emoji">${item.icon}</span>
                    ${item.name}
                  </div>
                `).join('')}
              </div>
            </div>

            <!-- 全部分类网格 -->
            <div class="category-grid">
              <div class="section-title">全部分类</div>
              <div class="grid">
                ${categories.map(cat => `
                  <div class="grid-item" data-action="toggle-category" data-category="${cat.key}">
                    <span class="cat-emoji">${cat.icon}</span>
                    <span class="cat-name">${cat.name}</span>
                  </div>
                `).join('')}
              </div>
            </div>

            <!-- 展开的分类食材列表 -->
            ${this.expandedCategory ? `
              <div class="ingredient-list">
                <div class="list-header">
                  <span class="section-title">${categories.find(c => c.key === this.expandedCategory)?.name || ''}</span>
                  <span class="tag tag-primary" data-action="close-category">收起</span>
                </div>
                ${categoryIngredients.map(item => this.renderIngredientItem(item, selectedIngredients)).join('')}
              </div>
            ` : ''}
          `}

          <!-- 底部浮动栏 -->
          ${selectedCount > 0 ? `
            <div class="floating-bar">
              <span class="bar-count">已选 <span class="count-num">${selectedCount}</span> 项</span>
              <span class="bar-btn" data-action="view-list">查看清单 →</span>
            </div>
          ` : ''}
        </div>
        ${Components.renderBottomNav('home')}
      `;
    },

    /**
     * 获取分类列表
     */
    getCategories(ingredients) {
      const catMap = {
        vegetable: { name: '蔬菜类', icon: '🥬', key: 'vegetable' },
        fruit: { name: '水果类', icon: '🍎', key: 'fruit' },
        meat: { name: '肉禽类', icon: '🥩', key: 'meat' },
        seafood: { name: '海鲜水产', icon: '🐟', key: 'seafood' },
        egg_dairy: { name: '蛋奶豆制品', icon: '🥚', key: 'egg_dairy' },
        seasoning: { name: '调料干货', icon: '🧂', key: 'seasoning' },
        grain: { name: '米面粮油', icon: '🍚', key: 'grain' },
        other: { name: '其他', icon: '📦', key: 'other' }
      };
      return Object.values(catMap);
    },

    /**
     * 渲染单个食材项
     */
    renderIngredientItem(item, selectedIngredients) {
      const isSelected = selectedIngredients.some(s => s.id === item.id);
      return `
        <div class="ingredient-item stagger-item">
          <div class="item-checkbox ${isSelected ? 'checked' : ''}"
            data-action="toggle-ingredient" data-id="${item.id}"></div>
          <div class="item-info">
            <div class="item-name">${item.icon} ${item.name}</div>
            <div class="item-unit">单位: ${item.unit}</div>
          </div>
          <div class="item-add-btn" data-action="add-ingredient" data-id="${item.id}">+</div>
        </div>
      `;
    },

    /**
     * 添加食材到选中列表
     */
    addIngredient(ingredientId) {
      const allIngredients = State.get('ingredientsData') || [];
      const ingredient = allIngredients.find(i => i.id === ingredientId);
      if (!ingredient) return;

      const selected = [...(State.get('selectedIngredients') || [])];
      const exists = selected.find(s => s.id === ingredientId);

      if (exists) {
        Utils.showToast(`${ingredient.name} 已在清单中`, 'warning');
        return;
      }

      selected.push({
        ...ingredient,
        quantity: 1,
        addedAt: new Date().toISOString()
      });

      State.set('selectedIngredients', selected);
      Utils.showToast(`已添加 ${ingredient.name}`, 'success');
      this.render();
    },

    /**
     * 切换食材选中状态
     */
    toggleIngredient(ingredientId) {
      const allIngredients = State.get('ingredientsData') || [];
      const ingredient = allIngredients.find(i => i.id === ingredientId);
      if (!ingredient) return;

      let selected = [...(State.get('selectedIngredients') || [])];
      const exists = selected.find(s => s.id === ingredientId);

      if (exists) {
        selected = selected.filter(s => s.id !== ingredientId);
      } else {
        selected.push({
          ...ingredient,
          quantity: 1,
          addedAt: new Date().toISOString()
        });
      }

      State.set('selectedIngredients', selected);
      this.render();
    },

    /**
     * 将选中的食材创建为购物清单
     */
    createListFromSelected() {
      const selected = State.get('selectedIngredients') || [];
      if (selected.length === 0) {
        Utils.showToast('请先选择食材', 'warning');
        return;
      }

      // 创建新清单
      const newList = {
        id: Utils.generateId(),
        name: `购物清单 ${Utils.formatDate(new Date(), 'date')}`,
        createdAt: new Date().toISOString(),
        items: selected.map(s => ({
          id: Utils.generateId(),
          ingredientId: s.id,
          name: s.name,
          icon: s.icon,
          quantity: s.quantity,
          unit: s.unit,
          purchased: false,
          source: '自由添加',
          sourceDish: null
        })),
        completed: false
      };

      const allLists = [...(State.get('allLists') || []), newList];
      State.set('allLists', allLists);
      State.set('currentList', newList);
      State.set('selectedIngredients', []);

      Router.navigate('#/list');
    }
  };

  // ---------- 5.3 DishListPage ----------
  const DishListPage = {
    currentFilter: 'all',
    searchKeyword: '',

    render() {
      const dishes = State.get('dishesData') || [];
      const seasonInfo = Utils.getSeasonInfo();

      // 热门推荐（当季菜品）
      const popularDishes = dishes.filter(d => d.season && d.season.includes(seasonInfo.month)).slice(0, 8);

      // 分类筛选
      const categories = [
        { key: 'all', name: '全部' },
        { key: 'home_cooking', name: '家常菜' },
        { key: 'hard_dish', name: '硬菜' },
        { key: 'quick_dish', name: '快手菜' },
        { key: 'soup', name: '汤羹' },
        { key: 'vegetarian', name: '素菜' },
        { key: 'seafood_dish', name: '海鲜' }
      ];

      // 过滤菜品
      let filteredDishes = dishes;
      if (this.currentFilter !== 'all') {
        filteredDishes = filteredDishes.filter(d => d.category === this.currentFilter);
      }
      if (this.searchKeyword) {
        const kw = this.searchKeyword.toLowerCase();
        filteredDishes = filteredDishes.filter(d =>
          d.name.toLowerCase().includes(kw) || (d.description && d.description.includes(kw))
        );
      }

      const app = document.getElementById('app');
      app.innerHTML = `
        <div class="page active dishes-page">
          <div class="page-header">
            <div class="page-title">🍳 菜品推荐</div>
            <div class="page-subtitle">选择菜品，自动生成购物清单</div>
          </div>
          <div class="page-content">
            <!-- 搜索框 -->
            <div class="search-bar" style="margin-bottom: 16px;">
              <span class="search-icon">🔍</span>
              <input class="search-input" type="text" placeholder="搜索菜品..." value="${this.searchKeyword}" data-action="dish-search" />
              ${this.searchKeyword ? '<span class="search-clear visible" data-action="dish-search-clear">✕</span>' : '<span class="search-clear"></span>'}
            </div>

            <!-- 分类筛选 -->
            <div class="category-filter">
              <div class="filter-scroll">
                ${categories.map(cat => `
                  <span class="filter-tag ${this.currentFilter === cat.key ? 'active' : ''}"
                    data-action="filter-dish" data-category="${cat.key}">${cat.name}</span>
                `).join('')}
              </div>
            </div>

            ${!this.searchKeyword && this.currentFilter === 'all' ? `
              <!-- 热门推荐 -->
              <div class="popular-section">
                <div class="section-title">🔥 当季热门</div>
                <div class="popular-scroll">
                  ${popularDishes.map(dish => `
                    <div class="popular-card" data-action="view-dish" data-id="${dish.id}">
                      <div class="popular-img">${dish.coverEmoji}</div>
                      <div class="popular-info">
                        <div class="popular-name">${dish.name}</div>
                        <div class="popular-desc">${dish.difficulty} · ${dish.cookTime}分钟</div>
                      </div>
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            <!-- 菜品列表 -->
            <div>
              ${filteredDishes.length === 0 ? `
                <div class="empty-state">
                  <div class="empty-icon">🍽️</div>
                  <div class="empty-title">暂无匹配菜品</div>
                  <div class="empty-desc">换个关键词或分类试试</div>
                </div>
              ` : filteredDishes.map(dish => `
                <div class="dish-card stagger-item" data-action="view-dish" data-id="${dish.id}">
                  <div class="dish-icon">${dish.coverEmoji}</div>
                  <div class="dish-info">
                    <div class="dish-name">${dish.name}</div>
                    <div class="dish-meta">
                      <span class="meta-item">
                        <span class="tag ${dish.difficulty === '简单' ? 'tag-success' : dish.difficulty === '中等' ? 'tag-warning' : 'tag-danger'}">${dish.difficulty}</span>
                      </span>
                      <span class="meta-item">⏱ ${dish.cookTime}分钟</span>
                    </div>
                  </div>
                  <div class="dish-price">¥${dish.avgCostPerPerson}/人</div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
        ${Components.renderBottomNav('dishes')}
      `;
    }
  };

  // ---------- 5.4 DishDetailPage ----------
  const DishDetailPage = {
    /**
     * 渲染菜品详情页
     * @param {string} dishId - 菜品ID
     */
    render(dishId) {
      const dishes = State.get('dishesData') || [];
      const dish = dishes.find(d => d.id === dishId);

      if (!dish) {
        const app = document.getElementById('app');
        app.innerHTML = `
          <div class="page active">
            <div class="empty-state">
              <div class="empty-icon">😕</div>
              <div class="empty-title">菜品未找到</div>
              <div class="empty-desc">该菜品可能已被移除</div>
              <button class="btn-primary empty-action" data-action="go-dishes">返回菜品列表</button>
            </div>
          </div>
        `;
        return;
      }

      const servings = State.get('dishDetailServings') || 2;
      const modified = State.get('dishDetailModified') || {};
      const result = Utils.calculateServings(dish, servings, modified);

      // 按角色分组
      const roleGroups = {
        main: { label: '主料', items: [], tagClass: 'role-main' },
        auxiliary: { label: '辅料', items: [], tagClass: 'role-aux' },
        seasoning: { label: '调料', items: [], tagClass: 'role-seasoning' }
      };

      result.ingredients.forEach(ing => {
        if (roleGroups[ing.role]) {
          roleGroups[ing.role].items.push(ing);
        }
      });

      const app = document.getElementById('app');
      app.innerHTML = `
        <div class="page active dish-detail-page">
          <!-- 顶部大图区域 -->
          <div class="dish-hero">
            <div class="hero-back" data-action="go-back">←</div>
            <span class="hero-emoji">${dish.coverEmoji}</span>
          </div>

          <!-- 菜品名称和描述 -->
          <div style="padding: 16px;">
            <h1 style="font-size: 22px; font-weight: 700; color: var(--color-text-primary);">${dish.name}</h1>
            <p style="font-size: 14px; color: var(--color-text-secondary); margin-top: 4px;">${dish.description}</p>
          </div>

          <!-- 信息栏 -->
          <div class="dish-info-bar">
            <div class="info-item">
              <span class="info-value">⏱ ${dish.cookTime}分钟</span>
              <span class="info-label">烹饪时长</span>
            </div>
            <div class="info-item">
              <span class="info-value">
                <span class="tag ${dish.difficulty === '简单' ? 'tag-success' : dish.difficulty === '中等' ? 'tag-warning' : 'tag-danger'}">${dish.difficulty}</span>
              </span>
              <span class="info-label">难度</span>
            </div>
            <div class="info-item">
              <span class="info-value" style="color: var(--color-primary);">¥${dish.avgCostPerPerson}</span>
              <span class="info-label">人均参考</span>
            </div>
          </div>

          <!-- 人数选择器 -->
          <div class="people-selector">
            <span class="selector-label">👥 用餐人数</span>
            <span class="selector-btn" data-action="decrease-servings">−</span>
            <span class="selector-count">${servings}</span>
            <span class="selector-btn" data-action="increase-servings">+</span>
            <span style="font-size: 13px; color: var(--color-text-tertiary);">人</span>
          </div>

          <!-- 温馨提示 -->
          ${result.warnings.length > 0 ? `
            <div class="tips-card">
              <div class="tips-title">💡 温馨提示</div>
              <div class="tips-content">
                ${result.warnings.map(w => `<p style="margin-bottom: 4px;">• ${w}</p>`).join('')}
              </div>
            </div>
          ` : ''}

          <!-- 食材清单 -->
          <div class="dish-ingredients">
            <div class="section-title">📝 食材清单</div>
            ${Object.entries(roleGroups).map(([role, group]) => {
              if (group.items.length === 0) return '';
              return `
                <div style="margin-bottom: 16px;">
                  <div class="group-title">
                    <span class="group-emoji">${role === 'main' ? '🥩' : role === 'auxiliary' ? '🧅' : '🧂'}</span>
                    ${group.label}
                    <span class="group-count">(${group.items.length})</span>
                  </div>
                  ${group.items.map(ing => `
                    <div class="dish-ingredient-item">
                      <span class="ingredient-role-tag ${group.tagClass}">${group.label}</span>
                      <div class="ingredient-detail">
                        <div class="detail-name">${ing.name}</div>
                        <div class="detail-amount">${ing.totalQty} ${ing.unit} ${ing.isModified ? '✏️' : ''}</div>
                      </div>
                      <span class="item-add-btn" data-action="edit-ingredient-qty"
                        data-dish-id="${dish.id}"
                        data-ing-id="${ing.ingredientId}"
                        data-current-qty="${ing.totalQty}"
                        data-unit="${ing.unit}"
                        style="font-size: 14px; width: 28px; height: 28px;">✏️</span>
                    </div>
                  `).join('')}
                </div>
              `;
            }).join('')}
          </div>

          <!-- 底部固定按钮 -->
          <div class="dish-detail-bottom">
            <button class="add-to-list-btn" data-action="add-dish-to-list" data-dish-id="${dish.id}">
              🛒 加入购物清单
            </button>
          </div>
        </div>
      `;
    },

    /**
     * 增加人数
     */
    increaseServings() {
      let servings = State.get('dishDetailServings') || 2;
      if (servings < 20) {
        State.set('dishDetailServings', servings + 1);
        State.set('dishDetailModified', {}); // 重置手动修改
        this.renderCurrentDish();
      }
    },

    /**
     * 减少人数
     */
    decreaseServings() {
      let servings = State.get('dishDetailServings') || 2;
      if (servings > 1) {
        State.set('dishDetailServings', servings - 1);
        State.set('dishDetailModified', {}); // 重置手动修改
        this.renderCurrentDish();
      }
    },

    /**
     * 重新渲染当前菜品详情
     */
    renderCurrentDish() {
      const hash = Router.getCurrentPath();
      const match = hash.match(/#\/dish\/(.+)/);
      if (match) {
        this.render(match[1]);
      }
    },

    /**
     * 编辑食材数量
     */
    editIngredientQty(dishId, ingredientId, currentQty, unit) {
      Components.renderQuantityEditor(currentQty, unit, (newQty) => {
        if (newQty === null || newQty === undefined) return;
        const modified = { ...(State.get('dishDetailModified') || {}) };
        modified[ingredientId] = newQty;
        State.set('dishDetailModified', modified);
        this.renderCurrentDish();
      });
    },

    /**
     * 将菜品加入购物清单
     */
    addDishToList(dishId) {
      const dishes = State.get('dishesData') || [];
      const dish = dishes.find(d => d.id === dishId);
      if (!dish) return;

      const servings = State.get('dishDetailServings') || 2;
      const modified = State.get('dishDetailModified') || {};
      const result = Utils.calculateServings(dish, servings, modified);

      // 获取或创建当前清单
      let currentList = State.get('currentList');
      if (!currentList) {
        currentList = {
          id: Utils.generateId(),
          name: `购物清单 ${Utils.formatDate(new Date(), 'date')}`,
          createdAt: new Date().toISOString(),
          items: [],
          completed: false
        };
      }

      // 添加菜品食材到清单
      const newItems = result.ingredients.map(ing => ({
        id: Utils.generateId(),
        ingredientId: ing.ingredientId,
        name: ing.name,
        icon: '', // 菜品食材没有单独的icon
        quantity: ing.totalQty,
        unit: ing.unit,
        purchased: false,
        source: dish.name,
        sourceDish: {
          id: dish.id,
          name: dish.name,
          coverEmoji: dish.coverEmoji,
          servings: servings
        }
      }));

      // 检查是否有重复食材（同名合并）
      const existingItems = [...currentList.items];
      newItems.forEach(newItem => {
        const existing = existingItems.find(e =>
          e.name === newItem.name && e.unit === newItem.unit && !e.purchased
        );
        if (existing) {
          existing.quantity = Math.round((existing.quantity + newItem.quantity) * 100) / 100;
          existing.source = existing.source + '、' + newItem.source;
        } else {
          existingItems.push(newItem);
        }
      });

      currentList.items = existingItems;

      // 更新状态
      const allLists = [...(State.get('allLists') || [])];
      const listIdx = allLists.findIndex(l => l.id === currentList.id);
      if (listIdx >= 0) {
        allLists[listIdx] = currentList;
      } else {
        allLists.push(currentList);
      }

      State.set('currentList', currentList);
      State.set('allLists', allLists);

      // 重置详情页状态
      State.set('dishDetailServings', 2);
      State.set('dishDetailModified', {});

      Utils.showToast(`已将「${dish.name}」(${servings}人份) 加入清单`, 'success');
      Router.navigate('#/list');
    }
  };

  // ---------- 5.5 ShoppingListPage ----------
  const ShoppingListPage = {
    /** 拖拽状态 */
    dragItem: null,

    render() {
      const currentList = State.get('currentList');

      if (!currentList || !currentList.items || currentList.items.length === 0) {
        const app = document.getElementById('app');
        app.innerHTML = `
          <div class="page active shopping-list-page">
            <div class="page-header">
              <div class="page-title">🛒 购物清单</div>
              <div class="page-subtitle">还没有清单，去选点食材吧</div>
            </div>
            <div class="page-content">
              <div class="empty-state">
                <div class="empty-icon">🛒</div>
                <div class="empty-title">清单是空的</div>
                <div class="empty-desc">从首页选择食材，或从菜品页添加菜品</div>
                <button class="btn-primary empty-action" data-action="go-home">去选食材</button>
              </div>
            </div>
          </div>
          ${Components.renderBottomNav('home')}
        `;
        return;
      }

      const items = currentList.items;
      const purchasedCount = items.filter(i => i.purchased).length;
      const totalCount = items.length;
      const progress = totalCount > 0 ? Math.round((purchasedCount / totalCount) * 100) : 0;

      // 按来源分组
      const groups = this.groupBySource(items);

      const app = document.getElementById('app');
      app.innerHTML = `
        <div class="page active shopping-list-page">
          <div class="page-header">
            <div style="display: flex; align-items: center; justify-content: space-between;">
              <div>
                <div class="page-title" style="display: flex; align-items: center; gap: 8px;">
                  🛒 <span data-action="edit-list-name" style="cursor: pointer; border-bottom: 1px dashed var(--color-text-tertiary);">${currentList.name}</span>
                </div>
                <div class="page-subtitle">${Utils.formatDate(currentList.createdAt, 'date')} 创建</div>
              </div>
              <span class="tag tag-primary">${progress}%</span>
            </div>
          </div>

          <!-- 进度条 -->
          <div class="progress-section">
            <div class="progress-bar-wrapper">
              <div class="progress-bar-fill" style="width: ${progress}%;"></div>
            </div>
            <div class="progress-text">
              <span>已购 ${purchasedCount}/${totalCount}</span>
              <span>${progress}%</span>
            </div>
          </div>

          <!-- 清单内容 -->
          <div class="page-content" style="padding-top: 0;">
            ${groups.map(group => `
              <div class="group-title">
                <span class="group-emoji">${group.icon}</span>
                ${group.name}
                <span class="group-count">(${group.items.length})</span>
              </div>
              ${group.items.map((item, idx) => `
                <div class="shop-item ${item.purchased ? 'purchased' : ''} draggable-item"
                  draggable="true"
                  data-action="shop-item"
                  data-item-id="${item.id}"
                  data-index="${idx}">
                  <div class="drag-handle"></div>
                  <div class="shop-checkbox ${item.purchased ? 'checked' : ''}"
                    data-action="toggle-purchase" data-item-id="${item.id}"></div>
                  <div class="shop-item-info">
                    <div class="shop-item-name">${item.name}</div>
                    <div class="shop-item-amount" data-action="edit-shop-qty" data-item-id="${item.id}">
                      ${item.quantity} ${item.unit}
                    </div>
                  </div>
                  <span class="shop-item-status ${item.purchased ? 'status-done' : 'status-pending'}">
                    ${item.purchased ? '已购买' : '待采购'}
                  </span>
                  <span class="item-add-btn" data-action="delete-shop-item" data-item-id="${item.id}"
                    style="background: var(--color-danger-light); color: var(--color-danger); font-size: 14px; width: 28px; height: 28px;">✕</span>
                </div>
              `).join('')}
            `).join('')}
          </div>

          <!-- 底部操作栏 -->
          <div class="shop-bottom-bar">
            <button class="bar-action-btn btn-add" data-action="add-shop-item">+ 添加食材</button>
            <button class="bar-action-btn btn-clear" data-action="clear-purchased">清空已购</button>
            <button class="bar-action-btn btn-finish" data-action="finish-shopping"
              ${purchasedCount < totalCount ? 'disabled style="opacity:0.5;cursor:not-allowed;"' : ''}>
              完成采购
            </button>
          </div>
        </div>
        ${Components.renderBottomNav('list')}
      `;

      // 绑定拖拽事件
      this.bindDragEvents();
    },

    /**
     * 按来源分组
     */
    groupBySource(items) {
      const groupMap = {};
      items.forEach(item => {
        const key = item.source || '自由添加';
        if (!groupMap[key]) {
          groupMap[key] = {
            name: key,
            icon: item.sourceDish ? item.sourceDish.coverEmoji : '📝',
            items: []
          };
        }
        groupMap[key].items.push(item);
      });
      return Object.values(groupMap);
    },

    /**
     * 切换购买状态
     */
    togglePurchase(itemId) {
      const list = { ...State.get('currentList') };
      if (!list) return;

      const items = list.items.map(item => {
        if (item.id === itemId) {
          return { ...item, purchased: !item.purchased };
        }
        return item;
      });

      list.items = items;
      State.set('currentList', list);

      // 同步到allLists
      const allLists = (State.get('allLists') || []).map(l =>
        l.id === list.id ? list : l
      );
      State.set('allLists', allLists);

      this.render();
    },

    /**
     * 删除清单项
     */
    deleteItem(itemId) {
      Components.renderConfirmDialog('确定要删除这个食材吗？', () => {
        const list = { ...State.get('currentList') };
        if (!list) return;

        list.items = list.items.filter(i => i.id !== itemId);
        State.set('currentList', list);

        const allLists = (State.get('allLists') || []).map(l =>
          l.id === list.id ? list : l
        );
        State.set('allLists', allLists);

        Utils.showToast('已删除', 'info');
        this.render();
      });
    },

    /**
     * 清空已购买项
     */
    clearPurchased() {
      const list = { ...State.get('currentList') };
      if (!list) return;

      const purchasedCount = list.items.filter(i => i.purchased).length;
      if (purchasedCount === 0) {
        Utils.showToast('没有已购买的项', 'info');
        return;
      }

      Components.renderConfirmDialog(`确定要清空 ${purchasedCount} 个已购买项吗？`, () => {
        list.items = list.items.filter(i => !i.purchased);
        State.set('currentList', list);

        const allLists = (State.get('allLists') || []).map(l =>
          l.id === list.id ? list : l
        );
        State.set('allLists', allLists);

        Utils.showToast('已清空已购项', 'success');
        this.render();
      });
    },

    /**
     * 完成采购
     */
    finishShopping() {
      const list = { ...State.get('currentList') };
      if (!list) return;

      const unpurchased = list.items.filter(i => !i.purchased);
      if (unpurchased.length > 0) {
        Utils.showToast(`还有 ${unpurchased.length} 项未购买`, 'warning');
        return;
      }

      // 保存到历史
      list.completed = true;
      list.completedAt = new Date().toISOString();

      const history = [...(State.get('history') || []), list];
      State.set('history', history);

      // 从当前清单和所有清单中移除
      const allLists = (State.get('allLists') || []).filter(l => l.id !== list.id);
      State.set('allLists', allLists);
      State.set('currentList', allLists.length > 0 ? allLists[allLists.length - 1] : null);

      Utils.showToast('采购完成！已保存到历史记录', 'success');
      Router.navigate('#/history');
    },

    /**
     * 添加食材弹窗
     */
    showAddItemModal() {
      Components.renderModal({
        title: '添加食材',
        content: `
          <div style="padding: 8px 0;">
            <div style="margin-bottom: 16px;">
              <label style="font-size: 13px; color: var(--color-text-secondary); display: block; margin-bottom: 6px;">食材名称</label>
              <input type="text" id="add-item-name" placeholder="请输入食材名称"
                style="width: 100%; height: 44px; padding: 0 12px; border: 1px solid var(--color-border); border-radius: 10px; font-size: 15px; background: var(--color-bg-tertiary); color: var(--color-text-primary);" />
            </div>
            <div style="display: flex; gap: 8px;">
              <div style="flex: 1;">
                <label style="font-size: 13px; color: var(--color-text-secondary); display: block; margin-bottom: 6px;">数量</label>
                <input type="number" id="add-item-qty" placeholder="1" value="1" min="0.1" step="0.1"
                  style="width: 100%; height: 44px; padding: 0 12px; border: 1px solid var(--color-border); border-radius: 10px; font-size: 15px; background: var(--color-bg-tertiary); color: var(--color-text-primary);" />
              </div>
              <div style="flex: 1;">
                <label style="font-size: 13px; color: var(--color-text-secondary); display: block; margin-bottom: 6px;">单位</label>
                <input type="text" id="add-item-unit" placeholder="斤" value="斤"
                  style="width: 100%; height: 44px; padding: 0 12px; border: 1px solid var(--color-border); border-radius: 10px; font-size: 15px; background: var(--color-bg-tertiary); color: var(--color-text-primary);" />
              </div>
            </div>
          </div>
        `,
        confirmText: '添加',
        onConfirm: () => {
          const name = document.getElementById('add-item-name')?.value?.trim();
          const qty = parseFloat(document.getElementById('add-item-qty')?.value) || 1;
          const unit = document.getElementById('add-item-unit')?.value?.trim() || '斤';

          if (!name) {
            Utils.showToast('请输入食材名称', 'error');
            return false;
          }

          const list = { ...State.get('currentList') };
          if (!list) {
            // 创建新清单
            const newList = {
              id: Utils.generateId(),
              name: `购物清单 ${Utils.formatDate(new Date(), 'date')}`,
              createdAt: new Date().toISOString(),
              items: [],
              completed: false
            };
            State.set('currentList', newList);
            State.set('allLists', [...(State.get('allLists') || []), newList]);
            list = newList;
          }

          list.items.push({
            id: Utils.generateId(),
            ingredientId: null,
            name: name,
            icon: '📝',
            quantity: qty,
            unit: unit,
            purchased: false,
            source: '自由添加',
            sourceDish: null
          });

          State.set('currentList', list);
          const allLists = (State.get('allLists') || []).map(l =>
            l.id === list.id ? list : l
          );
          State.set('allLists', allLists);

          Utils.showToast(`已添加 ${name}`, 'success');
          this.render();
          return true;
        }
      });
    },

    /**
     * 编辑清单名称
     */
    editListName() {
      const list = State.get('currentList');
      if (!list) return;

      Components.renderModal({
        title: '修改清单名称',
        content: `
          <div style="padding: 8px 0;">
            <input type="text" id="edit-list-name-input" value="${list.name}"
              style="width: 100%; height: 44px; padding: 0 12px; border: 1px solid var(--color-border); border-radius: 10px; font-size: 15px; background: var(--color-bg-tertiary); color: var(--color-text-primary);" />
          </div>
        `,
        confirmText: '保存',
        onConfirm: () => {
          const newName = document.getElementById('edit-list-name-input')?.value?.trim();
          if (!newName) {
            Utils.showToast('名称不能为空', 'error');
            return false;
          }

          list.name = newName;
          State.set('currentList', list);
          const allLists = (State.get('allLists') || []).map(l =>
            l.id === list.id ? list : l
          );
          State.set('allLists', allLists);

          this.render();
          return true;
        }
      });
    },

    /**
     * 编辑食材数量
     */
    editItemQty(itemId) {
      const list = State.get('currentList');
      if (!list) return;

      const item = list.items.find(i => i.id === itemId);
      if (!item) return;

      Components.renderQuantityEditor(item.quantity, item.unit, (newQty) => {
        if (newQty === null || newQty === undefined) return;

        const items = list.items.map(i => {
          if (i.id === itemId) {
            return { ...i, quantity: newQty };
          }
          return i;
        });

        list.items = items;
        State.set('currentList', list);
        const allLists = (State.get('allLists') || []).map(l =>
          l.id === list.id ? list : l
        );
        State.set('allLists', allLists);

        this.render();
      });
    },

    /**
     * 绑定拖拽事件
     */
    bindDragEvents() {
      const container = document.querySelector('.page-content');
      if (!container) return;

      const draggableItems = container.querySelectorAll('.draggable-item');

      draggableItems.forEach(item => {
        item.addEventListener('dragstart', (e) => {
          this.dragItem = item;
          item.classList.add('dragging');
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', item.dataset.itemId);
        });

        item.addEventListener('dragend', () => {
          item.classList.remove('dragging');
          this.dragItem = null;
          // 移除所有占位符
          container.querySelectorAll('.drag-placeholder').forEach(p => p.remove());
        });

        item.addEventListener('dragover', (e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';

          if (this.dragItem && this.dragItem !== item) {
            const rect = item.getBoundingClientRect();
            const midY = rect.top + rect.height / 2;

            // 移除旧占位符
            container.querySelectorAll('.drag-placeholder').forEach(p => p.remove());

            if (e.clientY < midY) {
              item.parentNode.insertBefore(document.createElement('div').className = 'drag-placeholder', item);
            } else {
              item.parentNode.insertBefore(document.createElement('div').className = 'drag-placeholder', item.nextSibling);
            }
          }
        });

        item.addEventListener('drop', (e) => {
          e.preventDefault();
          if (!this.dragItem || this.dragItem === item) return;

          // 重新排序数据
          const fromId = this.dragItem.dataset.itemId;
          const toId = item.dataset.itemId;

          const list = { ...State.get('currentList') };
          if (!list) return;

          const fromIdx = list.items.findIndex(i => i.id === fromId);
          const toIdx = list.items.findIndex(i => i.id === toId);

          if (fromIdx >= 0 && toIdx >= 0) {
            const [moved] = list.items.splice(fromIdx, 1);
            list.items.splice(toIdx, 0, moved);

            State.set('currentList', list);
            const allLists = (State.get('allLists') || []).map(l =>
              l.id === list.id ? list : l
            );
            State.set('allLists', allLists);

            this.render();
          }
        });
      });
    }
  };

  // ---------- 5.6 HistoryPage ----------
  const HistoryPage = {
    currentTab: 'history', // 'history' | 'frequent' | 'reminder'

    render() {
      const history = State.get('history') || [];
      const allLists = State.get('allLists') || [];

      const app = document.getElementById('app');
      app.innerHTML = `
        <div class="page active history-page">
          <div class="page-header">
            <div class="page-title">📊 历史记录</div>
            <div class="page-subtitle">查看采购历史和智能分析</div>
          </div>
          <div class="page-content">
            <!-- 标签切换 -->
            <div class="category-filter" style="margin-bottom: 20px;">
              <div class="filter-scroll">
                <span class="filter-tag ${this.currentTab === 'history' ? 'active' : ''}" data-action="history-tab" data-tab="history">采购历史</span>
                <span class="filter-tag ${this.currentTab === 'frequent' ? 'active' : ''}" data-action="history-tab" data-tab="frequent">常用食材</span>
                <span class="filter-tag ${this.currentTab === 'reminder' ? 'active' : ''}" data-action="history-tab" data-tab="reminder">智能提醒</span>
              </div>
            </div>

            ${this.currentTab === 'history' ? this.renderHistoryTab(history) : ''}
            ${this.currentTab === 'frequent' ? this.renderFrequentTab(history, allLists) : ''}
            ${this.currentTab === 'reminder' ? this.renderReminderTab(history, allLists) : ''}
          </div>
        </div>
        ${Components.renderBottomNav('history')}
      `;
    },

    /**
     * 渲染采购历史标签页
     */
    renderHistoryTab(history) {
      if (history.length === 0) {
        return `
          <div class="empty-state">
            <div class="empty-icon">📋</div>
            <div class="empty-title">暂无采购记录</div>
            <div class="empty-desc">完成一次采购后，记录会出现在这里</div>
          </div>
        `;
      }

      // 按月份分组
      const monthGroups = {};
      history.forEach(item => {
        const date = new Date(item.createdAt);
        const monthKey = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
        if (!monthGroups[monthKey]) {
          monthGroups[monthKey] = [];
        }
        monthGroups[monthKey].push(item);
      });

      return Object.entries(monthGroups)
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([month, items]) => `
          <div class="month-group">
            <div class="month-title">${month}</div>
            ${items.map(item => `
              <div class="history-card stagger-item" data-action="view-history-detail" data-id="${item.id}">
                <div class="history-icon">🛒</div>
                <div class="history-info">
                  <div class="history-date">${item.name}</div>
                  <div class="history-meta">${Utils.formatDate(item.createdAt, 'date')} · ${item.items?.length || 0}项</div>
                </div>
                <span class="history-status ${item.completed ? 'completed' : 'cancelled'}">
                  ${item.completed ? '已完成' : '未完成'}
                </span>
              </div>
            `).join('')}
          </div>
        `).join('');
    },

    /**
     * 渲染常用食材标签页
     */
    renderFrequentTab(history, allLists) {
      // 统计所有购买过的食材
      const ingredientMap = {};

      const allItems = [
        ...(history || []).flatMap(h => h.items || []),
        ...(allLists || []).flatMap(l => l.items || [])
      ];

      allItems.forEach(item => {
        if (!item.name) return;
        const key = item.name;
        if (!ingredientMap[key]) {
          ingredientMap[key] = {
            name: item.name,
            icon: item.icon || '📝',
            count: 0,
            lastPurchased: null,
            unit: item.unit
          };
        }
        ingredientMap[key].count++;
        const itemDate = item.purchasedAt || item.addedAt || (item.createdAt);
        if (itemDate && (!ingredientMap[key].lastPurchased || new Date(itemDate) > new Date(ingredientMap[key].lastPurchased))) {
          ingredientMap[key].lastPurchased = itemDate;
        }
      });

      const sorted = Object.values(ingredientMap)
        .sort((a, b) => b.count - a.count)
        .slice(0, 20);

      if (sorted.length === 0) {
        return `
          <div class="empty-state">
            <div class="empty-icon">📈</div>
            <div class="empty-title">暂无购买记录</div>
            <div class="empty-desc">购买食材后，统计会出现在这里</div>
          </div>
        `;
      }

      return `
        <div class="ranking-section">
          <div class="section-title">🏆 购买排行榜</div>
          <div class="ranking-list">
            ${sorted.map((item, idx) => `
              <div class="ranking-item stagger-item">
                <span class="rank-num">${idx + 1}</span>
                <span class="rank-emoji">${item.icon}</span>
                <span class="rank-name">${item.name}</span>
                <span class="rank-count">${item.count}次</span>
                <button class="btn-primary btn-sm" data-action="add-frequent-to-list" data-name="${item.name}" data-unit="${item.unit || '斤'}" style="font-size: 11px; padding: 0 8px; height: 26px;">+加入</button>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    },

    /**
     * 渲染智能提醒标签页
     */
    renderReminderTab(history, allLists) {
      // 分析购买周期
      const allItems = [
        ...(history || []).flatMap(h => h.items || []),
        ...(allLists || []).flatMap(l => l.items || [])
      ];

      const ingredientMap = {};
      allItems.forEach(item => {
        if (!item.name) return;
        const key = item.name;
        if (!ingredientMap[key]) {
          ingredientMap[key] = { name: item.name, icon: item.icon || '📝', dates: [], unit: item.unit };
        }
        const d = item.purchasedAt || item.addedAt || item.createdAt;
        if (d) ingredientMap[key].dates.push(new Date(d));
      });

      // 找出可能需要购买的食材（超过7天未购买的高频食材）
      const now = new Date();
      const reminders = Object.values(ingredientMap)
        .filter(item => item.dates.length >= 2)
        .map(item => {
          const lastDate = new Date(Math.max(...item.dates));
          const daysSince = Math.floor((now - lastDate) / 86400000);
          return { ...item, lastDate, daysSince };
        })
        .filter(item => item.daysSince >= 3)
        .sort((a, b) => b.daysSince - a.daysSince)
        .slice(0, 10);

      // 本月购买统计
      const thisMonth = now.getMonth();
      const thisYear = now.getFullYear();
      const monthItems = allItems.filter(item => {
        const d = item.purchasedAt || item.addedAt || item.createdAt;
        if (!d) return false;
        const date = new Date(d);
        return date.getMonth() === thisMonth && date.getFullYear() === thisYear;
      });

      const monthStats = {};
      monthItems.forEach(item => {
        if (!item.name) return;
        monthStats[item.name] = (monthStats[item.name] || 0) + 1;
      });

      const topMonthItems = Object.entries(monthStats)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5);

      return `
        <!-- 购买提醒 -->
        ${reminders.length > 0 ? `
          <div style="margin-bottom: 24px;">
            <div class="section-title" style="padding: 0 16px; margin-bottom: 12px;">💡 购买提醒</div>
            ${reminders.map(item => `
              <div class="reminder-card stagger-item">
                <div class="reminder-title">🔄 ${item.name}</div>
                <div class="reminder-content">
                  你上次买${item.name}是 <strong>${item.daysSince}</strong> 天前${item.daysSince >= 7 ? '，可能需要补货了' : ''}
                  <div style="margin-top: 8px;">
                    <button class="btn-primary btn-sm" data-action="add-reminder-to-list" data-name="${item.name}" data-unit="${item.unit || '斤'}">加入清单</button>
                  </div>
                </div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="empty-state" style="padding: 24px 16px;">
            <div class="empty-icon" style="font-size: 48px;">💡</div>
            <div class="empty-title">暂无提醒</div>
            <div class="empty-desc">使用一段时间后，系统会根据你的购买习惯智能提醒</div>
          </div>
        `}

        <!-- 本月统计 -->
        ${topMonthItems.length > 0 ? `
          <div class="ranking-section">
            <div class="section-title">📊 本月购买最多</div>
            <div class="ranking-list">
              ${topMonthItems.map(([name, count], idx) => `
                <div class="ranking-item">
                  <span class="rank-num">${idx + 1}</span>
                  <span class="rank-name">${name}</span>
                  <span class="rank-count">${count}次</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      `;
    },

    /**
     * 查看历史详情
     */
    viewHistoryDetail(historyId) {
      const history = State.get('history') || [];
      const item = history.find(h => h.id === historyId);
      if (!item) return;

      const content = item.items ? item.items.map(i => `
        <div style="display: flex; align-items: center; gap: 8px; padding: 8px 0; border-bottom: 1px solid var(--color-border-light);">
          <span style="color: ${i.purchased ? 'var(--color-success)' : 'var(--color-text-tertiary)'};">${i.purchased ? '✅' : '⬜'}</span>
          <span style="flex: 1;">${i.name}</span>
          <span style="color: var(--color-text-tertiary); font-size: 13px;">${i.quantity} ${i.unit}</span>
        </div>
      `).join('') : '<p>无详细数据</p>';

      Components.renderModal({
        title: item.name,
        content: `
          <div style="padding: 8px 0;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 12px; font-size: 13px; color: var(--color-text-secondary);">
              <span>${Utils.formatDate(item.createdAt, 'date')}</span>
              <span>${item.items?.length || 0} 项</span>
            </div>
            ${content}
          </div>
        `,
        confirmText: '一键复用',
        showCancel: true,
        cancelText: '关闭',
        onConfirm: () => {
          this.reuseList(item);
          return true;
        }
      });
    },

    /**
     * 一键复用清单
     */
    reuseList(oldList) {
      const newList = {
        id: Utils.generateId(),
        name: `${oldList.name} (复用)`,
        createdAt: new Date().toISOString(),
        items: (oldList.items || []).map(item => ({
          ...item,
          id: Utils.generateId(),
          purchased: false
        })),
        completed: false
      };

      const allLists = [...(State.get('allLists') || []), newList];
      State.set('allLists', allLists);
      State.set('currentList', newList);

      Utils.showToast('已创建新清单', 'success');
      Router.navigate('#/list');
    },

    /**
     * 从常用/提醒加入清单
     */
    addIngredientToList(name, unit) {
      let list = State.get('currentList');
      if (!list) {
        list = {
          id: Utils.generateId(),
          name: `购物清单 ${Utils.formatDate(new Date(), 'date')}`,
          createdAt: new Date().toISOString(),
          items: [],
          completed: false
        };
      }

      // 检查是否已存在
      const exists = list.items.find(i => i.name === name && !i.purchased);
      if (exists) {
        Utils.showToast(`${name} 已在清单中`, 'warning');
        return;
      }

      list.items.push({
        id: Utils.generateId(),
        ingredientId: null,
        name: name,
        icon: '📝',
        quantity: 1,
        unit: unit || '斤',
        purchased: false,
        source: '自由添加',
        sourceDish: null
      });

      State.set('currentList', list);
      const allLists = (State.get('allLists') || []).map(l =>
        l.id === list.id ? list : l
      );
      State.set('allLists', allLists);

      Utils.showToast(`已添加 ${name}`, 'success');
    }
  };

  // ---------- 5.7 ProfilePage ----------
  const ProfilePage = {
    render() {
      const user = State.get('currentUser') || {};
      const settings = State.get('settings') || {};

      const loginTypeMap = {
        wechat: '微信登录',
        phone: '手机号登录',
        guest: '游客模式'
      };

      const app = document.getElementById('app');
      app.innerHTML = `
        <div class="page active profile-page">
          <div class="page-header">
            <div class="page-title">我的</div>
          </div>
          <div class="page-content">
            <!-- 用户信息 -->
            <div class="profile-header">
              <div class="profile-avatar">${user.avatar || '👤'}</div>
              <div class="profile-nickname">${user.nickname || '未登录'}</div>
              <div class="profile-desc">
                <span class="tag tag-primary">${loginTypeMap[user.loginType] || '未知'}</span>
                ${user.phone ? `<span style="margin-left: 8px; font-size: 13px; color: var(--color-text-tertiary);">${user.phone}</span>` : ''}
              </div>
            </div>

            <!-- 设置列表 -->
            <div class="settings-list">
              <div class="settings-item" data-action="toggle-dark-mode">
                <div class="settings-icon">🌙</div>
                <span class="settings-label">深色模式</span>
                <div class="toggle-switch ${settings.darkMode ? 'active' : ''}" id="dark-mode-toggle">
                  <div class="toggle-knob"></div>
                </div>
              </div>
              <div class="settings-item" data-action="toggle-sound">
                <div class="settings-icon">🔔</div>
                <span class="settings-label">音效</span>
                <div class="toggle-switch ${settings.soundEnabled ? 'active' : ''}" id="sound-toggle">
                  <div class="toggle-knob"></div>
                </div>
              </div>
              <div class="settings-item" data-action="clear-all-data">
                <div class="settings-icon">🗑️</div>
                <span class="settings-label">清空所有数据</span>
                <span class="settings-arrow">›</span>
              </div>
              <div class="settings-item" data-action="show-about">
                <div class="settings-icon">ℹ️</div>
                <span class="settings-label">关于应用</span>
                <span class="settings-arrow">›</span>
              </div>
            </div>

            <!-- 退出登录 -->
            <div style="padding: 24px 16px;">
              <button class="btn-secondary" style="width: 100%; height: 44px; border-radius: 10px; color: var(--color-danger); border-color: var(--color-danger);"
                data-action="logout">
                退出登录
              </button>
            </div>

            <!-- 版本信息 -->
            <div style="text-align: center; padding: 16px; font-size: 12px; color: var(--color-text-tertiary);">
              智能购物清单 v1.0.0
            </div>
          </div>
        </div>
        ${Components.renderBottomNav('profile')}
      `;
    },

    /**
     * 切换深色模式
     */
    toggleDarkMode() {
      const settings = { ...(State.get('settings') || {}) };
      settings.darkMode = !settings.darkMode;
      State.set('settings', settings);

      if (settings.darkMode) {
        document.body.classList.add('dark-mode');
      } else {
        document.body.classList.remove('dark-mode');
      }

      this.render();
    },

    /**
     * 切换音效
     */
    toggleSound() {
      const settings = { ...(State.get('settings') || {}) };
      settings.soundEnabled = !settings.soundEnabled;
      State.set('settings', settings);
      this.render();
      Utils.showToast(settings.soundEnabled ? '音效已开启' : '音效已关闭', 'info');
    },

    /**
     * 清空所有数据
     */
    clearAllData() {
      Components.renderConfirmDialog('确定要清空所有数据吗？此操作不可恢复！', () => {
        State.reset();
        Utils.showToast('数据已清空', 'success');
        Router.navigate('#/login');
      });
    },

    /**
     * 显示关于信息
     */
    showAbout() {
      Components.renderModal({
        title: '关于智能购物清单',
        content: `
          <div style="padding: 16px 0; text-align: center;">
            <div style="font-size: 56px; margin-bottom: 12px;">🛒</div>
            <h2 style="font-size: 20px; font-weight: 700; margin-bottom: 8px;">智能购物清单</h2>
            <p style="font-size: 13px; color: var(--color-text-tertiary); margin-bottom: 16px;">版本 1.0.0</p>
            <div style="text-align: left; font-size: 14px; color: var(--color-text-secondary); line-height: 1.8;">
              <p>功能特色：</p>
              <p>• 智能算量，按人数自动计算食材用量</p>
              <p>• 当季食材推荐，应季而食</p>
              <p>• 丰富的菜品库，一键生成购物清单</p>
              <p>• 采购历史分析，智能补货提醒</p>
              <p>• 深色模式，保护你的眼睛</p>
            </div>
          </div>
        `,
        showCancel: false,
        confirmText: '知道了'
      });
    },

    /**
     * 退出登录
     */
    logout() {
      Components.renderConfirmDialog('确定要退出登录吗？', () => {
        State.set('currentUser', null);
        Utils.showToast('已退出登录', 'info');
        Router.navigate('#/login');
      });
    }
  };

  return {
    LoginPage,
    HomePage,
    DishListPage,
    DishDetailPage,
    ShoppingListPage,
    HistoryPage,
    ProfilePage
  };
})();


// ============================================
// 6. 组件模块 (Components)
// ============================================
const Components = (() => {

  return {
    /**
     * 渲染底部导航栏
     * @param {string} activeTab - 当前激活的tab 'home'|'dishes'|'list'|'history'|'profile'
     * @returns {string} HTML字符串
     */
    renderBottomNav(activeTab = 'home') {
      const tabs = [
        { key: 'home', icon: '🏠', label: '食材', hash: '#/' },
        { key: 'dishes', icon: '🍳', label: '菜品', hash: '#/dishes' },
        { key: 'list', icon: '🛒', label: '清单', hash: '#/list' },
        { key: 'history', icon: '📊', label: '记录', hash: '#/history' },
        { key: 'profile', icon: '👤', label: '我的', hash: '#/profile' }
      ];

      // 清单tab显示badge
      const currentList = State.get('currentList');
      const listBadge = (activeTab !== 'list' && currentList && currentList.items && currentList.items.length > 0)
        ? `<span class="nav-badge">${currentList.items.length}</span>` : '';

      return `
        <nav class="bottom-nav">
          ${tabs.map(tab => `
            <div class="nav-item ${activeTab === tab.key ? 'active' : ''}" data-action="nav-tab" data-hash="${tab.hash}">
              <span class="nav-icon">${tab.icon}</span>
              <span class="nav-label">${tab.label}</span>
              ${tab.key === 'list' ? listBadge : ''}
            </div>
          `).join('')}
        </nav>
      `;
    },

    /**
     * 渲染弹窗
     * @param {Object} options - 弹窗配置
     * @param {string} options.title - 标题
     * @param {string} options.content - 内容HTML
     * @param {string} options.confirmText - 确认按钮文字
     * @param {string} options.cancelText - 取消按钮文字
     * @param {boolean} options.showCancel - 是否显示取消按钮
     * @param {Function} options.onConfirm - 确认回调，返回false阻止关闭
     */
    renderModal({ title, content, confirmText = '确定', cancelText = '取消', showCancel = true, onConfirm }) {
      // 移除已有弹窗
      this.closeModal();

      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop modal-center active';
      backdrop.id = 'modal-backdrop';
      backdrop.innerHTML = `
        <div class="modal">
          <div class="modal-header">
            <span class="modal-title">${title}</span>
            <span class="modal-close" data-action="close-modal">✕</span>
          </div>
          <div class="modal-body">${content}</div>
          <div class="modal-footer">
            ${showCancel ? `<button class="btn-secondary" data-action="modal-cancel">${cancelText}</button>` : ''}
            <button class="btn-primary" data-action="modal-confirm">${confirmText}</button>
          </div>
        </div>
      `;

      document.body.appendChild(backdrop);

      // 存储回调
      backdrop._onConfirm = onConfirm;

      // 点击遮罩关闭
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          this.closeModal();
        }
      });
    },

    /**
     * 关闭弹窗
     */
    closeModal() {
      const backdrop = document.getElementById('modal-backdrop');
      if (backdrop) {
        backdrop.remove();
      }
    },

    /**
     * 渲染提示消息
     * @param {string} message - 提示内容
     * @param {string} type - 类型 'success'|'error'|'info'|'warning'
     */
    renderToast(message, type = 'info') {
      // 确保容器存在
      let container = document.querySelector('.toast-container');
      if (!container) {
        container = document.createElement('div');
        container.className = 'toast-container';
        document.body.appendChild(container);
      }

      const icons = {
        success: '✅',
        error: '❌',
        warning: '⚠️',
        info: 'ℹ️'
      };

      const toast = document.createElement('div');
      toast.className = `toast toast-${type}`;
      toast.innerHTML = `<span>${icons[type] || ''}</span> ${message}`;
      container.appendChild(toast);

      // 自动消失
      setTimeout(() => {
        toast.classList.add('toast-exit');
        setTimeout(() => toast.remove(), 250);
      }, 2500);
    },

    /**
     * 渲染数量编辑弹窗
     * @param {number} currentValue - 当前值
     * @param {string} unit - 单位
     * @param {Function} onSave - 保存回调
     */
    renderQuantityEditor(currentValue, unit, onSave) {
      this.renderModal({
        title: '修改数量',
        content: `
          <div style="padding: 16px 0; text-align: center;">
            <div style="font-size: 14px; color: var(--color-text-secondary); margin-bottom: 12px;">当前: ${currentValue} ${unit}</div>
            <input type="number" id="qty-editor-input" value="${currentValue}" min="0.1" step="0.1"
              style="width: 120px; height: 48px; text-align: center; font-size: 20px; font-weight: 600;
              border: 2px solid var(--color-primary); border-radius: 12px;
              background: var(--color-bg-tertiary); color: var(--color-text-primary);" />
            <div style="font-size: 13px; color: var(--color-text-tertiary); margin-top: 8px;">单位: ${unit}</div>
          </div>
        `,
        confirmText: '保存',
        onConfirm: () => {
          const input = document.getElementById('qty-editor-input');
          const newQty = parseFloat(input?.value);
          if (isNaN(newQty) || newQty <= 0) {
            Utils.showToast('请输入有效数量', 'error');
            return false;
          }
          onSave(newQty);
          return true;
        }
      });

      // 自动聚焦输入框
      setTimeout(() => {
        const input = document.getElementById('qty-editor-input');
        if (input) {
          input.focus();
          input.select();
        }
      }, 100);
    },

    /**
     * 渲染确认对话框
     * @param {string} message - 确认消息
     * @param {Function} onConfirm - 确认回调
     */
    renderConfirmDialog(message, onConfirm) {
      this.renderModal({
        title: '确认操作',
        content: `
          <div style="padding: 16px 0; font-size: 15px; color: var(--color-text-secondary); line-height: 1.6;">
            ${message}
          </div>
        `,
        confirmText: '确定',
        cancelText: '取消',
        onConfirm: () => {
          onConfirm();
          return true;
        }
      });
    }
  };
})();


// ============================================
// 7. 初始化 (Init)
// ============================================
const App = (() => {
  let isInitialized = false;

  return {
    /**
     * 应用初始化入口
     */
    async init() {
      if (isInitialized) return;
      isInitialized = true;

      console.log('[Smart Shopping List] 初始化中...');

      // 1. 恢复持久化状态
      State.restore();

      // 2. 初始化深色模式
      const settings = State.get('settings') || {};
      if (settings.darkMode) {
        document.body.classList.add('dark-mode');
      }

      // 3. 加载食材和菜品数据
      try {
        const [ingredientsRes, dishesRes] = await Promise.all([
          fetch('data/ingredients.json'),
          fetch('data/dishes.json')
        ]);

        if (ingredientsRes.ok && dishesRes.ok) {
          const ingredients = await ingredientsRes.json();
          const dishes = await dishesRes.json();
          State.set('ingredientsData', ingredients);
          State.set('dishesData', dishes);
          console.log(`[Smart Shopping List] 数据加载完成: ${ingredients.length} 种食材, ${dishes.length} 道菜品`);
        } else {
          console.warn('[Smart Shopping List] 数据加载失败，使用空数据');
          State.set('ingredientsData', []);
          State.set('dishesData', []);
        }
      } catch (err) {
        console.error('[Smart Shopping List] 数据加载异常:', err);
        State.set('ingredientsData', []);
        State.set('dishesData', []);
      }

      // 4. 注册路由
      Router.register([
        { path: '#/login', handler: () => Pages.LoginPage.render() },
        { path: '#/', handler: () => Pages.HomePage.render() },
        { path: '#/dishes', handler: () => Pages.DishListPage.render() },
        { path: '#/dish/:id', handler: (params) => Pages.DishDetailPage.render(params.id) },
        { path: '#/list', handler: () => Pages.ShoppingListPage.render() },
        { path: '#/history', handler: () => Pages.HistoryPage.render() },
        { path: '#/profile', handler: () => Pages.ProfilePage.render() }
      ]);

      // 5. 绑定全局事件委托
      this.bindGlobalEvents();

      // 6. 启动路由
      const currentUser = State.get('currentUser');
      if (!currentUser) {
        // 未登录，跳转到登录页
        if (window.location.hash !== '#/login') {
          window.location.hash = '#/login';
        }
      }

      Router.init();

      console.log('[Smart Shopping List] 初始化完成');
    },

    /**
     * 绑定全局事件委托
     */
    bindGlobalEvents() {
      const app = document.getElementById('app');

      // 使用事件委托处理所有点击事件
      app.addEventListener('click', (e) => {
        const target = e.target.closest('[data-action]');
        if (!target) return;

        const action = target.dataset.action;
        this.handleAction(action, target, e);
      });

      // 搜索输入事件（使用事件委托）
      app.addEventListener('input', (e) => {
        const target = e.target;
        if (target.dataset.action === 'home-search') {
          Pages.HomePage.searchKeyword = target.value;
          // 防抖渲染
          clearTimeout(this._homeSearchTimer);
          this._homeSearchTimer = setTimeout(() => {
            Pages.HomePage.render();
          }, 300);
        } else if (target.dataset.action === 'dish-search') {
          Pages.DishListPage.searchKeyword = target.value;
          clearTimeout(this._dishSearchTimer);
          this._dishSearchTimer = setTimeout(() => {
            Pages.DishListPage.render();
          }, 300);
        }
      });

      // 弹窗事件委托
      document.body.addEventListener('click', (e) => {
        const target = e.target.closest('[data-action]');
        if (!target) return;

        const action = target.dataset.action;

        if (action === 'close-modal') {
          Components.closeModal();
        } else if (action === 'modal-cancel') {
          Components.closeModal();
        } else if (action === 'modal-confirm') {
          const backdrop = document.getElementById('modal-backdrop');
          if (backdrop && backdrop._onConfirm) {
            const result = backdrop._onConfirm();
            if (result !== false) {
              Components.closeModal();
            }
          }
        }
      });
    },

    /**
     * 处理各种action
     */
    handleAction(action, target, e) {
      switch (action) {
        // ===== 登录页 =====
        case 'wechat-login':
          Pages.LoginPage.wechatLogin();
          break;
        case 'phone-login':
          Pages.LoginPage.showPhoneLoginModal();
          break;
        case 'guest-login':
          Pages.LoginPage.guestLogin();
          break;

        // ===== 首页 =====
        case 'home-search-clear':
          Pages.HomePage.searchKeyword = '';
          Pages.HomePage.render();
          break;
        case 'add-seasonal-ingredient':
          Pages.HomePage.addIngredient(target.dataset.id);
          break;
        case 'toggle-category': {
          const cat = target.dataset.category;
          Pages.HomePage.expandedCategory = Pages.HomePage.expandedCategory === cat ? null : cat;
          Pages.HomePage.render();
          break;
        }
        case 'close-category':
          Pages.HomePage.expandedCategory = null;
          Pages.HomePage.render();
          break;
        case 'toggle-ingredient':
          Pages.HomePage.toggleIngredient(target.dataset.id);
          break;
        case 'add-ingredient':
          Pages.HomePage.addIngredient(target.dataset.id);
          break;
        case 'view-list':
          Pages.HomePage.createListFromSelected();
          break;

        // ===== 菜品列表 =====
        case 'dish-search-clear':
          Pages.DishListPage.searchKeyword = '';
          Pages.DishListPage.render();
          break;
        case 'filter-dish':
          Pages.DishListPage.currentFilter = target.dataset.category;
          Pages.DishListPage.render();
          break;
        case 'view-dish':
          State.set('dishDetailServings', 2);
          State.set('dishDetailModified', {});
          Router.navigate(`#/dish/${target.dataset.id}`);
          break;

        // ===== 菜品详情 =====
        case 'go-back':
          window.history.back();
          break;
        case 'increase-servings':
          Pages.DishDetailPage.increaseServings();
          break;
        case 'decrease-servings':
          Pages.DishDetailPage.decreaseServings();
          break;
        case 'edit-ingredient-qty':
          Pages.DishDetailPage.editIngredientQty(
            target.dataset.dishId,
            target.dataset.ingId,
            parseFloat(target.dataset.currentQty),
            target.dataset.unit
          );
          break;
        case 'add-dish-to-list':
          Pages.DishDetailPage.addDishToList(target.dataset.dishId);
          break;
        case 'go-dishes':
          Router.navigate('#/dishes');
          break;

        // ===== 购物清单 =====
        case 'toggle-purchase':
          Pages.ShoppingListPage.togglePurchase(target.dataset.itemId);
          break;
        case 'delete-shop-item':
          Pages.ShoppingListPage.deleteItem(target.dataset.itemId);
          break;
        case 'clear-purchased':
          Pages.ShoppingListPage.clearPurchased();
          break;
        case 'finish-shopping':
          Pages.ShoppingListPage.finishShopping();
          break;
        case 'add-shop-item':
          Pages.ShoppingListPage.showAddItemModal();
          break;
        case 'edit-list-name':
          Pages.ShoppingListPage.editListName();
          break;
        case 'edit-shop-qty':
          Pages.ShoppingListPage.editItemQty(target.dataset.itemId);
          break;
        case 'go-home':
          Router.navigate('#/');
          break;

        // ===== 历史记录 =====
        case 'history-tab':
          Pages.HistoryPage.currentTab = target.dataset.tab;
          Pages.HistoryPage.render();
          break;
        case 'view-history-detail':
          Pages.HistoryPage.viewHistoryDetail(target.dataset.id);
          break;
        case 'add-frequent-to-list':
          Pages.HistoryPage.addIngredientToList(target.dataset.name, target.dataset.unit);
          break;
        case 'add-reminder-to-list':
          Pages.HistoryPage.addIngredientToList(target.dataset.name, target.dataset.unit);
          break;

        // ===== 个人中心 =====
        case 'toggle-dark-mode':
          Pages.ProfilePage.toggleDarkMode();
          break;
        case 'toggle-sound':
          Pages.ProfilePage.toggleSound();
          break;
        case 'clear-all-data':
          Pages.ProfilePage.clearAllData();
          break;
        case 'show-about':
          Pages.ProfilePage.showAbout();
          break;
        case 'logout':
          Pages.ProfilePage.logout();
          break;

        // ===== 底部导航 =====
        case 'nav-tab':
          Router.navigate(target.dataset.hash);
          break;

        default:
          // 未处理的action，忽略
          break;
      }
    }
  };
})();


// ============================================
// 启动应用
// ============================================
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
