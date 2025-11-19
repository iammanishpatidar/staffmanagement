export interface ParsedCSVRow {
  email: string;
  rowNumber: number;
}

export interface CSVParseResult {
  emails: ParsedCSVRow[];
  errors: string[];
  totalRows: number;
  validEmails: number;
}

export class CSVParserHelper {
  /**
   * Parse CSV file content and extract email addresses from bulk invitation format
   * Supports both single-column (email only) and multi-column (email, first_name, last_name, role) formats
   * @param csvContent - Raw CSV file content as string
   * @param maxRows - Maximum number of rows to process (default: 1000)
   * @returns Parsed CSV result with emails, errors, and statistics
   */
  static parseStudentEmails(
    csvContent: string,
    maxRows: number = 1000,
  ): CSVParseResult {
    const result: CSVParseResult = {
      emails: [],
      errors: [],
      totalRows: 0,
      validEmails: 0,
    };

    if (!csvContent || csvContent.trim().length === 0) {
      result.errors.push('CSV file is empty');
      return result;
    }

    const lines = csvContent
      .split('\n')
      .filter((line) => line.trim().length > 0);

    if (lines.length === 0) {
      result.errors.push('CSV file contains no data rows');
      return result;
    }

    // Skip header row if present (check if first row looks like a header)
    let startIndex = 0;
    const firstRow = lines[0].trim().toLowerCase();

    // Enhanced heuristic to detect header row for bulk invitation format
    if (
      firstRow.includes('email') ||
      firstRow.includes('address') ||
      firstRow.includes('first_name') ||
      firstRow.includes('last_name') ||
      firstRow.includes('role') ||
      firstRow === ''
    ) {
      startIndex = 1;
    }

    if (lines.length <= startIndex) {
      result.errors.push('CSV file contains no data rows (only headers)');
      return result;
    }

    result.totalRows = lines.length - startIndex;

    if (result.totalRows > maxRows) {
      result.errors.push(
        `CSV file exceeds maximum allowed rows (${maxRows}). Please upload a file with fewer rows.`,
      );
      return result;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const processedEmails = new Set<string>();

    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i].trim();
      const rowNumber = i + 1;

      if (!line) {
        result.errors.push(`Row ${rowNumber}: Empty row`);
        continue;
      }

      // Parse CSV row and extract email from first column
      const columns = this.parseCSVRow(line);
      const email = columns[0]?.trim();

      if (!email) {
        result.errors.push(`Row ${rowNumber}: Missing email address`);
        continue;
      }

      // Log additional columns for bulk invitation format (for debugging)
      if (columns.length > 1) {
        // Additional columns present (bulk invitation format)
        // We only use the email for invitations, but log the presence of other data
        console.log(
          `Row ${rowNumber}: Bulk invitation format detected with ${columns.length} columns`,
        );
      }

      // Validate email format
      if (!emailRegex.test(email)) {
        result.errors.push(
          `Row ${rowNumber}: Invalid email format - "${email}"`,
        );
        continue;
      }

      // Check for duplicates within the file
      const normalizedEmail = email.toLowerCase();
      if (processedEmails.has(normalizedEmail)) {
        result.errors.push(
          `Row ${rowNumber}: Duplicate email address - "${email}"`,
        );
        continue;
      }

      processedEmails.add(normalizedEmail);
      result.emails.push({
        email: normalizedEmail,
        rowNumber,
      });
    }

    result.validEmails = result.emails.length;

    // Additional validations
    if (result.validEmails === 0) {
      result.errors.push('No valid email addresses found in CSV file');
    }

    if (result.validEmails > 100) {
      result.errors.push(
        'Maximum 100 students can be invited at once. Please split your CSV file.',
      );
    }

    return result;
  }

  /**
   * Parse a single CSV row, handling quoted values and escaped commas
   * @param row - Raw CSV row string
   * @returns Array of column values
   */
  private static parseCSVRow(row: string): string[] {
    const columns: string[] = [];
    let current = '';
    let inQuotes = false;
    let i = 0;

    while (i < row.length) {
      const char = row[i];
      const nextChar = row[i + 1];

      if (char === '"') {
        if (inQuotes && nextChar === '"') {
          // Escaped quote
          current += '"';
          i += 2;
        } else {
          // Toggle quote state
          inQuotes = !inQuotes;
          i++;
        }
      } else if (char === ',' && !inQuotes) {
        // End of column
        columns.push(current);
        current = '';
        i++;
      } else {
        current += char;
        i++;
      }
    }

    // Add the last column
    columns.push(current);

    return columns;
  }

  /**
   * Validate file format and size
   * @param file - Multer file object
   * @returns Validation result
   */
  static validateCSVFile(file: Express.Multer.File): {
    isValid: boolean;
    error?: string;
  } {
    // Check if file exists
    if (!file) {
      return {
        isValid: false,
        error: 'No file provided',
      };
    }

    // Check file type
    const allowedTypes = [
      'text/csv',
      'application/csv',
      'application/vnd.ms-excel',
      'text/plain',
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return {
        isValid: false,
        error: `Invalid file type. Expected CSV file, got: ${file.mimetype}`,
      };
    }

    // Check file extension
    const fileName = file.originalname.toLowerCase();
    if (!fileName.endsWith('.csv')) {
      return {
        isValid: false,
        error: `Invalid file extension. Expected .csv file, got: ${file.originalname}`,
      };
    }

    // Check file size (max 1MB) - memory storage only
    const maxSize = 1024 * 1024; // 1MB
    const fileSize = file.buffer ? file.buffer.length : 0;

    if (fileSize > maxSize) {
      return {
        isValid: false,
        error: `File too large. Maximum size allowed is 1MB, got: ${(fileSize / 1024 / 1024).toFixed(2)}MB`,
      };
    }

    // Check if file has content (memory storage only)
    if (!file.buffer) {
      return {
        isValid: false,
        error:
          'File has no content. Please ensure the file was uploaded correctly.',
      };
    }

    return { isValid: true };
  }
}
