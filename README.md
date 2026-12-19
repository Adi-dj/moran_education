# האתר של מורן אליהו

אתר בעברית: הוראה מתקנת, קבוצות קטנות ומוכנות לכיתה א׳.

## מה יש באתר

| אזור | מי רואה | מה יש בו |
|---|---|---|
| כללי | כולם | דף הבית, "מי אני" עם כרטיסי האני מאמין, תכנים (בלוג), צרו קשר בוואטסאפ ובמייל |
| הורים | הורים רשומים שמורן אישרה | קביעת שיעור מתוך השעות הפנויות, תשלום בביט/פייבוקס וסימון "שילמתי", סיכומי השיעורים של כל ילד, הצטרפות לקבוצות ועדכונים מהקבוצה |
| ניהול | מורן בלבד | יומן זמינות (כולל חזרה שבועית), אישור הורים, מעקב תשלומים, כתיבת סיכום שיעור לכל ילד ושליחה בוואטסאפ, ניהול קבוצות ופרסום עדכונים, כתיבת תכנים לאתר, הגדרות |

## מצב הדגמה

כל עוד `js/config.js` ריק, האתר רץ ב"מצב הדגמה": הנתונים נשמרים רק בדפדפן, ואפשר להיכנס כ:

- מורן (ניהול): `moran@demo.co.il` / `123456`
- הורה רשום: `dana@demo.co.il` / `123456`

## הרצה מקומית

```bash
python3 -m http.server 8765
```

ואז לפתוח http://localhost:8765

## חיבור ל-Supabase (פעם אחת)

1. לפתוח חשבון ב-https://supabase.com ולצור פרויקט חדש (אזור: Frankfurt / EU).
2. ב-SQL Editor להדביק את כל `supabase/schema.sql` וללחוץ Run.
3. ב-Authentication → Sign In / Providers → Email: לכבות את "Confirm email" אם לא רוצים שההורים יצטרכו לאשר מייל (מומלץ להשאיר דלוק).
4. ב-Authentication → URL Configuration: להגדיר את Site URL לכתובת האתר.
5. ב-Project Settings → API להעתיק את Project URL ואת anon public key אל `js/config.js`.
6. מורן נרשמת באתר כמו הורה, ואז מריצים ב-SQL Editor:
   ```sql
   update public.profiles set role = 'admin', status = 'approved' where email = 'המייל של מורן';
   ```

### עדכונים למסד נתונים קיים

כשמוסיפים יכולות, קובץ העדכון נמצא בתיקייה `supabase/migrations/`. מריצים כל קובץ פעם אחת ב-SQL Editor, לפי הסדר.
(`schema.sql` כבר כולל את כל העדכונים, למקרה של פרויקט חדש.)

## פרסום ב-GitHub Pages

Settings → Pages → Source: Deploy from a branch → `main` / root.
האתר יעלה בכתובת `https://<user>.github.io/moran_education/`.

## מבנה הקבצים

- `index.html`, `about.html`, `blog.html` – העמודים הציבוריים
- `login.html` – כניסה והרשמה
- `parent.html` + `js/parent.js` – האזור האישי של ההורים
- `admin.html` + `js/admin.js` – אזור הניהול של מורן
- `js/api-supabase.js` / `js/api-demo.js` – גישה לנתונים (אמיתי / הדגמה)
- `css/style.css` – העיצוב ופלטת הפסטל
- `supabase/schema.sql` – מסד הנתונים וההרשאות
