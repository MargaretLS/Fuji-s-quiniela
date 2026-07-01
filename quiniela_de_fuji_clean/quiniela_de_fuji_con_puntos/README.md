# Quiniela de Fuji

App web para registrar una quiniela privada de partido.

## Rutas

- Invitados: `/`
- Administrador: `/admin`

## PIN de administrador

`fuji2026`

Puedes cambiarlo en Render con una variable de entorno:

`ADMIN_PIN=tu_nuevo_pin`

## Preguntas incluidas

1. ¿Qué selección mete el primer gol?
2. ¿Cuál será el marcador final del tiempo regular?
3. ¿Quién clasifica?
4. ¿Se irán a tiempo extra?
5. ¿Habrá penales para definir quién gana?
6. ¿Cuántos goles meterá Mbappé?
7. ¿Fuji acertará al marcador? — pregunta 2

## Sistema de puntos

- Primer gol: 3 puntos
- Marcador exacto del tiempo regular: 5 puntos
- Selección que clasifica: 3 puntos
- Tiempo extra: 2 puntos
- Penales: 2 puntos
- Goles de Mbappé: 3 puntos
- Fuji acierta el marcador: 2 puntos

Máximo posible: 20 puntos.

## Cómo se obtiene el ganador

En `/admin`, captura los resultados reales del partido. La app calcula automáticamente los puntos de cada participante, ordena el ranking y muestra el ganador. Si hay empate en primer lugar, muestra a todos los ganadores empatados.

Al guardar resultados, la app cierra la quiniela y publica el ranking para todos los invitados.

## Render

Build Command:

`npm install`

Start Command:

`npm start`

Si los archivos están dentro de una carpeta en GitHub, configura `Root Directory` con el nombre exacto de esa carpeta.
