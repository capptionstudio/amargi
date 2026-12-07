# AMARGI

App de regalo: cajitas diarias, nuestro mapa, vales, mensajes desde la guardia y juegos.
Hecha con Vite + Supabase, publicada en Vercel e instalable como app (PWA).

## Puesta en marcha (una sola vez)

### 1. Supabase
1. Entrá a supabase.com con el mail de AMARGI y creá un proyecto llamado `amargi` (región **South America (São Paulo)**). Guardá la contraseña de la base.
2. **SQL Editor → New query**: pegá todo el contenido de `supabase/schema.sql` y tocá **Run**. Tiene que decir "Success".
3. **Authentication → Sign In / Providers**: desactivá **Allow new users to sign up** (así nadie más se puede registrar).
4. **Authentication → Users → Add user → Create new user**: creá tu usuario (tu mail y una contraseña, con **Auto Confirm User** tildado) y después el de ella.
5. Volvé al **SQL Editor** y corré esto, cambiando los mails y el nombre de ella:

```sql
insert into public.perfiles (id, rol, nombre)
select id, 'marcos', 'Marcos' from auth.users where email = 'TU_MAIL@ejemplo.com';

insert into public.perfiles (id, rol, nombre)
select id, 'ella', 'NOMBRE_DE_ELLA' from auth.users where email = 'MAIL_DE_ELLA@ejemplo.com';
```

### 2. Probar en la compu
1. Copiá `.env.example` como `.env` y completá los dos datos de **Project Settings → API Keys** (la URL del proyecto y la clave `anon` / `publishable`).
2. En la terminal, dentro de esta carpeta:
   ```
   npm install
   npm run dev
   ```
3. Abrí http://localhost:5174 y entrá con tu usuario: ves el **Panel de Marcos**. Con el usuario de ella ves la app como la va a ver ella.

### 3. GitHub
Creá un repo **privado** llamado `amargi` en GitHub y desde esta carpeta:
```
git init
git add .
git commit -m "AMARGI: primera versión"
git branch -M main
git remote add origin https://github.com/TU_USUARIO/amargi.git
git push -u origin main
```

### 4. Vercel
1. **Add New → Project** → importá el repo `amargi`.
2. En **Environment Variables** cargá `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` (los mismos del `.env`).
3. **Deploy**. Para publicar cambios después: `git add .`, `git commit -m "..."`, `git push`.

### 5. Instalar en el celu
Abrí el link de Vercel en Chrome (Android) o Safari (iPhone) → menú → **Agregar a pantalla de inicio**.

## Mapa real (MapTiler)
1. En Supabase corré `supabase/migrations/002_mapa_real.sql`.
2. Agregá `VITE_MAPTILER_KEY` (y si querés `VITE_MAPTILER_STYLE`) al `.env` y a las variables de Vercel.
3. `npm install` (suma la librería del mapa) y publicá.
Sin la clave, la app sigue usando el mapa dibujado.

## Antes de regalarla
- Las cajitas, la salida "La revancha", las fechas especiales y la ruleta vienen con **contenido de ejemplo**. Cambialo desde tu **Panel** (botón "Sacar" en la cola) y cargá el tuyo.
- Los audios se suben desde el Panel eligiendo el tipo "Un audio" y adjuntando el archivo.

## Pendiente (segunda etapa)
- Notificaciones push al celular (hoy los avisos aparecen al abrir la app, en vivo).
