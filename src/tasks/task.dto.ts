import {
  IsString,
  IsNumber,
  IsEnum,
  IsOptional,
  IsArray,
  IsUUID,
  IsDateString,
  Min,
  IsInt,
  IsIn,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TaskStatus } from '../shared/enums/task-status.enum';

export class CreateTaskDto {
  @ApiProperty({ example: 'Diseñar base de datos' })
  @IsString()
  title: string;

  @ApiProperty({ example: 'Crear esquema ER y migraciones iniciales' })
  @IsString()
  description: string;

  @ApiProperty({ example: 4.5 })
  @IsNumber()
  @Min(0)
  estimated_hours: number;

  @ApiProperty({ example: 350.0 })
  @IsNumber()
  @Min(0)
  monetary_cost: number;

  @ApiProperty({ example: '2025-03-15' })
  @IsDateString()
  due_date: string;

  @ApiPropertyOptional({ enum: TaskStatus, example: TaskStatus.ACTIVE })
  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @ApiProperty({ example: ['uuid-1', 'uuid-2'], type: [String] })
  @IsArray()
  @IsUUID('all', { each: true })
  user_ids: string[];
}

export class UpdateTaskDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  estimated_hours?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  monetary_cost?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  due_date?: string;

  @ApiPropertyOptional({ enum: TaskStatus })
  @IsOptional()
  @IsEnum(TaskStatus)
  status?: TaskStatus;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  user_ids?: string[];
}

export class FilterTasksDto {
  @ApiPropertyOptional({ enum: ['asc', 'desc'], example: 'desc' })
  @IsOptional()
  @IsString()
  @IsIn(['asc', 'desc'])
  sort?: 'asc' | 'desc';

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  due_date?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  user_id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  user_name?: string;

  @ApiPropertyOptional({ description: 'Filtrar por email de usuario asignado' })
  @IsOptional()
  @IsString()
  user_email?: string;

  @ApiPropertyOptional({
    description: 'Cantidad máxima de registros a devolver (default: 50)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number;

  @ApiPropertyOptional({
    description: 'Cantidad de registros a saltar (default: 0)',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}
