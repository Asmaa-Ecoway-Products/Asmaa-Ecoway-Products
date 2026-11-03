// admin.js - لوحة تحكم Asmaa Ecoway

const SUPABASE_URL = 'https://oybviqlrlsprjrhjftvs.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im95YnZpcWxybHNwcmpyaGpmdHZzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzY5ODgyMzAsImV4cCI6MjA5MjU2NDIzMH0.rPDNAZe9DNTi3eQd3L_lnLrEgQ8g8uwr6GAWhnydVIc';
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

let allProducts = [];
let allApplications = [];
let allOrders = [];
let activeApplicationId = null;
let activeOrderId = null;
let isSupabaseAppsTableReady = false;
let isSupabaseOrdersTableReady = false;

// ==================== Toast Notifications ====================
const AdminToast = {
    show(message, type = 'success') {
        let container = document.getElementById('admin-toast-container');
        if (!container) {
            container = document.createElement('div');
            container.id = 'admin-toast-container';
            container.style.cssText = 'position:fixed;top:20px;left:50%;transform:translateX(-50%);z-index:999999;display:flex;flex-direction:column;gap:10px;pointer-events:none;';
            document.body.appendChild(container);
        }
        
        const toast = document.createElement('div');
        const bg = type === 'success' ? '#2d5a27' : (type === 'error' ? '#dc2626' : '#ea580c');
        toast.style.cssText = `background:${bg};color:white;padding:12px 24px;border-radius:12px;font-weight:bold;box-shadow:0 10px 25px rgba(0,0,0,0.2);animation:toastIn 0.3s cubic-bezier(0.25,0.8,0.25,1);`;
        toast.innerHTML = message;
        
        container.appendChild(toast);
        setTimeout(() => {
            toast.style.animation = 'toastOut 0.3s cubic-bezier(0.25,0.8,0.25,1) forwards';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
};

if (!document.getElementById('toast-keyframes')) {
    const s = document.createElement('style');
    s.id = 'toast-keyframes';
    s.innerHTML = `@keyframes toastIn{from{opacity:0;transform:translateY(-20px)}to{opacity:1;transform:translateY(0)}} @keyframes toastOut{from{opacity:1;transform:translateY(0)}to{opacity:0;transform:translateY(-20px)}}`;
    document.head.appendChild(s);
}

// ==================== Loader ====================
function showLoader(text = 'جاري التحميل...') {
    document.getElementById('global-loader').classList.remove('hidden');
    document.getElementById('loader-text').innerText = text;
}
function hideLoader() {
    document.getElementById('global-loader').classList.add('hidden');
}

// ==================== Auth ====================
window.loginUser = async function() {
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    showLoader('جاري تسجيل الدخول...');
    try {
        const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) throw error;
        checkAuthStatus();
        AdminToast.show('تم تسجيل الدخول بنجاح');
    } catch (error) {
        AdminToast.show('بيانات الدخول غير صحيحة', 'error');
    } finally {
        hideLoader();
    }
};

window.logout = async function() {
    showLoader('جاري الخروج...');
    await supabaseClient.auth.signOut();
    hideLoader();
    document.getElementById('admin-panel').classList.add('hidden');
    document.getElementById('login-screen').classList.replace('hidden', 'flex');
    AdminToast.show('تم تسجيل الخروج');
};

async function checkAuthStatus() {
    const { data: { session } } = await supabaseClient.auth.getSession();
    if (session) {
        document.getElementById('login-screen').classList.replace('flex', 'hidden');
        document.getElementById('admin-panel').classList.remove('hidden');
        fetchProducts();
        fetchApplications();
        fetchOrders();
        startRealtimeEngine();
    } else {
        document.getElementById('admin-panel').classList.add('hidden');
        document.getElementById('login-screen').classList.replace('hidden', 'flex');
    }
}

// ==================== Dashboard & Products ====================
async function fetchProducts() {
    showLoader('جاري جلب المنتجات...');
    try {
        const { data, error } = await supabaseClient.from('products').select('*').order('created_at', { ascending: false });
        if (error) throw error;
        allProducts = data || [];
        updateStats();
        renderTable();
    } catch (error) {
        AdminToast.show('خطأ في جلب البيانات: ' + error.message, 'error');
    } finally {
        hideLoader();
    }
}

function updateStats() {
    document.getElementById('stat-total').innerText = allProducts.length;
    document.getElementById('stat-featured').innerText = allProducts.filter(p => p.category === 'featured').length;
    document.getElementById('stat-out').innerText = allProducts.filter(p => p.stock <= 0).length;
    
    const value = allProducts.reduce((sum, p) => sum + (p.price * Math.max(0, p.stock || 0)), 0);
    document.getElementById('stat-value').innerText = value.toLocaleString() + ' ج.م';
}

function renderTable() {
    const tbody = document.getElementById('products-tbody');
    const searchTerm = document.getElementById('search-input').value.toLowerCase();
    const catFilter = document.getElementById('filter-category').value;
    
    let filtered = allProducts;
    if (searchTerm) filtered = filtered.filter(p => p.name.toLowerCase().includes(searchTerm));
    if (catFilter !== 'all') {
        if (catFilter === 'featured') {
            filtered = filtered.filter(p => p.category === 'featured');
        } else {
            filtered = filtered.filter(p => p.category === catFilter);
        }
    }

    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="text-center py-10 text-gray-400">لا توجد منتجات مطابقة</td></tr>';
        return;
    }

    const categoryNames = { 'featured': 'منتجات مميزة ⭐', 'home': 'فوط التنظيف', 'skin': 'تنظيف البشرة', 'perfume': 'شنط وعطور', 'natural': 'منظفات طبيعية', 'packages': 'باكدجات' };

    tbody.innerHTML = filtered.map(product => {
        const stock = product.stock || 0;
        let stockBadge = '';
        if (stock <= 0) stockBadge = '<span class="bg-red-100 text-red-700 px-3 py-1 rounded-full text-xs font-bold">نفذت الكمية (0)</span>';
        else if (stock <= 5) stockBadge = `<span class="bg-orange-100 text-orange-700 px-3 py-1 rounded-full text-xs font-bold">منخفض (${stock})</span>`;
        else stockBadge = `<span class="bg-green-100 text-green-700 px-3 py-1 rounded-full text-xs font-bold">متوفر (${stock})</span>`;

        const featuredBadge = product.category === 'featured' ? '<i class="ph-fill ph-star text-yellow-500 text-xl" title="مميز"></i>' : '<i class="ph ph-star text-gray-300 text-xl"></i>';
        const img = (product.images && product.images.length > 0) ? product.images[0] : (product.imageurl || '');

        return `
            <tr class="hover:bg-green-50/50 transition-colors">
                <td data-label="المنتج" class="px-6 py-4">
                    <div class="flex items-center gap-3">
                        <div class="w-12 h-12 rounded-xl bg-gray-100 overflow-hidden flex-shrink-0 border border-gray-200">
                            ${img ? `<img src="${img}" class="w-full h-full object-cover">` : '<div class="w-full h-full flex items-center justify-center"><i class="ph-fill ph-image text-gray-400"></i></div>'}
                        </div>
                        <span class="font-bold text-gray-800">${product.name}</span>
                    </div>
                </td>
                <td data-label="السعر" class="px-6 py-4 font-bold text-green-700">${product.price} ج.م</td>
                <td data-label="القسم" class="px-6 py-4 text-gray-600">${categoryNames[product.category] || product.category}</td>
                <td data-label="المخزون" class="px-6 py-4 text-center">${stockBadge}</td>
                <td data-label="إجراءات" class="px-6 py-4 text-center">
                    <div class="flex items-center justify-center gap-2">
                        <button onclick="editProduct('${product.id}')" class="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white transition-colors flex items-center justify-center"><i class="ph-bold ph-pencil-simple"></i></button>
                        <button onclick="deleteProduct('${product.id}')" class="w-8 h-8 rounded-lg bg-red-50 text-red-600 hover:bg-red-600 hover:text-white transition-colors flex items-center justify-center"><i class="ph-bold ph-trash"></i></button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

document.getElementById('search-input')?.addEventListener('input', renderTable);
document.getElementById('filter-category')?.addEventListener('change', renderTable);

window.toggleFeatured = async function(id, isFeatured) {
    try {
        const { error } = await supabaseClient.from('products').update({ is_featured: isFeatured }).eq('id', id);
        if (error) throw error;
        
        // Update local state instantly
        const idx = allProducts.findIndex(p => p.id === id);
        if (idx !== -1) allProducts[idx].is_featured = isFeatured;
        updateStats();
        renderTable();
        AdminToast.show(isFeatured ? 'تم التعيين كمنتج مميز' : 'تمت إزالة التمييز');
    } catch(e) {
        AdminToast.show('خطأ في التحديث', 'error');
    }
}

// ==================== Advanced Image Manager ====================
let currentFormImages = []; // Array of { type: 'existing'|'new', url?: string, file?: File, previewUrl?: string }
let sortableInstance = null;

function initSortable() {
    const grid = document.getElementById('image-preview-grid');
    if (!grid) return;
    if (sortableInstance) sortableInstance.destroy();
    if (typeof Sortable !== 'undefined') {
        sortableInstance = new Sortable(grid, {
            animation: 150,
            ghostClass: 'sortable-ghost',
            filter: '.img-delete-btn, .img-preview-actions',
            onEnd: function() {
                // Sync the array with DOM order
                const newOrder = [];
                const items = grid.querySelectorAll('.img-preview-item');
                items.forEach(el => {
                    const idx = parseInt(el.dataset.index);
                    if (!isNaN(idx) && currentFormImages[idx]) {
                        newOrder.push(currentFormImages[idx]);
                    }
                });
                currentFormImages = newOrder;
                renderImagePreview();
            }
        });
    }
}

function renderImagePreview() {
    const grid = document.getElementById('image-preview-grid');
    if (!grid) return;
    grid.innerHTML = currentFormImages.map((imgObj, idx) => {
        const src = imgObj.type === 'existing' ? imgObj.url : imgObj.previewUrl;
        return `
            <div class="img-preview-item" data-index="${idx}">
                <img src="${src}" alt="Preview">
                <div class="img-preview-actions">
                    <button type="button" class="img-delete-btn" onclick="removeImageFromForm(${idx})" title="حذف الصورة">
                        <i class="ph-bold ph-trash"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
    initSortable();
}

window.removeImageFromForm = function(index) {
    if (!confirm('هل أنت متأكد من حذف هذه الصورة؟')) return;
    const removed = currentFormImages.splice(index, 1)[0];
    if (removed && removed.type === 'new' && removed.previewUrl) {
        URL.revokeObjectURL(removed.previewUrl);
    }
    renderImagePreview();
}

async function compressImage(file, maxWidth = 1000, quality = 0.8) {
    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = (e) => {
            const img = new Image();
            img.src = e.target.result;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);
                canvas.toBlob((blob) => {
                    if (blob) {
                        const compressedFile = new File([blob], file.name, { type: 'image/jpeg', lastModified: Date.now() });
                        resolve(compressedFile);
                    } else resolve(file);
                }, 'image/jpeg', quality);
            };
            img.onerror = () => resolve(file);
        };
        reader.onerror = () => resolve(file);
    });
}

document.getElementById('p-image')?.addEventListener('change', async function(e) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    showLoader('جاري ضغط ومعالجة الصور...');
    try {
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            const compressed = await compressImage(file);
            currentFormImages.push({
                type: 'new',
                file: compressed,
                previewUrl: URL.createObjectURL(compressed)
            });
        }
        renderImagePreview();
    } catch(err) {
        console.error(err);
        AdminToast.show('حدث خطأ أثناء معالجة الصور', 'error');
    } finally {
        hideLoader();
        this.value = ''; // Reset input
    }
});

// ==================== Color Variations Management Logic ====================
window.toggleVariationsSection = function(checked) {
    const section = document.getElementById('variations-section');
    if (!section) return;
    if (checked) {
        section.classList.remove('hidden');
        const container = document.getElementById('variations-container');
        if (container && container.children.length === 0) {
            window.addVariationRow(); // Add an empty color card by default
        }
    } else {
        section.classList.add('hidden');
    }
};

window.addVariationRow = function(data = null) {
    const container = document.getElementById('variations-container');
    if (!container) return;
    
    const card = document.createElement('div');
    card.className = 'variation-card bg-white p-5 rounded-2xl border border-gray-200 shadow-sm relative group';
    
    const name = data ? (data.name || '') : '';
    const code = data ? (data.code || '#000000') : '#000000';
    const stock = data ? (data.stock !== undefined ? data.stock : 10) : 10;
    const sku = data ? (data.sku || '') : '';
    const priceDiff = data ? (data.priceDiff !== undefined ? data.priceDiff : 0) : 0;
    const images = data ? (data.images || []) : [];
    
    card.innerHTML = `
        <div class="absolute top-4 left-4">
            <button type="button" onclick="window.removeVariationRow(this)" class="w-8 h-8 rounded-lg bg-red-50 text-red-600 hover:bg-red-600 hover:text-white transition-all flex items-center justify-center" title="حذف هذا اللون">
                <i class="ph-bold ph-trash"></i>
            </button>
        </div>
        
        <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            <!-- Color Name -->
            <div>
                <label class="block text-xs font-bold text-gray-500 mb-1">اسم اللون *</label>
                <input type="text" value="${name}" class="v-name w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none text-xs font-bold" required placeholder="مثال: أسود، أبيض">
            </div>
            <!-- Color Picker & HEX -->
            <div>
                <label class="block text-xs font-bold text-gray-500 mb-1">كود اللون (HEX) *</label>
                <div class="flex gap-2">
                    <input type="color" value="${code}" class="v-color-picker w-9 h-9 p-0 bg-transparent border-0 cursor-pointer rounded-lg shrink-0" oninput="this.nextElementSibling.value = this.value">
                    <input type="text" value="${code}" class="v-color-hex w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none text-xs font-bold" required placeholder="#000000" oninput="this.previousElementSibling.value = this.value">
                </div>
            </div>
            <!-- Stock -->
            <div>
                <label class="block text-xs font-bold text-gray-500 mb-1">كمية المخزون *</label>
                <input type="number" min="0" value="${stock}" class="v-stock w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none text-xs font-bold text-left" dir="ltr" required>
            </div>
            <!-- SKU -->
            <div>
                <label class="block text-xs font-bold text-gray-500 mb-1">رمز الـ SKU (اختياري)</label>
                <input type="text" value="${sku}" class="v-sku w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none text-xs font-bold" placeholder="رمز المخزون">
            </div>
            <!-- Price Difference -->
            <div>
                <label class="block text-xs font-bold text-gray-500 mb-1">فرق السعر (اختياري)</label>
                <input type="number" value="${priceDiff}" class="v-price-diff w-full px-3 py-2 bg-gray-50 border border-gray-200 rounded-lg outline-none text-xs font-bold text-left" dir="ltr">
            </div>
        </div>
        
        <!-- Image Gallery for Variation -->
        <div class="mt-4 border-t border-gray-100 pt-3">
            <label class="block text-xs font-bold text-gray-500 mb-2">صور اللون الخاص بالمتغير</label>
            <div class="flex flex-wrap items-center gap-3">
                <!-- Add Image Button -->
                <div class="relative w-20 h-20 bg-green-50/50 border border-dashed border-green-200 hover:bg-green-50 transition rounded-xl flex flex-col items-center justify-center cursor-pointer shrink-0">
                    <input type="file" accept="image/*" multiple class="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10" onchange="window.uploadVariationImages(this)">
                    <i class="ph-bold ph-plus text-green-700 text-lg"></i>
                    <span class="text-[9px] font-bold text-green-700 mt-1">رفع صور</span>
                </div>
                <!-- Image list container -->
                <div class="v-images-list flex flex-wrap gap-2">
                    ${images.map(url => `
                        <div class="v-image-item relative w-20 h-20 rounded-xl overflow-hidden border border-gray-200 shrink-0 group">
                            <img src="${url}" class="w-full h-full object-cover">
                            <button type="button" onclick="this.closest('.v-image-item').remove()" class="absolute top-1 left-1 w-5 h-5 bg-red-600 hover:bg-red-700 text-white rounded-full flex items-center justify-center text-[10px] shadow transition">
                                <i class="ph ph-trash"></i>
                            </button>
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
    `;
    container.appendChild(card);
};

window.removeVariationRow = function(btn) {
    if (!confirm('هل أنت متأكد من حذف هذا اللون بالكامل؟')) return;
    const card = btn.closest('.variation-card');
    if (card) card.remove();
};

window.uploadVariationImages = async function(input) {
    const files = input.files;
    if (!files || files.length === 0) return;
    
    const card = input.closest('.variation-card');
    const listContainer = card?.querySelector('.v-images-list');
    if (!listContainer) return;
    
    showLoader('جاري رفع ومعالجة صور اللون...');
    try {
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            const compressed = await compressImage(file);
            
            const ext = compressed.name.split('.').pop();
            const fileName = `${Date.now()}_var_${Math.random().toString(36).substring(7)}.${ext}`;
            
            const { data, error } = await supabaseClient.storage.from('products').upload(fileName, compressed);
            if (error) throw error;
            
            const { data: { publicUrl } } = supabaseClient.storage.from('products').getPublicUrl(fileName);
            
            // Append to DOM
            const imgDiv = document.createElement('div');
            imgDiv.className = 'v-image-item relative w-20 h-20 rounded-xl overflow-hidden border border-gray-200 shrink-0 group';
            imgDiv.innerHTML = `
                <img src="${publicUrl}" class="w-full h-full object-cover">
                <button type="button" onclick="this.closest('.v-image-item').remove()" class="absolute top-1 left-1 w-5 h-5 bg-red-600 hover:bg-red-700 text-white rounded-full flex items-center justify-center text-[10px] shadow transition">
                    <i class="ph ph-trash"></i>
                </button>
            `;
            listContainer.appendChild(imgDiv);
        }
        AdminToast.show('تم رفع الصور بنجاح');
    } catch(err) {
        console.error(err);
        AdminToast.show('حدث خطأ أثناء رفع الصور: ' + err.message, 'error');
    } finally {
        hideLoader();
        input.value = ''; // Reset input
    }
};

// ==================== Form Management ====================
window.showForm = function() {
    document.getElementById('product-form').reset();
    document.getElementById('product-id').value = '';
    document.getElementById('p-category').value = '';
    document.getElementById('form-title').innerText = 'إضافة منتج جديد';
    currentFormImages = [];
    renderImagePreview();
    
    // Variations toggle reset
    const hasVar = document.getElementById('p-has-variations');
    if (hasVar) hasVar.checked = false;
    window.toggleVariationsSection(false);
    const container = document.getElementById('variations-container');
    if (container) container.innerHTML = '';
    
    document.getElementById('product-form-container').classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

window.hideForm = function() {
    document.getElementById('product-form-container').classList.add('hidden');
    // Cleanup URLs
    currentFormImages.forEach(img => {
        if(img.type === 'new' && img.previewUrl) URL.revokeObjectURL(img.previewUrl);
    });
    currentFormImages = [];
    
    const container = document.getElementById('variations-container');
    if (container) container.innerHTML = '';
}

window.editProduct = function(id) {
    const product = allProducts.find(p => p.id === id);
    if (!product) return;

    document.getElementById('product-id').value = product.id;
    document.getElementById('p-name').value = product.name;
    document.getElementById('p-price').value = product.price;
    document.getElementById('p-category').value = product.category;
    document.getElementById('p-stock').value = product.stock || 0;
    
    // Parse variations from description
    const rawDesc = product.description || '';
    const descParts = rawDesc.split('===COLOR_VARIATIONS_JSON===');
    const cleanDesc = descParts[0].trim();
    document.getElementById('p-desc').value = cleanDesc;
    
    const hasVarInput = document.getElementById('p-has-variations');
    const varContainer = document.getElementById('variations-container');
    if (varContainer) varContainer.innerHTML = '';
    
    if (descParts.length > 1) {
        try {
            const variations = JSON.parse(descParts[1].trim());
            if (Array.isArray(variations) && variations.length > 0) {
                if (hasVarInput) hasVarInput.checked = true;
                window.toggleVariationsSection(true);
                // Clear default empty variation row created by toggleVariationsSection
                if (varContainer) varContainer.innerHTML = '';
                variations.forEach(v => window.addVariationRow(v));
            } else {
                if (hasVarInput) hasVarInput.checked = false;
                window.toggleVariationsSection(false);
            }
        } catch(e) {
            console.error("Error parsing variations on edit", e);
            if (hasVarInput) hasVarInput.checked = false;
            window.toggleVariationsSection(false);
        }
    } else {
        if (hasVarInput) hasVarInput.checked = false;
        window.toggleVariationsSection(false);
    }
    
    const featInput = document.getElementById('p-featured');
    if (featInput) featInput.checked = product.is_featured || false;

    currentFormImages = [];
    const imgs = (product.images && product.images.length > 0) ? product.images : (product.imageurl ? [product.imageurl] : []);
    imgs.forEach(url => {
        if(url) currentFormImages.push({ type: 'existing', url: url });
    });
    
    document.getElementById('form-title').innerText = 'تعديل المنتج';
    renderImagePreview();
    document.getElementById('product-form-container').classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

document.getElementById('product-form')?.addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const id = document.getElementById('product-id').value;
    const name = document.getElementById('p-name').value;
    const price = document.getElementById('p-price').value;
    const category = document.getElementById('p-category').value;
    const stock = parseInt(document.getElementById('p-stock').value) || 0;
    const description = document.getElementById('p-desc').value;
    
// هنا بنقوله لو القسم اللي اخترته هو featured، خلي المنتج مميز، غير كده خليه فولس
const is_featured = (category === 'featured');

    showLoader(id ? 'جاري حفظ التعديلات...' : 'جاري إضافة المنتج...');

    try {
        let finalImages = [];
        const originalProduct = id ? allProducts.find(p => p.id === id) : null;
        const originalImages = originalProduct ? ((originalProduct.images && originalProduct.images.length > 0) ? originalProduct.images : [originalProduct.imageurl]) : [];

        // Upload new images and preserve existing ones in order
        for (const imgObj of currentFormImages) {
            if (imgObj.type === 'existing') {
                finalImages.push(imgObj.url);
            } else if (imgObj.type === 'new') {
                const ext = imgObj.file.name.split('.').pop();
                const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${ext}`;
                const { data, error } = await supabaseClient.storage.from('products').upload(fileName, imgObj.file);
                if (error) throw error;
                const { data: { publicUrl } } = supabaseClient.storage.from('products').getPublicUrl(fileName);
                finalImages.push(publicUrl);
            }
        }

        // Identify images removed by the user and delete them from Supabase Storage
        if (originalImages) {
            const filesToRemove = [];
            originalImages.forEach(oldUrl => {
                if (oldUrl && !finalImages.includes(oldUrl)) {
                    const urlParts = oldUrl.split('/products/');
                    if (urlParts.length > 1) filesToRemove.push(urlParts[1]);
                }
            });
            if (filesToRemove.length > 0) {
                await supabaseClient.storage.from('products').remove(filesToRemove);
            }
        }

        // Handle variations
        let finalDescription = description;
        let finalStock = stock;
        
        const hasVariations = document.getElementById('p-has-variations')?.checked;
        if (hasVariations) {
            const varCards = document.querySelectorAll('.variation-card');
            const variations = [];
            let totalVarStock = 0;
            
            varCards.forEach(card => {
                const vName = card.querySelector('.v-name')?.value || '';
                const vCode = card.querySelector('.v-color-hex')?.value || '#000000';
                const vStock = parseInt(card.querySelector('.v-stock')?.value) || 0;
                const vSku = card.querySelector('.v-sku')?.value || '';
                const vPriceDiff = parseFloat(card.querySelector('.v-price-diff')?.value) || 0;
                
                const vImages = Array.from(card.querySelectorAll('.v-images-list img')).map(img => img.src);
                
                if (vName) {
                    variations.push({
                        name: vName,
                        code: vCode,
                        stock: vStock,
                        sku: vSku,
                        priceDiff: vPriceDiff,
                        images: vImages
                    });
                    totalVarStock += vStock;
                }
            });
            
            if (variations.length > 0) {
                finalDescription = `${description.trim()}\n\n===COLOR_VARIATIONS_JSON===\n${JSON.stringify(variations)}`;
                finalStock = totalVarStock; // Set overall product stock to sum of color stocks
            }
        }

        const productData = { 
            name, price, category, description: finalDescription, stock: finalStock, is_featured, 
            images: finalImages,
            imageurl: finalImages.length > 0 ? finalImages[0] : null // Backward compatibility
        };

        if (id) {
            const { error } = await supabaseClient.from('products').update(productData).eq('id', id);
            if (error) throw error;
            AdminToast.show('تم تحديث المنتج بنجاح');
        } else {
            const { error } = await supabaseClient.from('products').insert([productData]);
            if (error) throw error;
            AdminToast.show('تمت إضافة المنتج بنجاح');
        }

        hideForm();
        fetchProducts();
        
    } catch (error) {
        console.error(error);
        AdminToast.show('حدث خطأ: ' + error.message, 'error');
    } finally {
        hideLoader();
    }
});

window.deleteProduct = async function(id) {
    if (!confirm('هل أنت متأكد من حذف هذا المنتج بشكل نهائي؟ لا يمكن التراجع عن هذا الإجراء.')) return;

    showLoader('جاري الحذف...');
    try {
        const product = allProducts.find(p => p.id === id);
        
        // Delete from DB
        const { error: dbError } = await supabaseClient.from('products').delete().eq('id', id);
        if (dbError) throw dbError;

        // Cleanup Storage to save space
        const imgs = (product.images && product.images.length > 0) ? product.images : (product.imageurl ? [product.imageurl] : []);
        const filesToRemove = [];
        imgs.forEach(imgUrl => {
            if(!imgUrl) return;
            const urlParts = imgUrl.split('/products/');
            if (urlParts.length > 1) filesToRemove.push(urlParts[1]);
        });
        
        if (filesToRemove.length > 0) {
            await supabaseClient.storage.from('products').remove(filesToRemove);
        }

        AdminToast.show('تم حذف المنتج وتفريغ مساحة التخزين بنجاح');
        fetchProducts();
        
    } catch (error) {
        AdminToast.show('حدث خطأ أثناء الحذف: ' + error.message, 'error');
    } finally {
        hideLoader();
    }
};

// ==================== Navigation & Sections Switching ====================
window.switchSection = function(section) {
    document.querySelectorAll('.section-pane').forEach(pane => pane.classList.add('hidden'));
    const targetPane = document.getElementById(`section-${section}`);
    if (targetPane) targetPane.classList.remove('hidden');
    
    const navOrders = document.getElementById('nav-orders');
    const navProducts = document.getElementById('nav-products');
    const navFeatured = document.getElementById('nav-featured');
    const navApps = document.getElementById('nav-applications');
    const mobileTitle = document.getElementById('mobile-section-title');

    // Toggle active class cleanly without destroying base classes
    [navOrders, navProducts, navFeatured, navApps].forEach(nav => {
        if (!nav) return;
        nav.classList.remove('active', 'text-white');
        nav.classList.add('text-gray-300');
    });

    if (section === 'orders') {
        if (navOrders) {
            navOrders.classList.add('active', 'text-white');
            navOrders.classList.remove('text-gray-300');
        }
        if (mobileTitle) mobileTitle.innerText = 'الطلبات';
        renderOrdersTable();
    } else if (section === 'products') {
        if (navProducts) {
            navProducts.classList.add('active', 'text-white');
            navProducts.classList.remove('text-gray-300');
        }
        if (mobileTitle) mobileTitle.innerText = 'المنتجات';
    } else if (section === 'featured') {
        if (navFeatured) {
            navFeatured.classList.add('active', 'text-white');
            navFeatured.classList.remove('text-gray-300');
        }
        if (mobileTitle) mobileTitle.innerText = 'المنتجات المميزة';
        renderFeaturedSection();
    } else if (section === 'applications') {
        if (navApps) {
            navApps.classList.add('active', 'text-white');
            navApps.classList.remove('text-gray-300');
        }
        if (mobileTitle) mobileTitle.innerText = 'طلبات الفريق';
        renderApplicationsTable();
    }

    // Scroll to top on section switch
    window.scrollTo({ top: 0, behavior: 'smooth' });
};

// ==================== Featured Products Administration Logic ====================
function renderFeaturedSection() {
    const featuredList = allProducts.filter(p => p.category === 'featured');
    
    // Update featured count badge
    const badge = document.getElementById('featured-count-badge');
    if (badge) badge.innerText = featuredList.length;
    
    const grid = document.getElementById('featured-grid');
    if (!grid) return;
    
    if (featuredList.length === 0) {
        grid.innerHTML = `
            <div class="col-span-full bg-white rounded-2xl border border-dashed border-gray-200 p-12 text-center flex flex-col items-center justify-center gap-3">
                <div class="w-16 h-16 rounded-full bg-yellow-50 text-yellow-500 flex items-center justify-center text-3xl">
                    <i class="ph ph-star-half"></i>
                </div>
                <h4 class="font-bold text-gray-800 text-lg">لا توجد منتجات مميزة حالياً</h4>
                <p class="text-gray-400 text-sm max-w-sm">استخدم شريط البحث أعلاه لإيجاد المنتجات وتعيينها كمنتجات مميزة لتظهر على الواجهة الرئيسية للموقع.</p>
            </div>
        `;
        return;
    }
    
  const categoryNames = { 'featured': 'منتجات مميزة ⭐', 'home': 'فوط التنظيف', 'skin': 'تنظيف البشرة', 'perfume': 'شنط وعطور', 'natural': 'منظفات طبيعية', 'packages': 'باكدجات' };
    
    grid.innerHTML = featuredList.map(p => {
        const img = (p.images && p.images.length > 0) ? p.images[0] : (p.imageurl || '');
        return `
            <div class="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col justify-between group relative overflow-hidden h-full" id="featured-card-${p.id}">
                <div class="aspect-square rounded-2xl overflow-hidden bg-gray-50 border border-gray-100 relative mb-4 animate-pulse-once">
                    ${img ? `<img src="${img}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">` : '<div class="w-full h-full flex items-center justify-center"><i class="ph-fill ph-image text-gray-300 text-4xl"></i></div>'}
                    <div class="absolute top-3 right-3 bg-yellow-400 text-yellow-900 text-[10px] font-extrabold px-2.5 py-1 rounded-full shadow-sm flex items-center gap-1">
                        ⭐ مميز
                    </div>
                </div>
                <div class="flex-1 flex flex-col justify-between">
                    <div class="mb-3">
                        <span class="text-xs font-bold text-gray-400 block mb-1">${categoryNames[p.category] || p.category}</span>
                        <h4 class="font-bold text-gray-800 leading-tight group-hover:text-green-800 transition line-clamp-2">${p.name}</h4>
                    </div>
                    <div>
                        <div class="text-lg font-black text-green-700 mb-3">${p.price} ج.م</div>
                        <button onclick="removeFeatured('${p.id}')" class="w-full bg-red-50 hover:bg-red-600 text-red-600 hover:text-white py-2.5 rounded-xl font-bold text-sm transition-all duration-200 flex items-center justify-center gap-2 border border-red-100 hover:border-transparent active:scale-95 shadow-sm">
                            <i class="ph-bold ph-trash"></i> إزالة من المميزة
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// Remove from featured function with animation
window.removeFeatured = async function(id) {
    const card = document.getElementById(`featured-card-${id}`);
    if (card) {
        card.style.transition = 'all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)';
        card.style.opacity = '0';
        card.style.transform = 'scale(0.9) translateY(10px)';
    }
    
    try {
        const { error } = await supabaseClient.from('products').update({ category: 'home', is_featured: false }).eq('id', id);
        if (error) throw error;
        
        // Update local state instantly
        const idx = allProducts.findIndex(p => p.id === id);
        if (idx !== -1) {
            allProducts[idx].category = 'home';
            allProducts[idx].is_featured = false;
        }
        
        updateStats();
        setTimeout(() => {
            renderFeaturedSection();
        }, 250);
        
        AdminToast.show('تمت إزالة المنتج من القائمة المميزة بنجاح ✓');
    } catch(e) {
        if (card) {
            card.style.opacity = '1';
            card.style.transform = 'none';
        }
        AdminToast.show('حدث خطأ أثناء التحديث: ' + e.message, 'error');
    }
};

// Add to featured search logic
document.getElementById('featured-search-add')?.addEventListener('input', function(e) {
    const query = e.target.value.toLowerCase().trim();
    const dropdown = document.getElementById('featured-search-results');
    if (!dropdown) return;
    
    if (!query) {
        dropdown.classList.add('hidden');
        dropdown.innerHTML = '';
        return;
    }
    
    // Filter non-featured products that match query
    const matches = allProducts.filter(p => p.category !== 'featured' && p.name.toLowerCase().includes(query));
    
    if (matches.length === 0) {
        dropdown.innerHTML = '<div class="p-4 text-center text-gray-400 font-bold text-sm">لا توجد منتجات مطابقة غير مميزة</div>';
        dropdown.classList.remove('hidden');
        return;
    }
    
    const categoryNames = { 'featured': 'منتجات مميزة ⭐', 'home': 'فوط التنظيف', 'skin': 'تنظيف البشرة', 'perfume': 'شنط وعطور', 'natural': 'منظفات طبيعية', 'packages': 'باكدجات' };
    
    dropdown.innerHTML = matches.map(p => {
        const img = (p.images && p.images.length > 0) ? p.images[0] : (p.imageurl || '');
        return `
            <div onclick="addFeatured('${p.id}')" class="p-3 hover:bg-green-50 transition-colors flex items-center justify-between cursor-pointer border-b border-gray-50 last:border-0">
                <div class="flex items-center gap-3 min-w-0">
                    <div class="w-10 h-10 rounded-lg overflow-hidden bg-gray-50 border border-gray-200 shrink-0">
                        ${img ? `<img src="${img}" class="w-full h-full object-cover">` : '<i class="ph ph-image text-gray-300 text-xl w-full h-full flex items-center justify-center"></i>'}
                    </div>
                    <div class="min-w-0">
                        <h4 class="font-bold text-gray-800 text-sm truncate leading-snug">${p.name}</h4>
                        <span class="text-[10px] font-bold text-gray-400">${categoryNames[p.category] || p.category}</span>
                    </div>
                </div>
                <div class="flex items-center gap-3 shrink-0">
                    <span class="text-xs font-black text-green-700 font-sans">${p.price} ج.م</span>
                    <button class="bg-green-700 hover:bg-green-800 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1">
                        <i class="ph ph-plus"></i> إضافة
                    </button>
                </div>
            </div>
        `;
    }).join('');
    
    dropdown.classList.remove('hidden');
});

// Add to featured action
window.addFeatured = async function(id) {
    const input = document.getElementById('featured-search-add');
    const dropdown = document.getElementById('featured-search-results');
    if (input) input.value = '';
    if (dropdown) {
        dropdown.classList.add('hidden');
        dropdown.innerHTML = '';
    }
    
    try {
        const { error } = await supabaseClient.from('products').update({ category: 'featured', is_featured: true }).eq('id', id);
        if (error) throw error;
        
        // Update local state instantly
        const idx = allProducts.findIndex(p => p.id === id);
        if (idx !== -1) {
            allProducts[idx].category = 'featured';
            allProducts[idx].is_featured = true;
        }
        
        updateStats();
        renderFeaturedSection();
        AdminToast.show('تمت إضافة المنتج للمجموعة المميزة بنجاح ⭐ ✓');
    } catch(e) {
        AdminToast.show('حدث خطأ أثناء الإضافة: ' + e.message, 'error');
    }
};

// Close search dropdown on clicking outside
document.addEventListener('click', function(e) {
    const results = document.getElementById('featured-search-results');
    const input = document.getElementById('featured-search-add');
    if (results && !results.contains(e.target) && e.target !== input) {
        results.classList.add('hidden');
    }
});

// ==================== Team Applications Administration Logic ====================

// Format date & time into exact readable Arabic string and friendly relative time
function formatApplicationDate(dateStr) {
    if (!dateStr) return { date: '-', time: '-', relative: '-', full: '-' };
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return { date: dateStr, time: '', relative: '', full: dateStr };

    const dateFormatted = date.toLocaleDateString('ar-EG', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'short'
    });

    const timeFormatted = date.toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });

    const now = new Date();
    const diffSec = Math.floor((now - date) / 1000);
    let relative = '';
    if (diffSec < 60) {
        relative = 'الآن';
    } else if (diffSec < 3600) {
        const mins = Math.floor(diffSec / 60);
        relative = mins === 1 ? 'منذ دقيقة' : (mins === 2 ? 'منذ دقيقتين' : `منذ ${mins} دقائق`);
    } else if (diffSec < 86400) {
        const hours = Math.floor(diffSec / 3600);
        relative = hours === 1 ? 'منذ ساعة' : (hours === 2 ? 'منذ ساعتين' : `منذ ${hours} ساعات`);
    } else if (diffSec < 172800) {
        relative = 'أمس';
    } else {
        const days = Math.floor(diffSec / 86400);
        relative = days === 2 ? 'منذ يومين' : (days <= 10 ? `منذ ${days} أيام` : `منذ ${days} يوماً`);
    }

    return {
        date: dateFormatted,
        time: timeFormatted,
        relative: relative,
        full: `${dateFormatted} - الساعة ${timeFormatted}`
    };
}

// Format phone number for WhatsApp link
function getWhatsAppUrl(phone, applicantName = '') {
    if (!phone) return '#';
    let clean = phone.replace(/[^0-9]/g, '');
    if (clean.startsWith('01')) {
        clean = '2' + clean;
    } else if (!clean.startsWith('20') && clean.length === 10 && clean.startsWith('1')) {
        clean = '20' + clean;
    }
    const namePart = applicantName ? ` أستاذة ${applicantName}` : '';
    const msg = encodeURIComponent(`السلام عليكم${namePart}، معكِ أسماء محمد بخصوص طلب انضمامكِ لفريق Ecoway 🌿`);
    return `https://wa.me/${clean}?text=${msg}`;
}

// Fetch applications from Supabase with LocalStorage fallback & auto sync
window.fetchApplications = async function(isManual = false) {
    if (isManual) showLoader('جاري جلب وتحديث طلبات الانضمام...');
    try {
        const deletedIds = new Set(JSON.parse(localStorage.getItem('asmaa_deleted_team_app_ids') || '[]'));

        const { data, error } = await supabaseClient
            .from('team_applications')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) throw error;

        isSupabaseAppsTableReady = true;
        let cloudApps = data || [];

        // تنظيف أي طلبات محذوفة من القائمة السحابية وتكرار حذفها سحابياً لضمان تطهيرها
        const appsToDeleteInCloud = cloudApps.filter(a => a.id && deletedIds.has(String(a.id)));
        if (appsToDeleteInCloud.length > 0) {
            for (const deadApp of appsToDeleteInCloud) {
                supabaseClient.from('team_applications').delete().eq('id', deadApp.id).catch(() => {});
            }
        }

        // استبعاد أي طلبات تم حذفها مسبقاً
        cloudApps = cloudApps.filter(a => !deletedIds.has(String(a.id)));

        // تنظيف التخزين المحلي أيضاً
        let localApps = JSON.parse(localStorage.getItem('asmaa_team_applications') || '[]');
        localApps = localApps.filter(a => !deletedIds.has(String(a.id)));

        // دمج السحابي والمحلي لضمان ظهور أي طلب فوراً
        const cloudIds = new Set(cloudApps.map(a => String(a.id)));
        for (const la of localApps) {
            if (la.id && !cloudIds.has(String(la.id))) {
                cloudApps.push(la);
            }
        }

        allApplications = cloudApps.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

        // Cache locally
        localStorage.setItem('asmaa_team_applications', JSON.stringify(allApplications));

        if (isManual) AdminToast.show('تم تحديث طلبات الانضمام سحابياً بنجاح ✓');
    } catch (err) {
        console.warn('Supabase fetch applications note:', err.message);
        isSupabaseAppsTableReady = false;
        const deletedIds = new Set(JSON.parse(localStorage.getItem('asmaa_deleted_team_app_ids') || '[]'));
        let localApps = JSON.parse(localStorage.getItem('asmaa_team_applications') || '[]');
        allApplications = localApps.filter(a => !deletedIds.has(String(a.id)));
        localStorage.setItem('asmaa_team_applications', JSON.stringify(allApplications));

        if (isManual) AdminToast.show('تم جلب البيانات المخزنة محلياً', 'warning');
    } finally {
        if (isManual) hideLoader();
        updateApplicationsStats();
        renderApplicationsTable();
    }
};

// Update counters
function updateApplicationsStats() {
    const total = allApplications.length;
    const newCount = allApplications.filter(a => (a.status || 'جديد') === 'جديد').length;
    const contactedCount = allApplications.filter(a => a.status === 'تم التواصل').length;
    const acceptedCount = allApplications.filter(a => a.status === 'مقبول').length;

    const elTotal = document.getElementById('stat-app-total');
    const elNew = document.getElementById('stat-app-new');
    const elContacted = document.getElementById('stat-app-contacted');
    const elAccepted = document.getElementById('stat-app-accepted');
    const navBadge = document.getElementById('nav-applications-badge');
    const navBadgeMobile = document.getElementById('nav-applications-badge-mobile');

    if (elTotal) elTotal.innerText = total;
    if (elNew) elNew.innerText = newCount;
    if (elContacted) elContacted.innerText = contactedCount;
    if (elAccepted) elAccepted.innerText = acceptedCount;

    if (navBadge) {
        if (newCount > 0) {
            navBadge.innerText = newCount;
            navBadge.classList.remove('hidden');
        } else {
            navBadge.classList.add('hidden');
        }
    }
    if (navBadgeMobile) {
        if (newCount > 0) {
            navBadgeMobile.innerText = newCount > 9 ? '+9' : newCount;
            navBadgeMobile.classList.remove('hidden');
        } else {
            navBadgeMobile.classList.add('hidden');
        }
    }
}

// Render applications table
window.renderApplicationsTable = function() {
    const tbody = document.getElementById('applications-tbody');
    const emptyState = document.getElementById('applications-empty');
    const countTag = document.getElementById('app-count-tag');
    if (!tbody) return;

    const search = (document.getElementById('app-search-input')?.value || '').toLowerCase().trim();
    const statusFilter = document.getElementById('app-filter-status')?.value || 'all';
    const dateFilter = document.getElementById('app-filter-date')?.value || 'all';

    let filtered = allApplications.filter(app => {
        // Search filter
        if (search) {
            const nameMatch = (app.full_name || '').toLowerCase().includes(search);
            const phoneMatch = (app.phone || '').toLowerCase().includes(search);
            const govMatch = (app.governorate || '').toLowerCase().includes(search);
            if (!nameMatch && !phoneMatch && !govMatch) return false;
        }

        // Status filter
        if (statusFilter !== 'all') {
            const currentStatus = app.status || 'جديد';
            if (currentStatus !== statusFilter) return false;
        }

        // Date filter
        if (dateFilter !== 'all' && app.created_at) {
            const appDate = new Date(app.created_at);
            const now = new Date();
            if (dateFilter === 'today') {
                if (appDate.toDateString() !== now.toDateString()) return false;
            } else if (dateFilter === 'week') {
                const diffTime = Math.abs(now - appDate);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                if (diffDays > 7) return false;
            } else if (dateFilter === 'month') {
                if (appDate.getMonth() !== now.getMonth() || appDate.getFullYear() !== now.getFullYear()) return false;
            }
        }

        return true;
    });

    if (countTag) {
        countTag.innerText = `عرض ${filtered.length} من إجمالي ${allApplications.length} طلب`;
    }

    if (filtered.length === 0) {
        tbody.innerHTML = '';
        if (emptyState) emptyState.classList.remove('hidden');
        return;
    }

    if (emptyState) emptyState.classList.add('hidden');

    tbody.innerHTML = filtered.map(app => {
        const timeInfo = formatApplicationDate(app.created_at);
        const waUrl = getWhatsAppUrl(app.phone, app.full_name);
        const currentStatus = app.status || 'جديد';

        // Avatar initial
        const initial = (app.full_name || 'م').trim().charAt(0);

        // Status styling
        let statusBadgeClass = 'bg-blue-50 text-blue-700 border-blue-200';
        if (currentStatus === 'تم التواصل') statusBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        else if (currentStatus === 'مقبول') statusBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        else if (currentStatus === 'مؤجل') statusBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
        else if (currentStatus === 'مرفوض') statusBadgeClass = 'bg-rose-50 text-rose-700 border-rose-200';

        return `
            <tr class="hover:bg-gray-50/80 transition-colors" id="app-row-${app.id}">
                <!-- المتقدمة -->
                <td class="px-6 py-4" data-label="المتقدمة">
                    <div class="flex items-center gap-3">
                        <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-600 to-green-800 text-white font-black flex items-center justify-center text-lg shadow-sm shrink-0">
                            ${initial}
                        </div>
                        <div>
                            <div class="font-extrabold text-gray-900 text-base flex items-center gap-2">
                                <span>${app.full_name || 'بدون اسم'}</span>
                                ${currentStatus === 'جديد' ? '<span class="inline-block w-2 h-2 rounded-full bg-blue-500 animate-pulse" title="جديد"></span>' : ''}
                            </div>
                            <div class="flex items-center gap-2 text-xs text-gray-500 mt-0.5 font-bold">
                                <span><i class="ph ph-map-pin text-emerald-600"></i> ${app.governorate || 'غير محدد'}</span>
                                ${app.age ? `<span>• ${app.age} سنة</span>` : ''}
                            </div>
                        </div>
                    </div>
                </td>

                <!-- الهاتف والواتساب -->
                <td class="px-6 py-4" data-label="الهاتف / واتساب">
                    <div class="flex items-center gap-2">
                        <a href="${waUrl}" target="_blank" class="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white px-3 py-1.5 rounded-xl border border-emerald-200 text-xs font-bold transition shadow-sm group" title="محادثة واتساب مباشرة">
                            <i class="ph-fill ph-whatsapp-logo text-base text-emerald-600 group-hover:text-white transition"></i>
                            <span dir="ltr">${app.phone || '-'}</span>
                        </a>
                        <a href="tel:${app.phone || ''}" class="w-8 h-8 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center transition" title="اتصال">
                            <i class="ph-bold ph-phone text-sm"></i>
                        </a>
                    </div>
                </td>

                <!-- توقيت التسجيل (سجل امتى) -->
                <td class="px-6 py-4" data-label="توقيت التسجيل">
                    <div class="flex flex-col">
                        <div class="flex items-center gap-1.5 text-gray-900 font-bold text-sm">
                            <i class="ph ph-calendar-blank text-emerald-700"></i>
                            <span>${timeInfo.date}</span>
                        </div>
                        <div class="flex items-center gap-2 text-xs text-gray-500 mt-1 font-semibold">
                            <span class="text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md font-bold">${timeInfo.time}</span>
                            <span class="text-gray-400">• ${timeInfo.relative}</span>
                        </div>
                    </div>
                </td>

                <!-- الحالة -->
                <td class="px-6 py-4 text-center" data-label="الحالة">
                    <select onchange="updateApplicationStatus('${app.id}', this.value)" class="text-xs font-bold px-3 py-1.5 rounded-full border ${statusBadgeClass} outline-none cursor-pointer shadow-sm transition">
                        <option value="جديد" ${currentStatus === 'جديد' ? 'selected' : ''}>جديد 🔔</option>
                        <option value="تم التواصل" ${currentStatus === 'تم التواصل' ? 'selected' : ''}>تم التواصل 💬</option>
                        <option value="مقبول" ${currentStatus === 'مقبول' ? 'selected' : ''}>مقبول 🌟</option>
                        <option value="مؤجل" ${currentStatus === 'مؤجل' ? 'selected' : ''}>مؤجل ⏳</option>
                        <option value="مرفوض" ${currentStatus === 'مرفوض' ? 'selected' : ''}>مرفوض ❌</option>
                    </select>
                </td>

                <!-- إجراءات -->
                <td class="px-6 py-4 text-center" data-label="الإجراءات">
                    <div class="flex items-center justify-center gap-2">
                        <button onclick="openApplicationModal('${app.id}')" class="bg-gray-100 hover:bg-emerald-600 hover:text-white text-gray-700 px-3 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-1 shadow-sm" title="عرض التفاصيل الكاملة">
                            <i class="ph-bold ph-eye text-sm"></i>
                            <span>التفاصيل</span>
                        </button>
                        <button onclick="deleteApplication('${app.id}')" class="w-8 h-8 rounded-xl bg-red-50 hover:bg-red-600 text-red-600 hover:text-white flex items-center justify-center transition border border-red-100 shadow-sm" title="حذف الطلب">
                            <i class="ph-bold ph-trash text-sm"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
};

// Modal Handling
window.openApplicationModal = function(id) {
    const app = allApplications.find(a => a.id === id);
    if (!app) return;

    activeApplicationId = id;
    const timeInfo = formatApplicationDate(app.created_at);
    const waUrl = getWhatsAppUrl(app.phone, app.full_name);

    document.getElementById('modal-app-name').innerText = app.full_name || 'بدون اسم';
    document.getElementById('modal-app-avatar').innerText = (app.full_name || 'م').trim().charAt(0);
    document.getElementById('modal-app-gov').innerHTML = `<i class="ph-fill ph-map-pin"></i> ${app.governorate || 'غير محدد'}`;
    document.getElementById('modal-app-age').innerHTML = `<i class="ph-fill ph-cake"></i> ${app.age ? app.age + ' سنة' : 'غير محدد'}`;
    document.getElementById('modal-app-time').innerHTML = `<i class="ph-fill ph-clock"></i> ${timeInfo.relative}`;

    document.getElementById('modal-wa-btn').href = waUrl;
    document.getElementById('modal-call-btn').href = `tel:${app.phone || ''}`;

    const statusSelect = document.getElementById('modal-status-select');
    if (statusSelect) statusSelect.value = app.status || 'جديد';

    document.getElementById('modal-app-hours').innerText = app.daily_hours || 'غير محدد';
    document.getElementById('modal-app-reply').innerText = app.reply_two_hours || 'غير محدد';
    document.getElementById('modal-app-commit').innerText = app.commitment_24h || 'غير محدد';
    document.getElementById('modal-app-training').innerText = app.weekly_training || 'غير محدد';

    document.getElementById('modal-app-experience').innerText = app.previous_experience || 'لا توجد تفاصيل';
    document.getElementById('modal-app-goal').innerText = app.goal || 'لا توجد تفاصيل';
    document.getElementById('modal-app-reason').innerText = app.reason_to_choose || 'لا توجد تفاصيل';

    document.getElementById('modal-app-full-time').innerText = timeInfo.full;
    document.getElementById('modal-app-rel-time').innerText = timeInfo.relative;

    document.getElementById('modal-app-notes').value = app.notes || '';

    document.getElementById('app-detail-modal').classList.remove('hidden');
};

window.closeApplicationModal = function() {
    activeApplicationId = null;
    document.getElementById('app-detail-modal').classList.add('hidden');
};

// Update status
window.updateApplicationStatus = async function(id, newStatus) {
    const idx = allApplications.findIndex(a => a.id === id);
    if (idx !== -1) {
        allApplications[idx].status = newStatus;
    }

    localStorage.setItem('asmaa_team_applications', JSON.stringify(allApplications));
    updateApplicationsStats();
    renderApplicationsTable();

    if (isSupabaseAppsTableReady) {
        try {
            await supabaseClient.from('team_applications').update({ status: newStatus }).eq('id', id);
        } catch(e) { console.warn('Supabase status update error:', e); }
    }

    AdminToast.show(`تم تحديث حالة الطلب إلى: ${newStatus}`);
};

window.updateApplicationStatusFromModal = function(newStatus) {
    if (!activeApplicationId) return;
    updateApplicationStatus(activeApplicationId, newStatus);
};

// Save notes
window.saveApplicationNoteFromModal = async function() {
    if (!activeApplicationId) return;
    const noteText = document.getElementById('modal-app-notes')?.value || '';
    const idx = allApplications.findIndex(a => a.id === activeApplicationId);
    if (idx !== -1) {
        allApplications[idx].notes = noteText;
    }

    localStorage.setItem('asmaa_team_applications', JSON.stringify(allApplications));

    if (isSupabaseAppsTableReady) {
        try {
            await supabaseClient.from('team_applications').update({ notes: noteText }).eq('id', activeApplicationId);
        } catch(e) { console.warn('Supabase note save error:', e); }
    }

    AdminToast.show('تم حفظ الملاحظة بنجاح ✓');
};

// Delete application
window.deleteApplication = async function(id) {
    if (!id) return;
    const targetIdStr = String(id);
    const app = allApplications.find(a => String(a.id || '') === targetIdStr);
    const name = app?.full_name || 'هذا الطلب';

    if (!confirm(`هل أنتِ متأكدة من رغبتكِ في حذف طلب (${name}) نهائياً؟`)) {
        return;
    }

    // 1. تسجيل المعرف في القائمة السوداء المحذوفة لمنع رجوعه إطلاقاً
    try {
        const deletedIds = JSON.parse(localStorage.getItem('asmaa_deleted_team_app_ids') || '[]');
        if (!deletedIds.includes(targetIdStr)) {
            deletedIds.push(targetIdStr);
            localStorage.setItem('asmaa_deleted_team_app_ids', JSON.stringify(deletedIds));
        }
    } catch(e) { console.warn('Deleted apps blacklist error:', e); }

    // 2. حذفه فورياً من الذاكرة المحلية والواجهة
    allApplications = allApplications.filter(a => String(a.id || '') !== targetIdStr);
    localStorage.setItem('asmaa_team_applications', JSON.stringify(allApplications));

    if (activeApplicationId && String(activeApplicationId) === targetIdStr) {
        closeApplicationModal();
    }

    updateApplicationsStats();
    renderApplicationsTable();

    // 3. حذفه من قاعدة بيانات Supabase
    try {
        const { error } = await supabaseClient.from('team_applications').delete().eq('id', targetIdStr);
        if (error) {
            console.warn('Supabase delete response error:', error.message);
        }
    } catch(e) {
        console.warn('Supabase delete network error:', e);
    }

    AdminToast.show('تم حذف الطلب نهائياً بنجاح ✓');
};

window.deleteApplicationFromModal = function() {
    if (!activeApplicationId) return;
    const idToDelete = activeApplicationId;
    closeApplicationModal();
    deleteApplication(idToDelete);
};

// Export to CSV / Excel
window.exportApplicationsToCSV = function() {
    if (allApplications.length === 0) {
        AdminToast.show('لا توجد طلبات لتصديرها حالياً', 'warning');
        return;
    }

    const headers = [
        'الاسم الكامل',
        'رقم الهاتف / واتساب',
        'المحافظة',
        'السن',
        'عدد الساعات اليومية',
        'الرد خلال ساعتين',
        'تنفيذ مهام خلال 24 ساعة',
        'حضور التدريب الأسبوعي',
        'الخبرة السابقة',
        'الهدف من الانضمام',
        'سبب الاختيار',
        'تاريخ وتوقيت التسجيل',
        'الحالة',
        'الملاحظات'
    ];

    const rows = allApplications.map(a => {
        const timeInfo = formatApplicationDate(a.created_at);
        return [
            `"${(a.full_name || '').replace(/"/g, '""')}"`,
            `"${(a.phone || '').replace(/"/g, '""')}"`,
            `"${(a.governorate || '').replace(/"/g, '""')}"`,
            `"${a.age || ''}"`,
            `"${(a.daily_hours || '').replace(/"/g, '""')}"`,
            `"${(a.reply_two_hours || '').replace(/"/g, '""')}"`,
            `"${(a.commitment_24h || '').replace(/"/g, '""')}"`,
            `"${(a.weekly_training || '').replace(/"/g, '""')}"`,
            `"${(a.previous_experience || '').replace(/"/g, '""')}"`,
            `"${(a.goal || '').replace(/"/g, '""')}"`,
            `"${(a.reason_to_choose || '').replace(/"/g, '""')}"`,
            `"${timeInfo.full}"`,
            `"${(a.status || 'جديد').replace(/"/g, '""')}"`,
            `"${(a.notes || '').replace(/"/g, '""')}"`
        ].join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `طلبات_الانضمام_لفريق_اسماء_محمد_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    AdminToast.show('تم تحميل ملف Excel بنجاح ✓');
};

// Copy SQL Snippet
window.copySqlSnippet = function() {
    const sql = `CREATE TABLE IF NOT EXISTS public.team_applications (
    id TEXT PRIMARY KEY,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    governorate TEXT,
    age INT,
    daily_hours TEXT,
    reply_two_hours TEXT,
    commitment_24h TEXT,
    previous_experience TEXT,
    goal TEXT,
    weekly_training TEXT,
    reason_to_choose TEXT,
    status TEXT DEFAULT 'جديد',
    notes TEXT DEFAULT ''
);
ALTER TABLE public.team_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public insert to team_applications" ON public.team_applications FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow select for all on team_applications" ON public.team_applications FOR SELECT TO public USING (true);
CREATE POLICY "Allow update for all on team_applications" ON public.team_applications FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow delete for all on team_applications" ON public.team_applications FOR DELETE TO public USING (true);`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(sql).then(() => {
            AdminToast.show('تم نسخ كود SQL! الصقيه في Supabase SQL Editor واضغطي Run');
        }).catch(() => {
            prompt('انسخي كود SQL التالي:', sql);
        });
    } else {
        prompt('انسخي كود SQL التالي:', sql);
    }
};

// ==================== Orders Management Logic (إدارة ومتابعة الطلبات) ====================

// Format date for orders
function formatOrderDate(dateString) {
    if (!dateString) return { full: '-', date: '-', time: '-', relative: '-' };
    try {
        const d = new Date(dateString);
        if (isNaN(d.getTime())) return { full: dateString, date: dateString, time: '-', relative: '-' };

        const full = d.toLocaleString('ar-EG', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });

        const date = d.toLocaleDateString('ar-EG', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });

        const time = d.toLocaleTimeString('ar-EG', {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true
        });

        // Relative time
        const now = new Date();
        const diffMs = now - d;
        const diffMinutes = Math.floor(diffMs / (1000 * 60));
        const diffHours = Math.floor(diffMinutes / 60);
        const diffDays = Math.floor(diffHours / 24);

        let relative = 'الآن';
        if (diffMinutes < 1) relative = 'الآن';
        else if (diffMinutes < 60) relative = `منذ ${diffMinutes} دقيقة`;
        else if (diffHours < 24) relative = `منذ ${diffHours} ساعة`;
        else if (diffDays === 1) relative = 'أمس';
        else if (diffDays < 30) relative = `منذ ${diffDays} يوم`;
        else relative = date;

        return { full, date, time, relative };
    } catch (e) {
        return { full: dateString, date: dateString, time: '-', relative: '-' };
    }
}

// Generate WhatsApp link for orders with pre-filled message
function getOrderWhatsAppUrl(phone, customerName, orderId, total) {
    if (!phone) return '#';
    let clean = (phone + '').replace(/[^0-9]/g, '');
    if (clean.startsWith('01')) clean = '2' + clean;
    else if (!clean.startsWith('20') && clean.startsWith('1')) clean = '20' + clean;

    const msg = `أهلاً بحضرتك أ/ ${customerName || 'العميل العزيز'}،
معكِ متجر أسماء إيكوواي (Asmaa Ecoway Products).
بخصوص طلبك رقم: #${orderId}
المبلغ الإجمالي للدفع عند الاستلام: ${total || 0} جنيه.
تم استلام طلبك وجاري مراجعته وتجهيزه للشحن، هل تحبين تأكيد أي تفاصيل إضافية؟`;

    return `https://wa.me/${clean}?text=${encodeURIComponent(msg)}`;
}

// Fetch orders from Supabase (with resilient LocalStorage fallback)
window.fetchOrders = async function(isManual = false) {
    if (isManual) showLoader('جاري تحديث الطلبات...');
    try {
        const deletedOrderIds = new Set(JSON.parse(localStorage.getItem('asmaa_deleted_order_ids') || '[]'));

        const { data, error } = await supabaseClient
            .from('orders')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) throw error;

        isSupabaseOrdersTableReady = true;
        let cloudOrders = data || [];

        // تنظيف وحذف أي طلبات محذوفة من السحابة في الخلفية
        const ordersToDeleteInCloud = cloudOrders.filter(o => o.id && deletedOrderIds.has(String(o.id)));
        if (ordersToDeleteInCloud.length > 0) {
            for (const deadOrder of ordersToDeleteInCloud) {
                supabaseClient.from('orders').delete().eq('id', deadOrder.id).catch(() => {});
            }
        }

        cloudOrders = cloudOrders.filter(o => !deletedOrderIds.has(String(o.id)));

        // دمج الطلبات المحلية مع السحابية لضمان عدم تأخر ظهور أي طلب
        let localOrders = JSON.parse(localStorage.getItem('asmaa_orders') || '[]');
        localOrders = localOrders.filter(o => !deletedOrderIds.has(String(o.id)));
        const cloudOrderIds = new Set(cloudOrders.map(o => String(o.id)));
        for (const lo of localOrders) {
            if (lo.id && !cloudOrderIds.has(String(lo.id))) {
                cloudOrders.push(lo);
            }
        }

        allOrders = cloudOrders.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

        // Cache locally for offline resilience
        localStorage.setItem('asmaa_orders', JSON.stringify(allOrders));

        if (isManual) AdminToast.show('تم تحديث قائمة الطلبات سحابياً بنجاح ✓');
    } catch (err) {
        console.warn('Supabase orders fetch note:', err.message);
        isSupabaseOrdersTableReady = false;
        const deletedOrderIds = new Set(JSON.parse(localStorage.getItem('asmaa_deleted_order_ids') || '[]'));
        let localOrders = JSON.parse(localStorage.getItem('asmaa_orders') || '[]');
        allOrders = localOrders.filter(o => !deletedOrderIds.has(String(o.id)));
        localStorage.setItem('asmaa_orders', JSON.stringify(allOrders));

        if (isManual) AdminToast.show('تم جلب الطلبات المحفوظة محلياً', 'warning');
    } finally {
        if (isManual) hideLoader();
        updateOrdersStats();
        populateOrdersGovernorates();
        renderOrdersTable();
    }
};

// Update order statistics
function updateOrdersStats() {
    const total = allOrders.length;
    const newCount = allOrders.filter(o => (o.status || 'جديد') === 'جديد').length;
    const processingCount = allOrders.filter(o => o.status === 'قيد التجهيز' || o.status === 'تم الشحن').length;
    
    // Total revenue from confirmed/active orders (excluding cancelled)
    const revenue = allOrders
        .filter(o => o.status !== 'ملغي')
        .reduce((sum, o) => sum + (parseFloat(o.total) || 0), 0);

    const elTotal = document.getElementById('stat-orders-total');
    const elNew = document.getElementById('stat-orders-new');
    const elProcessing = document.getElementById('stat-orders-processing');
    const elRevenue = document.getElementById('stat-orders-revenue');
    const navBadge = document.getElementById('nav-orders-badge');
    const navBadgeMobile = document.getElementById('nav-orders-badge-mobile');

    if (elTotal) elTotal.innerText = total;
    if (elNew) elNew.innerText = newCount;
    if (elProcessing) elProcessing.innerText = processingCount;
    if (elRevenue) elRevenue.innerText = revenue.toLocaleString('ar-EG') + ' ج.م';

    if (navBadge) {
        if (newCount > 0) {
            navBadge.innerText = newCount;
            navBadge.classList.remove('hidden');
        } else {
            navBadge.classList.add('hidden');
        }
    }
    if (navBadgeMobile) {
        if (newCount > 0) {
            navBadgeMobile.innerText = newCount > 9 ? '+9' : newCount;
            navBadgeMobile.classList.remove('hidden');
        } else {
            navBadgeMobile.classList.add('hidden');
        }
    }
}

// Populate Governorates filter dropdown
function populateOrdersGovernorates() {
    const govSelect = document.getElementById('orders-filter-gov');
    if (!govSelect) return;

    const currentVal = govSelect.value;
    const govs = Array.from(new Set(allOrders.map(o => o.governorate).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'ar'));

    govSelect.innerHTML = '<option value="all">جميع المحافظات</option>' + 
        govs.map(g => `<option value="${g}" ${g === currentVal ? 'selected' : ''}>${g}</option>`).join('');
}

// Render Orders Table
window.renderOrdersTable = function() {
    const tbody = document.getElementById('orders-tbody');
    const emptyState = document.getElementById('orders-empty');
    const countTag = document.getElementById('orders-count-tag');
    if (!tbody) return;

    const search = (document.getElementById('orders-search-input')?.value || '').toLowerCase().trim();
    const statusFilter = document.getElementById('orders-filter-status')?.value || 'all';
    const govFilter = document.getElementById('orders-filter-gov')?.value || 'all';
    const dateFilter = document.getElementById('orders-filter-date')?.value || 'all';

    let filtered = allOrders.filter(order => {
        // Search filter
        if (search) {
            const idMatch = (order.id || '').toLowerCase().includes(search);
            const nameMatch = (order.customer_name || '').toLowerCase().includes(search);
            const phoneMatch = (order.customer_phone || '').includes(search) || (order.customer_phone2 || '').includes(search);
            const govMatch = (order.governorate || '').toLowerCase().includes(search);
            const addressMatch = (order.address || '').toLowerCase().includes(search);
            
            // Check products inside items
            let itemsMatch = false;
            if (Array.isArray(order.items)) {
                itemsMatch = order.items.some(it => (it.name || '').toLowerCase().includes(search));
            }

            if (!idMatch && !nameMatch && !phoneMatch && !govMatch && !addressMatch && !itemsMatch) return false;
        }

        // Status filter
        if (statusFilter !== 'all') {
            const currentStatus = order.status || 'جديد';
            if (currentStatus !== statusFilter) return false;
        }

        // Governorate filter
        if (govFilter !== 'all') {
            if (order.governorate !== govFilter) return false;
        }

        // Date filter
        if (dateFilter !== 'all' && order.created_at) {
            const orderDate = new Date(order.created_at);
            const now = new Date();
            if (dateFilter === 'today') {
                if (orderDate.toDateString() !== now.toDateString()) return false;
            } else if (dateFilter === 'week') {
                const diffTime = Math.abs(now - orderDate);
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                if (diffDays > 7) return false;
            } else if (dateFilter === 'month') {
                if (orderDate.getMonth() !== now.getMonth() || orderDate.getFullYear() !== now.getFullYear()) return false;
            }
        }

        return true;
    });

    if (countTag) {
        countTag.innerText = `عرض ${filtered.length} من إجمالي ${allOrders.length} طلب`;
    }

    if (filtered.length === 0) {
        tbody.innerHTML = '';
        if (emptyState) emptyState.classList.remove('hidden');
        return;
    }

    if (emptyState) emptyState.classList.add('hidden');

    tbody.innerHTML = filtered.map(order => {
        const timeInfo = formatOrderDate(order.created_at);
        const waUrl = getOrderWhatsAppUrl(order.customer_phone, order.customer_name, order.id, order.total);
        const currentStatus = order.status || 'جديد';

        // Status badge styling
        let statusBadgeClass = 'bg-blue-50 text-blue-700 border-blue-200';
        if (currentStatus === 'قيد التجهيز') statusBadgeClass = 'bg-amber-50 text-amber-700 border-amber-200';
        else if (currentStatus === 'تم الشحن') statusBadgeClass = 'bg-purple-50 text-purple-700 border-purple-200';
        else if (currentStatus === 'مكتمل') statusBadgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        else if (currentStatus === 'ملغي') statusBadgeClass = 'bg-rose-50 text-rose-700 border-rose-200';

        // Parse items
        let itemsList = [];
        if (Array.isArray(order.items)) {
            itemsList = order.items;
        } else if (typeof order.items === 'string') {
            try { itemsList = JSON.parse(order.items); } catch(e) {}
        }

        // Summary of items with color pills
        const itemsPills = itemsList.map(it => {
            const colorHtml = it.selectedColor ? 
                `<span class="inline-flex items-center gap-1 bg-white px-1.5 py-0.5 rounded border border-gray-200 text-[10px]">
                    <span class="w-2 h-2 rounded-full inline-block" style="background-color: ${it.selectedColor.code || '#000'}"></span>
                    <span>${it.selectedColor.name}</span>
                </span>` : '';
            return `
                <div class="flex items-center gap-1.5 text-xs text-gray-800 font-bold bg-gray-50 px-2.5 py-1 rounded-lg border border-gray-100">
                    <span class="w-5 h-5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-black flex items-center justify-center shrink-0">${it.quantity || 1}×</span>
                    <span class="truncate max-w-[150px]">${it.name || 'منتج'}</span>
                    ${colorHtml}
                </div>
            `;
        }).join('');

        const totalItemsCount = itemsList.reduce((acc, it) => acc + (it.quantity || 1), 0);

        return `
            <tr class="hover:bg-gray-50/80 transition-colors" id="order-row-${order.id}">
                <!-- كود الطلب والتاريخ -->
                <td class="px-5 py-4" data-label="الطلب والتاريخ">
                    <div class="flex items-center gap-3">
                        <div class="w-10 h-10 rounded-xl bg-gradient-to-br from-[#10290e] to-[#1e4a1a] text-white font-black flex items-center justify-center text-lg shadow-sm shrink-0">
                            <i class="ph-fill ph-receipt text-xl text-green-300"></i>
                        </div>
                        <div class="min-w-0 pr-1">
                            <div class="font-extrabold text-gray-900 text-sm flex items-center gap-2">
                                <span class="cursor-pointer hover:text-emerald-700 transition font-mono tracking-tight font-black" onclick="openOrderModal('${order.id}')">#${order.id}</span>
                                ${currentStatus === 'جديد' ? '<span class="inline-block w-2.5 h-2.5 rounded-full bg-blue-500 animate-pulse shrink-0" title="طلب جديد"></span>' : ''}
                            </div>
                            <div class="flex items-center gap-2 text-xs text-gray-500 mt-1 font-semibold">
                                <span><i class="ph ph-calendar text-emerald-600"></i> ${timeInfo.date}</span>
                                <span>•</span>
                                <span class="text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded font-bold shrink-0">${timeInfo.relative}</span>
                            </div>
                        </div>
                    </div>
                </td>

                <!-- العميل والتواصل -->
                <td class="px-5 py-4" data-label="العميل والتواصل">
                    <div>
                        <div class="font-extrabold text-gray-900 text-sm flex items-center gap-2">
                            <span>${order.customer_name || 'بدون اسم'}</span>
                        </div>
                        <div class="flex items-center gap-1.5 text-xs text-gray-500 mt-0.5 font-bold">
                            <i class="ph-fill ph-map-pin text-emerald-600"></i>
                            <span>${order.governorate || 'غير محدد'}</span>
                        </div>
                        <div class="flex items-center gap-2 mt-2">
                            <a href="${waUrl}" target="_blank" class="inline-flex items-center gap-1 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white px-2.5 py-1 rounded-lg border border-emerald-200 text-xs font-bold transition shadow-sm group" title="محادثة واتساب مباشرة">
                                <i class="ph-fill ph-whatsapp-logo text-sm text-emerald-600 group-hover:text-white transition"></i>
                                <span dir="ltr">${order.customer_phone || '-'}</span>
                            </a>
                            <a href="tel:${order.customer_phone || ''}" class="w-7 h-7 rounded-lg bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center transition" title="اتصال هاتفي">
                                <i class="ph-bold ph-phone text-xs"></i>
                            </a>
                        </div>
                    </div>
                </td>

                <!-- المبلغ الكلي -->
                <td class="px-5 py-4" data-label="المبلغ الكلي">
                    <div class="flex flex-col">
                        <div class="flex items-center gap-2">
                            <span class="font-black text-emerald-700 text-lg">${order.total || 0} ج.م</span>
                            <span class="text-[11px] bg-emerald-50 text-emerald-800 border border-emerald-200/60 px-2 py-0.5 rounded-md font-bold">${totalItemsCount} قطع (${itemsList.length} أصناف)</span>
                        </div>
                        <div class="text-[11px] text-gray-500 font-bold mt-1">
                            <span>المنتجات: ${order.subtotal || 0} ج</span>
                            <span> • الشحن: ${order.shipping_cost || 0} ج</span>
                        </div>
                        <span class="text-[10px] text-gray-400 font-semibold mt-0.5">الدفع عند الاستلام (كاش)</span>
                    </div>
                </td>

                <!-- حالة الطلب -->
                <td class="px-5 py-4 text-center" data-label="حالة الطلب">
                    <select onchange="updateOrderStatus('${order.id}', this.value)" class="text-xs font-bold px-3 py-1.5 rounded-full border ${statusBadgeClass} outline-none cursor-pointer shadow-sm transition">
                        <option value="جديد" ${currentStatus === 'جديد' ? 'selected' : ''}>جديد 🔔</option>
                        <option value="قيد التجهيز" ${currentStatus === 'قيد التجهيز' ? 'selected' : ''}>قيد التجهيز 📦</option>
                        <option value="تم الشحن" ${currentStatus === 'تم الشحن' ? 'selected' : ''}>تم الشحن 🚚</option>
                        <option value="مكتمل" ${currentStatus === 'مكتمل' ? 'selected' : ''}>مكتمل ومستلم ✅</option>
                        <option value="ملغي" ${currentStatus === 'ملغي' ? 'selected' : ''}>ملغي ❌</option>
                    </select>
                </td>

                <!-- الإجراءات -->
                <td class="px-5 py-4 text-center" data-label="الإجراءات">
                    <div class="flex items-center justify-center gap-1.5">
                        <button onclick="openOrderModal('${order.id}')" class="bg-emerald-50 hover:bg-emerald-600 hover:text-white text-emerald-800 px-3 py-1.5 rounded-xl font-bold text-xs transition flex items-center gap-1 shadow-sm border border-emerald-200" title="عرض تفاصيل الأوردر">
                            <i class="ph-bold ph-eye text-sm"></i>
                            <span>التفاصيل</span>
                        </button>
                        <button onclick="printOrderInvoice('${order.id}')" class="w-8 h-8 rounded-xl bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white flex items-center justify-center transition border border-blue-100 shadow-sm" title="طباعة الفاتورة">
                            <i class="ph-bold ph-printer text-sm"></i>
                        </button>
                        <button onclick="deleteOrder('${order.id}')" class="w-8 h-8 rounded-xl bg-red-50 hover:bg-red-600 text-red-600 hover:text-white flex items-center justify-center transition border border-red-100 shadow-sm" title="حذف الطلب">
                            <i class="ph-bold ph-trash text-sm"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
};

// Modal Handling for Orders
window.openOrderModal = function(id) {
    const order = allOrders.find(o => o.id === id);
    if (!order) return;

    activeOrderId = id;
    const timeInfo = formatOrderDate(order.created_at);
    const waUrl = getOrderWhatsAppUrl(order.customer_phone, order.customer_name, order.id, order.total);

    document.getElementById('modal-order-id').innerText = '#' + (order.id || '');
    document.getElementById('modal-order-customer-name').innerHTML = `<i class="ph-fill ph-user"></i> ${order.customer_name || 'بدون اسم'}`;
    document.getElementById('modal-order-time').innerHTML = `<i class="ph-fill ph-clock"></i> ${timeInfo.full}`;

    // Status badge
    const currentStatus = order.status || 'جديد';
    const statusBadge = document.getElementById('modal-order-status-badge');
    if (statusBadge) statusBadge.innerText = currentStatus;

    // Contact buttons
    document.getElementById('modal-order-wa-btn').href = waUrl;
    document.getElementById('modal-order-call-btn').href = `tel:${order.customer_phone || ''}`;

    const statusSelect = document.getElementById('modal-order-status-select');
    if (statusSelect) statusSelect.value = currentStatus;

    // Customer info card
    document.getElementById('modal-cust-name').innerText = order.customer_name || '-';
    document.getElementById('modal-cust-phone').innerText = order.customer_phone || '-';
    document.getElementById('modal-cust-phone2').innerText = order.customer_phone2 || 'لا يوجد';
    document.getElementById('modal-cust-email').innerText = order.customer_email || 'غير مسجل';
    document.getElementById('modal-cust-gov').innerText = order.governorate || '-';
    document.getElementById('modal-cust-address').innerText = order.address || 'العنوان غير محدد';
    document.getElementById('modal-cust-payment').innerText = order.payment_method || 'الدفع عند الاستلام (كاش)';

    // Notes
    const notesContainer = document.getElementById('modal-order-notes-container');
    const notesText = document.getElementById('modal-order-notes');
    if (order.notes && order.notes.trim()) {
        notesContainer.classList.remove('hidden');
        notesText.innerText = order.notes;
    } else {
        notesContainer.classList.add('hidden');
    }

    // Items table in modal
    let itemsList = [];
    if (Array.isArray(order.items)) {
        itemsList = order.items;
    } else if (typeof order.items === 'string') {
        try { itemsList = JSON.parse(order.items); } catch(e) {}
    }

    const itemsCountEl = document.getElementById('modal-order-items-count');
    if (itemsCountEl) itemsCountEl.innerText = `${itemsList.length} أصناف (${itemsList.reduce((acc, it) => acc + (it.quantity || 1), 0)} قطع)`;

    const itemsTbody = document.getElementById('modal-order-items-tbody');
    if (itemsTbody) {
        itemsTbody.innerHTML = itemsList.map(it => {
            const colorHtml = it.selectedColor ? `
                <div class="inline-flex items-center gap-1.5 bg-gray-50 border border-gray-200 px-2 py-0.5 rounded-md text-xs font-bold text-gray-700">
                    <span class="w-3 h-3 rounded-full border border-gray-300" style="background-color: ${it.selectedColor.code || '#000'}"></span>
                    <span>${it.selectedColor.name}</span>
                </div>
            ` : '<span class="text-gray-400 text-xs font-semibold">بدون لون / قياسي</span>';

            const lineTotal = ((parseFloat(it.price) || 0) * (parseInt(it.quantity) || 1)).toFixed(2);

            return `
                <tr class="hover:bg-gray-50/50">
                    <td class="p-3">
                        <div class="flex items-center gap-2.5">
                            <div class="w-10 h-10 rounded-lg bg-gray-100 overflow-hidden shrink-0 flex items-center justify-center text-gray-400 border border-gray-200">
                                ${it.image ? `<img src="${it.image}" alt="${it.name}" class="w-full h-full object-cover">` : '<i class="ph-fill ph-package text-xl"></i>'}
                            </div>
                            <span class="font-extrabold text-gray-900">${it.name || 'منتج'}</span>
                        </div>
                    </td>
                    <td class="p-3">${colorHtml}</td>
                    <td class="p-3 text-center font-black text-gray-800">${it.quantity || 1}</td>
                    <td class="p-3 text-center font-bold text-gray-600">${it.price || 0} ج</td>
                    <td class="p-3 text-left font-black text-emerald-800">${lineTotal} ج</td>
                </tr>
            `;
        }).join('');
    }

    // Financial breakdown
    document.getElementById('modal-order-subtotal').innerText = (order.subtotal || 0) + ' جنيه';
    document.getElementById('modal-order-shipping').innerText = (order.shipping_cost || 0) + ' جنيه';
    document.getElementById('modal-order-total').innerText = (order.total || 0) + ' جنيه';

    // Admin notes
    document.getElementById('modal-order-admin-notes').value = order.admin_notes || '';

    // Show modal
    document.getElementById('order-detail-modal').classList.remove('hidden');
};

window.closeOrderModal = function() {
    activeOrderId = null;
    document.getElementById('order-detail-modal').classList.add('hidden');
};

// Update order status
window.updateOrderStatus = async function(id, newStatus) {
    const idx = allOrders.findIndex(o => o.id === id);
    if (idx !== -1) {
        allOrders[idx].status = newStatus;
    }

    localStorage.setItem('asmaa_orders', JSON.stringify(allOrders));
    updateOrdersStats();
    renderOrdersTable();

    if (isSupabaseOrdersTableReady) {
        try {
            await supabaseClient.from('orders').update({ status: newStatus }).eq('id', id);
        } catch(e) { console.warn('Supabase status update error:', e); }
    }

    AdminToast.show(`تم تحديث حالة الطلب إلى: ${newStatus}`);
};

window.updateOrderStatusFromModal = function(newStatus) {
    if (!activeOrderId) return;
    updateOrderStatus(activeOrderId, newStatus);
    const statusBadge = document.getElementById('modal-order-status-badge');
    if (statusBadge) statusBadge.innerText = newStatus;
};

// Save admin internal notes for order
window.saveOrderAdminNoteFromModal = async function() {
    if (!activeOrderId) return;
    const noteText = document.getElementById('modal-order-admin-notes')?.value || '';
    const idx = allOrders.findIndex(o => o.id === activeOrderId);
    if (idx !== -1) {
        allOrders[idx].admin_notes = noteText;
    }

    localStorage.setItem('asmaa_orders', JSON.stringify(allOrders));

    if (isSupabaseOrdersTableReady) {
        try {
            await supabaseClient.from('orders').update({ admin_notes: noteText }).eq('id', activeOrderId);
        } catch(e) { console.warn('Supabase note save error:', e); }
    }

    AdminToast.show('تم حفظ ملاحظات الإدارة بنجاح ✓');
};

// Delete order
window.deleteOrder = async function(id) {
    if (!id) return;
    const targetIdStr = String(id);
    const order = allOrders.find(o => String(o.id || '') === targetIdStr);
    const code = order?.id || id;

    if (!confirm(`هل أنتِ متأكدة من رغبتكِ في حذف طلب (#${code}) نهائياً؟`)) {
        return;
    }

    // 1. تسجيل المعرف في القائمة السوداء المحذوفة لمنع رجوعه
    try {
        const deletedOrderIds = JSON.parse(localStorage.getItem('asmaa_deleted_order_ids') || '[]');
        if (!deletedOrderIds.includes(targetIdStr)) {
            deletedOrderIds.push(targetIdStr);
            localStorage.setItem('asmaa_deleted_order_ids', JSON.stringify(deletedOrderIds));
        }
    } catch(e) { console.warn('Deleted orders blacklist error:', e); }

    // 2. الحذف من الذاكرة المحلية والواجهة فوراً
    allOrders = allOrders.filter(o => String(o.id || '') !== targetIdStr);
    localStorage.setItem('asmaa_orders', JSON.stringify(allOrders));

    if (activeOrderId && String(activeOrderId) === targetIdStr) {
        closeOrderModal();
    }

    updateOrdersStats();
    renderOrdersTable();

    // 3. الحذف من Supabase
    try {
        const { error } = await supabaseClient.from('orders').delete().eq('id', targetIdStr);
        if (error) console.warn('Supabase order delete response error:', error.message);
    } catch(e) {
        console.warn('Supabase order delete error:', e);
    }

    AdminToast.show('تم حذف الطلب نهائياً بنجاح ✓');
};

window.deleteOrderFromModal = function() {
    if (!activeOrderId) return;
    const idToDelete = activeOrderId;
    closeOrderModal();
    deleteOrder(idToDelete);
};

// Print Order Invoice
window.printOrderInvoice = function(id) {
    const order = allOrders.find(o => o.id === id);
    if (!order) return;

    const timeInfo = formatOrderDate(order.created_at);

    let itemsList = [];
    if (Array.isArray(order.items)) {
        itemsList = order.items;
    } else if (typeof order.items === 'string') {
        try { itemsList = JSON.parse(order.items); } catch(e) {}
    }

    const itemsRows = itemsList.map((it, idx) => {
        const colorName = it.selectedColor ? it.selectedColor.name : '---';
        const lineTotal = ((parseFloat(it.price) || 0) * (parseInt(it.quantity) || 1)).toFixed(2);
        return `
            <tr>
                <td style="padding:10px; border:1px solid #ddd; text-align:center;">${idx + 1}</td>
                <td style="padding:10px; border:1px solid #ddd; font-weight:bold;">${it.name || 'منتج'}</td>
                <td style="padding:10px; border:1px solid #ddd; text-align:center;">${colorName}</td>
                <td style="padding:10px; border:1px solid #ddd; text-align:center; font-weight:bold;">${it.quantity || 1}</td>
                <td style="padding:10px; border:1px solid #ddd; text-align:center;">${it.price || 0} ج</td>
                <td style="padding:10px; border:1px solid #ddd; text-align:center; font-weight:bold;">${lineTotal} ج</td>
            </tr>
        `;
    }).join('');

    const invoiceHtml = `
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
        <head>
            <meta charset="UTF-8">
            <title>فاتورة طلب رقم #${order.id} - Asmaa Ecoway</title>
            <style>
                body { font-family: 'Cairo', Arial, sans-serif; margin: 0; padding: 25px; color: #222; direction: rtl; }
                .invoice-header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #2d5a27; padding-bottom: 15px; margin-bottom: 20px; }
                .store-title { font-size: 24px; font-weight: 900; color: #2d5a27; }
                .invoice-tag { font-size: 20px; font-weight: bold; color: #333; }
                .details-box { display: flex; justify-content: space-between; background: #f8faf8; border: 1px solid #e2e8f0; border-radius: 12px; padding: 15px; margin-bottom: 20px; }
                .col { flex: 1; font-size: 13px; line-height: 1.8; }
                table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
                th { background-color: #2d5a27; color: white; padding: 10px; border: 1px solid #2d5a27; }
                .totals-card { margin-right: auto; width: 300px; background: #fcfdfc; border: 1px solid #cbd5e1; border-radius: 10px; padding: 15px; font-size: 14px; }
                .totals-row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px dashed #e2e8f0; }
                .totals-row.grand { font-size: 18px; font-weight: 900; color: #2d5a27; border-bottom: none; padding-top: 10px; }
                .notes-card { margin-top: 20px; background: #fffbeb; border: 1px solid #fef3c7; border-radius: 8px; padding: 12px; font-size: 13px; }
                .footer { margin-top: 40px; text-align: center; font-size: 12px; color: #777; border-top: 1px solid #eee; padding-top: 15px; }
                @media print {
                    body { padding: 0; }
                    .no-print { display: none; }
                }
            </style>
        </head>
        <body>
            <div class="no-print" style="margin-bottom: 15px; text-align: left;">
                <button onclick="window.print()" style="background:#2d5a27;color:white;border:none;padding:10px 20px;border-radius:8px;font-weight:bold;cursor:pointer;font-family:inherit;">طباعة الفاتورة الآن 🖨️</button>
            </div>
            <div class="invoice-header">
                <div>
                    <div class="store-title">🌿 Asmaa Ecoway Products</div>
                    <div style="font-size:12px;color:#666;">متجر منتجات إيكوواي مصر الرسمية</div>
                </div>
                <div style="text-align: left;">
                    <div class="invoice-tag">فاتورة طلب: #${order.id}</div>
                    <div style="font-size:12px;color:#666;">تاريخ الطلب: ${timeInfo.full}</div>
                </div>
            </div>

            <div class="details-box">
                <div class="col">
                    <strong>معلومات العميل:</strong><br>
                    الاسم: <b>${order.customer_name || '-'}</b><br>
                    الهاتف: <b>${order.customer_phone || '-'}</b> ${order.customer_phone2 ? `(إضافي: ${order.customer_phone2})` : ''}<br>
                    البريد: ${order.customer_email || 'غير مسجل'}
                </div>
                <div class="col" style="margin-right:20px;">
                    <strong>معلومات الشحن والتوصيل:</strong><br>
                    المحافظة: <b>${order.governorate || '-'}</b><br>
                    العنوان: <b>${order.address || '-'}</b><br>
                    طريقة الدفع: <b>${order.payment_method || 'الدفع عند الاستلام (كاش)'}</b>
                </div>
            </div>

            ${order.notes ? `
                <div class="notes-card">
                    <strong>ملاحظات العميل:</strong> ${order.notes}
                </div>
            ` : ''}

            <table>
                <thead>
                    <tr>
                        <th style="width: 40px;">#</th>
                        <th>اسم المنتج</th>
                        <th style="width: 100px;">اللون</th>
                        <th style="width: 70px;">الكمية</th>
                        <th style="width: 90px;">السعر للوحدة</th>
                        <th style="width: 100px;">الإجمالي</th>
                    </tr>
                </thead>
                <tbody>
                    ${itemsRows}
                </tbody>
            </table>

            <div class="totals-card">
                <div class="totals-row">
                    <span>إجمالي المنتجات:</span>
                    <span>${order.subtotal || 0} جنيه</span>
                </div>
                <div class="totals-row">
                    <span>مصاريف الشحن والتوصيل:</span>
                    <span>${order.shipping_cost || 0} جنيه</span>
                </div>
                <div class="totals-row grand">
                    <span>المبلغ المطلوب تحصيله:</span>
                    <span>${order.total || 0} جنيه</span>
                </div>
            </div>

            <div class="footer">
                شكراً لتسوقكم من متجر Asmaa Ecoway Products! • لخدمة العملاء والاستفسارات (واتساب): 01129846584
            </div>

            <script>
                window.onload = function() {
                    setTimeout(() => window.print(), 300);
                }
            </script>
        </body>
        </html>
    `;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
        printWindow.document.write(invoiceHtml);
        printWindow.document.close();
    }
};

window.printOrderInvoiceFromModal = function() {
    if (!activeOrderId) return;
    printOrderInvoice(activeOrderId);
};

// Export Orders to CSV (Excel with Arabic UTF-8 support)
window.exportOrdersToCSV = function() {
    if (allOrders.length === 0) {
        AdminToast.show('لا توجد طلبات لتصديرها حالياً', 'warning');
        return;
    }

    const headers = [
        'كود الطلب',
        'تاريخ وتوقيت الطلب',
        'اسم العميل',
        'رقم الهاتف الأساسي',
        'رقم الهاتف الإضافي',
        'البريد الإلكتروني',
        'المحافظة',
        'العنوان بالتفصيل',
        'ملاحظات العميل',
        'تفاصيل المنتجات والكميات والألوان',
        'إجمالي المنتجات',
        'تكلفة الشحن',
        'الإجمالي الكلي المطلوب تحصيله',
        'طريقة الدفع',
        'حالة الطلب',
        'ملاحظات الإدارة'
    ];

    const rows = allOrders.map(o => {
        const timeInfo = formatOrderDate(o.created_at);

        let itemsList = [];
        if (Array.isArray(o.items)) itemsList = o.items;
        else if (typeof o.items === 'string') {
            try { itemsList = JSON.parse(o.items); } catch(e) {}
        }

        const itemsString = itemsList.map(it => {
            const color = it.selectedColor ? ` [اللون: ${it.selectedColor.name}]` : '';
            return `${it.name || 'منتج'}${color} (الكمية: ${it.quantity || 1} × ${it.price || 0}ج)`;
        }).join(' | ');

        return [
            `"${(o.id || '').replace(/"/g, '""')}"`,
            `"${timeInfo.full}"`,
            `"${(o.customer_name || '').replace(/"/g, '""')}"`,
            `"${(o.customer_phone || '').replace(/"/g, '""')}"`,
            `"${(o.customer_phone2 || '').replace(/"/g, '""')}"`,
            `"${(o.customer_email || '').replace(/"/g, '""')}"`,
            `"${(o.governorate || '').replace(/"/g, '""')}"`,
            `"${(o.address || '').replace(/"/g, '""')}"`,
            `"${(o.notes || '').replace(/"/g, '""')}"`,
            `"${itemsString.replace(/"/g, '""')}"`,
            `"${o.subtotal || 0}"`,
            `"${o.shipping_cost || 0}"`,
            `"${o.total || 0}"`,
            `"${(o.payment_method || 'الدفع عند الاستلام').replace(/"/g, '""')}"`,
            `"${(o.status || 'جديد').replace(/"/g, '""')}"`,
            `"${(o.admin_notes || '').replace(/"/g, '""')}"`
        ].join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `طلبات_متجر_اسماء_ايكوواي_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    AdminToast.show('تم تصدير ملف إكسل لجميع الطلبات بنجاح ✓');
};

// Copy SQL Snippet for Orders Table
window.copyOrdersSqlSnippet = function() {
    const sql = `CREATE TABLE IF NOT EXISTS public.orders (
    id TEXT PRIMARY KEY,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    customer_name TEXT NOT NULL,
    customer_email TEXT,
    customer_phone TEXT NOT NULL,
    customer_phone2 TEXT,
    governorate TEXT NOT NULL,
    address TEXT NOT NULL,
    notes TEXT DEFAULT '',
    payment_method TEXT DEFAULT 'الدفع عند الاستلام (كاش)',
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    subtotal NUMERIC NOT NULL DEFAULT 0,
    shipping_cost NUMERIC NOT NULL DEFAULT 0,
    total NUMERIC NOT NULL DEFAULT 0,
    status TEXT DEFAULT 'جديد',
    admin_notes TEXT DEFAULT ''
);
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow public insert to orders" ON public.orders FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow select for all on orders" ON public.orders FOR SELECT TO public USING (true);
CREATE POLICY "Allow update for all on orders" ON public.orders FOR UPDATE TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow delete for all on orders" ON public.orders FOR DELETE TO public USING (true);`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(sql).then(() => {
            AdminToast.show('تم نسخ كود SQL لجدول الطلبات! الصقيه في Supabase SQL Editor واضغطي Run');
        }).catch(() => {
            prompt('انسخي كود SQL التالي:', sql);
        });
    } else {
        prompt('انسخي كود SQL التالي:', sql);
    }
};

// ==================== Live Auto-Sync & Real-Time Engine (التحديث التلقائي الفوري بدون ريفريش) ====================

let isRealtimeEngineStarted = false;
let sharedAudioCtx = null;

// تفعيل وتجهيز AudioContext تلقائياً عند أول تفاعل من المستخدم لضمان عمل التنبيهات الصوتية
function getAudioContext() {
    try {
        if (!sharedAudioCtx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) sharedAudioCtx = new AudioCtx();
        }
        if (sharedAudioCtx && sharedAudioCtx.state === 'suspended') {
            sharedAudioCtx.resume().catch(() => {});
        }
        return sharedAudioCtx;
    } catch(e) {
        return null;
    }
}
['click', 'touchstart', 'keydown'].forEach(evt => {
    window.addEventListener(evt, () => getAudioContext(), { once: true, passive: true });
});

// صوت ناعم احترافي (Ding-Dong) عند وصول أي طلب جديد
function playLiveChime() {
    try {
        const ctx = getAudioContext();
        if (!ctx) return;
        const now = ctx.currentTime;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(659.25, now); // E5
        osc.frequency.setValueAtTime(880.00, now + 0.12); // A5

        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.25, now + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now);
        osc.stop(now + 0.55);
    } catch(e) {
        console.warn('Audio chime notice:', e);
    }
}

// فحص صامت فوري ومدمج (سحابي ومحلي) لتحديث الجداول والإحصائيات تلقائياً
window.performSilentAutoCheck = async function() {
    // 1. فحص وتحديث طلبات الشراء (Orders)
    try {
        const deletedOrderIds = new Set(JSON.parse(localStorage.getItem('asmaa_deleted_order_ids') || '[]'));
        let combinedOrders = [];

        if (window.supabaseClient) {
            const { data: cloudData, error: ordErr } = await supabaseClient
                .from('orders')
                .select('*')
                .order('created_at', { ascending: false });
            if (!ordErr && cloudData) {
                combinedOrders = cloudData;
            }
        }

        // دمج التخزين المحلي لضمان عدم ضياع أي طلب حتى لو كان أوفلاين أو محلي
        const localOrders = JSON.parse(localStorage.getItem('asmaa_orders') || '[]');
        const existingOrderIds = new Set(combinedOrders.map(o => String(o.id)));
        for (const lo of localOrders) {
            if (lo.id && !existingOrderIds.has(String(lo.id))) {
                combinedOrders.push(lo);
            }
        }

        const cleanOrders = combinedOrders
            .filter(o => o.id && !deletedOrderIds.has(String(o.id)))
            .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

        const currentIds = new Set(allOrders.map(o => String(o.id)));
        const newOrdersFound = cleanOrders.filter(o => !currentIds.has(String(o.id)));

        if (newOrdersFound.length > 0) {
            allOrders = cleanOrders;
            localStorage.setItem('asmaa_orders', JSON.stringify(allOrders));
            updateOrdersStats();
            populateOrdersGovernorates();
            renderOrdersTable();
            playLiveChime();
            const firstName = newOrdersFound[0].customer_name || 'عميل جديد';
            AdminToast.show(`🔔 طلب شراء جديد وصل الآن: #${newOrdersFound[0].id} (${firstName})`, 'success');
        } else if (cleanOrders.length !== allOrders.length) {
            allOrders = cleanOrders;
            localStorage.setItem('asmaa_orders', JSON.stringify(allOrders));
            updateOrdersStats();
            renderOrdersTable();
        }
    } catch(e) {
        console.warn('Orders auto-check notice:', e);
    }

    // 2. فحص وتحديث طلبات الانضمام للفريق (Team Applications)
    try {
        const deletedTeamIds = new Set(JSON.parse(localStorage.getItem('asmaa_deleted_team_app_ids') || '[]'));
        let combinedApps = [];

        if (window.supabaseClient) {
            const { data: cloudApps, error: appErr } = await supabaseClient
                .from('team_applications')
                .select('*')
                .order('created_at', { ascending: false });
            if (!appErr && cloudApps) {
                combinedApps = cloudApps;
            }
        }

        // دمج التخزين المحلي لطلبات الفريق
        const localApps = JSON.parse(localStorage.getItem('asmaa_team_applications') || '[]');
        const existingAppIds = new Set(combinedApps.map(a => String(a.id)));
        for (const la of localApps) {
            if (la.id && !existingAppIds.has(String(la.id))) {
                combinedApps.push(la);
            }
        }

        const cleanApps = combinedApps
            .filter(a => a.id && !deletedTeamIds.has(String(a.id)))
            .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

        const currentAppIds = new Set(allApplications.map(a => String(a.id)));
        const newAppsFound = cleanApps.filter(a => !currentAppIds.has(String(a.id)));

        if (newAppsFound.length > 0) {
            allApplications = cleanApps;
            localStorage.setItem('asmaa_team_applications', JSON.stringify(allApplications));
            updateApplicationsStats();
            renderApplicationsTable();
            playLiveChime();
            const appName = newAppsFound[0].full_name || 'متقدمة جديدة';
            AdminToast.show(`🌟 طلب انضمام جديد للفريق وصل الآن: ${appName}`, 'success');
        } else if (cleanApps.length !== allApplications.length) {
            allApplications = cleanApps;
            localStorage.setItem('asmaa_team_applications', JSON.stringify(allApplications));
            updateApplicationsStats();
            renderApplicationsTable();
        }
    } catch(e) {
        console.warn('Team apps auto-check notice:', e);
    }
};

// تفعيل المحرك التلقائي الشامل لظهور الطلبات فوراً بدون ريفريش
window.startRealtimeEngine = function() {
    if (isRealtimeEngineStarted) return;
    isRealtimeEngineStarted = true;

    // 1. مزامنة فورية فائقة السرعة بين النوافذ عبر BroadcastChannel (0ms زمن استجابة)
    try {
        if (typeof BroadcastChannel !== 'undefined') {
            const bc = new BroadcastChannel('asmaa_ecoway_live_sync');
            bc.onmessage = (event) => {
                window.performSilentAutoCheck();
            };
        }
    } catch(e) {}

    // 2. مزامنة التخزين المحلي Storage Event لضمان الاستجابة التلقائية عند إرسال أي نموذج
    window.addEventListener('storage', (e) => {
        if (e.key === 'asmaa_orders' || e.key === 'asmaa_team_applications') {
            window.performSilentAutoCheck();
        }
    });

    // 3. قنوات Supabase Realtime عبر WebSockets للمزامنة عبر الأجهزة المختلفة
    try {
        if (window.supabaseClient && typeof supabaseClient.channel === 'function') {
            const realtimeChannel = supabaseClient.channel('asmaa_live_stream_channel');
            
            realtimeChannel
                // استماع للبث المباشر (Broadcast)
                .on('broadcast', { event: 'new_order' }, () => window.performSilentAutoCheck())
                .on('broadcast', { event: 'new_application' }, () => window.performSilentAutoCheck())
                // استماع لتغيرات قاعدة البيانات PostgreSQL
                .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => window.performSilentAutoCheck())
                .on('postgres_changes', { event: '*', schema: 'public', table: 'team_applications' }, () => window.performSilentAutoCheck())
                .subscribe();
        }
    } catch(e) {
        console.warn('Realtime channel notice:', e);
    }

    // 4. فحص دوري صامت وسريع كل 4 ثوانٍ لضمان التحديث التلقائي اللحظي
    setInterval(() => {
        window.performSilentAutoCheck();
    }, 4000);

    // 5. فحص فوري عند العودة إلى التبويب أو التركيز على الشاشة
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden) window.performSilentAutoCheck();
    });
    window.addEventListener('focus', () => {
        window.performSilentAutoCheck();
    });
};

// ==================== Init ====================
document.addEventListener('DOMContentLoaded', checkAuthStatus);