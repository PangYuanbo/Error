#!/usr/bin/env node

const { spawn } = require('child_process');

// This simulates how Claude Code would interact with the MCP server
class ClaudeCodeSimulator {
  constructor() {
    this.server = null;
    this.messageId = 1;
    this.responses = new Map();
  }

  async start() {
    console.log('🤖 Claude Code (simulated) - Loading Error Learning MCP Server...');
    console.log('='.repeat(70));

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
        clientInfo: { name: 'claude-code', version: '1.0.0' }
      }
    });

    console.log('✅ MCP Server connected and ready!');
    console.log('Available tools: record_error, search_similar_errors, get_error_insights');
    console.log('');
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

  // Simulate typical Claude Code conversations
  async simulateConversation() {
    console.log('💬 User: "I\'m getting this error in my React component:"');
    console.log('      TypeError: Cannot read property \'map\' of undefined');
    console.log('');

    console.log('🤖 Claude Code: Let me analyze this error for you...');

    const insights = await this.callTool('get_error_insights', {
      error_message: 'TypeError: Cannot read property \'map\' of undefined'
    });

    console.log(`📊 This is a ${insights.category} in ${insights.language || 'JavaScript'}`);
    console.log('💡 Recommendations:');
    insights.recommendations.forEach((rec, i) => {
      console.log(`   ${i + 1}. ${rec}`);
    });
    console.log('');

    console.log('🤖 Claude Code: Let me search for similar errors you\'ve encountered...');

    const similar = await this.callTool('search_similar_errors', {
      error_message: 'TypeError: Cannot read property map',
      language: 'javascript'
    });

    if (similar.similar_errors.length > 0) {
      console.log(`✨ Found ${similar.similar_errors.length} similar error(s):`);
      similar.similar_errors.forEach((error, i) => {
        console.log(`   ${i + 1}. ${error.solutions[0].text}`);
        if (error.solutions[0].code) {
          console.log(`      Code: ${error.solutions[0].code}`);
        }
      });
    } else {
      console.log('   No similar errors found in your history.');
    }
    console.log('');

    console.log('🤖 Claude Code: Here\'s the solution I recommend:');
    console.log('   Add a null check or use optional chaining:');
    console.log('   ```javascript');
    console.log('   // Option 1: Null check');
    console.log('   const items = data.items || [];');
    console.log('   items.map(item => ...)');
    console.log('');
    console.log('   // Option 2: Optional chaining');
    console.log('   data.items?.map(item => ...) || []');
    console.log('   ```');
    console.log('');

    console.log('💬 User: "That worked! The optional chaining fixed it."');
    console.log('');

    console.log('🤖 Claude Code: Great! Let me record this solution for future reference...');

    const recordResult = await this.callTool('record_error', {
      error_message: 'TypeError: Cannot read property \'map\' of undefined',
      context: 'React component trying to map over potentially undefined array from API response',
      solution: 'Use optional chaining to safely access array before mapping',
      code_example: 'data.items?.map(item => <Component key={item.id} {...item} />) || []'
    });

    console.log(`✅ Solution recorded with ID: ${recordResult.error_id}`);
    console.log('   I\'ll remember this for next time!');
    console.log('');

    // Simulate another conversation
    await this.simulateFollowUpConversation();
  }

  async simulateFollowUpConversation() {
    console.log('=' .repeat(70));
    console.log('💬 User (later): "I\'m getting another map error in a different component"');
    console.log('      TypeError: Cannot read property \'map\' of null in ProductList.jsx');
    console.log('');

    console.log('🤖 Claude Code: I remember you\'ve had similar issues! Let me check...');

    const similar = await this.callTool('search_similar_errors', {
      error_message: 'TypeError: Cannot read property map',
      language: 'javascript'
    });

    console.log(`🎯 Perfect! I found ${similar.similar_errors.length} similar case(s) from your history:`);
    similar.similar_errors.forEach((error, i) => {
      console.log(`   ${i + 1}. Previous solution: ${error.solutions[0].text}`);
      console.log(`      Code pattern: ${error.solutions[0].code}`);
      console.log(`      Confidence: ${(error.solutions[0].confidence * 100).toFixed(0)}%`);
    });
    console.log('');

    console.log('🤖 Claude Code: Based on your previous success, try this same pattern:');
    console.log('   ```javascript');
    console.log('   products?.map(product => <ProductCard key={product.id} {...product} />) || []');
    console.log('   ```');
    console.log('');

    console.log('💬 User: "Perfect! That\'s exactly what I needed. Thanks for remembering!"');
    console.log('');
    console.log('🤖 Claude Code: You\'re welcome! Your error learning database now helps you');
    console.log('   solve similar problems faster each time. 🚀');
  }

  close() {
    if (this.server) {
      this.server.kill();
    }
  }
}

async function runSimulation() {
  const claude = new ClaudeCodeSimulator();

  try {
    await claude.start();
    await claude.simulateConversation();

    console.log('\n🎉 Simulation completed!');
    console.log('\nThis demonstrates how the MCP server enables Claude Code to:');
    console.log('✅ Remember errors and their solutions');
    console.log('✅ Provide instant help for similar future problems');
    console.log('✅ Build up a personalized knowledge base');
    console.log('✅ Get smarter over time with each problem solved');

  } catch (error) {
    console.error('❌ Simulation failed:', error);
  } finally {
    claude.close();
  }
}

runSimulation();