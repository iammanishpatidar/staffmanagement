import { TemplateType } from '../../modules/invitation/dto/download-template.dto.js';

export interface CSVTemplateOptions {
  templateType: TemplateType;
  includeSampleData: boolean;
  organizationName?: string;
}

export interface CSVTemplateResult {
  content: string;
  filename: string;
  mimeType: string;
  size: number;
}

export class CSVTemplateHelper {
  /**
   * Generate CSV template for bulk invitations
   * @param options - Template generation options
   * @returns CSV template content and metadata
   */
  static generateBulkInvitationTemplate(
    options: CSVTemplateOptions,
  ): CSVTemplateResult {
    const { includeSampleData, organizationName } = options;

    let csvContent = '';

    // Add BOM for proper UTF-8 encoding in Excel
    csvContent += '\uFEFF';

    // Add header row with more fields for bulk invitations
    csvContent += 'email,first_name,last_name,role\n';

    if (includeSampleData) {
      // Add sample data with multiple fields
      const sampleData = [
        {
          email: 'student1@example.com',
          firstName: 'John',
          lastName: 'Doe',
          role: 'student',
        },
        {
          email: 'student2@example.com',
          firstName: 'Jane',
          lastName: 'Smith',
          role: 'student',
        },
        {
          email: 'student3@example.com',
          firstName: 'Mike',
          lastName: 'Johnson',
          role: 'student',
        },
        {
          email: 'student4@example.com',
          firstName: 'Sarah',
          lastName: 'Wilson',
          role: 'student',
        },
        {
          email: 'student5@example.com',
          firstName: 'David',
          lastName: 'Brown',
          role: 'student',
        },
      ];

      sampleData.forEach((row) => {
        csvContent += `${row.email},${row.firstName},${row.lastName},${row.role}\n`;
      });
    }

    // Add instructions as comments
    csvContent += '\n# Instructions:\n';
    csvContent +=
      '# 1. Replace the sample data above with actual student information\n';
    csvContent += '# 2. Each student should be on a separate line\n';
    csvContent +=
      '# 3. Do not modify the header row (email,first_name,last_name,role)\n';
    csvContent += '# 4. Role should always be "student" for bulk invitations\n';
    csvContent += '# 5. Remove this instruction block before uploading\n';
    csvContent += '# 6. Maximum 100 students per file\n';
    csvContent += '# 7. File size limit: 1MB\n';

    if (organizationName) {
      csvContent += `# 8. This template is for organization: ${organizationName}\n`;
    }

    const content = Buffer.from(csvContent, 'utf-8');

    return {
      content: csvContent,
      filename: `bulk-invitation-template-${this.getTimestamp()}.csv`,
      mimeType: 'text/csv; charset=utf-8',
      size: content.length,
    };
  }

  /**
   * Generate CSV template based on type
   * @param options - Template generation options
   * @returns CSV template content and metadata
   */
  static generateTemplate(options: CSVTemplateOptions): CSVTemplateResult {
    switch (options.templateType) {
      case TemplateType.BULK_INVITATION:
        return this.generateBulkInvitationTemplate(options);
      default:
        return this.generateBulkInvitationTemplate(options);
    }
  }

  /**
   * Validate CSV template content
   * @param content - CSV content to validate
   * @returns Validation result
   */
  static validateTemplate(content: string): {
    isValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (!content || content.trim().length === 0) {
      errors.push('Template content is empty');
      return { isValid: false, errors };
    }

    const lines = content.split('\n').filter((line) => line.trim().length > 0);

    if (lines.length === 0) {
      errors.push('Template contains no data');
      return { isValid: false, errors };
    }

    // Check for proper header
    const header = lines[0].toLowerCase().trim();
    if (!header.includes('email')) {
      errors.push('Template must contain "email" column header');
    }

    // Check for instruction comments (should be present in templates)
    const hasInstructions = content.includes('# Instructions:');
    if (!hasInstructions) {
      errors.push('Template missing instruction comments');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Get current timestamp for filename
   * @returns Formatted timestamp string
   */
  private static getTimestamp(): string {
    const now = new Date();
    return now.toISOString().split('T')[0]; // YYYY-MM-DD format
  }

  /**
   * Sanitize filename for safe download
   * @param filename - Original filename
   * @returns Sanitized filename
   */
  static sanitizeFilename(filename: string): string {
    return filename
      .replace(/[^a-zA-Z0-9.-]/g, '_') // Replace special chars with underscore
      .replace(/_+/g, '_') // Replace multiple underscores with single
      .replace(/^_|_$/g, '') // Remove leading/trailing underscores
      .toLowerCase();
  }

  /**
   * Get template metadata for API responses
   * @param templateType - Type of template
   * @returns Template metadata
   */
  static getTemplateMetadata(templateType: TemplateType): {
    name: string;
    description: string;
    maxRows: number;
    maxFileSize: string;
    supportedFormats: string[];
    requiredColumns: string[];
  } {
    const baseMetadata = {
      maxRows: 100,
      maxFileSize: '1MB',
      supportedFormats: ['CSV'],
      requiredColumns: ['email'],
    };

    switch (templateType) {
      case TemplateType.BULK_INVITATION:
        return {
          ...baseMetadata,
          name: 'Bulk Invitation Template',
          description:
            'Template for bulk invitations with additional student information',
          requiredColumns: ['email', 'first_name', 'last_name', 'role'],
        };
      default:
        return {
          ...baseMetadata,
          name: 'Bulk Invitation Template',
          description:
            'Template for bulk invitations with additional student information',
          requiredColumns: ['email', 'first_name', 'last_name', 'role'],
        };
    }
  }
}
