# Quiniela de Fuji

App web privada para la quiniela de la despedida de Fuji.

## Preguntas incluidas

Esta versión contiene únicamente estas 7 preguntas:

1. ¿Qué selección mete el primer gol?
2. ¿Cuál será el marcador final del tiempo regular?
3. ¿Quién clasifica?
4. ¿Se irán a tiempo extra?
5. ¿Habrá penales para definir quién gana?
6. ¿Cuántos goles meterá Mbappé?
7. ¿Fuji acertará al marcador? — pregunta 2

## Rutas

- Invitados: `/`
- Administrador: `/admin`

## PIN inicial

`fuji2026`

Puedes cambiarlo en Render agregando la variable de entorno:

`ADMIN_PIN=tuNuevoPin`

## Render

Configura el Web Service así:

- Build Command: `npm install`
- Start Command: `npm start`

Asegúrate de que `package.json` esté en la raíz del repositorio.

## Importante si siguen saliendo preguntas anteriores

Eso indica que Render no está usando esta carpeta nueva o que se subieron archivos antiguos a GitHub. Borra el contenido anterior del repositorio y sube solo los archivos de esta versión.

En Render usa:

Manual Deploy > Clear build cache & deploy

