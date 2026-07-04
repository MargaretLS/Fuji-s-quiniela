# Quiniela de Fuji — versión persistente con Firebase Firestore

Esta versión corrige la pérdida de apuestas en Render. Las apuestas ya no se guardan en archivos locales: se guardan en **Firebase Firestore**.

## Incluye

- Solo 7 preguntas.
- Ruta pública: `/`
- Ruta administradora: `/admin`
- PIN inicial: `fuji2026`
- 20 puntos máximos.
- Ranking automático.
- Ganador o ganadores empatados.
- Apuestas privadas antes de publicar resultados.
- Exportación CSV de todas las apuestas.
- Datos persistentes aunque Render se duerma, reinicie o se vuelva a desplegar.

## Preguntas

1. ¿Qué selección mete el primer gol?
2. ¿Cuál será el marcador final del tiempo regular?
3. ¿Quién clasifica?
4. ¿Se irán a tiempo extra?
5. ¿Habrá penales para definir quién gana?
6. ¿Cuántos goles meterá Mbappé?
7. ¿Fuji acertará al marcador? — pregunta 2

## Puntos

- Primer gol: 3
- Marcador exacto: 5
- Clasifica: 3
- Tiempo extra: 2
- Penales: 2
- Goles de Mbappé: 3
- Fuji acierta marcador: 2

Máximo: 20 puntos.

# Configuración de Firebase

## 1. Crear/usar proyecto Firebase

En Firebase Console abre tu proyecto y habilita **Firestore Database**.

## 2. Crear una cuenta de servicio

En Firebase Console:

- Project settings / Configuración del proyecto
- Service accounts / Cuentas de servicio
- Generate new private key / Generar nueva clave privada

Se descargará un archivo JSON.

## 3. Configurar Render

En Render abre tu Web Service y entra a **Environment**.

Agrega:

### Variable 1

Nombre:

`FIREBASE_SERVICE_ACCOUNT_JSON`

Valor:

Pega TODO el contenido del archivo JSON descargado, completo, desde `{` hasta `}`.

### Variable 2 (recomendado)

Nombre:

`ADMIN_PIN`

Valor:

El PIN secreto que quieras usar. Ejemplo:

`fuji2026`

## 4. Deploy

Build Command:

`npm install`

Start Command:

`npm start`

Después usa:

`Manual Deploy` → `Clear build cache & deploy`

## Importante

No subas el archivo JSON de la cuenta de servicio a GitHub. Debe ir únicamente como variable secreta en Render.

## Colecciones Firestore creadas automáticamente

- `quinielaFuji/settings`
- `quinielaFuji/results`
- `quinielaFujiBets/*`



## Preguntas de desempate
La app incluye dos preguntas separadas que no suman puntos:
1. Minuto exacto del primer gol (0 si no hay goles).
2. Total de tiros de esquina del partido.

El ranking se ordena por: puntos totales, menor diferencia en el minuto del primer gol y, si continúa el empate, menor diferencia en tiros de esquina. Si persiste el empate tras ambos criterios, se muestran ganadores empatados.


## PIN visible
El acceso de administrador incluye un botón de ojo para mostrar u ocultar el PIN antes de entrar.
