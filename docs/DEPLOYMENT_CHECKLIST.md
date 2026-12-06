# 🚀 Deployment Checklist - قائمة النشر

## 📋 **قبل النشر:**

### **1. Code Quality** ✅
- [ ] كل الـTypeScript errors مصلحة
- [ ] كل الـESLint warnings مصلحة
- [ ] الـCode formatted (Prettier)
- [ ] ما في console.log غير ضرورية
- [ ] ما في commented code
- [ ] كل الـTODO/FIXME مصلحة

```bash
# تحقق من الأخطاء
npm run type-check
npm run lint
npm run format
```

---

### **2. Testing** 🧪
- [ ] كل الميزات الجديدة مختبرة
- [ ] الـregression testing (الميزات القديمة شغالة)
- [ ] Cross-browser testing (Chrome, Firefox, Safari)
- [ ] Mobile testing (Android, iOS)
- [ ] Network testing (Slow 3G, Offline)

---

### **3. Build** 📦
- [ ] الـbuild ينجح بدون errors
- [ ] الـbundle size معقول (< 500KB total)
- [ ] Source maps موجودة (للـdebug)
- [ ] Environment variables صحيحة

```bash
# بناء الـproduction
npm run build

# تحقق من الحجم
ls -lh dist/assets/

# تجربة الـbuild محلياً
npm run preview
```

---

### **4. Environment Variables** 🔐
- [ ] `.env.production` موجود
- [ ] `VITE_API_TARGET` صحيح
- [ ] `VITE_SITE_URL` صحيح
- [ ] ما في secrets بالكود
- [ ] الـAPI keys آمنة

```bash
# .env.production
VITE_API_TARGET=http://116.203.254.150:8015
VITE_SITE_URL=https://kartwnard.sy
```

---

### **5. Security** 🔒
- [ ] كل الـendpoints محمية صح
- [ ] Authentication يعمل
- [ ] Authorization يعمل (admin routes)
- [ ] Input validation موجودة
- [ ] XSS protection
- [ ] CSRF protection
- [ ] Rate limiting على الـAPI

---

### **6. Performance** ⚡
- [ ] Images optimized (WebP)
- [ ] Lazy loading مطبق
- [ ] Code splitting مطبق
- [ ] Caching strategy صحيحة
- [ ] Lighthouse score > 90

```bash
# تشغيل Lighthouse
npm run build
npm run preview
# افتح Chrome DevTools > Lighthouse > Run
```

---

### **7. SEO** 🔍
- [ ] Meta tags موجودة لكل صفحة
- [ ] Open Graph tags موجودة
- [ ] Sitemap.xml موجود
- [ ] Robots.txt موجود
- [ ] Canonical URLs صحيحة
- [ ] 404 page موجودة

---

### **8. PWA** 📱
- [ ] Service worker شغال
- [ ] Manifest.json صحيح
- [ ] Icons موجودة (192, 512, maskable)
- [ ] Offline fallback يعمل
- [ ] Install prompt يعمل

---

### **9. Analytics & Monitoring** 📊
- [ ] Google Analytics مضاف (اختياري)
- [ ] Error tracking مضاف (Sentry)
- [ ] Performance monitoring
- [ ] User behavior tracking

---

### **10. Database** 🗄️
- [ ] Backup موجود
- [ ] Migrations applied
- [ ] Indexes موجودة
- [ ] Constraints صحيحة

---

## 🌐 **النشر (Deployment):**

### **Frontend (Vercel/Netlify):**

#### **Vercel:**
```bash
# تثبيت Vercel CLI
npm i -g vercel

# Login
vercel login

# Deploy
vercel --prod

# أو
vercel deploy --prod
```

**vercel.json:**
```json
{
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "framework": "vite",
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ],
  "headers": [
    {
      "source": "/assets/(.*)",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, max-age=31536000, immutable"
        }
      ]
    }
  ]
}
```

#### **Netlify:**
```bash
# تثبيت Netlify CLI
npm i -g netlify-cli

# Login
netlify login

# Deploy
netlify deploy --prod
```

**netlify.toml:**
```toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200

[[headers]]
  for = "/assets/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"
```

---

### **Backend (DigitalOcean/AWS):**

```bash
# SSH للسيرفر
ssh user@116.203.254.150

# Pull latest code
cd /var/www/kartwnard
git pull origin main

# Install dependencies
npm install --production

# Run migrations
npm run migrate

# Restart server
pm2 restart kartwnard

# Check logs
pm2 logs kartwnard
```

---

### **Nginx Configuration:**

```nginx
# /etc/nginx/sites-available/kartwnard

server {
    listen 80;
    server_name kartwnard.sy www.kartwnard.sy;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name kartwnard.sy www.kartwnard.sy;

    ssl_certificate /etc/letsencrypt/live/kartwnard.sy/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/kartwnard.sy/privkey.pem;

    # Frontend
    root /var/www/kartwnard/client/dist;
    index index.html;

    # API Proxy
    location /api/ {
        proxy_pass http://localhost:8015/API/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # Uploads
    location /uploads/ {
        proxy_pass http://localhost:8015/uploads/;
    }

    # SPA fallback
    location / {
        try_files $uri $uri/ /index.html;
    }

    # Caching
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Gzip
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;
}
```

```bash
# تفعيل الـconfig
sudo ln -s /etc/nginx/sites-available/kartwnard /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

---

### **SSL Certificate (Let's Encrypt):**

```bash
# تثبيت Certbot
sudo apt install certbot python3-certbot-nginx

# الحصول على شهادة
sudo certbot --nginx -d kartwnard.sy -d www.kartwnard.sy

# تجديد تلقائي
sudo certbot renew --dry-run
```

---

## ✅ **بعد النشر:**

### **1. Smoke Testing** 🔥
- [ ] الصفحة الرئيسية تفتح
- [ ] تسجيل الدخول يعمل
- [ ] الألعاب تظهر
- [ ] السلة تعمل
- [ ] الطلبات تعمل
- [ ] Admin panel يعمل
- [ ] الميزات الجديدة تعمل

### **2. Monitoring** 📊
- [ ] الـerrors تُراقب
- [ ] الـperformance تُراقب
- [ ] الـuptime تُراقب
- [ ] الـtraffic تُراقب

### **3. Backups** 💾
- [ ] Database backup
- [ ] Code backup (Git tags)
- [ ] Uploads backup

```bash
# Git tag للنسخة
git tag -a v1.0.0 -m "Release v1.0.0"
git push origin v1.0.0

# Database backup
pg_dump dbname > backup_$(date +%Y%m%d).sql
```

---

## 🔄 **Rollback Plan:**

إذا صار مشكلة:

```bash
# Frontend (Vercel)
vercel rollback

# Backend
git checkout v0.9.0
npm install
pm2 restart kartwnard

# Database
psql dbname < backup_20241204.sql
```

---

## 📝 **Post-Deployment Notes:**

```markdown
## Deployment v1.0.0 - 2024-12-04

### ✅ Deployed:
- Admin Dashboard
- Cafe Applications Management
- Return Inspections
- Cafe Reservations
- Coupons System
- Assistant Chatbot

### 🐛 Known Issues:
- None

### 📊 Metrics:
- Build size: 185KB
- Lighthouse score: 94
- FCP: 1.5s
- LCP: 2.2s

### 🔗 Links:
- Production: https://kartwnard.sy
- API: http://116.203.254.150:8015
- Monitoring: [link]
```

---

## 🎯 **Final Checklist:**

- [ ] Code reviewed
- [ ] Tests passed
- [ ] Build successful
- [ ] Environment variables set
- [ ] Security checked
- [ ] Performance optimized
- [ ] SEO configured
- [ ] PWA working
- [ ] Frontend deployed
- [ ] Backend deployed
- [ ] Database migrated
- [ ] SSL configured
- [ ] Monitoring active
- [ ] Backups created
- [ ] Smoke tests passed
- [ ] Team notified
- [ ] Documentation updated

**Ready to Ship! 🚀🎉**
