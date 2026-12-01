# Matchday Picks

Organiza un grupo de pronósticos de fútbol para tus amigos, tu oficina o tu comunidad. Cada participante entra con Google, pronostica los marcadores antes del inicio de los partidos y suma puntos en una clasificación compartida. Cada fork puede tener su propio nombre, base de datos y administradores.

## Arranque local

1. Crea un fork, clónalo y entra al directorio. Necesitas Node.js 22, pnpm 10 y una base PostgreSQL vacía.
2. Ejecuta `pnpm install --frozen-lockfile` y `cp .env.example .env.local`.
3. En `.env.local`, configura `DATABASE_URL`, tu correo de Google en `ADMIN_EMAILS` y un `BETTER_AUTH_SECRET` generado con `openssl rand -hex 32`.
4. Crea un cliente OAuth de Google de tipo aplicación web con el URI de redirección `http://localhost:3000/api/auth/callback/google`. Copia su ID y secreto a `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`.
5. Desde la raíz, prepara las tablas y el calendario, y arranca la aplicación.

```sh
node --env-file=.env.local node_modules/drizzle-kit/bin.cjs migrate
pnpm seed
pnpm dev
```

Abre http://localhost:3000 e inicia sesión con tu correo de administrador. Agrega un partido con fecha futura desde el panel, guarda un pronóstico y carga el marcador para comprobar la clasificación.

## Elegir el torneo

Cada instalación administra una edición de una competición en su propia base. En `tournament.json`, cambia `name` y elige el calendario en `fixture`. Con `null`, el administrador carga los partidos a mano. Para importar, indica una ruta relativa a la raíz y ejecuta `pnpm seed` en una base migrada y vacía. Una segunda siembra conserva el calendario y los pronósticos.

| Para organizar | Calendario de partida | Cómo adaptarlo |
| --- | --- | --- |
| Champions League | `examples/club-league.json` | Tabla única, partidos de ida y vuelta y final. Usa los equipos y las fechas de tu edición. |
| Eurocopa | `examples/national-groups.json` | Grupos, clasificados por posición y cruces a partido único. Agrega los grupos y las rondas que correspondan. |
| Próximo Mundial | `scripts/data/fixture.json` | Ejemplo histórico completo de 2026. Sustituye las fechas, participantes y cruces por los de la nueva edición. |

Los dos archivos de `examples/` son calendarios ficticios y reducidos. Cada partido necesita un `matchNumber` positivo y único, dos equipos, una fecha ISO con zona horaria y una etapa. Declara los nombres de las etapas en `groupStages`, `leagueStages` o `knockoutStages`. Para una fase de grupos, asigna también `group`. Una fase de liga reúne a todos sus equipos en una tabla. Selecciona las mismas etapas al agregar partidos desde el panel.

Puedes escribir un equipo conocido o reservar una plaza con `1° Grupo A`, `Ganador Partido 30`, `Ganador Llave 30/40` o `Por definir`. La llave usa los dos números de partido en orden de juego, con localías invertidas. Los empates en el global se resuelven con los penales del segundo partido. Para sorteos, mejores terceros y desempates oficiales, confirma los cruces en el panel. Cada partido, incluso cada ida y vuelta, admite sus propios pronósticos.

## Personalización y despliegue

- Define `NEXT_PUBLIC_POOL_NAME` antes de compilar y sustituye `public/icon.svg` para identificar a tu grupo.
- Ajusta los puntos en `lib/scoring.ts`. Las etapas declaradas en `knockoutStages` reciben los bonos de eliminatoria. [Reglas y resultados automáticos](docs/results-and-scoring.md)
- Para publicar en Vercel, importa tu fork, conecta una base PostgreSQL propia y configura las mismas variables. Usa la URL pública en `BETTER_AUTH_URL` y registra el URI de redirección de Google con ese dominio. El comando `pnpm vercel-build` aplica las migraciones, carga el calendario si la tabla está vacía y compila el sitio. Usa bases separadas para pruebas y producción.
- Puedes gestionar los marcadores desde el panel de administración. Para sincronizarlos con un proveedor externo, configura `CRON_SECRET` y sigue la guía de resultados automáticos.

[Licencia MIT](LICENSE)
