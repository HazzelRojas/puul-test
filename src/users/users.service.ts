import { Injectable, ConflictException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './user.entity';
import { CreateUserDto, FilterUsersDto } from './user.dto';
import { TaskStatus } from '../shared/enums/task-status.enum';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private usersRepository: Repository<User>,
  ) {}

  async create(createUserDto: CreateUserDto): Promise<User> {
    try {
      const user = this.usersRepository.create(createUserDto);
      return await this.usersRepository.save(user);
    } catch (error) {
      // Postgres constraint violation
      if (error.code === '23505') {
        throw new ConflictException('El correo electrónico ya está en uso');
      }
      throw error;
    }
  }

  async findAll(filterDto: FilterUsersDto) {
    const { name, email, role, limit = 50, offset = 0 } = filterDto;

    const query = this.usersRepository
      .createQueryBuilder('user')
      .leftJoin('user.tasks', 'task', 'task.status = :status', {
        status: TaskStatus.COMPLETED,
      });

    if (name) {
      query.andWhere('LOWER(user.name) LIKE LOWER(:name)', {
        name: `%${name}%`,
      });
    }
    if (email) {
      query.andWhere('LOWER(user.email) LIKE LOWER(:email)', {
        email: `%${email}%`,
      });
    }
    if (role) {
      query.andWhere('user.role = :role', { role });
    }

    const total = await query.getCount();

    query
      .select([
        'user.id as id',
        'user.name as name',
        'user.email as email',
        'user.role as role',
        'user.created_at as created_at',
      ])
      .addSelect('COUNT(task.id)', 'completed_tasks_count')
      .addSelect(
        'COALESCE(SUM(task.monetary_cost), 0)',
        'completed_tasks_total_cost',
      )
      .groupBy('user.id')
      .limit(limit)
      .offset(offset);

    const rawUsers = await query.getRawMany();

    const items = rawUsers.map((user) => ({
      ...user,
      completed_tasks_count: Number(user.completed_tasks_count),
      completed_tasks_total_cost: Number(user.completed_tasks_total_cost),
    }));

    return {
      items,
      total,
      limit,
      offset,
    };
  }
}
