import {
  Controller,
  Get,
  Query,
  BadRequestException,
  NotFoundException,
  Version,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { FilesService } from './files.service.js';
import { ResponseHandler } from '../../common/dto/response.handler.js';
import type { ApiResponse as CustomApiResponse } from '../../common/dto/response.handler.js';

@Controller('files')
@ApiTags('Files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Get('view-url')
  @Version('1')
  @ApiOperation({
    summary: 'Get CloudFront signed URL for viewing a file',
    description:
      'Returns a signed CloudFront URL for accessing private S3 objects',
  })
  @ApiQuery({
    name: 'key',
    description: 'S3 object key (e.g., organization-logos/filename.jpg)',
    example: 'organization-logos/uuid.jpg',
    allowReserved: true,
    schema: {
      type: 'string',
      format: 'uri-reference',
    },
  })
  @ApiResponse({
    status: 200,
    description: 'Signed URL generated successfully',
    schema: {
      type: 'object',
      properties: {
        success: { type: 'boolean', example: true },
        data: {
          type: 'object',
          properties: {
            signedUrl: {
              type: 'string',
              example:
                'https://cloudfront-domain.com/path/file.jpg?Policy=...&Signature=...&Key-Pair-Id=...',
            },
            key: { type: 'string', example: 'organization-logos/uuid.jpg' },
            expiresAt: { type: 'string', format: 'date-time' },
          },
        },
      },
    },
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid key parameter',
  })
  @ApiResponse({
    status: 404,
    description: 'File not found',
  })
  async getViewUrl(@Query('key') key: string): Promise<
    CustomApiResponse<{
      signedUrl: string;
      key: string;
      expiresAt: Date;
    }>
  > {
    if (!key || typeof key !== 'string' || key.trim() === '') {
      throw new BadRequestException('File key is required');
    }
    const decodedKey = decodeURIComponent(key);

    if (
      decodedKey.includes('..') ||
      decodedKey.startsWith('/') ||
      decodedKey.includes('//')
    ) {
      throw new BadRequestException('Invalid file key format');
    }

    try {
      const result = await this.filesService.generateSignedUrl(decodedKey);
      return ResponseHandler.success(result, {
        message: 'Signed URL generated successfully',
      });
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      throw new BadRequestException('Failed to generate signed URL');
    }
  }
}
