import { Injectable } from '@angular/core';
import * as XLSX from 'xlsx';
import * as FileSaver from 'file-saver';
import JSZip from 'jszip';

export interface ExcelSheet {
  name: string;
  data: any[][];
}

@Injectable({
  providedIn: 'root'
})
export class FileService {

  constructor() { }

  private quoteIdentifier(identifier: string, dialect: string): string {
    switch (dialect) {
      case 'MySQL':
      case 'SQLite':
        return `\`${identifier.replace(/`/g, '``')}\``;
      case 'SQL Server':
        return `[${identifier.replace(/]/g, ']]')}]`;
      case 'PostgreSQL':
        return `"${identifier.replace(/"/g, '""')}"`;
      default:
        return `"${identifier}"`; // Standard SQL
    }
  }

  private mapTypeToDialect(genericType: string, dialect: string): string {
    const varcharMatch = genericType.match(/^VARCHAR_(\d+)$/);
    const varcharLength = varcharMatch ? varcharMatch[1] : '255';

    switch (dialect) {
        case 'SQL Server':
            if (genericType === 'UUID') return 'UNIQUEIDENTIFIER';
            if (genericType === 'BOOLEAN') return 'BIT';
            if (genericType === 'INT') return 'INT';
            if (genericType === 'FLOAT') return 'FLOAT';
            if (varcharMatch) return `NVARCHAR(${varcharLength})`;
            return 'NVARCHAR(255)';
        case 'PostgreSQL':
            if (genericType === 'UUID') return 'UUID';
            if (genericType === 'INT') return 'INTEGER';
            if (genericType === 'FLOAT') return 'REAL';
            if (genericType === 'BOOLEAN') return 'BOOLEAN';
            if (varcharMatch) return `VARCHAR(${varcharLength})`;
            return 'VARCHAR(255)';
        case 'MySQL':
             if (genericType === 'UUID') return 'CHAR(36)';
             if (genericType === 'BOOLEAN') return 'TINYINT(1)';
             if (genericType === 'INT') return 'INT';
             if (genericType === 'FLOAT') return 'DOUBLE';
             if (varcharMatch) return `VARCHAR(${varcharLength})`;
             return 'VARCHAR(255)';
        case 'SQLite':
            if (genericType === 'UUID') return 'TEXT';
            if (genericType === 'INT' || genericType === 'BOOLEAN') return 'INTEGER';
            if (genericType === 'FLOAT') return 'REAL';
            if (varcharMatch) return 'TEXT';
            return 'TEXT';
        default: // Standard SQL fallback
            if (genericType === 'UUID') return 'CHAR(36)';
            if (genericType === 'INT') return 'INTEGER';
            if (genericType === 'FLOAT') return 'FLOAT';
            if (genericType === 'BOOLEAN') return 'BOOLEAN';
            if (varcharMatch) return `VARCHAR(${varcharLength})`;
            return 'VARCHAR(255)';
    }
  }
  
  private inferColumnTypes(headers: string[], rows: any[][], dialect: string): string[] {
    const columnTypes: string[] = [];
    const uuidRegex = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
    const boolRegex = /^(true|false|1|0|t|f|yes|no)$/i;
    const intRegex = /^-?\d+$/;
    const floatRegex = /^-?\d+\.\d+$/;

    for (let i = 0; i < headers.length; i++) {
        // Get all non-empty values for the current column
        const columnValues = rows.map(row => row[i]).filter(val => val !== null && val !== undefined && String(val).trim() !== '');

        if (columnValues.length === 0) {
            columnTypes.push(this.mapTypeToDialect('VARCHAR_255', dialect));
            continue;
        }

        let typeCounts = {
            uuid: 0,
            int: 0,
            float: 0,
            bool: 0,
            string: 0
        };
        let maxLength = 0;
        let containsBigInt = false; // Flag for integers outside 32-bit range

        for (const value of columnValues) {
            const sValue = String(value).trim();
            if (sValue.length > maxLength) maxLength = sValue.length;

            if (uuidRegex.test(sValue)) {
                typeCounts.uuid++;
            } else if (intRegex.test(sValue)) {
                try {
                    const num = BigInt(sValue);
                    if (num > 2147483647n || num < -2147483648n) {
                        containsBigInt = true;
                    }
                } catch(e) {
                  // Ignore BigInt parsing errors, should be caught by regex but as safeguard
                }
                typeCounts.int++;
            } else if (floatRegex.test(sValue)) {
                typeCounts.float++;
            } else if (boolRegex.test(sValue)) {
                typeCounts.bool++;
            } else {
                typeCounts.string++;
            }
        }

        let inferredType = '';
        const total = columnValues.length;

        if (typeCounts.string === 0 && typeCounts.uuid === total) {
            inferredType = 'UUID';
        } else if (typeCounts.string === 0 && typeCounts.float === 0 && typeCounts.uuid === 0 && typeCounts.bool === 0 && typeCounts.int === total) {
            // If all values are integer-like, check if any were too large for a standard INT
            if (containsBigInt) {
                const length = Math.ceil(maxLength / 50) * 50;
                inferredType = `VARCHAR_${Math.max(50, length)}`;
            } else {
                inferredType = 'INT';
            }
        } else if (typeCounts.string === 0 && typeCounts.uuid === 0 && typeCounts.bool === 0 && (typeCounts.int + typeCounts.float === total)) {
            inferredType = 'FLOAT';
        } else if (typeCounts.string === 0 && typeCounts.uuid === 0 && typeCounts.float === 0 && typeCounts.int === 0 && typeCounts.bool === total) {
            inferredType = 'BOOLEAN';
        } else {
            const length = Math.ceil(maxLength / 50) * 50;
            inferredType = `VARCHAR_${Math.max(50, length)}`;
        }

        columnTypes.push(this.mapTypeToDialect(inferredType, dialect));
    }

    return columnTypes;
  }

  // Leer archivo Excel con múltiples hojas
  async readExcelFile(file: File): Promise<ExcelSheet[]> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e: any) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          const sheets: ExcelSheet[] = [];
          
          workbook.SheetNames.forEach(sheetName => {
            const worksheet = workbook.Sheets[sheetName];
            const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];
            sheets.push({
              name: sheetName,
              data: jsonData
            });
          });
          
          resolve(sheets);
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  }

  // Convertir Excel a SQL INSERT
  excelToSqlInsert(data: any[][], tableName: string = 'table_name', batchSize: number = 1000, treatEmptyAsNull: boolean = true, sqlDialect: string = 'MySQL'): string {
    console.log('excelToSqlInsert llamado con:', { data, tableName, batchSize, treatEmptyAsNull, sqlDialect });
    
    if (!data || data.length === 0) {
      console.log('Datos vacíos, retornando string vacío');
      return '';
    }
    
    const headers = data[0] as string[];
    const rows = data.slice(1);
    
    console.log('Headers:', headers);
    console.log('Rows count:', rows.length);
    console.log('First row:', rows[0]);
    console.log('Tratar vacíos como NULL:', treatEmptyAsNull);
    
    const quotedTableName = this.quoteIdentifier(tableName, sqlDialect);
    const inferredTypes = this.inferColumnTypes(headers, rows, sqlDialect);

    // Generar sentencia CREATE TABLE comentada
    const createTableColumns = headers.map((header, index) => `  ${this.quoteIdentifier(header, sqlDialect)} ${inferredTypes[index]}`).join(',\n');
    const createTableStatement = `/*\nCREATE TABLE ${quotedTableName} (\n${createTableColumns}\n);\n*/\n\n`;

    let sql = createTableStatement;
    let currentBatch = 0;
    
    // Procesar filas en lotes
    for (let i = 0; i < rows.length; i += batchSize) {
      const batch = rows.slice(i, i + batchSize);
      const valuesList = batch.map((row: any[]) => {
        // Fix: Asegurarse de que cada fila tenga la misma longitud que las cabeceras.
        // Las celdas vacías al final de una fila pueden ser omitidas por la librería.
        const fullRow = [...row];
        while (fullRow.length < headers.length) {
          fullRow.push(undefined);
        }
        // También trunca si la fila es más larga que las cabeceras
        if (fullRow.length > headers.length) {
          fullRow.splice(headers.length);
        }

        const values = fullRow.map((value: any) => {
          // Caso 1: Valores null o undefined
          if (value === null || value === undefined) {
            return treatEmptyAsNull ? 'NULL' : "''";
          }
          
          // Caso 2: Strings vacíos
          if (typeof value === 'string' && value.trim() === '') {
            return treatEmptyAsNull ? 'NULL' : "''";
          }
          
          // Caso 3: Números que podrían representar celdas vacías (NaN)
          if (typeof value === 'number') {
            if (isNaN(value)) {
              return treatEmptyAsNull ? 'NULL' : "''";
            }
            return value;
          }
          
          // Caso 4: Convertir a string y verificar si está vacío después de trim
          const stringValue = String(value).trim();
          
          if (stringValue === '') {
            return treatEmptyAsNull ? 'NULL' : "''";
          }
          
          // Caso 5: Strings válidos
          if (typeof value === 'string') {
            return `'${value.replace(/'/g, "''")}'`;
          }
          
          // Caso 6: Otros tipos (boolean, etc.)
          return value;
        });
        return `(${values.join(', ')})`;
      });
      
      const quotedHeaders = headers.map(h => this.quoteIdentifier(h, sqlDialect));
      sql += `INSERT INTO ${quotedTableName} (${quotedHeaders.join(', ')}) VALUES\n`;
      sql += valuesList.join(',\n');
      sql += ';\n\n';
      
      currentBatch++;
      console.log(`Batch ${currentBatch} procesado: ${batch.length} filas`);
    }
    
    console.log('SQL generado (primeras líneas):', sql.substring(0, 300));
    return sql;
  }

  // Convertir JSON a Excel
  jsonToExcel(jsonData: any[], fileName: string = 'data.xlsx'): void {
    const worksheet = XLSX.utils.json_to_sheet(jsonData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    FileSaver.saveAs(blob, fileName);
  }

  // Dividir Excel en múltiples archivos
  async splitExcelFile(file: File, rowsPerFile: number = 1000): Promise<Blob> {
    const sheets = await this.readExcelFile(file);
    const zip = new JSZip();
    
    sheets.forEach(sheet => {
      const headers = sheet.data[0];
      const rows = sheet.data.slice(1);
      const totalFiles = Math.ceil(rows.length / rowsPerFile);
      
      for (let i = 0; i < totalFiles; i++) {
        const startIndex = i * rowsPerFile;
        const endIndex = Math.min(startIndex + rowsPerFile, rows.length);
        const fileRows = [headers, ...rows.slice(startIndex, endIndex)];
        
        const worksheet = XLSX.utils.aoa_to_sheet(fileRows);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
        const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
        
        zip.file(`${sheet.name}_part_${i + 1}.xlsx`, excelBuffer);
      }
    });
    
    return await zip.generateAsync({ type: 'blob' });
  }

  // Leer archivo JSON
  async readJsonFile(file: File): Promise<any> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e: any) => {
        try {
          const jsonData = JSON.parse(e.target.result);
          resolve(jsonData);
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = reject;
      reader.readAsText(file);
    });
  }

  // Descargar archivo
  downloadFile(content: string | Blob, fileName: string, mimeType?: string): void {
    if (typeof content === 'string') {
      const blob = new Blob([content], { type: mimeType || 'text/plain' });
      FileSaver.saveAs(blob, fileName);
    } else {
      FileSaver.saveAs(content, fileName);
    }
  }
}