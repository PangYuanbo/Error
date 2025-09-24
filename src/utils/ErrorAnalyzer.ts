import { v4 as uuidv4 } from 'uuid';
import { ErrorRecord } from '../models/ErrorRecord.js';

export class ErrorAnalyzer {
  static generateErrorSignature(errorMessage: string): string {
    // Remove file paths, line numbers, and timestamps for better pattern matching
    return errorMessage
      .replace(/\/[^:\s]+:\d+/g, '<file:line>')  // Remove file paths with line numbers
      .replace(/\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}:\d{2}/g, '<timestamp>') // Remove timestamps
      .replace(/\d+/g, '<number>')  // Replace numbers with placeholder
      .replace(/["'][^"']*["']/g, '<string>')  // Replace string literals
      .trim()
      .toLowerCase();
  }

  static extractLanguageFromError(errorMessage: string, context?: string): string | undefined {
    const languagePatterns = [
      { pattern: /typescript|\.ts/i, language: 'typescript' },
      { pattern: /javascript|\.js/i, language: 'javascript' },
      { pattern: /python|\.py/i, language: 'python' },
      { pattern: /java|\.java/i, language: 'java' },
      { pattern: /rust|\.rs/i, language: 'rust' },
      { pattern: /go|golang|\.go/i, language: 'go' },
      { pattern: /c\+\+|cpp|\.cpp/i, language: 'cpp' },
      { pattern: /c#|csharp|\.cs/i, language: 'csharp' },
    ];

    const fullText = `${errorMessage} ${context || ''}`;

    for (const { pattern, language } of languagePatterns) {
      if (pattern.test(fullText)) {
        return language;
      }
    }

    return undefined;
  }

  static extractFrameworkFromError(errorMessage: string, context?: string): string | undefined {
    const frameworkPatterns = [
      { pattern: /react|jsx|tsx/i, framework: 'react' },
      { pattern: /vue|vuejs/i, framework: 'vue' },
      { pattern: /angular/i, framework: 'angular' },
      { pattern: /express|expressjs/i, framework: 'express' },
      { pattern: /fastapi|starlette/i, framework: 'fastapi' },
      { pattern: /django/i, framework: 'django' },
      { pattern: /flask/i, framework: 'flask' },
      { pattern: /spring|springframework/i, framework: 'spring' },
    ];

    const fullText = `${errorMessage} ${context || ''}`;

    for (const { pattern, framework } of frameworkPatterns) {
      if (pattern.test(fullText)) {
        return framework;
      }
    }

    return undefined;
  }

  static createErrorRecord(errorMessage: string, context?: string): ErrorRecord {
    return {
      id: uuidv4(),
      errorSignature: this.generateErrorSignature(errorMessage),
      rawError: errorMessage,
      language: this.extractLanguageFromError(errorMessage, context),
      framework: this.extractFrameworkFromError(errorMessage, context),
      createdAt: new Date(),
    };
  }

  static categorizeError(errorMessage: string): string {
    const categories = [
      { pattern: /syntax|unexpected token|parse/i, category: 'syntax_error' },
      { pattern: /cannot find|not found|undefined|reference/i, category: 'reference_error' },
      { pattern: /type|expected.*got/i, category: 'type_error' },
      { pattern: /permission|access|forbidden/i, category: 'permission_error' },
      { pattern: /connection|network|timeout|econnrefused|enotfound|connect/i, category: 'network_error' },
      { pattern: /memory|out of memory|allocation/i, category: 'memory_error' },
    ];

    for (const { pattern, category } of categories) {
      if (pattern.test(errorMessage)) {
        return category;
      }
    }

    return 'unknown_error';
  }
}