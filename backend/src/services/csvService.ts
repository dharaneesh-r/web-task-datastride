import fs from 'fs';
import { parse } from 'csv-parse';
import { StorageService } from './storageService.js';

export interface CsvInspectionResult {
  available: boolean;
  rowCount: number;
  columnCount: number;
  columnNames: string[];
  previewRows: string[][];
  error?: string;
}

export class CsvService {
  /**
   * Inspects a CSV file from storage, returning row count, column count, and column names.
   * If parsing fails or service encounters an error, returns graceful fallback result.
   */
  static async inspectCsv(storagePath: string): Promise<CsvInspectionResult> {
    const fullPath = StorageService.getAbsolutePath(storagePath);

    if (!fs.existsSync(fullPath)) {
      return {
        available: false,
        rowCount: 0,
        columnCount: 0,
        columnNames: [],
        previewRows: [],
        error: 'CSV file not found on storage disk',
      };
    }

    return new Promise((resolve) => {
      const records: string[][] = [];
      let rowCount = 0;
      let columnNames: string[] = [];

      const parser = parse({
        delimiter: ',',
        skip_empty_lines: true,
        trim: true,
      });

      const stream = fs.createReadStream(fullPath);

      stream.on('error', (err) => {
        resolve({
          available: false,
          rowCount: 0,
          columnCount: 0,
          columnNames: [],
          previewRows: [],
          error: `Stream error: ${err.message}`,
        });
      });

      parser.on('readable', () => {
        let record;
        while ((record = parser.read()) !== null) {
          rowCount++;
          if (rowCount === 1) {
            columnNames = record;
          } else if (records.length < 5) {
            records.push(record);
          }
        }
      });

      parser.on('error', (err) => {
        resolve({
          available: false,
          rowCount: 0,
          columnCount: 0,
          columnNames: [],
          previewRows: [],
          error: `Parsing error: ${err.message}`,
        });
      });

      parser.on('end', () => {
        resolve({
          available: true,
          rowCount: Math.max(0, rowCount - 1), // Excluding header row
          columnCount: columnNames.length,
          columnNames,
          previewRows: records,
        });
      });

      stream.pipe(parser);
    });
  }
}
