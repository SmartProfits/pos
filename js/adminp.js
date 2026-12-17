// adminp.js - iOS Style Mobile Admin Interface

let currentUser = null;
let currentView = 'sales';
let storesData = {};
let productsData = {};
let salesData = {};
let dailySalesData = {};
let selectedDate = null;
let adminpCurrentStore = null; // 当前查看的店铺对象（用于收据显示店铺名/logo）
let currentUserRole = null; // 当前用户角色（sadmin 才能在菜单调整店铺顺序）
let storeOrderDraft = []; // 店铺排序弹窗的工作副本（storeId 数组）

// Timer system variables
let activeTimers = {}; // Stores timestamps: { storeId: timestamp }
let timerInterval = null;

// DOM elements for category filter
let categoryFilter = null;

// Image preloading system for better performance
const imageCache = new Map();
const preloadQueue = [];

// Store image mapping - maps store IDs to images in shop folder
const storeImageMap = {
    'dalam': '../shop/dalam.png',
    'luar': '../shop/luar.png',
    'tawau': '../shop/tawau.png',
    'wisma': '../shop/wisma.png',
    'tom': '../shop/tom.png',
    'mas': '../shop/Mas.png',
    'aa': '../shop/Aa.png',
    'jkl': '../shop/jkl.png',
    'som': '../shop/som.png',
    'left': '../shop/left.png',
    'ktsp': '../shop/ktsp.png',
    'tamoi': '../shop/tamoi.png',
    'nooodles': '../shop/nooodles.png',
    'kopikita': '../shop/kopikita.png',
    'oleoledalamnew': '../shop/ole-ole-dalam-new.png',
    'oleoledalambaru': '../shop/ole-ole-dalam-new.png',
    
    // Fallback options
    'store1': '../shop/dalam.png',
    'store2': '../shop/luar.png',
    'store3': '../shop/tawau.png',
    'store4': '../shop/wisma.png',
    'store5': '../shop/tom.png',
    'store6': '../shop/Mas.png',
    'store7': '../shop/Aa.png',
    'store8': '../shop/jkl.png'
};

// 分批付款归一化（与 admin.js normalizeAdminPaymentSplits 一致）
function adminpNormalizePaymentSplits(raw) {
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

// ===== 银行 logo（读取店铺节点 stores/<id>/paymentLogos/<key> = dataUrl，与 pos/admin 端同一数据源）=====
const adminpBankLogoCache = {}; // key -> dataUrl

function adminpBankLogoKey(name) {
    return String(name || '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

function adminpGetBankLogo(name) {
    const key = adminpBankLogoKey(name);
    return key && adminpBankLogoCache[key] ? adminpBankLogoCache[key] : '';
}

function adminpApplyStoreBankLogos(store) {
    if (!store || typeof store !== 'object') return;
    const map = (store.paymentLogos && typeof store.paymentLogos === 'object') ? store.paymentLogos : null;
    if (!map) return;
    Object.keys(map).forEach(key => {
        const entry = map[key];
        const dataUrl = typeof entry === 'string' ? entry : (entry && entry.dataUrl);
        if (dataUrl) adminpBankLogoCache[key] = dataUrl;
    });
}

// 银行 logo 图片 HTML（有 logo 显示图片，否则回退显示银行名，与 admin.html 一致）
function adminpBankLogoHTML(name) {
    const label = String(name == null ? '' : name).trim();
    if (!label) return '';
    const logo = adminpGetBankLogo(label);
    if (logo) return `<img class="paybreak-bank-logo" src="${logo}" alt="${label.replace(/"/g, '&quot;')}">`;
    const safe = label.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    return safe;
}

// Initialize app
document.addEventListener('DOMContentLoaded', function () {
    console.log('Admin panel initializing...');
    initializeApp();
    setupEventListeners();
    // Start the global timer loop
    startLiveTimer();
    console.log('Admin panel ready!');
});

// Initialize application
function initializeApp() {
    // Check Firebase connection
    if (!firebase || !firebase.auth || !firebase.database) {
        showError('Firebase connection failed. Please check your internet connection and refresh the page.');
        return;
    }

    // Check user authentication status
    firebase.auth().onAuthStateChanged(user => {
        if (user) {
            currentUser = user;
            console.log('User authenticated:', user.email);

            // 首先检查维护状态
            checkMaintenanceStatus().then(maintenanceData => {
                if (maintenanceData.enabled) {
                    // 如果维护模式开启，显示维护页面
                    showMaintenancePage();
                    return;
                }

                // 如果没有维护模式，继续正常流程
                // Initialize selected date
                if (!selectedDate) {
                    selectedDate = getCurrentDate();
                }

                loadUserProfile();
                loadDashboardData();
            }).catch(error => {
                console.error('检查维护状态失败:', error);
                // 如果检查失败，继续正常流程
                if (!selectedDate) {
                    selectedDate = getCurrentDate();
                }
                loadUserProfile();
                loadDashboardData();
            });
        } else {
            console.log('User not authenticated, redirecting to login...');
            // Redirect to login page
            window.location.href = '../index.html';
        }
    });
}

// Setup event listeners
function setupEventListeners() {
    // Bottom navigation
    document.querySelectorAll('.tab-item[data-view]').forEach(item => {
        item.addEventListener('click', function () {
            const view = this.getAttribute('data-view');
            switchView(view);
        });
    });

    // Search functionality
    const searchInput = document.getElementById('productSearch');
    if (searchInput) {
        searchInput.addEventListener('input', filterProducts);
    }

    // Filter tabs
    document.querySelectorAll('.filter-tab').forEach(tab => {
        tab.addEventListener('click', function () {
            document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            filterProducts();
        });
    });

    // Store selector
    const storeSelector = document.getElementById('storeSelector');
    if (storeSelector) {
        storeSelector.addEventListener('change', function () {
            // Repopulate category filter when store changes
            populateCategoryFilter();
            // Then filter products
            filterProducts();
        });
    }

    // Category filter
    categoryFilter = document.getElementById('categoryFilter');
    if (categoryFilter) {
        categoryFilter.addEventListener('change', filterProducts);
    }

    // Date picker
    const datePickerInput = document.getElementById('salesDatePicker');
    if (datePickerInput) {
        // Set default date to today
        const today = getCurrentDate();
        datePickerInput.value = today;
        selectedDate = today;

        // Listen for date changes
        datePickerInput.addEventListener('change', function () {
            selectedDate = this.value;
            updateDateDisplay();
            loadSalesDataForDate(selectedDate);
            hapticFeedback();
        });
    }

    // Sales record detail modal background click
    const salesRecordModal = document.getElementById('salesRecordDetailModal');
    if (salesRecordModal) {
        salesRecordModal.addEventListener('click', (e) => {
            if (e.target === salesRecordModal) {
                closeSalesRecordDetail();
            }
        });
    }

    // Total Sales summary card: toggle Cash / QR / Card breakdown
    const totalSalesCard = document.getElementById('totalSalesSummaryCard');
    if (totalSalesCard) {
        totalSalesCard.addEventListener('click', function () {
            const breakdown = document.getElementById('paymentBreakdown');
            const chevron = document.getElementById('totalSalesChevron');
            if (!breakdown) return;
            const isHidden = breakdown.style.display === 'none';
            breakdown.style.display = isHidden ? 'flex' : 'none';
            if (chevron) chevron.classList.toggle('open', isHidden);
        });
    }
}

// Switch view
function switchView(viewName) {
    // Update navigation state
    document.querySelectorAll('.tab-item').forEach(item => {
        item.classList.remove('active');
    });
    document.querySelector(`[data-view="${viewName}"]`).classList.add('active');

    // Show corresponding view
    document.querySelectorAll('.view').forEach(view => {
        view.classList.remove('active');
    });

    const targetView = document.getElementById(`${viewName}View`);
    if (targetView) {
        targetView.classList.add('active');
        currentView = viewName;

        // Update navigation title
        const navTitle = document.getElementById('navTitle');
        const navSubtitle = document.getElementById('navSubtitle');

        if (viewName === 'sales') {
            navTitle.innerHTML = 'Sales';
            navSubtitle.textContent = "Today's Performance";
            loadRealSalesData();
        } else if (viewName === 'stock') {
            navTitle.innerHTML = 'Stock';
            navSubtitle.textContent = 'Inventory Management';
            loadStockData();
        }
    }
}

// Load user profile
async function loadUserProfile() {
    try {
        const userRef = firebase.database().ref(`users/${currentUser.uid}`);
        const snapshot = await userRef.once('value');
        const userData = snapshot.val();

        if (userData) {
            // adminp.html 并没有 adminName / adminRole 元素，必须判空，否则抛错会导致角色判断被跳过
            const nameEl = document.getElementById('adminName');
            const roleEl = document.getElementById('adminRole');
            if (nameEl) nameEl.textContent = userData.name || 'Admin';
            if (roleEl) roleEl.textContent = userData.role || 'Admin';
            currentUserRole = userData.role || null;
            // 与 admin.html 保持一致：sadmin 时给 body 打标记，菜单里的 sadmin-only 设定项才会显示
            if (currentUserRole === 'sadmin') {
                document.body.classList.add('is-sadmin');
            } else {
                document.body.classList.remove('is-sadmin');
            }
        } else {
            currentUserRole = null;
            document.body.classList.remove('is-sadmin');
        }
    } catch (error) {
        console.error('Failed to load user profile:', error);
        currentUserRole = null;
        document.body.classList.remove('is-sadmin');
    }
}

// Load dashboard data
async function loadDashboardData() {
    try {
        showLoading('Loading dashboard data...');

        // Initialize selected date if not set
        if (!selectedDate) {
            selectedDate = getCurrentDate();
            const datePickerInput = document.getElementById('salesDatePicker');
            if (datePickerInput) {
                datePickerInput.value = selectedDate;
            }
        }

        await Promise.all([
            loadStores(),
            loadProducts(),
            loadRealSalesData()
        ]);

        updateDashboardStats();
        updateDateDisplay();
        hideLoading();
    } catch (error) {
        console.error('Failed to load dashboard data:', error);
        hideLoading();
        showError('Failed to load dashboard data. Please refresh the page.');
    }

    // Initialize the Flights API system independently so it never gets blocked by other failures
    initFlightsSystem();
}

// Load stores data
async function loadStores() {
    try {
        const storesRef = firebase.database().ref('stores');
        const snapshot = await storesRef.once('value');
        storesData = snapshot.val() || {};
        console.log('Loaded stores data:', storesData);
        renderStoreCards();
        populateStoreSelector();
    } catch (error) {
        console.error('Failed to load stores data:', error);
    }
}

// Load products data
async function loadProducts() {
    try {
        const productsRef = firebase.database().ref('store_products');
        const snapshot = await productsRef.once('value');
        const storeProducts = snapshot.val() || {};

        // 合并所有店铺的产品数据
        productsData = {};
        Object.entries(storeProducts).forEach(([storeId, storeProductList]) => {
            if (storeProductList) {
                Object.entries(storeProductList).forEach(([productId, product]) => {
                    // 使用 storeId + productId 作为唯一键，避免产品ID冲突
                    const uniqueKey = `${storeId}_${productId}`;
                    productsData[uniqueKey] = {
                        ...product,
                        id: productId,
                        unique_id: uniqueKey,
                        store_id: storeId
                    };
                });
            }
        });

        console.log('Loaded products data:', productsData);
        console.log('Total products loaded:', Object.keys(productsData).length);

        // Populate category filter after loading products
        populateCategoryFilter();
    } catch (error) {
        console.error('Failed to load products data:', error);
    }
}

// Update date display in navigation
function updateDateDisplay() {
    const navSubtitle = document.getElementById('navSubtitle');
    if (selectedDate) {
        const dateObj = new Date(selectedDate);
        const today = getCurrentDate();

        if (selectedDate === today) {
            navSubtitle.textContent = "Today's Performance";
        } else {
            const options = { year: 'numeric', month: 'long', day: 'numeric' };
            navSubtitle.textContent = dateObj.toLocaleDateString('en-US', options);
        }
    }
}

// Load sales data for specific date
async function loadSalesDataForDate(date) {
    try {
        showLoading(`Loading sales data for ${date}...`);

        console.log('Loading sales data for date:', date);

        // Load daily sales summary for all stores
        const dailySalesRef = firebase.database().ref('daily_sales');
        const dailySalesSnapshot = await dailySalesRef.once('value');
        dailySalesData = dailySalesSnapshot.val() || {};

        console.log('Loaded daily sales data:', dailySalesData);

        if (currentView === 'sales') {
            updateDashboardStatsForDate(date);
            renderStoreCardsForDate(date);
            loadStoreCompare(date);
            loadIceCreamSales(date);
        }

        hideLoading();
    } catch (error) {
        console.error('Failed to load sales data for date:', error);
        hideLoading();
        showError('Failed to load sales data. Please try again.');
    }
}

// Load real sales data from Firebase
async function loadRealSalesData() {
    const dateToLoad = selectedDate || getCurrentDate();
    await loadSalesDataForDate(dateToLoad);
}

// Load sales data (kept for compatibility)
async function loadSalesData() {
    await loadRealSalesData();
}

// Get current date in YYYY-MM-DD format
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

// Update dashboard statistics with real data for specific date
function updateDashboardStatsForDate(date) {
    let totalRevenue = 0;
    let totalTransactions = 0;
    let activeStores = 0;

    console.log('Updating dashboard stats for date:', date);
    console.log('Available daily sales data:', dailySalesData);

    const datePath = getDatePathFromString(date);

    // Calculate statistics for the selected date
    Object.keys(dailySalesData).forEach(storeId => {
        const storeData = dailySalesData[storeId];
        // 使用新的分层路径访问数据
        if (storeData && storeData[datePath.year] &&
            storeData[datePath.year][datePath.month] &&
            storeData[datePath.year][datePath.month][datePath.day]) {
            const dateSales = storeData[datePath.year][datePath.month][datePath.day];
            const storeTotalSales = parseFloat(dateSales.total_sales || 0);
            const storeTransactions = parseInt(dateSales.transaction_count || 0);

            if (storeTotalSales > 0) {
                totalRevenue += storeTotalSales;
                totalTransactions += storeTransactions;
                activeStores++;
            }

            console.log(`Store ${storeId} - Sales: RM ${storeTotalSales}, Transactions: ${storeTransactions}`);
        }
    });

    // Calculate growth rate (compare with previous day)
    const previousDate = getPreviousDate(date);
    const previousDatePath = getDatePathFromString(previousDate);
    let previousRevenue = 0;

    Object.keys(dailySalesData).forEach(storeId => {
        const storeData = dailySalesData[storeId];
        if (storeData && storeData[previousDatePath.year] &&
            storeData[previousDatePath.year][previousDatePath.month] &&
            storeData[previousDatePath.year][previousDatePath.month][previousDatePath.day]) {
            previousRevenue += parseFloat(storeData[previousDatePath.year][previousDatePath.month][previousDatePath.day].total_sales || 0);
        }
    });

    const growthRate = previousRevenue > 0 ?
        ((totalRevenue - previousRevenue) / previousRevenue * 100) : 0;

    console.log('Dashboard stats:', {
        totalRevenue,
        totalTransactions,
        activeStores,
        growthRate,
        previousRevenue
    });

    // Update display with animation
    animateValue('totalRevenue', totalRevenue, 'RM ');
    animateValue('totalSales', totalTransactions, '');
    animateValue('activeStores', activeStores, '');
    animateValue('growthRate', growthRate, '', '%');
}

// Update dashboard statistics with real data (for today)
function updateDashboardStats() {
    const today = getCurrentDate();
    updateDashboardStatsForDate(today);
}

// Load top 3 products by qty and by revenue for the given date across all stores
async function loadTopProductsStats(date) {
    const qtyEl = document.getElementById('top3QtyList');
    const revEl = document.getElementById('top3RevenueList');
    if (!qtyEl || !revEl) return;

    qtyEl.innerHTML = '<div class="top3-empty">Loading...</div>';
    revEl.innerHTML = '<div class="top3-empty">Loading...</div>';

    try {
        const datePath = getDatePathFromString(date);
        const storeIds = Object.keys(storesData);

        // Fetch all stores' sales in parallel
        const results = await Promise.all(
            storeIds.map(storeId =>
                firebase.database()
                    .ref(`sales/${storeId}/${datePath.path}`)
                    .once('value')
                    .then(snap => snap.val() || {})
                    .catch(() => ({}))
            )
        );

        // Aggregate products
        const qtyMap = {};   // productName -> total quantity
        const revMap = {};   // productName -> total revenue (RM)

        results.forEach(storeSales => {
            Object.values(storeSales).forEach(sale => {
                if (!sale || !sale.items) return;
                sale.items.forEach(item => {
                    const name = (item.name || item.productName || item.product_name || 'Unknown').trim();
                    const qty = parseInt(item.quantity || item.qty || 1);
                    const price = parseFloat(item.price || item.unit_price || 0);
                    const subtotal = parseFloat(item.subtotal || item.total || (price * qty) || 0);

                    if (!qtyMap[name]) qtyMap[name] = 0;
                    if (!revMap[name]) revMap[name] = 0;
                    qtyMap[name] += qty;
                    revMap[name] += subtotal || (price * qty);
                });
            });
        });

        // Build top 3
        const rankClasses = ['r1', 'r2', 'r3'];

        // --- Top 3 by Quantity ---
        const topQty = Object.entries(qtyMap)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3);

        if (topQty.length === 0) {
            qtyEl.innerHTML = '<div class="top3-empty">暂无数据</div>';
        } else {
            qtyEl.innerHTML = topQty.map(([name, qty], i) => `
                <div class="top3-item">
                    <span class="top3-rank ${rankClasses[i]}">${i + 1}</span>
                    <span class="top3-name" title="${name}">${name}</span>
                    <span class="top3-val">${qty} 件</span>
                </div>
            `).join('');
        }

        // --- Top 3 by Revenue ---
        const topRev = Object.entries(revMap)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3);

        if (topRev.length === 0) {
            revEl.innerHTML = '<div class="top3-empty">暂无数据</div>';
        } else {
            revEl.innerHTML = topRev.map(([name, rev], i) => `
                <div class="top3-item">
                    <span class="top3-rank ${rankClasses[i]}">${i + 1}</span>
                    <span class="top3-name" title="${name}">${name}</span>
                    <span class="top3-val" style="color:#34C759;">RM ${rev.toFixed(2)}</span>
                </div>
            `).join('');
        }

    } catch (err) {
        console.error('Failed to load top products stats:', err);
        qtyEl.innerHTML = '<div class="top3-empty">加载失败</div>';
        revEl.innerHTML = '<div class="top3-empty">加载失败</div>';
    }
}

// Get yesterday's date
function getYesterdayDate() {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const year = yesterday.getFullYear();
    const month = String(yesterday.getMonth() + 1).padStart(2, '0');
    const day = String(yesterday.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// Get previous date from given date
function getPreviousDate(dateString) {
    const date = new Date(dateString);
    date.setDate(date.getDate() - 1);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

// Animate value changes
function animateValue(elementId, targetValue, prefix = '', suffix = '') {
    const element = document.getElementById(elementId);
    if (!element) return;

    const startValue = 0;
    const duration = 1500;
    const startTime = performance.now();

    function update(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);

        // Use easing function for smooth animation
        const easeProgress = 1 - Math.pow(1 - progress, 3);
        const currentValue = startValue + (targetValue - startValue) * easeProgress;

        if (elementId === 'totalRevenue') {
            element.textContent = `${prefix}${currentValue.toFixed(2)}${suffix}`;
        } else if (elementId === 'growthRate') {
            const sign = currentValue >= 0 ? '+' : '';
            element.textContent = `${sign}${currentValue.toFixed(1)}${suffix}`;
        } else {
            element.textContent = `${prefix}${Math.round(currentValue)}${suffix}`;
        }

        if (progress < 1) {
            requestAnimationFrame(update);
        }
    }

    requestAnimationFrame(update);
}

// Get store image
function getStoreImage(storeId, storeName) {
    // First try to match by store ID (lowercase)
    const lowerStoreId = storeId ? storeId.toLowerCase() : '';
    if (storeImageMap[lowerStoreId]) {
        return storeImageMap[lowerStoreId];
    }

    // Then try to match by store name (lowercase)
    const lowerStoreName = storeName ? storeName.toLowerCase().replace(/\s+/g, '') : '';
    if (storeImageMap[lowerStoreName]) {
        return storeImageMap[lowerStoreName];
    }

    // 规范化名称匹配：去掉所有非字母数字字符（空格/连字符/括号等），
    // 兼容 "Ole-Ole Dalam (New)" / "Ole Ole Dalam Baru" 等写法
    const normalizedName = storeName ? storeName.toLowerCase().replace(/[^a-z0-9]/g, '') : '';
    if (normalizedName && storeImageMap[normalizedName]) {
        return storeImageMap[normalizedName];
    }

    // Try partial matches for common store names
    const availableImages = Object.keys(storeImageMap);
    for (let imageKey of availableImages) {
        if (lowerStoreName.includes(imageKey) || lowerStoreId.includes(imageKey)) {
            return storeImageMap[imageKey];
        }
    }

    // Default fallback
    return '../icons/pos.png';
}

// Product image functions are now loaded from js/product-image-map.js

// ====== REAL TIME TIMER LOGIC ======

/**
 * Starts the global interval to update all active counters every second.
 */
function startLiveTimer() {
    if (timerInterval) clearInterval(timerInterval);

    // Update immediately, then every second
    updateAllTimers();
    timerInterval = setInterval(updateAllTimers, 1000);
}

/**
 * Iterates through all known store timestamps and updates their DOM elements.
 */
function updateAllTimers() {
    const now = new Date();

    Object.keys(activeTimers).forEach(storeId => {
        const timestamp = activeTimers[storeId];
        const el = document.getElementById(`last-sale-time-${storeId}`);

        if (el && timestamp) {
            const diffInSeconds = Math.floor((now - new Date(timestamp)) / 1000);

            // Format time string
            let timeString = '';
            let color = '';

            if (diffInSeconds < 60) {
                timeString = `${diffInSeconds}s `;
                color = '#34C759'; // Bright Green (Active)
            } else {
                const minutes = Math.floor(diffInSeconds / 60);
                const seconds = diffInSeconds % 60;

                if (minutes < 60) {
                    timeString = `${minutes}m ${seconds}s `;
                    color = '#34C759'; // Green (Active)
                } else {
                    const hours = Math.floor(minutes / 60);
                    const remainingMinutes = minutes % 60;

                    if (hours < 24) {
                        timeString = `${hours}h ${remainingMinutes}m ${seconds}s `;
                        // Logic for color based on inactivity
                        if (hours >= 3) {
                            color = '#FF3B30'; // Grey (Inactive)
                        } else {
                            color = '#FF9500'; // Orange (Idle)
                        }
                    } else {
                        // Over 24 hours, show date instead of seconds
                        const dateObj = new Date(timestamp);
                        timeString = dateObj.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
                        color = '#8E8E93';
                    }
                }
            }

            el.textContent = timeString;
            el.style.color = color;
            // Use tabular-nums to prevent jitter when numbers change width
            el.style.fontVariantNumeric = 'tabular-nums';
            el.style.fontWeight = '600';
        }
    });
}

/**
 * Fetches the most recent sale for a specific store and date,
 * then updates the global timer registry.
 */
function updateLastSaleTime(storeId, date) {
    const datePath = getDatePathFromString(date);
    const labelId = `last-sale-time-${storeId}`;
    const el = document.getElementById(labelId);

    if (!el) return;

    // Use firebase limitToLast to fetch only the most recent transaction
    firebase.database().ref(`sales/${storeId}/${datePath.path}`)
        .orderByChild('timestamp')
        .limitToLast(1)
        .once('value')
        .then(snapshot => {
            if (snapshot.exists()) {
                const data = snapshot.val();
                const key = Object.keys(data)[0];
                const sale = data[key];

                if (sale && sale.timestamp) {
                    // STORE THE TIMESTAMP IN GLOBAL OBJECT
                    activeTimers[storeId] = sale.timestamp;

                    // Trigger immediate update for this specific element so user doesn't wait 1s
                    // We don't call updateAllTimers here to save performance, just let the interval handle it next tick
                    // But we can manually set text for instant feedback
                    el.textContent = 'Calculating...';
                } else {
                    delete activeTimers[storeId]; // Remove if no data
                    el.textContent = 'No Sales';
                    el.style.color = '#8E8E93';
                }
            } else {
                delete activeTimers[storeId]; // Remove if no data
                el.textContent = 'No Sales';
                el.style.color = '#8E8E93';
            }
        })
        .catch(err => {
            console.error(`Error fetching last sale for ${storeId}:`, err);
            el.textContent = 'No Sales';
        });
}

// ===== 店铺显示顺序（仅 sadmin 可通过菜单设定）=====
// 依据 stores/<id>/displayOrder 数值升序排列；未设定或非法值的店铺保持 Firebase 原始顺序、排在已排序店铺之后。
function getSortedStoreEntries() {
    const entries = Object.entries(storesData);
    return entries
        .map(([id, store], index) => ({ id, store, index }))
        .sort((a, b) => {
            const ao = (a.store && Number.isFinite(a.store.displayOrder)) ? a.store.displayOrder : Infinity;
            const bo = (b.store && Number.isFinite(b.store.displayOrder)) ? b.store.displayOrder : Infinity;
            if (ao !== bo) return ao - bo;
            return a.index - b.index; // 稳定排序：相同顺序值/未设定时保持原顺序
        })
        .map(({ id, store }) => [id, store]);
}

// Render store cards for specific date
function renderStoreCardsForDate(date) {
    const storesGrid = document.getElementById('storesGrid');
    if (!storesGrid) return;

    storesGrid.innerHTML = '';

    // Reset timers map when rendering new cards
    activeTimers = {};

    if (Object.keys(storesData).length === 0) {
        storesGrid.innerHTML = '<div class="loading"><div class="spinner"></div>Loading stores data...</div>';
        return;
    }

    getSortedStoreEntries().forEach(([storeId, store]) => {
        const storeRevenue = calculateRealStoreRevenue(storeId, date);
        const storeImage = getStoreImage(storeId, store.name);

        const storeCard = document.createElement('div');
        storeCard.className = 'store-card';
        storeCard.onclick = () => showStoreDetailView(storeId, date);

        storeCard.innerHTML = `
            <div class="store-image">
                <img src="${storeImage}" alt="${store.name}" onerror="this.src='../icons/pos.png'">
            </div>
            <div class="store-info">
                <h3>${store.name}</h3>
                <div class="store-sales">
                    <div class="sales-amount">RM ${storeRevenue.toFixed(2)}</div>
                    <div class="sales-label" id="last-sale-time-${storeId}" style="min-width: 80px; text-align: right;">Checking...</div>
                </div>
            </div>
        `;

        storesGrid.appendChild(storeCard);
    });

    // After rendering HTML, trigger the async fetch for last sale times
    Object.keys(storesData).forEach(storeId => {
        updateLastSaleTime(storeId, date);
    });
}

// Render store cards with real data (for today)
function renderStoreCards() {
    const today = getCurrentDate();
    renderStoreCardsForDate(today);
}

// ===== 店铺显示顺序设定（仅 sadmin，通过右上角菜单进入）=====
// 页面内联的 showToast 在 IIFE 内、未挂到 window，这里直接用 #funToast 显示提示
let soToastTimer = null;
function soToast(msg) {
    const t = document.getElementById('funToast');
    if (!t) return;
    if (soToastTimer) clearTimeout(soToastTimer);
    t.textContent = msg;
    t.classList.add('show');
    soToastTimer = setTimeout(() => t.classList.remove('show'), 1800);
}

function isSadminForAdminp() {
    // firebase-config.js 登录时会把 role 写入 localStorage，作为兜底，防止 users/<uid> 读取失败时菜单项不显示
    const storedRole = (typeof localStorage !== 'undefined') ? localStorage.getItem('role') : null;
    return currentUserRole === 'sadmin' ||
        document.body.classList.contains('is-sadmin') ||
        storedRole === 'sadmin';
}

// 尽早根据 localStorage 的 role 标记 body，让 sadmin-only 菜单项在资料加载完成前就显示
(function applySadminClassFromStorage() {
    try {
        if ((typeof localStorage !== 'undefined') && localStorage.getItem('role') === 'sadmin') {
            document.body.classList.add('is-sadmin');
        }
    } catch (e) {
        /* ignore */
    }
})();

// 打开店铺顺序弹窗：把当前顺序复制成草稿，避免取消时误写
function openStoreOrderModal() {
    if (!isSadminForAdminp()) {
        soToast('⚠️ 仅超级管理员可调整店铺顺序');
        return;
    }
    hapticFeedback();
    storeOrderDraft = getSortedStoreEntries().map(([id]) => id);
    const select = document.getElementById('soStoreSelect');
    if (select) {
        select.innerHTML = storeOrderDraft.map((id, i) => {
            const name = (storesData[id] && storesData[id].name) || id;
            return `<option value="${id}">${i + 1}. ${name}</option>`;
        }).join('');
    }
    renderStoreOrderList();
    const modal = document.getElementById('storeOrderModal');
    if (modal) {
        modal.style.display = 'block';
        document.body.style.overflow = 'hidden';
    }
}

function closeStoreOrderModal() {
    const modal = document.getElementById('storeOrderModal');
    if (modal) modal.style.display = 'none';
    document.body.style.overflow = '';
    storeOrderDraft = [];
}

// 渲染弹窗里的顺序列表（带上下移动按钮）
function renderStoreOrderList() {
    const list = document.getElementById('soOrderList');
    if (!list) return;
    if (!storeOrderDraft.length) {
        list.innerHTML = '<div class="so-empty">No stores available</div>';
        return;
    }
    list.innerHTML = storeOrderDraft.map((id, i) => {
        const store = storesData[id] || {};
        const name = store.name || id;
        return `
            <div class="so-row">
                <div class="so-rank">${i + 1}</div>
                <div class="so-name">${name.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</div>
                <div class="so-controls">
                    <button class="so-btn" onclick="moveStoreOrder('${id}', -1)" ${i === 0 ? 'disabled' : ''} aria-label="Move up">
                        <i class="material-icons">keyboard_arrow_up</i>
                    </button>
                    <button class="so-btn" onclick="moveStoreOrder('${id}', 1)" ${i === storeOrderDraft.length - 1 ? 'disabled' : ''} aria-label="Move down">
                        <i class="material-icons">keyboard_arrow_down</i>
                    </button>
                </div>
            </div>`;
    }).join('');
}

// 在草稿中把某店铺上移/下移一格
function moveStoreOrder(storeId, direction) {
    const from = storeOrderDraft.indexOf(storeId);
    if (from === -1) return;
    const to = from + direction;
    if (to < 0 || to >= storeOrderDraft.length) return;
    const [moved] = storeOrderDraft.splice(from, 1);
    storeOrderDraft.splice(to, 0, moved);
    hapticFeedback();
    renderStoreOrderList();
    // 同步下拉框选中项与被移动店铺，方便连续操作
    const select = document.getElementById('soStoreSelect');
    if (select) select.value = storeId;
}

// 把下拉框中选中的店铺置顶
function moveSelectedStoreToTop() {
    const select = document.getElementById('soStoreSelect');
    if (!select || !select.value) return;
    const id = select.value;
    const from = storeOrderDraft.indexOf(id);
    if (from <= 0) return;
    storeOrderDraft.splice(from, 1);
    storeOrderDraft.unshift(id);
    hapticFeedback();
    renderStoreOrderList();
    select.value = id;
}

// 保存：把草稿顺序写入 stores/<id>/displayOrder
async function saveStoreOrder() {
    if (!isSadminForAdminp()) {
        soToast('⚠️ 仅超级管理员可调整店铺顺序');
        return;
    }
    if (!storeOrderDraft.length) return;
    showLoading('Saving store order...');
    try {
        const updates = {};
        storeOrderDraft.forEach((id, index) => {
            updates[`stores/${id}/displayOrder`] = index;
        });
        await firebase.database().ref().update(updates);
        // 同步本地缓存
        storeOrderDraft.forEach((id, index) => {
            if (storesData[id]) storesData[id].displayOrder = index;
        });
        hideLoading();
        closeStoreOrderModal();
        // 立即刷新当前视图
        const d = selectedDate || getCurrentDate();
        if (currentView === 'sales') renderStoreCardsForDate(d);
        populateStoreSelector();
        soToast('✅ 店铺顺序已保存');
    } catch (error) {
        hideLoading();
        console.error('Failed to save store order:', error);
        soToast('❌ 保存失败，请重试');
    }
}

// ===== 管理员最后在线时间（仅 sadmin 可见，展示在菜单里）=====
// 数据来源：users/<uid>（role=admin/sadmin）+ user_status/<uid>（last_online/state）
let adminLastOnlineCache = null; // 缓存结果，避免每次开菜单都读库

// 把时间戳格式化为本地可读时间，例如 "Dec 12, 20:15"
function formatLastOnline(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    if (isNaN(d.getTime())) return '—';
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${months[d.getMonth()]} ${d.getDate()}, ${hh}:${mm}`;
}

// 相对时间，例如 "3 分钟前" / "2 小时前" / "5 天前"
function formatLastOnlineAgo(ts) {
    if (!ts) return '';
    const diff = Date.now() - ts;
    if (diff < 0) return '刚刚';
    const min = Math.floor(diff / 60000);
    if (min < 1) return '刚刚';
    if (min < 60) return `${min} 分钟前`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr} 小时前`;
    const day = Math.floor(hr / 24);
    if (day < 30) return `${day} 天前`;
    const mo = Math.floor(day / 30);
    return `${mo} 个月前`;
}

// 读取所有 admin/sadmin 的最后在线时间并渲染到菜单
async function loadAdminLastOnline(forceRefresh = false) {
    const container = document.getElementById('smAdminOnlineList');
    if (!container) return;
    if (!isSadminForAdminp()) {
        const row = document.getElementById('smAdminOnlineRow');
        if (row) row.style.display = 'none';
        return;
    }

    // 命中缓存则不重复请求
    if (!forceRefresh && adminLastOnlineCache) {
        renderAdminLastOnline(adminLastOnlineCache);
        return;
    }

    container.innerHTML = '<div class="sm-admin-online-loading">Loading admins...</div>';
    try {
        const usersSnap = await firebase.database().ref('users').once('value');
        const users = usersSnap.val() || {};
        const statusSnap = await firebase.database().ref('user_status').once('value');
        const statuses = statusSnap.val() || {};

        const admins = Object.keys(users)
            .filter(uid => users[uid] && (users[uid].role === 'admin' || users[uid].role === 'sadmin'))
            .map(uid => {
                const u = users[uid];
                const st = statuses[uid] || {};
                return {
                    uid,
                    name: u.name || (u.email ? String(u.email).split('@')[0] : uid),
                    email: u.email || '',
                    role: u.role,
                    state: st.state || 'offline',
                    last_online: st.last_online || null,
                    last_changed: st.last_changed || null
                };
            })
            .sort((a, b) => {
                const ao = a.state === 'online' ? 1 : 0;
                const bo = b.state === 'online' ? 1 : 0;
                if (ao !== bo) return bo - ao;
                return (b.last_online || 0) - (a.last_online || 0);
            });

        adminLastOnlineCache = admins;
        renderAdminLastOnline(admins);
    } catch (error) {
        console.error('Failed to load admin last online:', error);
        container.innerHTML = '<div class="sm-admin-online-loading">Failed to load</div>';
    }
}

// 渲染管理员列表
function renderAdminLastOnline(admins) {
    const container = document.getElementById('smAdminOnlineList');
    if (!container) return;

    if (!admins.length) {
        container.innerHTML = '<div class="sm-admin-online-loading">No admins found</div>';
        return;
    }

    container.innerHTML = admins.map(a => {
        const isOnline = a.state === 'online';
        const name = String(a.name).replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const roleLabel = a.role === 'sadmin' ? 'Super Admin' : 'Admin';
        const timeText = isOnline
            ? 'Online now'
            : formatLastOnline(a.last_online);
        const agoText = isOnline ? '' : formatLastOnlineAgo(a.last_online);
        return `
            <div class="sm-admin-online-item">
                <div class="sm-admin-avatar">${String(name).charAt(0).toUpperCase()}</div>
                <div class="sm-admin-info">
                    <div class="sm-admin-name">
                        ${name}
                        <span class="sm-admin-role">${roleLabel}</span>
                    </div>
                    <div class="sm-admin-time">
                        <span class="sm-admin-dot ${isOnline ? 'online' : 'offline'}"></span>
                        ${timeText}${agoText ? ` · ${agoText}` : ''}
                    </div>
                </div>
            </div>`;
    }).join('');
}

// Calculate real store revenue from Firebase data
function calculateRealStoreRevenue(storeId, date) {
    const datePath = getDatePathFromString(date);
    if (!dailySalesData[storeId] ||
        !dailySalesData[storeId][datePath.year] ||
        !dailySalesData[storeId][datePath.year][datePath.month] ||
        !dailySalesData[storeId][datePath.year][datePath.month][datePath.day]) {
        return 0;
    }

    const storeDailySales = dailySalesData[storeId][datePath.year][datePath.month][datePath.day];
    return parseFloat(storeDailySales.total_sales || 0);
}

// Calculate real store sales count from Firebase data
function calculateRealStoreSales(storeId, date) {
    const datePath = getDatePathFromString(date);
    if (!dailySalesData[storeId] ||
        !dailySalesData[storeId][datePath.year] ||
        !dailySalesData[storeId][datePath.year][datePath.month] ||
        !dailySalesData[storeId][datePath.year][datePath.month][datePath.day]) {
        return 0;
    }

    const storeDailySales = dailySalesData[storeId][datePath.year][datePath.month][datePath.day];
    return parseInt(storeDailySales.transaction_count || 0);
}

// Show store detail modal with real data
async function showStoreDetail(storeId, date = null) {
    hapticFeedback();

    const store = storesData[storeId];
    if (!store) return;

    const modal = document.getElementById('storeDetailModal');
    const storeImage = getStoreImage(storeId, store.name);
    const targetDate = date || selectedDate || getCurrentDate();

    // Get real sales data for this store
    const dateRevenue = calculateRealStoreRevenue(storeId, targetDate);
    const dateTransactions = calculateRealStoreSales(storeId, targetDate);

    // Calculate week's data
    const weekData = await calculateWeekData(storeId);

    // Set store image
    const storeImageElement = document.querySelector('#storeDetailImage img');
    if (storeImageElement) {
        storeImageElement.src = storeImage;
        storeImageElement.onerror = function () {
            this.src = '../icons/pos.png';
        };
    }

    // Update modal content with real data
    document.getElementById('storeDetailName').textContent = store.name;
    document.getElementById('storeDetailAddress').textContent = store.location || 'Location not specified';
    document.getElementById('storeDetailRevenue').textContent = `RM ${dateRevenue.toFixed(2)}`;
    document.getElementById('storeDetailSales').textContent = dateTransactions.toString();
    document.getElementById('storeDetailProducts').textContent = Object.keys(productsData).length.toString();
    document.getElementById('storeDetailOrders').textContent = dateTransactions.toString();

    // Load recent sales for this store
    await renderStoreDetailSales(storeId, targetDate);

    modal.style.display = 'block';
    document.body.style.overflow = 'hidden';
}

// Navigate to store detail view
function showStoreDetailView(storeId, date = null) {
    hapticFeedback();

    const store = storesData[storeId];
    if (!store) return;

    const targetDate = date || selectedDate || getCurrentDate();

    // Hide main nav-bar when entering store detail view
    const navBar = document.querySelector('.nav-bar');
    if (navBar) {
        navBar.style.display = 'none';
    }

    // Switch to store detail view
    document.querySelectorAll('.view').forEach(view => {
        view.classList.remove('active');
    });

    document.getElementById('storeDetailView').classList.add('active');

    // Scroll to top to ensure page starts from the top
    document.getElementById('storeDetailView').scrollTop = 0;

    // Load store detail data
    loadStoreDetailData(storeId, targetDate);
}

// Go back to sales view
function goBackToSales() {
    hapticFeedback();

    // Show main nav-bar when returning to sales view
    const navBar = document.querySelector('.nav-bar');
    if (navBar) {
        navBar.style.display = 'block';
    }

    // Switch back to sales view
    document.querySelectorAll('.view').forEach(view => {
        view.classList.remove('active');
    });

    document.getElementById('salesView').classList.add('active');
}

// Load store detail data
async function loadStoreDetailData(storeId, date) {
    try {
        const store = storesData[storeId];
        if (!store) return;
        adminpCurrentStore = store;

        showLoading('Loading store details...');

        // Get store image
        const storeImage = getStoreImage(storeId, store.name);

        // Update store info
        document.getElementById('storeDetailTitle').textContent = store.name;
        document.getElementById('storeDetailImage').src = storeImage;
        document.getElementById('storeDetailImage').onerror = function () {
            this.src = '../icons/pos.png';
        };
        document.getElementById('storeDetailName').textContent = store.name;
        document.getElementById('storeDetailLocation').textContent = store.location || 'Location not specified';

        // Get sales data for this store and date
        const datePath = getDatePathFromString(date);
        const salesRef = firebase.database().ref(`sales/${storeId}/${datePath.path}`);
        const salesSnapshot = await salesRef.once('value');
        const salesData = salesSnapshot.val() || {};

        // Calculate totals
        let totalSales = 0;
        let transactionCount = 0;

        // Cash / QR / Card breakdown
        const payTotals = { cash: 0, qr: 0, card: 0 };

        Object.values(salesData).forEach(sale => {
            if (sale && sale.total_amount) {
                totalSales += parseFloat(sale.total_amount || 0);
                transactionCount++;
            }
            if (!sale) return;

            const method = sale.paymentMethod || 'cash';
            const addToMethod = (m, amount) => {
                const amt = parseFloat(amount) || 0;
                if (amt <= 0) return;
                if (m === 'qr') {
                    payTotals.qr += amt;
                } else if (m === 'card') {
                    payTotals.card += amt;
                } else {
                    payTotals.cash += amt;
                }
            };

            if (method === 'split') {
                const splits = adminpNormalizePaymentSplits(sale.paymentSplits);
                splits.forEach(s => {
                    addToMethod(s.method || 'cash', s.amount);
                });
                // 兜底：split 但没有 splits 时按 total 计入
                if (!splits.length) {
                    addToMethod('cash', sale.total_amount);
                }
            } else if (method === 'qr' || method === 'card') {
                addToMethod(method, sale.total_amount);
            } else {
                // cash（默认）
                addToMethod('cash', sale.total_amount);
            }
        });

        // Update sales summary
        document.getElementById('storeDetailTotalSales').textContent = `RM ${totalSales.toFixed(2)}`;
        document.getElementById('storeDetailTransactionText').textContent = `${transactionCount} sales transaction`;

        // Render payment breakdown (Cash / QR / Card)
        renderPaymentBreakdown(payTotals);

        // Calculate shift sales
        const shiftSales = calculateShiftSales(salesData);

        const storeShiftCount = (store && store.shiftCount !== undefined) ? parseInt(store.shiftCount) : 2;
        const hasShift3 = (storeShiftCount === 3) || (shiftSales.shift3 > 0) || Object.values(salesData).some(s => s && s.cashierShift && s.cashierShift.includes("3rd Shift"));

        const shiftContainer = document.getElementById('shiftSalesSection');
        const shift2Icon = document.getElementById('shift2Icon');
        const shift2Sales = document.getElementById('shift2Sales');
        const shift3Card = document.getElementById('shift3Card');
        const shift3Sales = document.getElementById('shift3Sales');

        document.getElementById('shift1Sales').textContent = `RM ${shiftSales.shift1.toFixed(2)}`;

        if (hasShift3) {
            if (shiftContainer) shiftContainer.classList.add('three-shifts');
            if (shift2Icon) shift2Icon.textContent = '⛅';
            if (shift2Sales) {
                shift2Sales.textContent = `RM ${shiftSales.shift2.toFixed(2)}`;
                shift2Sales.style.color = '#2563eb';
                shift2Sales.classList.add('three-shift-mode');
            }
            if (shift3Card) shift3Card.style.display = 'block';
            if (shift3Sales) shift3Sales.textContent = `RM ${shiftSales.shift3.toFixed(2)}`;
        } else {
            if (shiftContainer) shiftContainer.classList.remove('three-shifts');
            if (shift2Icon) shift2Icon.textContent = '🌙';
            if (shift2Sales) {
                shift2Sales.textContent = `RM ${shiftSales.shift2.toFixed(2)}`;
                shift2Sales.style.color = '#9706f9';
                shift2Sales.classList.remove('three-shift-mode');
            }
            if (shift3Card) shift3Card.style.display = 'none';
        }

        // Render sales records
        adminpApplyStoreBankLogos(store);
        renderSalesRecords(salesData);

        // 绑定「Sales Records」标题右侧 note 图标 → 打开该店已售 item 清单
        const noteBtn = document.getElementById('storeItemsNoteBtn');
        if (noteBtn) {
            noteBtn.onclick = () => openStoreItemsModal(storeId, date);
        }

        hideLoading();

    } catch (error) {
        console.error('Failed to load store detail data:', error);
        hideLoading();
        showError('Failed to load store details. Please try again.');
    }
}

// Render Cash / QR / Card payment breakdown
function renderPaymentBreakdown(payTotals) {
    const setRow = (valueId, total) => {
        const valueEl = document.getElementById(valueId);
        if (valueEl) valueEl.textContent = `RM ${total.toFixed(2)}`;
    };

    setRow('payBreakCashValue', payTotals.cash);
    setRow('payBreakQRValue', payTotals.qr);
    setRow('payBreakCardValue', payTotals.card);
}

// 生成销售记录里的「支付方式 + 银行 logo」HTML（与 pos/admin 端显示一致）
function adminpPaymentDisplayLabel(sale) {
    if (!sale) return 'Cash';
    const method = sale.paymentMethod || 'cash';

    const methodName = (m) => {
        if (m === 'qr') return 'QR';
        if (m === 'card') return 'Credit Card';
        if (m === 'cash') return 'Cash';
        return '';
    };

    // 银行：有 logo 显示图片，否则显示银行名（无银行则空）
    const bankHTML = (bank) => {
        const b = String(bank == null ? '' : bank).trim();
        if (!b) return '';
        const logoHTML = adminpBankLogoHTML(b);
        return logoHTML.startsWith('<img') ? ` ${logoHTML}` : ` (${logoHTML})`;
    };

    // 分批付款：Cash + QR / Cash + Credit Card（带各自银行）
    if (method === 'split') {
        const splits = adminpNormalizePaymentSplits(sale.paymentSplits);
        const parts = splits.map(s => {
            const name = methodName(s.method);
            if (!name) return '';
            return name + bankHTML(s.bank);
        }).filter(p => p);
        if (parts.length) return parts.join(' <span class="paybreak-plus">+</span> ');
        return sale.paymentMethodLabel || 'Split';
    }

    const name = methodName(method) || 'Cash';
    return name + bankHTML(sale.paymentBank);
}

// Render sales records (new function)
function renderSalesRecords(salesData) {
    const salesList = document.getElementById('salesRecordsList'); // Fixed ID
    if (!salesList) return;

    salesList.innerHTML = '';

    if (Object.keys(salesData).length === 0) {
        salesList.innerHTML = `
            <div style="text-align: center; padding: 40px; color: var(--ios-gray-1);">
                <i class="material-icons" style="font-size: 48px; margin-bottom: 16px;">receipt_long</i>
                <div>No sales records available</div>
                </div>
        `;
        return;
    }

    // Convert to array and sort by timestamp (newest first)
    const salesArray = Object.entries(salesData).map(([saleId, sale]) => ({
        id: saleId,
        ...sale
    })).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    salesArray.forEach(sale => {
        const saleDate = new Date(sale.timestamp);
        const saleTime = saleDate.toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit'
        });
        const saleDateTime = saleDate.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric'
        }) + ' ' + saleTime;

        const recordItem = document.createElement('div');
        recordItem.className = 'sales-record-item';
        recordItem.onclick = () => showSalesRecordDetail(sale);

        recordItem.innerHTML = `
            <div class="record-info">
                <div class="record-details">${saleDateTime}</div>
                <div class="record-cashier">Cashier: ${sale.cashierName || 'Unknown'}</div>
            </div>
            <div class="record-amount-section">
                <div class="record-amount">
                    <div class="record-total">RM ${parseFloat(sale.total_amount || 0).toFixed(2)}</div>
                    <div class="record-time">${adminpPaymentDisplayLabel(sale)}</div>
                </div>
                <i class="material-icons detail-icon">arrow_forward_ios</i>
            </div>
        `;

        salesList.appendChild(recordItem);
    });
}

// Show sales record detail modal
function showSalesRecordDetail(sale) {
    hapticFeedback();

    const modal = document.getElementById('salesRecordDetailModal');
    if (!modal) return;

    // 店铺名（收据头部）
    const storeName = (adminpCurrentStore && adminpCurrentStore.name) || 'Store';
    const storeNameEl = document.getElementById('saleDetailStoreName');
    if (storeNameEl) storeNameEl.textContent = storeName;

    // Format date and time
    const saleDate = new Date(sale.timestamp);

    // 日期：日/月/年
    const datePart = saleDate.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    });

    // 时间：时:分 AM/PM（12 小时制）
    const timePart = saleDate.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });

    const formattedDateTime = `${datePart} ${timePart}`;

    // 基础信息
    document.getElementById('saleDetailBillNumber').textContent = sale.billNumber || 'N/A';
    document.getElementById('saleDetailDateTime').textContent = formattedDateTime;
    document.getElementById('saleDetailCashier').textContent = sale.cashierName || 'Unknown';
    document.getElementById('saleDetailShift').textContent = sale.cashierShift || 'Unknown';

    // 商品列表（收据样式）
    const itemsList = document.getElementById('saleDetailItemsList');
    itemsList.innerHTML = '';

    if (sale.items && Array.isArray(sale.items) && sale.items.length > 0) {
        sale.items.forEach(item => {
            const qty = Number(item.quantity) || 0;
            const price = Number(item.price) || 0;
            const lineTotal = Number(item.subtotal) || (qty * price);

            const itemRow = document.createElement('div');
            itemRow.className = 'receipt-item';

            const name = String(item.name || 'Item').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

            itemRow.innerHTML = `
                <div class="receipt-item-top">
                    <span class="receipt-item-name">${name}</span>
                    <span class="receipt-item-total">RM ${lineTotal.toFixed(2)}</span>
                </div>
                <div class="receipt-item-bottom">
                    <span class="receipt-item-qty">${qty} × RM ${price.toFixed(2)}</span>
                    ${item.isFree ? '<span class="receipt-item-free">FREE</span>' : ''}
                </div>
            `;

            itemsList.appendChild(itemRow);
        });
    } else {
        itemsList.innerHTML = `
            <div class="receipt-empty">No items information available</div>
        `;
    }

    // 汇总
    const subtotal = parseFloat(sale.subtotal || sale.total_amount || 0);
    const discountAmount = parseFloat(sale.discountAmount || 0);
    const taxAmount = parseFloat(sale.taxAmount || 0);
    const finalTotal = parseFloat(sale.total_amount || 0);

    document.getElementById('saleDetailSubtotal').textContent = `RM ${subtotal.toFixed(2)}`;
    document.getElementById('saleDetailFinalTotal').textContent = `RM ${finalTotal.toFixed(2)}`;

    // Discount 行
    const discountRow = document.getElementById('discountRow');
    if (discountAmount > 0) {
        discountRow.style.display = 'flex';
        document.getElementById('saleDetailDiscount').textContent = `-RM ${discountAmount.toFixed(2)}`;
    } else {
        discountRow.style.display = 'none';
    }

    // Tax 行（如果有税）
    const taxRow = document.getElementById('taxRow');
    if (taxAmount > 0) {
        taxRow.style.display = 'flex';
        document.getElementById('saleDetailTax').textContent = `RM ${taxAmount.toFixed(2)}`;
        const taxRate = sale.taxRate;
        document.getElementById('saleDetailTaxLabel').textContent =
            (taxRate !== undefined && taxRate !== null) ? `Tax (${taxRate}%)` : 'Tax';
    } else {
        taxRow.style.display = 'none';
    }

    // 支付方式（含银行 logo）
    renderReceiptPayment(sale);

    // 现金找零（仅现金支付时显示）
    const changeSection = document.getElementById('saleDetailChangeSection');
    const cashReceived = parseFloat(sale.cashReceived || 0);
    const changeAmount = parseFloat(sale.changeAmount || 0);
    if (cashReceived > 0) {
        changeSection.style.display = 'block';
        document.getElementById('saleDetailCashReceived').textContent = `RM ${cashReceived.toFixed(2)}`;
        document.getElementById('saleDetailChange').textContent = `RM ${changeAmount.toFixed(2)}`;
    } else {
        changeSection.style.display = 'none';
    }

    // Show modal
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

// 渲染收据里的支付方式（含银行 logo）
function renderReceiptPayment(sale) {
    const section = document.getElementById('saleDetailPaymentSection');
    if (!section) return;

    const method = sale.paymentMethod || 'cash';
    const methodLabel = (m) => {
        if (m === 'qr') return 'QR Pay';
        if (m === 'card') return 'Credit Card';
        if (m === 'cash') return 'Cash';
        return '';
    };

    const bankChip = (bank) => {
        const b = String(bank == null ? '' : bank).trim();
        if (!b) return '';
        const logoHTML = adminpBankLogoHTML(b);
        return logoHTML.startsWith('<img')
            ? `<span class="receipt-bank-chip">${logoHTML}</span>`
            : `<span class="receipt-bank-chip receipt-bank-text">${logoHTML}</span>`;
    };

    let rows = '';

    if (method === 'split') {
        const splits = adminpNormalizePaymentSplits(sale.paymentSplits);
        splits.forEach(s => {
            const label = methodLabel(s.method) || (s.label || s.method || '');
            const amt = Number(s.amount) || 0;
            const chip = bankChip(s.bank);
            rows += `
                <div class="receipt-pay-row">
                    <span class="receipt-pay-label">${label}${chip}</span>
                    <span class="receipt-pay-amount">RM ${amt.toFixed(2)}</span>
                </div>
            `;
        });
        if (!splits.length) {
            rows = `
                <div class="receipt-pay-row">
                    <span class="receipt-pay-label">${sale.paymentMethodLabel || 'Split'}</span>
                    <span class="receipt-pay-amount">RM ${(parseFloat(sale.total_amount) || 0).toFixed(2)}</span>
                </div>
            `;
        }
    } else {
        const label = methodLabel(method) || 'Cash';
        const chip = bankChip(sale.paymentBank);
        rows = `
            <div class="receipt-pay-row">
                <span class="receipt-pay-label">${label}${chip}</span>
                <span class="receipt-pay-amount">RM ${(parseFloat(sale.total_amount) || 0).toFixed(2)}</span>
            </div>
        `;
    }

    section.innerHTML = `
        <div class="receipt-payment-title">Payment Method</div>
        ${rows}
    `;
}

// Close sales record detail modal
function closeSalesRecordDetail() {
    hapticFeedback();

    const modal = document.getElementById('salesRecordDetailModal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
}

// Calculate week data for a store
async function calculateWeekData(storeId) {
    let weekRevenue = 0;
    let weekTransactions = 0;

    // Get data for the last 7 days
    for (let i = 0; i < 7; i++) {
        const date = new Date();
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split('T')[0];
        const datePath = getDatePathFromString(dateStr);

        if (dailySalesData[storeId] &&
            dailySalesData[storeId][datePath.year] &&
            dailySalesData[storeId][datePath.year][datePath.month] &&
            dailySalesData[storeId][datePath.year][datePath.month][datePath.day]) {
            const dayData = dailySalesData[storeId][datePath.year][datePath.month][datePath.day];
            weekRevenue += parseFloat(dayData.total_sales || 0);
            weekTransactions += parseInt(dayData.transaction_count || 0);
        }
    }

    return { weekRevenue, weekTransactions };
}

// Calculate shift sales from sales data
function calculateShiftSales(salesData) {
    let shift1Sales = 0;
    let shift2Sales = 0;
    let shift3Sales = 0;

    Object.values(salesData).forEach(sale => {
        if (sale && sale.total_amount) {
            const totalAmount = parseFloat(sale.total_amount || 0);
            const cashierShift = sale.cashierShift || "";

            // 根据cashierShift字段计算班次销售额
            if (cashierShift.includes("1st Shift")) {
                shift1Sales += totalAmount;
            } else if (cashierShift.includes("2nd Shift")) {
                shift2Sales += totalAmount;
            } else if (cashierShift.includes("3rd Shift")) {
                shift3Sales += totalAmount;
            }
        }
    });

    return { shift1: shift1Sales, shift2: shift2Sales, shift3: shift3Sales };
}

// Render store detail sales with real data
async function renderStoreDetailSales(storeId, date = null) {
    const salesList = document.getElementById('storeDetailSalesList');
    if (!salesList) return;

    salesList.innerHTML = '<div class="loading"><div class="spinner"></div>Loading sales data...</div>';

    try {
        const targetDate = date || selectedDate || getCurrentDate();
        const datePath = getDatePathFromString(targetDate);

        // Get detailed sales for the selected date
        const salesRef = firebase.database().ref(`sales/${storeId}/${datePath.path}`);
        const salesSnapshot = await salesRef.once('value');
        const salesData = salesSnapshot.val() || {};

        salesList.innerHTML = '';

        if (Object.keys(salesData).length === 0) {
            const dateObj = new Date(targetDate);
            const dateString = dateObj.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric'
            });
            salesList.innerHTML = `<div style="text-align: center; padding: 20px; color: #8E8E93;">No sales data available for ${dateString}</div>`;
            return;
        }

        // Convert to array and sort by timestamp
        const salesArray = Object.entries(salesData).map(([saleId, sale]) => ({
            id: saleId,
            ...sale
        })).sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

        // Create sales list HTML
        const dateObj = new Date(targetDate);
        const dateString = dateObj.toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
        let salesHTML = `<h4 style="margin: 20px 0 10px; color: #1D1D1F; font-weight: 700;">Sales for ${dateString}</h4>`;

        // Display recent sales
        salesArray.slice(0, 10).forEach(sale => {
            const saleTime = new Date(sale.timestamp).toLocaleTimeString();
            const itemCount = sale.items ? sale.items.length : 0;

            salesHTML += `
                <div style="background: #F2F1F6; border-radius: 12px; padding: 16px; margin-bottom: 12px;">
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <div>
                            <div style="font-weight: 600; color: #1D1D1F; font-size: 16px;">Bill #${sale.billNumber || 'N/A'}</div>
                            <div style="font-size: 13px; color: #8E8E93; margin-top: 4px;">${itemCount} items • ${saleTime}</div>
            </div>
                        <div style="text-align: right;">
                            <div style="font-weight: 700; color: #34C759; font-size: 18px;">RM ${parseFloat(sale.total_amount || 0).toFixed(2)}</div>
                            <div style="font-size: 13px; color: #8E8E93; margin-top: 4px;">Sale</div>
                    </div>
                    </div>
                </div>
            `;
        });

        salesList.innerHTML = salesHTML;

    } catch (error) {
        console.error('Failed to load store sales details:', error);
        salesList.innerHTML = '<div style="text-align: center; padding: 20px; color: #FF3B30;">Failed to load sales data</div>';
    }
}

// Close store detail
function closeStoreDetail() {
    const modal = document.getElementById('storeDetailModal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = 'auto';
    }
}

// Load stock data
async function loadStockData() {
    try {
        const productList = document.getElementById('productList');
        productList.innerHTML = '<div class="loading"><div class="spinner"></div>Loading inventory data...</div>';

        // Test image loading
        testImageLoading();

        // Show available image mappings
        showAvailableImageMappings();

        await loadProducts();

        // Populate category filter after loading products
        populateCategoryFilter();

        // 同步并应用布局设置
        if (typeof window.syncProductLayout === 'function') {
            window.syncProductLayout();
        }

        filterProducts();
    } catch (error) {
        console.error('Failed to load stock data:', error);
        const productList = document.getElementById('productList');
        if (productList) {
            productList.innerHTML = '<div style="text-align: center; padding: 40px; color: #FF3B30;">Failed to load inventory data</div>';
        }
        showError('Failed to load inventory data. Please try again.');
    }
}

// Populate store selector
function populateStoreSelector() {
    const storeSelector = document.getElementById('storeSelector');
    if (!storeSelector) return;

    // Clear existing options
    storeSelector.innerHTML = '';

    // Add individual store options（按 sadmin 设定的顺序）
    let firstStore = true;
    getSortedStoreEntries().forEach(([storeId, store]) => {
        const option = document.createElement('option');
        option.value = storeId;
        option.textContent = store.name || storeId;
        if (firstStore) {
            option.selected = true;
            firstStore = false;
        }
        storeSelector.appendChild(option);
    });
}

// Populate category filter
function populateCategoryFilter() {
    if (!categoryFilter) return;

    console.log('Populating category filter...');
    console.log('Available products:', Object.keys(productsData).length);

    // Get selected store
    const selectedStore = document.getElementById('storeSelector')?.value;
    console.log('Selected store for category filter:', selectedStore);

    // Get categories from selected store only
    const categories = ['all'];

    Object.values(productsData).forEach(product => {
        if (product.store_id === selectedStore && product.category && !categories.includes(product.category)) {
            categories.push(product.category);
        }
    });

    console.log('Found categories for store', selectedStore, ':', categories);

    // Save current selection
    const selectedValue = categoryFilter.value;

    // Clear all options except the first one
    while (categoryFilter.options.length > 1) {
        categoryFilter.remove(1);
    }

    // Add category options
    categories.forEach(category => {
        if (category !== 'all') {
            const option = document.createElement('option');
            option.value = category;
            option.textContent = category;
            categoryFilter.appendChild(option);
        }
    });

    // Restore previous selection if it's still valid
    if (selectedValue && selectedValue !== 'all' && categories.includes(selectedValue)) {
        categoryFilter.value = selectedValue;
    } else {
        // Reset to "all" if previous selection is no longer valid
        categoryFilter.value = 'all';
    }

    console.log('Category filter populated with', categories.length, 'options');
}

// Filter products
function filterProducts() {
    const searchTerm = document.getElementById('productSearch')?.value.toLowerCase() || '';
    const activeFilter = document.querySelector('.filter-tab.active')?.getAttribute('data-filter') || 'all';
    const selectedStore = document.getElementById('storeSelector')?.value || 'all';
    const selectedCategory = categoryFilter ? categoryFilter.value : 'all';

    console.log('Filtering products with:', {
        searchTerm,
        activeFilter,
        selectedStore,
        selectedCategory
    });

    console.log('Category filter element:', categoryFilter);
    console.log('Category filter value:', selectedCategory);
    console.log('Available products data:', Object.keys(productsData).length);

    const productList = document.getElementById('productList');
    if (!productList) return;

    productList.innerHTML = '';

    const filteredProducts = Object.entries(productsData).filter(([_, product]) => {
        // Search filter
        const matchesSearch = !searchTerm ||
            (product.name && product.name.toLowerCase().includes(searchTerm)) ||
            (product.id && product.id.toLowerCase().includes(searchTerm));

        // Store filter
        const matchesStore = product.store_id === selectedStore;

        // Category filter
        const matchesCategory = selectedCategory === 'all' || product.category === selectedCategory;

        // Stock status filter - 使用 stock 字段或 quantity 字段
        const stock = product.stock !== undefined ? product.stock : (product.quantity || 0);
        let matchesFilter = true;

        switch (activeFilter) {
            case 'low':
                matchesFilter = stock > 0 && stock <= 10;
                break;
            case 'out':
                matchesFilter = stock === 0;
                break;
            case 'all':
            default:
                matchesFilter = true;
        }

        const matches = matchesSearch && matchesStore && matchesCategory && matchesFilter;

        // Enhanced debug logging
        if (selectedCategory !== 'all') {
            console.log(`Product ${product.name} (${product.id}) filtering details:`, {
                productCategory: product.category,
                selectedCategory: selectedCategory,
                matchesSearch,
                matchesStore,
                matchesCategory,
                matchesFilter,
                finalMatches: matches
            });
        }

        return matches;
    });

    if (filteredProducts.length === 0) {
        productList.innerHTML = '<div style="text-align: center; padding: 40px; color: #8E8E93;">No matching products found</div>';
        return;
    }

    // Collect all product images for preloading
    const productImages = [];

    filteredProducts.forEach(([productId, product]) => {
        const stock = product.stock !== undefined ? product.stock : (product.quantity || 0);
        const productImage = getProductImage(product.name);

        // Add to preload list if it's a real product image
        if (productImage !== '../icons/pos.png') {
            productImages.push(productImage);
        }

        const productItem = document.createElement('div');
        productItem.className = 'product-item';

        // 确定库存状态的CSS类
        let stockClass = 'stock';
        if (stock === 0) {
            stockClass = 'stock out';
        } else if (stock <= 10) {
            stockClass = 'stock low';
        }

        // 计算显示价格（如果启用促销价格则使用促销价格，否则使用正常价格）
        const displayPrice = (product.promotionEnabled && product.promotionPrice !== null && product.promotionPrice !== undefined)
            ? product.promotionPrice
            : product.price;
        const hasPromotion = product.promotionEnabled && product.promotionPrice !== null && product.promotionPrice !== undefined;

        // 构建价格显示HTML
        let priceDisplayHTML = '';
        if (hasPromotion) {
            priceDisplayHTML = `<span class="product-price" style="display: flex; align-items: center; gap: 4px; flex-wrap: wrap; justify-content: center;">
                <span style="text-decoration: line-through; color: #999; font-size: 0.85em;">RM${parseFloat(product.price || 0).toFixed(2)}</span>
                <span style="color: #FF3B30; font-weight: bold;">RM${displayPrice.toFixed(2)}</span>
            </span>`;
        } else {
            priceDisplayHTML = `<span class="product-price">RM ${displayPrice.toFixed(2)}</span>`;
        }

        const escapedProductName = (product.name || 'Product').replace(/'/g, "\\'");
        const escapedImagePath = productImage.replace(/'/g, "\\'");

        // Test if this is actually a product image or fallback
        const isProductImage = productImage !== '../icons/pos.png';

        // Log product matching status
        if (isProductImage) {
            console.log(`✅ Product "${product.name}" -> Image: ${productImage}`);
        } else {
            console.log(`❌ Product "${product.name}" -> No image match, using default icon`);
        }

        if (isProductImage) {
            productItem.innerHTML = `
                <div class="product-icon product-image-container" onclick="showImageModal('${escapedImagePath}', '${escapedProductName}')">
                    <img src="${productImage}" alt="${product.name || 'Product'}" 
                         class="product-image"
                         onload="console.log('✅ Image loaded: ${productImage}'); this.style.opacity='1';"
                         onerror="console.log('❌ Image failed: ${productImage}'); this.parentElement.innerHTML='<i class=\\"material-icons\\" style=\\"font-size: 20px; color: var(--ios-blue);\\">inventory_2</i>'; this.parentElement.classList.remove('product-image-container');">
                </div>
                <div class="product-details">
                    <div class="product-name">${product.name || 'Unnamed Product'}${hasPromotion ? ' <span style="color: #FF3B30; font-size: 0.85em;"><i class="material-icons" style="font-size: 12px; vertical-align: middle;">local_offer</i></span>' : ''}</div>
                    <div class="product-category">${product.category || 'Uncategorized'}</div>
                    <div class="product-price-stock">
                        ${priceDisplayHTML}
                        <span class="price-stock-separator">|</span>
                        <span class="product-stock-badge ${stockClass}">Stock: ${stock}</span>
                    </div>
                </div>
            `;
        } else {
            // Use default icon
            productItem.innerHTML = `
                <div class="product-icon" onclick="showImageModal('${escapedImagePath}', '${escapedProductName}')">
                    <i class="material-icons">inventory_2</i>
                </div>
                <div class="product-details">
                    <div class="product-name">${product.name || 'Unnamed Product'}${hasPromotion ? ' <span style="color: #FF3B30; font-size: 0.85em;"><i class="material-icons" style="font-size: 12px; vertical-align: middle;">local_offer</i></span>' : ''}</div>
                    <div class="product-category">${product.category || 'Uncategorized'}</div>
                    <div class="product-price-stock">
                        ${priceDisplayHTML}
                        <span class="price-stock-separator">|</span>
                        <span class="product-stock-badge ${stockClass}">Stock: ${stock}</span>
                    </div>
                </div>
            `;
        }

        productList.appendChild(productItem);
    });

    // Batch preload images for better performance
    if (productImages.length > 0) {
        batchPreloadImages(productImages);
    }
}

// Logout function
function logout() {
    if (confirm('Are you sure you want to logout?')) {
        // 先把当前用户在线状态置为离线，再注销
        setCurrentUserOffline()
            .catch(() => {})
            .then(() => firebase.auth().signOut())
            .then(() => {
                localStorage.removeItem('user');
                localStorage.removeItem('role');
                localStorage.removeItem('store_id');
                window.location.href = '../index.html';
            }).catch(error => {
                console.error('Logout failed:', error);
                alert('Logout failed, please try again');
            });
    }
}

// （点击模态框外部不再关闭，只有点打叉才关闭）

// Auto refresh is disabled - users can manually refresh using the refresh button

// iOS style haptic feedback (if supported)
function hapticFeedback(duration = 10) {
    if (navigator.vibrate) {
        try {
            navigator.vibrate(duration);
        } catch (e) { /* ignore */ }
    }
}

// Show loading state
function showLoading(message = 'Loading...') {
    const loadingDiv = document.createElement('div');
    loadingDiv.className = 'loading-overlay';
    loadingDiv.innerHTML = `
        <div class="loading-content">
            <div class="spinner"></div>
            <p>${message}</p>
        </div>
    `;
    document.body.appendChild(loadingDiv);
}

// Hide loading state
function hideLoading() {
    const loadingDiv = document.querySelector('.loading-overlay');
    if (loadingDiv) {
        loadingDiv.remove();
    }
}

// Show error message
function showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.className = 'error-toast';
    errorDiv.textContent = message;
    document.body.appendChild(errorDiv);

    // Auto remove after 3 seconds
    setTimeout(() => {
        errorDiv.remove();
    }, 3000);
}

// Add haptic feedback to interactive elements (global, via event delegation)
// 覆盖所有可点击元素（含动态生成的对比卡/弹窗按钮），移动端 touchstart + 桌面 click 均生效
(function () {
    // 命中可交互元素即触发震动
    function isInteractive(el) {
        if (!el) return false;
        if (el.tagName === 'BUTTON' || el.tagName === 'A' || el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA') return true;
        if (el.hasAttribute && el.hasAttribute('onclick')) return true;
        if (el.classList && (el.classList.contains('tab-item') || el.classList.contains('nav-item') || el.classList.contains('close-btn'))) return true;
        // 向上冒泡查找可点容器（卡片/行/列表项）
        let node = el;
        while (node && node !== document.body) {
            if (node.classList) {
                for (const c of ['store-card', 'product-item', 'stat-card', 'summary-card', 'sales-record-item', 'detail-stat', 'shirt-card', 'so-row', 'so-btn', 'cmp-group-row', 'cmp-item-row', 'ice-item-row', 'modal-backdrop', 'menu-overlay']) {
                    if (node.classList.contains(c)) return true;
                }
            }
            if (node.hasAttribute && node.hasAttribute('data-action')) return true;
            node = node.parentElement;
        }
        return false;
    }

    function trigger(e) {
        const el = e.target;
        if (isInteractive(el)) hapticFeedback();
    }

    document.addEventListener('click', trigger, true);
    document.addEventListener('touchstart', trigger, { passive: true, capture: true });
})();

// ====== 维护模式管理功能 ======

// 检查维护状态
function checkMaintenanceStatus() {
    return firebase.database().ref('system/maintenance').once('value').then(snapshot => {
        return snapshot.val() || { enabled: false };
    });
}

// 显示维护页面
function showMaintenancePage() {
    const appContainer = document.querySelector('.app-container');
    if (appContainer) {
        appContainer.innerHTML = `
            <div style="
                display: flex;
                flex-direction: column;
                justify-content: center;
                align-items: center;
                height: 100vh;
                padding: 20px;
                text-align: center;
                background: linear-gradient(135deg, #6d6e73 0%, #000000 100%);
                color: white;
            ">
                <div style="
                    background: rgba(255, 255, 255, 0.1);
                    backdrop-filter: blur(20px);
                    -webkit-backdrop-filter: blur(20px);
                    border-radius: 20px;
                    padding: 40px;
                    max-width: 350px;
                    width: 100%;
                    box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
                    border: 1px solid rgba(255, 255, 255, 0.2);
                ">
                    <div style="font-size: 80px; margin-bottom: 20px;">🔧</div>
                 
                    <h2 style="
                        font-size: 24px;
                        font-weight: 600;
                        margin-bottom: 20px;
                        opacity: 0.9;
                    ">Server is Under Maintenance</h2>
                    <p style="
                        font-size: 16px;
                        line-height: 1.6;
                        opacity: 0.8;
                        margin-bottom: 30px;
             
                    ">We are performing system maintenance. Please try again later.</p>
                    <div style="
                        display: flex;
                        justify-content: center;
                        gap: 15px;
                        margin-top: 30px;
                    ">
                        <button onclick="checkMaintenanceAndRetry()" style="
                            background: rgba(255, 255, 255, 0.2);
                            border: 1px solid rgba(255, 255, 255, 0.3);
                            color: white;
                            padding: 12px 24px;
                            border-radius: 12px;
                            font-size: 16px;
                            font-weight: 500;
                            cursor: pointer;
                            transition: all 0.3s ease;
                            backdrop-filter: blur(10px);
                        " onmouseover="this.style.background='rgba(255, 255, 255, 0.3)'" 
                           onmouseout="this.style.background='rgba(255, 255, 255, 0.2)'">
                              Retry
                        </button>
                        <button onclick="logout()" style="
                            background: rgba(255, 255, 255, 0.2);
                            border: 1px solid rgba(255, 255, 255, 0.3);
                            color: white;
                            padding: 12px 24px;
                            border-radius: 12px;
                            font-size: 16px;
                            font-weight: 500;
                            cursor: pointer;
                            transition: all 0.3s ease;
                            backdrop-filter: blur(10px);
                        " onmouseover="this.style.background='rgba(255, 255, 255, 0.3)'" 
                           onmouseout="this.style.background='rgba(255, 255, 255, 0.2)'">
                             Logout
                        </button>
                    </div>
                </div>
            </div>
        `;
    }
}

// 重新检查维护状态并尝试重新进入应用
function checkMaintenanceAndRetry() {
    showLoading('正在检查系统状态...');

    checkMaintenanceStatus().then(maintenanceData => {
        hideLoading();

        if (!maintenanceData.enabled) {
            // 维护模式已关闭，重新加载页面
            location.reload();
        } else {
            // 维护模式仍然开启
            showError('System error. Please try again later');
        }
    }).catch(error => {
        hideLoading();
        console.error('检查维护状态失败:', error);
        showError('检查失败，请检查网络连接');
    });
}

// Show image modal for product images - Optimized version
function showImageModal(imageSrc, productName) {
    hapticFeedback();

    // Use cached modal if available
    let modal = document.getElementById('imageModal');
    if (!modal) {
        modal = createImageModal();
        document.body.appendChild(modal);
    }

    // Check if this is the same image to avoid unnecessary updates
    const currentImg = document.getElementById('imageModalImg');
    if (currentImg && currentImg.src === imageSrc && modal.style.display === 'flex') {
        return; // Already showing this image
    }

    // Preload image before showing modal
    preloadImage(imageSrc).then(() => {
        // Update modal content
        document.getElementById('imageModalTitle').textContent = productName || 'Product Image';
        const modalImg = document.getElementById('imageModalImg');
        modalImg.src = imageSrc;
        modalImg.alt = productName || 'Product Image';

        // Show modal with optimized animation
        modal.style.display = 'flex';
        document.body.style.overflow = 'hidden';

        // Add loading class for smooth transition
        modal.classList.add('modal-loading');
        setTimeout(() => {
            modal.classList.remove('modal-loading');
        }, 100);
    }).catch(() => {
        // If image fails to load, show modal anyway with fallback
        document.getElementById('imageModalTitle').textContent = productName || 'Product Image';
        const modalImg = document.getElementById('imageModalImg');
        modalImg.src = '../icons/pos.png'; // Fallback image
        modalImg.alt = productName || 'Product Image';

        modal.style.display = 'flex';
        document.body.style.overflow = 'hidden';
    });
}

// Create optimized image modal
function createImageModal() {
    const modal = document.createElement('div');
    modal.id = 'imageModal';
    modal.className = 'image-modal';
    modal.innerHTML = `
        <div class="image-modal-content">
            <div class="image-modal-header">
                <div class="image-modal-title" id="imageModalTitle"></div>
                <button class="close-btn" onclick="closeImageModal()">
                    <i class="material-icons" style="font-size: 18px;">close</i>
                </button>
            </div>
            <div class="image-modal-body">
                <img id="imageModalImg" src="" alt="" loading="lazy" />
            </div>
        </div>
    `;

    // （点击模态框外部不再关闭，只有点打叉才关闭）

    return modal;
}

// Preload image for better performance
function preloadImage(src) {
    return new Promise((resolve, reject) => {
        if (!src || src === '../icons/pos.png') {
            resolve(); // Skip preloading for fallback images
            return;
        }

        // Check if image is already cached
        if (imageCache.has(src)) {
            resolve();
            return;
        }

        const img = new Image();
        img.onload = () => {
            imageCache.set(src, true);
            resolve();
        };
        img.onerror = () => {
            imageCache.set(src, false);
            reject();
        };
        img.src = src;
    });
}

// Batch preload images for better performance
function batchPreloadImages(imageUrls) {
    if (!Array.isArray(imageUrls) || imageUrls.length === 0) return;

    // Filter out fallback images and already cached images
    const urlsToPreload = imageUrls.filter(url =>
        url &&
        url !== '../icons/pos.png' &&
        !imageCache.has(url)
    );

    if (urlsToPreload.length === 0) return;

    console.log(`🔄 Preloading ${urlsToPreload.length} images...`);

    // Preload images in batches to avoid overwhelming the browser
    const batchSize = 3;
    for (let i = 0; i < urlsToPreload.length; i += batchSize) {
        const batch = urlsToPreload.slice(i, i + batchSize);
        setTimeout(() => {
            batch.forEach(url => {
                preloadImage(url).catch(() => {
                    // Silently handle preload failures
                });
            });
        }, i * 100); // Stagger preloading
    }
}

// Close image modal - Optimized version
function closeImageModal() {
    hapticFeedback();

    const modal = document.getElementById('imageModal');
    if (modal) {
        // Add closing animation class
        modal.classList.add('modal-closing');

        // Hide modal after animation
        setTimeout(() => {
            modal.style.display = 'none';
            modal.classList.remove('modal-closing');
            document.body.style.overflow = '';
        }, 150);
    }
}

// 全局暴露函数
window.checkMaintenanceAndRetry = checkMaintenanceAndRetry;
window.showImageModal = showImageModal;
window.closeImageModal = closeImageModal;

// Debug function for category filter
window.debugCategoryFilter = function () {
    console.log('=== Category Filter Debug ===');
    console.log('Category filter element:', categoryFilter);
    console.log('Category filter value:', categoryFilter ? categoryFilter.value : 'undefined');
    console.log('Available products:', Object.keys(productsData).length);

    // Get selected store
    const selectedStore = document.getElementById('storeSelector')?.value;
    console.log('Selected store:', selectedStore);

    // Show sample products with categories
    const productsWithCategories = Object.values(productsData).filter(p => p.category);
    console.log('Products with categories:', productsWithCategories.length);
    console.log('Sample products:', productsWithCategories.slice(0, 3));

    // Show all unique categories
    const allCategories = [...new Set(Object.values(productsData).map(p => p.category).filter(Boolean))];
    console.log('All unique categories:', allCategories);

    // Show categories for selected store
    if (selectedStore) {
        const storeCategories = [...new Set(
            Object.values(productsData)
                .filter(p => p.store_id === selectedStore && p.category)
                .map(p => p.category)
        )];
        console.log(`Categories for store "${selectedStore}":`, storeCategories);
    }

    // Test filtering
    if (categoryFilter && categoryFilter.value !== 'all') {
        const testFilter = Object.values(productsData).filter(p => p.category === categoryFilter.value);
        console.log(`Products matching category "${categoryFilter.value}":`, testFilter.length);
        console.log('Sample matches:', testFilter.slice(0, 3));
    }
};

// Performance monitoring function for image loading
window.debugImagePerformance = function () {
    console.log('=== Image Performance Debug ===');
    console.log('Image cache size:', imageCache.size);
    console.log('Cached images:', Array.from(imageCache.entries()));
    console.log('Preload queue length:', preloadQueue.length);

    // Show cache hit rate
    const totalImages = Object.keys(productsData).length;
    const cachedImages = Array.from(imageCache.values()).filter(Boolean).length;
    const hitRate = totalImages > 0 ? (cachedImages / totalImages * 100).toFixed(1) : 0;
    console.log(`Cache hit rate: ${hitRate}% (${cachedImages}/${totalImages})`);

    // Show memory usage estimate
    const estimatedMemory = imageCache.size * 0.1; // Rough estimate in MB
    console.log(`Estimated memory usage: ~${estimatedMemory.toFixed(2)} MB`);
};

// ====== OLE-OLE DALAM 对比卡片 (Store 3 vs Store 15) ======

// 两个对比门店的 ID
const COMPARE_STORE_A_ID = '3';    // Ole-Ole Dalam
const COMPARE_STORE_B_ID = '15';   // Ole-Ole Dalam (New)

// 缓存对比数据（供弹窗展示）
// 结构：{ a: {items:[{name,qty}], groups:[{label,total}], total}, b: {...} }
let _storeCompare = { date: null, a: null, b: null, error: null };

// 需要「合并成整个分类总数」来对比的分类列表（可扩展）
// label 用于展示，test 用分类名做判断（忽略大小写）
const MERGE_CATEGORIES = [
    { label: '🍫 Beryls',      test: c => c.includes('beryl') },
    { label: '🍫 Chocolate',   test: c => c.includes('chocolate') },
    { label: '☕ Kopi Tenom',  test: c => c.includes('kopi tenom') || c.includes('kopi-tenom') },
    { label: '🍵 Sabah Tea',   test: c => c.includes('sabah tea') || c.includes('sabah-tea') || c.includes('sabahtea') },
    { label: '🍱 Oriental',    test: c => c.includes('oriental') }
];

// 判断一个分类名是否属于冰淇淋（含 "ice cream" 或 "icecream"）
function isIceCreamCategory(category) {
    if (!category) return false;
    const c = String(category).toLowerCase().replace(/\s+/g, '');
    return c.includes('icecream');
}

// 判断某个分类名命中哪个「合并分类」（返回索引，未命中返回 -1）
function _matchMergeCategory(category) {
    if (!category) return -1;
    const c = String(category).toLowerCase();
    for (let i = 0; i < MERGE_CATEGORIES.length; i++) {
        if (MERGE_CATEGORIES[i].test(c)) return i;
    }
    return -1;
}

// 从产品表筛出：
//   - excludedIds：冰淇淋（分类含 icecream 或 ID 以 ICE 开头）+ kek lapis —— 完全不参与对比
//   - mergeIds：[{label, ids:Set}] 每个「合并分类」对应的产品 ID 集合
function _buildProductIdSets(storeProducts) {
    const mergeIds = MERGE_CATEGORIES.map(g => ({ label: g.label, ids: new Set() }));
    const excludedIds = new Set();
    Object.entries(storeProducts || {}).forEach(([productId, product]) => {
        if (!product) return;
        const pid = String(productId).toUpperCase();
        const cat = product.category;

        // 冰淇淋：分类含 icecream，或 ID 以 ICE 开头
        if (isIceCreamCategory(cat) || /^ICE/i.test(pid)) {
            excludedIds.add(pid);
            return;
        }
        // kek lapis：整类排除
        if (isKekLapisCategory(cat)) {
            excludedIds.add(pid);
            return;
        }
        // 命中某个「合并分类」→ 归入该分类
        const idx = _matchMergeCategory(cat);
        if (idx >= 0) {
            mergeIds[idx].ids.add(pid);
        }
    });
    return { mergeIds, excludedIds };
}

// 统计当天销量：返回 { items:[{name,qty}降序], groups:[{label,total,items:[{name,qty}]}], total }
//   - excludedIds 的产品跳过
//   - 命中「合并分类」的产品累加到对应分类总数，同时记录该分类下每个 item 的明细（供点击展开）
//   - 其余产品按名称逐个统计
function _aggregateForCompare(storeSales, sets) {
    const map = {};
    const groups = sets.mergeIds.map(g => ({ label: g.label, total: 0, itemMap: {} }));
    let total = 0;
    Object.values(storeSales || {}).forEach(sale => {
        if (!sale || !sale.items) return;
        sale.items.forEach(item => {
            const id = item.id || item.productId || item.product_id;
            const qty = parseInt(item.quantity || item.qty || 1);
            const safeQty = isNaN(qty) ? 0 : qty;
            if (id && sets.excludedIds.has(String(id).toUpperCase())) return;

            total += safeQty;

            if (id) {
                const upperId = String(id).toUpperCase();
                for (let i = 0; i < sets.mergeIds.length; i++) {
                    if (sets.mergeIds[i].ids.has(upperId)) {
                        groups[i].total += safeQty;
                        const nm = (item.name || item.productName || item.product_name || upperId).trim();
                        if (!groups[i].itemMap[nm]) groups[i].itemMap[nm] = 0;
                        groups[i].itemMap[nm] += safeQty;
                        return;
                    }
                }
            }

            const name = (item.name || item.productName || item.product_name || 'Unknown').trim();
            if (!map[name]) map[name] = 0;
            map[name] += safeQty;
        });
    });
    const items = Object.entries(map)
        .sort((a, b) => b[1] - a[1])
        .map(([name, qty]) => ({ name, qty }));
    // 把每个分组内的 itemMap 转成排序后的数组，并清理临时字段
    groups.forEach(g => {
        g.items = Object.entries(g.itemMap)
            .sort((a, b) => b[1] - a[1])
            .map(([name, qty]) => ({ name, qty }));
        delete g.itemMap;
    });
    return { items, groups, total };
}

// 读取两个门店当天销量，渲染对比卡片（Beryls 合并总数 + 其它商品逐项）
async function loadStoreCompare(date) {
    const listEl = document.getElementById('storeCompareList');
    if (!listEl) return;

    listEl.innerHTML = '<div class="top3-empty">Loading...</div>';

    try {
        const datePath = getDatePathFromString(date);

        // 并行读取两店的销售记录 + 产品表
        const [salesA, salesB, prodsA, prodsB] = await Promise.all([
            firebase.database().ref(`sales/${COMPARE_STORE_A_ID}/${datePath.path}`).once('value'),
            firebase.database().ref(`sales/${COMPARE_STORE_B_ID}/${datePath.path}`).once('value'),
            firebase.database().ref(`store_products/${COMPARE_STORE_A_ID}`).once('value'),
            firebase.database().ref(`store_products/${COMPARE_STORE_B_ID}`).once('value')
        ]);

        const setsA = _buildProductIdSets(prodsA.val());
        const setsB = _buildProductIdSets(prodsB.val());

        const aggA = _aggregateForCompare(salesA.val(), setsA);
        const aggB = _aggregateForCompare(salesB.val(), setsB);

        _storeCompare = { date, a: aggA, b: aggB, error: null };

        // 门店显示名（优先用 storesData 里的 name）
        const nameA = (storesData[COMPARE_STORE_A_ID] && storesData[COMPARE_STORE_A_ID].name) || 'Ole-Ole Dalam';
        const nameB = (storesData[COMPARE_STORE_B_ID] && storesData[COMPARE_STORE_B_ID].name) || 'Ole-Ole Dalam (New)';

        // 卡片：左右两个门店的总销量对比（Beryls + 其它商品）
        listEl.innerHTML = `
            <div style="display:flex; align-items:center; justify-content:center; gap:14px; width:100%; padding:2px 4px;">
                <div style="flex:1; display:flex; flex-direction:column; align-items:center; gap:2px; min-width:0;">
                    <span style="font-size:11px; font-weight:600; color:var(--ios-gray-1); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%;">${nameA}</span>
                    <span style="font-size:20px; font-weight:800; color:var(--ios-label); line-height:1.1;">${aggA.total}</span>
                </div>
                <div style="width:1px; height:36px; background:var(--ios-gray-5);"></div>
                <div style="flex:1; display:flex; flex-direction:column; align-items:center; gap:2px; min-width:0;">
                    <span style="font-size:11px; font-weight:600; color:var(--ios-gray-1); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%;">${nameB}</span>
                    <span style="font-size:20px; font-weight:800; color:var(--ios-label); line-height:1.1;">${aggB.total}</span>
                </div>
            </div>
        `;

    } catch (err) {
        console.error('Failed to load store compare:', err);
        _storeCompare = { date, a: null, b: null, error: err };
        listEl.innerHTML = '<div class="top3-empty">Failed to load</div>';
    }
}

// 点击对比卡片 → 弹窗：Beryls 合并总数 + 其它商品逐项对比
function openStoreCompareModal() {
    const modal = document.getElementById('top3Modal');
    const title = document.getElementById('top3ModalTitle');
    const body = document.getElementById('top3ModalBody');
    if (!modal || !title || !body) return;

    title.textContent = 'Ole-Ole Dalam · Product Comparison';

    const { a, b } = _storeCompare;
    if (!a || !b) {
        body.innerHTML = '<p style="text-align:center;color:var(--ios-gray-1);padding:30px 0;">No data</p>';
        modal.style.display = 'flex';
        return;
    }

    const nameA = (storesData[COMPARE_STORE_A_ID] && storesData[COMPARE_STORE_A_ID].name) || 'Ole-Ole Dalam';
    const nameB = (storesData[COMPARE_STORE_B_ID] && storesData[COMPARE_STORE_B_ID].name) || 'Ole-Ole Dalam (New)';

    // 表头用简称（太长会挤占商品名空间）
    const headA = nameA.replace(/Ole[- ]?Ole\s*/i, '').trim() || nameA;
    const headB = nameB.replace(/Ole[- ]?Ole\s*/i, '').trim() || nameB;

    // 其它商品（非 Beryls）并集，按两店总销量排序
    const merged = {};
    a.items.forEach(({ name, qty }) => { merged[name] = { name, aQty: qty, bQty: 0 }; });
    b.items.forEach(({ name, qty }) => {
        if (!merged[name]) merged[name] = { name, aQty: 0, bQty: qty };
        else merged[name].bQty = qty;
    });
    const rows = Object.values(merged).sort((x, y) => (y.aQty + y.bQty) - (x.aQty + x.bQty));

    // 销量数字列宽
    const NUM_COL = '52px';

    // 数字列样式：多的一方加粗 + 高亮颜色；相等则中性
    const numStyle = (v, o) => {
        let fw = '500', color = 'var(--ios-gray-1)';
        if (v > o) { fw = '800'; color = 'var(--ios-green)'; }
        else if (v === o && v !== 0) { fw = '700'; color = 'var(--ios-label)'; }
        return `width:${NUM_COL}; flex-shrink:0; text-align:right; font-size:13px; font-weight:${fw}; color:${color}; font-variant-numeric:tabular-nums;`;
    };

    // 多个「合并分类」各占一行，点击展开该分类下的 item 明细
    const groupRows = a.groups.map((g, i) => {
        const totalB = (b.groups[i] && b.groups[i].total) || 0;
        // 该分类在两店的 item 明细并集（按两店总销量排序）
        const gMerged = {};
        (g.items || []).forEach(({ name, qty }) => { gMerged[name] = { name, aQty: qty, bQty: 0 }; });
        const bItems = (b.groups[i] && b.groups[i].items) || [];
        bItems.forEach(({ name, qty }) => {
            if (!gMerged[name]) gMerged[name] = { name, aQty: 0, bQty: qty };
            else gMerged[name].bQty = qty;
        });
        const gRows = Object.values(gMerged).sort((x, y) => (y.aQty + y.bQty) - (x.aQty + x.bQty));

        const detailRows = gRows.map(({ name, aQty, bQty }) => `
            <div class="cmp-group-item" style="display:flex; align-items:center; padding:8px 12px 8px 20px; border-bottom:0.5px solid var(--ios-gray-5); position:relative;">
                <span style="position:absolute; left:0; top:8px; bottom:8px; width:3px; border-radius:2px; background:var(--ios-blue); opacity:0.25;"></span>
                <span style="flex:1; min-width:0; font-size:12px; font-weight:500; color:var(--ios-label); line-height:1.35; word-break:break-word;">${name}</span>
                <span style="${numStyle(aQty, bQty)}">${aQty}</span>
                <span style="${numStyle(bQty, aQty)}">${bQty}</span>
            </div>
        `).join('');

        return `
            <div class="cmp-group-row" data-idx="${i}" style="display:flex; align-items:center; padding:12px 12px; border-radius:12px; background:var(--ios-secondary-background); cursor:pointer; margin-bottom:8px; border:0.5px solid var(--ios-gray-5); transition:transform 0.12s ease;">
                <span style="flex:1; min-width:0; font-size:13px; font-weight:700; color:var(--ios-label); line-height:1.35; word-break:break-word;">
                    <span class="cmp-group-caret" style="display:inline-flex; align-items:center; justify-content:center; width:18px; height:18px; border-radius:6px; background:var(--ios-blue); color:#fff; font-size:11px; margin-right:8px; flex-shrink:0;">▸</span>${g.label}<span style="font-weight:500; color:var(--ios-gray-1); font-size:11px; margin-left:4px;">· Total</span>
                </span>
                <span style="${numStyle(g.total, totalB)}">${g.total}</span>
                <span style="${numStyle(totalB, g.total)}">${totalB}</span>
            </div>
            <div class="cmp-group-detail" data-idx="${i}" style="display:none; margin:-4px 0 8px; background:var(--ios-gray-6); border-radius:0 0 12px 12px; overflow:hidden; border:0.5px solid var(--ios-gray-5); border-top:none;">
                ${detailRows || '<div style="padding:10px 14px; font-size:12px; color:var(--ios-gray-1);">(No items)</div>'}
            </div>
        `;
    }).join('');

    const otherRows = rows.map(({ name, aQty, bQty }) => `
        <div style="display:flex; align-items:center; padding:11px 4px; border-bottom:0.5px solid var(--ios-gray-5);">
            <span style="flex:1; min-width:0; font-size:13px; font-weight:600; color:var(--ios-label); line-height:1.35; word-break:break-word;">${name}</span>
            <span style="${numStyle(aQty, bQty)}">${aQty}</span>
            <span style="${numStyle(bQty, aQty)}">${bQty}</span>
        </div>
    `).join('');

    // 顶部：两店总销量对比大数字块
    const aWin = a.total > b.total, bWin = b.total > a.total;
    const summaryBlock = `
        <div style="display:flex; align-items:stretch; gap:10px; margin-bottom:16px;">
            <div style="flex:1; border-radius:14px; padding:14px 10px; text-align:center; background:${aWin ? 'var(--ios-secondary-background)' : 'var(--ios-gray-6)'}; border:1px solid ${aWin ? 'var(--ios-blue)' : 'var(--ios-gray-5)'};">
                <div style="font-size:11px; font-weight:600; color:var(--ios-gray-1); margin-bottom:4px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${headA}</div>
                <div style="font-size:24px; font-weight:800; color:${aWin ? 'var(--ios-blue)' : 'var(--ios-label)'}; font-variant-numeric:tabular-nums; line-height:1.1;">${a.total}</div>
                ${aWin ? '<div style="font-size:10px; font-weight:700; color:var(--ios-blue); margin-top:3px;">Leading</div>' : ''}
            </div>
            <div style="flex:1; border-radius:14px; padding:14px 10px; text-align:center; background:${bWin ? 'var(--ios-secondary-background)' : 'var(--ios-gray-6)'}; border:1px solid ${bWin ? 'var(--ios-blue)' : 'var(--ios-gray-5)'};">
                <div style="font-size:11px; font-weight:600; color:var(--ios-gray-1); margin-bottom:4px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${headB}</div>
                <div style="font-size:24px; font-weight:800; color:${bWin ? 'var(--ios-blue)' : 'var(--ios-label)'}; font-variant-numeric:tabular-nums; line-height:1.1;">${b.total}</div>
                ${bWin ? '<div style="font-size:10px; font-weight:700; color:var(--ios-blue); margin-top:3px;">Leading</div>' : ''}
            </div>
        </div>
    `;

    body.innerHTML = `
        ${summaryBlock}
        <div style="display:flex; align-items:flex-end; padding:6px 4px 10px; font-size:11px; font-weight:700; color:var(--ios-gray-1); letter-spacing:0.3px;">
            <span style="flex:1; min-width:0; font-size:12px; text-transform:uppercase;">Items</span>
            <span style="width:${NUM_COL}; flex-shrink:0; text-align:right; line-height:1.2; word-break:break-word;">${headA}</span>
            <span style="width:${NUM_COL}; flex-shrink:0; text-align:right; line-height:1.2; word-break:break-word;">${headB}</span>
        </div>
        ${groupRows}
        ${otherRows}
    `;

    modal.style.display = 'flex';

    // 点击「分类合计」行 → 展开/收起该分类下的 item 明细
    body.querySelectorAll('.cmp-group-row').forEach(row => {
        row.addEventListener('click', function () {
            const idx = row.getAttribute('data-idx');
            const detail = body.querySelector(`.cmp-group-detail[data-idx="${idx}"]`);
            const caret = row.querySelector('.cmp-group-caret');
            if (!detail) return;
            const isHidden = detail.style.display === 'none';
            detail.style.display = isHidden ? 'block' : 'none';
            if (caret) caret.textContent = isHidden ? '▾' : '▸';
        });
    });
}

// ====== 单店已售商品清单（note 图标点击打开）======

// 点击店铺卡片上的 note 图标 → 弹窗展示该店当天卖出的所有商品明细（按销量降序）
async function openStoreItemsModal(storeId, date) {
    const modal = document.getElementById('top3Modal');
    const title = document.getElementById('top3ModalTitle');
    const body = document.getElementById('top3ModalBody');
    if (!modal || !title || !body) return;

    const store = storesData[storeId];
    const storeName = (store && store.name) || storeId;
    title.textContent = 'Sold Items';

    body.innerHTML = '<div class="top3-empty" style="padding:30px 0;">Loading...</div>';
    modal.style.display = 'flex';

    try {
        const datePath = getDatePathFromString(date);
        const snap = await firebase.database()
            .ref(`sales/${storeId}/${datePath.path}`)
            .once('value');
        const storeSales = snap.val() || {};

        // 按商品名聚合数量
        const map = {};
        let totalQty = 0;
        Object.values(storeSales).forEach(sale => {
            if (!sale || !sale.items) return;
            sale.items.forEach(item => {
                const name = (item.name || item.productName || item.product_name || 'Unknown').trim();
                const qty = parseInt(item.quantity || item.qty || 1);
                const safeQty = isNaN(qty) ? 0 : qty;
                totalQty += safeQty;
                if (!map[name]) map[name] = 0;
                map[name] += safeQty;
            });
        });

        const items = Object.entries(map)
            .sort((a, b) => b[1] - a[1])
            .map(([name, qty]) => ({ name, qty }));

        const NUM_COL = '56px';

        const listRows = items.map(({ name, qty }) => `
            <div style="display:flex; align-items:center; padding:12px 4px; border-bottom:0.5px solid var(--ios-gray-5);">
                <span style="flex:1; min-width:0; font-size:13px; font-weight:600; color:var(--ios-label); line-height:1.35; word-break:break-word;">${name}</span>
                <span style="width:${NUM_COL}; flex-shrink:0; text-align:right; font-size:14px; font-weight:800; color:var(--ios-blue); font-variant-numeric:tabular-nums;">${qty}</span>
            </div>
        `).join('');

        body.innerHTML = `
            <div style="display:flex; align-items:center; justify-content:space-between; padding:6px 4px 12px;">
                <div style="font-size:12px; font-weight:600; color:var(--ios-gray-1);">${storeName}</div>
                <div style="font-size:12px; font-weight:700; color:var(--ios-label);">${totalQty} items sold</div>
            </div>
            <div style="display:flex; align-items:flex-end; padding:6px 4px 10px; font-size:11px; font-weight:700; color:var(--ios-gray-1); letter-spacing:0.3px;">
                <span style="flex:1; min-width:0; font-size:12px; text-transform:uppercase;">Item</span>
                <span style="width:${NUM_COL}; flex-shrink:0; text-align:right;">Qty</span>
            </div>
            ${items.length === 0
                ? '<div class="top3-empty" style="padding:30px 0;">No items sold today</div>'
                : listRows}
        `;
    } catch (err) {
        console.error('Failed to load store items:', err);
        body.innerHTML = '<div class="top3-empty" style="padding:30px 0;">Failed to load</div>';
    }
}

// ====== OLE OLE BARU SALES CARD (Store 15) ======

// 目标门店 ID（如需更换，改这里即可）
const ICE_CREAM_STORE_ID = '15';
// kek lapis 分类关键词（用于匹配 store_products 里的 category 字段，忽略大小写）
const KEK_LAPIS_CATEGORY_KEYWORD = 'kek lapis';

// 缓存最近一次读取到的数据（供 modal 展示）
let _iceCreamSales = { date: null, iceQty: 0, iceName: null, cakeQty: 0, error: null };

// 判断一个分类名是否属于 kek lapis
function isKekLapisCategory(category) {
    if (!category) return false;
    const c = String(category).toLowerCase();
    // 精确包含 "kek lapis"，或同时包含 "kek" 与 "lapis"（兼容拼写/空格差异）
    if (c.includes('kek lapis')) return true;
    return c.includes('kek') && c.includes('lapis');
}

// 从 store 15 读取当天销量：①IceCream 分类总数量 ②kek lapis 分类总数量
async function loadIceCreamSales(date) {
    const listEl = document.getElementById('iceCreamList');
    if (!listEl) return;

    listEl.innerHTML = '<div class="top3-empty">Loading...</div>';

    try {
        const datePath = getDatePathFromString(date);

        // 1) 读取当天销售记录
        const salesSnap = await firebase.database()
            .ref(`sales/${ICE_CREAM_STORE_ID}/${datePath.path}`)
            .once('value');
        const storeSales = salesSnap.val() || {};

        // 2) 读取 store 15 的产品表，找出属于 kek lapis 分类的产品 ID 集合
        const productsSnap = await firebase.database()
            .ref(`store_products/${ICE_CREAM_STORE_ID}`)
            .once('value');
        const storeProducts = productsSnap.val() || {};

        const kekLapisProductIds = new Set();
        const iceCreamProductIds = new Set();
        Object.entries(storeProducts).forEach(([productId, product]) => {
            if (!product) return;
            const pid = String(productId).toUpperCase();
            if (isKekLapisCategory(product.category)) {
                kekLapisProductIds.add(pid);
            }
            if (isIceCreamCategory(product.category)) {
                iceCreamProductIds.add(pid);
            }
        });

        // 3) 遍历当天销售，统计冰淇淋数量和 kek lapis 分类数量
        let iceQty = 0;
        let iceName = null;
        let cakeQty = 0;

        Object.values(storeSales).forEach(sale => {
            if (!sale || !sale.items) return;
            sale.items.forEach(item => {
                const id = item.id || item.productId || item.product_id;
                const qty = parseInt(item.quantity || item.qty || 1);
                const safeQty = isNaN(qty) ? 0 : qty;
                if (!id) return;

                const upperId = String(id).toUpperCase();

                if (iceCreamProductIds.has(upperId)) {
                    iceQty += safeQty;
                    if (!iceName) {
                        iceName = item.name || item.productName || item.product_name || 'Ice Cream';
                    }
                }

                if (kekLapisProductIds.has(upperId)) {
                    cakeQty += safeQty;
                }
            });
        });

        _iceCreamSales = { date, iceQty, iceName, cakeQty, error: null };

        // 渲染：🍦冰淇淋数量 + 🍰kek lapis 分类总数量
        listEl.innerHTML = `
            <div style="display:flex; align-items:center; justify-content:center; gap:18px; width:100%; padding:2px 6px;">
                <div style="display:flex; flex-direction:column; align-items:center; gap:1px;">
                    <span style="font-size:30px; line-height:1;">🍦</span>
                    <span style="font-size:18px; font-weight:800; color:var(--ios-label); line-height:1.2;">${iceQty}</span>
                </div>
                <div style="width:1px; height:34px; background:var(--ios-gray-5);"></div>
                <div style="display:flex; flex-direction:column; align-items:center; gap:1px;">
                    <span style="font-size:30px; line-height:1;">🍰</span>
                    <span style="font-size:18px; font-weight:800; color:var(--ios-label); line-height:1.2;">${cakeQty}</span>
                </div>
            </div>
        `;

    } catch (err) {
        console.error('Failed to load ice cream sales:', err);
        _iceCreamSales = { date, iceQty: 0, iceName: null, cakeQty: 0, error: err };
        listEl.innerHTML = '<div class="top3-empty">加载失败</div>';
    }
}

// 点击卡片 → 弹窗显示详情
function openIceCreamModal() {
    const modal = document.getElementById('top3Modal');
    const title = document.getElementById('top3ModalTitle');
    const body = document.getElementById('top3ModalBody');
    if (!modal || !title || !body) return;

    title.textContent = 'Ole Ole Baru — 今日销量';

    const { iceQty, iceName, cakeQty } = _iceCreamSales;

    body.innerHTML = `
        <div style="display:flex; align-items:center; justify-content:center; gap:32px; padding:24px 0;">
            <div style="display:flex; flex-direction:column; align-items:center; gap:8px;">
                <span style="font-size:56px; line-height:1;">🍦</span>
                <div style="font-size:14px; font-weight:600; color:var(--ios-label);">Soft Ice Cream</div>
                <div style="font-size:30px; font-weight:800; color:var(--ios-blue);">${iceQty || 0} <span style="font-size:15px; font-weight:600;">件</span></div>
            </div>
            <div style="width:1px; align-self:stretch; background:var(--ios-gray-5);"></div>
            <div style="display:flex; flex-direction:column; align-items:center; gap:8px;">
                <span style="font-size:56px; line-height:1;">🍰</span>
                <div style="font-size:14px; font-weight:600; color:var(--ios-label);">Kek Lapis</div>
                <div style="font-size:30px; font-weight:800; color:var(--ios-blue);">${cakeQty || 0} <span style="font-size:15px; font-weight:600;">件</span></div>
            </div>
        </div>
        <div style="text-align:center; font-size:12px; color:var(--ios-gray-1);">Store 15 · 今日销量</div>
    `;

    modal.style.display = 'flex';
}

// ====== TOP 3 MODAL ======

// Store the full aggregated data so modal can read it
let _top3QtyData = [];   // [{name, qty}]
let _top3RevData = [];   // [{name, rev}]

// Override loadTopProductsStats to also cache full data for modal
const _origLoadTopProductsStats = loadTopProductsStats;
loadTopProductsStats = async function (date) {
    const qtyEl = document.getElementById('top3QtyList');
    const revEl = document.getElementById('top3RevenueList');
    if (!qtyEl) return;

    qtyEl.innerHTML = '<div class="top3-empty">Loading...</div>';
    if (revEl) revEl.innerHTML = '<div class="top3-empty">Loading...</div>';

    try {
        const datePath = getDatePathFromString(date);
        const storeIds = Object.keys(storesData);

        const results = await Promise.all(
            storeIds.map(storeId =>
                firebase.database()
                    .ref(`sales/${storeId}/${datePath.path}`)
                    .once('value')
                    .then(snap => snap.val() || {})
                    .catch(() => ({}))
            )
        );

        const qtyMap = {};
        const revMap = {};

        results.forEach(storeSales => {
            Object.values(storeSales).forEach(sale => {
                if (!sale || !sale.items) return;
                sale.items.forEach(item => {
                    const name = (item.name || item.productName || item.product_name || 'Unknown').trim();
                    const qty = parseInt(item.quantity || item.qty || 1);
                    const price = parseFloat(item.price || item.unit_price || 0);
                    const subtotal = parseFloat(item.subtotal || item.total || 0) || (price * qty);

                    if (!qtyMap[name]) qtyMap[name] = 0;
                    if (!revMap[name]) revMap[name] = 0;
                    qtyMap[name] += qty;
                    revMap[name] += subtotal;
                });
            });
        });

        // Cache full sorted arrays
        _top3QtyData = Object.entries(qtyMap).sort((a, b) => b[1] - a[1]).map(([name, qty]) => ({ name, qty }));
        _top3RevData = Object.entries(revMap).sort((a, b) => b[1] - a[1]).map(([name, rev]) => ({ name, rev }));

        const rankClasses = ['r1', 'r2', 'r3'];

        // Render compact top 3 in cards
        const topQty = _top3QtyData.slice(0, 3);
        qtyEl.innerHTML = topQty.length === 0
            ? '<div class="top3-empty">暂无数据</div>'
            : topQty.map(({ name, qty }, i) => `
                <div class="top3-item">
                    <span class="top3-rank ${rankClasses[i]}">${i + 1}</span>
                    <span class="top3-name" title="${name}">${name}</span>
                    <span class="top3-val">${qty} 件</span>
                </div>`).join('');

        const topRev = _top3RevData.slice(0, 3);
        if (revEl) {
            revEl.innerHTML = topRev.length === 0
                ? '<div class="top3-empty">暂无数据</div>'
                : topRev.map(({ name, rev }, i) => `
                    <div class="top3-item">
                        <span class="top3-rank ${rankClasses[i]}">${i + 1}</span>
                        <span class="top3-name" title="${name}">${name}</span>
                        <span class="top3-val" style="color:#34C759;">RM ${rev.toFixed(2)}</span>
                    </div>`).join('');
        }

    } catch (err) {
        console.error('Failed to load top products stats:', err);
        qtyEl.innerHTML = '<div class="top3-empty">加载失败</div>';
        if (revEl) revEl.innerHTML = '<div class="top3-empty">加载失败</div>';
    }
};

// Open the Top 3 modal
function openTop3Modal(type) {
    const modal = document.getElementById('top3Modal');
    const title = document.getElementById('top3ModalTitle');
    const body = document.getElementById('top3ModalBody');
    if (!modal || !title || !body) return;

    const rankColors = ['#FFD700', '#C0C0C0', '#CD7F32'];
    const rankTextColors = ['#7a5c00', '#555', '#fff'];

    if (type === 'qty') {
        title.textContent = '今日 Top 10 — 数量排行';

        if (_top3QtyData.length === 0) {
            body.innerHTML = '<p style="text-align:center;color:var(--ios-gray-1);padding:30px 0;">暂无数据</p>';
        } else {
            body.innerHTML = _top3QtyData
                .slice(0, 10)   // ✅ 只取前10
                .map(({ name, qty }, i) => `
                <div style="
                    display:flex; align-items:center; gap:12px;
                    padding:14px 0;
                    border-bottom:0.5px solid var(--ios-gray-5);
                ">
                    <div style="
                        width:28px; height:28px; border-radius:50%; flex-shrink:0;
                        background:${rankColors[i] || '#e5e5ea'};
                        color:${rankTextColors[i] || '#333'};
                        display:flex; align-items:center; justify-content:center;
                        font-weight:700; font-size:13px;
                    ">${i + 1}</div>

                    <div style="flex:1; font-size:14px; font-weight:600; color:var(--ios-label); line-height:1.4;">
                        ${name}
                    </div>

                    <div style="font-size:15px; font-weight:700; color:var(--ios-blue); white-space:nowrap;">
                        ${qty} 件
                    </div>
                </div>
            `).join('');
        }

    } else {

        title.textContent = '今日 Top 10 — 总金额排行';

        if (_top3RevData.length === 0) {
            body.innerHTML = '<p style="text-align:center;color:var(--ios-gray-1);padding:30px 0;">暂无数据</p>';
        } else {
            body.innerHTML = _top3RevData
                .slice(0, 10)   // ✅ 只取前10
                .map(({ name, rev }, i) => `
                <div style="
                    display:flex; align-items:center; gap:12px;
                    padding:14px 0;
                    border-bottom:0.5px solid var(--ios-gray-5);
                ">
                    <div style="
                        width:28px; height:28px; border-radius:50%; flex-shrink:0;
                        background:${rankColors[i] || '#e5e5ea'};
                        color:${rankTextColors[i] || '#333'};
                        display:flex; align-items:center; justify-content:center;
                        font-weight:700; font-size:13px;
                    ">${i + 1}</div>

                    <div style="flex:1; font-size:14px; font-weight:600; color:var(--ios-label); line-height:1.4;">
                        ${name}
                    </div>

                    <div style="font-size:15px; font-weight:700; color:#34C759; white-space:nowrap;">
                        RM ${rev.toFixed(2)}
                    </div>
                </div>
            `).join('');
        }
    }

    modal.style.display = 'flex';
}

// Close the Top 3 modal
function closeTop3Modal() {
    const modal = document.getElementById('top3Modal');
    if (modal) modal.style.display = 'none';
}

// ==== FLIGHTS SYSTEM IMPLEMENTATION ==== //
const AERODATABOX_API_KEY  = 'c69d3f33bamshf7767ebd0b81927p146247jsn01d73a7a775b';
const AERODATABOX_API_HOST = 'aerodatabox.p.rapidapi.com';
const AIRPORT_IATA = 'BKI';

async function initFlightsSystem() {
    const todayStr = getCurrentDate();
    const flightCacheRef = firebase.database().ref('flight_cache');

    try {
        const snapshot = await flightCacheRef.once('value');
        const cacheData = snapshot.val() || {};
        const lastFetchDate = cacheData.last_fetch_date || '';

        if (lastFetchDate !== todayStr) {
            // 今天还没抓过 → 抓取（每天只抓一次，节省 API 配额）
            await fetchAeroDataBoxFlights(flightCacheRef, todayStr);
        } else {
            // 今天已抓过 → 直接读 Firebase 缓存，不再消耗 API 次数
            renderFlightsUI(cacheData.flights_data || [], cacheData.last_update_timestamp || '--');
        }
    } catch (err) {
        console.error('Flights system err:', err);
    }
}

// 将 AeroDataBox 的 status 字符串映射到我们内部的 status 值
function _mapAeroStatus(s) {
    switch (s) {
        case 'Departed':               return 'active';
        case 'EnRoute':                return 'active';
        case 'Landed':                 return 'landed';
        case 'Arrived':                return 'landed';
        case 'Canceled':               return 'cancelled';
        case 'Delayed':                return 'delayed';
        case 'GateClosed':             return 'scheduled';
        case 'CheckIn':                return 'scheduled';
        case 'Expected':               return 'scheduled';
        case 'Scheduled':              return 'scheduled';
        default:                       return (s || 'unknown').toLowerCase();
    }
}

async function fetchAeroDataBoxFlights(firebaseRef, todayStr) {
    try {
        // ── Step 1: 分两个时间窗抓取全天数据 ─────────────────────────────
        // AeroDataBox 每次请求最多 12 小时，所以分两段覆盖全天
        // 直接调用 RapidAPI（RapidAPI 所有 API 均支持浏览器 CORS）
        const timeWindows = [
            { from: `${todayStr}T00:00`, to: `${todayStr}T11:59` },
            { from: `${todayStr}T12:00`, to: `${todayStr}T23:59` }
        ];
        const allRaw = [];

        for (const slot of timeWindows) {
            try {
                const url = `https://aerodatabox.p.rapidapi.com/flights/airports/iata/${AIRPORT_IATA}/${slot.from}/${slot.to}?withLeg=true&direction=Departure&withCancelled=false&withCodeshared=false&withCargo=false&withPrivate=false&withLocation=false`;
                const res = await fetch(url, {
                    headers: {
                        'X-RapidAPI-Key':  AERODATABOX_API_KEY,
                        'X-RapidAPI-Host': AERODATABOX_API_HOST
                    }
                });
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const json = await res.json();
                const batch = json?.departures || [];
                console.log(`[Flights] AeroDataBox ${slot.from}→${slot.to}: ${batch.length} 班次`);
                allRaw.push(...batch);

                // 添加 1.2 秒的延迟，防止触发 RapidAPI 每秒速率限制报错
                await new Promise(r => setTimeout(r, 1200));
            } catch (e) {
                console.warn(`[Flights] 时间窗 ${slot.from} 失败:`, e);
                // 第二段失败不影响第一段已有的数据
            }
        }

        if (allRaw.length === 0) throw new Error('No flight data returned');

        // ── Step 2: 过滤 + 去重 ──────────────────────────────────────────
        // AeroDataBox 的过滤参数已在 URL 中指定 (withCodeshared=false, withCargo=false)
        const seenPhysicalFlights = new Set();
        const finalMap = new Map(); // 用 Map 做唯一航班号的终极覆盖去重

        allRaw.forEach(f => {
            if (f.isCargo === true) return;
            if (f.codeshareStatus === 'IsCodeshare') return;
            if (f.status === 'Canceled' || f.status === 'Cancelled') return;

            // 过滤那些连目的地或航空公司都不属于(Unknown)的 "测试/无效航班"
            if (!f.arrival?.airport?.name && !f.arrival?.airport?.iata) return;
            if (!f.airline?.name && !f.airline?.iata) return;

            const iata = (f.number || '').replace(/\s+/g, ''); // "AK 5110" → "AK5110"
            if (!iata) return;

            // 终极拦截隐藏的 Codeshare：同一时间飞同一目的地
            const scheduledTime = f.departure?.scheduledTime?.local || '';
            const arrivalDest = f.arrival?.airport?.iata || f.arrival?.airport?.name || '';
            const physicalKey = `${scheduledTime}_${arrivalDest}`;
            
            if (seenPhysicalFlights.has(physicalKey) && !finalMap.has(iata)) {
                return; // 重复物理航班
            }
            seenPhysicalFlights.add(physicalKey);

            // 如果有同一个航班号出现了两次（比如航空公司修改了时间，发了两次数据），覆盖保留最后一条
            finalMap.set(iata, f);
        });

        const flightsData = Array.from(finalMap.values())
            .map(f => {
                const flightIata   = (f.number || '').replace(/\s+/g, '');
                const airlineIata  = f.airline?.iata || flightIata.substring(0, 2).toUpperCase() || '';
                const scheduledRaw = f.departure?.scheduledTime?.local || '';
                // AeroDataBox local time: "2024-04-10 08:10+08:00"
                // substring(11,16) → "08:10"，和我们的渲染逻辑完全兼容

                // 状态映射
                const flight_status = _mapAeroStatus(f.status);

                return {
                    flight_date:       todayStr,
                    flight_status:     flight_status,
                    airline:           f.airline?.name || 'Unknown',
                    airline_iata:      airlineIata,
                    flight_iata:       flightIata,
                    departure_iata:    f.departure?.airport?.iata    || AIRPORT_IATA,
                    departure_airport: f.departure?.airport?.name    || '',
                    destination:       f.arrival?.airport?.iata      || '?',
                    dest_name:         f.arrival?.airport?.shortName || f.arrival?.airport?.name || 'Unknown',
                    timezone:          '',
                    scheduled:         scheduledRaw
                };
            });

        // ── Step 3: 按计划出发时间排序 ────────────────────────────────────
        flightsData.sort((a, b) => {
            const ta = a.scheduled ? String(a.scheduled).substring(11, 16) : '99:99';
            const tb = b.scheduled ? String(b.scheduled).substring(11, 16) : '99:99';
            return ta.localeCompare(tb);
        });

        console.log(`[Flights] 原始 ${allRaw.length} 条 → 去除 codeshare 后 ${flightsData.length} 班次`);

        // ── Step 4: 存入 Firebase ─────────────────────────────────────────
        const now = new Date();
        const timestamp =
            now.getFullYear() + '-' +
            String(now.getMonth() + 1).padStart(2, '0') + '-' +
            String(now.getDate()).padStart(2, '0') + ' ' +
            String(now.getHours()).padStart(2, '0') + ':' +
            String(now.getMinutes()).padStart(2, '0');

        await firebaseRef.set({
            last_fetch_date: todayStr,
            last_update_timestamp: timestamp,
            flights_data: flightsData
        });

        renderFlightsUI(flightsData, timestamp);
        if (window.showToast) window.showToast(`✅ ${flightsData.length} flights loaded`);

    } catch (e) {
        console.error('[Flights] 抓取失败，读取旧缓存:', e);
        if (window.showToast) window.showToast('⚠️ 获取航班失败，读取旧数据');
        const snapshot = await firebaseRef.once('value');
        if (snapshot.exists()) {
            const d = snapshot.val();
            renderFlightsUI(d.flights_data || [], d.last_update_timestamp || '--');
        } else {
            renderFlightsUI([], '--');
        }
    }
}


// 全局存储，供 filterFlights 使用
// 每个条目为 { html, timeStr, departed } 对象
let _flightsDomestic = [];
let _flightsIntl = [];
let _flightsAll = [];

function renderFlightsUI(flightsData, lastUpdateStr) {
    // 数据在 fetch 阶段已去除 codeshare，这里只需验证 departure_iata
    const departingFlights = (flightsData || []).filter(f => {
        if (f.departure_iata) return f.departure_iata === 'BKI';
        return f.destination && f.destination !== 'BKI';
    });

    // ── 1. 顶部卡片计数器（动画） ──────────────────────────────────
    const flightCountEl = document.getElementById('totalFlights');
    if (flightCountEl) {
        let cur = 0;
        const target = departingFlights.length;
        const speed = Math.ceil(target / 30) || 1;
        const anim = setInterval(() => {
            cur += speed;
            if (cur >= target) { cur = target; clearInterval(anim); }
            flightCountEl.innerText = cur;
        }, 30);
    }

    // ── 2. 按时间排序 ──────────────────────────────────────────────
    departingFlights.sort((a, b) => {
        const tA = a.scheduled ? String(a.scheduled).substring(11, 16) : '99:99';
        const tB = b.scheduled ? String(b.scheduled).substring(11, 16) : '99:99';
        return tA.localeCompare(tB);
    });

    // ── 3. 建立 domestic / intl 分组 ──────────────────────────────
    const MY_AIRPORTS = [
        // 半岛马来西亚
        'KUL', 'SZB', 'PEN', 'JHB', 'KBR', 'TGG', 'AOR', 'LGK', 'KUA', 'IPH', 'MKZ',
        // 沙巴 Sabah
        'BKI', 'SDK', 'TWU', 'LDU', 'MYD', 'GSA', 'PAY', 'KGU', 'SPT',
        // 沙捞越 Sarawak
        'KCH', 'MYY', 'BTU', 'SBW', 'LMN', 'LBU', 'MZV', 'ODN', 'BBN', 'BKM', 'SMM', 'RPH'
    ];

    _flightsDomestic = [];
    _flightsIntl = [];
    _flightsAll = [];

    // 当前本地时间（HH:MM）用于判断是否已起飞
    const _now = new Date();
    const _nowMins = _now.getHours() * 60 + _now.getMinutes();

    departingFlights.forEach(f => {
        let isDom = false;
        if (f.timezone && (f.timezone.includes('Kuala_Lumpur') || f.timezone.includes('Kuching'))) {
            isDom = true;
        } else if (MY_AIRPORTS.includes(f.destination)) {
            isDom = true;
        }

        let timeStr = '--:--';
        if (f.scheduled) timeStr = String(f.scheduled).substring(11, 16);

        // ── 判断是否已起飞（scheduled time < 当前时间，或 status 为 landed/active/cancelled） ──
        let flightMins = 9999;
        if (timeStr !== '--:--') {
            const parts = timeStr.split(':');
            flightMins = parseInt(parts[0]) * 60 + parseInt(parts[1]);
        }
        const hasDeparted = (f.flight_status === 'landed' || f.flight_status === 'active')
            || (f.flight_status !== 'cancelled' && flightMins < _nowMins);

        // 状态颜色
        let sColor = '#34C759';
        if (f.flight_status === 'cancelled') sColor = '#FF3B30';
        else if (f.flight_status === 'delayed') sColor = '#FF9500';
        else if (f.flight_status === 'landed') sColor = '#8E8E93';
        else if (f.flight_status === 'active') sColor = '#007AFF';

        const arrAirport = f.dest_name || f.destination;

        // ── 取消了卡片的淡化(opacity)和删除线，保持清晰可见 ──────
        const cardStyle = `background:var(--ios-tertiary-background); padding:9px 12px;
                           border-radius:10px; border:0.5px solid var(--ios-gray-4);
                           display:flex; align-items:center; gap:10px; margin-bottom:6px;
                           position:relative;`;

        const timeStyle = `font-weight:800; font-size:14px; color:var(--ios-label); line-height:1.1;`;

        const departedBadge = hasDeparted
            ? `<div style="position:absolute; top:5px; right:7px;
                           font-size:9px; font-weight:700; letter-spacing:0.5px;
                           color:#8E8E93; opacity:0.75;">DEPARTED</div>`
            : '';

        const cardHtml = `
            <div class="flight-card${hasDeparted ? ' flight-departed' : ' flight-upcoming'}"
                 data-time="${timeStr}"
                 style="${cardStyle}">
                ${departedBadge}
                <!-- 时间 + 航班号 -->
                <div style="flex-shrink:0; min-width:52px; text-align:center;">
                    <div style="${timeStyle}">${timeStr}</div>
                    <div style="font-size:10px; font-weight:600; color:var(--ios-blue); margin-top:1px;">${f.flight_iata || '---'}</div>
                </div>
                <!-- 分隔线 -->
                <div style="width:0.5px; height:32px; background:var(--ios-gray-5); flex-shrink:0;"></div>
                <!-- 目的地 + 航空公司 -->
                <div style="flex:1; min-width:0; display:flex; align-items:center; gap:8px;">
                    ${f.airline_iata ? `
                    <div style="flex-shrink:0; width:28px; height:28px; background:#fff; border-radius:6px; box-shadow:0 1px 2px rgba(0,0,0,0.05); display:flex; align-items:center; justify-content:center; overflow:hidden;">
                        <img src="https://images.kiwi.com/airlines/64x64/${f.airline_iata}.png" style="width:24px; height:24px; object-fit:contain;" onerror="this.parentElement.style.display='none';">
                    </div>` : ''}
                    <div style="flex:1; min-width:0;">
                        <div style="font-size:13px; font-weight:700; color:var(--ios-label); white-space:nowrap;
                                    overflow:hidden; text-overflow:ellipsis;">${arrAirport}</div>
                        <div style="font-size:10px; color:var(--ios-gray-1); margin-top:1px; white-space:nowrap;
                                    overflow:hidden; text-overflow:ellipsis;">${f.airline} · ${f.departure_iata || 'BKI'} → ${f.destination}</div>
                    </div>
                </div>
                <!-- 状态 -->
                <div style="flex-shrink:0; margin-top:${hasDeparted ? '0' : '0'}px;">
                    <div style="font-size:10px; font-weight:700; padding:3px 7px; border-radius:8px;
                                background:${sColor}20; color:${sColor}; text-transform:uppercase; white-space:nowrap;">
                        ${f.flight_status || 'unknown'}
                    </div>
                </div>
            </div>`;

        const entry = { html: cardHtml, timeStr, departed: hasDeparted };

        if (isDom) _flightsDomestic.push(entry);
        else _flightsIntl.push(entry);
        _flightsAll.push(entry);
    });

    // ── 4. 更新统计栏 ──────────────────────────────────────────────
    const statTotal = document.getElementById('statTotal');
    const statDomestic = document.getElementById('statDomestic');
    const statIntl = document.getElementById('statIntl');
    // Show only upcoming count in stats strip
    const upcomingAll = _flightsAll.filter(e => !e.departed).length;
    const upcomingDom = _flightsDomestic.filter(e => !e.departed).length;
    const upcomingIntl = _flightsIntl.filter(e => !e.departed).length;
    if (statTotal) statTotal.textContent = departingFlights.length;
    if (statDomestic) statDomestic.textContent = _flightsDomestic.length;
    if (statIntl) statIntl.textContent = _flightsIntl.length;

    // ── 5. 初始渲染（默认 All） ────────────────────────────────────
    filterFlights('all');

    // ── 6. 更新最后更新时间 + 数据覆盖范围诊断 ────────────────────
    const lastUpdateEl = document.getElementById('flightsLastUpdated');
    if (lastUpdateEl) {
        // 计算数据中最早 / 最晚的 scheduled 时间
        const times = departingFlights
            .map(f => f.scheduled ? String(f.scheduled).substring(11, 16) : null)
            .filter(Boolean)
            .sort();
        const coverageStr = times.length >= 2
            ? `（覆盖 ${times[0]} – ${times[times.length - 1]}）`
            : '';
        lastUpdateEl.innerHTML =
            `最后更新时间：${lastUpdateStr}` +
            (coverageStr
                ? `<br><span style="font-size:10px;color:var(--ios-gray-1);">📊 数据覆盖 ${times[0]} – ${times[times.length - 1]}，共 ${departingFlights.length} 班</span>`
                : '');
    }
}

// ── 辅助：渲染航班列表，并在 DOM 更新后自动滚动到第一个未起飞的航班 ──
function _renderFlightCards(entries, headerHtml) {
    const flightsList = document.getElementById('flightsList');
    if (!flightsList) return;

    let html = headerHtml || '';
    entries.forEach(e => { html += e.html; });
    flightsList.innerHTML = html;

    // 自动滚动到第一个未起飞航班（.flight-upcoming）
    requestAnimationFrame(() => {
        const firstUpcoming = flightsList.querySelector('.flight-upcoming');
        if (firstUpcoming) {
            const body = document.getElementById('flightsModalBody');
            if (body) {
                // header offset inside body
                const bodyTop = body.getBoundingClientRect().top;
                const cardTop = firstUpcoming.getBoundingClientRect().top;
                const offset = cardTop - bodyTop + body.scrollTop - 8; // 8px padding buffer
                body.scrollTo({ top: offset, behavior: 'smooth' });
            }
        }
    });
}

// ── Filter Tab 切换 ────────────────────────────────────────────────
let _currentFlightFilter = 'all';
function filterFlights(type) {
    _currentFlightFilter = type;

    // 更新 Tab 样式
    ['all', 'domestic', 'intl'].forEach(t => {
        const btn = document.getElementById('ftab-' + t);
        if (!btn) return;
        if (t === type) {
            btn.style.background = 'var(--ios-blue)';
            btn.style.color = '#fff';
        } else {
            btn.style.background = 'var(--ios-gray-6)';
            btn.style.color = 'var(--ios-label)';
        }
    });

    // 渲染列表
    const flightsList = document.getElementById('flightsList');
    if (!flightsList) return;

    const total = _flightsDomestic.length + _flightsIntl.length;

    if (total === 0) {
        flightsList.innerHTML = '<div style="text-align:center; padding:40px 0; color:var(--ios-gray-1); font-size:14px;">No departing flights found.</div>';
        return;
    }

    if (type === 'all') {
        if (_flightsAll.length === 0) {
            flightsList.innerHTML = '<div style="text-align:center; padding:40px 0; color:var(--ios-gray-1); font-size:14px;">No departing flights found.</div>';
            return;
        }
        _renderFlightCards(_flightsAll);
    } else if (type === 'domestic') {
        if (_flightsDomestic.length === 0) {
            flightsList.innerHTML = '<div style="text-align:center; padding:40px 0; color:var(--ios-gray-1); font-size:14px;">No domestic flights found.</div>';
            return;
        }
        _renderFlightCards(_flightsDomestic, `<div style="font-size:12px; font-weight:700; color:var(--ios-gray-1); padding:8px 4px 6px;">Domestic (${_flightsDomestic.length})</div>`);
    } else if (type === 'intl') {
        if (_flightsIntl.length === 0) {
            flightsList.innerHTML = '<div style="text-align:center; padding:40px 0; color:var(--ios-gray-1); font-size:14px;">No international flights found.</div>';
            return;
        }
        _renderFlightCards(_flightsIntl, `<div style="font-size:12px; font-weight:700; color:var(--ios-gray-1); padding:8px 4px 6px;">International (${_flightsIntl.length})</div>`);
    }
}

function openFlightsModal() {
    const modal = document.getElementById('flightsModal');
    if (modal) {
        modal.style.display = 'flex';
        // 打开 modal 后重新触发滚动，确保 modal 已经可见才能正确计算 getBoundingClientRect
        requestAnimationFrame(() => {
            const flightsList = document.getElementById('flightsList');
            const body = document.getElementById('flightsModalBody');
            if (!flightsList || !body) return;
            const firstUpcoming = flightsList.querySelector('.flight-upcoming');
            if (firstUpcoming) {
                const bodyTop = body.getBoundingClientRect().top;
                const cardTop = firstUpcoming.getBoundingClientRect().top;
                const offset = cardTop - bodyTop + body.scrollTop - 8;
                body.scrollTo({ top: offset, behavior: 'smooth' });
            }
        });
    }
}

function closeFlightsModal() {
    const modal = document.getElementById('flightsModal');
    if (modal) modal.style.display = 'none';
}

// ==========================================
// 🚀 Refresh Flights Action
// ==========================================
window.refreshFlightsAction = async function () {
    if (window.showToast) window.showToast('↻ 正在强制刷新航班数据...');
    const btn = document.querySelector('button[title="Refresh Flights"]');
    if (btn) btn.style.opacity = '0.5';

    try {
        const flightsList = document.getElementById('flightsList');
        if (flightsList) flightsList.innerHTML = '<div class="loading"><div class="spinner"></div>Loading new flights...</div>';
        
        // 删除当天的缓存，强制让系统重新请求 API
        await firebase.database().ref('flight_cache').remove();
        
        // 我们需要把本地维护的标志清空，才会触发 initFlightsSystem 请求数据并保存
        // 它的机制是读取缓存时间，如果等于今天就不抓。
        await initFlightsSystem();
        
        if (window.showToast) window.showToast('✅ 航班数据已更新！');
    } catch (e) {
        console.error('Refresh Failed:', e);
        if (window.showToast) window.showToast('❌ 刷新失败，请稍后再试');
    } finally {
        if (btn) btn.style.opacity = '1';
    }
};

// ==========================================
// 🚀 Product Stock Layout Selector
// ==========================================
window.productLayout = localStorage.getItem('productLayout') || 'grid';

window.setProductLayout = function (layout) {
    window.productLayout = layout;
    localStorage.setItem('productLayout', layout);
    
    const gridBtn = document.getElementById('layoutGridBtn');
    const listBtn = document.getElementById('layoutListBtn');
    const productList = document.getElementById('productList');
    
    if (!productList) return;
    
    if (layout === 'grid') {
        gridBtn?.classList.add('active');
        listBtn?.classList.remove('active');
        productList.classList.add('grid-layout');
        productList.classList.remove('list-layout');
    } else {
        gridBtn?.classList.remove('active');
        listBtn?.classList.add('active');
        productList.classList.add('list-layout');
        productList.classList.remove('grid-layout');
    }
    
    if (typeof hapticFeedback === 'function') hapticFeedback();
    
    // Re-filter products to ensure correct render
    filterProducts();
};

window.syncProductLayout = function () {
    const layout = localStorage.getItem('productLayout') || 'grid';
    window.productLayout = layout;
    
    const gridBtn = document.getElementById('layoutGridBtn');
    const listBtn = document.getElementById('layoutListBtn');
    const productList = document.getElementById('productList');
    
    if (!productList) return;
    
    if (layout === 'grid') {
        gridBtn?.classList.add('active');
        listBtn?.classList.remove('active');
        productList.classList.add('grid-layout');
        productList.classList.remove('list-layout');
    } else {
        gridBtn?.classList.remove('active');
        listBtn?.classList.add('active');
        productList.classList.add('list-layout');
        productList.classList.remove('grid-layout');
    }
};