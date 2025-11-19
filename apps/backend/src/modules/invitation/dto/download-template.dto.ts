import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsEnum } from 'class-validator';

export enum TemplateType {
  BULK_INVITATION = 'bulk_invitation',
}

export class DownloadTemplateDto {
  @ApiProperty({
    description: 'Type of template to download',
    enum: TemplateType,
    default: TemplateType.BULK_INVITATION,
    example: TemplateType.BULK_INVITATION,
  })
  @IsOptional()
  @IsEnum(TemplateType, { message: 'Template type must be bulk_invitation' })
  templateType?: TemplateType = TemplateType.BULK_INVITATION;

  @ApiProperty({
    description: 'Include sample data in the template',
    default: true,
    example: true,
  })
  @IsOptional()
  includeSampleData?: boolean = true;
}
