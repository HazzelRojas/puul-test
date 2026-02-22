import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Task } from './task.entity';
import { TaskStatus } from '../shared/enums/task-status.enum';
import { CreateTaskDto, UpdateTaskDto, FilterTasksDto } from './task.dto';
import { User } from '../users/user.entity';

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task)
    private tasksRepository: Repository<Task>,
    @InjectRepository(User)
    private usersRepository: Repository<User>,
  ) {}

  async create(createTaskDto: CreateTaskDto): Promise<Task> {
    const { user_ids, ...taskData } = createTaskDto;

    // Verificamos que los usuarios realmente existan antes de asignar
    const assignees = await this.usersRepository.findBy({ id: In(user_ids) });
    if (assignees.length !== user_ids.length) {
      throw new BadRequestException('Uno o más usuarios asignados no existen');
    }

    const task = this.tasksRepository.create({
      ...taskData,
      assignees,
    });

    return await this.tasksRepository.save(task);
  }

  // Filtros dinámicos y paginación
  async findAll(
    filterDto: FilterTasksDto,
  ): Promise<{ items: Task[]; total: number; limit: number; offset: number }> {
    const {
      sort,
      due_date,
      title,
      user_id,
      user_name,
      user_email,
      limit = 50,
      offset = 0,
    } = filterDto;

    const query = this.tasksRepository
      .createQueryBuilder('task')
      .leftJoinAndSelect('task.assignees', 'assignee');

    if (due_date) {
      query.andWhere('task.due_date = :due_date', { due_date });
    }
    if (title) {
      // Búsqueda parcial por título
      query.andWhere('LOWER(task.title) LIKE LOWER(:title)', {
        title: `%${title}%`,
      });
    }

    // Filtros de asignados (sin mutar el leftJoinAndSelect)
    if (user_id || user_name || user_email) {
      const subQuery = this.tasksRepository
        .createQueryBuilder('subTask')
        .select('subTask.id')
        .innerJoin('subTask.assignees', 'subAssignee');

      if (user_id) {
        subQuery.andWhere('subAssignee.id = :user_id', { user_id });
      }
      if (user_name) {
        subQuery.andWhere('LOWER(subAssignee.name) LIKE LOWER(:user_name)', {
          user_name: `%${user_name}%`,
        });
      }
      if (user_email) {
        subQuery.andWhere('LOWER(subAssignee.email) LIKE LOWER(:user_email)', {
          user_email: `%${user_email}%`,
        });
      }

      query
        .andWhere(`task.id IN (${subQuery.getQuery()})`)
        .setParameters(subQuery.getParameters());
    }

    // Orden por defecto
    const orderDirection = sort === 'asc' ? 'ASC' : 'DESC';
    query.orderBy('task.created_at', orderDirection);

    query.take(limit);
    query.skip(offset);

    const [items, total] = await query.getManyAndCount();

    return {
      items,
      total,
      limit,
      offset,
    };
  }

  async findOne(id: string): Promise<Task> {
    const task = await this.tasksRepository.findOne({
      where: { id },
      relations: ['assignees'],
    });

    if (!task) {
      throw new NotFoundException(`Tarea con ID ${id} no encontrada`);
    }
    return task;
  }

  async update(id: string, updateTaskDto: UpdateTaskDto): Promise<Task> {
    const { user_ids, ...taskData } = updateTaskDto;

    const task = await this.findOne(id);

    // Actualizamos los campos directos
    Object.assign(task, taskData);

    // Verificamos y actualizamos la relación si se pasaron IDs
    if (user_ids) {
      const assignees = await this.usersRepository.findBy({ id: In(user_ids) });
      if (assignees.length !== user_ids.length) {
        throw new BadRequestException(
          'Uno o más usuarios asignados no existen',
        );
      }
      task.assignees = assignees;
    }

    return await this.tasksRepository.save(task);
  }

  async remove(id: string): Promise<void> {
    const result = await this.tasksRepository.delete(id);
    if (result.affected === 0) {
      throw new NotFoundException(`Tarea con ID ${id} no encontrada`);
    }
  }

  async getAnalytics() {
    // 1. Productividad por usuario (Consolidado usando Builder)
    const productivityQuery = await this.usersRepository
      .createQueryBuilder('u')
      .select(['u.id as id', 'u.name as name'])
      .leftJoin('task_assignees', 'ta', 'u.id = ta.user_id')
      .leftJoin('tasks', 't', 'ta.task_id = t.id')
      .addSelect('COUNT(ta.task_id)', 'assigned_tasks')
      .addSelect(
        `SUM(CASE WHEN t.status = :completedStatus THEN 1 ELSE 0 END)`,
        'completed_tasks',
      )
      .addSelect(
        `CASE 
          WHEN COUNT(ta.task_id) = 0 THEN 0
          ELSE ROUND(CAST(SUM(CASE WHEN t.status = :completedStatus THEN 1 ELSE 0 END) AS numeric) / COUNT(ta.task_id) * 100, 2)
         END`,
        'productivity_percentage',
      )
      .setParameter('completedStatus', TaskStatus.COMPLETED)
      .groupBy('u.id')
      .addGroupBy('u.name')
      .getRawMany();

    // 2. Resumen financiero (Mantiene el mismo paradigma)
    const financialQuery = await this.tasksRepository
      .createQueryBuilder('task')
      .select('task.status', 'status')
      .addSelect('COALESCE(SUM(task.monetary_cost), 0)', 'total_cost')
      .groupBy('task.status')
      .getRawMany();

    const financialSummary = {
      total_active_cost: Number(
        financialQuery.find((r) => r.status === TaskStatus.ACTIVE)
          ?.total_cost || 0,
      ),
      total_completed_cost: Number(
        financialQuery.find((r) => r.status === TaskStatus.COMPLETED)
          ?.total_cost || 0,
      ),
    };

    return {
      productivity_by_user: productivityQuery.map((row) => ({
        ...row,
        assigned_tasks: Number(row.assigned_tasks),
        completed_tasks: Number(row.completed_tasks),
        productivity_percentage: Number(row.productivity_percentage),
      })),
      financial_summary: financialSummary,
    };
  }
}
