# Tienda Marketplace — Backend API

API REST multi-tienda construida con **NestJS + TypeScript + Prisma + PostgreSQL**.

## Requisitos locales
- Node.js >= 20
- PostgreSQL local (con una base de datos creada, ej. `tienda_db`)

## Configuración rápida
1. Copia `.env.example` a `.env` y ajusta `DATABASE_URL` / `DIRECT_URL` con tus credenciales locales de PostgreSQL:
   ```powershell
   Copy-Item .env.example .env
   ```
2. Instala dependencias y genera el cliente de Prisma:
   ```powershell
   npm install
   npm run prisma:generate
   ```
3. Ejecuta las migraciones iniciales y carga los datos semilla (`SUPER_ADMIN`, planes base en `BOB` y categorías):
   ```powershell
   npm run prisma:migrate -- --name init
   npm run prisma:seed
   ```
4. Inicia el servidor en modo desarrollo:
   ```powershell
   npm run start:dev
   ```
   - API: `http://localhost:3000/api/v1`
   - Health check: `http://localhost:3000/api/v1/health`
   - Swagger (solo en desarrollo): `http://localhost:3000/api/docs`

## Scripts de calidad
- `npm run typecheck` — Validación estricta TypeScript
- `npm run lint` — ESLint
- `npm run build` — Compilación de producción
- `npm run test` — Pruebas unitarias
