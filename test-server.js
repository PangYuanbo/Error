#!/usr/bin/env node

const { spawn } = require('child_process');
const readline = require('readline');

// Start the MCP server
const server = spawn('node', ['dist/server.js'], {
  stdio: ['pipe', 'pipe', 'inherit']
});

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout
});

// Test messages
const testMessages = [
  // Initialize
  {
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2024-11-05',
      capabilities: {
        tools: {}
      },
      clientInfo: {
        name: 'test-client',
        version: '1.0.0'
      }
    }
  },

  // List tools
  {
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/list'
  },

  // Test record_error tool
  {
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/call',
    params: {
      name: 'record_error',
      arguments: {
        error_message: 'TypeError: Cannot read property "length" of undefined',
        context: 'JavaScript function trying to access array length',
        solution: 'Add null check before accessing length property',
        code_example: 'if (arr && arr.length) { ... }'
      }
    }
  },

  // Test search_similar_errors tool
  {
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: {
      name: 'search_similar_errors',
      arguments: {
        error_message: 'TypeError: Cannot read property'
      }
    }
  }
];

let testIndex = 0;

function runNextTest() {
  if (testIndex >= testMessages.length) {
    console.log('\n✅ All tests completed!');
    server.kill();
    process.exit(0);
    return;
  }

  const message = testMessages[testIndex];
  console.log(`\n🧪 Test ${testIndex + 1}: ${message.method}`);
  console.log('Sending:', JSON.stringify(message, null, 2));

  server.stdin.write(JSON.stringify(message) + '\n');
  testIndex++;
}

// Handle server responses
server.stdout.on('data', (data) => {
  const response = data.toString().trim();
  console.log('Response:', response);

  // Wait a bit then run next test
  setTimeout(() => {
    runNextTest();
  }, 500);
});

server.on('error', (err) => {
  console.error('Server error:', err);
});

server.on('close', (code) => {
  console.log(`Server exited with code ${code}`);
  process.exit(code);
});

// Start first test
console.log('🚀 Starting MCP Server Tests...');
runNextTest();