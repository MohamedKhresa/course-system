require('dotenv').config();
const http = require('http');
const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

// ── Database setup ──────────────────────────────────────────────
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ خطا: يرجى التأكد من إضافة SUPABASE_URL و SUPABASE_SERVICE_KEY في ملف .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// ── Helpers ─────────────────────────────────────────────────────
function json(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(JSON.stringify(data));
}

function serveFile(res, filePath, contentType) {
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
}

function parseBody(req) {
  return new Promise(resolve => {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try { resolve(JSON.parse(body)); }
      catch { resolve({}); }
    });
  });
}

// ── Routes ───────────────────────────────────────────────────────
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost`);
  const pathname = url.pathname;

  // CORS preflight
  if (req.method === 'OPTIONS') { json(res, 200, {}); return; }

  // Static files
  if (pathname === '/' || pathname === '/index.html') {
    serveFile(res, path.join(__dirname, 'index.html'), 'text/html; charset=utf-8');
    return;
  }

  // ── GET /api/students ──────────────────────────────────────────
  if (req.method === 'GET' && pathname === '/api/students') {
    const search  = url.searchParams.get('search') || '';
    const payment = url.searchParams.get('payment') || '';
    const course  = url.searchParams.get('course') || '';

    let query = supabase.from('students').select('*');

    if (search) {
      query = query.or(`name.ilike.%${search}%,phone.ilike.%${search}%,course.ilike.%${search}%`);
    }
    if (payment) { query = query.eq('payment', payment); }
    if (course)  { query = query.eq('course', course); }

    query = query.order('id', { ascending: false });

    const { data: students, error } = await query;
    
    if (error) {
      console.error(error);
      json(res, 500, { error: 'Database error' });
      return;
    }
    
    json(res, 200, students);
    return;
  }

  // ── GET /api/stats ─────────────────────────────────────────────
  if (req.method === 'GET' && pathname === '/api/stats') {
    try {
      // Supabase REST API doesn't easily do raw GROUP BY / SUM queries without RPC.
      // So we fetch all students and calculate stats in memory.
      const { data: students, error } = await supabase.from('students').select('*');
      if (error) throw error;

      let total = students.length;
      let revenue = 0;
      let byCourseMap = {};
      let byPaymentMap = {};
      let monthlyMap = {};

      students.forEach(s => {
        // Revenue
        revenue += parseFloat(s.amount) || 0;

        // By Course
        byCourseMap[s.course] = (byCourseMap[s.course] || 0) + 1;

        // By Payment
        if (!byPaymentMap[s.payment]) {
          byPaymentMap[s.payment] = { payment: s.payment, count: 0, total: 0 };
        }
        byPaymentMap[s.payment].count += 1;
        byPaymentMap[s.payment].total += parseFloat(s.amount) || 0;

        // Monthly
        if (s.reg_date) {
          const month = s.reg_date.substring(0, 7); // YYYY-MM
          if (!monthlyMap[month]) {
            monthlyMap[month] = { month, count: 0, revenue: 0 };
          }
          monthlyMap[month].count += 1;
          monthlyMap[month].revenue += parseFloat(s.amount) || 0;
        }
      });

      // Format for response
      const byCourse = Object.keys(byCourseMap).map(c => ({ course: c, count: byCourseMap[c] })).sort((a,b) => b.count - a.count);
      const byPayment = Object.values(byPaymentMap);
      const monthly = Object.values(monthlyMap).sort((a,b) => b.month.localeCompare(a.month)).slice(0, 12);

      json(res, 200, { total, revenue, byCourse, byPayment, monthly });
    } catch (err) {
      console.error(err);
      json(res, 500, { error: 'Stats error' });
    }
    return;
  }

  // ── POST /api/students ─────────────────────────────────────────
  if (req.method === 'POST' && pathname === '/api/students') {
    const b = await parseBody(req);

    if (!b.name || !b.phone || !b.course || !b.reg_date || !b.payment || !b.amount) {
      json(res, 400, { error: 'الحقول الإلزامية مفقودة' }); return;
    }

    const { data, error } = await supabase.from('students').insert([
      {
        name: b.name,
        phone: b.phone,
        email: b.email || null,
        age: b.age || null,
        nationality: b.nationality || null,
        passport: b.passport || null,
        course: b.course,
        reg_date: b.reg_date,
        payment: b.payment,
        amount: parseFloat(b.amount),
        card_last4: b.card_last4 || null,
        inst_count: b.inst_count || null,
        inst_value: b.inst_value || null,
        inst_first_date: b.inst_first_date || null,
        notes: b.notes || null
      }
    ]).select('id').single();

    if (error) {
      console.error(error);
      json(res, 500, { error: 'Database error' });
      return;
    }

    json(res, 201, { id: data.id, message: 'تم التسجيل بنجاح' });
    return;
  }

  // ── DELETE /api/students/:id ───────────────────────────────────
  if (req.method === 'DELETE' && pathname.startsWith('/api/students/')) {
    const id = parseInt(pathname.split('/').pop());
    if (isNaN(id)) { json(res, 400, { error: 'ID غير صالح' }); return; }
    
    const { error } = await supabase.from('students').delete().eq('id', id);
    if (error) {
      console.error(error);
      json(res, 500, { error: 'Database error' });
      return;
    }

    json(res, 200, { message: 'تم الحذف' });
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

const PORT = 3000;
server.listen(PORT, () => {
  console.log(`\n✅ السيرفر يعمل على: http://localhost:${PORT}\n`);
});
