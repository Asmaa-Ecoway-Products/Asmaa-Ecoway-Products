-- ====================================================================
-- كود إنشاء جدول طلبات الانضمام إلى الفريق (Ecoway Team Applications)
-- ====================================================================
-- تعليمات الاستخدام:
-- 1. افتح حسابك في Supabase واذهب إلى مشروعك.
-- 2. من القائمة الجانبية اضغط على (SQL Editor).
-- 3. اضغط على (New Query)، والصق هذا الكود كاملاً، ثم اضغط على زر (Run).
-- ====================================================================

-- 1. إنشاء جدول طلبات الانضمام
CREATE TABLE IF NOT EXISTS public.team_applications (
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

-- 2. تفعيل نظام الأمان RLS (Row Level Security)
ALTER TABLE public.team_applications ENABLE ROW LEVEL SECURITY;

-- 3. سياسة تسمح للمتقدمين الجدد بإرسال بياناتهم عبر الموقع (Insert)
DROP POLICY IF EXISTS "Allow public insert to team_applications" ON public.team_applications;
CREATE POLICY "Allow public insert to team_applications" 
ON public.team_applications
FOR INSERT 
TO public 
WITH CHECK (true);

-- 4. سياسة تسمح بالاطلاع على الطلبات في لوحة التحكم (Select)
DROP POLICY IF EXISTS "Allow select for all on team_applications" ON public.team_applications;
CREATE POLICY "Allow select for all on team_applications" 
ON public.team_applications
FOR SELECT 
TO public 
USING (true);

-- 5. سياسة تسمح بتحديث حالة وملاحظات الطلبات (Update)
DROP POLICY IF EXISTS "Allow update for all on team_applications" ON public.team_applications;
CREATE POLICY "Allow update for all on team_applications" 
ON public.team_applications
FOR UPDATE 
TO public 
USING (true)
WITH CHECK (true);

-- 6. سياسة تسمح بحذف الطلبات من لوحة التحكم (Delete)
DROP POLICY IF EXISTS "Allow delete for all on team_applications" ON public.team_applications;
CREATE POLICY "Allow delete for all on team_applications" 
ON public.team_applications
FOR DELETE 
TO public 
USING (true);

-- تم بنجاح! الآن أصبح جدول طلبات الانضمام جاهزاً للعمل سحابياً ومزامناً بالكامل.
