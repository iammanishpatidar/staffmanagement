import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  IsArray,
  ArrayMinSize,
  IsEnum,
} from 'class-validator';
import { Transform } from 'class-transformer';

export enum OrganizationType {
  INSTITUTE = 'institute',
  CORPORATE = 'corporate',
}

export class OrgSignUpDto {
  @ApiProperty({
    description: 'Owner/admin email to create auth account for',
    example: 'owner@acme.com',
  })
  @IsEmail()
  @Transform(({ value }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  email!: string;

  @ApiProperty({
    description: 'Password for the owner/admin account',
    minLength: 8,
  })
  @IsString()
  @MinLength(8)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'password must contain at least one letter and one number',
  })
  password!: string;

  @ApiProperty({
    description: 'Organization type',
    enum: OrganizationType,
    example: OrganizationType.CORPORATE,
  })
  @IsEnum(OrganizationType, {
    message: 'type must be either "institute" or "corporate"',
  })
  type!: OrganizationType;

  @ApiProperty({
    description: 'Organization name',
    maxLength: 200,
    example: 'Acme Corporation',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  name!: string;

  @ApiPropertyOptional({
    description: 'Public website URL',
    example: 'https://acme.com',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) =>
    typeof value === 'string' && value.trim() ? value.trim() : undefined,
  )
  website?: string;

  @ApiProperty({
    description:
      'Organization sectors (can be multiple, comma-separated in FormData)',
    example: ['technology', 'education'],
    type: [String],
  })
  @IsArray()
  @ArrayMinSize(1, { message: 'At least one sector is required' })
  @IsString({ each: true })
  @Transform(({ value }) => {
    // Handle both array and comma-separated string from FormData
    if (typeof value === 'string') {
      return value
        .split(',')
        .map((d) => d.trim().toLowerCase())
        .filter((d) => d);
    }
    if (Array.isArray(value)) {
      return value
        .map((d) => (typeof d === 'string' ? d.trim().toLowerCase() : d))
        .filter((d) => d);
    }
    return value;
  })
  sector!: string[];
}
