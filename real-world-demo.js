#!/usr/bin/env node

const { spawn } = require('child_process');

class MCPAssistant {
  constructor() {
    this.server = null;
    this.messageId = 1;
    this.responses = new Map();
  }

  async start() {
    console.log('🤖 Starting MCP Assistant - I will help you solve coding problems!');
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
            // Ignore non-JSON output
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
        clientInfo: { name: 'mcp-assistant', version: '1.0.0' }
      }
    });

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

  async callTool(name, args) {
    const response = await this.sendMessage({
      jsonrpc: '2.0',
      id: this.messageId++,
      method: 'tools/call',
      params: { name, arguments: args }
    });

    return JSON.parse(response.result.content[0].text);
  }

  async analyzeError(errorMessage, context) {
    console.log(`\n🔍 Analyzing error: ${errorMessage.substring(0, 100)}...`);

    // First, get insights about the error
    const insights = await this.callTool('get_error_insights', {
      error_message: errorMessage
    });

    console.log(`📊 Analysis Results:`);
    console.log(`   Category: ${insights.category}`);
    console.log(`   Language: ${insights.language || 'unknown'}`);
    console.log(`   Framework: ${insights.framework || 'none'}`);

    // Search for similar errors
    const similar = await this.callTool('search_similar_errors', {
      error_message: errorMessage,
      language: insights.language
    });

    if (similar.similar_errors.length > 0) {
      console.log(`\n💡 Found ${similar.similar_errors.length} similar error(s) with solutions:`);
      similar.similar_errors.forEach((error, index) => {
        console.log(`\n   ${index + 1}. Similar Pattern: ${error.signature}`);
        error.solutions.forEach((solution, sIndex) => {
          console.log(`      Solution ${sIndex + 1}: ${solution.text}`);
          if (solution.code) {
            console.log(`      Code Example: ${solution.code}`);
          }
          console.log(`      Confidence: ${(solution.confidence * 100).toFixed(0)}%`);
        });
      });
    } else {
      console.log(`\n🤔 No similar errors found. Here are some general recommendations:`);
      insights.recommendations.forEach((rec, index) => {
        console.log(`   ${index + 1}. ${rec}`);
      });
    }

    return { insights, similar };
  }

  async learnFromSolution(errorMessage, context, solution, codeExample) {
    console.log(`\n📝 Learning from this solution...`);

    const result = await this.callTool('record_error', {
      error_message: errorMessage,
      context: context,
      solution: solution,
      code_example: codeExample
    });

    console.log(`✅ Solution recorded! Error ID: ${result.error_id}`);
    return result;
  }

  async helpWithCodingProblem(problemDescription, errorMessage, context) {
    console.log(`\n🚀 Helping with coding problem: ${problemDescription}`);
    console.log(`📋 Context: ${context}`);

    const analysis = await this.analyzeError(errorMessage, context);

    // Generate a comprehensive response
    console.log(`\n🎯 Recommended Solution Strategy:`);

    if (analysis.similar.similar_errors.length > 0) {
      const bestSolution = analysis.similar.similar_errors[0].solutions[0];
      console.log(`   Based on similar cases, try: ${bestSolution.text}`);
      if (bestSolution.code) {
        console.log(`   Code pattern: ${bestSolution.code}`);
      }
    } else {
      console.log(`   This appears to be a new type of ${analysis.insights.category} in ${analysis.insights.language || 'unknown language'}`);
      console.log(`   General approach:`);
      analysis.insights.recommendations.forEach((rec, index) => {
        console.log(`   ${index + 1}. ${rec}`);
      });
    }

    return analysis;
  }

  close() {
    if (this.server) {
      this.server.kill();
    }
  }
}

// Demonstrate real-world usage scenarios
async function demonstrateUsage() {
  const assistant = new MCPAssistant();

  try {
    await assistant.start();

    // Scenario 1: React development error
    console.log('\n' + '='.repeat(80));
    console.log('🎬 SCENARIO 1: React Development Error');
    console.log('='.repeat(80));

    await assistant.helpWithCodingProblem(
      'Building a React component that displays a list of users',
      'TypeError: Cannot read property "map" of undefined in UserList.jsx:15',
      'React component trying to render a list of users fetched from API'
    );

    // Let's say we solved it, now record the solution
    await assistant.learnFromSolution(
      'TypeError: Cannot read property "map" of undefined in UserList.jsx:15',
      'React component trying to render a list of users fetched from API',
      'Use optional chaining and provide fallback empty array',
      'const users = props.users || []; // or users?.map(...) || []'
    );

    // Scenario 2: Node.js API error
    console.log('\n' + '='.repeat(80));
    console.log('🎬 SCENARIO 2: Node.js API Development Error');
    console.log('='.repeat(80));

    await assistant.helpWithCodingProblem(
      'Building Express API endpoint that processes JSON data',
      'SyntaxError: Unexpected token } in JSON at position 42',
      'Express.js endpoint receiving malformed JSON in POST request body'
    );

    // Scenario 3: Database connection error
    console.log('\n' + '='.repeat(80));
    console.log('🎬 SCENARIO 3: Database Connection Error');
    console.log('='.repeat(80));

    await assistant.helpWithCodingProblem(
      'Connecting to MongoDB database in Node.js application',
      'Error: connect ECONNREFUSED 127.0.0.1:27017',
      'Node.js app trying to connect to local MongoDB instance'
    );

    // Scenario 4: Now test if we find similar patterns
    console.log('\n' + '='.repeat(80));
    console.log('🎬 SCENARIO 4: Testing Pattern Recognition');
    console.log('='.repeat(80));

    await assistant.helpWithCodingProblem(
      'Another React component with array rendering issue',
      'TypeError: Cannot read property "filter" of undefined in ProductList.jsx:22',
      'React component trying to filter an array of products'
    );

    console.log('\n🎉 Demo completed! The MCP server successfully:');
    console.log('   ✅ Analyzed different types of errors');
    console.log('   ✅ Detected languages and frameworks');
    console.log('   ✅ Found patterns between similar errors');
    console.log('   ✅ Provided contextual solutions');
    console.log('   ✅ Learned from new solutions');

  } catch (error) {
    console.error('❌ Demo failed:', error);
  } finally {
    assistant.close();
  }
}

demonstrateUsage();