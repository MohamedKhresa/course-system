require('dotenv').config();
const { Database } = require('better-sqlite3');
const { createClient } = require('@supabase/supabase-js');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ يرجى إضافة SUPABASE_URL و SUPABASE_SERVICE_KEY في .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function migrate() {
  console.log('🔄 جاري قراءة البيانات من ملف SQLite المحلي...');
  
  let db;
  try {
    db = new Database('students.db', { fileMustExist: true });
  } catch (err) {
    console.error('❌ تعذر العثور على قاعدة البيانات المحلية students.db، يبدو أنه لا توجد بيانات لنقلها.');
    process.exit(0);
  }

  let students = [];
  try {
    students = db.prepare('SELECT * FROM students').all();
  } catch (err) {
    console.error('❌ فشل قراءة جدول الطلاب من قاعدة البيانات المحلية.');
    process.exit(1);
  }

  if (students.length === 0) {
    console.log('✅ قاعدة البيانات المحلية فارغة، لا توجد بيانات لنقلها.');
    process.exit(0);
  }

  console.log(`✅ وجدنا ${students.length} طالب، جاري الرفع إلى Supabase...`);

  // Insert to supabase in batches to avoid payload size issues
  const BATCH_SIZE = 50;
  for (let i = 0; i < students.length; i += BATCH_SIZE) {
    const batch = students.slice(i, i + BATCH_SIZE);
    
    const { error } = await supabase.from('students').insert(batch);
    if (error) {
      console.error(`❌ خطأ أثناء رفع الدفعة ${i} إلى ${i + batch.length}:`, error.message);
    } else {
      console.log(`✅ تم رفع الطلاب من ${i + 1} إلى ${Math.min(i + BATCH_SIZE, students.length)}`);
    }
  }

  console.log('🎉 اكتمل نقل البيانات بنجاح إلى Supabase!');
}

migrate();
