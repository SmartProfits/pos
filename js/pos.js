// 添加调试日志
console.log("销售页面脚本开始加载");
console.log("当前路径:", window.location.pathname);
console.log("当前URL:", window.location.href);

// 定义全局变量
let products = {}; // 存储商品数据
let cart = []; // 购物车
let storeData = {}; // 存储店铺信息
let categories = []; // 存储所有分类
let currentCategory = 'all'; // 当前选中的分类
let selectedDate = getCurrentDate(); // 默认选择当前日期
let selectedShift = 'all'; // 当前选择的班次
let salesData = {}; // 存储销售记录
let currentSaleId = null; // 当前选中的销售记录
let editingSale = null; // 正在编辑的销售记录
let billNumberCounter = 0; // 账单号计数器
let cashierName = ''; // 收银员姓名
let cashierShift = ''; // 收银员班次
let cashierHistory = []; // 收银员历史记录，用于记录换班情况
let discountPercent = 0; // 折扣百分比，0表示无折扣
let discountAmount = 0; // 直接金额折扣
let discountType = 'percent'; // 折扣类型，percent表示百分比，amount表示金额
let applyStaffPrice = false; // 是否应用员工价
let sidebarCollapsed = false; // 侧边栏状态
let cachedSalesData = null; // 缓存的完整销售数据（所有班次）
let currentAnnouncement = null; // 当前活跃的公告
let announcementBanner = null; // 公告横幅元素
let announcementScrollingText = null; // 公告滚动文本元素

// 支付方式相关状态（可多选，任意组合）
let selectedPaymentMethods = ['cash']; // 例如 ['cash','qr','card']
let paymentBanks = { qr: '', card: '', onlineBanking: '' }; // 每种非现金方式各自选银行
let splitAmounts = { cash: 0, qr: 0, card: 0, onlineBanking: 0 }; // 每种方式承担的金额
let splitTouched = {};       // 用户手动改过金额的项
let splitTouchedAny = false; // 是否手动调整过（否则按总额自动平均）
let splitPaymentEnabled = false; // 派生：选中方式 >= 2
let splitCashAmount = 0;     // 兼容旧代码
let splitNonCashAmount = 0;  // 兼容旧代码
let selectedPaymentMethod = 'cash'; // 兼容旧代码：主方式
let selectedPaymentBank = '';       // 兼容旧代码：第一个非现金方式的银行

// 添加震动反馈辅助函数
function vibrateDevice(pattern = 50) {
    if ('vibrate' in navigator) {
        try {
            navigator.vibrate(pattern);
        } catch (e) {
            console.log('Vibration failed:', e);
        }
    }
}

// 获取当前日期的字符串，格式为YYYY-MM-DD
function getCurrentDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// 获取分层的日期路径，格式为 year/month/day
function getDatePath(dateString = null) {
    const date = dateString ? new Date(dateString) : new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return { year, month, day, path: `${year}/${month}/${day}` };
}

// 从日期字符串获取分层路径
function getDatePathFromString(dateString) {
    if (!dateString) return getDatePath();
    const [year, month, day] = dateString.split('-');
    return { year, month, day, path: `${year}/${month}/${day}` };
}

/**
 * 将价格四舍五入到最接近的0.05
 * 例如: 1.01 -> 1.00, 1.03 -> 1.05, 1.06 -> 1.05, 1.08 -> 1.10
 * 
 * 已实现该功能在以下地方:
 * 1. 购物车总价显示 (renderCart)
 * 2. 结账时的总价计算 (checkout)
 * 3. 编辑销售记录时的总价计算 (renderEditSaleItems 和 updateSale)
 * 
 * @param {number} value - 需要四舍五入的价格
 * @return {number} - 已四舍五入的价格
 */
function roundToNearest005(value) {
    // 将价格乘以20，四舍五入到整数，然后除以20
    // 这样可以得到四舍五入到最接近的0.05的值
    return Math.round(value * 20) / 20;
}

// DOM元素
const productGrid = document.getElementById('productGrid');
const cartItems = document.getElementById('cartItems');
const cartTotal = document.getElementById('cartTotal');
const checkoutBtn = document.getElementById('checkoutBtn');
const clearCartBtn = document.getElementById('clearCartBtn');
const categoryFilter = document.getElementById('categoryFilter');
const productSearch = document.getElementById('productSearch'); // 添加产品搜索输入框
const storeName = document.getElementById('storeName');
const storeId = document.getElementById('storeId');
const staffName = document.getElementById('staffName');
const currentDateTime = document.getElementById('currentDateTime');
const viewTitle = document.getElementById('viewTitle');
const navItems = document.querySelectorAll('.nav-item[data-view]');
const views = document.querySelectorAll('.view');
const dateFilter = document.getElementById('dateFilter');
const salesTableBody = document.getElementById('salesTableBody');
const checkoutSuccessModal = document.getElementById('checkoutSuccessModal');
const saleDetailModal = document.getElementById('saleDetailModal');
const editSaleModal = document.getElementById('editSaleModal');
const receiptDetails = document.getElementById('receiptDetails');
const saleDetailContent = document.getElementById('saleDetailContent');
const editSaleContent = document.getElementById('editSaleContent');
const editCartItems = document.getElementById('editCartItems');
const editCartTotal = document.getElementById('editCartTotal');
const printReceiptBtn = document.getElementById('printReceiptBtn');
const newSaleBtn = document.getElementById('newSaleBtn');
const deleteSaleBtn = document.getElementById('deleteSaleBtn');
const updateSaleBtn = document.getElementById('updateSaleBtn');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const closeModalBtns = document.querySelectorAll('.close');
const cashierNameModal = document.getElementById('cashierNameModal');
const cashierNameForm = document.getElementById('cashierNameForm');
const cashierNameDisplay = document.getElementById('cashierNameDisplay');
const cashierShiftDisplay = document.getElementById('cashierShiftDisplay');
const cashierShiftSelect = document.getElementById('cashierShift');
const viewCashierHistoryBtn = document.getElementById('viewCashierHistoryBtn');
const sidebar = document.getElementById('sidebar');
const sidebarToggle = document.getElementById('sidebarToggle');
const mainContent = document.getElementById('mainContent');
const toggleIcon = document.getElementById('toggleIcon');

// 库存管理DOM元素
const inventoryCategoryFilter = document.getElementById('inventoryCategoryFilter');
const inventoryStockFilter = document.getElementById('inventoryStockFilter');
const refreshInventoryBtn = document.getElementById('refreshInventoryBtn');
const inventoryTableBody = document.getElementById('inventoryTableBody');
const updateStockModal = document.getElementById('updateStockModal');
const updateStockForm = document.getElementById('updateStockForm');
const stockHistoryModal = document.getElementById('stockHistoryModal');
const stockHistoryContent = document.getElementById('stockHistoryContent');
const addProductBtn = document.getElementById('addProductBtn');
const addProductModal = document.getElementById('addProductModal');
const addProductForm = document.getElementById('addProductForm');
const shiftFilter = document.getElementById('shiftFilter');
const inventorySearchInput = document.getElementById('inventorySearchInput'); // 添加库存搜索输入框

// Stock History DOM 元素
const stockHistoryDatePicker = document.getElementById('stockHistoryDatePicker');
const refreshStockHistoryBtn = document.getElementById('refreshStockHistoryBtn');
const stockHistoryTableBody = document.getElementById('stockHistoryTableBody');
const stockHistoryTitle = document.getElementById('stockHistoryTitle');
const totalItemsReceived = document.getElementById('totalItemsReceived');
const totalQuantityReceived = document.getElementById('totalQuantityReceived');
const lastReceiptTime = document.getElementById('lastReceiptTime');

// Pending Transfers DOM 元素
const pendingTransfersTableBody = document.getElementById('pendingTransfersTableBody');
const refreshPendingTransfersBtn = document.getElementById('refreshPendingTransfersBtn');

// 页面加载时初始化
window.addEventListener('DOMContentLoaded', () => {
    // 应用购物车样式优化 - 增加可视项目数量
    const cartItemsStyle = document.createElement('style');
    cartItemsStyle.textContent = `
        .cart-items {
            max-height: 800px !important; /* 强制使用更大的高度 */
            height: auto !important;
        }
        .sidebar.collapsed ~ .content .cart-items {
            max-height: 900px !important;
        }
        .cart-container {
            max-height: none !important;
            height: auto !important;
            overflow: visible !important;
            display: flex !important;
            flex-direction: column !important;
        }
        /* 使购物车项目更紧凑 */
        .cart-item {
            flex-shrink: 0 !important;
            margin-bottom: 8px !important;
            padding: 8px !important;
        }
        .cart-item-header {
            margin-bottom: 4px !important;
            padding-bottom: 4px !important;
        }
        .cart-item-name {
            font-size: 14px !important;
        }
        .cart-item-price {
            font-size: 12px !important;
        }
        .cart-item-total {
            font-size: 14px !important;
        }
        /* 压缩购物车中的其他元素以便显示更多商品 */
        .cart-discount, .cart-summary {
            margin-top: 5px !important;
            padding: 5px !important;
        }
        /* 缩小折扣控制区域 */
        .discount-type-selector {
            gap: 5px !important;
            margin-bottom: 5px !important;
            flex-direction: row !important;
        }
        .discount-type-selector label {
            font-size: 12px !important;
            gap: 2px !important;
        }
        .discount-control {
            gap: 5px !important;
            margin: 3px 0 !important;
        }
        .discount-control label {
            font-size: 12px !important;
            flex: 0.8 !important;
        }
        .discount-control input {
            padding: 4px !important;
            font-size: 12px !important;
        }
        .discount-control button {
            padding: 4px 8px !important;
            font-size: 12px !important;
        }
        .discount-control button .material-icons {
            font-size: 14px !important;
        }
        /* 紧凑摘要区域 */
        .cart-summary {
            margin-top: 5px !important;
            border: none !important;
        }
        .summary-row {
            margin-bottom: 4px !important;
            padding-bottom: 4px !important;
            font-size: 13px !important;
        }
        .summary-row.total {
            padding-top: 4px !important;
            margin-top: 4px !important;
            font-size: 14px !important;
        }
        /* 全新和谐按钮样式 */
        .cart-actions {
            margin-top: 5px !important;
            gap: 8px !important;
            display: flex !important;
        }
        /* 清空购物车按钮 */
        #clearCartBtn {
            background-color: transparent !important;
            border: 1px solid #e0e0e0 !important;
            color: #555 !important;
            padding: 8px 12px !important;
            border-radius: 6px !important;
            font-size: 13px !important;
            transition: all 0.2s ease !important;
            flex: 0.6 !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            gap: 5px !important;
        }
        #clearCartBtn:hover {
            background-color: #f5f5f5 !important;
            border-color: #ddd !important;
            color: #e74c3c !important;
        }
        #clearCartBtn i {
            font-size: 16px !important;
        }
        /* 结账按钮 */
        .checkout-btn {
            background: linear-gradient(135deg, #26c6da, #00acc1) !important;
            color: white !important;
            border: none !important;
            padding: 8px 12px !important;
            border-radius: 6px !important;
            font-size: 14px !important;
            font-weight: 500 !important;
            transition: all 0.2s ease !important;
            flex: 1 !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            gap: 5px !important;
            box-shadow: 0 2px 4px rgba(0,0,0,0.1) !important;
        }
        .checkout-btn:hover {
            background: linear-gradient(135deg, #00acc1, #0097a7) !important;
            transform: translateY(-1px) !important;
            box-shadow: 0 4px 8px rgba(0,0,0,0.15) !important;
        }
        .checkout-btn i {
            font-size: 18px !important;
        }
        .checkout-btn:disabled {
            background: linear-gradient(135deg, #b2ebf2, #80deea) !important;
            color: rgba(255,255,255,0.8) !important;
            cursor: not-allowed !important;
            transform: none !important;
            box-shadow: none !important;
        }
        /* 缩小总计区域 */
        .cart-total {
            margin: 8px 0 !important;
            padding-top: 8px !important;
            font-size: 1em !important;
        }
        /* 折扣按钮样式 */
        .toggle-discount-btn {
            border-radius: 50% !important;
            width: 26px !important;
            height: 26px !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            background-color: #f5f5f5 !important;
            transition: all 0.2s ease !important;
        }
        .toggle-discount-btn:hover {
            background-color: #e0f7fa !important;
            transform: scale(1.1) !important;
        }
        .toggle-discount-btn i {
            color: #0097a7 !important;
        }
        .toggle-discount-btn.active i {
            color: #d81b60 !important;
        }
        @media (max-width: 1024px) and (min-width: 768px) {
            .cart-items {
                max-height: 700px !important;
            }
        }
    `;
    document.head.appendChild(cartItemsStyle);

    // 检查用户是否登录
    const user = JSON.parse(localStorage.getItem('user') || '{}');
    const userRole = localStorage.getItem('role');
    const userStoreId = localStorage.getItem('store_id');

    if (!user.uid || userRole !== 'staff' || !userStoreId) {
        // 如果用户未登录或不是店员，重定向到登录页面
        window.location.href = '../index.html';
        return;
    }

    // 获取并显示用户名
    getUserInfo(user.uid).then(userInfo => {
        if (userInfo && userInfo.name) {
            document.getElementById('userName').textContent = userInfo.name;
        } else {
            // 如果没有设置名字，使用邮箱名作为默认
            document.getElementById('userName').textContent = user.email.split('@')[0];
        }
    });

    // 加载店铺信息后再加载商品数据，保证storeData已就绪
    loadStoreInfo(userStoreId).then(() => {
        // 初始化支付方式（需读取店铺的支付配置）
        initPaymentSection();
        // 实时监听 Admin 后台对支付方式的勾选/银行配置改动，POS cart 立即同步
        watchStorePaymentSettings(userStoreId);
        loadProducts(userStoreId);
    });

    // 银行 logo（与 Admin 共用 bankLogos 节点），加载完会自动重绘支付区与销售历史
    loadBankLogos();

    // 加载最后一个账单号
    loadLastBillNumber();

    // 加载收银员历史记录
    loadCashierHistory();

    // 检查收银员姓名和班次是否已经设置
    cashierName = localStorage.getItem('cashierName');
    cashierShift = localStorage.getItem('cashierShift');

    if (cashierName) {
        cashierNameDisplay.textContent = cashierName;
        // 从 localStorage 恢复头像
        let savedAvatar = null;
        try {
            savedAvatar = JSON.parse(localStorage.getItem('cashierAvatar') || 'null');
        } catch (e) { savedAvatar = null; }
        updateCashierProfileAvatar(cashierName, savedAvatar);
    } else {
        cashierNameDisplay.textContent = 'Not set';
    }

    if (cashierShift) {
        cashierShiftDisplay.textContent = cashierShift;
    } else {
        cashierShiftDisplay.textContent = 'Not set';
    }

    if (!cashierName || !cashierShift) {
        // 如果没有设置，显示登录模态框
        openCashierLogin();
    }

    // 初始化事件监听器
    initEventListeners();

    // 更新当前时间
    updateDateTime();
    setInterval(updateDateTime, 1000);

    // 恢复侧边栏状态
    const savedSidebarState = localStorage.getItem('sidebarCollapsed');
    if (savedSidebarState === 'true') {
        toggleSidebar();
    }

    // 检查简化模式状态
    checkSimpleModeOnLoad();

    // 恢复热销商品状态
    restoreHotItemsState();
});

// 获取用户信息
function getUserInfo(userId) {
    return database.ref(`users/${userId}`).once('value')
        .then(snapshot => {
            return snapshot.val();
        })
        .catch(error => {
            console.error('获取用户信息出错:', error);
            return null;
        });
}

// 加载店铺信息
function loadStoreInfo(storeId) {
    return database.ref(`stores/${storeId}`).once('value')
        .then(snapshot => {
            const store = snapshot.val() || { name: 'Unknown Store' };
            storeData = store;
            // 店铺节点里带着 logo 镜像（staff 一定有读权限），先合并进来
            applyStoreBankLogos(store);
            // 不再更新storeName元素，因为已在UI中移除
            document.title = `POS - ${store.name}`; // 仅更新页面标题
            return store;
        })
        .catch(error => {
            console.error('Failed to load store information:', error);
            return { name: 'Unknown Store' };
        });
}

// 实时监听 Admin 后台对店铺支付方式的勾选/银行配置。
// Admin 在 admin.html 勾选某个支付方式（或增删银行）后，会写到 stores/{id}/paymentSettings；
// 这里用 on('value') 订阅同一路径，改动即时同步到 POS，购物车支付区无需刷新即可重绘。
function watchStorePaymentSettings(storeId) {
    try {
        const ref = database.ref(`stores/${storeId}/paymentSettings`);
        if (!ref || typeof ref.on !== 'function') return;
        ref.on('value', snapshot => {
            const ps = snapshot.val() || {};
            if (!storeData || typeof storeData !== 'object') storeData = {};
            storeData.paymentSettings = ps;

            // renderPaymentOptions 内部会按最新 enabled/banks 重绘支付按钮、银行下拉、
            // 分批付款区与提示文案，并对已选但被禁用的方式自动回退，无需重复绑定事件。
            if (typeof renderPaymentOptions === 'function') renderPaymentOptions();
        }, err => console.warn('[PaymentSettings] listen failed:', err));
    } catch (err) {
        console.warn('[PaymentSettings] listen failed:', err);
    }
}

// 加载店铺商品
function loadProducts(storeId) {
    console.log("开始加载店铺商品，店铺ID:", storeId);

    // 显示加载中状态
    productGrid.innerHTML = '<div class="loading-indicator"><i class="material-icons">hourglass_empty</i> Loading products...</div>';

    // 使用优化的函数获取店铺产品
    getStoreProductsOptimized(storeId)
        .then(storeProducts => {
            console.log(`获取到${Object.keys(storeProducts).length}个商品`);
            products = storeProducts;

            // 提取所有唯一的类别
            extractCategories();

            // 填充类别过滤器
            populateCategoryFilter();

            // 如果有选择的类别且不是"全部"，使用按类别查询进一步优化
            if (currentCategory && currentCategory !== 'all') {
                return getProductsByCategory(storeId, currentCategory);
            } else {
                return products; // 返回所有商品
            }
        })
        .then(filteredProducts => {
            // 如果使用了按类别过滤，更新产品列表
            if (currentCategory && currentCategory !== 'all') {
                console.log(`按类别"${currentCategory}"过滤后剩余${Object.keys(filteredProducts).length}个商品`);
                products = filteredProducts;
            }

            // 渲染产品列表
            renderProducts();

            // 加载热销商品
            loadHotItems();
        })
        .catch(error => {
            console.error('加载商品失败:', error);
            productGrid.innerHTML = '<div class="error-message"><i class="material-icons">error</i> Failed to load products. Please refresh the page and try again.</div>';
        });
}

// 提取所有唯一的类别
function extractCategories() {
    categories = ['all']; // 重置类别，始终包括"全部"选项

    Object.values(products).forEach(product => {
        if (product.category && !categories.includes(product.category)) {
            categories.push(product.category);
        }
    });

    console.log('Available categories:', categories);
}

// 填充类别过滤器下拉菜单
function populateCategoryFilter() {
    // 清空除了"All Categories"外的所有选项
    while (categoryFilter.options.length > 1) {
        categoryFilter.remove(1);
    }

    // 添加类别选项
    categories.forEach(category => {
        if (category !== 'all') {
            const option = document.createElement('option');
            option.value = category;
            option.textContent = category;
            categoryFilter.appendChild(option);
        }
    });
}

// 渲染商品列表
function renderProducts(searchQuery = '') {
    console.log("渲染产品列表，搜索查询:", searchQuery); // 添加调试日志
    
    const posLayoutContainer = document.querySelector('.pos-grid');
    const categoryGrid = document.getElementById('categoryGrid');
    const categoryGridDivider = document.getElementById('categoryGridDivider');
    
    const isFoodMode = storeData && storeData.posLayout === 'food';
    
    if (isFoodMode) {
        if (posLayoutContainer) {
            posLayoutContainer.classList.add('food-mode-active');
        }
        if (categoryGrid) {
            categoryGrid.style.display = 'grid';
            renderCategoryGridButtons();
        }
        if (categoryGridDivider) {
            categoryGridDivider.style.display = 'flex';
        }
    } else {
        if (posLayoutContainer) {
            posLayoutContainer.classList.remove('food-mode-active');
        }
        if (categoryGrid) {
            categoryGrid.style.display = 'none';
        }
        if (categoryGridDivider) {
            categoryGridDivider.style.display = 'none';
        }
    }
    
    productGrid.innerHTML = '';

    if (Object.keys(products).length === 0) {
        productGrid.innerHTML = '<div class="no-products">No products available</div>';
        return;
    }

    // 先按类别筛选
    let filteredProducts = currentCategory === 'all'
        ? Object.entries(products)
        : Object.entries(products).filter(([_, product]) => product.category === currentCategory);

    // 如果有搜索查询，再按搜索条件筛选
    if (searchQuery && searchQuery.trim() !== '') {
        console.log("应用搜索过滤，过滤前产品数:", filteredProducts.length); // 添加调试日志
        const query = searchQuery.toLowerCase().trim();
        filteredProducts = filteredProducts.filter(([id, product]) =>
            product.name.toLowerCase().includes(query) ||
            id.toLowerCase().includes(query) ||
            (product.description && product.description.toLowerCase().includes(query))
        );
        console.log("过滤后产品数:", filteredProducts.length); // 添加调试日志
    }

    if (filteredProducts.length === 0) {
        const noProductsMessage = document.createElement('div');
        noProductsMessage.className = 'no-products';
        noProductsMessage.innerHTML = `
            <i class="material-icons">search_off</i>
            <p>No products found</p>
            ${searchQuery ? '<p>Try a different search term or category</p>' : ''}
        `;
        productGrid.appendChild(noProductsMessage);
        return;
    }

    console.log(`准备渲染${filteredProducts.length}个产品`); // 添加调试日志

    filteredProducts.forEach(([productId, product]) => {
        // 获取库存，如果不存在则显示为"无库存"
        const isInfinite = product.saleUnit === 'infinite';
        const stock = isInfinite ? 'Unlimited' : (product.stock !== undefined ? product.stock : 'N/A');
        const stockClass = isInfinite ? 'stock-available' : getStockStatusClass(stock);
        const saleUnit = product.saleUnit || 'piece';
        const isWeightSale = saleUnit === 'weight';

        // 计算显示价格（如果启用促销价格则使用促销价格，否则使用正常价格）
        const displayPrice = (product.promotionEnabled && product.promotionPrice !== null && product.promotionPrice !== undefined)
            ? product.promotionPrice
            : product.price;
        const hasPromotion = product.promotionEnabled && product.promotionPrice !== null && product.promotionPrice !== undefined;

        const productElement = document.createElement('div');
        productElement.className = 'product-item';
        if (isWeightSale) {
            productElement.classList.add('weight-product');
        }
        if (hasPromotion) {
            productElement.classList.add('promotion-product');
        }
        productElement.dataset.id = productId;
        productElement.dataset.price = displayPrice; // 存储实际使用的价格
        productElement.innerHTML = `
            <div class="product-name">${product.name}${hasPromotion ? ' <span style="color: #f44336; font-size: 0.85em;"><i class="material-icons" style="font-size: 14px; vertical-align: middle;">local_offer</i></span>' : ''}</div>
            <div class="product-category">${product.category || 'Uncategorized'}</div>
            <div class="product-price">${hasPromotion ? `<div style="display: flex; flex-direction: column; align-items: center; gap: 2px;"><span style="text-decoration: line-through; color: #999; font-size: 0.85em;">RM${product.price.toFixed(2)}</span><span style="color: #f44336; font-weight: bold;">RM${displayPrice.toFixed(2)}</span></div>` : `RM${displayPrice.toFixed(2)}`}</div>
            <div class="product-stock ${stockClass}">${isInfinite ? 'Unlimited' : `Stock: ${stock}${isWeightSale ? 'kg' : ''}`}</div>
        `;

        // 如果库存为0或不存在，并且不是无限库存商品，禁用点击事件
        if (!isInfinite && stock !== 'N/A' && stock <= 0) {
            productElement.classList.add('out-of-stock');
        } else {
            productElement.addEventListener('click', () => addToCart(productId));
        }

        productGrid.appendChild(productElement);
    });

    // 如果是食品模式，并且有渲染的产品，在末尾添加一个绿色的“Payment”快捷结算按钮
    if (isFoodMode) {
        const paymentElement = document.createElement('div');
        paymentElement.className = 'product-item payment-button-item';
        paymentElement.innerHTML = `
            <div class="product-name" style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%;">
                <i class="material-icons" style="font-size: 28px; margin-bottom: 4px;">payment</i>
                <span>Payment</span>
            </div>
        `;
        paymentElement.addEventListener('click', () => {
            if (cart.length === 0) {
                alert('Cart is empty. Please add products first.');
            } else {
                checkout();
            }
        });
        productGrid.appendChild(paymentElement);
    }

    // 更新热销商品显示（确保库存状态正确）
    if (hotItems.length > 0) {
        renderHotItems();
    }
}

// 渲染分类布局下的分类按钮网格
function renderCategoryGridButtons() {
    const categoryGrid = document.getElementById('categoryGrid');
    if (!categoryGrid) return;
    
    categoryGrid.innerHTML = '';
    
    categories.forEach(category => {
        const catBtn = document.createElement('div');
        catBtn.className = 'category-grid-item';
        if (category === currentCategory) {
            catBtn.classList.add('active');
        }
        
        let displayName = category;
        if (category === 'all') {
            displayName = 'All';
        }
        
        catBtn.innerHTML = `<span>${displayName}</span>`;
        catBtn.addEventListener('click', () => {
            filterProductsByCategory(category);
        });
        
        categoryGrid.appendChild(catBtn);
    });
}

// 获取库存状态的CSS类
function getStockStatusClass(stock) {
    if (stock === 'N/A') return 'stock-unknown';
    if (stock <= 0) return 'stock-out';
    if (stock < 10) return 'stock-low';
    return 'stock-available';
}

// 初始化事件监听器
function initEventListeners() {
    // 商品搜索和过滤
    if (productSearch) {
        console.log("找到搜索框元素:", productSearch); // 添加调试日志

        // 添加输入事件监听器
        productSearch.addEventListener('input', filterProducts);

        // 添加焦点事件监听器
        productSearch.addEventListener('focus', () => {
            productSearch.parentElement.classList.add('active');
        });

        // 添加失焦事件监听器
        productSearch.addEventListener('blur', () => {
            productSearch.parentElement.classList.remove('active');
        });

        // 添加点击搜索图标触发输入框焦点的效果
        const searchIcon = productSearch.parentElement.querySelector('.material-icons');
        if (searchIcon) {
            searchIcon.addEventListener('click', () => {
                productSearch.focus();
            });
        }
    } else {
        console.error("未找到搜索框元素!"); // 添加错误日志
    }

    // 类别过滤器事件
    if (categoryFilter) {
        categoryFilter.addEventListener('change', function () {
            const selectedCategory = this.value;
            filterProductsByCategory(selectedCategory);
        });
    }

    // 导航菜单
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const targetView = item.dataset.view;
            switchView(targetView);
        });
    });

    // 购物车按钮
    clearCartBtn.addEventListener('click', clearCart);
    checkoutBtn.addEventListener('click', checkout);

    // 收银员相关
    initCashierLogin();
    viewCashierHistoryBtn.addEventListener('click', showCashierHistory);

    // 侧边栏折叠相关
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', toggleSidebar);
    }

    // 销售历史 - 移除日期过滤器事件，仅保留班次过滤
    if (shiftFilter) {
        shiftFilter.addEventListener('change', () => {
            selectedShift = shiftFilter.value;

            // 使用缓存的销售数据进行过滤，避免重新下载
            if (cachedSalesData) {
                console.log(`使用缓存的销售数据，按班次 "${selectedShift}" 过滤`);

                // 如果选择了特定班次，根据班次过滤数据
                if (selectedShift !== 'all') {
                    const filteredSales = {};
                    Object.keys(cachedSalesData).forEach(saleId => {
                        if (cachedSalesData[saleId].cashierShift === selectedShift) {
                            filteredSales[saleId] = cachedSalesData[saleId];
                        }
                    });
                    salesData = filteredSales;
                    renderSalesTable(filteredSales);
                } else {
                    // 如果选择"所有班次"，则显示所有数据
                    salesData = cachedSalesData;
                    renderSalesTable(cachedSalesData);
                }

                // 不需要重新获取日销售汇总，因为它包含所有班次的总计
                // summary已经包含了班次分项统计
            } else {
                // 如果没有缓存数据（例如首次加载），则正常加载
                loadSalesHistory();
            }
        });
    }

    // 模态框
    closeModalBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const modal = btn.closest('.modal');
            hideModal(modal);
        });
    });

    // 点击模态框外部关闭
    window.addEventListener('click', event => {
        const modals = document.querySelectorAll('.modal');
        modals.forEach(modal => {
            if (event.target === modal) {
                hideModal(modal);
            }
        });
    });

    // 结账成功模态框按钮 - 简化为只有OK按钮（在showSuccessModal函数中动态创建）

    // 销售详情模态框按钮
    deleteSaleBtn.addEventListener('click', deleteSale);

    // 销售详情里的「Edit Payment」
    const editPaymentFromDetailsBtn = document.getElementById('editPaymentBtn');
    if (editPaymentFromDetailsBtn) {
        editPaymentFromDetailsBtn.addEventListener('click', () => {
            if (currentSaleId) openEditPaymentModal(currentSaleId);
        });
    }

    // 编辑支付方式弹窗（销售历史操作列）
    initEditPaymentModal();

    // 编辑销售模态框按钮
    updateSaleBtn.addEventListener('click', updateSale);
    cancelEditBtn.addEventListener('click', () => hideModal(editSaleModal));

    // 库存管理相关事件监听
    if (inventoryCategoryFilter) {
        inventoryCategoryFilter.addEventListener('change', loadInventory);
    }
    if (inventoryStockFilter) {
        inventoryStockFilter.addEventListener('change', loadInventory);
    }
    if (refreshInventoryBtn) {
        refreshInventoryBtn.addEventListener('click', loadInventory);
    }
    if (updateStockForm) {
        updateStockForm.addEventListener('submit', handleUpdateStock);
    }

    // 添加商品按钮事件监听
    if (addProductBtn) {
        addProductBtn.addEventListener('click', () => {
            // 生成自动产品ID并显示模态框
            generateProductId().then(productId => {
                document.getElementById('productId').value = productId;
                showModal(addProductModal);
                // 确保正确设置库存输入框的step属性
                updateStockInputStep();
            });
        });
    }

    // 添加商品表单提交事件
    if (addProductForm) {
        addProductForm.addEventListener('submit', handleAddProduct);
    }

    // Stock History 相关事件监听
    if (stockHistoryDatePicker) {
        // 设置默认日期为今天
        const today = new Date().toISOString().split('T')[0];
        stockHistoryDatePicker.value = today;

        stockHistoryDatePicker.addEventListener('change', () => {
            loadStockHistoryView();
        });
    }

    if (refreshStockHistoryBtn) {
        refreshStockHistoryBtn.addEventListener('click', () => {
            loadStockHistoryView();
        });
    }

    // 待处理转移请求相关事件监听
    if (refreshPendingTransfersBtn) {
        refreshPendingTransfersBtn.addEventListener('click', () => {
            loadPendingTransfers();
        });
    }

    // 班次过滤监听器
    if (shiftFilter) {
        shiftFilter.addEventListener('change', () => {
            selectedShift = shiftFilter.value;
            loadSalesHistory(selectedDate);
        });
    }

    // 添加拆分免费按钮事件监听
    document.querySelectorAll('.split-quantity-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const index = parseInt(btn.dataset.index);
            showSplitFreeDialog(index);
        });
    });

    // 添加编辑重量按钮事件监听
    document.querySelectorAll('.edit-weight-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const index = parseInt(btn.dataset.index);
            showEditWeightDialog(index);
        });
    });

    // 简化模式按钮事件监听
    const simpleModeBtn = document.getElementById('simpleModeBtn');
    if (simpleModeBtn) {
        simpleModeBtn.addEventListener('click', toggleSimpleMode);
    }

    // 热销商品相关事件监听
    const hotItemsToggle = document.getElementById('hotItemsToggle');
    if (hotItemsToggle) {
        hotItemsToggle.addEventListener('click', toggleHotItemsSection);
    }

    // 热销商品管理按钮
    const manageHotItemsBtn = document.getElementById('manageHotItemsBtn');
    if (manageHotItemsBtn) {
        manageHotItemsBtn.addEventListener('click', showHotItemsManageModal);
    }

    // 热销商品搜索
    const hotItemsSearch = document.getElementById('hotItemsSearch');
    if (hotItemsSearch) {
        hotItemsSearch.addEventListener('input', renderAvailableProducts);
    }

    // 保存热销商品设置按钮
    const saveHotItemsBtn = document.getElementById('saveHotItemsBtn');
    if (saveHotItemsBtn) {
        saveHotItemsBtn.addEventListener('click', saveHotItemsSettings);
    }

    // 关闭热销商品管理模态框
    const closeHotItemsManageBtn = document.getElementById('closeHotItemsManageBtn');
    if (closeHotItemsManageBtn) {
        closeHotItemsManageBtn.addEventListener('click', () => {
            hideModal(document.getElementById('hotItemsManageModal'));
        });
    }

    // 添加库存搜索框事件监听器
    if (inventorySearchInput) {
        inventorySearchInput.addEventListener('input', () => {
            loadInventory();
        });
    }
}

// 动态渲染班次统计卡片
function renderShiftCards(shiftCount, shiftData) {
    const container = document.getElementById('shiftsSummaryContainer');
    if (!container) return;

    // 根据班次数量切换样式类
    container.classList.toggle('three-shifts', shiftCount === 3);

    let html = '';
    
    // 1st Shift
    const s1 = shiftData['1st Shift'] || { amount: 0, count: 0 };
    html += `
        <div class="summary-card" style="color: #2e7d32;">
            <div class="summary-icon"><i class="material-icons">looks_one</i></div>
            <div class="summary-content">
                <h3>1st Shift Sales</h3>
                <div class="summary-value" id="firstShiftSalesAmount">RM${s1.amount.toFixed(2)}</div>
                <div class="summary-subtitle">Transactions: <span id="firstShiftTransactions">${s1.count}</span></div>
            </div>
        </div>
    `;

    // 2nd Shift
    const s2 = shiftData['2nd Shift'] || { amount: 0, count: 0 };
    html += `
        <div class="summary-card" style="color: #1565c0;">
            <div class="summary-icon"><i class="material-icons">looks_two</i></div>
            <div class="summary-content">
                <h3>2nd Shift Sales</h3>
                <div class="summary-value" id="secondShiftSalesAmount">RM${s2.amount.toFixed(2)}</div>
                <div class="summary-subtitle">Transactions: <span id="secondShiftTransactions">${s2.count}</span></div>
            </div>
        </div>
    `;

    // 3rd Shift
    if (shiftCount === 3) {
        const s3 = shiftData['3rd Shift'] || { amount: 0, count: 0 };
        html += `
            <div class="summary-card" style="color: #e65100;">
                <div class="summary-icon"><i class="material-icons">looks_3</i></div>
                <div class="summary-content">
                    <h3>3rd Shift Sales</h3>
                    <div class="summary-value" id="thirdShiftSalesAmount">RM${s3.amount.toFixed(2)}</div>
                    <div class="summary-subtitle">Transactions: <span id="thirdShiftTransactions">${s3.count}</span></div>
                </div>
            </div>
        `;
    }

    container.innerHTML = html;
}

// 切换视图
function switchView(viewName) {
    // 更新导航菜单激活状态
    navItems.forEach(item => {
        if (item.dataset.view === viewName) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });

    // 更新视图标题
    switch (viewName) {
        case 'sales':
            viewTitle.textContent = 'Sales System';
            break;
        case 'salesHistory':
            viewTitle.textContent = 'Today\'s Sales History';
            // 切换到销售历史视图时清除已缓存的数据，确保显示最新数据
            cachedSalesData = null;
            // 加载销售历史
            loadSalesHistory();
            break;
        case 'inventory':
            viewTitle.textContent = 'Inventory Management';
            // 加载库存数据
            loadInventory();
            break;
        case 'stockHistory':
            viewTitle.textContent = 'Stock History';
            // 加载进货记录
            loadStockHistoryView();
            break;
        case 'pendingTransfers':
            viewTitle.textContent = 'Pending Transfer Requests';
            // 加载待处理转移请求
            loadPendingTransfers();
            break;
    }

    // 显示对应的视图
    views.forEach(view => {
        if (view.id === `${viewName}View`) {
            view.classList.add('active');
        } else {
            view.classList.remove('active');
        }
    });
}

// 加载销售历史数据
function loadSalesHistory() {
    // 始终使用当前日期
    const currentDate = getCurrentDate();
    console.log("加载今日销售历史，日期:", currentDate);

    const userStoreId = localStorage.getItem('store_id');
    if (!userStoreId) {
        console.error("加载销售历史失败: 未找到店铺ID");
        return;
    }

    // 获取选中的班次过滤条件
    const selectedShift = shiftFilter ? shiftFilter.value : 'all';

    // 显示加载中状态
    salesTableBody.innerHTML = '<tr><td colspan="10" class="loading-message">Loading sales data...</td></tr>';

    // 使用优化的函数获取按日期的所有销售记录（无视班次过滤，获取全部数据）
    getSalesByDateOptimized(userStoreId, currentDate)
        .then(allSales => {
            console.log(`获取到${Object.keys(allSales).length}条销售记录`);

            // 缓存所有班次的完整销售数据
            cachedSalesData = allSales;

            // 根据选定的班次过滤销售数据
            let filteredSales = allSales;
            if (selectedShift !== 'all') {
                filteredSales = {};
                Object.keys(allSales).forEach(saleId => {
                    if (allSales[saleId].cashierShift === selectedShift) {
                        filteredSales[saleId] = allSales[saleId];
                    }
                });
            }

            // 存储过滤后的销售数据到全局变量
            salesData = filteredSales;

            // 渲染表格显示数据
            renderSalesTable(filteredSales);

            // 加载每日销售汇总数据，并将完整销售数据传递给它
            return getDailySalesSummary(userStoreId, currentDate)
                .then(summary => {
                    // 将已获取的销售数据传递给updateSalesSummary函数
                    updateSalesSummary(summary, allSales);
                    return null; // 避免链式返回
                });
        })
        .catch(error => {
            console.error("加载销售历史失败:", error);
            salesTableBody.innerHTML = `<tr><td colspan="10" class="error-message">Failed to load sales data: ${error.message}</td></tr>`;
        });
}

// 更新销售汇总信息显示
function updateSalesSummary(summary, existingSales = null) {
    if (existingSales) {
        // 直接从获取到的销售记录（数据源的真理）计算汇总信息，避免从race-condition-prone的daily_sales获取不准的数据
        let totalSales = 0;
        let transactionCount = 0;
        let firstShiftSales = 0;
        let firstShiftCount = 0;
        let secondShiftSales = 0;
        let secondShiftCount = 0;
        let thirdShiftSales = 0;
        let thirdShiftCount = 0;
        let discountCount = 0;
        let discountAmount = 0;

        Object.values(existingSales).forEach(sale => {
            const amount = Number(sale.total_amount || 0);
            totalSales += amount;
            transactionCount++;

            // 按班次统计
            if (sale.cashierShift === '1st Shift') {
                firstShiftSales += amount;
                firstShiftCount++;
            } else if (sale.cashierShift === '2nd Shift') {
                secondShiftSales += amount;
                secondShiftCount++;
            } else if (sale.cashierShift === '3rd Shift') {
                thirdShiftSales += amount;
                thirdShiftCount++;
            }

            // 计算折扣
            if ((sale.discountPercent && sale.discountPercent > 0) ||
                (sale.discountAmount && sale.discountAmount > 0)) {
                discountCount++;
                if (sale.discountType === 'percent' && sale.discountPercent) {
                    discountAmount += (sale.subtotal * sale.discountPercent / 100);
                } else if (sale.discountType === 'amount' && sale.discountAmount) {
                    discountAmount += sale.discountAmount;
                }
            }
        });

        document.getElementById('totalSalesAmount').textContent = `RM${totalSales.toFixed(2)}`;
        document.getElementById('totalTransactions').textContent = transactionCount;

        const shiftCount = (storeData && storeData.shiftCount !== undefined) ? parseInt(storeData.shiftCount) : 2;
        renderShiftCards(shiftCount, {
            '1st Shift': { amount: firstShiftSales, count: firstShiftCount },
            '2nd Shift': { amount: secondShiftSales, count: secondShiftCount },
            '3rd Shift': { amount: thirdShiftSales, count: thirdShiftCount }
        });

        document.getElementById('discountedSalesCount').textContent = discountCount;
        document.getElementById('totalDiscountAmount').textContent = `RM${discountAmount.toFixed(2)}`;
    } else {
        // 回退逻辑，如果没有传入existingSales才使用summary
        document.getElementById('totalSalesAmount').textContent = `RM${(summary.total_sales || 0).toFixed(2)}`;
        document.getElementById('totalTransactions').textContent = summary.transaction_count || 0;

        // 更新班次销售额
        const firstShiftData = summary.shifts && summary.shifts['1st Shift'] ? summary.shifts['1st Shift'] : { total_sales: 0, transaction_count: 0 };
        const secondShiftData = summary.shifts && summary.shifts['2nd Shift'] ? summary.shifts['2nd Shift'] : { total_sales: 0, transaction_count: 0 };
        const thirdShiftData = summary.shifts && summary.shifts['3rd Shift'] ? summary.shifts['3rd Shift'] : { total_sales: 0, transaction_count: 0 };

        const shiftCount = (storeData && storeData.shiftCount !== undefined) ? parseInt(storeData.shiftCount) : 2;
        renderShiftCards(shiftCount, {
            '1st Shift': { amount: firstShiftData.total_sales || 0, count: firstShiftData.transaction_count || 0 },
            '2nd Shift': { amount: secondShiftData.total_sales || 0, count: secondShiftData.transaction_count || 0 },
            '3rd Shift': { amount: thirdShiftData.total_sales || 0, count: thirdShiftData.transaction_count || 0 }
        });
    }
}

// 获取每日折扣销售信息
function getDailySalesDiscountInfo(storeId, date, existingSales = null) {
    return new Promise((resolve, reject) => {
        // 如果已有销售数据，直接使用，不再重复下载
        if (existingSales) {
            let discountCount = 0;
            let discountAmount = 0;

            Object.values(existingSales).forEach(sale => {
                // 如果有折扣
                if ((sale.discountPercent && sale.discountPercent > 0) ||
                    (sale.discountAmount && sale.discountAmount > 0)) {
                    discountCount++;

                    // 计算折扣金额
                    if (sale.discountType === 'percent' && sale.discountPercent) {
                        const discount = (sale.subtotal * sale.discountPercent / 100);
                        discountAmount += discount;
                    } else if (sale.discountType === 'amount' && sale.discountAmount) {
                        discountAmount += sale.discountAmount;
                    }
                }
            });

            resolve({
                count: discountCount,
                amount: discountAmount
            });
        } else {
            // 如果没有现有数据，则需要重新下载
            getSalesByDateOptimized(storeId, date)
                .then(sales => {
                    let discountCount = 0;
                    let discountAmount = 0;

                    Object.values(sales).forEach(sale => {
                        // 如果有折扣
                        if ((sale.discountPercent && sale.discountPercent > 0) ||
                            (sale.discountAmount && sale.discountAmount > 0)) {
                            discountCount++;

                            // 计算折扣金额
                            if (sale.discountType === 'percent' && sale.discountPercent) {
                                const discount = (sale.subtotal * sale.discountPercent / 100);
                                discountAmount += discount;
                            } else if (sale.discountType === 'amount' && sale.discountAmount) {
                                discountAmount += sale.discountAmount;
                            }
                        }
                    });

                    resolve({
                        count: discountCount,
                        amount: discountAmount
                    });
                })
                .catch(error => reject(error));
        }
    });
}

// 渲染销售记录表格
function renderSalesTable(sales) {
    // 记录这次渲染的数据，银行 logo 到位后可原地重绘
    lastRenderedSalesTable = sales || null;

    // 添加样式确保操作按钮水平排列
    if (!document.getElementById('action-buttons-style')) {
        const style = document.createElement('style');
        style.id = 'action-buttons-style';
        style.textContent = `
            .action-buttons {
                display: flex;
                flex-direction: row;
                justify-content: center;
                gap: 8px;
            }
            .action-buttons button {
                margin: 0;
            }
        `;
        document.head.appendChild(style);
    }

    salesTableBody.innerHTML = '';

    if (Object.keys(sales).length === 0) {
        salesTableBody.innerHTML = '<tr><td colspan="9" class="no-data"><i class="material-icons">info</i> No sales data available for this date</td></tr>';
        // 清空总销售额显示
        document.getElementById('totalSalesAmount').textContent = 'RM0.00';
        document.getElementById('totalTransactions').textContent = '0';
        document.getElementById('discountedSalesCount').textContent = '0';
        document.getElementById('totalDiscountAmount').textContent = 'RM0.00';
        const shiftCount = (storeData && storeData.shiftCount !== undefined) ? parseInt(storeData.shiftCount) : 2;
        renderShiftCards(shiftCount, {});
        return;
    }

    // 按时间排序，最新的在前面
    const sortedSales = Object.keys(sales).sort((a, b) => {
        return sales[b].timestamp.localeCompare(sales[a].timestamp);
    });

    // 根据班次筛选
    let filteredSales = sortedSales;
    if (selectedShift !== 'all') {
        filteredSales = sortedSales.filter(saleId => {
            const sale = sales[saleId];
            return sale.cashierShift === selectedShift;
        });
    }

    // 计算总销售额和折扣统计
    let totalAmount = 0;
    let transactionCount = filteredSales.length;
    let discountedSalesCount = 0;
    let totalDiscountAmount = 0;

    // 班次销售统计
    let firstShiftAmount = 0;
    let firstShiftCount = 0;
    let secondShiftAmount = 0;
    let secondShiftCount = 0;
    let thirdShiftAmount = 0;
    let thirdShiftCount = 0;

    // 先计算全部销售数据（不受当前筛选影响）
    sortedSales.forEach(saleId => {
        const sale = sales[saleId];

        // 按班次统计
        if (sale.cashierShift === '1st Shift') {
            firstShiftAmount += sale.total_amount;
            firstShiftCount++;
        } else if (sale.cashierShift === '2nd Shift') {
            secondShiftAmount += sale.total_amount;
            secondShiftCount++;
        } else if (sale.cashierShift === '3rd Shift') {
            thirdShiftAmount += sale.total_amount;
            thirdShiftCount++;
        }
    });

    // 更新班次统计显示
    const shiftCount = (storeData && storeData.shiftCount !== undefined) ? parseInt(storeData.shiftCount) : 2;
    renderShiftCards(shiftCount, {
        '1st Shift': { amount: firstShiftAmount, count: firstShiftCount },
        '2nd Shift': { amount: secondShiftAmount, count: secondShiftCount },
        '3rd Shift': { amount: thirdShiftAmount, count: thirdShiftCount }
    });

    // 计算筛选后的销售数据
    filteredSales.forEach(saleId => {
        const sale = sales[saleId];
        totalAmount += sale.total_amount;
        const cashierName = sale.cashierName || 'N/A';
        const cashierShift = sale.cashierShift || 'N/A';

        // 检查是否有折扣
        let discountDisplay = 'None';
        let discountBadgeClass = 'discount-none';

        if (sale.discountAmount > 0) {
            discountedSalesCount++;
            totalDiscountAmount += sale.discountAmount;

            const discountType = sale.discountType || 'percent';

            if (discountType === 'percent') {
                discountDisplay = `${sale.discountPercent}%`;
                discountBadgeClass = 'discount-percent';
            } else {
                discountDisplay = `RM${sale.discountAmount.toFixed(2)}`;
                discountBadgeClass = 'discount-fixed';
            }
        }

        // 如果应用了员工价，修改显示并更新标记类
        const isStaffApplied = sale.isStaffPriceApplied || (sale.items && sale.items.some(item => item.isStaffPriceApplied));
        if (isStaffApplied) {
            if (discountDisplay === 'None') {
                discountDisplay = 'Staff';
                discountBadgeClass = 'discount-staff';
            } else {
                discountDisplay += ' (Staff)';
            }
        }

        const payDisplay = getSalePaymentDisplay(sale);
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${sale.billNumber || 'N/A'}</td>
            <td>${sale.timestamp}</td>
            <td>${cashierName}</td>
            <td>${cashierShift}</td>
            <td><span class="payment-badge"><i class="material-icons">${payDisplay.icon}</i>${escapePosText(payDisplay.label)}</span></td>
            <td>${bankCellHTML(sale.paymentBank) || '-'}</td>
            <td><span class="discount-badge ${discountBadgeClass}">${discountDisplay}</span></td>
            <td>RM${sale.total_amount.toFixed(2)}</td>
            <td>
                <div class="action-buttons">
                <button class="view-sale-btn" data-id="${saleId}" title="View details"><i class="material-icons">visibility</i></button>
                <button class="edit-payment-btn" data-id="${saleId}" title="Edit payment"><i class="material-icons">swap_horiz</i></button>
                <button class="delete-sale-btn" data-id="${saleId}" title="Delete sale"><i class="material-icons">delete</i></button>
                </div>
            </td>
        `;

        salesTableBody.appendChild(row);
    });

    // 更新总销售额显示 - 仅显示筛选后的数据
    document.getElementById('totalSalesAmount').textContent = `RM${totalAmount.toFixed(2)}`;
    document.getElementById('totalTransactions').textContent = transactionCount;
    document.getElementById('discountedSalesCount').textContent = discountedSalesCount;
    document.getElementById('totalDiscountAmount').textContent = `RM${totalDiscountAmount.toFixed(2)}`;

    // 添加事件监听器到按钮
    document.querySelectorAll('.view-sale-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            currentSaleId = btn.dataset.id;
            viewSaleDetails(sales[currentSaleId]);
        });
    });

    document.querySelectorAll('.edit-payment-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            openEditPaymentModal(btn.dataset.id);
        });
    });

    document.querySelectorAll('.delete-sale-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            currentSaleId = btn.dataset.id;
            deleteSale();
        });
    });
}

// 查看销售详情（收据样式，与 adminp 一致）
function viewSaleDetails(sale) {
    const storeName = (storeData && storeData.name) || 'Store';

    // 日期时间格式化（日/月/年 时:分 AM/PM）
    let formattedDateTime = sale.timestamp || '';
    const ts = sale.timestamp ? new Date(sale.timestamp) : null;
    if (ts && !isNaN(ts)) {
        const datePart = ts.toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' });
        const timePart = ts.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
        formattedDateTime = `${datePart} ${timePart}`;
    }

    // 商品列表
    let itemsHTML = '';
    if (sale.items && Array.isArray(sale.items) && sale.items.length > 0) {
        sale.items.forEach(item => {
            const qty = Number(item.quantity) || 0;
            const price = Number(item.price) || 0;
            const lineTotal = Number(item.subtotal) || (qty * price);
            const name = escapePosText(item.name || 'Item');
            itemsHTML += `
                <div class="receipt-item">
                    <div class="receipt-item-top">
                        <span class="receipt-item-name">${name}</span>
                        <span class="receipt-item-total">RM ${lineTotal.toFixed(2)}</span>
                    </div>
                    <div class="receipt-item-bottom">
                        <span class="receipt-item-qty">${qty} × RM ${price.toFixed(2)}</span>
                        ${item.isFree ? '<span class="receipt-item-free">FREE</span>' : ''}
                    </div>
                </div>
            `;
        });
    } else {
        itemsHTML = '<div class="receipt-empty">No items information available</div>';
    }

    // 汇总
    const subtotal = parseFloat(sale.subtotal ?? sale.total_amount ?? 0);
    const discountAmount = parseFloat(sale.discountAmount || 0);
    const taxAmount = parseFloat(sale.taxAmount || 0);
    const finalTotal = parseFloat(sale.total_amount || 0);

    let summaryHTML = `
        <div class="receipt-sum-row">
            <span>Subtotal</span>
            <span>RM ${subtotal.toFixed(2)}</span>
        </div>
    `;
    if (discountAmount > 0) {
        summaryHTML += `
            <div class="receipt-sum-row">
                <span>Discount</span>
                <span class="discount-value">-RM ${discountAmount.toFixed(2)}</span>
            </div>
        `;
    }
    if (taxAmount > 0) {
        const taxLabel = (sale.taxRate !== undefined && sale.taxRate !== null) ? `Tax (${sale.taxRate}%)` : 'Tax';
        summaryHTML += `
            <div class="receipt-sum-row">
                <span>${taxLabel}</span>
                <span>RM ${taxAmount.toFixed(2)}</span>
            </div>
        `;
    }
    summaryHTML += `
        <div class="receipt-sum-row receipt-total">
            <span>TOTAL</span>
            <span>RM ${finalTotal.toFixed(2)}</span>
        </div>
    `;

    // 支付方式（含银行 logo）
    let paymentHTML = renderReceiptPaymentHTML(sale);

    // 找零（现金支付时显示）
    let changeHTML = '';
    const cashReceived = parseFloat(sale.cashReceived || 0);
    const changeAmount = parseFloat(sale.changeAmount || 0);
    if (sale.cashReceived !== null && sale.cashReceived !== undefined && cashReceived > 0) {
        changeHTML = `
            <div class="receipt-change">
                <div class="receipt-sum-row">
                    <span>Cash Received</span>
                    <span>RM ${cashReceived.toFixed(2)}</span>
                </div>
                <div class="receipt-sum-row">
                    <span>Change</span>
                    <span>RM ${changeAmount.toFixed(2)}</span>
                </div>
            </div>
        `;
    }

    const detailsHTML = `
        <div class="receipt">
            <div class="receipt-header">
                <div class="receipt-logo"><i class="material-icons">storefront</i></div>
                <div class="receipt-store">${escapePosText(storeName)}</div>
                <div class="receipt-title">SALES RECEIPT</div>
            </div>

            <div class="receipt-meta">
                <div class="receipt-meta-row">
                    <span class="receipt-meta-label">Bill No.</span>
                    <span class="receipt-meta-value">${escapePosText(sale.billNumber || 'N/A')}</span>
                </div>
                <div class="receipt-meta-row">
                    <span class="receipt-meta-label">Date &amp; Time</span>
                    <span class="receipt-meta-value">${escapePosText(formattedDateTime)}</span>
                </div>
                <div class="receipt-meta-row">
                    <span class="receipt-meta-label">Cashier</span>
                    <span class="receipt-meta-value">${escapePosText(sale.cashierName || 'N/A')}</span>
                </div>
                <div class="receipt-meta-row">
                    <span class="receipt-meta-label">Shift</span>
                    <span class="receipt-meta-value">${escapePosText(sale.cashierShift || 'N/A')}</span>
                </div>
            </div>

            <div class="receipt-divider"></div>

            <div class="receipt-items">${itemsHTML}</div>

            <div class="receipt-divider"></div>

            <div class="receipt-summary">${summaryHTML}</div>

            <div class="receipt-payment">
                <div class="receipt-payment-title">Payment Method</div>
                ${paymentHTML}
            </div>

            ${changeHTML}

            <div class="receipt-divider"></div>

            <div class="receipt-footer">
                <div class="receipt-barcode"></div>
                <div class="receipt-thanks">Thank You!</div>
                <div class="receipt-note">Please keep this receipt</div>
            </div>
        </div>
    `;

    saleDetailContent.innerHTML = detailsHTML;
    showModal(saleDetailModal);
}

// 生成收据里的支付方式行（含银行 logo）
function renderReceiptPaymentHTML(sale) {
    const method = (sale && sale.paymentMethod) || 'cash';
    const methodLabel = (m) => {
        if (m === 'qr') return 'QR Pay';
        if (m === 'card') return 'Credit Card';
        if (m === 'onlineBanking') return 'Online Banking';
        if (m === 'cash') return 'Cash';
        return '';
    };
    const bankChip = (bank) => {
        const b = String(bank == null ? '' : bank).trim();
        if (!b) return '';
        const logo = getBankLogo(b);
        if (logo) return `<span class="receipt-bank-chip"><img class="paybreak-bank-logo" src="${logo}" alt="${escapePosText(b)}"></span>`;
        return `<span class="receipt-bank-chip receipt-bank-text">${escapePosText(b)}</span>`;
    };

    let rows = '';

    if (method === 'split') {
        const splits = normalizePaymentSplits(sale.paymentSplits);
        splits.forEach(s => {
            const label = methodLabel(s.method) || (s.label || s.method || '');
            const amt = Number(s.amount) || 0;
            rows += `
                <div class="receipt-pay-row">
                    <span class="receipt-pay-label">${escapePosText(label)}${bankChip(s.bank)}</span>
                    <span class="receipt-pay-amount">RM ${amt.toFixed(2)}</span>
                </div>
            `;
        });
        if (!splits.length) {
            rows = `
                <div class="receipt-pay-row">
                    <span class="receipt-pay-label">${escapePosText(sale.paymentMethodLabel || 'Split')}</span>
                    <span class="receipt-pay-amount">RM ${(parseFloat(sale.total_amount) || 0).toFixed(2)}</span>
                </div>
            `;
        }
    } else {
        const label = methodLabel(method) || 'Cash';
        rows = `
            <div class="receipt-pay-row">
                <span class="receipt-pay-label">${label}${bankChip(sale.paymentBank)}</span>
                <span class="receipt-pay-amount">RM ${(parseFloat(sale.total_amount) || 0).toFixed(2)}</span>
            </div>
        `;
    }

    return rows;
}

// 编辑销售记录
function editSale() {
    if (!currentSaleId || !salesData[currentSaleId]) return;

    editingSale = { ...salesData[currentSaleId] };

    // 准备编辑界面
    renderEditSaleItems();

    // 关闭查看详情模态框
    hideModal(saleDetailModal);

    // 显示编辑模态框
    showModal(editSaleModal);
}

// 渲染编辑销售的项目
function renderEditSaleItems() {
    editCartItems.innerHTML = '';

    if (!editingSale || !editingSale.items || editingSale.items.length === 0) {
        editCartItems.innerHTML = '<div class="empty-cart">No items</div>';
        editCartTotal.textContent = 'RM0.00';
        return;
    }

    // 移除可能存在的对话框
    const existingDialog = document.querySelector('.split-free-dialog');
    if (existingDialog) {
        existingDialog.remove();
    }

    const existingBackdrop = document.querySelector('.dialog-backdrop');
    if (existingBackdrop) {
        existingBackdrop.remove();
    }

    let total = 0;
    let totalItems = 0;

    // 确保每个商品项都有isFree属性
    editingSale.items.forEach(item => {
        if (item.isFree === undefined) {
            item.isFree = false;
        }
    });

    // 计算总商品数量和总金额
    editingSale.items.forEach(item => {
        // 只有非免费商品才计入总金额
        if (!item.isFree) {
            total += item.price * item.quantity;
        }
        totalItems += item.quantity;
    });

    editingSale.items.forEach((item, index) => {
        const itemTotal = item.price * item.quantity;

        const cartItemElement = document.createElement('div');
        cartItemElement.className = 'cart-item';

        // 如果是免费商品，添加免费类
        if (item.isFree) {
            cartItemElement.classList.add('free');
        }

        cartItemElement.innerHTML = `
            <div class="cart-item-header">
                <div class="cart-item-name">${item.name}</div>
                <div class="cart-item-actions">
                    ${item.quantity > 1 ?
                `<button class="split-quantity-btn edit-split" data-index="${index}">
                            <i class="material-icons" style="font-size: 14px;">call_split</i> Split Free
                        </button>` :
                `<button class="free-item-btn ${item.isFree ? 'active' : ''}" data-index="${index}">
                            <i class="material-icons" style="font-size: 14px;">card_giftcard</i> ${item.isFree ? 'Free' : 'Mark Free'}
                        </button>`
            }
                    <button class="remove-btn" data-index="${index}">×</button>
                </div>
            </div>
            <div class="cart-item-details">
                <div class="cart-item-price-qty">
                    <span class="cart-item-price">RM${item.price.toFixed(2)}</span>
                    <div class="cart-item-quantity">
                        <button class="quantity-btn minus" data-index="${index}">-</button>
                        <span class="quantity">${item.quantity}</span>
                        <button class="quantity-btn plus" data-index="${index}">+</button>
                    </div>
                </div>
                <div class="cart-item-total">RM${itemTotal.toFixed(2)}</div>
            </div>
        `;

        editCartItems.appendChild(cartItemElement);
    });

    // 添加事件监听器到购物车项目按钮
    editCartItems.querySelectorAll('.quantity-btn.minus').forEach(btn => {
        btn.addEventListener('click', () => {
            const index = parseInt(btn.dataset.index);
            updateEditItemQuantity(index, editingSale.items[index].quantity - 1);
        });
    });

    editCartItems.querySelectorAll('.quantity-btn.plus').forEach(btn => {
        btn.addEventListener('click', () => {
            const index = parseInt(btn.dataset.index);
            updateEditItemQuantity(index, editingSale.items[index].quantity + 1);
        });
    });

    editCartItems.querySelectorAll('.remove-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const index = parseInt(btn.dataset.index);
            removeEditItem(index);
        });
    });

    // 添加免费按钮事件监听
    editCartItems.querySelectorAll('.free-item-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const index = parseInt(btn.dataset.index);
            toggleEditItemFree(index);
        });
    });

    // 添加拆分免费按钮事件监听
    editCartItems.querySelectorAll('.edit-split').forEach(btn => {
        btn.addEventListener('click', () => {
            const index = parseInt(btn.dataset.index);
            showEditSplitFreeDialog(index);
        });
    });

    // 应用四舍五入到最接近的0.05规则
    total = roundToNearest005(total);
    editCartTotal.textContent = `RM${total.toFixed(2)}`;
    editingSale.total_amount = total;
}

// 切换编辑中的商品免费状态
function toggleEditItemFree(index) {
    if (index >= 0 && index < editingSale.items.length) {
        // 切换免费状态
        editingSale.items[index].isFree = !editingSale.items[index].isFree;
        // 更新小计
        const itemPrice = editingSale.items[index].price;
        const itemQuantity = editingSale.items[index].quantity;
        editingSale.items[index].subtotal = editingSale.items[index].isFree ? 0 : itemPrice * itemQuantity;

        // 重新渲染编辑购物车
        renderEditSaleItems();
    }
}

// 更新编辑中的项目数量
function updateEditItemQuantity(index, quantity) {
    if (index >= 0 && index < editingSale.items.length) {
        if (quantity <= 0) {
            removeEditItem(index);
        } else {
            editingSale.items[index].quantity = quantity;
            // 如果是免费商品，小计为0，否则正常计算
            editingSale.items[index].subtotal = editingSale.items[index].isFree ?
                0 :
                editingSale.items[index].price * quantity;
            renderEditSaleItems();
        }
    }
}

// 移除编辑中的项目
function removeEditItem(index) {
    if (index >= 0 && index < editingSale.items.length) {
        editingSale.items.splice(index, 1);
        renderEditSaleItems();
    }
}

// 更新销售记录
function updateSale() {
    if (!editingSale) return;

    // 获取编辑后的购物车项目
    const editedItems = [];
    for (let i = 0; i < editCartItems.children.length; i++) {
        const item = editCartItems.children[i];
        const productId = item.dataset.id;
        const name = item.querySelector('.item-name').textContent;
        const price = parseFloat(item.dataset.price);
        const quantity = parseInt(item.querySelector('.item-quantity').textContent);
        const isFree = item.classList.contains('free-item');

        editedItems.push({
            id: productId,
            name: name,
            price: price,
            quantity: quantity,
            subtotal: isFree ? 0 : price * quantity,
            isFree: isFree
        });
    }

    // 计算新的小计和总计
    const newSubtotal = editedItems.reduce((sum, item) => sum + (item.isFree ? 0 : item.price * item.quantity), 0);

    // 保留原有的折扣设置
    const discountType = editingSale.discountType || 'percent';
    let discountAmount = 0;

    if (discountType === 'percent') {
        const discountPercent = editingSale.discountPercent || 0;
        discountAmount = newSubtotal * (discountPercent / 100);
    } else {
        discountAmount = Math.min(editingSale.discountAmount || 0, newSubtotal);
    }

    // 应用四舍五入到最接近的0.05规则
    const newTotal = roundToNearest005(newSubtotal - discountAmount);

    // 更新编辑后的销售记录
    const updatedSale = {
        ...editingSale,
        items: editedItems,
        subtotal: newSubtotal,
        discountAmount: discountAmount,
        total_amount: newTotal,
        // 保留原有的收银员信息和班次信息
        cashierName: editingSale.cashierName || cashierName,
        cashierShift: editingSale.cashierShift || cashierShift
    };

    // 更新数据库中的销售记录
    const storeId = localStorage.getItem('store_id');
    const saleDate = editingSale.date; // 使用销售记录本身的日期

    if (!storeId || !saleDate) {
        console.error('销售记录更新失败: 未找到店铺ID或销售日期');
        alert('Failed to update sale record. Missing store ID or sale date.');
        return;
    }

    updateSaleRecord(storeId, saleDate, currentSaleId, updatedSale)
        .then(() => {
            console.log('销售记录更新成功');

            // 清除销售数据缓存，确保下次显示最新数据
            cachedSalesData = null;

            // 刷新销售历史
            loadSalesHistory();

            // 隐藏编辑模态框
            hideModal(editSaleModal);
        })
        .catch(error => {
            console.error('销售记录更新失败:', error);
            alert('Failed to update sale record. Please try again.');
        })
        .finally(() => {
            // 确保按钮恢复正常状态
            const checkoutButton = document.getElementById('checkoutBtn');
            if (checkoutButton) {
                checkoutButton.disabled = false;
                checkoutButton.innerHTML = '<i class="material-icons">payment</i><span>Checkout</span>';
            } else {
                checkoutBtn.disabled = false;
                checkoutBtn.innerHTML = '<i class="material-icons">payment</i> Checkout';
            }
        });
}

/* ===================== 编辑销售记录的支付方式 =====================
 * 销售历史每行「Edit Payment」：支持任意组合的支付方式 / 银行 / 金额。
 * 兼容旧数据：paymentSplits 只有 Cash + 一个非现金方式也能正常载入。
 * 只更新支付相关字段，商品、金额与统计都不动。
 */
let editPayState = null; // { methods, amounts, banks, touched, total }
let editPaySaleId = null;
let editPaySaving = false;

function getEditAutoMethod(exclude) {
    const state = editPayState;
    if (!state) return '';
    const candidates = state.methods.filter(m => m !== exclude);
    if (!candidates.length) return '';
    const untouched = candidates.filter(m => !state.touched[m]);
    return untouched.length ? untouched[untouched.length - 1] : candidates[candidates.length - 1];
}

function distributeEditAmountsEvenly() {
    const state = editPayState;
    if (!state) return;
    const total = roundMoney2(state.total);
    const n = state.methods.length;
    if (!n) return;
    if (n === 1) {
        state.amounts[state.methods[0]] = total;
    } else {
        const step = Math.floor((total / n) * 20) / 20;
        let sum = 0;
        state.methods.forEach((m, i) => {
            const value = i === n - 1 ? roundMoney2(Math.max(0, total - sum)) : roundMoney2(Math.max(0, step));
            state.amounts[m] = value;
            sum = roundMoney2(sum + value);
        });
    }
    state.touched = {};
}

function rebalanceEditAmounts(editedMethod) {
    const state = editPayState;
    if (!state) return;
    const total = roundMoney2(state.total);
    if (state.methods.length === 1) {
        state.amounts[state.methods[0]] = total;
        return;
    }
    const auto = getEditAutoMethod(editedMethod);
    if (!auto) return;
    state.touched[auto] = false;
    let others = 0;
    state.methods.forEach(m => {
        if (m !== auto) others = roundMoney2(others + (state.amounts[m] || 0));
    });
    state.amounts[auto] = roundMoney2(Math.max(0, total - others));
}

function buildEditPaymentSplits(balanceLast) {
    const state = editPayState;
    if (!state) return [];
    const total = roundMoney2(state.total);
    let sum = 0;
    return state.methods.map((m, i) => {
        let amount = state.methods.length === 1 ? total : roundMoney2(state.amounts[m] || 0);
        if (balanceLast && i === state.methods.length - 1 && state.methods.length > 1) {
            amount = roundMoney2(Math.max(0, total - sum));
        }
        sum = roundMoney2(sum + amount);
        return {
            method: m,
            label: PAYMENT_METHODS[m].label,
            amount: amount,
            bank: isBankPaymentMethod(m) ? (state.banks[m] || '') : ''
        };
    });
}

// 打开「编辑支付方式」弹窗
function openEditPaymentModal(saleId) {
    const sale = salesData[saleId] || (cachedSalesData && cachedSalesData[saleId]);
    if (!sale) {
        alert('Sale not found. Please refresh the sales history and try again.');
        return;
    }

    const total = roundMoney2(sale.total_amount || 0);
    const splits = normalizePaymentSplits(sale.paymentSplits);
    const methods = [];
    splits.forEach(s => {
        const m = s && PAYMENT_METHODS[s.method] ? s.method : null;
        if (m && methods.indexOf(m) === -1) methods.push(m);
    });
    if (!methods.length) {
        const fallback = PAYMENT_METHODS[sale.paymentMethod] ? sale.paymentMethod : 'cash';
        methods.push(fallback);
    }
    methods.sort((a, b) => PAYMENT_METHOD_ORDER.indexOf(a) - PAYMENT_METHOD_ORDER.indexOf(b));

    const amounts = {};
    const banks = {};
    methods.forEach(m => {
        const saved = splits.filter(s => s.method === m)[0];
        const bank = saved && saved.bank ? saved.bank : (sale.paymentBank || '');
        banks[m] = isBankPaymentMethod(m) ? bank : '';
        amounts[m] = saved ? roundMoney2(saved.amount) : (methods.length === 1 ? total : 0);
    });

    editPaySaleId = saleId;
    editPaySaving = false;
    currentSaleId = saleId;
    editPayState = { methods, amounts, banks, touched: {}, total };
    if (methods.length === 1) {
        amounts[methods[0]] = total;
    } else {
        // 历史拆单金额有效就原样保留；无效才重新平均
        const savedSum = roundMoney2(methods.reduce((acc, m) => acc + (amounts[m] || 0), 0));
        const valid = Math.abs(savedSum - total) <= 0.009 && methods.every(m => amounts[m] > 0);
        if (valid) {
            editPayState.touched[methods[0]] = true;
        } else {
            distributeEditAmountsEvenly();
        }
    }

    const billEl = document.getElementById('epayBillNumber');
    if (billEl) billEl.textContent = sale.billNumber || '-';
    const totalEl = document.getElementById('epaySaleTotal');
    if (totalEl) totalEl.textContent = `RM${total.toFixed(2)}`;

    const saveBtn = document.getElementById('epaySaveBtn');
    if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<i class="material-icons" aria-hidden="true">save</i><span>Save</span>';
    }

    if (saleDetailModal && saleDetailModal.style.display === 'block') {
        hideModal(saleDetailModal);
    }

    renderEditPaymentModal();
    showModal(document.getElementById('editPaymentModal'));
}

// 关闭「编辑支付方式」弹窗
function closeEditPaymentModal() {
    const modal = document.getElementById('editPaymentModal');
    if (modal) hideModal(modal);
    editPayState = null;
    editPaySaleId = null;
    editPaySaving = false;
    const saveBtn = document.getElementById('epaySaveBtn');
    if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = '<i class="material-icons" aria-hidden="true">save</i><span>Save</span>';
    }
}

// 弹窗里的银行下拉
function editBankHTML(method) {
    const state = editPayState;
    const banks = getStorePaymentSettings().banks[method] || [];
    if (!banks.length) {
        return `<div class="split-bank-row"><i class="material-icons">error_outline</i><span class="split-status is-error">No bank configured — ask admin</span></div>`;
    }
    const chosen = banks.indexOf(state.banks[method]) !== -1 ? state.banks[method] : banks[0];
    state.banks[method] = chosen;
    const logo = getBankLogo(chosen);
    const options = banks.map(b => `<option value="${escapePosText(b)}"${b === chosen ? ' selected' : ''}>${escapePosText(b)}</option>`).join('');
    return `<div class="split-bank-row">
                <i class="material-icons">account_balance</i>
                ${logo ? `<img class="split-bank-logo" src="${logo}" alt="">` : ''}
                <select class="split-bank-select" data-epay-bank="${method}" aria-label="${escapePosText(PAYMENT_METHODS[method].label)} bank">${options}</select>
            </div>`;
}

function updateEditAutoRowClasses(editedMethod) {
    const rowsEl = document.getElementById('epaySplitRows');
    if (!rowsEl) return;
    const state = editPayState;
    const auto = getEditAutoMethod(editedMethod);
    rowsEl.querySelectorAll('.split-pay-row').forEach(row => {
        const isAuto = row.dataset.splitRow === auto;
        row.classList.toggle('is-auto', isAuto);
        const label = row.querySelector('.split-row > label');
        let tag = row.querySelector('.split-row-tag');
        if (isAuto && !tag && label) {
            tag = document.createElement('span');
            tag.className = 'split-row-tag';
            tag.textContent = 'AUTO';
            label.insertAdjacentElement('afterend', tag);
        } else if (!isAuto && tag) {
            tag.remove();
        }
    });
}

function renderEditSplitRows() {
    const state = editPayState;
    const rowsEl = document.getElementById('epaySplitRows');
    if (!state || !rowsEl) return;
    if (state.methods.length < 2) {
        rowsEl.innerHTML = '';
        return;
    }
    state.methods.forEach(m => {
        if (typeof state.amounts[m] !== 'number' || !isFinite(state.amounts[m])) state.amounts[m] = 0;
    });

    const auto = getEditAutoMethod('');
    rowsEl.innerHTML = state.methods.map(m => {
        const info = PAYMENT_METHODS[m];
        return `<div class="split-pay-row${m === auto ? ' is-auto' : ''}" data-split-row="${m}">
                    <div class="split-row">
                        <label><i class="material-icons">${info.icon}</i> ${escapePosText(info.label)}</label>
                        ${m === auto ? '<span class="split-row-tag">AUTO</span>' : ''}
                        <div class="split-input">
                            <span>RM</span>
                            <input type="text" data-epay-amount="${m}" inputmode="decimal" autocomplete="off"
                                value="${roundMoney2(state.amounts[m] || 0).toFixed(2)}" aria-label="${escapePosText(info.label)} amount">
                        </div>
                        <button type="button" class="split-remove-btn" data-epay-remove="${m}" title="Remove ${escapePosText(info.label)}"><i class="material-icons">close</i></button>
                    </div>
                    ${isBankPaymentMethod(m) ? editBankHTML(m) : ''}
                </div>`;
    }).join('');
}

function updateEditSplitStatus() {
    const state = editPayState;
    const el = document.getElementById('epaySplitStatus');
    if (!state || !el) return;
    const splits = buildEditPaymentSplits(false);
    const sum = roundMoney2(splits.reduce((acc, s) => acc + s.amount, 0));

    if (state.methods.length < 2) {
        el.className = 'split-status is-ok';
        el.textContent = `${paymentShort(state.methods[0])} RM${state.total.toFixed(2)}`;
        return;
    }
    if (splits.some(s => !(s.amount > 0))) {
        el.className = 'split-status is-error';
        el.textContent = 'Every selected method needs an amount above RM0.00';
        return;
    }
    if (Math.abs(sum - state.total) > 0.009) {
        el.className = 'split-status is-error';
        el.textContent = `Total must be RM${state.total.toFixed(2)} (currently RM${sum.toFixed(2)})`;
        return;
    }
    el.className = 'split-status is-ok';
    el.textContent = splits.map(s => `${paymentShort(s.method)} RM${s.amount.toFixed(2)}`).join(' + ') + ` = RM${state.total.toFixed(2)}`;
}

// 渲染弹窗（方式按钮 / 动态金额行 / 状态）
function renderEditPaymentModal() {
    const state = editPayState;
    if (!state) return;
    const settings = getStorePaymentSettings();
    const methodsEl = document.getElementById('epayMethods');
    if (!methodsEl) return;

    methodsEl.innerHTML = PAYMENT_METHOD_ORDER.map(m => {
        const saved = state.methods.indexOf(m) !== -1;
        const usable = isPaymentMethodAvailable(m, settings) || saved;
        const classes = ['epay-method'];
        if (saved) classes.push('is-active');
        return `<button type="button" class="${classes.join(' ')}" data-method="${m}"${usable ? '' : ' disabled'}>
                    <i class="material-icons">${PAYMENT_METHODS[m].icon}</i><span>${PAYMENT_METHODS[m].label}</span>
                </button>`;
    }).join('');

    const group = document.getElementById('epaySplitGroup');
    if (group) group.style.display = state.methods.length > 1 ? '' : 'none';
    renderEditSplitRows();
    updateEditSplitStatus();
}

// 点击方式按钮：加入 / 移出组合
function selectEditPaymentMethod(method) {
    const state = editPayState;
    if (!state || !PAYMENT_METHODS[method]) return;
    const index = state.methods.indexOf(method);
    if (index !== -1) {
        if (state.methods.length <= 1) {
            showPosToast('Keep at least one payment method');
            return;
        }
        state.methods = state.methods.filter(m => m !== method);
    } else {
        if (!isPaymentMethodAvailable(method, getStorePaymentSettings())) return;
        state.methods.push(method);
        state.methods.sort((a, b) => PAYMENT_METHOD_ORDER.indexOf(a) - PAYMENT_METHOD_ORDER.indexOf(b));
        state.banks[method] = isBankPaymentMethod(method)
            ? ((getStorePaymentSettings().banks[method] || [])[0] || '')
            : '';
    }
    state.amounts = {};
    state.touched = {};
    distributeEditAmountsEvenly();
    renderEditPaymentModal();
}

// 保存支付方式到 RTDB
function saveEditPayment() {
    if (editPaySaving || !editPayState || !editPaySaleId) return;
    const state = editPayState;
    const sale = salesData[editPaySaleId] || (cachedSalesData && cachedSalesData[editPaySaleId]);
    if (!sale) {
        alert('Sale not found. Please refresh the sales history and try again.');
        return;
    }

    const splits = buildEditPaymentSplits(true);
    if (!splits.length) {
        alert('Please select at least one payment method.');
        return;
    }
    if (splits.length > 1 && splits.some(s => !(s.amount > 0))) {
        alert('Every selected method needs an amount above RM0.00.');
        return;
    }
    const sum = roundMoney2(splits.reduce((acc, s) => acc + s.amount, 0));
    if (Math.abs(sum - state.total) > 0.009) {
        alert(`Split amounts must add up to RM${state.total.toFixed(2)}.`);
        return;
    }

    const settings = getStorePaymentSettings();
    for (const s of splits) {
        if (!isBankPaymentMethod(s.method)) continue;
        const banks = settings.banks[s.method] || [];
        if (!banks.length) {
            alert(`No bank configured for ${PAYMENT_METHODS[s.method].label}. Please set it up in Admin first.`);
            return;
        }
        if (banks.indexOf(s.bank) === -1) s.bank = banks[0];
    }

    const method = splits.length > 1 ? 'split' : splits[0].method;
    const label = splits.map(s => paymentShort(s.method)).join(' + ');
    const bank = (splits.filter(s => isBankPaymentMethod(s.method))[0] || {}).bank || '';
    const updates = {
        paymentMethod: method,
        paymentMethodLabel: label,
        paymentBank: bank,
        paymentSplits: splits.length > 1 ? splits : null,
        cashReceived: null,
        changeAmount: null
    };

    const storeId = sale.store_id || localStorage.getItem('store_id');
    const datePath = getDatePathFromString(sale.date || getCurrentDate());
    if (!storeId || !datePath || !datePath.path) {
        alert('Cannot locate this sale record. Please refresh and try again.');
        return;
    }

    const saveBtn = document.getElementById('epaySaveBtn');
    const saleId = editPaySaleId;
    editPaySaving = true;
    if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.innerHTML = '<i class="material-icons">hourglass_empty</i><span>Saving...</span>';
    }

    database.ref(`sales/${storeId}/${datePath.path}/${saleId}`).update(updates)
        .then(() => {
            const merged = Object.assign({}, sale, updates);
            merged.paymentSplits = splits.length > 1 ? splits : null;
            salesData[saleId] = merged;
            if (cachedSalesData && cachedSalesData[saleId]) {
                cachedSalesData[saleId] = merged;
            }
            renderSalesTable(salesData);
            closeEditPaymentModal();
            showPosToast(`Payment updated: ${label}${bank ? ' · ' + bank : ''}`);
        })
        .catch(error => {
            console.error('Failed to update payment method:', error);
            editPaySaving = false;
            if (saveBtn) {
                saveBtn.disabled = false;
                saveBtn.innerHTML = '<i class="material-icons" aria-hidden="true">save</i><span>Save</span>';
            }
            alert('Failed to update payment. Please try again.');
        });
}

// 轻提示
function showPosToast(message) {
    let el = document.getElementById('posToast');
    if (!el) {
        el = document.createElement('div');
        el.id = 'posToast';
        el.className = 'pos-toast';
        document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('is-visible');
    clearTimeout(showPosToast._timer);
    showPosToast._timer = setTimeout(() => el.classList.remove('is-visible'), 2600);
}

// 绑定编辑支付方式弹窗的交互
function initEditPaymentModal() {
    const modal = document.getElementById('editPaymentModal');
    if (!modal) return;

    const methodsEl = document.getElementById('epayMethods');
    if (methodsEl) {
        methodsEl.addEventListener('click', e => {
            const btn = e.target.closest ? e.target.closest('.epay-method') : null;
            if (!btn || btn.disabled || !editPayState) return;
            selectEditPaymentMethod(btn.dataset.method);
        });
    }

    const rowsEl = document.getElementById('epaySplitRows');
    if (rowsEl) {
        rowsEl.addEventListener('input', e => {
            const input = e.target.closest ? e.target.closest('[data-epay-amount]') : null;
            if (!input || !editPayState || editPayState.methods.length < 2) return;
            const state = editPayState;
            const method = input.dataset.epayAmount;
            state.amounts[method] = roundMoney2(Math.min(Math.max(parseMoneyInput(input.value), 0), state.total));
            state.touched[method] = true;
            rebalanceEditAmounts(method);

            rowsEl.querySelectorAll('[data-epay-amount]').forEach(el => {
                if (el === input || document.activeElement === el) return;
                el.value = roundMoney2(state.amounts[el.dataset.epayAmount] || 0).toFixed(2);
            });
            updateEditAutoRowClasses(method);
            updateEditSplitStatus();
        });

        rowsEl.addEventListener('change', e => {
            const select = e.target.closest ? e.target.closest('[data-epay-bank]') : null;
            if (!select || !editPayState) return;
            editPayState.banks[select.dataset.epayBank] = select.value;
            const row = select.closest('.split-pay-row');
            const logo = row ? row.querySelector('.split-bank-logo') : null;
            const dataUrl = getBankLogo(select.value);
            if (logo) {
                if (dataUrl) {
                    logo.src = dataUrl;
                    logo.style.display = '';
                } else {
                    logo.style.display = 'none';
                }
            }
        });

        rowsEl.addEventListener('click', e => {
            const btn = e.target.closest ? e.target.closest('[data-epay-remove]') : null;
            if (btn) selectEditPaymentMethod(btn.dataset.epayRemove);
        });
    }

    const equalBtn = document.getElementById('epayEqualBtn');
    if (equalBtn) {
        equalBtn.addEventListener('click', () => {
            if (!editPayState) return;
            distributeEditAmountsEvenly();
            renderEditPaymentModal();
        });
    }

    const saveBtn = document.getElementById('epaySaveBtn');
    if (saveBtn) saveBtn.addEventListener('click', saveEditPayment);

    const cancelBtn = document.getElementById('epayCancelBtn');
    if (cancelBtn) cancelBtn.addEventListener('click', closeEditPaymentModal);
}

// 删除销售记录
function deleteSale() {
    if (!currentSaleId) return;

    if (!confirm(`Are you sure you want to delete this sale?`)) {
        return;
    }

    deleteSaleBtn.disabled = true;
    deleteSaleBtn.innerHTML = '<i class="material-icons">hourglass_empty</i> Deleting...';

    // 获取销售记录的完整信息以便恢复库存
    const sale = salesData[currentSaleId];
    if (!sale || !sale.items || sale.items.length === 0) {
        alert('Cannot retrieve sale details. Operation aborted.');
        deleteSaleBtn.disabled = false;
        deleteSaleBtn.innerHTML = '<i class="material-icons">delete</i> Delete';
        return;
    }

    const userStoreId = localStorage.getItem('store_id');
    const saleDate = sale.date; // 获取销售记录的日期，用于构建新的路径
    const cashierShift = sale.cashierShift || '1st Shift';
    const saleAmount = sale.total_amount || 0;

    if (!userStoreId || !saleDate) {
        alert('Store ID or sale date not found. Operation aborted.');
        deleteSaleBtn.disabled = false;
        deleteSaleBtn.innerHTML = '<i class="material-icons">delete</i> Delete';
        return;
    }

    // 准备库存更新
    const updates = {};

    // 首先按产品ID合并所有数量，确保同一商品只更新一次
    const productQuantities = {};

    // 为每个商品恢复库存
    sale.items.forEach(item => {
        if (!item.id || isNaN(item.quantity)) return;

        // 累加同一产品的数量（无论免费与否）
        if (!productQuantities[item.id]) {
            productQuantities[item.id] = {
                name: item.name || 'Unknown Product',
                totalQuantity: 0
            };
        }
        productQuantities[item.id].totalQuantity += item.quantity;

        console.log(`Counting product for restoration: ${item.name} (ID: ${item.id}), quantity: ${item.quantity}, isFree: ${item.isFree}`);
    });

    // 对每个产品进行一次性库存恢复
    Object.keys(productQuantities).forEach(productId => {
        const product = productQuantities[productId];
        const totalQuantity = product.totalQuantity;

        updates[`store_products/${userStoreId}/${productId}/stock`] = firebase.database.ServerValue.increment(totalQuantity);

        console.log(`Restoring stock for ${product.name} by ${totalQuantity} units`);
    });

    // 获取当前的每日销售统计并更新
    const datePath = getDatePathFromString(saleDate);
    database.ref(`daily_sales/${userStoreId}/${datePath.path}`).once('value')
        .then(snapshot => {
            const dailyData = snapshot.val() || {
                total_sales: 0,
                transaction_count: 0,
                shifts: {
                    '1st Shift': { total_sales: 0, transaction_count: 0 },
                    '2nd Shift': { total_sales: 0, transaction_count: 0 }
                }
            };

            // 确保shifts对象存在
            if (!dailyData.shifts) {
                dailyData.shifts = {
                    '1st Shift': { total_sales: 0, transaction_count: 0 },
                    '2nd Shift': { total_sales: 0, transaction_count: 0 }
                };
            }

            // 确保班次统计数据存在
            if (!dailyData.shifts[cashierShift]) {
                dailyData.shifts[cashierShift] = { total_sales: 0, transaction_count: 0 };
            }

            // 更新每日销售统计 - 减去被删除的销售金额
            const updatedTotalSales = Math.max(0, Number(dailyData.total_sales || 0) - Number(saleAmount || 0));
            const updatedTransactionCount = Math.max(0, Number(dailyData.transaction_count || 0) - 1);

            // 更新班次销售统计
            const updatedShiftSales = Math.max(0, Number(dailyData.shifts[cashierShift].total_sales || 0) - Number(saleAmount || 0));
            const updatedShiftTransactions = Math.max(0, Number(dailyData.shifts[cashierShift].transaction_count || 0) - 1);

            // 创建更新对象
            updates[`daily_sales/${userStoreId}/${datePath.path}/total_sales`] = updatedTotalSales;
            updates[`daily_sales/${userStoreId}/${datePath.path}/transaction_count`] = updatedTransactionCount;
            updates[`daily_sales/${userStoreId}/${datePath.path}/shifts/${cashierShift}/total_sales`] = updatedShiftSales;
            updates[`daily_sales/${userStoreId}/${datePath.path}/shifts/${cashierShift}/transaction_count`] = updatedShiftTransactions;

            // 删除销售记录并更新库存和每日统计 - 使用按日期组织的路径
            return Promise.all([
                database.ref(`sales/${userStoreId}/${datePath.path}/${currentSaleId}`).remove(),
                database.ref().update(updates)
            ]);
        })
        .then(() => {
            alert('Sale deleted successfully and inventory restored!');
            hideModal(saleDetailModal);
            // 清除销售数据缓存，确保下次显示最新数据
            cachedSalesData = null;
            loadSalesHistory(); // 重新加载销售记录
            loadProducts(userStoreId); // 重新加载产品数据以更新库存显示
        })
        .catch(error => {
            console.error('Failed to delete sale:', error);
            alert('Failed to delete sale. Please try again.');
        })
        .finally(() => {
            deleteSaleBtn.disabled = false;
            deleteSaleBtn.innerHTML = '<i class="material-icons">delete</i> Delete';
        });
}

// 初始化班次下拉选择框
function initializeShiftDropdown() {
    const shiftSelect = document.getElementById('cashierShift');
    if (shiftSelect) {
        const shiftCount = (storeData && storeData.shiftCount !== undefined) ? parseInt(storeData.shiftCount) : 2;
        let options = '<option value="" disabled>Select your shift</option>';
        options += '<option value="1st Shift">1st Shift</option>';
        options += '<option value="2nd Shift">2nd Shift</option>';
        if (shiftCount === 3) {
            options += '<option value="3rd Shift">3rd Shift</option>';
        }
        shiftSelect.innerHTML = options;
        
        // 恢复之前选中的班次
        const savedShift = localStorage.getItem('cashierShift');
        if (savedShift && (savedShift === '1st Shift' || savedShift === '2nd Shift' || (shiftCount === 3 && savedShift === '3rd Shift'))) {
            shiftSelect.value = savedShift;
        } else {
            shiftSelect.value = "";
        }
    }
}

// 显示模态框
function showModal(modal) {
    modal.style.display = 'block';
}

// 隐藏模态框
function hideModal(modal) {
    modal.style.display = 'none';
}

// 渲染购物车
/* ===================== 支付方式（Payment） ===================== */
const PAYMENT_METHODS = {
    cash: { label: 'Cash', short: 'Cash', icon: 'payments' },
    qr: { label: 'QR', short: 'QR', icon: 'qr_code_2' },
    card: { label: 'Credit Card', short: 'Card', icon: 'credit_card' },
    onlineBanking: { label: 'Online Banking', short: 'Online', icon: 'account_balance' }
};
const PAYMENT_METHOD_ORDER = ['cash', 'qr', 'card', 'onlineBanking'];

// 非现金（需要配银行）的支付方式列表，顺序与 PAYMENT_METHOD_ORDER 一致
function getNonCashMethods() {
    return PAYMENT_METHOD_ORDER.filter(m => m !== 'cash');
}
// 是否是需要配置银行的非现金支付方式
function isBankPaymentMethod(method) {
    return method !== 'cash' && PAYMENT_METHODS[method] !== undefined;
}

// 店铺未配置银行时不预填任何银行（由 Admin 为每家店设置）
const DEFAULT_QR_BANKS = [];
const DEFAULT_CARD_BANKS = [];
const DEFAULT_ONLINE_BANKING_BANKS = [];

/* ===================== 银行 Logo（与 Admin 共用） =====================
 * 来源有两个，按优先级取：
 *   1. 全局 bankLogos/<key>     —— Admin 后台上传的原件
 *   2. 店铺 stores/<id>/paymentLogos/<key> —— Admin 自动镜像过来的一份
 * staff 只保证有 stores 的读权限，全局节点被规则限制时靠第 2 个兜底，
 * 所以「刷新页面后 logo 消失」不会发生。
 */
const BANK_LOGOS_CACHE_KEY = 'posBankLogos';
const STORE_BANK_LOGOS_CACHE_KEY = 'posStoreBankLogos';
const bankLogoCache = {};        // 全局 bankLogos
const storeBankLogoCache = {};   // 店铺节点里的镜像
// 最近一次渲染的销售历史数据（logo 到位后重新渲染用）
let lastRenderedSalesTable = null;

// 银行名字 -> key（与 admin.js 的 bankLogoKey 保持完全一致）
function bankLogoKey(name) {
    return String(name || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

// 名字 -> dataUrl（没有就返回空串）
function getBankLogo(name) {
    const key = bankLogoKey(name);
    if (!key) return '';
    const fromGlobal = bankLogoCache[key];
    if (fromGlobal && fromGlobal.dataUrl) return fromGlobal.dataUrl;
    const fromStore = storeBankLogoCache[key];
    return fromStore && fromStore.dataUrl ? fromStore.dataUrl : '';
}

// 简单的 HTML 转义（银行名字来自 Admin 配置）
function escapePosText(value) {
    return String(value == null ? '' : value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// 银行单元格：logo 在前、名字在后（与 Admin 的 Sales Details 一致）
function bankCellHTML(name) {
    const label = String(name == null ? '' : name).trim();
    if (!label) return '';
    const logo = getBankLogo(label);
    const safe = escapePosText(label);
    const logoHTML = logo ? `<img class="bank-cell-logo" src="${logo}" alt="">` : '';
    return `<span class="bank-cell" title="${safe}">${logoHTML}<span class="bank-cell-name">${safe}</span></span>`;
}

// 先用本地缓存的 logo 立即渲染（离线/冷启动也能显示）
function readCachedBankLogos() {
    const fill = (storageKey, target) => {
        try {
            const raw = localStorage.getItem(storageKey);
            if (!raw) return;
            const data = JSON.parse(raw) || {};
            Object.keys(data).forEach(key => {
                const item = data[key];
                if (item && item.dataUrl) target[key] = { name: item.name || key, dataUrl: item.dataUrl };
            });
        } catch (err) {
            console.warn('[BankLogos] cache read failed:', err);
        }
    };
    fill(BANK_LOGOS_CACHE_KEY, bankLogoCache);
    fill(STORE_BANK_LOGOS_CACHE_KEY, storeBankLogoCache);
}

function writeCachedBankLogos() {
    try {
        localStorage.setItem(BANK_LOGOS_CACHE_KEY, JSON.stringify(bankLogoCache));
        localStorage.setItem(STORE_BANK_LOGOS_CACHE_KEY, JSON.stringify(storeBankLogoCache));
    } catch (err) {
        console.warn('[BankLogos] cache write failed:', err);
    }
}

// logo 加载/更新后刷新所有依赖它的界面
function refreshBankLogoUI() {
    // 支付区的银行下拉（logo + 名字）
    if (typeof renderPaymentOptions === 'function' && storeData && storeData.paymentSettings) {
        renderPaymentOptions();
    }
    // 销售历史表格的 Bank 列
    if (lastRenderedSalesTable) {
        renderSalesTable(lastRenderedSalesTable);
    }
}

// 把 bankLogos 节点数据写入本地缓存并刷新界面
function applyBankLogos(data) {
    const source = data || {};
    const next = {};
    Object.keys(source).forEach(key => {
        const item = source[key];
        if (item && item.dataUrl) {
            next[key] = { name: item.name || key, dataUrl: item.dataUrl };
        }
    });
    // 读到空（无数据 / 规则拒绝）时不清空，避免把已显示的 logo 抹掉
    if (!Object.keys(next).length && Object.keys(bankLogoCache).length) {
        console.warn('[BankLogos] empty snapshot — keeping cached logos');
        refreshBankLogoUI();
        return;
    }
    Object.keys(bankLogoCache).forEach(key => delete bankLogoCache[key]);
    Object.keys(next).forEach(key => { bankLogoCache[key] = next[key]; });
    writeCachedBankLogos();
    refreshBankLogoUI();
}

// 把店铺节点里的镜像 logo 合并进来（store 变化/重新登录都会走这里）
function applyStoreBankLogos(store) {
    if (!store || typeof store !== 'object') return;
    const map = (store.paymentLogos && typeof store.paymentLogos === 'object') ? store.paymentLogos : null;
    if (!map) return;

    let changed = false;
    Object.keys(map).forEach(key => {
        const entry = map[key];
        const dataUrl = typeof entry === 'string' ? entry : (entry && entry.dataUrl);
        if (!dataUrl) return;
        const current = storeBankLogoCache[key];
        if (!current || current.dataUrl !== dataUrl) {
            storeBankLogoCache[key] = { name: key, dataUrl: dataUrl };
            changed = true;
        }
    });
    // 店铺里已经删掉的银行，本地镜像也清掉
    Object.keys(storeBankLogoCache).forEach(key => {
        if (!(key in map)) {
            delete storeBankLogoCache[key];
            changed = true;
        }
    });

    if (changed) writeCachedBankLogos();
    refreshBankLogoUI();
}

// 从 RTDB 读取所有银行 logo（先一次性读取，再实时监听更新）
function loadBankLogos() {
    if (typeof database === 'undefined' || !database) return Promise.resolve();

    const ref = database.ref('bankLogos');
    const initial = ref.once('value')
        .then(snapshot => applyBankLogos(snapshot.val() || {}))
        .catch(err => console.warn('[BankLogos] load failed (using local cache):', err));

    // Admin 新上传的 logo 无需刷新页面即可生效
    try {
        if (ref && typeof ref.on === 'function') {
            ref.on('value',
                snapshot => applyBankLogos(snapshot.val() || {}),
                err => console.warn('[BankLogos] listen failed:', err));
        }
    } catch (err) {
        console.warn('[BankLogos] listen failed:', err);
    }

    return initial;

}

// 页面启动时先用缓存
readCachedBankLogos();

// 读取当前店铺的支付配置
function getStorePaymentSettings() {
    const ps = (storeData && storeData.paymentSettings) || {};

    const banksFor = (node, fallback) => {
        if (!node || !Array.isArray(node.banks)) return fallback;
        const list = node.banks.filter(b => typeof b === 'string' && b.trim() !== '');
        return list.length ? list : fallback;
    };

    const isEnabled = (node) => !node || node.enabled !== false;

    return {
        enabled: {
            cash: isEnabled(ps.cash),
            qr: isEnabled(ps.qr),
            card: isEnabled(ps.card),
            onlineBanking: isEnabled(ps.onlineBanking)
        },
        banks: {
            qr: banksFor(ps.qr, DEFAULT_QR_BANKS),
            card: banksFor(ps.card, DEFAULT_CARD_BANKS),
            onlineBanking: banksFor(ps.onlineBanking, DEFAULT_ONLINE_BANKING_BANKS)
        }
    };
}

// 生成支付方式显示文本（只显示方式，银行单独一列）
function formatPaymentLabel(method) {
    const key = PAYMENT_METHODS[method] ? method : 'cash';
    return PAYMENT_METHODS[key].label;
}

// 支付方式对应的图标（与 Payment 面板按钮一致）
function getPaymentIcon(method) {
    const key = PAYMENT_METHODS[method] ? method : 'cash';
    return PAYMENT_METHODS[key].icon;
}

// 分拆付款明细：RTDB 里可能是数组，也可能变成 {0:..., 1:...}
function normalizePaymentSplits(raw) {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw.filter(Boolean);
    if (typeof raw === 'object') {
        return Object.keys(raw)
            .sort((a, b) => (Number(a) || 0) - (Number(b) || 0))
            .map(k => raw[k])
            .filter(Boolean);
    }
    return [];
}

// 一笔销售怎么显示支付方式（分批付款显示成 Cash + QR / Cash + Card）
function getSalePaymentDisplay(sale) {
    const method = (sale && sale.paymentMethod) || 'cash';
    if (method === 'split') {
        const splits = normalizePaymentSplits(sale.paymentSplits);
        const names = splits
            .map(s => (PAYMENT_METHODS[s.method] ? PAYMENT_METHODS[s.method].short : (s.label || '')))
            .filter(Boolean);
        return {
            label: sale.paymentMethodLabel || (names.length ? names.join(' + ') : 'Split'),
            icon: 'call_split'
        };
    }
    return { label: formatPaymentLabel(method), icon: getPaymentIcon(method) };
}

// 分批付款明细（用于销售详情的 summary-row）
function paymentSplitsRowsHTML(sale) {
    const splits = normalizePaymentSplits(sale && sale.paymentSplits);
    if (!splits.length) return '';
    return splits.map(s => {
        const label = PAYMENT_METHODS[s.method] ? PAYMENT_METHODS[s.method].label : (s.label || s.method || '');
        const bank = s.bank ? ` (${s.bank})` : '';
        return `<div class="summary-row">
                    <p>${escapePosText(label)}${escapePosText(bank)}:</p>
                    <p>RM${(Number(s.amount) || 0).toFixed(2)}</p>
                </div>`;
    }).join('');
}

// 计算购物车各项金额（与结账逻辑保持一致）
function getCartTotals() {
    const subtotal = cart.reduce((sum, item) => {
        if (item.isFree) return sum;
        const activePrice = (applyStaffPrice && item.staffPriceEnabled && item.staffPrice !== null && item.staffPrice !== undefined)
            ? item.staffPrice
            : item.price;
        return sum + activePrice * item.quantity;
    }, 0);

    let discountValue = 0;
    if (discountType === 'percent') {
        discountValue = subtotal * (discountPercent / 100);
    } else {
        discountValue = Math.min(discountAmount, subtotal);
    }

    const taxRate = (storeData && storeData.taxRate !== undefined) ? parseFloat(storeData.taxRate) : 0;
    const taxAmount = (subtotal - discountValue) * (taxRate / 100);
    const total = roundToNearest005(subtotal - discountValue + taxAmount);

    return { subtotal, discountValue, taxRate, taxAmount, total };
}

// 支付方式是否可用：Cash 只要店铺启用即可；QR / Credit Card 还需要 Admin 配了银行
function isPaymentMethodAvailable(method, settings) {
    const s = settings || getStorePaymentSettings();
    if (!s.enabled[method]) return false;
    if (method === 'cash') return true;
    return (s.banks[method] || []).length > 0;
}

// 当前店铺真正可用的支付方式（顺序：cash → qr → card）
function getAvailablePaymentMethods(settings) {
    const s = settings || getStorePaymentSettings();
    return PAYMENT_METHOD_ORDER.filter(m => isPaymentMethodAvailable(m, s));
}

// 获取当前选中的支付方式信息
function getSelectedPaymentInfo() {
    const settings = getStorePaymentSettings();
    const availableMethods = getAvailablePaymentMethods(settings);
    const method = availableMethods.indexOf(selectedPaymentMethod) !== -1
        ? selectedPaymentMethod
        : (availableMethods[0] || 'cash');
    let bank = '';
    if (isBankPaymentMethod(method)) {
        const banks = settings.banks[method] || [];
        bank = selectedPaymentBank && banks.indexOf(selectedPaymentBank) !== -1
            ? selectedPaymentBank
            : (banks[0] || '');
    }
    return { method, bank, label: formatPaymentLabel(method), settings };
}

// 生成单个支付方式按钮
function paymentMethodButtonHTML(method, isActive, isAvailable) {
    const info = PAYMENT_METHODS[method];
    const classes = ['payment-method-btn'];
    if (isActive && isAvailable) classes.push('active');
    if (!isAvailable) classes.push('is-unavailable');

    // 未配置银行的 QR / Credit Card：半透明 + 不可点击
    const disableAttr = isAvailable ? '' : ' disabled aria-disabled="true"';
    const titleAttr = isAvailable ? '' : ' title="No bank configured — ask admin to add a bank"';

    return `<button type="button" class="${classes.join(' ')}" data-method="${method}"${disableAttr}${titleAttr}>
            <i class="material-icons">${info.icon}</i>
            <span>${info.label}</span>
        </button>`;
}

/* ===================== 任意组合支付（Cash / QR / Card / Online Banking） =====================
 * 支付方式按钮支持多选；每选中一种就生成一行金额，非现金方式再单独选银行。
 * 最后一项自动补差额，保证所有金额加起来正好等于购物车总额。
 */
function roundMoney2(value) {
    return Math.round((Number(value) || 0) * 100) / 100;
}

// 解析金额输入（只留数字和一个小数点，允许用户中途只输入 "3."）
function parseMoneyInput(value) {
    const cleaned = String(value == null ? '' : value).replace(/[^0-9.]/g, '');
    const firstDot = cleaned.indexOf('.');
    const normalized = firstDot === -1
        ? cleaned
        : cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
    const num = parseFloat(normalized);
    return isNaN(num) ? 0 : num;
}

function paymentShort(method) {
    return PAYMENT_METHODS[method] ? PAYMENT_METHODS[method].short : String(method || '');
}

// 至少两种可用方式才能拆单
function canUseSplitPayment() {
    return getAvailablePaymentMethods().length >= 2;
}

// 只保留当前店铺可用的方式；至少留一个
function normalizeSelectedPaymentMethods() {
    const settings = getStorePaymentSettings();
    const available = getAvailablePaymentMethods(settings);
    const methods = selectedPaymentMethods.filter(m => available.indexOf(m) !== -1);
    selectedPaymentMethods = methods.length ? methods : (available.length ? [available[0]] : ['cash']);
    return settings;
}

// 按 0.05 精度平均分配，余额落到最后一项
function distributeSplitEvenly() {
    const total = roundMoney2(getCartTotals().total);
    const n = selectedPaymentMethods.length;
    if (!n) return;
    if (n === 1) {
        splitAmounts[selectedPaymentMethods[0]] = total;
    } else {
        const step = Math.floor((total / n) * 20) / 20;
        let sum = 0;
        selectedPaymentMethods.forEach((m, i) => {
            const value = i === n - 1 ? roundMoney2(Math.max(0, total - sum)) : roundMoney2(Math.max(0, step));
            splitAmounts[m] = value;
            sum = roundMoney2(sum + value);
        });
    }
    splitTouched = {};
    splitTouchedAny = false;
}

function ensureSplitAmounts() {
    const total = roundMoney2(getCartTotals().total);
    if (selectedPaymentMethods.length === 1) {
        splitAmounts[selectedPaymentMethods[0]] = total;
        splitTouched = {};
        splitTouchedAny = false;
        return;
    }
    selectedPaymentMethods.forEach(m => {
        if (typeof splitAmounts[m] !== 'number' || !isFinite(splitAmounts[m])) splitAmounts[m] = 0;
    });
    if (!splitTouchedAny) distributeSplitEvenly();
}

// 自动补差额的那一项：优先取未被手改的最后一项
function getAutoSplitMethod(exclude) {
    const candidates = selectedPaymentMethods.filter(m => m !== exclude);
    if (!candidates.length) return '';
    const untouched = candidates.filter(m => !splitTouched[m]);
    return untouched.length ? untouched[untouched.length - 1] : candidates[candidates.length - 1];
}

function getMethodBank(method) {
    if (!isBankPaymentMethod(method)) return '';
    const banks = getStorePaymentSettings().banks[method] || [];
    const chosen = paymentBanks[method];
    return banks.indexOf(chosen) !== -1 ? chosen : (banks[0] || '');
}

// 重算自动项，使合计等于总额
function rebalanceSplitAmounts(editedMethod) {
    const total = roundMoney2(getCartTotals().total);
    if (selectedPaymentMethods.length === 1) {
        splitAmounts[selectedPaymentMethods[0]] = total;
        return;
    }
    const auto = getAutoSplitMethod(editedMethod);
    if (auto) {
        splitTouched[auto] = false;
        let others = 0;
        selectedPaymentMethods.forEach(m => {
            if (m !== auto) others = roundMoney2(others + (splitAmounts[m] || 0));
        });
        splitAmounts[auto] = roundMoney2(Math.max(0, total - others));
    }
}

// balanceLast=true 时把最后一项调整为余额，保证保存的金额精确合计为总额
function getCurrentPaymentSplits(balanceLast) {
    const total = roundMoney2(getCartTotals().total);
    const methods = selectedPaymentMethods.slice();
    let sum = 0;
    return methods.map((m, i) => {
        let amount = methods.length === 1 ? total : roundMoney2(splitAmounts[m] || 0);
        if (balanceLast && i === methods.length - 1 && methods.length > 1) {
            amount = roundMoney2(Math.max(0, total - sum));
        }
        sum = roundMoney2(sum + amount);
        return {
            method: m,
            label: PAYMENT_METHODS[m].label,
            amount: amount,
            bank: isBankPaymentMethod(m) ? getMethodBank(m) : ''
        };
    });
}

// 同步旧变量，避免其它历史代码读到过期状态
function syncCompatPaymentVars() {
    splitPaymentEnabled = selectedPaymentMethods.length > 1;
    selectedPaymentMethod = selectedPaymentMethods[0] || 'cash';
    const firstNonCash = selectedPaymentMethods.filter(m => isBankPaymentMethod(m))[0];
    selectedPaymentBank = firstNonCash ? getMethodBank(firstNonCash) : '';
    splitCashAmount = roundMoney2(splitAmounts.cash || 0);
    splitNonCashAmount = roundMoney2(selectedPaymentMethods
        .filter(m => isBankPaymentMethod(m))
        .reduce((sum, m) => sum + (splitAmounts[m] || 0), 0));
}

// 获取当前选中的支付方式信息（兼容旧调用）
function getSelectedPaymentInfo() {
    const settings = normalizeSelectedPaymentMethods();
    const method = selectedPaymentMethods[0] || 'cash';
    const bank = isBankPaymentMethod(method) ? getMethodBank(method) : '';
    return { method, bank, label: formatPaymentLabel(method), settings };
}

// 生成单个支付方式按钮（多选；active 表示已加入本次收款）
function paymentMethodButtonHTML(method, isActive, isAvailable) {
    const info = PAYMENT_METHODS[method];
    const classes = ['payment-method-btn'];
    if (isActive && isAvailable) classes.push('active');
    if (!isAvailable) classes.push('is-unavailable');

    const disableAttr = isAvailable ? '' : ' disabled aria-disabled="true"';
    const titleAttr = isAvailable
        ? 'Click to add / remove this payment method'
        : 'No bank configured — ask admin to add a bank';

    return `<button type="button" class="${classes.join(' ')}" data-method="${method}"${disableAttr} title="${titleAttr}">
            <i class="material-icons">${info.icon}</i>
            <span>${info.label}</span>
        </button>`;
}

// 每一行的银行选择器（带已选银行 logo）
function splitBankHTML(method) {
    const banks = getStorePaymentSettings().banks[method] || [];
    if (!banks.length) {
        return `<div class="split-bank-row"><i class="material-icons">error_outline</i><span class="split-status is-error">No bank configured — ask admin</span></div>`;
    }
    const chosen = banks.indexOf(paymentBanks[method]) !== -1 ? paymentBanks[method] : banks[0];
    paymentBanks[method] = chosen;
    const logo = getBankLogo(chosen);
    const options = banks.map(b => `<option value="${escapePosText(b)}"${b === chosen ? ' selected' : ''}>${escapePosText(b)}</option>`).join('');
    return `<div class="split-bank-row">
                <i class="material-icons">account_balance</i>
                ${logo ? `<img class="split-bank-logo" src="${logo}" alt="">` : ''}
                <select class="split-bank-select" data-split-bank="${method}" aria-label="${escapePosText(PAYMENT_METHODS[method].label)} bank">${options}</select>
            </div>`;
}

// 更新「自动补差额」标记，不重建输入框（避免打字时失焦）
function updateAutoRowClasses(editedMethod) {
    const amountsEl = document.getElementById('splitAmounts');
    if (!amountsEl) return;
    const auto = getAutoSplitMethod(editedMethod);
    amountsEl.querySelectorAll('.split-pay-row').forEach(row => {
        const isAuto = row.dataset.splitRow === auto;
        row.classList.toggle('is-auto', isAuto);
        const label = row.querySelector('.split-row > label');
        let tag = row.querySelector('.split-row-tag');
        if (isAuto && !tag && label) {
            tag = document.createElement('span');
            tag.className = 'split-row-tag';
            tag.textContent = 'AUTO';
            label.insertAdjacentElement('afterend', tag);
        } else if (!isAuto && tag) {
            tag.remove();
        }
    });
}

// 校验提示
function updateSplitStatus() {
    const el = document.getElementById('splitStatus');
    if (!el) return;
    const total = roundMoney2(getCartTotals().total);
    const splits = getCurrentPaymentSplits(false);
    const sum = roundMoney2(splits.reduce((acc, s) => acc + s.amount, 0));

    if (total <= 0) {
        el.className = 'split-status';
        el.textContent = 'Add items to the cart first';
        return;
    }
    if (splits.some(s => !(s.amount > 0))) {
        el.className = 'split-status is-error';
        el.textContent = 'Every selected method needs an amount above RM0.00';
        return;
    }
    const diff = roundMoney2(total - sum);
    if (Math.abs(diff) >= 0.01) {
        el.className = 'split-status is-error';
        el.textContent = diff > 0 ? `RM${diff.toFixed(2)} still unpaid` : `Over by RM${Math.abs(diff).toFixed(2)}`;
        return;
    }
    el.className = 'split-status is-ok';
    el.textContent = splits.map(s => `${paymentShort(s.method)} RM${s.amount.toFixed(2)}`).join(' + ') + ` = RM${total.toFixed(2)}`;
}

// 渲染拆单区（多选时才出现）
function renderSplitSection() {
    const section = document.getElementById('paymentSplitSection');
    const amountsEl = document.getElementById('splitAmounts');
    if (!section || !amountsEl) return;

    const total = roundMoney2(getCartTotals().total);
    if (selectedPaymentMethods.length < 2 || total <= 0 || !canUseSplitPayment()) {
        section.style.display = 'none';
        amountsEl.innerHTML = '';
        return;
    }

    section.style.display = '';
    ensureSplitAmounts();
    const auto = getAutoSplitMethod('');
    amountsEl.innerHTML = selectedPaymentMethods.map(m => {
        const info = PAYMENT_METHODS[m];
        return `<div class="split-pay-row${m === auto ? ' is-auto' : ''}" data-split-row="${m}">
                    <div class="split-row">
                        <label><i class="material-icons">${info.icon}</i> ${escapePosText(info.label)}</label>
                        ${m === auto ? '<span class="split-row-tag">AUTO</span>' : ''}
                        <div class="split-input">
                            <span>RM</span>
                            <input type="text" data-split-amount="${m}" inputmode="decimal" autocomplete="off"
                                value="${roundMoney2(splitAmounts[m] || 0).toFixed(2)}" aria-label="${escapePosText(info.label)} amount">
                        </div>
                        ${selectedPaymentMethods.length > 2 ? `<button type="button" class="split-remove-btn" data-split-remove="${m}" title="Remove ${escapePosText(info.label)}"><i class="material-icons">close</i></button>` : ''}
                    </div>
                    ${isBankPaymentMethod(m) ? splitBankHTML(m) : ''}
                </div>`;
    }).join('');
    updateSplitStatus();
}

// 购物车总额变化时：未手改过就重新平均，手改过就让自动项吸收差额
function syncSplitWithTotal() {
    if (selectedPaymentMethods.length < 2) {
        ensureSplitAmounts();
    } else if (!splitTouchedAny) {
        distributeSplitEvenly();
    } else {
        rebalanceSplitAmounts('');
    }
    syncCompatPaymentVars();
    renderSplitSection();
}

function resetSplitPayment() {
    splitAmounts = {};
    splitTouched = {};
    splitTouchedAny = false;
    distributeSplitEvenly();
    syncCompatPaymentVars();
    renderSplitSection();
}

// 点击支付方式按钮：加入 / 移出本次收款组合
function togglePaymentMethod(method, forceRemove) {
    if (!isPaymentMethodAvailable(method)) return;
    const index = selectedPaymentMethods.indexOf(method);
    if (forceRemove || index !== -1) {
        if (selectedPaymentMethods.length <= 1) {
            showPosToast('Keep at least one payment method');
            return;
        }
        selectedPaymentMethods = selectedPaymentMethods.filter(m => m !== method);
    } else {
        selectedPaymentMethods.push(method);
        selectedPaymentMethods.sort((a, b) => PAYMENT_METHOD_ORDER.indexOf(a) - PAYMENT_METHOD_ORDER.indexOf(b));
    }
    splitAmounts = {};
    splitTouched = {};
    splitTouchedAny = false;
    distributeSplitEvenly();
    syncCompatPaymentVars();
    vibrateDevice(20);
    renderPaymentOptions();
}

// 绑定拆单区事件（只绑一次，节点是动态生成的）
function initSplitPayment() {
    const amountsEl = document.getElementById('splitAmounts');
    if (amountsEl) {
        amountsEl.addEventListener('input', e => {
            const input = e.target.closest ? e.target.closest('[data-split-amount]') : null;
            if (!input) return;
            const method = input.dataset.splitAmount;
            const total = roundMoney2(getCartTotals().total);
            splitAmounts[method] = roundMoney2(Math.min(Math.max(parseMoneyInput(input.value), 0), total));
            splitTouched[method] = true;
            splitTouchedAny = true;
            rebalanceSplitAmounts(method);
            syncCompatPaymentVars();

            amountsEl.querySelectorAll('[data-split-amount]').forEach(el => {
                if (el === input || document.activeElement === el) return;
                el.value = roundMoney2(splitAmounts[el.dataset.splitAmount] || 0).toFixed(2);
            });
            updateAutoRowClasses(method);
            updateSplitStatus();
            updatePaymentHint();
        });

        amountsEl.addEventListener('change', e => {
            const select = e.target.closest ? e.target.closest('[data-split-bank]') : null;
            if (!select) return;
            paymentBanks[select.dataset.splitBank] = select.value;
            syncCompatPaymentVars();
            const row = select.closest('.split-pay-row');
            const logo = row ? row.querySelector('.split-bank-logo') : null;
            const dataUrl = getBankLogo(select.value);
            if (logo) {
                if (dataUrl) {
                    logo.src = dataUrl;
                    logo.style.display = '';
                } else {
                    logo.style.display = 'none';
                }
            }
            updatePaymentHint();
        });

        amountsEl.addEventListener('click', e => {
            const btn = e.target.closest ? e.target.closest('[data-split-remove]') : null;
            if (btn) togglePaymentMethod(btn.dataset.splitRemove, true);
        });
    }

    const equalBtn = document.getElementById('splitEqualBtn');
    if (equalBtn) {
        equalBtn.addEventListener('click', () => {
            if (!canUseSplitPayment()) return;
            distributeSplitEvenly();
            syncCompatPaymentVars();
            renderSplitSection();
            updatePaymentHint();
            vibrateDevice(20);
        });
    }
}

// 渲染支付方式按钮
function renderPaymentOptions() {
    const container = document.getElementById('paymentMethodOptions');
    if (!container) return;

    const settings = normalizeSelectedPaymentMethods();
    const enabledMethods = PAYMENT_METHOD_ORDER.filter(m => settings.enabled[m]);
    const availableMethods = getAvailablePaymentMethods(settings);

    if (enabledMethods.length === 0) {
        container.innerHTML = '<div class="payment-empty">No payment method configured for this store</div>';
        renderSplitSection();
        updatePaymentHint(settings);
        return;
    }

    if (availableMethods.length === 0) {
        container.innerHTML = enabledMethods.map(m => paymentMethodButtonHTML(m, false, false)).join('') +
            '<div class="payment-empty">No bank configured for QR / Credit Card / Online Banking — ask admin to add a bank.</div>';
        renderSplitSection();
        updatePaymentHint(settings);
        return;
    }

    selectedPaymentMethods.forEach(m => {
        if (!isBankPaymentMethod(m)) return;
        const banks = settings.banks[m] || [];
        if (banks.indexOf(paymentBanks[m]) === -1) paymentBanks[m] = banks[0] || '';
    });
    ensureSplitAmounts();
    syncCompatPaymentVars();

    container.innerHTML = enabledMethods.map(m =>
        paymentMethodButtonHTML(m, selectedPaymentMethods.indexOf(m) !== -1, availableMethods.indexOf(m) !== -1)
    ).join('');

    container.querySelectorAll('.payment-method-btn').forEach(btn => {
        if (btn.disabled) return;
        btn.addEventListener('click', () => togglePaymentMethod(btn.dataset.method));
    });

    renderSplitSection();
    updatePaymentHint(settings);
}

// 更新右上角提示：Cash + QR + Card …
function updatePaymentHint(settings) {
    const hint = document.getElementById('paymentHint');
    if (!hint) return;
    const s = settings || getStorePaymentSettings();
    const available = getAvailablePaymentMethods(s);
    let text;
    if (!available.length) {
        text = 'Not available';
    } else {
        const names = selectedPaymentMethods
            .filter(m => available.indexOf(m) !== -1)
            .map(m => paymentShort(m));
        text = names.length ? names.join(' + ') : getSelectedPaymentInfo().label;
    }
    hint.textContent = text;
    hint.title = text;
}

// 初始化支付区域事件
function initPaymentSection() {
    initSplitPayment();
    renderPaymentOptions();
}

function renderCart() {
    // 确保购物车容器使用我们的紧凑样式
    document.querySelectorAll('.cart-items, .cart-container, .cart-discount, .cart-summary, .cart-actions').forEach(elem => {
        elem.style.cssText = 'transition: none !important;';
        // 触发重绘
        void elem.offsetHeight;
        elem.style.cssText = '';
    });

    cartItems.innerHTML = '';

    const toggleContainer = document.getElementById('cartStaffPriceToggleContainer');
    if (toggleContainer) {
        toggleContainer.innerHTML = '';
    }

    if (cart.length === 0) {
        cartItems.innerHTML = '<div class="empty-cart">Your cart is empty</div>';
        cartTotal.textContent = 'RM0.00';
        checkoutBtn.disabled = true;
        if (splitPaymentEnabled) resetSplitPayment();

        // 优化结账和清空按钮
        const cartActionsContainer = document.querySelector('.cart-actions');
        if (cartActionsContainer) {
            // 清空现有按钮
            cartActionsContainer.innerHTML = '';

            // 添加清空购物车按钮
            const clearCartButton = document.createElement('button');
            clearCartButton.id = 'clearCartBtn';
            clearCartButton.innerHTML = '<i class="material-icons">delete_outline</i><span>Clear</span>';
            clearCartButton.disabled = true; // 空购物车时禁用清空按钮
            clearCartButton.addEventListener('click', clearCart);
            cartActionsContainer.appendChild(clearCartButton);

            // 添加结账按钮
            const checkoutButton = document.createElement('button');
            checkoutButton.id = 'checkoutBtn';
            checkoutButton.className = 'checkout-btn';
            checkoutButton.innerHTML = '<i class="material-icons">payment</i><span>Checkout</span>';
            checkoutButton.disabled = true; // 空购物车时禁用结账按钮
            checkoutButton.addEventListener('click', checkout);
            cartActionsContainer.appendChild(checkoutButton);
        }

        return;
    }

    // 移除可能存在的对话框
    const existingDialog = document.querySelector('.split-free-dialog');
    if (existingDialog) {
        existingDialog.remove();
    }

    const existingBackdrop = document.querySelector('.dialog-backdrop');
    if (existingBackdrop) {
        existingBackdrop.remove();
    }

    let subtotal = 0;
    let totalItems = 0;

    // 计算总商品数量和小计
    cart.forEach(item => {
        // 只有非免费商品才计入小计
        if (!item.isFree) {
            const activePrice = (applyStaffPrice && item.staffPriceEnabled && item.staffPrice !== null && item.staffPrice !== undefined)
                ? item.staffPrice
                : item.price;
            subtotal += activePrice * item.quantity;
        }
        totalItems += item.quantity;
    });

    // 添加购物车商品
    cart.forEach((item, index) => {
        const activePrice = (applyStaffPrice && item.staffPriceEnabled && item.staffPrice !== null && item.staffPrice !== undefined)
            ? item.staffPrice
            : item.price;
        const itemTotal = activePrice * item.quantity;

        const cartItemElement = document.createElement('div');
        cartItemElement.className = 'cart-item';

        // 如果是免费商品，添加免费类
        if (item.isFree) {
            cartItemElement.classList.add('free');
        }

        // 根据销售单位类型显示不同的界面
        const isWeightSale = item.saleUnit === 'weight';
        // 处理重量精度问题，确保显示最多3位小数
        const formattedQuantity = isWeightSale ? parseFloat(item.quantity.toFixed(3)) : item.quantity;
        const quantityDisplay = isWeightSale ? `${formattedQuantity}kg` : `${formattedQuantity}`;
        const pricePerUnit = isWeightSale ? `RM${activePrice.toFixed(2)}/kg` : `RM${activePrice.toFixed(2)}`;

        cartItemElement.innerHTML = `
            <div class="cart-item-header">
                <div class="cart-item-name">
                    ${item.name} 
                    ${isWeightSale ? '<span class="weight-indicator"><i class="material-icons">monitor_weight</i></span>' : ''}
                </div>
                <span class="cart-item-qty-badge">\u00d7${quantityDisplay}</span>
                <div class="cart-item-actions">
                    ${!isWeightSale && item.quantity > 1 ?
                `<button class="split-quantity-btn" data-index="${index}">
                            <i class="material-icons" style="font-size: 14px;">call_split</i> Split Free
                        </button>` :
                `<button class="free-item-btn ${item.isFree ? 'active' : ''}" data-index="${index}">
                            <i class="material-icons" style="font-size: 14px;">card_giftcard</i> ${item.isFree ? 'Free' : 'Mark Free'}
                        </button>`
            }
                    <button class="remove-btn" data-index="${index}">×</button>
                </div>
            </div>
            <div class="cart-item-details">
                <div class="cart-item-price-qty">
                    <span class="cart-item-price">${pricePerUnit}</span>
                    <div class="cart-item-quantity">
                        ${isWeightSale ?
                `<button class="edit-weight-btn" data-index="${index}">
                                <i class="material-icons">edit</i> ${quantityDisplay}
                            </button>` :
                `<button class="quantity-btn minus" data-index="${index}">-</button>
                            <span class="quantity">${quantityDisplay}</span>
                            <button class="quantity-btn plus" data-index="${index}">+</button>`
            }
                    </div>
                </div>
                <div class="cart-item-total">RM${itemTotal.toFixed(2)}</div>
            </div>
        `;

        cartItems.appendChild(cartItemElement);
    });

    // 添加事件监听器到购物车项目按钮
    document.querySelectorAll('.quantity-btn.minus').forEach(btn => {
        btn.addEventListener('click', () => {
            const index = parseInt(btn.dataset.index);
            updateQuantity(index, cart[index].quantity - 1);
        });
    });

    document.querySelectorAll('.quantity-btn.plus').forEach(btn => {
        btn.addEventListener('click', () => {
            const index = parseInt(btn.dataset.index);
            updateQuantity(index, cart[index].quantity + 1);
        });
    });

    document.querySelectorAll('.remove-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const index = parseInt(btn.dataset.index);
            removeFromCart(index);
        });
    });

    // 添加免费按钮事件监听
    document.querySelectorAll('.free-item-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const index = parseInt(btn.dataset.index);
            toggleFreeItem(index);
        });
    });

    // 添加拆分免费按钮事件监听
    document.querySelectorAll('.split-quantity-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const index = parseInt(btn.dataset.index);
            showSplitFreeDialog(index);
        });
    });

    // 创建折扣元素，但默认隐藏
    const discountElement = document.createElement('div');
    discountElement.className = 'cart-discount';
    discountElement.style.display = 'none'; // 默认隐藏
    discountElement.id = 'discountPanel';
    discountElement.innerHTML = `
        <div class="discount-type-selector">
            <label>
                <input type="radio" name="discountType" value="percent" ${discountType === 'percent' ? 'checked' : ''}>
                Percentage Discount
            </label>
            <label>
                <input type="radio" name="discountType" value="amount" ${discountType === 'amount' ? 'checked' : ''}>
                Fixed Amount
            </label>
        </div>
        <div class="discount-control ${discountType === 'percent' ? '' : 'hidden'}" id="percentDiscountControl">
            <label for="discountPercent">Discount (%):</label>
            <input type="number" id="discountPercent" min="0" max="100" value="${discountPercent}" step="5">
            <button id="applyPercentDiscountBtn"><i class="material-icons">check</i> Apply</button>
        </div>
        <div class="discount-control ${discountType === 'amount' ? '' : 'hidden'}" id="amountDiscountControl">
            <label for="discountAmount">Discount (RM):</label>
            <input type="number" id="discountAmount" min="0" max="${subtotal}" value="${discountAmount.toFixed(2)}" step="1">
            <button id="applyAmountDiscountBtn"><i class="material-icons">check</i> Apply</button>
        </div>
    `;
    cartItems.appendChild(discountElement);

    // 添加折扣类型切换事件监听
    discountElement.querySelectorAll('input[name="discountType"]').forEach(radio => {
        radio.addEventListener('change', () => {
            discountType = radio.value;
            document.getElementById('percentDiscountControl').classList.toggle('hidden', discountType !== 'percent');
            document.getElementById('amountDiscountControl').classList.toggle('hidden', discountType !== 'amount');
        });
    });

    // 添加折扣应用按钮事件监听
    document.getElementById('applyPercentDiscountBtn').addEventListener('click', applyPercentDiscount);
    document.getElementById('applyAmountDiscountBtn').addEventListener('click', applyAmountDiscount);

    // 计算折扣金额和总金额
    let discountValue = 0;

    if (discountType === 'percent') {
        discountValue = subtotal * (discountPercent / 100);
    } else {
        discountValue = Math.min(discountAmount, subtotal); // 确保折扣不超过小计
    }

    // 计算税率和税额
    const taxRate = (storeData && storeData.taxRate !== undefined) ? parseFloat(storeData.taxRate) : 0;
    const taxableAmount = subtotal - discountValue;
    const taxAmount = taxableAmount * (taxRate / 100);

    // 应用四舍五入到最接近的0.05规则
    const total = roundToNearest005(taxableAmount + taxAmount);

    // 检查是否有任何购物车项目有员工价
    const hasStaffPriceItems = cart.some(item => item.staffPriceEnabled && item.staffPrice !== undefined && item.staffPrice !== null);

    // 动态渲染顶部 Cart Header 右侧的员工价切换按钮
    const cartToggleContainer = document.getElementById('cartStaffPriceToggleContainer');
    if (cartToggleContainer) {
        if (hasStaffPriceItems) {
            cartToggleContainer.innerHTML = `
                <button id="staffPriceToggleBtn" class="staff-price-toggle-btn ${applyStaffPrice ? 'active' : ''}">
                    <i class="material-icons">badge</i>
                    <span>Staff Price</span>
                </button>
            `;
            // 添加员工价格开关事件监听
            const staffPriceToggle = document.getElementById('staffPriceToggleBtn');
            if (staffPriceToggle) {
                staffPriceToggle.addEventListener('click', function() {
                    applyStaffPrice = !applyStaffPrice;
                    renderCart();
                });
            }
        } else {
            cartToggleContainer.innerHTML = '';
        }
    }

    // 添加小计、折扣、税额和总计显示
    const summaryElement = document.createElement('div');
    summaryElement.className = 'cart-summary';
    summaryElement.innerHTML = `
        <div class="summary-row">
            <span>Subtotal:</span>
            <span>RM${subtotal.toFixed(2)}</span>
        </div>
        ${discountValue > 0 ? `
        <div class="summary-row discount">
            <span>Discount ${discountType === 'percent' ? `(${discountPercent}%)` : '(Fixed)'}:</span>
            <span>-RM${discountValue.toFixed(2)}</span>
        </div>
        ` : ''}
        ${taxRate > 0 ? `
        <div class="summary-row tax-row" style="color: #64748b; font-size: 0.95em;">
            <span>Tax (${taxRate}%):</span>
            <span>RM${taxAmount.toFixed(2)}</span>
        </div>
        ` : ''}
        <div class="summary-row total">
            <span>Total:</span>
            <span style="display: flex; align-items: center;">
                RM${total.toFixed(2)}
                <button id="toggleDiscountBtn" class="toggle-discount-btn" title="Apply discount" style="background: none; border: none; cursor: pointer; margin: 0 0 0 8px; padding: 0; width: 26px; height: 26px; display: flex; align-items: center; justify-content: center; border-radius: 50%; background-color: #f5f5f5;">
                    <i class="material-icons" style="color: #0097a7; font-size: 16px;">local_offer</i>
                </button>
            </span>
        </div>
    `;
    cartItems.appendChild(summaryElement);

    // 添加折扣切换按钮事件监听
    document.getElementById('toggleDiscountBtn').addEventListener('click', () => {
        const discountPanel = document.getElementById('discountPanel');
        const toggleBtn = document.getElementById('toggleDiscountBtn');

        if (discountPanel.style.display === 'none') {
            discountPanel.style.display = 'block';
            toggleBtn.classList.add('active');
            // 滚动到折扣面板位置
            discountPanel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else {
            discountPanel.style.display = 'none';
            toggleBtn.classList.remove('active');
        }
    });

    cartTotal.textContent = `RM${total.toFixed(2)}`;
    checkoutBtn.disabled = false;
    syncSplitWithTotal();

    // 优化结账和清空按钮
    const cartActionsContainer = document.querySelector('.cart-actions');
    if (cartActionsContainer) {
        // 清空现有按钮
        cartActionsContainer.innerHTML = '';

        // 添加清空购物车按钮
        const clearCartButton = document.createElement('button');
        clearCartButton.id = 'clearCartBtn';
        clearCartButton.innerHTML = '<i class="material-icons">delete_outline</i><span>Clear</span>';
        clearCartButton.addEventListener('click', clearCart);
        cartActionsContainer.appendChild(clearCartButton);

        // 添加结账按钮
        const checkoutButton = document.createElement('button');
        checkoutButton.id = 'checkoutBtn';
        checkoutButton.className = 'checkout-btn';
        checkoutButton.innerHTML = '<i class="material-icons">payment</i><span>Checkout</span>';
        checkoutButton.disabled = cart.length === 0;
        checkoutButton.addEventListener('click', checkout);
        cartActionsContainer.appendChild(checkoutButton);
    }

    // 添加编辑重量按钮事件监听器（因为按钮是动态创建的）
    document.querySelectorAll('.edit-weight-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const index = parseInt(btn.dataset.index);
            showEditWeightDialog(index);
        });
    });
}

// 切换商品免费状态
function toggleFreeItem(index) {
    if (index >= 0 && index < cart.length) {
        // 切换免费状态
        cart[index].isFree = !cart[index].isFree;

        // 重新渲染购物车
        renderCart();
    }
}

// 添加商品到购物车
function addToCart(productId) {
    vibrateDevice(50);
    const product = products[productId];
    if (!product) return;

    // 检查商品是否是按重量销售
    if (product.saleUnit === 'weight') {
        showWeightInputDialog(productId);
        return;
    }

    // 检查商品库存（按数量销售的商品且非无限商品）
    if (product.stock !== undefined && product.saleUnit !== 'infinite') {
        // 计算当前购物车中该商品的数量
        const existingItemIndex = cart.findIndex(item => item.id === productId);
        const currentCartQuantity = existingItemIndex !== -1 ? cart[existingItemIndex].quantity : 0;

        // 检查库存是否足够
        if (product.stock <= 0) {
            alert('This product is out of stock');
            return;
        }

        // 检查是否超过可用库存
        if (currentCartQuantity >= product.stock) {
            alert(`Cannot add more. Only ${product.stock} items available in stock.`);
            return;
        }
    }

    // 计算实际使用的价格（如果启用促销价格则使用促销价格，否则使用正常价格）
    const displayPrice = (product.promotionEnabled && product.promotionPrice !== null && product.promotionPrice !== undefined)
        ? product.promotionPrice
        : product.price;

    // 检查购物车是否已存在该商品
    const existingItemIndex = cart.findIndex(item => item.id === productId);

    if (existingItemIndex !== -1) {
        // 如果已存在，增加数量并更新价格（以防促销价格有变化）
        cart[existingItemIndex].quantity += 1;
        cart[existingItemIndex].price = displayPrice;
        cart[existingItemIndex].staffPrice = product.staffPrice;
        cart[existingItemIndex].staffPriceEnabled = product.staffPriceEnabled;
    } else {
        // 否则添加新项目，默认不是免费商品
        cart.push({
            id: productId,
            name: product.name,
            price: displayPrice,
            quantity: 1,
            isFree: false,
            saleUnit: product.saleUnit || 'piece',
            staffPrice: product.staffPrice,
            staffPriceEnabled: product.staffPriceEnabled
        });
    }

    // 更新购物车显示
    renderCart();
}

// 显示重量输入对话框
function showWeightInputDialog(productId) {
    const product = products[productId];
    if (!product) return;

    // 创建背景
    const backdrop = document.createElement('div');
    backdrop.className = 'dialog-backdrop';
    document.body.appendChild(backdrop);

    // 创建对话框
    const dialog = document.createElement('div');
    dialog.className = 'weight-input-dialog';
    dialog.innerHTML = `
        <h4>
            <span><i class="material-icons">monitor_weight</i> Enter Weight</span>
            <button class="close-dialog">&times;</button>
        </h4>
        <div class="product-info">
            <div class="product-name">${product.name}</div>
            <div class="product-price">${(product.promotionEnabled && product.promotionPrice !== null && product.promotionPrice !== undefined)
            ? `<div style="display: flex; flex-direction: column; align-items: center; gap: 2px;"><span style="text-decoration: line-through; color: #999; font-size: 0.85em;">RM${product.price.toFixed(2)}</span><span style="color: #f44336; font-weight: bold;">RM${product.promotionPrice.toFixed(2)}</span></div> per kg`
            : `RM${product.price.toFixed(2)} per kg`}</div>
        </div>
        <div class="input-count-buttons">
            <button class="count-btn active" data-count="1">1</button>
            <button class="count-btn" data-count="2">2</button>
            <button class="count-btn" data-count="3">3</button>
        </div>
        <div id="weightInputsContainer">
            <div class="weight-input-group">
                <label for="weightInput1">Weight 1 (kg):</label>
                <input type="number" id="weightInput1" class="weight-input" min="0.001" max="999" step="0.001" value="1.000" placeholder="Enter weight in kg">
            </div>
        </div>
        <div class="weight-total">
            Total: <span id="weightTotal">RM${((product.promotionEnabled && product.promotionPrice !== null && product.promotionPrice !== undefined) ? product.promotionPrice : product.price).toFixed(2)}</span>
        </div>
        <button class="add-to-cart-btn">
            <i class="material-icons">add_shopping_cart</i> Add to Cart
        </button>
    `;
    document.body.appendChild(dialog);

    let inputCount = 1;

    // 获取容器和按钮元素
    const inputsContainer = document.getElementById('weightInputsContainer');
    const weightTotal = document.getElementById('weightTotal');
    const addButton = dialog.querySelector('.add-to-cart-btn');
    const closeButton = dialog.querySelector('.close-dialog');
    const countButtons = dialog.querySelectorAll('.count-btn');

    // 计算实际使用的价格（如果启用促销价格则使用促销价格，否则使用正常价格）
    const displayPrice = (product.promotionEnabled && product.promotionPrice !== null && product.promotionPrice !== undefined)
        ? product.promotionPrice
        : product.price;

    // 更新总价函数
    const updateTotal = () => {
        let totalWeight = 0;
        const inputs = dialog.querySelectorAll('.weight-input');
        inputs.forEach(input => {
            const weight = parseFloat(input.value) || 0;
            totalWeight += weight;
        });
        // 处理浮点数精度问题，保留3位小数
        totalWeight = parseFloat(totalWeight.toFixed(3));
        const total = totalWeight * displayPrice;
        weightTotal.textContent = `RM${total.toFixed(2)}`;
        return totalWeight;
    };

    // 添加输入框函数
    const addWeightInput = (count) => {
        inputsContainer.innerHTML = '';
        inputCount = count;

        for (let i = 1; i <= count; i++) {
            const inputGroup = document.createElement('div');
            inputGroup.className = 'weight-input-group';
            inputGroup.innerHTML = `
                <label for="weightInput${i}">Weight ${i} (kg):</label>
                <input type="number" id="weightInput${i}" class="weight-input" min="0.001" max="999" step="0.001" value="1.000" placeholder="Enter weight in kg">
            `;
            inputsContainer.appendChild(inputGroup);
        }

        // 为所有新输入框添加事件监听
        dialog.querySelectorAll('.weight-input').forEach(input => {
            input.addEventListener('input', updateTotal);
        });

        updateTotal();

        // 聚焦第一个输入框
        const firstInput = dialog.querySelector('.weight-input');
        if (firstInput) {
            firstInput.focus();
            firstInput.select();
        }
    };

    // 按钮点击事件
    countButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const count = parseInt(btn.dataset.count);

            // 更新按钮状态
            countButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            // 添加对应数量的输入框
            addWeightInput(count);
        });
    });

    // 初始化第一个输入框的事件
    dialog.querySelector('.weight-input').addEventListener('input', updateTotal);

    // 添加关闭事件
    const closeDialog = () => {
        dialog.remove();
        backdrop.remove();
    };

    closeButton.addEventListener('click', closeDialog);
    backdrop.addEventListener('click', closeDialog);

    // 添加到购物车按钮事件
    addButton.addEventListener('click', () => {
        const totalWeight = updateTotal();

        if (totalWeight <= 0) {
            alert('Please enter valid weights greater than 0');
            return;
        }

        // 检查库存（按重量销售的商品库存通常以kg为单位）
        if (product.stock !== undefined) {
            const existingItem = cart.find(item => item.id === productId);
            const currentCartWeight = existingItem ? existingItem.quantity : 0;

            if (product.stock <= 0) {
                alert('This product is out of stock');
                return;
            }

            if (currentCartWeight + totalWeight > product.stock) {
                alert(`Cannot add ${totalWeight.toFixed(3)}kg. Only ${(product.stock - currentCartWeight).toFixed(3)}kg available in stock.`);
                return;
            }
        }

        // 计算实际使用的价格（如果启用促销价格则使用促销价格，否则使用正常价格）
        const displayPrice = (product.promotionEnabled && product.promotionPrice !== null && product.promotionPrice !== undefined)
            ? product.promotionPrice
            : product.price;

        // 查找是否已存在该商品
        const existingItemIndex = cart.findIndex(item => item.id === productId);

        if (existingItemIndex !== -1) {
            // 如果已存在，增加重量并更新价格（以防促销价格有变化）
            cart[existingItemIndex].quantity += totalWeight;
            cart[existingItemIndex].price = displayPrice;
            cart[existingItemIndex].staffPrice = product.staffPrice;
            cart[existingItemIndex].staffPriceEnabled = product.staffPriceEnabled;
        } else {
            // 否则添加新项目
            cart.push({
                id: productId,
                name: product.name,
                price: displayPrice,
                quantity: totalWeight,
                isFree: false,
                saleUnit: 'weight',
                staffPrice: product.staffPrice,
                staffPriceEnabled: product.staffPriceEnabled
            });
        }

        // 关闭对话框
        closeDialog();

        // 更新购物车显示
        renderCart();
    });

    // 聚焦第一个输入框并选中文本
    const firstInput = dialog.querySelector('.weight-input');
    firstInput.focus();
    firstInput.select();
}

// 显示编辑重量对话框
function showEditWeightDialog(index) {
    if (index < 0 || index >= cart.length) return;

    const item = cart[index];
    if (item.saleUnit !== 'weight') return;

    const product = products[item.id];
    if (!product) return;

    // 创建背景
    const backdrop = document.createElement('div');
    backdrop.className = 'dialog-backdrop';
    document.body.appendChild(backdrop);

    // 创建对话框
    const dialog = document.createElement('div');
    dialog.className = 'weight-input-dialog';
    dialog.innerHTML = `
        <h4>
            <span><i class="material-icons">edit</i> Edit Weight</span>
            <button class="close-dialog">&times;</button>
        </h4>
        <div class="product-info">
            <div class="product-name">${item.name}</div>
            <div class="product-price">RM${item.price.toFixed(2)} per kg</div>
            <div class="current-weight">Current: ${item.quantity.toFixed(3)}kg</div>
        </div>
        <div class="weight-input-group">
            <label for="editWeightInput">New Weight (kg):</label>
            <input type="number" id="editWeightInput" class="weight-input" min="0.001" max="999" step="0.001" value="${item.quantity.toFixed(3)}" placeholder="Enter weight in kg">
        </div>
        <div class="weight-total">
            Total: <span id="editWeightTotal">RM${(item.quantity * item.price).toFixed(2)}</span>
        </div>
        <button class="update-weight-btn">
            <i class="material-icons">save</i> Update Weight
        </button>
    `;
    document.body.appendChild(dialog);

    // 获取输入和按钮元素
    const weightInput = document.getElementById('editWeightInput');
    const weightTotal = document.getElementById('editWeightTotal');
    const updateButton = dialog.querySelector('.update-weight-btn');
    const closeButton = dialog.querySelector('.close-dialog');

    // 更新总价函数
    const updateTotal = () => {
        let weight = parseFloat(weightInput.value) || 0;
        // 处理浮点数精度问题，保留3位小数
        weight = parseFloat(weight.toFixed(3));
        const total = weight * item.price;
        weightTotal.textContent = `RM${total.toFixed(2)}`;
    };

    // 输入框变化时更新总价
    weightInput.addEventListener('input', updateTotal);

    // 添加关闭事件
    const closeDialog = () => {
        dialog.remove();
        backdrop.remove();
    };

    closeButton.addEventListener('click', closeDialog);
    backdrop.addEventListener('click', closeDialog);

    // 更新重量按钮事件
    updateButton.addEventListener('click', () => {
        const newWeight = parseFloat(weightInput.value);

        if (isNaN(newWeight) || newWeight <= 0) {
            alert('Please enter a valid weight greater than 0');
            return;
        }

        // 检查库存
        if (product.stock !== undefined) {
            const otherCartWeight = cart.reduce((total, cartItem, cartIndex) => {
                if (cartIndex !== index && cartItem.id === item.id) {
                    return total + cartItem.quantity;
                }
                return total;
            }, 0);

            if (product.stock <= 0) {
                alert('This product is out of stock');
                return;
            }

            if (otherCartWeight + newWeight > product.stock) {
                alert(`Cannot set weight to ${newWeight}kg. Only ${(product.stock - otherCartWeight).toFixed(3)}kg available in stock.`);
                return;
            }
        }

        // 更新购物车中的重量，处理精度问题
        cart[index].quantity = parseFloat(newWeight.toFixed(3));

        // 关闭对话框
        closeDialog();

        // 更新购物车显示
        renderCart();
    });

    // 聚焦输入框并选中文本
    weightInput.focus();
    weightInput.select();
}

// 结账
function checkout() {
    vibrateDevice(50);
    if (cart.length === 0) return;

    // 检查收银员姓名是否已设置
    if (!cashierName) {
        alert('Please enter the cashier name first');
        showModal(cashierNameModal);
        return;
    }

    // 校验支付方式：任意组合，逐项检查金额与银行
    const paymentInfo = getSelectedPaymentInfo();
    const availableMethods = getAvailablePaymentMethods(paymentInfo.settings);

    if (availableMethods.length === 0) {
        alert('No available payment method for this store. Please ask admin to add a bank for QR / Credit Card / Online Banking.');
        return;
    }

    const paymentTotal = roundMoney2(getCartTotals().total);
    const splitsForCheck = getCurrentPaymentSplits(false);
    if (!splitsForCheck.length) {
        alert('Please select at least one payment method.');
        return;
    }

    if (splitsForCheck.length > 1) {
        if (splitsForCheck.some(s => !(s.amount > 0))) {
            alert('Split payment: every selected method needs an amount above RM0.00.');
            return;
        }
        const sum = roundMoney2(splitsForCheck.reduce((acc, s) => acc + s.amount, 0));
        if (Math.abs(sum - paymentTotal) >= 0.01) {
            alert(`Split payment: the amounts must add up to RM${paymentTotal.toFixed(2)} (currently RM${sum.toFixed(2)}).`);
            return;
        }
    }

    for (const s of splitsForCheck) {
        if (!isBankPaymentMethod(s.method)) continue;
        const banks = (paymentInfo.settings && paymentInfo.settings.banks && paymentInfo.settings.banks[s.method]) || [];
        if (!banks.length) {
            alert(`No bank configured for ${PAYMENT_METHODS[s.method].label}. Please ask admin to add a bank.`);
            return;
        }
        if (!s.bank) {
            alert(`Please select a bank for ${PAYMENT_METHODS[s.method].label} payment.`);
            return;
        }
    }

    // 保存时用最后一项吸收差额，保证拆分金额精确合计为总额
    const splitsForSave = getCurrentPaymentSplits(true);

    // 现金支付不需要输入实收金额：直接按购物车总额收款，所以不记录实收/找零
    let cashReceived = null;
    let changeAmount = null;

    // 查找新的结账按钮
    const checkoutButton = document.getElementById('checkoutBtn');

    // 禁用结账按钮，防止重复提交
    if (checkoutButton) {
        checkoutButton.disabled = true;
        checkoutButton.innerHTML = '<i class="material-icons">hourglass_empty</i><span>Processing...</span>';
    } else {
        // 兼容旧的按钮
        checkoutBtn.disabled = true;
        checkoutBtn.innerHTML = '<i class="material-icons">hourglass_empty</i> Processing...';
    }

    try {
        // 生成账单号
        let billNumber = generateBillNumber();

        // 计算小计、折扣和总计
        let subtotal = cart.reduce((sum, item) => {
            if (item.isFree) return sum;
            const activePrice = (applyStaffPrice && item.staffPriceEnabled && item.staffPrice !== null && item.staffPrice !== undefined)
                ? item.staffPrice
                : item.price;
            return sum + activePrice * item.quantity;
        }, 0);

        // 根据折扣类型计算折扣金额
        let discountValue = 0;
        if (discountType === 'percent') {
            discountValue = subtotal * (discountPercent / 100);
        } else {
            discountValue = Math.min(discountAmount, subtotal); // 确保折扣不超过小计
        }

        // 计算税率和税额
        const taxRate = (storeData && storeData.taxRate !== undefined) ? parseFloat(storeData.taxRate) : 0;
        const taxableAmount = subtotal - discountValue;
        const taxAmount = taxableAmount * (taxRate / 100);

        // 应用舍入规则：Nearest 0.05
        let total = roundToNearest005(taxableAmount + taxAmount);

        // 保存当前购物车的副本，以便在处理过程中避免被修改
        let cartCopy = cart.map(item => ({ ...item }));

        // 准备销售数据
        let saleData = {
            billNumber: billNumber,
            items: cartCopy.map(item => {
                const activePrice = (applyStaffPrice && item.staffPriceEnabled && item.staffPrice !== null && item.staffPrice !== undefined)
                    ? item.staffPrice
                    : item.price;
                return {
                    id: item.id,
                    name: item.name,
                    price: activePrice,
                    quantity: item.quantity,
                    subtotal: item.isFree ? 0 : activePrice * item.quantity,
                    isFree: item.isFree,
                    saleUnit: item.saleUnit || 'piece',
                    originalPrice: item.price,
                    isStaffPriceApplied: applyStaffPrice && item.staffPriceEnabled && item.staffPrice !== null && item.staffPrice !== undefined
                };
            }),
            subtotal: subtotal,
            discountType: discountType,
            discountPercent: discountType === 'percent' ? discountPercent : 0,
            discountAmount: discountValue,
            taxRate: taxRate,
            taxAmount: taxAmount,
            total_amount: total,
            isStaffPriceApplied: applyStaffPrice,
            paymentMethod: splitsForSave.length > 1 ? 'split' : splitsForSave[0].method,
            paymentMethodLabel: splitsForSave.map(s => paymentShort(s.method)).join(' + '),
            paymentBank: (splitsForSave.filter(s => isBankPaymentMethod(s.method))[0] || {}).bank || '',
            paymentSplits: splitsForSave.length > 1 ? splitsForSave : null,
            cashReceived: cashReceived,
            changeAmount: changeAmount,
            cashierName: cashierName, // 添加收银员姓名
            cashierShift: cashierShift, // 添加收银员班次
            shiftInfo: {
                cashierName: cashierName,
                cashierShift: cashierShift,
                shiftTime: getCurrentDateTime()
            }
        };

        console.log("准备提交的销售数据:", saleData);

        // 获取店铺ID
        let storeId = localStorage.getItem('store_id');

        // 清空购物车 - 在开始处理前就清空，避免任何可能的引用问题
        let oldCart = [...cart];
        cart = [];
        applyStaffPrice = false;
        renderCart();

        // 更新商品库存
        updateProductInventory(storeId, oldCart)
            .then(() => {
                console.log("商品库存更新成功，正在添加销售记录...");
                // 添加销售记录到数据库
                return addSaleRecord(saleData);
            })
            .then(saleId => {
                console.log('销售记录添加成功，ID:', saleId);
                // 清除销售数据缓存，确保销售历史页显示最新数据
                cachedSalesData = null;
                // 显示成功模态框
                showSuccessModal(saleData, saleId);
            })
            .catch(error => {
                console.error('结账处理失败:', error);
                // 显示更详细的错误信息
                let errorMsg = 'Checkout failed';

                if (error) {
                    if (error.message) {
                        errorMsg += `: ${error.message}`;
                    } else if (typeof error === 'string') {
                        errorMsg += `: ${error}`;
                    } else {
                        errorMsg += '. Check console for details.';
                    }
                }

                alert(errorMsg + '. Please try again.');

                // 尽管出错，仍然显示成功模态框，但提示用户数据可能未完全保存
                let saleId = "ERROR-" + new Date().getTime();
                showSuccessModal(saleData, saleId);
                alert("Note: the sale may not be fully saved to the database, but the receipt has been generated. Please keep a copy of the receipt.");
            })
            .finally(() => {
                // 确保按钮恢复正常状态
                const checkoutButton = document.getElementById('checkoutBtn');
                if (checkoutButton) {
                    checkoutButton.disabled = false;
                    checkoutButton.innerHTML = '<i class="material-icons">payment</i><span>Checkout</span>';
                } else {
                    checkoutBtn.disabled = false;
                    checkoutBtn.innerHTML = '<i class="material-icons">payment</i> Checkout';
                }
            });
    } catch (error) {
        console.error('结账过程中发生异常:', error);
        alert(`An unexpected error occurred: ${error.message || 'Unknown error'}. Please try again.`);
        checkoutBtn.disabled = false;
        checkoutBtn.innerHTML = '<i class="material-icons">payment</i> Checkout';
    }
}

// 显示结账成功模态框
function showSuccessModal(saleData, saleId) {
    vibrateDevice([100, 50, 100]);
    // 确保显示的总金额是按照Nearest 0.05规则舍入的
    const totalAmount = saleData.total_amount;

    // 支付信息
    const paymentDisplay = getSalePaymentDisplay(saleData);
    const paymentLabel = paymentDisplay.label;
    const paymentBankLabel = saleData.paymentBank || '';
    const hasCashReceived = saleData.cashReceived !== null && saleData.cashReceived !== undefined;

    // 分批付款：列出每一部分的金额
    const splitRowsHTML = normalizePaymentSplits(saleData.paymentSplits).map(s => {
        const label = PAYMENT_METHODS[s.method] ? PAYMENT_METHODS[s.method].label : (s.label || s.method || '');
        const bank = s.bank ? ` (${s.bank})` : '';
        return `
                <div style="display: flex; justify-content: space-between; margin-top: 4px; color: #1e293b;">
                    <span>${escapePosText(label)}${escapePosText(bank)}:</span>
                    <span>RM${(Number(s.amount) || 0).toFixed(2)}</span>
                </div>`;
    }).join('');
    const hasSplit = !!splitRowsHTML;

    // 创建简化的成功提示
    let successHTML = `
        <div class="success-message">
            <div class="success-icon">
                <i class="material-icons">check_circle</i>
            </div>
            <div class="success-total">
                <div class="total-label">Total Amount</div>
                <div class="total-value">RM${totalAmount.toFixed(2)}</div>
            </div>
            
            <div class="receipt-summary" style="width: 100%; border-top: 1px dashed #cbd5e1; margin-top: 15px; padding-top: 15px; font-size: 14px; text-align: left; color: #475569;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                    <span>Subtotal:</span>
                    <span>RM${saleData.subtotal.toFixed(2)}</span>
                </div>
                ${saleData.discountAmount > 0 ? `
                <div style="display: flex; justify-content: space-between; margin-bottom: 6px; color: #f44336;">
                    <span>Discount ${saleData.discountType === 'percent' ? `(${saleData.discountPercent}%)` : '(Fixed)'}:</span>
                    <span>-RM${saleData.discountAmount.toFixed(2)}</span>
                </div>
                ` : ''}
                ${saleData.taxAmount > 0 ? `
                <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                    <span>Tax (${saleData.taxRate}%):</span>
                    <span>RM${saleData.taxAmount.toFixed(2)}</span>
                </div>
                ` : ''}
                <div style="display: flex; justify-content: space-between; font-weight: bold; border-top: 1px solid #cbd5e1; padding-top: 6px; margin-top: 6px; color: #1e293b; font-size: 15px;">
                    <span>Grand Total:</span>
                    <span>RM${totalAmount.toFixed(2)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin-top: 8px; color: #1e293b;">
                    <span>Payment:</span>
                    <span style="font-weight: 600; text-align: right;">${escapePosText(paymentLabel)}</span>
                </div>
                ${splitRowsHTML}
                ${(!hasSplit && paymentBankLabel) ? `
                <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 4px; color: #1e293b;">
                    <span>Bank:</span>
                    <span style="font-weight: 600; text-align: right;">${bankCellHTML(paymentBankLabel) || escapePosText(paymentBankLabel)}</span>
                </div>
                ` : ''}
                ${hasCashReceived ? `
                <div style="display: flex; justify-content: space-between; margin-top: 4px;">
                    <span>Cash Received:</span>
                    <span>RM${Number(saleData.cashReceived).toFixed(2)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin-top: 4px;">
                    <span>Change:</span>
                    <span>RM${Number(saleData.changeAmount || 0).toFixed(2)}</span>
                </div>
                ` : ''}
            </div>
        </div>
    `;

    receiptDetails.innerHTML = successHTML;

    // 添加简约风格和动画效果
    const style = document.createElement('style');
    style.textContent = `
        .success-message {
            display: flex;
            flex-direction: column;
            align-items: center;
            padding: 20px;
            text-align: center;
        }
        .success-icon {
            margin-bottom: 20px;
        }
        .success-icon i {
            font-size: 64px;
            color: #4CAF50;
            animation: successAnimation 1.2s ease-in-out;
        }
        @keyframes successAnimation {
            0% { 
                transform: scale(0); 
                opacity: 0; 
            }
            40% { 
                transform: scale(1.2); 
                opacity: 1; 
            }
            60% { 
                transform: scale(0.9); 
            }
            80% { 
                transform: scale(1.1); 
            }
            100% { 
                transform: scale(1); 
            }
        }
        .success-total {
            margin-bottom: 15px;
            animation: fadeInUp 0.6s ease-out 0.3s both;
        }
        @keyframes fadeInUp {
            from {
                opacity: 0;
                transform: translateY(20px);
            }
            to {
                opacity: 1;
                transform: translateY(0);
            }
        }
        .total-label {
            font-size: 16px;
            color: #666;
            margin-bottom: 5px;
        }
        .total-value {
            font-size: 42px;
            font-weight: bold;
            color: #333;
        }
        #checkoutSuccessModal .modal-content {
            max-width: 350px;
            border-radius: 16px;
            padding: 30px;
            text-align: center;
            box-shadow: 0 10px 25px rgba(0,0,0,0.1);
        }
        .success-actions {
            margin-top: 25px;
            width: 100%;
            animation: fadeIn 0.5s ease-out 0.6s both;
        }
        @keyframes fadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
        }
        #okBtn {
            background: linear-gradient(135deg, #26c6da, #00acc1);
            color: white;
            border: none;
            padding: 14px 28px;
            border-radius: 8px;
            font-size: 16px;
            font-weight: 500;
            width: 100%;
            cursor: pointer;
            transition: all 0.3s ease;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
        }
        #okBtn:hover {
            background: linear-gradient(135deg, #00acc1, #0097a7);
            transform: translateY(-2px);
            box-shadow: 0 6px 12px rgba(0,0,0,0.15);
        }
        #okBtn:active {
            transform: translateY(0);
            box-shadow: 0 3px 6px rgba(0,0,0,0.1);
        }
        #okBtn i {
            font-size: 20px;
        }
    `;
    document.head.appendChild(style);

    // 更新按钮容器
    const successActionsDiv = document.createElement('div');
    successActionsDiv.className = 'success-actions';

    // 创建"OK"按钮
    const okBtn = document.createElement('button');
    okBtn.id = 'okBtn';
    okBtn.innerHTML = '<i class="material-icons">done</i> OK';
    okBtn.addEventListener('click', newSale);

    // 添加按钮到容器
    successActionsDiv.appendChild(okBtn);
    receiptDetails.appendChild(successActionsDiv);

    // 移除旧的按钮元素（如果存在）
    const oldPrintBtn = document.getElementById('printReceiptBtn');
    const oldNewSaleBtn = document.getElementById('newSaleBtn');
    if (oldPrintBtn) oldPrintBtn.remove();
    if (oldNewSaleBtn) oldNewSaleBtn.remove();

    // 显示模态框
    checkoutSuccessModal.style.display = 'block';

    // 重置结账按钮
    const checkoutButton = document.getElementById('checkoutBtn');
    if (checkoutButton) {
        checkoutButton.disabled = false;
        checkoutButton.innerHTML = '<i class="material-icons">payment</i><span>Checkout</span>';
    } else {
        checkoutBtn.disabled = false;
        checkoutBtn.innerHTML = '<i class="material-icons">payment</i> Checkout';
    }
}

// 打印小票
function printReceipt() {
    const printWindow = window.open('', '_blank');
    printWindow.document.write('<html><head><title>Sales Receipt</title>');

    // 添加打印样式
    printWindow.document.write(`
        <style>
            body { font-family: Arial, sans-serif; }
            .receipt { width: 300px; margin: 0 auto; }
            .receipt-header { text-align: center; margin-bottom: 10px; }
            table { width: 100%; border-collapse: collapse; }
            th, td { text-align: left; padding: 5px; }
            .receipt-total { margin-top: 10px; text-align: right; }
        </style>
    `);

    printWindow.document.write('</head><body>');
    printWindow.document.write(receiptDetails.innerHTML);
    printWindow.document.write('</body></html>');

    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    printWindow.close();
}

// 开始新交易
function newSale() {
    // 清空购物车
    clearCart();
    // 隐藏成功模态框
    hideModal(checkoutSuccessModal);
}

// 清空购物车
function clearCart() {
    vibrateDevice(50);
    cart = [];
    // 重置折扣值，解决结账后折扣仍然存在的问题
    discountPercent = 0;
    discountAmount = 0;
    discountType = 'percent';
    applyStaffPrice = false;
    renderCart();
}

// 更新当前日期时间
function updateDateTime() {
    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = now.getFullYear();
    const hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const hours12 = hours % 12 || 12;

    const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const weekday = weekdays[now.getDay()];

    let container = currentDateTime.querySelector('.datetime-container');
    if (!container) {
        currentDateTime.innerHTML = `
            <div class="datetime-container">
                <div class="date-display">
                    <span class="calendar-icon">📅</span>
                    <span class="date"></span>
                    <span class="weekday"></span>
                </div>
                <div class="time-display">
                    <span class="clock-icon">🕒</span>
                    <span class="time-hours-mins"></span>
                    <span class="seconds"></span>
                    <span class="ampm"></span>
                </div>
            </div>
        `;
        container = currentDateTime.querySelector('.datetime-container');

        const style = document.createElement('style');
        if (!document.querySelector('style#datetime-style')) {
            style.id = 'datetime-style';
            style.textContent = `
                .datetime-container {
                    display: flex;
                    flex-direction: row;
                    align-items: center;
                    justify-content: space-between;
                    padding: 6px 16px;
                    border-radius: 30px;
                    font-size: 14px;
                    font-family: 'Poppins', 'Roboto', -apple-system, sans-serif;
                    background: #ffffff;
                    border: 1px solid #cbd5e1;
                    color: #0f172a;
                    box-shadow: 0 2px 6px rgba(0,0,0,0.05);
                    width: 350px;
                    box-sizing: border-box;
                }
                body.dark-mode .datetime-container {
                    background: #1e293b;
                    border-color: #334155;
                    color: #f8fafc;
                    box-shadow: 0 2px 6px rgba(0,0,0,0.2);
                }
                .date-display, .time-display {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                }
                .date-display {
                    border-right: 1px solid #e2e8f0;
                    padding-right: 12px;
                }
                body.dark-mode .date-display {
                    border-right-color: #334155;
                }
                .calendar-icon, .clock-icon {
                    font-size: 15px;
                }
                .date {
                    font-weight: 600;
                    font-family: Consolas, Monaco, monospace;
                }
                .time-hours-mins {
                    font-weight: 600;
                    font-family: Consolas, Monaco, monospace;
                }
                .weekday, .ampm {
                    font-size: 11px;
                    font-weight: 700;
                    text-transform: uppercase;
                    background: #f1f5f9;
                    color: #475569;
                    padding: 2px 8px;
                    border-radius: 6px;
                    letter-spacing: 0.5px;
                }
                body.dark-mode .weekday, body.dark-mode .ampm {
                    background: #334155;
                    color: #cbd5e1;
                }
                .seconds {
                    font-size: 12px;
                    opacity: 0.65;
                    font-weight: 500;
                    font-family: Consolas, Monaco, monospace;
                    display: inline-block;
                    width: 22px;
                    text-align: left;
                }
            `;
            document.head.appendChild(style);
        }
    }

    const dateEl = container.querySelector('.date');
    const weekdayEl = container.querySelector('.weekday');
    const hoursMinsEl = container.querySelector('.time-hours-mins');
    const secondsEl = container.querySelector('.seconds');
    const ampmEl = container.querySelector('.ampm');

    const dateText = `${day}/${month}/${year}`;
    const hoursMinsText = `${hours12}:${minutes}`;
    const secondsText = `:${seconds}`;

    if (dateEl && dateEl.textContent !== dateText) dateEl.textContent = dateText;
    if (weekdayEl && weekdayEl.textContent !== weekday) weekdayEl.textContent = weekday;
    if (ampmEl && ampmEl.textContent !== ampm) ampmEl.textContent = ampm;
    
    if (hoursMinsEl && hoursMinsEl.textContent !== hoursMinsText) {
        hoursMinsEl.textContent = hoursMinsText;
    }
    if (secondsEl && secondsEl.textContent !== secondsText) {
        secondsEl.textContent = secondsText;
    }
}

// 退出登录
function logout() {
    // 先把当前用户在线状态置为离线，再注销
    setCurrentUserOffline()
        .catch(() => {})
        .then(() => firebase.auth().signOut())
        .then(() => {
            // 清除本地存储的用户信息
            localStorage.removeItem('user');
            localStorage.removeItem('role');
            localStorage.removeItem('store_id');
            // 重定向到登录页面
            window.location.href = '../index.html';
        })
        .catch(error => {
            console.error('Failed to logout:', error);
            alert('Failed to logout. Please try again.');
        });
}

// 显示收银员历史
function showCashierHistory() {
    let historyHtml = `
        <div class="cashier-modal-header" style="border-bottom: none; padding-bottom: 16px;">
            <div class="cashier-icon-wrapper" style="background: linear-gradient(135deg, #f3e8ff, #d8b4fe); border-color: rgba(168, 85, 247, 0.2); box-shadow: 0 8px 16px rgba(168, 85, 247, 0.12);">
                <i class="material-icons" style="color: #a855f7;">history</i>
            </div>
            <h2>Shift History</h2>
            <p>Recent cashier duty records</p>
        </div>
        <div class="cashier-history-body" style="width: 100%;">
            <div class="history-table-container" style="max-height: 400px; overflow-y: auto; border: 1px solid #e2e8f0; border-radius: 12px; margin-bottom: 24px;">
                <table class="premium-history-table" style="width: 100%; border-collapse: collapse; text-align: left;">
                    <thead style="background: #f8fafc; position: sticky; top: 0; z-index: 1;">
                        <tr>
                            <th style="padding: 12px 16px; font-weight: 600; color: #475569; font-size: 13px; border-bottom: 2px solid #e2e8f0;">Cashier</th>
                            <th style="padding: 12px 16px; font-weight: 600; color: #475569; font-size: 13px; border-bottom: 2px solid #e2e8f0;">Shift</th>
                            <th style="padding: 12px 16px; font-weight: 600; color: #475569; font-size: 13px; border-bottom: 2px solid #e2e8f0;">Time Started</th>
                        </tr>
                    </thead>
                    <tbody>
    `;

    if (cashierHistory.length === 0) {
        historyHtml += `
            <tr>
                <td colspan="3" style="padding: 32px 16px; text-align: center;">
                    <div style="display: flex; flex-direction: column; align-items: center; gap: 8px; color: #94a3b8;">
                        <i class="material-icons" style="font-size: 32px; color: #cbd5e1;">inbox</i>
                        <span style="font-size: 14px; font-weight: 500;">No shift records available</span>
                    </div>
                </td>
            </tr>
        `;
    } else {
        // 倒序显示，最新的在最上面
        for (let i = cashierHistory.length - 1; i >= 0; i--) {
            const record = cashierHistory[i];
            const isFirstShift = record.shift === '1st Shift';
            const shiftBadgeBg = isFirstShift ? '#fffbeb' : '#f5f3ff';
            const shiftBadgeColor = isFirstShift ? '#d97706' : '#7c3aed';
            const cashierInitial = record.cashierName ? record.cashierName.charAt(0).toUpperCase() : '?';

            historyHtml += `
                <tr style="border-bottom: 1px solid #f1f5f9; transition: background 0.2s;" onmouseover="this.style.background='#f8fafc'" onmouseout="this.style.background='transparent'">
                    <td style="padding: 14px 16px;">
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <div style="width: 32px; height: 32px; border-radius: 50%; background: #e2e8f0; color: #475569; display: flex; align-items: center; justify-content: center; font-weight: 600; font-size: 14px; flex-shrink: 0;">${cashierInitial}</div>
                            <span style="font-weight: 600; color: #1e293b; font-size: 14px;">${record.cashierName || 'N/A'}</span>
                        </div>
                    </td>
                    <td style="padding: 14px 16px;">
                        <span style="background: ${shiftBadgeBg}; color: ${shiftBadgeColor}; padding: 4px 10px; border-radius: 20px; font-size: 12px; font-weight: 600; white-space: nowrap;">${record.shift || 'N/A'}</span>
                    </td>
                    <td style="padding: 14px 16px; color: #64748b; font-size: 13px;">
                        ${record.shiftTime || record.startTime || 'N/A'}
                    </td>
                </tr>
            `;
        }
    }

    historyHtml += `
                    </tbody>
                </table>
            </div>
            <button class="cashier-submit-btn close-history-btn" style="background: linear-gradient(135deg, #94a3b8, #64748b); box-shadow: 0 8px 20px rgba(100, 116, 139, 0.25);">
                <span>Close History</span>
                <i class="material-icons">close</i>
            </button>
        </div>
    `;

    // 创建一个新的模态框显示历史记录
    const historyModal = document.createElement('div');
    historyModal.className = 'modal';
    historyModal.id = 'cashierHistoryModal';
    historyModal.innerHTML = `
        <div class="modal-content cashier-modal" style="max-width: 600px; padding: 32px 36px; animation: slideInUp 0.3s cubic-bezier(0.16, 1, 0.3, 1);">
            ${historyHtml}
        </div>
    `;

    // 添加动画样式 (如果需要)
    if (!document.getElementById('history-modal-animation')) {
        const style = document.createElement('style');
        style.id = 'history-modal-animation';
        style.textContent = `
            @keyframes slideInUp {
                from { transform: translateY(40px); opacity: 0; }
                to { transform: translateY(0); opacity: 1; }
            }
        `;
        document.head.appendChild(style);
    }

    // 添加到DOM
    document.body.appendChild(historyModal);

    // 显示模态框
    historyModal.style.display = 'flex';
    historyModal.style.alignItems = 'center';
    historyModal.style.justifyContent = 'center';

    // 添加关闭按钮事件
    const closeBtn = historyModal.querySelector('.close-history-btn');
    closeBtn.addEventListener('click', () => {
        historyModal.style.opacity = '0';
        historyModal.querySelector('.modal-content').style.transform = 'translateY(20px)';
        historyModal.querySelector('.modal-content').style.transition = 'all 0.2s ease';
        historyModal.style.transition = 'opacity 0.2s ease';
        
        // 移除模态框
        setTimeout(() => {
            document.body.removeChild(historyModal);
        }, 300);
    });

    // 点击模态框外部关闭
    window.addEventListener('click', event => {
        if (event.target === historyModal) {
            historyModal.style.display = 'none';
            // 移除模态框
            setTimeout(() => {
                document.body.removeChild(historyModal);
            }, 300);
        }
    });
}

// 更新商品库存
function updateProductInventory(storeId, cartItems) {
    if (!storeId || !cartItems || cartItems.length === 0) {
        return Promise.resolve();
    }

    console.log('Updating product inventory');

    // 创建一个批量更新对象
    const updates = {};

    // 首先按产品ID合并所有数量，确保同一商品只更新一次
    const productQuantities = {};

    // 处理每个购物车商品
    cartItems.forEach(item => {
        if (!item.id || isNaN(item.quantity)) return;

        // 累加同一产品的数量（无论免费与否）
        if (!productQuantities[item.id]) {
            productQuantities[item.id] = {
                name: item.name,
                totalQuantity: 0,
                saleUnit: item.saleUnit || 'piece'
            };
        }
        productQuantities[item.id].totalQuantity += item.quantity;

        console.log(`Counting item: ${item.name} (ID: ${item.id}), quantity: ${item.quantity}, isFree: ${item.isFree}`);
    });

    // 对每个产品进行一次性扣除 - 使用读取后写入的方式避免浮点数精度问题
    const updatePromises = Object.keys(productQuantities).map(productId => {
        const productQuantity = productQuantities[productId];
        const productPath = `store_products/${storeId}/${productId}`;
        let totalQty = productQuantity.totalQuantity;

        // 如果是无限库存商品，跳过库存扣除
        if (productQuantity.saleUnit === 'infinite') {
            console.log(`Skipping stock deduction for infinite product ${productQuantity.name}`);
            return Promise.resolve();
        }

        // 如果是重量单位，则处理浮点数精度问题
        if (productQuantity.saleUnit === 'weight') {
            totalQty = parseFloat(totalQty.toFixed(3));
        }

        console.log(`Reducing stock for ${productQuantity.name} by ${totalQty} units (total from all cart items)`);

        // 对于重量单位的产品，先读取当前值，在客户端计算后再写入整个值
        if (productQuantity.saleUnit === 'weight') {
            return database.ref(productPath).once('value')
                .then(snapshot => {
                    const currentData = snapshot.val() || {};
                    const currentStock = currentData.stock || 0;
                    // 进行精确计算并保留3位小数
                    const newStock = parseFloat((currentStock - totalQty).toFixed(3));

                    // 更新对象
                    updates[`${productPath}/stock`] = newStock;
                    updates[`${productPath}/quantity`] = newStock; // 兼容性更新

                    return Promise.resolve();
                });
        } else {
            // 非重量单位的产品继续使用increment操作
            updates[`${productPath}/stock`] = firebase.database.ServerValue.increment(-totalQty);
            updates[`${productPath}/quantity`] = firebase.database.ServerValue.increment(-totalQty); // 兼容性更新
            return Promise.resolve();
        }
    });

    // 等待所有读取操作完成，然后执行批量更新
    return Promise.all(updatePromises)
        .then(() => {
            // 执行批量更新
            return database.ref().update(updates);
        })
        .then(() => {
            console.log('Product inventory updated successfully');
            // 重新加载产品数据以更新显示
            return loadProducts(storeId);
        })
        .catch(error => {
            console.error('Product inventory update failed:', error);
            // 返回错误以便上层函数处理
            throw error;
        });
}

// =============================================================================
//  CASHIER LOGIN  —  名字 + 4位密码 + 班次
//  账号存 Firebase RTDB:  cashiers/{nameKey} = { name, pin, createdAt }
//  所有店铺共用同一份账号（不按 storeId 区分）
// =============================================================================

let cashierAccounts = [];      // [{ key, name, pin }]
let cashierLoginTarget = null; // 当前正在登录的账号
let cashierPinBuffer = '';     // 4位密码缓存（软键盘/实体键盘通用）

const CASHIER_NODE = 'cashiers';

// DiceBear 免费头像 API（Avataaars 风格）。seed 用名字，保证同一个人头像稳定。
const CASHIER_AVATAR_STYLE = 'avataaars';

// avataaars 可自定义的组件及其可选变体（来自 DiceBear 官方定义）
const CASHIER_AVATAR_COMPONENTS = {
    top: ['bigHair', 'bob', 'bun', 'curly', 'curvy', 'dreads', 'frida', 'frizzle', 'fro', 'hat', 'hijab', 'longButNotTooLong', 'miaWallace', 'shaggy', 'shaggyMullet', 'shavedSides', 'shortCurly', 'shortFlat', 'shortRound', 'shortWaved', 'sides', 'straight01', 'straight02', 'straightAndStrand', 'theCaesar', 'theCaesarAndSidePart', 'turban', 'winterHat02', 'winterHat03', 'winterHat04'],
    accessories: ['eyepatch', 'kurt', 'prescription01', 'prescription02', 'round', 'sunglasses', 'wayfarers'],
    facialHair: ['beardLight', 'beardMajestic', 'beardMedium', 'moustacheFancy', 'moustacheMagnum'],
    eyebrows: ['angry', 'angryNatural', 'default', 'defaultNatural', 'flatNatural', 'frownNatural', 'raisedExcited', 'raisedExcitedNatural', 'sadConcerned', 'sadConcernedNatural', 'unibrowNatural', 'upDown', 'upDownNatural'],
    eyes: ['closed', 'cry', 'default', 'eyeRoll', 'happy', 'hearts', 'side', 'squint', 'surprised', 'wink', 'winkWacky', 'xDizzy'],
    mouth: ['concerned', 'default', 'disbelief', 'eating', 'grimace', 'sad', 'screamOpen', 'serious', 'smile', 'tongue', 'twinkle', 'vomit'],
    clothes: ['blazerAndShirt', 'blazerAndSweater', 'collarAndSweater', 'graphicShirt', 'hoodie', 'overall', 'shirtCrewNeck', 'shirtScoopNeck', 'shirtVNeck'],
    clothesGraphic: ['bat', 'bear', 'cumbia', 'deer', 'diamond', 'hola', 'pizza', 'resist', 'skull', 'skullOutline']
};

// 颜色选项（来自 DiceBear 官方定义，UI 色块用）
// 每个 key 对应：皮肤 skin / 头发 hair / 衣服 clothes / 背景 background / 眼镜 accessories / 帽子 hat
const CASHIER_AVATAR_COLORS = {
    skin: ['#614335', '#d08b5b', '#ae5d29', '#edb98a', '#ffdbb4', '#fd9841', '#f8d25c'],
    hair: ['#a55728', '#2c1b18', '#b58143', '#d6b370', '#724133', '#4a312c', '#f59797', '#ecdcbf', '#c93305', '#e8e1e1'],
    clothes: ['#262e33', '#65c9ff', '#5199e4', '#25557c', '#e6e6e6', '#929598', '#3c4f5c', '#b1e2ff', '#a7ffc4', '#ffafb9', '#ffffb1', '#ff488e', '#ff5c5c', '#ffffff'],
    accessories: ['#262e33', '#65c9ff', '#5199e4', '#25557c', '#e6e6e6', '#929598', '#3c4f5c', '#b1e2ff', '#a7ffc4', '#ffdeb5', '#ffafb9', '#ffffb1', '#ff488e', '#ff5c5c', '#ffffff'],
    hat: ['#262e33', '#65c9ff', '#5199e4', '#25557c', '#e6e6e6', '#929598', '#3c4f5c', '#b1e2ff', '#a7ffc4', '#ffdeb5', '#ffafb9', '#ffffb1', '#ff488e', '#ff5c5c', '#ffffff'],
    background: ['#b6e3f4', '#c0aede', '#d1d4f9', '#ffd5dc', '#ffdfbf', '#ffffff', '#e2e8f0', '#d0f4de', '#fff3b0']
};

// 默认头像配置（新建账号时用它）
function cashierDefaultAvatar() {
    return {
        top: 'shortFlat',
        accessories: 'none',
        facialHair: 'none',
        eyebrows: 'default',
        eyes: 'happy',
        mouth: 'smile',
        clothes: 'shirtCrewNeck',
        clothesGraphic: 'none',
        skin: '#edb98a',
        hairColor: '#2c1b18',
        clothesColor: '#5199e4',
        accessoriesColor: '#262e33',
        hatColor: '#5199e4',
        background: '#b6e3f4'
    };
}

// 生成头像 URL。avatar 为可选配置对象（缺省则用随机默认）。
function cashierAvatarUrl(name, avatar) {
    const seed = encodeURIComponent(String(name || '?'));
    const a = avatar || cashierDefaultAvatar();

    const params = new URLSearchParams();
    params.set('seed', seed);

    // 组件变体（'none' 表示隐藏该部位，跳过该参数让 DiceBear 不渲染）
    // 注意：DiceBear 10.x 的 avataaars 组件参数名是 `<组件名>Variant`（如 topVariant）
    // 额外校验：只传合法值，避免旧数据里的无效值导致 400
    Object.keys(CASHIER_AVATAR_COMPONENTS).forEach(comp => {
        const val = a[comp];
        if (!val || val === 'none') return;
        if (CASHIER_AVATAR_COMPONENTS[comp].indexOf(val) === -1) return;
        // clothesGraphic 只在衣服是 graphicShirt 时才显示
        if (comp === 'clothesGraphic' && a.clothes !== 'graphicShirt') return;
        params.set(comp + 'Variant', val);
    });

    // accessories 和 facialHair 默认 probability 只有 10%（随机可能不显示），
    // 必须显式设为 100 才能稳定渲染出来。
    if (a.accessories && a.accessories !== 'none') params.set('accessoriesProbability', '100');
    if (a.facialHair && a.facialHair !== 'none') params.set('facialHairProbability', '100');

    // 颜色（DiceBear 要求纯 6 位 hex，不含 # 前缀，这里统一去掉 #）
    // 额外校验：必须是 6 位 hex 才传，否则跳过
    function cleanHex(c) {
        const h = String(c || '').replace('#', '');
        return /^[a-fA-F0-9]{6}$/.test(h) ? h : '';
    }
    const skinHex = cleanHex(a.skin);
    const hairHex = cleanHex(a.hairColor);
    const clothesHex = cleanHex(a.clothesColor);
    const accessoriesHex = cleanHex(a.accessoriesColor);
    const hatHex = cleanHex(a.hatColor);
    const bgHex = cleanHex(a.background);
    if (skinHex) params.set('skinColor', skinHex);
    if (hairHex) params.set('hairColor', hairHex);
    if (clothesHex) params.set('clothesColor', clothesHex);
    // 眼镜颜色只在有眼镜配件时才有意义（无配件时参数无害，但统一跟随配件）
    if (accessoriesHex && a.accessories && a.accessories !== 'none') params.set('accessoriesColor', accessoriesHex);
    // 帽子颜色只在发型/帽子是 hat/turban/winterHat/hijab 等帽类时才生效
    if (hatHex) params.set('hatColor', hatHex);
    if (bgHex) params.set('backgroundColor', bgHex);

    return `https://api.dicebear.com/10.x/${CASHIER_AVATAR_STYLE}/svg?${params.toString()}`;
}

// 名字 → RTDB key（去掉 Firebase 不支持的字符，转小写去空格）
function cashierNameKey(name) {
    return String(name).trim()
        .replace(/[.#$\[\]]/g, '')
        .replace(/\s+/g, '_')
        .toLowerCase();
}

// 读取收银员账号列表（所有店铺共用同一份，存 cashiers/{nameKey}）
function loadCashierAccounts() {
    if (typeof database === 'undefined' || !database) {
        return Promise.resolve([]);
    }
    return database.ref(`${CASHIER_NODE}`).once('value')
        .then(snap => {
            const data = snap.val() || {};
            cashierAccounts = Object.keys(data).map(k => ({
                key: k,
                name: data[k].name || k,
                pin: data[k].pin || '',
                // 旧版用的是 toon-head 结构（含 hair 字段）；新版 avataaars 用 top 字段。
                // 检测到旧结构则视为无 avatar，走 avataaars 默认值。
                avatar: (data[k].avatar && data[k].avatar.top !== undefined) ? data[k].avatar : null
            }));
            return cashierAccounts;
        })
        .catch(err => {
            console.warn('[CashierLogin] 读取账号失败', err);
            cashierAccounts = [];
            return cashierAccounts;
        });
}

// 查找名字匹配的账号（忽略大小写、首尾空格）
function findCashierAccount(name) {
    const n = String(name).trim().toLowerCase();
    return cashierAccounts.find(a => String(a.name).trim().toLowerCase() === n) || null;
}

// 登录流程 UI 状态管理
function cashierShowStep(step) {
    const steps = ['cashierPickStep', 'cashierPinStep', 'cashierShiftStep', 'cashierAddStep', 'cashierEditPickStep', 'cashierEditorStep'];
    steps.forEach(s => {
        const el = document.getElementById(s);
        if (el) el.classList.add('hidden');
    });
    const active = document.getElementById(step);
    if (active) active.classList.remove('hidden');
}

// 渲染名字列表（网格：3列圆形头像 + 名字）
function renderCashierNameList() {
    const host = document.getElementById('cashierNameList');
    if (!host) return;

    if (!cashierAccounts.length) {
        host.innerHTML = `
            <div class="cashier-empty">
                <i class="material-icons">group_off</i>
                <p>No cashiers yet.<br>Tap <strong>Add Cashier</strong> to create one.</p>
            </div>`;
        return;
    }

    host.innerHTML = cashierAccounts
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(a => {
            const initial = (a.name || '?').charAt(0).toUpperCase();
            return `
            <button type="button" class="cashier-user-card" data-name="${escapePosText(a.name)}">
                <span class="cashier-user-avatar">
                    <img src="${cashierAvatarUrl(a.name, a.avatar)}" alt="" class="cashier-avatar-img"
                        onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
                    <span class="cashier-avatar-fallback" style="display:none;">${escapePosText(initial)}</span>
                </span>
                <span class="cashier-user-name">${escapePosText(a.name)}</span>
            </button>`;
        }).join('');

    host.querySelectorAll('.cashier-user-card').forEach(btn => {
        btn.addEventListener('click', () => {
            const name = btn.dataset.name;
            cashierLoginTarget = findCashierAccount(name);
            if (!cashierLoginTarget) return;
            cashierPinBuffer = '';
            const who = document.getElementById('cashierPinWho');
            if (who) who.textContent = 'Logging in as ' + name;
            // 在 PIN 界面显示该用户头像
            const avatarHost = document.getElementById('cashierPinAvatar');
            if (avatarHost) {
                const acc = cashierLoginTarget;
                const initial = (acc.name || '?').charAt(0).toUpperCase();
                avatarHost.innerHTML = `
                    <img src="${cashierAvatarUrl(acc.name, acc.avatar)}" alt="" class="cashier-avatar-img"
                        onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
                    <span class="cashier-avatar-fallback" style="display:none;">${escapePosText(initial)}</span>`;
            }
            const err = document.getElementById('cashierPinError');
            if (err) err.classList.add('hidden');
            const pinInput = document.getElementById('cashierPinInput');
            if (pinInput) pinInput.value = '';
            renderPinDots();
            cashierShowStep('cashierPinStep');
        });
    });
}

// 渲染密码圆点
function renderPinDots() {
    const dots = document.getElementById('cashierPinDots');
    if (!dots) return;
    let html = '';
    for (let i = 0; i < 4; i++) {
        html += `<span class="cashier-pin-dot ${i < cashierPinBuffer.length ? 'filled' : ''}"></span>`;
    }
    dots.innerHTML = html;
}

// 检查4位密码是否正确，正确则进入班次选择
function cashierCheckPin() {
    if (!cashierLoginTarget) return;
    const pin = cashierPinBuffer;
    const err = document.getElementById('cashierPinError');
    const input = document.getElementById('cashierPinInput');

    if (pin.length !== 4) {
        if (err) { err.textContent = 'Enter 4 digits.'; err.classList.remove('hidden'); }
        return;
    }
    if (pin !== cashierLoginTarget.pin) {
        if (err) { err.textContent = 'Incorrect PIN. Try again.'; err.classList.remove('hidden'); }
        cashierPinBuffer = '';
        if (input) input.value = '';
        renderPinDots();
        return;
    }

    // 密码正确 → 根据模式分流
    if (err) err.classList.add('hidden');
    if (cashierPinMode === 'edit') {
        // 编辑头像模式：进入编辑器
        renderCashierEditor();
        cashierShowStep('cashierEditorStep');
        return;
    }
    const who = document.getElementById('cashierShiftWho');
    if (who) who.textContent = cashierLoginTarget.name;
    renderShiftOptions();
    cashierShowStep('cashierShiftStep');
}

// 根据门店 shiftCount 渲染班次按钮
function renderShiftOptions() {
    const host = document.querySelector('.cashier-shift-options');
    if (!host) return;
    const shiftCount = (storeData && storeData.shiftCount !== undefined) ? parseInt(storeData.shiftCount) : 2;
    host.querySelectorAll('.cashier-shift-btn').forEach(btn => {
        const shift = btn.dataset.shift;
        if (shift === '3rd Shift' && shiftCount !== 3) {
            btn.style.display = 'none';
        } else {
            btn.style.display = '';
        }
    });
}

// 更新侧边栏的收银员头像（avatar 为 null 时显示首字母）
function updateCashierProfileAvatar(name, avatar) {
    const host = document.getElementById('cashierProfileAvatar');
    if (!host) return;
    const initial = (name || '?').charAt(0).toUpperCase();
    if (avatar) {
        host.innerHTML = `
            <img src="${cashierAvatarUrl(name, avatar)}" alt="" class="cashier-avatar-img"
                onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
            <span class="cashier-avatar-fallback" style="display:none;">${escapePosText(initial)}</span>`;
    } else {
        host.innerHTML = `<span class="cashier-avatar-fallback">${escapePosText(initial)}</span>`;
    }
}

// 完成登录：选中班次后进入收银台
function cashierFinishLogin(shift) {
    if (!cashierLoginTarget) return;
    const name = cashierLoginTarget.name;
    const avatar = cashierLoginTarget.avatar || null;

    cashierName = name;
    cashierShift = shift;

    // 记录换班
    recordCashierShift(name, shift);

    // 更新界面
    cashierNameDisplay.textContent = name;
    cashierShiftDisplay.textContent = shift;
    updateCashierProfileAvatar(name, avatar);

    cashierNameDisplay.classList.remove('first-shift-name', 'second-shift-name', 'third-shift-name');
    if (shift === '1st Shift') cashierNameDisplay.classList.add('first-shift-name');
    else if (shift === '2nd Shift') cashierNameDisplay.classList.add('second-shift-name');
    else if (shift === '3rd Shift') cashierNameDisplay.classList.add('third-shift-name');

    // 保存到本地存储（头像 URL 也存下来，刷新后恢复）
    localStorage.setItem('cashierName', name);
    localStorage.setItem('cashierShift', shift);
    if (avatar) {
        localStorage.setItem('cashierAvatar', JSON.stringify(avatar));
    } else {
        localStorage.removeItem('cashierAvatar');
    }

    // 复位状态并关闭
    cashierLoginTarget = null;
    cashierPinBuffer = '';
    hideModal(cashierNameModal);
}

// 处理创建账号表单提交
function handleCashierAddSubmit(e) {
    e.preventDefault();
    const nameInput = document.getElementById('cashierNewName');
    const pinInput = document.getElementById('cashierNewPin');
    const pin2Input = document.getElementById('cashierNewPin2');
    const err = document.getElementById('cashierAddError');

    const name = nameInput.value.trim();
    const pin = pinInput.value.trim();
    const pin2 = pin2Input.value.trim();

    if (err) err.classList.add('hidden');

    if (!name) {
        if (err) { err.textContent = 'Please enter a name.'; err.classList.remove('hidden'); }
        return;
    }
    if (!/^\d{4}$/.test(pin)) {
        if (err) { err.textContent = 'PIN must be exactly 4 digits.'; err.classList.remove('hidden'); }
        return;
    }
    if (pin !== pin2) {
        if (err) { err.textContent = 'PINs do not match.'; err.classList.remove('hidden'); }
        return;
    }

    if (typeof database === 'undefined' || !database) {
        if (err) { err.textContent = 'Cannot reach server. Check your connection.'; err.classList.remove('hidden'); }
        return;
    }

    // 防止同名重复创建（全局唯一，所有店铺共用）
    if (findCashierAccount(name)) {
        if (err) { err.textContent = 'This name already exists. Go back and log in.'; err.classList.remove('hidden'); }
        return;
    }

    const key = cashierNameKey(name);
    const btn = document.querySelector('#cashierAddForm .cashier-submit-btn');
    if (btn) btn.disabled = true;

    database.ref(`${CASHIER_NODE}/${key}`).set({
        name: name,
        pin: pin,
        avatar: cashierDefaultAvatar(),
        createdAt: firebase.database.ServerValue.TIMESTAMP
    }).then(() => {
        // 重新加载并直接登录
        return loadCashierAccounts().then(() => {
            cashierLoginTarget = findCashierAccount(name);
            if (!cashierLoginTarget) throw new Error('account not found');
            cashierPinBuffer = pin;
            renderPinDots();
            const who = document.getElementById('cashierShiftWho');
            if (who) who.textContent = name;
            renderShiftOptions();
            cashierShowStep('cashierShiftStep');
            nameInput.value = '';
            pinInput.value = '';
            pin2Input.value = '';
        });
    }).catch(er => {
        console.error('[CashierLogin] 创建账号失败', er);
        if (err) { err.textContent = 'Failed to create account: ' + (er && er.message ? er.message : er); err.classList.remove('hidden'); }
    }).finally(() => {
        if (btn) btn.disabled = false;
    });
}

// =============================================================================
//  EDIT PROFILE  —  修改头像组件和颜色
// =============================================================================

let cashierEditTarget = null;   // 正在编辑的账号
let cashierEditDraft = null;    // 编辑中的头像配置草稿
let cashierPinMode = 'login';   // 'login' 登录 | 'edit' 编辑头像

// 打开 Edit Avatar：先选用户
function openCashierEdit() {
    cashierEditTarget = null;
    cashierEditDraft = null;
    cashierPinMode = 'login';
    cashierShowStep('cashierEditPickStep');
    renderCashierEditPickList();
}

// 进入某个账号的头像编辑流程（先 PIN 验证）
function startCashierEdit(acc) {
    if (!acc) return;
    cashierEditTarget = acc;
    cashierEditDraft = Object.assign(cashierDefaultAvatar(), acc.avatar || {});
    // 编辑头像前需要验证密码
    cashierLoginTarget = acc;
    cashierPinMode = 'edit';
    cashierPinBuffer = '';
    const who = document.getElementById('cashierPinWho');
    if (who) who.textContent = 'Enter PIN for ' + acc.name;
    // 在 PIN 界面显示该用户头像
    const avatarHost = document.getElementById('cashierPinAvatar');
    if (avatarHost) {
        const initial = (acc.name || '?').charAt(0).toUpperCase();
        avatarHost.innerHTML = `
            <img src="${cashierAvatarUrl(acc.name, acc.avatar)}" alt="" class="cashier-avatar-img"
                onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
            <span class="cashier-avatar-fallback" style="display:none;">${escapePosText(initial)}</span>`;
    }
    const err = document.getElementById('cashierPinError');
    if (err) err.classList.add('hidden');
    const pinInput = document.getElementById('cashierPinInput');
    if (pinInput) pinInput.value = '';
    renderPinDots();
    cashierShowStep('cashierPinStep');
    // 确保模态框打开（从侧边栏直接点击进入时，模态框可能处于关闭状态）
    showModal(cashierNameModal);
}

// 渲染"选择要编辑的用户"列表
function renderCashierEditPickList() {
    const host = document.getElementById('cashierEditPickList');
    if (!host) return;

    if (!cashierAccounts.length) {
        host.innerHTML = '<div class="cashier-empty"><p>No cashiers to edit.</p></div>';
        return;
    }

    host.innerHTML = cashierAccounts
        .slice()
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(a => {
            const initial = (a.name || '?').charAt(0).toUpperCase();
            return `
            <button type="button" class="cashier-edit-item" data-name="${escapePosText(a.name)}">
                <span class="cashier-edit-avatar">
                    <img src="${cashierAvatarUrl(a.name, a.avatar)}" alt="" class="cashier-avatar-img"
                        onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
                    <span class="cashier-avatar-fallback" style="display:none;">${escapePosText(initial)}</span>
                </span>
                <span class="cashier-edit-name">${escapePosText(a.name)}</span>
                <i class="material-icons">edit</i>
            </button>`;
        }).join('');

    host.querySelectorAll('.cashier-edit-item').forEach(btn => {
        btn.addEventListener('click', () => {
            const name = btn.dataset.name;
            const acc = findCashierAccount(name);
            if (!acc) return;
            startCashierEdit(acc);
        });
    });
}

// 渲染头像编辑器（组件选择 + 颜色选择 + 实时预览，用 < > 切换）
// 颜色选择器直接放在对应组件选项的右边（同一行），skin/background 无对应组件则独立成行。
function renderCashierEditor() {
    const who = document.getElementById('cashierEditWho');
    if (who) who.textContent = cashierEditTarget ? ('Editing: ' + cashierEditTarget.name) : '';

    // 预览
    renderCashierEditPreview();

    // 组件名 → draft 字段名（颜色）
    const colorKeyMap = {
        skin: 'skin',
        hair: 'hairColor',
        clothes: 'clothesColor',
        accessories: 'accessoriesColor',
        hat: 'hatColor',
        background: 'background'
    };
    const colorLabels = {
        skin: 'Skin',
        hair: 'Hair',
        clothes: 'Clothes',
        accessories: 'Glasses',
        hat: 'Hat',
        background: 'Background'
    };
    const compLabels = {
        top: 'Hair / Hat',
        accessories: 'Accessories',
        facialHair: 'Facial Hair',
        eyebrows: 'Eyebrows',
        eyes: 'Eyes',
        mouth: 'Mouth',
        clothes: 'Clothes',
        clothesGraphic: 'Clothes Graphic'
    };

    // 决定要渲染哪些组件：clothesGraphic 只在衣服是 graphicShirt 时出现
    const compsToRender = Object.keys(CASHIER_AVATAR_COMPONENTS).filter(comp => {
        if (comp === 'clothesGraphic') {
            return (cashierEditDraft.clothes === 'graphicShirt');
        }
        return true;
    });

    // 组件 → 关联的颜色（放在该组件行右侧）
    // - top：普通发型显示发色 hair；帽类发型显示帽子色 hat（二选一）
    // - accessories：眼镜色（仅配件非 none）
    // - clothes：衣服色
    function colorsForComp(comp) {
        if (comp === 'top') {
            const hatStyles = ['hat', 'turban', 'winterHat02', 'winterHat03', 'winterHat04', 'hijab'];
            return (hatStyles.indexOf(cashierEditDraft.top) !== -1) ? ['hat'] : ['hair'];
        }
        if (comp === 'accessories') {
            return (cashierEditDraft.accessories && cashierEditDraft.accessories !== 'none') ? ['accessories'] : [];
        }
        if (comp === 'clothes') return ['clothes'];
        return [];
    }

    // 生成一个颜色选择器（< > 切换色块）
    function colorPickerHtml(colorName) {
        const values = CASHIER_AVATAR_COLORS[colorName];
        const key = colorKeyMap[colorName] || colorName;
        const cur = cashierEditDraft[key] || values[0];
        return `
            <div class="cashier-color-picker" data-color="${escapePosText(colorName)}">
                <button type="button" class="cashier-picker-btn cashier-picker-prev" data-color="${escapePosText(colorName)}">
                    <i class="material-icons">chevron_left</i>
                </button>
                <span class="cashier-picker-swatch" style="background-color: ${escapePosText(cur)};"></span>
                <button type="button" class="cashier-picker-btn cashier-picker-next" data-color="${escapePosText(colorName)}">
                    <i class="material-icons">chevron_right</i>
                </button>
            </div>`;
    }

    // 渲染到组件容器（组件 + 关联颜色并排）
    const compHost = document.getElementById('cashierEditComponents');
    if (compHost) {
        let html = '';

        // 组件行（含关联颜色）
        compsToRender.forEach(comp => {
            const label = compLabels[comp] || (comp.charAt(0).toUpperCase() + comp.slice(1));
            const options = ['none'].concat(CASHIER_AVATAR_COMPONENTS[comp]);
            const cur = cashierEditDraft[comp] || 'none';
            const colors = colorsForComp(comp);
            const colorHtml = colors.map(colorPickerHtml).join('');
            html += `
            <div class="cashier-edit-field">
                <label class="cashier-edit-label">${escapePosText(label)}</label>
                <div class="cashier-edit-line">
                    <div class="cashier-picker-row cashier-picker-comp" data-comp="${escapePosText(comp)}">
                        <button type="button" class="cashier-picker-btn cashier-picker-prev" data-comp="${escapePosText(comp)}">
                            <i class="material-icons">chevron_left</i>
                        </button>
                        <span class="cashier-picker-value">${escapePosText(cur === 'none' ? 'None' : cur)}</span>
                        <button type="button" class="cashier-picker-btn cashier-picker-next" data-comp="${escapePosText(comp)}">
                            <i class="material-icons">chevron_right</i>
                        </button>
                    </div>
                    ${colorHtml}
                </div>
            </div>`;
        });

        // 独立颜色行：skin、background（无对应组件）
        ['skin', 'background'].forEach(colorName => {
            const label = colorLabels[colorName];
            html += `
            <div class="cashier-edit-field">
                <label class="cashier-edit-label">${escapePosText(label)}</label>
                <div class="cashier-edit-line">
                    <div class="cashier-color-picker" data-color="${escapePosText(colorName)}">
                        <button type="button" class="cashier-picker-btn cashier-picker-prev" data-color="${escapePosText(colorName)}">
                            <i class="material-icons">chevron_left</i>
                        </button>
                        <span class="cashier-picker-swatch" style="background-color: ${escapePosText(cashierEditDraft[colorKeyMap[colorName]] || CASHIER_AVATAR_COLORS[colorName][0])};"></span>
                        <button type="button" class="cashier-picker-btn cashier-picker-next" data-color="${escapePosText(colorName)}">
                            <i class="material-icons">chevron_right</i>
                        </button>
                    </div>
                </div>
            </div>`;
        });

        compHost.innerHTML = html;

        // 组件切换事件
        compHost.querySelectorAll('.cashier-picker-btn[data-comp]').forEach(btn => {
            btn.addEventListener('click', () => {
                const comp = btn.dataset.comp;
                const options = ['none'].concat(CASHIER_AVATAR_COMPONENTS[comp]);
                const cur = cashierEditDraft[comp] || 'none';
                let idx = options.indexOf(cur);
                if (btn.classList.contains('cashier-picker-next')) {
                    idx = (idx + 1) % options.length;
                } else {
                    idx = (idx - 1 + options.length) % options.length;
                }
                cashierEditDraft[comp] = options[idx];
                // 如果切换的是衣服，且不再是 graphicShirt，则重置衣服图案
                if (comp === 'clothes' && options[idx] !== 'graphicShirt') {
                    cashierEditDraft.clothesGraphic = 'none';
                }
                renderCashierEditor();
            });
        });

        // 颜色切换事件
        compHost.querySelectorAll('.cashier-picker-btn[data-color]').forEach(btn => {
            btn.addEventListener('click', () => {
                const colorName = btn.dataset.color;
                const values = CASHIER_AVATAR_COLORS[colorName];
                const key = colorKeyMap[colorName] || colorName;
                const cur = cashierEditDraft[key] || values[0];
                let idx = values.indexOf(cur);
                if (btn.classList.contains('cashier-picker-next')) {
                    idx = (idx + 1) % values.length;
                } else {
                    idx = (idx - 1 + values.length) % values.length;
                }
                cashierEditDraft[key] = values[idx];
                renderCashierEditor();
            });
        });
    }
}

// 实时预览头像
function renderCashierEditPreview() {
    const preview = document.getElementById('cashierEditPreview');
    if (!preview || !cashierEditTarget) return;
    const name = cashierEditTarget.name;
    preview.innerHTML = `
        <img src="${cashierAvatarUrl(name, cashierEditDraft)}" alt="" class="cashier-preview-img"
            onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
        <span class="cashier-avatar-fallback" style="display:none;">${escapePosText((name || '?').charAt(0).toUpperCase())}</span>`;
}

// 保存头像配置
function saveCashierProfile() {
    if (!cashierEditTarget) return;
    const err = document.getElementById('cashierEditError');
    if (err) err.classList.add('hidden');

    if (typeof database === 'undefined' || !database) {
        if (err) { err.textContent = 'Cannot reach server.'; err.classList.remove('hidden'); }
        return;
    }

    const btn = document.getElementById('cashierEditSaveBtn');
    if (btn) btn.disabled = true;

    const editedName = cashierEditTarget.name;
    const savedAvatar = cashierEditDraft;

    database.ref(`${CASHIER_NODE}/${cashierEditTarget.key}`).update({
        avatar: savedAvatar
    }).then(() => {
        // 更新本地缓存
        if (cashierEditTarget) cashierEditTarget.avatar = savedAvatar;
        cashierEditTarget = null;
        cashierEditDraft = null;
        cashierLoginTarget = null;
        cashierPinMode = 'login';
        if (btn) btn.disabled = false;
        // 若编辑的是当前登录的收银员，同步刷新主页头像与本地缓存
        if (cashierName === editedName) {
            updateCashierProfileAvatar(cashierName, savedAvatar);
            localStorage.setItem('cashierAvatar', JSON.stringify(savedAvatar));
        }
        // 返回用户列表
        renderCashierNameList();
        cashierShowStep('cashierPickStep');
    }).catch(er => {
        console.error('[CashierLogin] 保存头像失败', er);
        if (err) { err.textContent = 'Failed to save: ' + (er && er.message ? er.message : er); err.classList.remove('hidden'); }
        if (btn) btn.disabled = false;
    });
}

// 打开收银员登录弹窗（每次打开都刷新名单）
function openCashierLogin() {
    cashierLoginTarget = null;
    cashierPinBuffer = '';
    cashierPinMode = 'login';
    cashierEditTarget = null;
    cashierEditDraft = null;
    cashierShowStep('cashierPickStep');
    const nameList = document.getElementById('cashierNameList');
    if (nameList) nameList.innerHTML = '<div class="cashier-loading"><i class="material-icons">hourglass_empty</i> Loading cashiers…</div>';
    showModal(cashierNameModal);
    loadCashierAccounts().then(() => renderCashierNameList());
}

// 初始化收银员登录相关事件监听
function initCashierLogin() {
    const addBtn = document.getElementById('cashierAddBtn');
    if (addBtn) addBtn.addEventListener('click', () => cashierShowStep('cashierAddStep'));

    const editBtn = document.getElementById('cashierEditBtn');
    if (editBtn) editBtn.addEventListener('click', openCashierEdit);

    const addForm = document.getElementById('cashierAddForm');
    if (addForm) addForm.addEventListener('submit', handleCashierAddSubmit);

    const addBack = document.getElementById('cashierAddBack');
    if (addBack) addBack.addEventListener('click', () => cashierShowStep('cashierPickStep'));

    const pinBack = document.getElementById('cashierPinBack');
    if (pinBack) pinBack.addEventListener('click', () => {
        if (cashierPinMode === 'edit') {
            cashierEditTarget = null;
            cashierEditDraft = null;
            cashierLoginTarget = null;
            cashierPinBuffer = '';
            cashierPinMode = 'login';
            cashierShowStep('cashierEditPickStep');
        } else {
            cashierShowStep('cashierPickStep');
        }
    });

    const shiftBack = document.getElementById('cashierShiftBack');
    if (shiftBack) shiftBack.addEventListener('click', () => cashierShowStep('cashierPickStep'));

    const editPickBack = document.getElementById('cashierEditPickBack');
    if (editPickBack) editPickBack.addEventListener('click', () => cashierShowStep('cashierPickStep'));

    const editorBack = document.getElementById('cashierEditBack');
    if (editorBack) editorBack.addEventListener('click', () => {
        cashierEditTarget = null;
        cashierEditDraft = null;
        cashierLoginTarget = null;
        cashierPinMode = 'login';
        cashierShowStep('cashierEditPickStep');
    });

    const editSaveBtn = document.getElementById('cashierEditSaveBtn');
    if (editSaveBtn) editSaveBtn.addEventListener('click', saveCashierProfile);

    // 密码输入：实体键盘输入
    const pinInput = document.getElementById('cashierPinInput');
    if (pinInput) {
        pinInput.addEventListener('input', () => {
            cashierPinBuffer = pinInput.value.replace(/\D/g, '').slice(0, 4);
            pinInput.value = cashierPinBuffer;
            renderPinDots();
            const err = document.getElementById('cashierPinError');
            if (err) err.classList.add('hidden');
            if (cashierPinBuffer.length === 4) cashierCheckPin();
        });
        pinInput.addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); cashierCheckPin(); }
        });
    }

    // PIN 数字键盘按钮
    const pinKeypad = document.getElementById('cashierPinKeypad');
    if (pinKeypad) {
        pinKeypad.querySelectorAll('.cashier-pin-key[data-pin]').forEach(key => {
            key.addEventListener('click', () => {
                if (!cashierLoginTarget) return;
                if (cashierPinBuffer.length >= 4) return;
                cashierPinBuffer += key.dataset.pin;
                renderPinDots();
                const err = document.getElementById('cashierPinError');
                if (err) err.classList.add('hidden');
                if (cashierPinBuffer.length === 4) cashierCheckPin();
            });
        });
        const pinBack = document.getElementById('cashierPinKeyBack');
        if (pinBack) {
            pinBack.addEventListener('click', () => {
                if (!cashierLoginTarget) return;
                cashierPinBuffer = cashierPinBuffer.slice(0, -1);
                renderPinDots();
                const err = document.getElementById('cashierPinError');
                if (err) err.classList.add('hidden');
            });
        }
    }

    // 班次按钮
    document.querySelectorAll('.cashier-shift-btn').forEach(btn => {
        btn.addEventListener('click', () => cashierFinishLogin(btn.dataset.shift));
    });

    // 点击头像/名字 → 直接跳去 "Who's working?" 选用户页面
    const avatarBtn = document.getElementById('cashierProfileAvatar');
    if (avatarBtn) {
        avatarBtn.addEventListener('click', openCashierLogin);
    }

    const nameDisplay = document.getElementById('cashierNameDisplay');
    if (nameDisplay) {
        nameDisplay.addEventListener('click', openCashierLogin);
    }

    // 右上角关闭按钮
    const closeBtn = document.getElementById('cashierCloseBtn');
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            cashierLoginTarget = null;
            cashierPinBuffer = '';
            cashierPinMode = 'login';
            cashierEditTarget = null;
            cashierEditDraft = null;
            hideModal(cashierNameModal);
        });
    }
}

// 加载库存数据
function loadInventory() {
    const category = inventoryCategoryFilter ? inventoryCategoryFilter.value : 'all';
    const stockStatus = inventoryStockFilter ? inventoryStockFilter.value : 'all';
    const searchTerm = inventorySearchInput ? inventorySearchInput.value.trim().toLowerCase() : '';
    const userStoreId = localStorage.getItem('store_id');

    if (!userStoreId) return;

    // 显示加载状态
    inventoryTableBody.innerHTML = '<tr><td colspan="7" class="loading"><i class="material-icons">hourglass_empty</i> Loading...</td></tr>';

    // 加载产品数据
    getStoreProducts(userStoreId)
        .then(storeProducts => {
            products = storeProducts;

            // 填充库存类别过滤器
            populateInventoryCategoryFilter();

            // 过滤产品
            const filteredProducts = filterInventoryProducts(products, category, stockStatus, searchTerm);
            renderInventory(filteredProducts);
        })
        .catch(error => {
            console.error('Failed to load inventory:', error);
            inventoryTableBody.innerHTML = '<tr><td colspan="7" class="error"><i class="material-icons">error</i> Failed to load inventory data</td></tr>';
        });
}

// 填充库存类别过滤器
function populateInventoryCategoryFilter() {
    if (!inventoryCategoryFilter) return;

    // 获取所有唯一的类别
    const categories = ['all'];

    Object.values(products).forEach(product => {
        if (product.category && !categories.includes(product.category)) {
            categories.push(product.category);
        }
    });

    // 保存当前选择的值
    const selectedValue = inventoryCategoryFilter.value;

    // 清空除了第一个选项外的所有选项
    while (inventoryCategoryFilter.options.length > 1) {
        inventoryCategoryFilter.remove(1);
    }

    // 添加类别选项
    categories.forEach(category => {
        if (category !== 'all') {
            const option = document.createElement('option');
            option.value = category;
            option.textContent = category;
            inventoryCategoryFilter.appendChild(option);
        }
    });

    // 恢复之前选择的值
    if (selectedValue && selectedValue !== 'all' && categories.includes(selectedValue)) {
        inventoryCategoryFilter.value = selectedValue;
    }
}

// 过滤库存产品
function filterInventoryProducts(products, category, stockStatus, searchTerm = '') {
    return Object.entries(products).filter(([productId, product]) => {
        // 过滤搜索词
        if (searchTerm && !product.name.toLowerCase().includes(searchTerm) &&
            !productId.toLowerCase().includes(searchTerm) &&
            !(product.category && product.category.toLowerCase().includes(searchTerm))) {
            return false;
        }

        // 过滤类别
        if (category !== 'all' && product.category !== category) {
            return false;
        }

        // 获取库存，如果不存在则默认为0
        const stock = product.stock !== undefined ? product.stock : (product.quantity || 0);

        // 过滤库存状态
        if (stockStatus === 'low' && stock > 10) {
            return false;
        }
        if (stockStatus === 'out' && stock > 0) {
            return false;
        }

        return true;
    });
}

// 渲染库存列表
function renderInventory(productsEntries) {
    inventoryTableBody.innerHTML = '';

    if (productsEntries.length === 0) {
        inventoryTableBody.innerHTML = '<tr><td colspan="7" class="no-data"><i class="material-icons">info</i> No inventory data available</td></tr>';
        return;
    }

    productsEntries.forEach(([productId, product]) => {
        // 获取库存，如果不存在则使用quantity，确保兼容旧数据
        const stock = product.stock !== undefined ? product.stock : (product.quantity || 0);

        // 确定库存状态
        let statusClass, statusText;
        if (stock <= 0) {
            statusClass = 'status-out';
            statusText = 'Out of Stock';
        } else if (stock <= 10) {
            statusClass = 'status-low';
            statusText = 'Low Stock';
        } else {
            statusClass = 'status-good';
            statusText = 'In Stock';
        }

        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${productId}</td>
            <td>${product.name}</td>
            <td>${product.category || '-'}</td>
            <td>RM${product.price.toFixed(2)}</td>
            <td>${stock}</td>
            <td><span class="stock-status ${statusClass}">${statusText}</span></td>
            <td>
                <div class="inventory-action-buttons">
                    <button class="icon-button update-stock-btn" title="Update Stock" data-id="${productId}"><i class="material-icons">edit</i></button>
                    <button class="icon-button view-history-btn" title="Stock History" data-id="${productId}"><i class="material-icons">history</i></button>
                    <button class="icon-button add-stock-btn" title="Add Stock" data-id="${productId}"><i class="material-icons">add_box</i></button>
                    <button class="icon-button tester-btn" title="Test (-1)" data-id="${productId}"><i class="material-icons">restaurant</i></button>
                </div>
            </td>
        `;

        inventoryTableBody.appendChild(row);
    });

    // 添加更新库存按钮事件
    document.querySelectorAll('.update-stock-btn').forEach(btn => {
        btn.addEventListener('click', () => showUpdateStockModal(btn.dataset.id));
    });

    // 添加查看历史按钮事件
    document.querySelectorAll('.view-history-btn').forEach(btn => {
        btn.addEventListener('click', () => showStockHistory(btn.dataset.id));
    });

    // 添加快速增加库存按钮事件
    document.querySelectorAll('.add-stock-btn').forEach(btn => {
        btn.addEventListener('click', () => showAddStockModal(btn.dataset.id));
    });

    // 添加测试按钮事件
    document.querySelectorAll('.tester-btn').forEach(btn => {
        btn.addEventListener('click', () => handleTesterAction(btn.dataset.id));
    });
}

// 显示更新库存模态框
function showUpdateStockModal(productId) {
    const product = products[productId];
    if (!product) return;

    // 填充表单字段
    document.getElementById('updateProductId').value = productId;
    document.getElementById('updateProductName').value = product.name;
    document.getElementById('updateCurrentStock').value = product.stock !== undefined ? product.stock : (product.quantity || 0);

    // 重置表单
    const updateQuantityInput = document.getElementById('updateQuantity');
    updateQuantityInput.value = 1;

    // 根据商品的销售单位类型调整数量输入框
    const isWeightProduct = product.saleUnit === 'weight';
    if (isWeightProduct) {
        updateQuantityInput.step = '0.001'; // 允许输入三位小数
        updateQuantityInput.min = '0.001'; // 最小输入值
    } else {
        updateQuantityInput.step = '1'; // 整数步进
        updateQuantityInput.min = '1'; // 最小值为1
    }

    document.getElementById('updateReason').value = 'new_stock';
    document.getElementById('otherReason').value = '';
    document.getElementById('transferStoreSelect').value = '';
    document.getElementById('otherReasonContainer').style.display = 'none';
    document.getElementById('storeTransferContainer').style.display = 'none';
    document.getElementById('updateNotes').value = '';

    // 显示模态框
    showModal(updateStockModal);
}

// 处理更新库存表单提交
async function handleUpdateStock(e) {
    e.preventDefault();

    const productId = document.getElementById('updateProductId').value;
    const currentProduct = products[productId];

    if (!currentProduct) {
        alert('Product not found');
        return;
    }

    // 根据产品的销售单位确定数量类型
    let quantity;
    if (currentProduct.saleUnit === 'weight') {
        // 如果是按重量销售，使用parseFloat并精确保留3位小数
        const rawValue = document.getElementById('updateQuantity').value;
        quantity = parseFloat(Number(rawValue).toFixed(3));
    } else {
        // 否则使用整数
        quantity = parseInt(document.getElementById('updateQuantity').value);
    }

    const reasonSelect = document.getElementById('updateReason');
    const reasonValue = reasonSelect.value;
    let reason;
    let transferStoreId = null;

    // 处理不同的原因类型
    if (reasonValue === 'other') {
        reason = document.getElementById('otherReason').value;
        if (!reason || reason.trim() === '') {
            alert('Please specify the reason');
            return;
        }
    } else if (reasonValue === 'stock_transfer') {
        transferStoreId = document.getElementById('transferStoreSelect').value;
        if (!transferStoreId) {
            alert('Please select a store to transfer to');
            return;
        }
        // 获取目标店铺名称（异步处理）
        try {
            const stores = await getAllStores();
            const targetStore = stores[transferStoreId];
            reason = `Stock Transfer to ${targetStore ? targetStore.name : transferStoreId}`;
        } catch (error) {
            console.error('Failed to get store name:', error);
            reason = `Stock Transfer to ${transferStoreId}`;
        }
    } else {
        reason = reasonSelect.options[reasonSelect.selectedIndex].text;
    }

    const notes = document.getElementById('updateNotes').value;

    if (!productId || isNaN(quantity) || quantity < 0) {
        alert('Please enter a valid quantity');
        return;
    }

    const currentStock = currentProduct.stock !== undefined ? currentProduct.stock : (currentProduct.quantity || 0);
    let newStock = currentStock;
    let operation;

    // 根据原因确定操作类型：new_stock 是增加，其他都是减少
    if (reasonValue === 'new_stock') {
        operation = 'add';
        if (currentProduct.saleUnit === 'weight') {
            // 重量单位产品，保留3位小数，使用Number()来确保浮点精度问题
            newStock = parseFloat(Number(currentStock + quantity).toFixed(3));
        } else {
            newStock = currentStock + quantity;
        }
    } else {
        operation = 'subtract';
        if (currentProduct.saleUnit === 'weight') {
            // 重量单位产品，保留3位小数并防止负库存
            newStock = parseFloat(Number(Math.max(0, currentStock - quantity)).toFixed(3));
        } else {
            newStock = Math.max(0, currentStock - quantity); // 不允许负库存
        }
    }

    // 更新库存记录
    const userStoreId = localStorage.getItem('store_id');

    // 如果是库存转移，创建待处理转移请求而不是立即更新库存
    if (reasonValue === 'stock_transfer' && transferStoreId) {
        createPendingTransferRequest(userStoreId, transferStoreId, productId, quantity, reason, notes, currentProduct)
            .then(() => {
                hideModal(updateStockModal);
                loadInventory(); // 重新加载库存
                alert('Transfer request created successfully! The target store will receive a notification.');
            })
            .catch(error => {
                console.error('Failed to create transfer request:', error);
                alert('Failed to create transfer request. Please try again.');
            });
    } else {
        updateProductStock(userStoreId, productId, newStock, operation, quantity, reason, notes)
            .then(() => {
                hideModal(updateStockModal);
                loadInventory(); // 重新加载库存
                alert('Stock updated successfully!');
            })
            .catch(error => {
                console.error('Failed to update stock:', error);
                alert('Failed to update stock. Please try again.');
            });
    }
}

// 更新产品库存
function updateProductStock(storeId, productId, newStock, operation, quantity, reason, notes) {
    // 创建更新对象
    const updates = {};

    // 检查是否为重量单位的产品
    const product = products[productId];
    const isWeightProduct = product && product.saleUnit === 'weight';

    // 更新库存 - 如果是重量单位，使用toFixed(3)保留3位小数精度
    if (isWeightProduct) {
        // 解决浮点数计算精度问题，确保小数点后只保留3位
        newStock = parseFloat(Number(newStock).toFixed(3));
    }

    updates[`store_products/${storeId}/${productId}/stock`] = newStock;
    updates[`store_products/${storeId}/${productId}/quantity`] = newStock; // 为了兼容性也更新quantity

    // 记录库存变更历史
    const historyEntry = {
        timestamp: getCurrentDateTime(),
        previous_stock: products[productId].stock !== undefined ? products[productId].stock : (products[productId].quantity || 0),
        new_stock: newStock,
        operation,
        quantity,
        reason,
        notes,
        cashier: cashierName || 'Unknown',
        user_id: JSON.parse(localStorage.getItem('user') || '{}').uid || 'unknown'
    };

    // 生成唯一ID
    const historyId = database.ref().child(`stock_history/${storeId}/${productId}`).push().key;
    updates[`stock_history/${storeId}/${productId}/${historyId}`] = historyEntry;

    // 执行批量更新
    return database.ref().update(updates);
}

// 创建待处理转移请求
function createPendingTransferRequest(sourceStoreId, targetStoreId, productId, quantity, reason, notes, product) {
    const transferRequestId = database.ref().child(`pending_transfers/${targetStoreId}`).push().key;
    const timestamp = getCurrentDateTime();
    const userId = JSON.parse(localStorage.getItem('user') || '{}').uid || 'unknown';

    // 获取源店铺名称
    return getAllStores()
        .then(stores => {
            const sourceStoreName = stores[sourceStoreId]?.name || sourceStoreId;

            // 确保 price 是数字类型
            const numericPrice = parseFloat(product.price) || 0;

            const transferRequest = {
                id: transferRequestId,
                sourceStoreId: sourceStoreId,
                sourceStoreName: sourceStoreName,
                targetStoreId: targetStoreId,
                productId: productId,
                productName: product.name,
                productPrice: numericPrice,
                productCategory: product.category || '',
                quantity: quantity,
                saleUnit: product.saleUnit || 'piece',
                reason: reason,
                notes: notes || '',
                timestamp: timestamp,
                status: 'pending',
                createdBy: userId,
                cashier: cashierName || 'Unknown'
            };

            // 保存待处理转移请求
            return database.ref(`pending_transfers/${targetStoreId}/${transferRequestId}`).set(transferRequest);
        });
}

// 更新产品库存（带转移功能）
function updateProductStockWithTransfer(sourceStoreId, targetStoreId, productId, newStock, operation, quantity, reason, notes, product) {
    // 创建更新对象
    const updates = {};

    // 检查是否为重量单位的产品
    const isWeightProduct = product && product.saleUnit === 'weight';

    // 更新源店铺库存 - 如果是重量单位，使用toFixed(3)保留3位小数精度
    if (isWeightProduct) {
        newStock = parseFloat(Number(newStock).toFixed(3));
    }

    updates[`store_products/${sourceStoreId}/${productId}/stock`] = newStock;
    updates[`store_products/${sourceStoreId}/${productId}/quantity`] = newStock; // 为了兼容性也更新quantity

    // 获取目标店铺的当前库存
    return database.ref(`store_products/${targetStoreId}/${productId}`).once('value')
        .then(snapshot => {
            const targetProduct = snapshot.val() || {};
            const targetCurrentStock = targetProduct.stock !== undefined ? targetProduct.stock : (targetProduct.quantity || 0);
            let targetNewStock;

            // 增加目标店铺的库存
            if (isWeightProduct) {
                targetNewStock = parseFloat(Number(targetCurrentStock + quantity).toFixed(3));
            } else {
                targetNewStock = targetCurrentStock + quantity;
            }

            updates[`store_products/${targetStoreId}/${productId}/stock`] = targetNewStock;
            updates[`store_products/${targetStoreId}/${productId}/quantity`] = targetNewStock;

            // 如果目标店铺没有这个产品，需要创建产品记录
            if (!snapshot.exists()) {
                updates[`store_products/${targetStoreId}/${productId}/name`] = product.name;
                updates[`store_products/${targetStoreId}/${productId}/price`] = product.price;
                updates[`store_products/${targetStoreId}/${productId}/category`] = product.category || '';
                updates[`store_products/${targetStoreId}/${productId}/saleUnit`] = product.saleUnit || 'piece';
            }

            // 获取店铺名称用于记录历史
            return getAllStores()
                .then(stores => {
                    const targetStoreName = stores[targetStoreId]?.name || targetStoreId;
                    const sourceStoreName = stores[sourceStoreId]?.name || sourceStoreId;

                    // 记录源店铺的库存变更历史
                    const sourceHistoryEntry = {
                        timestamp: getCurrentDateTime(),
                        previous_stock: products[productId].stock !== undefined ? products[productId].stock : (products[productId].quantity || 0),
                        new_stock: newStock,
                        operation,
                        quantity,
                        reason: `Stock Transfer to ${targetStoreName}`,
                        notes,
                        cashier: cashierName || 'Unknown',
                        user_id: JSON.parse(localStorage.getItem('user') || '{}').uid || 'unknown',
                        transfer_to: targetStoreId
                    };

                    const sourceHistoryId = database.ref().child(`stock_history/${sourceStoreId}/${productId}`).push().key;
                    updates[`stock_history/${sourceStoreId}/${productId}/${sourceHistoryId}`] = sourceHistoryEntry;

                    // 记录目标店铺的库存变更历史
                    const targetHistoryEntry = {
                        timestamp: getCurrentDateTime(),
                        previous_stock: targetCurrentStock,
                        new_stock: targetNewStock,
                        operation: 'add',
                        quantity,
                        reason: `Stock Transfer from ${sourceStoreName}`,
                        notes: notes || '',
                        cashier: cashierName || 'Unknown',
                        user_id: JSON.parse(localStorage.getItem('user') || '{}').uid || 'unknown',
                        transfer_from: sourceStoreId
                    };

                    const targetHistoryId = database.ref().child(`stock_history/${targetStoreId}/${productId}`).push().key;
                    updates[`stock_history/${targetStoreId}/${productId}/${targetHistoryId}`] = targetHistoryEntry;

                    // 执行批量更新
                    return database.ref().update(updates);
                });

            // 执行批量更新
            return database.ref().update(updates);
        });
}

// 切换其他原因输入框和店铺选择器的显示
function toggleOtherReason() {
    const reasonSelect = document.getElementById('updateReason');
    const otherReasonContainer = document.getElementById('otherReasonContainer');
    const storeTransferContainer = document.getElementById('storeTransferContainer');

    // 隐藏所有额外的输入框
    otherReasonContainer.style.display = 'none';
    storeTransferContainer.style.display = 'none';

    // 根据选择显示相应的输入框
    if (reasonSelect.value === 'other') {
        otherReasonContainer.style.display = 'block';
    } else if (reasonSelect.value === 'stock_transfer') {
        storeTransferContainer.style.display = 'block';
        // 加载店铺列表
        loadStoresForTransfer();
    }
}

// 加载店铺列表到转移选择器
async function loadStoresForTransfer() {
    const transferStoreSelect = document.getElementById('transferStoreSelect');
    const currentStoreId = localStorage.getItem('store_id');

    try {
        const stores = await getAllStores();
        transferStoreSelect.innerHTML = '<option value="">Select a store...</option>';

        // 添加所有店铺，排除当前店铺
        Object.keys(stores).forEach(storeId => {
            if (storeId !== currentStoreId) {
                const store = stores[storeId];
                const option = document.createElement('option');
                option.value = storeId;
                option.textContent = store.name || storeId;
                transferStoreSelect.appendChild(option);
            }
        });
    } catch (error) {
        console.error('Failed to load stores:', error);
        alert('Failed to load stores. Please try again.');
    }
}

// 显示库存历史记录
function showStockHistory(productId) {
    const product = products[productId];
    if (!product) return;

    // 显示模态框
    showModal(stockHistoryModal);

    // 更新标题
    stockHistoryModal.querySelector('h2').innerHTML = `<i class="material-icons">history</i> Stock History: ${product.name}`;

    // 显示加载状态
    stockHistoryContent.innerHTML = '<div class="loading"><i class="material-icons">hourglass_empty</i> Loading history...</div>';

    // 加载历史数据
    const userStoreId = localStorage.getItem('store_id');
    loadStockHistory(userStoreId, productId)
        .then(history => {
            if (!history || Object.keys(history).length === 0) {
                stockHistoryContent.innerHTML = '<div class="no-data"><i class="material-icons">info</i> No history records available</div>';
                return;
            }

            // 排序历史记录，最新的在前面
            const sortedHistory = Object.entries(history).sort(([_, a], [__, b]) => {
                return new Date(b.timestamp) - new Date(a.timestamp);
            });

            let historyHTML = `
                <table class="inventory-history-table">
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Operation</th>
                            <th>Previous Stock</th>
                            <th>New Stock</th>
                            <th>Quantity</th>
                            <th>Reason</th>
                            <th>Cashier</th>
                            <th>Notes</th>
                        </tr>
                    </thead>
                    <tbody>
            `;

            sortedHistory.forEach(([_, record]) => {
                // 格式化操作名称
                let operationText;
                switch (record.operation) {
                    case 'add':
                        operationText = 'Added Stock';
                        break;
                    case 'subtract':
                        operationText = 'Removed Stock';
                        break;
                    default:
                        operationText = record.operation;
                }

                historyHTML += `
                    <tr>
                        <td>${record.timestamp}</td>
                        <td>${operationText}</td>
                        <td>${record.previous_stock}</td>
                        <td>${record.new_stock}</td>
                        <td>${record.quantity}</td>
                        <td>${record.reason || '-'}</td>
                        <td>${record.cashier || '-'}</td>
                        <td>${record.notes || '-'}</td>
                    </tr>
                `;
            });

            historyHTML += `
                    </tbody>
                </table>
            `;

            stockHistoryContent.innerHTML = historyHTML;
        })
        .catch(error => {
            console.error('Failed to load stock history:', error);
            stockHistoryContent.innerHTML = '<div class="error"><i class="material-icons">error</i> Failed to load history data</div>';
        });
}

// 加载库存历史记录
function loadStockHistory(storeId, productId) {
    return database.ref(`stock_history/${storeId}/${productId}`).once('value')
        .then(snapshot => snapshot.val() || {});
}

// 辅助函数：获取当前日期时间字符串
function getCurrentDateTime() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');

    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

// 获取上一个产品ID序列号并生成新的产品ID
function generateProductId() {
    const userStoreId = localStorage.getItem('store_id');
    if (!userStoreId) {
        return Promise.reject('Store ID not found');
    }

    // 获取店铺前缀
    let storePrefix = storeData.name || userStoreId;
    // 移除空格并转为大写
    storePrefix = storePrefix.replace(/\s+/g, '').toUpperCase();
    // 不再限制名称长度，使用完整的店铺名称

    // 获取当前最高序列号
    return database.ref(`product_sequences/${userStoreId}`).once('value')
        .then(snapshot => {
            let sequence = 1; // 默认从1开始

            if (snapshot.exists()) {
                const data = snapshot.val();
                sequence = (data.last_sequence || 0) + 1;
            }

            // 更新序列号
            database.ref(`product_sequences/${userStoreId}`).set({
                last_sequence: sequence,
                last_updated: getCurrentDateTime()
            });

            // 生成5位数序列号，左填充0
            const sequenceStr = sequence.toString().padStart(5, '0');

            // 返回完整的产品ID
            return `${storePrefix}${sequenceStr}`;
        });
}

// 处理添加商品表单提交
function handleAddProduct(e) {
    e.preventDefault();

    const userStoreId = localStorage.getItem('store_id');
    if (!userStoreId) {
        alert('Store ID not found. Please refresh the page.');
        return;
    }

    const productIdInput = document.getElementById('productId');
    const productNameInput = document.getElementById('productName');
    const productPriceInput = document.getElementById('productPrice');
    const productQuantityInput = document.getElementById('productQuantity');
    const productCategoryInput = document.getElementById('productCategory');
    const saleUnitInput = document.getElementById('saleUnit');

    const productId = productIdInput.value.trim();
    const name = productNameInput.value.trim();
    const price = parseFloat(productPriceInput.value);
    const saleUnit = saleUnitInput.value || 'piece';
    // 当销售单位为重量时，允许小数点的库存值，否则使用整数
    const stock = saleUnit === 'weight' ? parseFloat(productQuantityInput.value) || 0 : parseInt(productQuantityInput.value) || 0;
    const category = productCategoryInput.value.trim();

    if (!productId || !name || isNaN(price)) {
        alert('Please fill in all required fields');
        return;
    }

    // 添加商品到数据库
    const productData = {
        name,
        price,
        stock,
        category: category || '',
        saleUnit: saleUnit,
        store_id: userStoreId
    };

    database.ref(`store_products/${userStoreId}/${productId}`).set(productData)
        .then(() => {
            hideModal(addProductModal);
            // 重置表单
            addProductForm.reset();
            // 刷新商品列表
            loadProducts(userStoreId);
            alert('Product added successfully!');
        })
        .catch(error => {
            console.error('Failed to add product:', error);
            alert('Failed to add product. Please try again.');
        });
}

// 切换侧边栏
function toggleSidebar() {
    sidebarCollapsed = !sidebarCollapsed;
    sidebar.classList.toggle('collapsed', sidebarCollapsed);

    if (sidebarCollapsed) {
        toggleIcon.textContent = 'chevron_right';
    } else {
        toggleIcon.textContent = 'chevron_left';
    }

    // 保存侧边栏状态
    localStorage.setItem('sidebarCollapsed', sidebarCollapsed);

    // 通知窗口大小变化，使布局重新计算
    setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
    }, 300);
}

// 应用百分比折扣
function applyPercentDiscount() {
    const input = document.getElementById('discountPercent');
    const value = parseInt(input.value);

    if (isNaN(value) || value < 0 || value > 100) {
        alert('Please enter a valid discount percentage (0-100)');
        input.value = discountPercent;
        return;
    }

    discountPercent = value;
    discountType = 'percent';

    // 隐藏折扣面板
    const discountPanel = document.getElementById('discountPanel');
    if (discountPanel) {
        discountPanel.style.display = 'none';
        const toggleBtn = document.getElementById('toggleDiscountBtn');
        if (toggleBtn) toggleBtn.classList.remove('active');
    }

    renderCart();
}

// 应用金额折扣
function applyAmountDiscount() {
    const input = document.getElementById('discountAmount');
    const value = parseFloat(input.value);

    if (isNaN(value) || value < 0) {
        alert('Please enter a valid discount amount');
        input.value = discountAmount.toFixed(2);
        return;
    }

    // 计算小计以确保折扣不超过小计
    const subtotal = cart.reduce((sum, item) => sum + (item.isFree ? 0 : item.price * item.quantity), 0);

    if (value > subtotal) {
        alert(`Discount cannot exceed subtotal (RM${subtotal.toFixed(2)})`);
        input.value = Math.min(discountAmount, subtotal).toFixed(2);
        return;
    }

    discountAmount = value;
    discountType = 'amount';

    // 隐藏折扣面板
    const discountPanel = document.getElementById('discountPanel');
    if (discountPanel) {
        discountPanel.style.display = 'none';
        const toggleBtn = document.getElementById('toggleDiscountBtn');
        if (toggleBtn) toggleBtn.classList.remove('active');
    }

    renderCart();
}

// 加载最后一个账单号
function loadLastBillNumber() {
    const userStoreId = localStorage.getItem('store_id');
    const today = getCurrentDate(); // 获取当前日期

    database.ref(`bill_numbers/${userStoreId}/${today}`).once('value')
        .then(snapshot => {
            const data = snapshot.val() || { counter: 0 };
            billNumberCounter = data.counter;
            console.log(`Loaded last bill number for ${today}:`, billNumberCounter);
        })
        .catch(error => {
            console.error(`Failed to load bill number for ${today}:`, error);
            // 如果加载失败，使用默认值0
            billNumberCounter = 0;
        });
}

// 生成新的账单号
function generateBillNumber() {
    const userStoreId = localStorage.getItem('store_id');
    const today = new Date();
    const year = today.getFullYear().toString(); // 使用完整年份
    const month = (today.getMonth() + 1).toString().padStart(2, '0');
    const day = today.getDate().toString().padStart(2, '0');
    const dateString = `${year}-${month}-${day}`; // 格式化日期为 YYYY-MM-DD

    // 增加计数器
    billNumberCounter++;

    // 存储最新的计数器值到当天的记录中
    database.ref(`bill_numbers/${userStoreId}/${dateString}`).set({
        counter: billNumberCounter,
        last_updated: getCurrentDateTime()
    });

    // 格式: STORE-DDMMYYYY-COUNTER
    return `${userStoreId}-${day}${month}${year}-${billNumberCounter.toString().padStart(4, '0')}`;
}

// 加载收银员历史记录
function loadCashierHistory() {
    const storedHistory = localStorage.getItem('cashierHistory');
    if (storedHistory) {
        cashierHistory = JSON.parse(storedHistory);
    }
}

// 保存收银员历史记录
function saveCashierHistory() {
    localStorage.setItem('cashierHistory', JSON.stringify(cashierHistory));
}

// 记录收银员换班
function recordCashierShift(newCashierName, newCashierShift) {
    const shiftRecord = {
        cashierName: newCashierName,
        shift: newCashierShift,
        shiftTime: getCurrentDateTime() // 修改这里，从time改为shiftTime
    };

    cashierHistory.push(shiftRecord);
    saveCashierHistory();

    console.log(`收银员换班记录: ${newCashierName} (${newCashierShift}) 在 ${shiftRecord.shiftTime}`);
}

// 从购物车移除商品
function removeFromCart(index) {
    vibrateDevice(50);
    if (index >= 0 && index < cart.length) {
        cart.splice(index, 1);
        renderCart();
    }
}

// 更新购物车中商品数量
function updateQuantity(index, quantity) {
    vibrateDevice(50);
    if (index >= 0 && index < cart.length) {
        if (quantity <= 0) {
            // 如果数量小于等于0，从购物车中移除
            removeFromCart(index);
        } else {
            // 检查库存是否足够
            const product = products[cart[index].id];
            if (product && product.stock !== undefined && quantity > product.stock) {
                alert(`Cannot add more. Only ${product.stock} items available in stock.`);
                return;
            }

            cart[index].quantity = quantity;
            renderCart();
        }
    }
}

// 显示拆分免费商品对话框
function showSplitFreeDialog(index) {
    if (index < 0 || index >= cart.length) return;

    const item = cart[index];
    if (item.quantity <= 1) return;

    // 创建背景
    const backdrop = document.createElement('div');
    backdrop.className = 'dialog-backdrop';
    document.body.appendChild(backdrop);

    // 创建对话框
    const dialog = document.createElement('div');
    dialog.className = 'split-free-dialog';
    dialog.innerHTML = `
        <h4>
            <span>Split Free Items</span>
            <button class="close-dialog">&times;</button>
        </h4>
        <label for="freeQuantity">How many items to mark as FREE? (Max: ${item.quantity})</label>
        <input type="number" id="freeQuantity" min="1" max="${item.quantity}" value="1">
        <button class="apply-free">
            <i class="material-icons">card_giftcard</i> Apply
        </button>
    `;
    document.body.appendChild(dialog);

    // 获取输入和按钮元素
    const freeQuantityInput = document.getElementById('freeQuantity');
    const applyButton = dialog.querySelector('.apply-free');
    const closeButton = dialog.querySelector('.close-dialog');

    // 添加关闭事件
    const closeDialog = () => {
        dialog.remove();
        backdrop.remove();
    };

    closeButton.addEventListener('click', closeDialog);
    backdrop.addEventListener('click', closeDialog);

    // 添加应用按钮事件
    applyButton.addEventListener('click', () => {
        const freeQuantity = parseInt(freeQuantityInput.value);

        if (isNaN(freeQuantity) || freeQuantity < 1 || freeQuantity > item.quantity) {
            alert(`Please enter a valid quantity between 1 and ${item.quantity}.`);
            return;
        }

        // 从原商品中减去要分离的部分
        item.quantity -= freeQuantity;

        // 创建新的免费商品
        const freeItem = {
            id: item.id,
            name: item.name,
            price: item.price,
            quantity: freeQuantity,
            isFree: true
        };

        // 添加到购物车
        cart.push(freeItem);

        // 关闭对话框
        closeDialog();

        // 重新渲染购物车
        renderCart();
    });
}

// 显示编辑销售拆分免费商品对话框
function showEditSplitFreeDialog(index) {
    if (index < 0 || index >= editingSale.items.length) return;

    const item = editingSale.items[index];
    if (item.quantity <= 1) return;

    // 创建背景
    const backdrop = document.createElement('div');
    backdrop.className = 'dialog-backdrop';
    document.body.appendChild(backdrop);

    // 创建对话框
    const dialog = document.createElement('div');
    dialog.className = 'split-free-dialog';
    dialog.innerHTML = `
        <h4>
            <span>Split Free Items</span>
            <button class="close-dialog">&times;</button>
        </h4>
        <label for="editFreeQuantity">How many items to mark as FREE? (Max: ${item.quantity})</label>
        <input type="number" id="editFreeQuantity" min="1" max="${item.quantity}" value="1">
        <button class="apply-free">
            <i class="material-icons">card_giftcard</i> Apply
        </button>
    `;
    document.body.appendChild(dialog);

    // 获取输入和按钮元素
    const freeQuantityInput = document.getElementById('editFreeQuantity');
    const applyButton = dialog.querySelector('.apply-free');
    const closeButton = dialog.querySelector('.close-dialog');

    // 添加关闭事件
    const closeDialog = () => {
        dialog.remove();
        backdrop.remove();
    };

    closeButton.addEventListener('click', closeDialog);
    backdrop.addEventListener('click', closeDialog);

    // 添加应用按钮事件
    applyButton.addEventListener('click', () => {
        const freeQuantity = parseInt(freeQuantityInput.value);

        if (isNaN(freeQuantity) || freeQuantity < 1 || freeQuantity > item.quantity) {
            alert(`Please enter a valid quantity between 1 and ${item.quantity}.`);
            return;
        }

        // 从原商品中减去要分离的部分
        item.quantity -= freeQuantity;
        item.subtotal = item.isFree ? 0 : item.price * item.quantity;

        // 创建新的免费商品
        const freeItem = {
            id: item.id,
            name: item.name,
            price: item.price,
            quantity: freeQuantity,
            isFree: true,
            subtotal: 0
        };

        // 添加到购物车
        editingSale.items.push(freeItem);

        // 关闭对话框
        closeDialog();

        // 重新渲染购物车
        renderEditSaleItems();
    });
}

// 搜索和筛选产品
function filterProducts() {
    console.log("执行搜索过滤..."); // 添加调试日志
    const searchTerm = productSearch ? productSearch.value.trim().toLowerCase() : '';
    console.log("搜索词:", searchTerm); // 添加调试日志

    // 如果有搜索词，先过滤当前显示的产品
    if (searchTerm) {
        const filteredProducts = {};

        // 从当前显示的产品中过滤
        Object.entries(products).forEach(([id, product]) => {
            if (product.name.toLowerCase().includes(searchTerm) ||
                id.toLowerCase().includes(searchTerm) ||
                (product.description && product.description.toLowerCase().includes(searchTerm))) {
                filteredProducts[id] = product;
            }
        });

        console.log(`搜索结果: 找到${Object.keys(filteredProducts).length}个商品`); // 添加调试日志

        // 临时替换产品列表并渲染
        const originalProducts = { ...products }; // 使用解构创建原始产品的副本
        products = filteredProducts;
        renderProducts(searchTerm); // 传入搜索词，以便正确渲染
        products = originalProducts; // 恢复原始产品列表
    } else {
        // 如果搜索框为空，根据当前类别重新加载产品
        filterProductsByCategory(currentCategory || 'all');
    }
}

// 更新销售记录
function updateSaleRecord(storeId, date, saleId, updatedSale) {
    // 禁用按钮防止重复提交
    updateSaleBtn.disabled = true;
    updateSaleBtn.innerHTML = '<i class="material-icons">hourglass_empty</i> Updating...';

    // 使用按日期组织的数据路径
    const datePath = getDatePathFromString(date);
    return database.ref(`sales/${storeId}/${datePath.path}/${saleId}`).update(updatedSale)
        .then(() => {
            console.log('Successfully updated sale record');
            return true;
        })
        .catch(error => {
            console.error('Error updating sale record:', error);
            throw error;
        })
        .finally(() => {
            // 恢复按钮状态
            updateSaleBtn.disabled = false;
            updateSaleBtn.innerHTML = '<i class="material-icons">save</i> Update Sale';
        });
}

// 按类别过滤产品并重新渲染
function filterProductsByCategory(category) {
    currentCategory = category;
    console.log("按类别过滤产品:", category);

    const storeId = localStorage.getItem('store_id');
    if (!storeId) {
        console.error("过滤商品失败: 未找到店铺ID");
        return;
    }

    // 显示加载中状态
    productGrid.innerHTML = '<div class="loading-indicator"><i class="material-icons">hourglass_empty</i> Loading products...</div>';

    // 如果选择"all"类别，使用常规产品加载
    if (category === 'all') {
        getStoreProductsOptimized(storeId)
            .then(storeProducts => {
                products = storeProducts;
                renderProducts();
            })
            .catch(error => {
                console.error('加载所有商品失败:', error);
                productGrid.innerHTML = '<div class="error-message"><i class="material-icons">error</i> Failed to load products. Please refresh the page and try again.</div>';
            });
    } else {
        // 否则使用按类别查询
        getProductsByCategory(storeId, category)
            .then(categoryProducts => {
                products = categoryProducts;
                renderProducts();
            })
            .catch(error => {
                console.error(`加载"${category}"类别商品失败:`, error);
                productGrid.innerHTML = '<div class="error-message"><i class="material-icons">error</i> Failed to load products. Please refresh the page and try again.</div>';
            });
    }
}

// 显示快速增加库存模态框
function showAddStockModal(productId) {
    const product = products[productId];
    if (!product) return;

    // 判断销售单位
    const isWeightSale = product.saleUnit === 'weight';
    const unit = isWeightSale ? 'kg' : 'items';

    const quantity = prompt(`Add stock for "${product.name}"\nCurrent stock: ${product.stock !== undefined ? product.stock : (product.quantity || 0)}${isWeightSale ? 'kg' : ''}\n\nEnter quantity to add${isWeightSale ? ' (kg)' : ''}:`);

    if (quantity === null) return; // 用户取消

    // 使用parseFloat代替parseInt以支持小数点，并控制小数位数
    let quantityNumber = parseFloat(quantity);
    if (isNaN(quantityNumber) || quantityNumber <= 0) {
        alert('Please enter a valid positive number');
        return;
    }

    // 如果是按重量销售的商品，精确控制小数位数
    if (isWeightSale) {
        quantityNumber = parseFloat(Number(quantityNumber).toFixed(3));
    }

    // 获取当前库存
    const currentStock = product.stock !== undefined ? product.stock : (product.quantity || 0);
    let newStock;

    // 控制小数位数
    if (isWeightSale) {
        newStock = parseFloat(Number(currentStock + quantityNumber).toFixed(3));
    } else {
        newStock = currentStock + quantityNumber;
    }

    // 更新库存记录
    const userStoreId = localStorage.getItem('store_id');
    updateProductStock(userStoreId, productId, newStock, 'add', quantityNumber, 'Quick add stock', 'Added via quick add button')
        .then(() => {
            loadInventory(); // 重新加载库存
            alert(`Successfully added ${quantityNumber} ${unit} to ${product.name}!\nNew stock: ${newStock}${isWeightSale ? 'kg' : ''}`);
        })
        .catch(error => {
            console.error('Failed to add stock:', error);
            alert('Failed to add stock. Please try again.');
        });
}

// 处理测试功能（减少1个库存）
function handleTesterAction(productId) {
    const product = products[productId];
    if (!product) return;

    const currentStock = product.stock !== undefined ? product.stock : (product.quantity || 0);

    if (currentStock <= 0) {
        alert(`Cannot test "${product.name}" - no stock available`);
        return;
    }

    if (!confirm(`Test product "${product.name}"?\nThis will reduce stock by 1 (from ${currentStock} to ${currentStock - 1})`)) {
        return;
    }

    const newStock = currentStock - 1;

    // 更新库存记录
    const userStoreId = localStorage.getItem('store_id');
    updateProductStock(userStoreId, productId, newStock, 'subtract', 1, 'Product testing', 'Tested via tester button')
        .then(() => {
            loadInventory(); // 重新加载库存
            alert(`Successfully tested ${product.name}!\nStock reduced by 1. New stock: ${newStock}`);
        })
        .catch(error => {
            console.error('Failed to test product:', error);
            alert('Failed to test product. Please try again.');
        });
}

// 切换简化模式
function toggleSimpleMode() {
    const body = document.body;
    const simpleModeBtn = document.getElementById('simpleModeBtn');
    const icon = simpleModeBtn.querySelector('.material-icons');

    // 关闭所有可能打开的模态窗口，防止它们被卡在后台
    const openModals = document.querySelectorAll('.modal[style*="display: block"]');
    openModals.forEach(modal => {
        hideModal(modal);
    });

    // 移除任何可能存在的背景遮罩
    const existingBackdrops = document.querySelectorAll('.dialog-backdrop');
    existingBackdrops.forEach(backdrop => {
        backdrop.remove();
    });

    // 切换简化模式类
    body.classList.toggle('simple-mode');

    // 更新按钮状态和图标
    if (body.classList.contains('simple-mode')) {
        simpleModeBtn.classList.add('active');
        icon.textContent = 'fullscreen_exit';
        simpleModeBtn.title = 'Exit Simple Mode';

        // 自动切换到销售视图
        switchView('sales');

        // 保存简化模式状态
        localStorage.setItem('simpleMode', 'true');

        console.log('Simple mode enabled');
    } else {
        simpleModeBtn.classList.remove('active');
        icon.textContent = 'fullscreen';
        simpleModeBtn.title = 'Enter Simple Mode';

        // 清除简化模式状态
        localStorage.setItem('simpleMode', 'false');

        console.log('Simple mode disabled');
    }

    // 触发窗口resize事件，确保布局正确调整
    setTimeout(() => {
        window.dispatchEvent(new Event('resize'));
    }, 100);

    // 确保所有模态对话框的z-index高于其他元素
    const allModals = document.querySelectorAll('.modal');
    allModals.forEach(modal => {
        modal.style.zIndex = '2000';
    });
}

// 页面加载时检查简化模式状态
function checkSimpleModeOnLoad() {
    const savedSimpleMode = localStorage.getItem('simpleMode');
    if (savedSimpleMode === 'true') {
        toggleSimpleMode();
    }
}

// 热销商品管理
let hotItems = []; // 存储热销商品ID列表

// 切换热销商品区域显示/隐藏
function toggleHotItemsSection() {
    const section = document.getElementById('hotItemsSection');
    const toggle = document.getElementById('hotItemsToggle');

    section.classList.toggle('collapsed');

    // 保存折叠状态
    localStorage.setItem('hotItemsCollapsed', section.classList.contains('collapsed'));
}

// 加载热销商品
function loadHotItems() {
    const userStoreId = localStorage.getItem('store_id');
    if (!userStoreId) return;

    // 从localStorage加载热销商品配置
    const savedHotItems = localStorage.getItem(`hotItems_${userStoreId}`);
    if (savedHotItems) {
        hotItems = JSON.parse(savedHotItems);
    } else {
        // 如果没有保存的热销商品，则为空数组，需要手动添加
        hotItems = [];
    }

    renderHotItems();
}

// 渲染热销商品
function renderHotItems() {
    const container = document.getElementById('hotItemsContainer');
    if (!container) return;

    container.innerHTML = '';

    if (hotItems.length === 0) {
        container.innerHTML = '<div style="padding: 20px; text-align: center; color: #666; font-size: 12px;">No hot items configured</div>';
        return;
    }

    hotItems.forEach((productId, index) => {
        const product = products[productId];
        if (!product) return;

        const isInfinite = product.saleUnit === 'infinite';
        const stock = isInfinite ? 'Unlimited' : (product.stock !== undefined ? product.stock : 0);
        const stockClass = (!isInfinite && stock <= 0) ? 'out-of-stock' : '';
        const isWeightSale = product.saleUnit === 'weight';

        const hotItemElement = document.createElement('div');
        hotItemElement.className = `hot-item ${stockClass}`;
        hotItemElement.dataset.id = productId;

        hotItemElement.innerHTML = `
            <div class="hot-item-name">${product.name}</div>
            <div class="hot-item-price">RM${product.price.toFixed(2)}${isWeightSale ? '/kg' : ''}</div>
            <div class="hot-item-stock">${isInfinite ? 'Unlimited' : `Stock: ${stock}${isWeightSale ? 'kg' : ''}`}</div>
        `;

        // 添加点击事件
        if (isInfinite || stock > 0) {
            hotItemElement.addEventListener('click', () => addToCart(productId));
        }

        container.appendChild(hotItemElement);
    });
}

// 设置热销商品（可供管理员使用）
function setHotItems(productIds) {
    const userStoreId = localStorage.getItem('store_id');
    if (!userStoreId) return;

    hotItems = productIds.slice(0, 10); // 最多10个热销商品
    localStorage.setItem(`hotItems_${userStoreId}`, JSON.stringify(hotItems));
    renderHotItems();
}

// 添加商品到热销列表
function addToHotItems(productId) {
    if (!hotItems.includes(productId)) {
        hotItems.unshift(productId); // 添加到开头
        if (hotItems.length > 10) {
            hotItems = hotItems.slice(0, 10); // 保持最多10个
        }

        const userStoreId = localStorage.getItem('store_id');
        if (userStoreId) {
            localStorage.setItem(`hotItems_${userStoreId}`, JSON.stringify(hotItems));
        }
        renderHotItems();
    }
}

// 从热销列表移除商品
function removeFromHotItems(productId) {
    const index = hotItems.indexOf(productId);
    if (index > -1) {
        hotItems.splice(index, 1);

        const userStoreId = localStorage.getItem('store_id');
        if (userStoreId) {
            localStorage.setItem(`hotItems_${userStoreId}`, JSON.stringify(hotItems));
        }
        renderHotItems();
    }
}

// 基于销售数据自动更新热销商品
function updateHotItemsBasedOnSales() {
    // 这个函数可以用于未来根据实际销售数据来分析和更新热销商品
    // 当前版本保持手动管理模式
    console.log('Hot items are managed manually');
}

// 恢复热销商品折叠状态
function restoreHotItemsState() {
    const collapsed = localStorage.getItem('hotItemsCollapsed');
    if (collapsed === 'true') {
        const section = document.getElementById('hotItemsSection');
        if (section) {
            section.classList.add('collapsed');
        }
    }
}

// 热销商品相关事件监听
const hotItemsToggle = document.getElementById('hotItemsToggle');
if (hotItemsToggle) {
    hotItemsToggle.addEventListener('click', toggleHotItemsSection);
}

// 热销商品管理界面
function showHotItemsManageModal() {
    const modal = document.getElementById('hotItemsManageModal');
    if (!modal) return;

    renderHotItemsManagement();
    showModal(modal);
}

function renderHotItemsManagement() {
    renderCurrentHotItems();
    renderAvailableProducts();
}

function renderCurrentHotItems() {
    const container = document.getElementById('currentHotItemsList');
    if (!container) return;

    container.innerHTML = '';

    if (hotItems.length === 0) {
        container.innerHTML = '<div class="no-hot-items">No hot items configured. Please select from available products on the right.</div>';
        return;
    }

    hotItems.forEach((productId, index) => {
        const product = products[productId];
        if (!product) return;

        const itemElement = document.createElement('div');
        itemElement.className = 'hot-item-manage current';
        itemElement.innerHTML = `
            <div class="hot-item-info">
                <div class="hot-item-name-manage">${product.name}</div>
                <div class="hot-item-price-manage">RM${product.price.toFixed(2)} | Stock: ${product.stock || 0}</div>
            </div>
            <div class="hot-item-actions">
                ${index > 0 ? `<button class="hot-item-action-btn" onclick="moveHotItemUp('${productId}')" title="Move Up">
                    <i class="material-icons">keyboard_arrow_up</i>
                </button>` : ''}
                ${index < hotItems.length - 1 ? `<button class="hot-item-action-btn" onclick="moveHotItemDown('${productId}')" title="Move Down">
                    <i class="material-icons">keyboard_arrow_down</i>
                </button>` : ''}
                <button class="hot-item-action-btn remove" onclick="removeFromHotItemsManage('${productId}')" title="Remove">
                    <i class="material-icons">remove</i>
                </button>
            </div>
        `;

        container.appendChild(itemElement);
    });
}

function renderAvailableProducts() {
    const container = document.getElementById('availableProductsList');
    if (!container) return;

    container.innerHTML = '';

    const searchTerm = document.getElementById('hotItemsSearch')?.value?.toLowerCase() || '';

    Object.entries(products).forEach(([productId, product]) => {
        // 跳过已经在热销商品中的产品
        if (hotItems.includes(productId)) return;

        // 搜索过滤
        if (searchTerm && !product.name.toLowerCase().includes(searchTerm)) return;

        const itemElement = document.createElement('div');
        itemElement.className = 'hot-item-manage';
        itemElement.innerHTML = `
            <div class="hot-item-info">
                <div class="hot-item-name-manage">${product.name}</div>
                <div class="hot-item-price-manage">RM${product.price.toFixed(2)} | Stock: ${product.stock || 0}</div>
            </div>
            <div class="hot-item-actions">
                <button class="hot-item-action-btn add" onclick="addToHotItemsManage('${productId}')" title="Add">
                    <i class="material-icons">add</i>
                </button>
            </div>
        `;

        container.appendChild(itemElement);
    });
}

function addToHotItemsManage(productId) {
    if (hotItems.length >= 10) {
        alert('Maximum 10 hot items allowed');
        return;
    }

    addToHotItems(productId);
    renderHotItemsManagement();
}

function removeFromHotItemsManage(productId) {
    removeFromHotItems(productId);
    renderHotItemsManagement();
}

function moveHotItemUp(productId) {
    const index = hotItems.indexOf(productId);
    if (index > 0) {
        // 交换位置
        [hotItems[index], hotItems[index - 1]] = [hotItems[index - 1], hotItems[index]];

        // 保存到localStorage
        const userStoreId = localStorage.getItem('store_id');
        if (userStoreId) {
            localStorage.setItem(`hotItems_${userStoreId}`, JSON.stringify(hotItems));
        }

        renderHotItemsManagement();
    }
}

function moveHotItemDown(productId) {
    const index = hotItems.indexOf(productId);
    if (index < hotItems.length - 1) {
        // 交换位置
        [hotItems[index], hotItems[index + 1]] = [hotItems[index + 1], hotItems[index]];

        // 保存到localStorage
        const userStoreId = localStorage.getItem('store_id');
        if (userStoreId) {
            localStorage.setItem(`hotItems_${userStoreId}`, JSON.stringify(hotItems));
        }

        renderHotItemsManagement();
    }
}

function saveHotItemsSettings() {
    const userStoreId = localStorage.getItem('store_id');
    if (userStoreId) {
        localStorage.setItem(`hotItems_${userStoreId}`, JSON.stringify(hotItems));
    }

    renderHotItems(); // 更新主界面显示
    hideModal(document.getElementById('hotItemsManageModal'));
    alert('Hot items settings saved successfully!');
}

// 添加事件监听器
document.addEventListener('DOMContentLoaded', function () {
    // 初始化收银员名字样式
    const cashierNameDisplay = document.getElementById('cashierNameDisplay');
    const currentShift = localStorage.getItem('cashierShift');

    if (cashierNameDisplay && currentShift) {
        cashierNameDisplay.classList.remove('first-shift-name', 'second-shift-name', 'third-shift-name');
        if (currentShift === '1st Shift') {
            cashierNameDisplay.classList.add('first-shift-name');
        } else if (currentShift === '2nd Shift') {
            cashierNameDisplay.classList.add('second-shift-name');
        } else if (currentShift === '3rd Shift') {
            cashierNameDisplay.classList.add('third-shift-name');
        }
    }

    // 热销商品管理按钮
    const manageHotItemsBtn = document.getElementById('manageHotItemsBtn');
    if (manageHotItemsBtn) {
        manageHotItemsBtn.addEventListener('click', showHotItemsManageModal);
    }

    // 热销商品搜索
    const hotItemsSearch = document.getElementById('hotItemsSearch');
    if (hotItemsSearch) {
        hotItemsSearch.addEventListener('input', renderAvailableProducts);
    }

    // 保存热销商品设置按钮
    const saveHotItemsBtn = document.getElementById('saveHotItemsBtn');
    if (saveHotItemsBtn) {
        saveHotItemsBtn.addEventListener('click', saveHotItemsSettings);
    }

    // 关闭热销商品管理模态框
    const closeHotItemsManageBtn = document.getElementById('closeHotItemsManageBtn');
    if (closeHotItemsManageBtn) {
        closeHotItemsManageBtn.addEventListener('click', () => {
            hideModal(document.getElementById('hotItemsManageModal'));
        });
    }

    // 初始化公告功能
    initializeAnnouncement();
});

// 更新库存输入框的step属性
function updateStockInputStep() {
    const saleUnitInput = document.getElementById('saleUnit');
    const productQuantityInput = document.getElementById('productQuantity');

    if (saleUnitInput && productQuantityInput) {
        if (saleUnitInput.value === 'weight') {
            productQuantityInput.step = '0.001'; // 允许输入三位小数
        } else {
            productQuantityInput.step = '1';
        }
    }
}

// 公告功能
// 初始化公告功能
function initializeAnnouncement() {
    console.log("初始化公告功能");

    // 获取DOM元素
    announcementBanner = document.getElementById('announcementBanner');
    announcementScrollingText = document.getElementById('announcementScrollingText');

    if (!announcementBanner || !announcementScrollingText) {
        console.warn("公告元素未找到");
        return;
    }

    // 加载当前公告
    loadCurrentAnnouncement();

    // 设置定期检查公告更新（每30秒检查一次）
    setInterval(loadCurrentAnnouncement, 30000);
}

// 加载当前活跃的公告
function loadCurrentAnnouncement() {
    if (!database) {
        console.warn("数据库未初始化，跳过公告加载");
        return;
    }

    database.ref('system/current_announcement').once('value')
        .then(snapshot => {
            const announcementData = snapshot.val();
            console.log("加载公告数据:", announcementData);

            if (announcementData && announcementData.enabled) {
                currentAnnouncement = announcementData;
                showAnnouncement();
            } else {
                currentAnnouncement = null;
                hideAnnouncement();
            }
        })
        .catch(error => {
            console.error("加载公告失败:", error);
            hideAnnouncement();
        });
}

// 显示公告
function showAnnouncement() {
    if (!currentAnnouncement || !announcementBanner || !announcementScrollingText) {
        return;
    }

    console.log("显示公告:", currentAnnouncement.text);

    // 设置公告文本
    announcementScrollingText.textContent = currentAnnouncement.text || '';

    // 应用样式
    const fontFamily = currentAnnouncement.fontFamily || 'Poppins';
    const fontSize = (currentAnnouncement.fontSize || '14') + 'px';
    const fontWeight = currentAnnouncement.fontWeight || 'normal';
    const textColor = currentAnnouncement.textColor || '#ffffff';

    announcementScrollingText.style.fontFamily = fontFamily;
    announcementScrollingText.style.fontSize = fontSize;
    announcementScrollingText.style.fontWeight = fontWeight;
    announcementScrollingText.style.color = textColor;

    console.log('公告字体设置:', {
        fontFamily: fontFamily,
        fontSize: fontSize,
        fontWeight: fontWeight,
        textColor: textColor
    });

    // 移除所有动画类
    announcementBanner.classList.remove('gradient-wave', 'alert-pulse', 'neon-glow', 'rainbow-shift',
        'emergency-flash', 'ocean-wave', 'sunset-glow', 'matrix-green');

    // 设置背景颜色或动画
    const backgroundAnimation = currentAnnouncement.backgroundAnimation || 'none';
    if (backgroundAnimation && backgroundAnimation !== 'none') {
        // 应用动画背景
        announcementBanner.classList.add(backgroundAnimation);
        // 清除内联背景色，让CSS动画生效
        announcementBanner.style.background = '';
        console.log('公告应用背景动画:', backgroundAnimation);
    } else {
        // 使用纯色背景
        announcementBanner.style.background = currentAnnouncement.backgroundColor || '#2196F3';
        console.log('公告应用纯色背景:', currentAnnouncement.backgroundColor || '#2196F3');
    }

    // 设置滚动速度
    const speed = currentAnnouncement.speed || 'normal';
    announcementScrollingText.classList.remove('slow', 'normal', 'fast');
    announcementScrollingText.classList.add(speed);

    // 显示公告横幅
    announcementBanner.classList.remove('hidden');

    // 等待DOM更新后再调整布局
    setTimeout(() => {
        adjustLayoutForAnnouncement(true);
    }, 10);
}

// 隐藏公告
function hideAnnouncement() {
    if (!announcementBanner) {
        return;
    }

    console.log("隐藏公告");

    // 隐藏公告横幅
    announcementBanner.classList.add('hidden');

    // 恢复页面布局
    adjustLayoutForAnnouncement(false);
}

// 调整页面布局以适应公告横幅
function adjustLayoutForAnnouncement(showingAnnouncement) {
    const body = document.body;

    if (!body) {
        return;
    }

    if (showingAnnouncement) {
        // 为固定定位的公告横幅留出空间 - 计算实际高度
        const bannerHeight = announcementBanner ? announcementBanner.offsetHeight : 36;
        body.style.paddingTop = bannerHeight + 'px';
    } else {
        // 恢复原始布局
        body.style.paddingTop = '0';
    }
}

// 手动刷新公告（可以在其他地方调用）
function refreshAnnouncement() {
    loadCurrentAnnouncement();
}

// 加载 Stock History View 的进货记录
function loadStockHistoryView() {
    if (!stockHistoryTableBody || !stockHistoryDatePicker) {
        console.error('Stock History DOM elements not found');
        return;
    }

    // 显示加载状态
    stockHistoryTableBody.innerHTML = `
        <tr>
            <td colspan="10" style="text-align: center; padding: 20px;">
                <div class="loading"><i class="material-icons">hourglass_empty</i> Loading stock receipts...</div>
            </td>
        </tr>
    `;

    // 获取选定的日期，如果没有选择则使用今天
    const selectedDate = stockHistoryDatePicker.value || getCurrentDate();
    const userStoreId = localStorage.getItem('store_id');

    if (!userStoreId) {
        console.error('Store ID not found');
        stockHistoryTableBody.innerHTML = `
            <tr>
                <td colspan="10" style="text-align: center; padding: 20px; color: #e74c3c;">
                    <i class="material-icons">error</i> Store ID not found
                </td>
            </tr>
        `;
        return;
    }

    // 更新标题
    if (stockHistoryTitle) {
        const dateObj = new Date(selectedDate);
        const formattedDate = dateObj.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
        stockHistoryTitle.textContent = `Stock Receipts - ${formattedDate}`;
    }

    // 加载所有产品的库存历史
    database.ref(`stock_history/${userStoreId}`).once('value')
        .then(snapshot => {
            const allStockHistory = snapshot.val() || {};
            const selectedDateRecords = [];

            // 遍历所有产品的历史记录
            Object.keys(allStockHistory).forEach(productId => {
                const productHistory = allStockHistory[productId];
                if (!productHistory) return;

                // 遍历该产品的所有历史记录
                Object.keys(productHistory).forEach(historyId => {
                    const record = productHistory[historyId];
                    if (!record || !record.timestamp) return;

                    // 提取日期部分（格式：YYYY-MM-DD HH:MM:SS）
                    const recordDate = record.timestamp.split(' ')[0];

                    // 显示指定日期的所有记录（包括进货和消耗）
                    if (recordDate === selectedDate) {
                        selectedDateRecords.push({
                            productId,
                            ...record
                        });
                    }
                });
            });

            // 按时间排序，最新的在前
            selectedDateRecords.sort((a, b) => {
                return new Date(b.timestamp) - new Date(a.timestamp);
            });

            // 更新统计信息
            updateStockHistorySummary(selectedDateRecords);

            // 显示记录
            if (selectedDateRecords.length === 0) {
                stockHistoryTableBody.innerHTML = `
                    <tr>
                        <td colspan="10" style="text-align: center; padding: 20px;">
                            <div class="no-data"><i class="material-icons">info</i> No stock receipts found for this date</div>
                        </td>
                    </tr>
                `;
                return;
            }

            // 生成表格内容
            let tableHTML = '';
            selectedDateRecords.forEach(record => {
                const product = products[record.productId] || {};
                const productName = product.name || record.productId;
                const category = product.category || '-';

                // 格式化时间（只显示时间部分）
                const timePart = record.timestamp.split(' ')[1] || record.timestamp;

                // 根据 operation 判断是增加还是减少库存
                const operation = record.operation || 'add';
                const quantity = record.quantity || 0;
                let displayQuantity;
                let quantityColor;

                if (operation === 'subtract') {
                    // 减少库存，显示负数，红色
                    displayQuantity = `-${quantity}`;
                    quantityColor = '#f44336'; // 红色
                } else {
                    // 增加库存，显示正数，绿色
                    displayQuantity = `+${quantity}`;
                    quantityColor = '#4caf50'; // 绿色
                }

                tableHTML += `
                    <tr>
                        <td>${timePart}</td>
                        <td>${record.productId}</td>
                        <td>${productName}</td>
                        <td>${category}</td>
                        <td style="text-align: center; color: ${quantityColor}; font-weight: 600;">${displayQuantity}</td>
                        <td style="text-align: center;">${record.previous_stock || 0}</td>
                        <td style="text-align: center; font-weight: 600;">${record.new_stock || 0}</td>
                        <td>${record.reason || '-'}</td>
                        <td>${record.cashier || '-'}</td>
                        <td>${record.notes || '-'}</td>
                    </tr>
                `;
            });

            stockHistoryTableBody.innerHTML = tableHTML;
        })
        .catch(error => {
            console.error('Failed to load stock history:', error);
            stockHistoryTableBody.innerHTML = `
                <tr>
                    <td colspan="10" style="text-align: center; padding: 20px; color: #e74c3c;">
                        <i class="material-icons">error</i> Failed to load stock history data
                    </td>
                </tr>
            `;
        });
}

// 更新 Stock History 统计信息
function updateStockHistorySummary(records) {
    if (!records || records.length === 0) {
        if (totalItemsReceived) totalItemsReceived.textContent = '0';
        if (totalQuantityReceived) totalQuantityReceived.textContent = '0';
        if (lastReceiptTime) lastReceiptTime.textContent = '-';
        return;
    }

    // 只统计增加库存的记录（进货记录）
    const receiptRecords = records.filter(r => {
        const operation = r.operation || 'add';
        return operation !== 'subtract';
    });

    // 计算不同产品的数量（只统计进货记录）
    const uniqueProducts = new Set(receiptRecords.map(r => r.productId));
    if (totalItemsReceived) {
        totalItemsReceived.textContent = uniqueProducts.size;
    }

    // 计算总数量（只统计进货记录）
    const totalQuantity = receiptRecords.reduce((sum, r) => sum + (r.quantity || 0), 0);
    if (totalQuantityReceived) {
        totalQuantityReceived.textContent = totalQuantity;
    }

    // 获取最后进货时间（只统计进货记录）
    if (receiptRecords.length > 0 && lastReceiptTime) {
        const lastRecord = receiptRecords[0]; // 已经按时间排序，第一个就是最新的
        const timePart = lastRecord.timestamp.split(' ')[1] || lastRecord.timestamp;
        lastReceiptTime.textContent = timePart;
    } else if (lastReceiptTime) {
        lastReceiptTime.textContent = '-';
    }
}

// 加载待处理转移请求
function loadPendingTransfers() {
    const userStoreId = localStorage.getItem('store_id');

    if (!pendingTransfersTableBody) {
        return;
    }

    // 显示加载状态
    pendingTransfersTableBody.innerHTML = `
        <tr>
            <td colspan="9" style="text-align: center; padding: 20px;">
                <div class="loading"><i class="material-icons">hourglass_empty</i> Loading pending transfers...</div>
            </td>
        </tr>
    `;

    // 从数据库加载待处理转移请求
    database.ref(`pending_transfers/${userStoreId}`)
        .orderByChild('timestamp')
        .once('value')
        .then(snapshot => {
            const transfers = snapshot.val() || {};
            const transferList = Object.values(transfers).filter(t => t.status === 'pending');

            if (transferList.length === 0) {
                pendingTransfersTableBody.innerHTML = `
                    <tr>
                        <td colspan="9" style="text-align: center; padding: 20px;">
                            <div class="no-data"><i class="material-icons">info</i> No pending transfer requests</div>
                        </td>
                    </tr>
                `;
                return;
            }

            // 按时间倒序排列（最新的在前）
            transferList.sort((a, b) => {
                return new Date(b.timestamp) - new Date(a.timestamp);
            });

            // 渲染表格
            let tableHTML = '';
            transferList.forEach(transfer => {
                const timePart = transfer.timestamp; // Updated to include date
                const quantityDisplay = transfer.saleUnit === 'weight'
                    ? parseFloat(transfer.quantity).toFixed(3)
                    : transfer.quantity;

                tableHTML += `
                    <tr>
                        <td>${timePart}</td>
                        <td>${transfer.sourceStoreName || transfer.sourceStoreId}</td>
                        <td>${transfer.productId}</td>
                        <td>${transfer.productName}</td>
                        <td>${transfer.productCategory || '-'}</td>
                        <td>${quantityDisplay} ${transfer.saleUnit === 'weight' ? 'kg' : 'pcs'}</td>
                        <td>${transfer.reason || '-'}</td>
                        <td>${transfer.notes || '-'}</td>
                        <td>
                            <button class="btn-confirm-transfer" onclick="confirmTransferRequest('${transfer.id}', '${transfer.sourceStoreId}', '${transfer.targetStoreId}', '${transfer.productId}', ${transfer.quantity}, '${transfer.saleUnit}', '${transfer.productName.replace(/'/g, "\\'")}', ${transfer.productPrice}, '${transfer.productCategory || ''}')" title="Confirm Transfer">
                                <i class="material-icons">check_circle</i> OK
                            </button>
                            <button class="btn-reject-transfer" onclick="rejectTransferRequest('${transfer.id}')" title="Reject Transfer">
                                <i class="material-icons">cancel</i> Reject
                            </button>
                        </td>
                    </tr>
                `;
            });

            pendingTransfersTableBody.innerHTML = tableHTML;
        })
        .catch(error => {
            console.error('Failed to load pending transfers:', error);
            pendingTransfersTableBody.innerHTML = `
                <tr>
                    <td colspan="9" style="text-align: center; padding: 20px; color: #e74c3c;">
                        <i class="material-icons">error</i> Failed to load pending transfers
                    </td>
                </tr>
            `;
        });
}

// 确认转移请求
function confirmTransferRequest(transferId, sourceStoreId, targetStoreId, productId, quantity, saleUnit, productName, productPrice, productCategory) {
    if (!confirm('Are you sure you want to confirm this transfer request? This will update the stock.')) {
        return;
    }

    const userStoreId = localStorage.getItem('store_id');

    // 获取源店铺的产品信息
    database.ref(`store_products/${sourceStoreId}/${productId}`).once('value')
        .then(sourceSnapshot => {
            const sourceProduct = sourceSnapshot.val();
            if (!sourceProduct) {
                alert('Source product not found. The transfer request may be invalid.');
                return;
            }

            const sourceCurrentStock = sourceProduct.stock !== undefined ? sourceProduct.stock : (sourceProduct.quantity || 0);

            // 检查源店铺是否有足够的库存
            if (sourceCurrentStock < quantity) {
                alert(`Insufficient stock at source store. Available: ${sourceCurrentStock}, Requested: ${quantity}`);
                return;
            }

            // 计算新的库存
            let sourceNewStock;
            if (saleUnit === 'weight') {
                sourceNewStock = parseFloat(Number(Math.max(0, sourceCurrentStock - quantity)).toFixed(3));
            } else {
                sourceNewStock = Math.max(0, sourceCurrentStock - quantity);
            }

            // 获取目标店铺的当前库存
            return database.ref(`store_products/${targetStoreId}/${productId}`).once('value')
                .then(targetSnapshot => {
                    const targetProduct = targetSnapshot.val() || {};
                    const targetCurrentStock = targetProduct.stock !== undefined ? targetProduct.stock : (targetProduct.quantity || 0);
                    let targetNewStock;

                    // 增加目标店铺的库存
                    if (saleUnit === 'weight') {
                        targetNewStock = parseFloat(Number(targetCurrentStock + quantity).toFixed(3));
                    } else {
                        targetNewStock = targetCurrentStock + quantity;
                    }

                    // 创建更新对象
                    const updates = {};

                    // 更新源店铺库存
                    updates[`store_products/${sourceStoreId}/${productId}/stock`] = sourceNewStock;
                    updates[`store_products/${sourceStoreId}/${productId}/quantity`] = sourceNewStock;

                    // 更新目标店铺库存
                    updates[`store_products/${targetStoreId}/${productId}/stock`] = targetNewStock;
                    updates[`store_products/${targetStoreId}/${productId}/quantity`] = targetNewStock;

                    // 如果目标店铺没有这个产品，需要创建产品记录
                    if (!targetSnapshot.exists()) {
                        // 确保 price 是数字类型，不是字符串
                        const numericPrice = parseFloat(productPrice) || 0;
                        updates[`store_products/${targetStoreId}/${productId}/name`] = productName;
                        updates[`store_products/${targetStoreId}/${productId}/price`] = numericPrice;
                        updates[`store_products/${targetStoreId}/${productId}/category`] = productCategory || '';
                        updates[`store_products/${targetStoreId}/${productId}/saleUnit`] = saleUnit || 'piece';
                    }

                    // 获取店铺名称用于记录历史
                    return getAllStores()
                        .then(stores => {
                            const targetStoreName = stores[targetStoreId]?.name || targetStoreId;
                            const sourceStoreName = stores[sourceStoreId]?.name || sourceStoreId;

                            // 记录源店铺的库存变更历史
                            const sourceHistoryEntry = {
                                timestamp: getCurrentDateTime(),
                                previous_stock: sourceCurrentStock,
                                new_stock: sourceNewStock,
                                operation: 'subtract',
                                quantity: quantity,
                                reason: `Stock Transfer to ${targetStoreName}`,
                                notes: 'Transfer confirmed by target store',
                                cashier: cashierName || 'Unknown',
                                user_id: JSON.parse(localStorage.getItem('user') || '{}').uid || 'unknown',
                                transfer_to: targetStoreId
                            };

                            const sourceHistoryId = database.ref().child(`stock_history/${sourceStoreId}/${productId}`).push().key;
                            updates[`stock_history/${sourceStoreId}/${productId}/${sourceHistoryId}`] = sourceHistoryEntry;

                            // 记录目标店铺的库存变更历史
                            const targetHistoryEntry = {
                                timestamp: getCurrentDateTime(),
                                previous_stock: targetCurrentStock,
                                new_stock: targetNewStock,
                                operation: 'add',
                                quantity: quantity,
                                reason: `Stock Transfer from ${sourceStoreName}`,
                                notes: 'Transfer confirmed',
                                cashier: cashierName || 'Unknown',
                                user_id: JSON.parse(localStorage.getItem('user') || '{}').uid || 'unknown',
                                transfer_from: sourceStoreId
                            };

                            const targetHistoryId = database.ref().child(`stock_history/${targetStoreId}/${productId}`).push().key;
                            updates[`stock_history/${targetStoreId}/${productId}/${targetHistoryId}`] = targetHistoryEntry;

                            // 更新转移请求状态为已确认
                            updates[`pending_transfers/${targetStoreId}/${transferId}/status`] = 'confirmed';
                            updates[`pending_transfers/${targetStoreId}/${transferId}/confirmedAt`] = getCurrentDateTime();
                            updates[`pending_transfers/${targetStoreId}/${transferId}/confirmedBy`] = JSON.parse(localStorage.getItem('user') || '{}').uid || 'unknown';

                            // 执行批量更新
                            return database.ref().update(updates);
                        });
                });
        })
        .then(() => {
            alert('Transfer request confirmed successfully! Stock has been updated.');
            loadPendingTransfers(); // 重新加载待处理转移请求列表
            loadInventory(); // 重新加载库存
        })
        .catch(error => {
            console.error('Failed to confirm transfer request:', error);
            alert('Failed to confirm transfer request. Please try again.');
        });
}

// 拒绝转移请求
function rejectTransferRequest(transferId) {
    if (!confirm('Are you sure you want to reject this transfer request?')) {
        return;
    }

    const userStoreId = localStorage.getItem('store_id');

    // 更新转移请求状态为已拒绝
    const updates = {};
    updates[`pending_transfers/${userStoreId}/${transferId}/status`] = 'rejected';
    updates[`pending_transfers/${userStoreId}/${transferId}/rejectedAt`] = getCurrentDateTime();
    updates[`pending_transfers/${userStoreId}/${transferId}/rejectedBy`] = JSON.parse(localStorage.getItem('user') || '{}').uid || 'unknown';

    database.ref().update(updates)
        .then(() => {
            alert('Transfer request rejected.');
            loadPendingTransfers(); // 重新加载待处理转移请求列表
        })
        .catch(error => {
            console.error('Failed to reject transfer request:', error);
            alert('Failed to reject transfer request. Please try again.');
        });
}

// 监听待处理转移并更新徽章
let pendingTransfersListenerSetup = false;
function setupPendingTransfersListener() {
    if (pendingTransfersListenerSetup) return;

    const userStoreId = localStorage.getItem('store_id');
    if (!userStoreId) {
        // 如果还未获取到 store_id，稍后重试
        setTimeout(setupPendingTransfersListener, 1000);
        return;
    }

    pendingTransfersListenerSetup = true;

    database.ref(`pending_transfers/${userStoreId}`).on('value', snapshot => {
        const transfers = snapshot.val() || {};
        const pendingCount = Object.values(transfers).filter(t => t.status === 'pending').length;

        const badge = document.getElementById('pendingTransferBadge');
        if (badge) {
            if (pendingCount > 0) {
                badge.textContent = pendingCount;
                badge.style.display = 'inline-block';
                // 添加简单的小动画以吸引注意
                badge.style.transform = 'translateY(-50%) scale(1.2)';
                setTimeout(() => badge.style.transform = 'translateY(-50%) scale(1)', 300);
            } else {
                badge.style.display = 'none';
            }
        }
    });
}

// 暗黑模式主题切换功能
function initDarkMode() {
    const darkModeBtn = document.getElementById('darkModeBtn');
    const darkModeIcon = document.getElementById('darkModeIcon');
    if (!darkModeBtn) return;

    // 从 localStorage 中读取用户的主题偏好设置
    const isDarkMode = localStorage.getItem('darkMode') === 'true';
    
    // 如果之前开启了，直接给 body 加上 class
    if (isDarkMode) {
        document.body.classList.add('dark-mode');
        if(darkModeIcon) darkModeIcon.textContent = 'light_mode';
    }

    darkModeBtn.addEventListener('click', () => {
        // 增加按钮点击震动反馈
        vibrateDevice(40);
        
        // 切换 class 状态
        document.body.classList.toggle('dark-mode');
        const isActive = document.body.classList.contains('dark-mode');
        
        // 改变图标指示
        if (darkModeIcon) {
            darkModeIcon.textContent = isActive ? 'light_mode' : 'dark_mode';
        }
        
        // 存储用户的偏好
        localStorage.setItem('darkMode', isActive);
    });
}

// 在页面加载后启动监听器和主题初始化
// ???????
function initVirtualKeyboard() {
    const virtualKeyboard = document.getElementById('virtualKeyboard');
    const closeKeyboardBtn = document.getElementById('closeKeyboardBtn');
    const kbShrinkBtn = document.getElementById('kbShrinkBtn');
    const kbEnlargeBtn = document.getElementById('kbEnlargeBtn');
    const kbDragHandle = document.querySelector('.kb-drag-handle');
    const searchInput = document.getElementById('productSearch');
    const searchIcon = searchInput ? searchInput.parentElement.querySelector('.material-icons') : null;

    if (!virtualKeyboard || !searchInput) return;

    // Default keyboard states
    let kbScale = 1;
    let isDragging = false;
    let currentX;
    let currentY;
    let initialX;
    let initialY;
    let xOffset = 0;
    let yOffset = 0;

    // 显示键盘
    const showKeyboard = () => {
        virtualKeyboard.style.transition = 'bottom 0.4s cubic-bezier(0.16, 1, 0.3, 1), transform 0.2s, opacity 0.2s';
        virtualKeyboard.classList.add('visible');
    };

    searchInput.addEventListener('click', showKeyboard);
    if(searchIcon) searchIcon.addEventListener('click', showKeyboard);

    // 隐藏键盘
    closeKeyboardBtn.addEventListener('click', () => {
        virtualKeyboard.classList.remove('visible');
        // 可选：隐藏时重置位置
        // xOffset = 0; yOffset = 0; 
        // setTranslate(0, 0, virtualKeyboard);
    });

    // 大小调整
    const updateScale = (delta) => {
        kbScale = Math.max(0.6, Math.min(1.5, kbScale + delta));
        virtualKeyboard.style.transform = `translateX(-50%) translate3d(${xOffset}px, ${yOffset}px, 0) scale(${kbScale})`;
    };

    if(kbShrinkBtn) kbShrinkBtn.addEventListener('click', () => updateScale(-0.1));
    if(kbEnlargeBtn) kbEnlargeBtn.addEventListener('click', () => updateScale(0.1));

    // 拖动逻辑
    if(kbDragHandle) {
        kbDragHandle.addEventListener('mousedown', dragStart);
        kbDragHandle.addEventListener('touchstart', dragStart, { passive: true });
        
        document.addEventListener('mouseup', dragEnd);
        document.addEventListener('touchend', dragEnd);
        
        document.addEventListener('mousemove', drag);
        document.addEventListener('touchmove', drag, { passive: false });
    }

    function dragStart(e) {
        if (e.type === 'touchstart') {
            initialX = e.touches[0].clientX - xOffset;
            initialY = e.touches[0].clientY - yOffset;
        } else {
            initialX = e.clientX - xOffset;
            initialY = e.clientY - yOffset;
        }

        if (e.target === kbDragHandle || kbDragHandle.contains(e.target)) {
            isDragging = true;
            // 拖拽时消除 transition 延迟以保证跟手
            virtualKeyboard.style.transition = 'none';
        }
    }

    function dragEnd(e) {
        initialX = currentX;
        initialY = currentY;
        isDragging = false;
        // 恢复动画
        virtualKeyboard.style.transition = 'transform 0.2s, opacity 0.2s';
    }

    function drag(e) {
        if (isDragging) {
            e.preventDefault();

            if (e.type === 'touchmove') {
                currentX = e.touches[0].clientX - initialX;
                currentY = e.touches[0].clientY - initialY;
            } else {
                currentX = e.clientX - initialX;
                currentY = e.clientY - initialY;
            }

            xOffset = currentX;
            yOffset = currentY;
            setTranslate(currentX, currentY, virtualKeyboard);
        }
    }

    function setTranslate(xPos, yPos, el) {
        el.style.transform = `translateX(-50%) translate3d(${xPos}px, ${yPos}px, 0) scale(${kbScale})`;
    }

    // 键盘按键逻辑
    const kbKeys = virtualKeyboard.querySelectorAll('.kb-key');
    kbKeys.forEach(key => {
        key.addEventListener('click', (e) => {
            vibrateDevice(30);
            e.preventDefault();
            searchInput.parentElement.classList.add('active');

            if (key.id === 'kbBackspace') {
                searchInput.value = searchInput.value.slice(0, -1);
            } else if (key.id === 'kbClear') {
                searchInput.value = '';
            } else {
                const char = key.dataset.key;
                if (char) searchInput.value += char;
            }
            searchInput.dispatchEvent(new Event('input'));
        });
    });
}

document.addEventListener('DOMContentLoaded', function () {
    setupPendingTransfersListener();
    initDarkMode();
    initVirtualKeyboard();
    
    // Add Bulk Stock Transfer listeners
    const stockTransferBtn = document.getElementById('stockTransferBtn');
    const closeStockTransferModalBtn = document.getElementById('closeStockTransferModalBtn');
    const cancelBulkTransferBtn = document.getElementById('cancelBulkTransferBtn');
    const submitBulkTransferBtn = document.getElementById('submitBulkTransferBtn');
    const bulkTransferSearch = document.getElementById('bulkTransferSearch');
    const bulkTransferCategory = document.getElementById('bulkTransferCategory');

    if (stockTransferBtn) {
        stockTransferBtn.addEventListener('click', openBulkTransferModal);
    }
    if (closeStockTransferModalBtn) {
        closeStockTransferModalBtn.addEventListener('click', closeBulkTransferModal);
    }
    if (cancelBulkTransferBtn) {
        cancelBulkTransferBtn.addEventListener('click', closeBulkTransferModal);
    }
    const bulkTransferStoreSelect = document.getElementById('bulkTransferStoreSelect');
    if (bulkTransferStoreSelect) {
        bulkTransferStoreSelect.addEventListener('change', () => {
            renderBulkTransferProducts();
        });
    }
    if (submitBulkTransferBtn) {
        submitBulkTransferBtn.addEventListener('click', submitBulkTransfer);
    }
    if (bulkTransferSearch) {
        bulkTransferSearch.addEventListener('input', filterBulkTransferProducts);
    }
    if (bulkTransferCategory) {
        bulkTransferCategory.addEventListener('change', filterBulkTransferProducts);
    }

    // Add Bulk Transfer Confirmation Modal listeners
    const closeBulkTransferConfirmModalBtn = document.getElementById('closeBulkTransferConfirmModalBtn');
    const cancelBulkTransferConfirmBtn = document.getElementById('cancelBulkTransferConfirmBtn');
    const bulkTransferConfirmModal = document.getElementById('bulkTransferConfirmModal');

    if (closeBulkTransferConfirmModalBtn) {
        closeBulkTransferConfirmModalBtn.addEventListener('click', () => {
            if (bulkTransferConfirmModal) bulkTransferConfirmModal.style.display = 'none';
        });
    }
    if (cancelBulkTransferConfirmBtn) {
        cancelBulkTransferConfirmBtn.addEventListener('click', () => {
            if (bulkTransferConfirmModal) bulkTransferConfirmModal.style.display = 'none';
        });
    }
});

// Bulk Stock Transfer Global Variables
let bulkTransferQuantities = {};

function openBulkTransferModal() {
    const stockTransferModal = document.getElementById('stockTransferModal');
    const transferOwnStoreDisplay = document.getElementById('transferOwnStoreDisplay');
    const bulkTransferStoreSelect = document.getElementById('bulkTransferStoreSelect');
    const bulkTransferCategory = document.getElementById('bulkTransferCategory');
    const bulkTransferSearch = document.getElementById('bulkTransferSearch');

    if (stockTransferModal) {
        stockTransferModal.style.display = 'block';
    }

    bulkTransferQuantities = {}; // Clear quantities on open

    const userStoreId = localStorage.getItem('store_id');
    if (transferOwnStoreDisplay) {
        transferOwnStoreDisplay.innerHTML = `<i class="material-icons" style="font-size: 16px; vertical-align: middle; margin-right: 4px;">store</i>Own Store: ${userStoreId}`;
    }

    getAllStores().then(stores => {
        const sourceStoreName = stores[userStoreId]?.name || userStoreId;
        if (transferOwnStoreDisplay) {
            transferOwnStoreDisplay.innerHTML = `<i class="material-icons" style="font-size: 16px; vertical-align: middle; margin-right: 4px;">store</i>Own Store: <strong>${sourceStoreName}</strong>`;
        }

        if (bulkTransferStoreSelect) {
            bulkTransferStoreSelect.innerHTML = '<option value="">Select target store...</option>';
            Object.entries(stores).forEach(([storeId, store]) => {
                if (storeId !== userStoreId) {
                    const option = document.createElement('option');
                    option.value = storeId;
                    option.textContent = store.name || storeId;
                    bulkTransferStoreSelect.appendChild(option);
                }
            });
        }
    }).catch(error => {
        console.error('Failed to load stores for transfer:', error);
    });

    if (bulkTransferCategory) {
        bulkTransferCategory.innerHTML = '<option value="all">All Categories</option>';
        const cats = [];
        Object.values(products).forEach(p => {
            if (p.category && !cats.includes(p.category)) {
                cats.push(p.category);
                const option = document.createElement('option');
                option.value = p.category;
                option.textContent = p.category;
                bulkTransferCategory.appendChild(option);
            }
        });
    }

    if (bulkTransferSearch) bulkTransferSearch.value = '';
    if (bulkTransferStoreSelect) bulkTransferStoreSelect.value = '';

    renderBulkTransferProducts();
}

function closeBulkTransferModal() {
    const stockTransferModal = document.getElementById('stockTransferModal');
    if (stockTransferModal) {
        stockTransferModal.style.display = 'none';
    }
    bulkTransferQuantities = {};
}

function filterBulkTransferProducts() {
    renderBulkTransferProducts();
}

function renderBulkTransferProducts() {
    const bulkTransferTableBody = document.getElementById('bulkTransferTableBody');
    const bulkTransferSearch = document.getElementById('bulkTransferSearch');
    const bulkTransferCategory = document.getElementById('bulkTransferCategory');
    const bulkTransferStoreSelect = document.getElementById('bulkTransferStoreSelect');

    if (!bulkTransferTableBody) return;

    const targetStoreId = bulkTransferStoreSelect ? bulkTransferStoreSelect.value : '';
    const isStoreSelected = targetStoreId !== '';

    // Enable/Disable submit button based on store selection
    const submitBulkTransferBtn = document.getElementById('submitBulkTransferBtn');
    if (submitBulkTransferBtn) {
        if (!isStoreSelected) {
            submitBulkTransferBtn.disabled = true;
            submitBulkTransferBtn.style.opacity = '0.5';
            submitBulkTransferBtn.style.cursor = 'not-allowed';
            submitBulkTransferBtn.title = 'Please select a target store first';
        } else {
            submitBulkTransferBtn.disabled = false;
            submitBulkTransferBtn.style.opacity = '1';
            submitBulkTransferBtn.style.cursor = 'pointer';
            submitBulkTransferBtn.title = '';
        }
    }

    const searchTerm = bulkTransferSearch ? bulkTransferSearch.value.trim().toLowerCase() : '';
    const selectedCategory = bulkTransferCategory ? bulkTransferCategory.value : 'all';

    bulkTransferTableBody.innerHTML = '';

    const filtered = Object.entries(products).filter(([productId, product]) => {
        if (searchTerm && !product.name.toLowerCase().includes(searchTerm) &&
            !productId.toLowerCase().includes(searchTerm) &&
            !(product.category && product.category.toLowerCase().includes(searchTerm))) {
            return false;
        }
        if (selectedCategory !== 'all' && product.category !== selectedCategory) {
            return false;
        }
        return true;
    });

    if (filtered.length === 0) {
        bulkTransferTableBody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align: center; padding: 20px;">
                    <div class="no-data" style="color: #7f8c8d; display: flex; align-items: center; justify-content: center; gap: 8px;">
                        <i class="material-icons">info</i> No products found
                    </div>
                </td>
            </tr>
        `;
        return;
    }

    filtered.sort((a, b) => a[1].name.localeCompare(b[1].name));

    filtered.forEach(([productId, product]) => {
        const stock = product.stock !== undefined ? product.stock : (product.quantity || 0);
        const qtyValue = bulkTransferQuantities[productId] !== undefined ? bulkTransferQuantities[productId] : '';
        const price = parseFloat(product.price) || 0;
        const isWeight = product.saleUnit === 'weight';
        const displayStock = isWeight ? parseFloat(stock).toFixed(3) : stock;
        const step = isWeight ? '0.001' : '1';
        const unit = isWeight ? 'kg' : 'pcs';

        const disabledAttr = !isStoreSelected ? 'disabled' : '';
        const disabledStyle = !isStoreSelected ? 'opacity: 0.5; cursor: not-allowed; background-color: rgba(0,0,0,0.05);' : '';

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td><code>${productId}</code></td>
            <td><strong>${product.name}</strong></td>
            <td><span class="category-badge" style="background: rgba(155, 89, 182, 0.1); color: #9b59b6; padding: 4px 8px; border-radius: 4px; font-size: 12px; font-weight: 500;">${product.category || '-'}</span></td>
            <td>RM${price.toFixed(2)}</td>
            <td><span style="font-weight: 600; color: ${stock <= 0 ? '#ef4444' : (stock < 5 ? '#f59e0b' : '#10b981')}">${displayStock} ${unit}</span></td>
            <td style="text-align: center;">
                <div style="display: inline-flex; align-items: center; justify-content: center; gap: 8px; width: 100%;">
                    <input type="number" 
                           class="transfer-qty-input" 
                           data-product-id="${productId}" 
                           value="${qtyValue}" 
                           min="0" 
                           step="${step}" 
                           placeholder="0"
                           ${disabledAttr}
                           style="width: 90px; ${disabledStyle}"
                    >
                    <span style="font-size: 13px; color: #7f8c8d; width: 24px; text-align: left; ${!isStoreSelected ? 'opacity: 0.5;' : ''}">${unit}</span>
                </div>
            </td>
        `;

        const input = tr.querySelector('.transfer-qty-input');
        input.addEventListener('input', (e) => {
            const val = e.target.value;
            const parsedVal = parseFloat(val);

            if (val === '' || isNaN(parsedVal) || parsedVal <= 0) {
                delete bulkTransferQuantities[productId];
                input.classList.remove('invalid-qty');
            } else if (parsedVal > stock) {
                bulkTransferQuantities[productId] = parsedVal;
                input.classList.add('invalid-qty');
            } else {
                bulkTransferQuantities[productId] = parsedVal;
                input.classList.remove('invalid-qty');
            }
        });

        bulkTransferTableBody.appendChild(tr);
    });
}

async function submitBulkTransfer() {
    const bulkTransferStoreSelect = document.getElementById('bulkTransferStoreSelect');

    const targetStoreId = bulkTransferStoreSelect ? bulkTransferStoreSelect.value : '';
    const notes = ''; // Notes field removed from UI

    if (!targetStoreId) {
        alert('Please select a store to transfer to');
        return;
    }

    const transferItems = [];
    let hasValidationError = false;

    for (const [productId, qty] of Object.entries(bulkTransferQuantities)) {
        if (qty <= 0) continue;

        const product = products[productId];
        if (!product) continue;

        const stock = product.stock !== undefined ? product.stock : (product.quantity || 0);

        if (qty > stock) {
            alert(`Error: Transfer quantity for "${product.name}" (${qty}) exceeds available stock (${stock}).`);
            hasValidationError = true;
            break;
        }

        transferItems.push({
            productId: productId,
            quantity: qty,
            product: product
        });
    }

    if (hasValidationError) return;

    if (transferItems.length === 0) {
        alert('Please enter a transfer quantity greater than 0 for at least one product.');
        return;
    }

    // Open confirmation checklist instead of simple alert dialog
    showBulkTransferConfirmModal(transferItems, targetStoreId, notes);
}

function showBulkTransferConfirmModal(transferItems, targetStoreId, notes) {
    const bulkTransferConfirmModal = document.getElementById('bulkTransferConfirmModal');
    const confirmTransferFromStore = document.getElementById('confirmTransferFromStore');
    const confirmTransferToStore = document.getElementById('confirmTransferToStore');
    const bulkTransferConfirmTableBody = document.getElementById('bulkTransferConfirmTableBody');
    const confirmBulkTransferFinalBtn = document.getElementById('confirmBulkTransferFinalBtn');

    if (!bulkTransferConfirmModal) return;

    // Show modal
    bulkTransferConfirmModal.style.display = 'block';

    // Populate stores info
    const userStoreId = localStorage.getItem('store_id');
    confirmTransferFromStore.textContent = 'Loading...';
    confirmTransferToStore.textContent = 'Loading...';

    getAllStores().then(stores => {
        const sourceName = stores[userStoreId]?.name || userStoreId;
        const targetName = stores[targetStoreId]?.name || targetStoreId;
        confirmTransferFromStore.textContent = sourceName;
        confirmTransferToStore.textContent = targetName;
    }).catch(err => {
        confirmTransferFromStore.textContent = userStoreId;
        confirmTransferToStore.textContent = targetStoreId;
    });

    // Populate table summary
    if (bulkTransferConfirmTableBody) {
        bulkTransferConfirmTableBody.innerHTML = '';
        transferItems.forEach(item => {
            const isWeight = item.product.saleUnit === 'weight';
            const displayQty = isWeight ? parseFloat(item.quantity).toFixed(3) : item.quantity;
            const unit = isWeight ? 'kg' : 'pcs';

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="padding: 10px; border-bottom: 1px solid rgba(0,0,0,0.05);"><code>${item.productId}</code></td>
                <td style="padding: 10px; border-bottom: 1px solid rgba(0,0,0,0.05);"><strong>${item.product.name}</strong></td>
                <td style="padding: 10px; border-bottom: 1px solid rgba(0,0,0,0.05); text-align: center; font-weight: 600; color: #9b59b6;">${displayQty} ${unit}</td>
            `;
            bulkTransferConfirmTableBody.appendChild(tr);
        });
    }

    // Set up final submit action (re-create to remove old event listeners)
    const newFinalBtn = confirmBulkTransferFinalBtn.cloneNode(true);
    confirmBulkTransferFinalBtn.parentNode.replaceChild(newFinalBtn, confirmBulkTransferFinalBtn);

    newFinalBtn.addEventListener('click', async () => {
        const originalBtnText = newFinalBtn.innerHTML;
        newFinalBtn.disabled = true;
        newFinalBtn.innerHTML = '<i class="material-icons">hourglass_empty</i> Processing...';

        try {
            const stores = await getAllStores();
            const targetStore = stores[targetStoreId];
            const targetStoreName = targetStore ? targetStore.name : targetStoreId;
            const reason = `Bulk Stock Transfer to ${targetStoreName}`;

            const promises = transferItems.map(item => {
                return createPendingTransferRequest(userStoreId, targetStoreId, item.productId, item.quantity, reason, notes, item.product);
            });

            await Promise.all(promises);

            alert(`Successfully created transfer requests for ${transferItems.length} items! The target store will receive a notification.`);
            
            // Close both modals
            bulkTransferConfirmModal.style.display = 'none';
            closeBulkTransferModal();
            loadInventory();
        } catch (error) {
            console.error('Failed to execute bulk transfer:', error);
            alert('Failed to process bulk stock transfer. Please try again.');
        } finally {
            newFinalBtn.disabled = false;
            newFinalBtn.innerHTML = originalBtnText;
        }
    });
}
