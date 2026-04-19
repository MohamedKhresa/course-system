# 🎓 نظام تسجيل الطلاب

نظام متكامل لإدارة تسجيل طلاب الكورسات مع قاعدة بيانات SQLite.

---

## 🚀 تشغيل المشروع

### المتطلبات
- Node.js (تنزيل من: https://nodejs.org) — أي إصدار 18 أو أحدث

### الخطوات

```bash
# 1. ادخل على مجلد المشروع
cd student-system

# 2. نصّب المكتبات
npm install

# 3. شغّل السيرفر
node server.js
```

### 4. افتح المتصفح على:
```
http://localhost:3000
```

---

## 📁 هيكل الملفات

```
student-system/
├── server.js       ← الباك-إند (API + قاعدة البيانات)
├── index.html      ← الفرونت-إند (الواجهة)
├── package.json    ← إعدادات المشروع
├── students.db     ← قاعدة البيانات (تُنشأ تلقائياً عند أول تشغيل)
└── README.md       ← هذا الملف
```

---

## 🔌 API Endpoints

| Method | URL                    | الوصف               |
|--------|------------------------|---------------------|
| GET    | /api/students          | كل الطلاب           |
| GET    | /api/students?search=X | بحث                 |
| GET    | /api/students?payment=cash | فلترة حسب الدفع  |
| GET    | /api/stats             | الإحصائيات          |
| POST   | /api/students          | إضافة طالب جديد     |
| DELETE | /api/students/:id      | حذف طالب            |

---

## 💡 ملاحظات

- قاعدة البيانات `students.db` تُنشأ تلقائياً في نفس مجلد المشروع
- لا حاجة لأي إعداد إضافي — فقط `npm install` ثم `node server.js`
- يعمل على Windows و Mac و Linux
