# 🔥❄️ Cuentas ICEFIRE (en vivo)

App aparte, solo para **sacar cuentas** de la pichanga. Tiene su **propia base de datos** (no usa la de IceFire ni la del marcador viejo). Todos los que abran el enlace ven las cuentas **en vivo**; el admin las edita.

## Qué hace
- **👥 Integrantes:** pones a todos (sirve pegar la lista de WhatsApp). Cada uno muestra **sets ganados, sets perdidos, tardanza y su total a cobrar o pagar**. También puedes sumar o restar sets a mano.
- **🔺 Triangular · 🔷 Cuadrangular · 🤝 Dúo:** en cada modo pones el nombre de los equipos, eliges quién juega en cada uno (o ⚖️ Repartir parejo por nivel) y guardas cada partido con los sets de cada lado.
- **🧾 Cuenta aparte:** lista propia de asistentes donde escribes a mano los sets ganados, perdidos y la tardanza de cada uno; muestra su total, quién le paga a quién y botón de WhatsApp. Puedes crear **grupos** (equipos conformados), asignar a cada asistente su grupo y ver cuánto gana o pierde cada grupo en total. No se mezcla con los partidos ni con 💰 Cuentas.
- **💰 Cuentas:** tabla de todos, quién le paga a quién y botón para enviar a WhatsApp.

## La apuesta NO es fija
- Arriba de cada modo (y en Cuentas) está **Apuesta por set**: botones **S/ 3 · S/ 5 · S/ 10** o escribe el monto que quieras.
- Cada partido **guarda la apuesta con la que se jugó**. Si luego cambias de 3 a 10, los partidos anteriores siguen valiendo lo que valían.
- Cada set ganado suma esa apuesta y cada set perdido la resta.
- La **tardanza** también se pone por persona: al tocar ⏰ Tardanza te pregunta cuánto (para quitarla escribe 0).

## ⚠️ Activar la base de datos en vivo (paso importante)
Sin esto la app funciona, pero guarda **solo en ese celular** y nadie más ve nada (arriba sale un aviso amarillo). Para el modo en vivo:
1. Entra a https://console.firebase.google.com → **Agregar proyecto** → ponle un nombre nuevo (no uses el de IceFire).
2. Menú **Build → Realtime Database → Crear base de datos** (elige modo bloqueado).
3. Menú **Build → Authentication → Comenzar → Método de acceso → Anónimo → Habilitar**.
4. ⚙️ **Configuración del proyecto → Tus apps → icono web `</>`** → registra la app y copia los datos: `apiKey`, `authDomain`, `databaseURL`, `projectId`, `appId`.
5. Pégalos en `config.js` (dentro de `firebase: { ... }`) y **cambia el PIN**.
6. En **Realtime Database → pestaña Reglas**, pega todo el contenido de `database.rules.json` y pulsa **Publicar**.
7. Sube la carpeta a GitHub Pages o Netlify. Al abrir, arriba debe decir **🟢 En vivo**.

## Seguridad (léelo)
- Los que abren el enlace solo **ven**; para editar entran con el PIN (botón 🔒).
- Ese PIN está en el código: sirve para un grupo de amigos, pero alguien que sepa programar podría saltarlo. Si quieres más seguridad, se cambia a inicio de sesión con correo.
- No pegues contraseñas ni claves privadas. Los datos de `firebaseConfig` sí pueden ir en `config.js`.

## Archivos
`index.html` · `manifest.json` · `sw.js` · `icon.svg` · `style.css` · `app.js` (pantalla) · `logic.js` (cuentas y rotación de partidos) · `store.js` (guardado local o nube) · `config.js` · `database.rules.json`

## 📱 Instalar como app en el celular
- **Android (Chrome):** menú ⋮ → *Instalar app* / *Agregar a pantalla de inicio*.
- **iPhone (Safari):** botón compartir → *Agregar a pantalla de inicio*.
Necesita estar subida con https (GitHub Pages o Netlify). Abre sin barra del navegador y recuerda la última pestaña.
