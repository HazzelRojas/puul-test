import { DataSource } from 'typeorm';
import { faker } from '@faker-js/faker';
import { User, UserRole } from './users/user.entity';
import { Task } from './tasks/task.entity';
import { TaskStatus } from './shared/enums/task-status.enum';
import * as dotenv from 'dotenv';

// Cargar variables de entorno (por si se ejecuta fuera de Nest)
dotenv.config();

/**
 * Script independiente para poblar la DB con datos de prueba realistas.
 * Util para poder probar los endpoints de analítica y paginación
 * sin tener que insertar a mano en Postman o Swagger.
 */
const AppDataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  ssl:
    process.env.DATABASE_URL?.includes('supabase') ||
      process.env.DATABASE_URL?.includes('railway')
      ? { rejectUnauthorized: false }
      : false,
  entities: [User, Task],
  synchronize: true, // Asegurar que el esquema exista
});

async function runSeed() {
  console.log('Iniciando seed de base de datos...');

  try {
    await AppDataSource.initialize();
    console.log('Base de datos conectada.');

    const userRepository = AppDataSource.getRepository(User);
    const taskRepository = AppDataSource.getRepository(Task);

    // 1. Limpiar base de datos (Opcional, pero recomendado para semillas idempotentes)
    console.log('Limpiando tablas...');
    await taskRepository.query('TRUNCATE TABLE tasks CASCADE;');
    await userRepository.query('TRUNCATE TABLE users CASCADE;');

    // 2. Crear Usuarios (10)
    console.log('Creando usuarios de prueba...');
    const users: User[] = [];
    for (let i = 0; i < 10; i++) {
      const user = userRepository.create({
        name: faker.person.fullName(),
        email: faker.internet.email().toLowerCase(),
        role: faker.helpers.arrayElement([UserRole.ADMIN, UserRole.MEMBER]),
      });
      users.push(await userRepository.save(user));
    }
    console.log(`Creados ${users.length} usuarios.`);

    // 3. Crear Tareas (50) y asignarlas aleatoriamente
    console.log('Generando tareas asociadas...');
    const tasks: Task[] = [];
    for (let i = 0; i < 50; i++) {
      // Asignar a 1-3 usuarios aleatorios diferentes
      const assigneesCount = faker.number.int({ min: 1, max: 3 });
      const assignees = faker.helpers.arrayElements(users, assigneesCount);

      const isCompleted = faker.datatype.boolean(); // 50% chance of completed

      let dueDateStr: string;
      try {
        // Asegurar que la fecha sea futura si es activa, o pasada/reciente si es completada
        const dateObj = isCompleted ? faker.date.past() : faker.date.future();
        dueDateStr = dateObj.toISOString().split('T')[0];
      } catch {
        // Fallback en caso de error de faker
        dueDateStr = new Date().toISOString().split('T')[0];
      }

      const task = taskRepository.create({
        title: faker.company.catchPhrase(),
        description: faker.lorem.paragraph(),
        estimated_hours: faker.number.int({ min: 1, max: 40 }),
        monetary_cost: faker.number.float({
          min: 100,
          max: 5000,
          fractionDigits: 2,
        }),
        due_date: dueDateStr,
        status: isCompleted ? TaskStatus.COMPLETED : TaskStatus.ACTIVE,
        assignees, // ManyToMany relationship
      });
      tasks.push(task);
    }

    // TypeORM batch insert (save) handle junction tables automatically when entities are instances
    await taskRepository.save(tasks);
    console.log(`Insertadas ${tasks.length} tareas con sus asignaciones.`);

    console.log('Proceso de seed finalizado.');
  } catch (error) {
    console.error('Error crítico durante el seed:', error);
  } finally {
    if (AppDataSource.isInitialized) {
      await AppDataSource.destroy();
    }
  }
}

runSeed().catch((error) => console.error('Error no manejado en seed:', error));
