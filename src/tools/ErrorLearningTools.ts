import { Tool } from '@modelcontextprotocol/sdk/types.js';
import { DatabaseService } from '../services/DatabaseService.js';
import { ErrorAnalyzer } from '../utils/ErrorAnalyzer.js';
import { v4 as uuidv4 } from 'uuid';

export class ErrorLearningTools {
  private dbService: DatabaseService;

  constructor(dbService: DatabaseService) {
    this.dbService = dbService;
  }

  getTools(): Tool[] {
    return [
      {
        name: 'record_error',
        description: 'Record a new error for learning and future reference',
        inputSchema: {
          type: 'object',
          properties: {
            error_message: {
              type: 'string',
              description: 'The error message or stack trace',
            },
            context: {
              type: 'string',
              description: 'Additional context about the error (optional)',
            },
            solution: {
              type: 'string',
              description: 'The solution that fixed the error (optional)',
            },
            code_example: {
              type: 'string',
              description: 'Code example showing the fix (optional)',
            },
          },
          required: ['error_message'],
        },
      },
      {
        name: 'search_similar_errors',
        description: 'Search for similar errors and their solutions',
        inputSchema: {
          type: 'object',
          properties: {
            error_message: {
              type: 'string',
              description: 'The error message to search for similar patterns',
            },
            language: {
              type: 'string',
              description: 'Programming language filter (optional)',
            },
            framework: {
              type: 'string',
              description: 'Framework filter (optional)',
            },
          },
          required: ['error_message'],
        },
      },
      {
        name: 'get_error_insights',
        description: 'Get insights and analysis for an error message',
        inputSchema: {
          type: 'object',
          properties: {
            error_message: {
              type: 'string',
              description: 'The error message to analyze',
            },
          },
          required: ['error_message'],
        },
      },
    ];
  }

  async handleToolCall(name: string, arguments_: any): Promise<any> {
    switch (name) {
      case 'record_error':
        return this.recordError(arguments_);
      case 'search_similar_errors':
        return this.searchSimilarErrors(arguments_);
      case 'get_error_insights':
        return this.getErrorInsights(arguments_);
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  }

  private async recordError(args: {
    error_message: string;
    context?: string;
    solution?: string;
    code_example?: string;
  }): Promise<{ success: boolean; error_id: string; message: string }> {
    try {
      const errorRecord = ErrorAnalyzer.createErrorRecord(
        args.error_message,
        args.context
      );

      await this.dbService.saveError(errorRecord);

      if (args.solution) {
        const solution = {
          id: uuidv4(),
          errorRecordId: errorRecord.id,
          solutionText: args.solution,
          code: args.code_example,
          confidence: 0.8,
          isVerified: true,
          createdAt: new Date(),
        };

        await this.dbService.saveSolution(solution);
      }

      return {
        success: true,
        error_id: errorRecord.id,
        message: `Error recorded successfully with ID: ${errorRecord.id}`,
      };
    } catch (error) {
      return {
        success: false,
        error_id: '',
        message: `Failed to record error: ${error}`,
      };
    }
  }

  private async searchSimilarErrors(args: {
    error_message: string;
    language?: string;
    framework?: string;
  }): Promise<{
    similar_errors: Array<{
      id: string;
      signature: string;
      language?: string;
      framework?: string;
      solutions: Array<{
        text: string;
        code?: string;
        confidence: number;
      }>;
    }>;
  }> {
    try {
      const signature = ErrorAnalyzer.generateErrorSignature(args.error_message);
      const similarErrors = await this.dbService.getErrorsByPattern(signature);

      const results = [];

      for (const error of similarErrors) {
        if (args.language && error.language !== args.language) continue;
        if (args.framework && error.framework !== args.framework) continue;

        const solutions = await this.dbService.getSolutionsForError(error.id);

        results.push({
          id: error.id,
          signature: error.errorSignature,
          language: error.language,
          framework: error.framework,
          solutions: solutions.map(sol => ({
            text: sol.solutionText,
            code: sol.code,
            confidence: sol.confidence,
          })),
        });
      }

      return { similar_errors: results };
    } catch (error) {
      return { similar_errors: [] };
    }
  }

  private async getErrorInsights(args: {
    error_message: string;
  }): Promise<{
    signature: string;
    category: string;
    language?: string;
    framework?: string;
    recommendations: string[];
  }> {
    const signature = ErrorAnalyzer.generateErrorSignature(args.error_message);
    const category = ErrorAnalyzer.categorizeError(args.error_message);
    const language = ErrorAnalyzer.extractLanguageFromError(args.error_message);
    const framework = ErrorAnalyzer.extractFrameworkFromError(args.error_message);

    const recommendations = this.generateRecommendations(category, language, framework);

    return {
      signature,
      category,
      language,
      framework,
      recommendations,
    };
  }

  private generateRecommendations(
    category: string,
    language?: string,
    framework?: string
  ): string[] {
    const baseRecommendations: Record<string, string[]> = {
      syntax_error: [
        'Check for missing semicolons, brackets, or quotes',
        'Verify proper indentation and code structure',
        'Use a linter or formatter to catch syntax issues',
      ],
      reference_error: [
        'Check if variables are properly declared and in scope',
        'Verify import statements and module paths',
        'Ensure dependencies are installed',
      ],
      type_error: [
        'Check variable types and function signatures',
        'Use type annotations where available',
        'Verify data structures match expected format',
      ],
      permission_error: [
        'Check file and directory permissions',
        'Verify user has necessary access rights',
        'Consider running with appropriate privileges',
      ],
      network_error: [
        'Check network connectivity',
        'Verify API endpoints and URLs',
        'Implement proper timeout and retry logic',
      ],
      memory_error: [
        'Check for memory leaks',
        'Optimize data structures and algorithms',
        'Consider increasing available memory',
      ],
    };

    return baseRecommendations[category] || [
      'Check error message for specific clues',
      'Search documentation for similar issues',
      'Consider debugging with additional logging',
    ];
  }
}