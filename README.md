# Puul Backend Challenge

API para gestión de tareas y equipos. Construida con **NestJS**, **TypeORM** y **PostgreSQL**.



## 🛠 Configuración rápida

La idea es que puedas probar la API en menos de 1 minuto. Dockericé únicamente la base de datos para mantener tu entorno local limpio y que no tengas que configurar nada pesado.

### 1. Levanta la instancia de PostgreSQL con Docker:
```bash
docker compose up -d
```

### 2. Instalación y ejecución:
```bash
npm install
npm run start:dev
```
*Nota: La base de datos se sincroniza automáticamente al arrancar en modo dev.*

### 3. Documentación
Una vez corriendo, puedes ver los endpoints en Swagger::
👉 **[http://localhost:3000/api/docs](http://localhost:3000/api/docs)**

---

## Stack

Framework: NestJS 10 (TypeScript)
DB: PostgreSQL + TypeORM
Validación: class-validator
Documentación: Swagger / OpenAPI
Deploy: Preparado para Railway (vía railway.json y Nixpacks)

---

## Notas sobre la solución

Para este reto, me enfoqué en resolver la lógica de negocio central y añadí un par de extras para el análisis de datos:
Métricas de usuario: El endpoint GET /users no solo devuelve la lista, sino que calcula de forma agregada las tareas terminadas y el costo total acumulado de cada usuario.
Analíticas de tareas: He creado GET /tasks/analytics para obtener una visión rápida de la productividad del equipo (tareas completadas vs. asignadas) y el balance financiero del proyecto (costos activos vs. terminados).
Asignaciones: Las tareas soportan múltiples usuarios mediante una relación many-to-many gestionada por TypeORM.