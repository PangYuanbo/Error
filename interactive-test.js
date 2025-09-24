#!/usr/bin/env node

const { spawn } = require('child_process');

class MCPClient {
  constructor() {
    this.server = null;
    this.messageId = 1;
    this.responses = new Map();
  }

  async start() {
    console.log('🚀 Starting MCP Server...');
    this.server = spawn('node', ['dist/server.js'], {
      stdio: ['pipe', 'pipe', 'inherit']
    });

    this.server.stdout.on('data', (data) => {
      const lines = data.toString().trim().split('\n');
      lines.forEach(line => {
        if (line.trim()) {
          try {
            const response = JSON.parse(line);
            if (response.id) {
              this.responses.set(response.id, response);
            }
          } catch (e) {
            console.log('Server output:', line);
          }
        }
      });
    });

    // Initialize
    await this.sendMessage({
      jsonrpc: '2.0',
      id: this.messageId++,
      method: 'initialize',
      params: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        clientInfo: { name: 'interactive-client', version: '1.0.0' }
      }
    });

    console.log('✅ MCP Server initialized');
    return this;
  }

  async sendMessage(message) {
    return new Promise((resolve) => {
      const id = message.id;
      this.server.stdin.write(JSON.stringify(message) + '\n');

      const checkResponse = () => {
        if (this.responses.has(id)) {
          const response = this.responses.get(id);
          this.responses.delete(id);
          resolve(response);
        } else {
          setTimeout(checkResponse, 100);
        }
      };
      checkResponse();
    });
  }

  async recordError(errorMessage, context, solution, codeExample) {
    console.log(`\n📝 Recording error: ${errorMessage.substring(0, 50)}...`);

    const response = await this.sendMessage({
      jsonrpc: '2.0',
      id: this.messageId++,
      method: 'tools/call',
      params: {
        name: 'record_error',
        arguments: {
          error_message: errorMessage,
          context,
          solution,
          code_example: codeExample
        }
      }
    });

    const result = JSON.parse(response.result.content[0].text);
    console.log(`✅ Error recorded: ${result.error_id}`);
    return result;
  }

  async searchSimilarErrors(errorMessage) {
    console.log(`\n🔍 Searching for similar errors: ${errorMessage.substring(0, 50)}...`);

    const response = await this.sendMessage({
      jsonrpc: '2.0',
      id: this.messageId++,
      method: 'tools/call',
      params: {
        name: 'search_similar_errors',
        arguments: {
          error_message: errorMessage
        }
      }
    });

    const result = JSON.parse(response.result.content[0].text);
    console.log(`📊 Found ${result.similar_errors.length} similar errors`);

    result.similar_errors.forEach((error, index) => {
      console.log(`\n  ${index + 1}. ${error.signature}`);
      console.log(`     Language: ${error.language || 'unknown'}`);
      console.log(`     Solutions: ${error.solutions.length}`);
      error.solutions.forEach((solution, sIndex) => {
        console.log(`       ${sIndex + 1}. ${solution.text} (${solution.confidence})`);
        if (solution.code) {
          console.log(`          Code: ${solution.code}`);
        }
      });
    });

    return result;
  }

  async getErrorInsights(errorMessage) {
    console.log(`\n🧠 Getting insights for error...`);

    const response = await this.sendMessage({
      jsonrpc: '2.0',
      id: this.messageId++,
      method: 'tools/call',
      params: {
        name: 'get_error_insights',
        arguments: {
          error_message: errorMessage
        }
      }
    });

    const result = JSON.parse(response.result.content[0].text);
    console.log(`📈 Error Analysis:`);
    console.log(`   Signature: ${result.signature}`);
    console.log(`   Category: ${result.category}`);
    console.log(`   Language: ${result.language || 'unknown'}`);
    console.log(`   Framework: ${result.framework || 'none'}`);
    console.log(`   Recommendations:`);
    result.recommendations.forEach((rec, index) => {
      console.log(`     ${index + 1}. ${rec}`);
    });

    return result;
  }

  close() {
    if (this.server) {
      this.server.kill();
    }
  }
}

// Main test execution
async function runInteractiveTest() {
  const client = new MCPClient();

  try {
    await client.start();

    // Real error from our demo.js
    const realError = `TypeError: Cannot read properties of null (reading 'length')
    at processArray (/Users/aaronpang/MCP/Error/demo.js:4:18)
    at Object.<anonymous> (/Users/aaronpang/MCP/Error/demo.js:8:16)`;

    // Test 1: Record the real error
    await client.recordError(
      realError,
      'JavaScript function trying to access array length on null value',
      'Add null/undefined check before accessing properties',
      'if (items && items.length > 0) { return items[0]; }'
    );

    // Test 2: Record another similar error
    await client.recordError(
      'TypeError: Cannot read property "map" of undefined',
      'React component trying to map over undefined array',
      'Use optional chaining or default empty array',
      'items?.map(item => ...) || []'
    );

    // Test 3: Search for similar errors
    await client.searchSimilarErrors('Cannot read property');

    // Test 4: Get insights for a new error
    await client.getErrorInsights('SyntaxError: Unexpected token } in JSON at position 45');

    // Test 5: Search again to see if it found our recorded errors
    await client.searchSimilarErrors('TypeError: Cannot read');

    console.log('\n🎉 All tests completed successfully!');

  } catch (error) {
    console.error('❌ Test failed:', error);
  } finally {
    client.close();
  }
}

runInteractiveTest();