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

Abre http://localhost:3000 e inicia sesión. El calendario incluido contiene los 104 partidos del Mundial 2026. Para ensayar ahora, cambia la fecha de un partido de la fase de grupos en `scripts/data/fixture.json` a una fecha futura **antes de sembrar la base vacía**. Guarda un pronóstico, introduce el resultado desde el panel de administración y comprueba la clasificación. La siembra normal conserva las predicciones existentes.

## Personalización y despliegue

- Define `NEXT_PUBLIC_POOL_NAME` antes de compilar y sustituye `public/icon.svg` para identificar a tu grupo.
- Ajusta los puntos en `lib/scoring.ts`. El cuadro eliminatorio y los identificadores del calendario siguen el formato del Mundial 2026. [Reglas y resultados automáticos](docs/results-and-scoring.md)
- Para publicar en Vercel, importa tu fork, conecta una base PostgreSQL propia y configura las mismas variables. Usa la URL pública en `BETTER_AUTH_URL` y registra el URI de redirección de Google con ese dominio. El comando `pnpm vercel-build` aplica las migraciones, carga el calendario si la tabla está vacía y compila el sitio. Usa bases separadas para pruebas y producción.
- Puedes gestionar los marcadores desde el panel de administración. Para sincronizarlos con un proveedor externo, configura `CRON_SECRET` y sigue la guía de resultados automáticos.

[Licencia MIT](LICENSE)
