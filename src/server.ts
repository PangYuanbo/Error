#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

import { DatabaseService } from './services/DatabaseService.js';
import { ErrorLearningTools } from './tools/ErrorLearningTools.js';

class ErrorLearningMCPServer {
  private server: Server;
  private dbService: DatabaseService;
  private errorTools: ErrorLearningTools;

  constructor() {
    this.server = new Server(
      {
        name: 'error-learning-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    this.dbService = new DatabaseService();
    this.errorTools = new ErrorLearningTools(this.dbService);

    this.setupHandlers();
  }

  private setupHandlers(): void {
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: this.errorTools.getTools(),
      };
    });

    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      try {
        const result = await this.errorTools.handleToolCall(name, args);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch (error) {
        return {
          content: [
            {
              type: 'text',
              text: `Error: ${error instanceof Error ? error.message : String(error)}`,
            },
          ],
        };
      }
    });

    // Graceful shutdown
    process.on('SIGINT', async () => {
      await this.dbService.close();
      process.exit(0);
    });

    process.on('SIGTERM', async () => {
      await this.dbService.close();
      process.exit(0);
    });
  }

  async start(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error('Error Learning MCP Server running on stdio');
  }
}

// Start the server
const server = new ErrorLearningMCPServer();
server.start().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});