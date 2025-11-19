import {
  S3Client,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  S3ServiceException,
} from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v4 as uuidv4 } from 'uuid';

// Environment validation helper
function requireEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

// S3 Configuration
export interface S3Config {
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}

// Upload options interface
export interface S3UploadOptions {
  folder?: string; // S3 key prefix/folder path
  filename?: string; // Custom filename (without extension)
  preserveOriginalName?: boolean; // Use original filename instead of UUID
  contentType?: string; // MIME type override
  metadata?: Record<string, string>; // Custom metadata
  tags?: Record<string, string>; // Object tags
  cacheControl?: string; // Cache control header
  expires?: Date; // Expiration date
  acl?: 'private' | 'public-read' | 'public-read-write'; // Access control
}

// Upload result interface
export interface S3UploadResult {
  key: string; // S3 object key
  url: string; // Public URL (if public) or signed URL
  bucket: string; // Bucket name
  location: string; // Full S3 location
  etag: string; // ETag for integrity verification
  size?: number; // File size in bytes
  contentType?: string; // MIME type
  lastModified?: Date; // Upload timestamp
  metadata?: Record<string, string>; // Custom metadata
}

// Download options interface
export interface S3DownloadOptions {
  expiresIn?: number; // Signed URL expiration in seconds (default: 3600)
  responseContentType?: string; // Override content type in response
  responseContentDisposition?: string; // Control download behavior
}

// S3 utility class
class S3Utility {
  private client!: S3Client;
  private config!: S3Config;
  private initialized = false;

  constructor() {
    // Initialize lazily when first method is called
  }

  /**
   * Initialize S3 client with environment variables
   */
  private initializeOnce(): void {
    if (this.initialized) return;

    try {
      this.config = {
        region: requireEnv('AWS_REGION'),
        accessKeyId: requireEnv('AWS_ACCESS_KEY_ID'),
        secretAccessKey: requireEnv('AWS_SECRET_ACCESS_KEY'),
        bucket: requireEnv('S3_BUCKET'),
      };

      this.client = new S3Client({
        region: this.config.region,
        credentials: {
          accessKeyId: this.config.accessKeyId,
          secretAccessKey: this.config.secretAccessKey,
        },
        // Additional client configuration for production
        maxAttempts: 3,
        retryMode: 'adaptive',
      });

      this.initialized = true;
      console.log(
        `[S3Utility] Initialized successfully for bucket: ${this.config.bucket}`,
      );
    } catch (error) {
      console.error('[S3Utility] Initialization failed:', error);
      throw error;
    }
  }

  /**
   * Generate a unique S3 key for file upload
   */
  private generateKey(
    options: S3UploadOptions,
    originalFilename?: string,
  ): string {
    const { folder, filename, preserveOriginalName } = options;

    let key = '';

    // Add folder prefix if specified
    if (folder) {
      key = folder.endsWith('/') ? folder : `${folder}/`;
    }

    // Determine filename
    if (preserveOriginalName && originalFilename) {
      key += originalFilename;
    } else if (filename) {
      // Extract extension from original filename if available
      const extension = originalFilename
        ? originalFilename.split('.').pop()
        : '';
      key += extension ? `${filename}.${extension}` : filename;
    } else {
      // Generate UUID-based filename
      const extension = originalFilename
        ? originalFilename.split('.').pop()
        : '';
      const uuid = uuidv4();
      key += extension ? `${uuid}.${extension}` : uuid;
    }

    return key;
  }

  /**
   * Upload a buffer to S3
   */
  async uploadBuffer(
    buffer: Buffer,
    options: S3UploadOptions = {},
    originalFilename?: string,
  ): Promise<S3UploadResult> {
    this.initializeOnce();

    const key = this.generateKey(options, originalFilename);
    const contentType =
      options.contentType || this.getContentTypeFromFilename(originalFilename);

    try {
      // Use multipart upload for better reliability and progress tracking
      const upload = new Upload({
        client: this.client,
        params: {
          Bucket: this.config.bucket,
          Key: key,
          Body: buffer,
          ContentType: contentType,
          Metadata: options.metadata,
          Tagging: options.tags
            ? Object.entries(options.tags)
                .map(([Key, Value]) => `${Key}=${Value}`)
                .join('&')
            : undefined,
          CacheControl: options.cacheControl,
          Expires: options.expires,
          // No ACL - objects remain private for CloudFront signed URLs
        },
        // Configure multipart upload
        queueSize: 4,
        partSize: 1024 * 1024 * 5, // 5MB parts
        leavePartsOnError: false,
      });

      const result = await upload.done();

      // Get additional metadata
      const headResult = await this.getObjectMetadata(key);

      const uploadResult: S3UploadResult = {
        key,
        url: `https://${this.config.bucket}.s3.${this.config.region}.amazonaws.com/${key}`,
        bucket: this.config.bucket,
        location: result.Location || `s3://${this.config.bucket}/${key}`,
        etag: result.ETag || '',
        size: headResult?.size,
        contentType: headResult?.contentType,
        lastModified: headResult?.lastModified,
        metadata: headResult?.metadata,
      };

      console.log(`[S3Utility] Upload successful: ${key}`);
      return uploadResult;
    } catch (error) {
      console.error(`[S3Utility] Upload failed for key ${key}:`, error);
      if (error instanceof S3ServiceException) {
        throw new Error(`S3 upload failed: ${error.message} (${error.name})`);
      }
      throw error;
    }
  }

  /**
   * Upload a file stream to S3
   */
  async uploadStream(
    stream: NodeJS.ReadableStream,
    options: S3UploadOptions = {},
    originalFilename?: string,
  ): Promise<S3UploadResult> {
    this.initializeOnce();

    const key = this.generateKey(options, originalFilename);
    const contentType =
      options.contentType || this.getContentTypeFromFilename(originalFilename);

    try {
      const upload = new Upload({
        client: this.client,
        params: {
          Bucket: this.config.bucket,
          Key: key,
          Body: stream as any,
          ContentType: contentType,
          Metadata: options.metadata,
          Tagging: options.tags
            ? Object.entries(options.tags)
                .map(([Key, Value]) => `${Key}=${Value}`)
                .join('&')
            : undefined,
          CacheControl: options.cacheControl,
          Expires: options.expires,
          // No ACL - objects remain private for CloudFront signed URLs
        },
        queueSize: 4,
        partSize: 1024 * 1024 * 5,
        leavePartsOnError: false,
      });

      const result = await upload.done();
      const headResult = await this.getObjectMetadata(key);

      const uploadResult: S3UploadResult = {
        key,
        url: `https://${this.config.bucket}.s3.${this.config.region}.amazonaws.com/${key}`,
        bucket: this.config.bucket,
        location: result.Location || `s3://${this.config.bucket}/${key}`,
        etag: result.ETag || '',
        size: headResult?.size,
        contentType: headResult?.contentType,
        lastModified: headResult?.lastModified,
        metadata: headResult?.metadata,
      };

      console.log(`[S3Utility] Stream upload successful: ${key}`);
      return uploadResult;
    } catch (error) {
      console.error(`[S3Utility] Stream upload failed for key ${key}:`, error);
      if (error instanceof S3ServiceException) {
        throw new Error(
          `S3 stream upload failed: ${error.message} (${error.name})`,
        );
      }
      throw error;
    }
  }

  /**
   * Get a signed download URL for a private object
   */
  async getSignedDownloadUrl(
    key: string,
    options: S3DownloadOptions = {},
  ): Promise<string> {
    this.initializeOnce();

    try {
      const command = new GetObjectCommand({
        Bucket: this.config.bucket,
        Key: key,
        ResponseContentType: options.responseContentType,
        ResponseContentDisposition: options.responseContentDisposition,
      });

      const url = await getSignedUrl(this.client, command, {
        expiresIn: options.expiresIn || 3600, // 1 hour default
      });

      return url;
    } catch (error) {
      console.error(
        `[S3Utility] Failed to generate signed URL for key ${key}:`,
        error,
      );
      if (error instanceof S3ServiceException) {
        throw new Error(
          `Failed to generate signed URL: ${error.message} (${error.name})`,
        );
      }
      throw error;
    }
  }

  /**
   * Get object metadata
   */
  async getObjectMetadata(key: string): Promise<{
    size?: number;
    contentType?: string;
    lastModified?: Date;
    etag?: string;
    metadata?: Record<string, string>;
  } | null> {
    this.initializeOnce();

    try {
      const command = new HeadObjectCommand({
        Bucket: this.config.bucket,
        Key: key,
      });

      const result = await this.client.send(command);

      return {
        size: result.ContentLength,
        contentType: result.ContentType,
        lastModified: result.LastModified,
        etag: result.ETag,
        metadata: result.Metadata,
      };
    } catch (error) {
      console.error(
        `[S3Utility] Failed to get metadata for key ${key}:`,
        error,
      );
      return null;
    }
  }

  /**
   * Check if an object exists in S3
   */
  async objectExists(key: string): Promise<boolean> {
    const metadata = await this.getObjectMetadata(key);
    return metadata !== null;
  }

  /**
   * Delete an object from S3
   */
  async deleteObject(key: string): Promise<boolean> {
    this.initializeOnce();

    try {
      const command = new DeleteObjectCommand({
        Bucket: this.config.bucket,
        Key: key,
      });

      await this.client.send(command);
      console.log(`[S3Utility] Object deleted successfully: ${key}`);
      return true;
    } catch (error) {
      console.error(`[S3Utility] Failed to delete object ${key}:`, error);
      if (error instanceof S3ServiceException) {
        throw new Error(
          `Failed to delete object: ${error.message} (${error.name})`,
        );
      }
      throw error;
    }
  }

  /**
   * Get the public URL for a public object
   */
  getPublicUrl(key: string): string {
    return `https://${this.config.bucket}.s3.${this.config.region}.amazonaws.com/${key}`;
  }

  /**
   * Extract content type from filename
   */
  private getContentTypeFromFilename(filename?: string): string {
    if (!filename) return 'application/octet-stream';

    const extension = filename.split('.').pop()?.toLowerCase();

    const mimeTypes: Record<string, string> = {
      // Images
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      gif: 'image/gif',
      webp: 'image/webp',
      svg: 'image/svg+xml',
      bmp: 'image/bmp',
      ico: 'image/x-icon',

      // Documents
      pdf: 'application/pdf',
      doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      xls: 'application/vnd.ms-excel',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      ppt: 'application/vnd.ms-powerpoint',
      pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',

      // Text
      txt: 'text/plain',
      csv: 'text/csv',
      json: 'application/json',
      xml: 'application/xml',
      html: 'text/html',
      css: 'text/css',
      js: 'application/javascript',
      ts: 'application/typescript',

      // Video
      mp4: 'video/mp4',
      avi: 'video/x-msvideo',
      mov: 'video/quicktime',
      wmv: 'video/x-ms-wmv',
      webm: 'video/webm',

      // Audio
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      ogg: 'audio/ogg',
      m4a: 'audio/mp4',

      // Archives
      zip: 'application/zip',
      rar: 'application/vnd.rar',
      '7z': 'application/x-7z-compressed',
      tar: 'application/x-tar',
      gz: 'application/gzip',
    };

    return mimeTypes[extension || ''] || 'application/octet-stream';
  }

  /**
   * Get S3 configuration (without sensitive data)
   */
  getConfig(): { region: string; bucket: string } {
    return {
      region: this.config.region,
      bucket: this.config.bucket,
    };
  }
}

// Export singleton instance
export const s3Utility = new S3Utility();

// Export main upload functions for convenience
export const uploadBufferToS3 = s3Utility.uploadBuffer.bind(s3Utility);
export const uploadStreamToS3 = s3Utility.uploadStream.bind(s3Utility);
export const getSignedUrlFromS3 =
  s3Utility.getSignedDownloadUrl.bind(s3Utility);
export const deleteFromS3 = s3Utility.deleteObject.bind(s3Utility);
export const getS3PublicUrl = s3Utility.getPublicUrl.bind(s3Utility);

// All types are already exported above
