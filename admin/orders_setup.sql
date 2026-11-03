-- ====================================================================
-- كود إنشاء جدول الطلبات والمبيعات (Ecoway Orders)
-- ====================================================================
-- تعليمات الاستخدام:
-- 1. افتح حسابك في Supabase واذهب إلى مشروعك.
-- 2. من القائمة الجانبية اضغط على (SQL Editor).
-- 3. اضغط على (New Query)، والصق هذا الكود كاملاً، ثم اضغط على زر (Run).
-- ====================================================================

-- 1. إنشاء جدول الطلبات
CREATE TABLE IF NOT EXISTS public.orders (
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

-- 2. تفعيل نظام الأمان RLS (Row Level Security)
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- 3. سياسة تسمح للعملاء بإرسال طلباتهم من الموقع (Insert)
DROP POLICY IF EXISTS "Allow public insert to orders" ON public.orders;
CREATE POLICY "Allow public insert to orders" 
ON public.orders
FOR INSERT 
TO public 
WITH CHECK (true);

-- 4. سياسة تسمح بالاطلاع على الطلبات في لوحة التحكم (Select)
DROP POLICY IF EXISTS "Allow select for all on orders" ON public.orders;
CREATE POLICY "Allow select for all on orders" 
ON public.orders
FOR SELECT 
TO public 
USING (true);

-- 5. سياسة تسمح بتحديث حالة وملاحظات الطلبات (Update)
DROP POLICY IF EXISTS "Allow update for all on orders" ON public.orders;
CREATE POLICY "Allow update for all on orders" 
ON public.orders
FOR UPDATE 
TO public 
USING (true)
WITH CHECK (true);

-- 6. سياسة تسمح بحذف الطلبات من لوحة التحكم (Delete)
DROP POLICY IF EXISTS "Allow delete for all on orders" ON public.orders;
CREATE POLICY "Allow delete for all on orders" 
ON public.orders
FOR DELETE 
TO public 
USING (true);

-- تم بنجاح! الآن أصبح جدول الطلبات جاهزاً للعمل واستقبال طلبات العملاء سحابياً ومزامنتها لحظة بلحظة.

