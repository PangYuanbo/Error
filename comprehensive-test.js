#!/usr/bin/env node

const { spawn } = require('child_process');

class ErrorLearningValidator {
  constructor() {
    this.server = null;
    this.messageId = 1;
    this.responses = new Map();
  }

  async start() {
    console.log('🧪 Starting comprehensive validation...');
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
        clientInfo: { name: 'validator', version: '1.0.0' }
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

  async testErrorCategories() {
    console.log('\n🏷️  Testing Error Categories...');

    const testCases = [
      {
        error: 'SyntaxError: Unexpected token } in JSON at position 25',
        expectedCategory: 'syntax_error',
        solution: 'Check JSON structure for missing commas or quotes'
      },
      {
        error: 'ReferenceError: undefinedVar is not defined',
        expectedCategory: 'reference_error',
        solution: 'Declare the variable before using it'
      },
      {
        error: 'TypeError: Expected number but got string',
        expectedCategory: 'type_error',
        solution: 'Add type validation or conversion'
      },
      {
        error: 'Error: EACCES: permission denied, open \'/etc/passwd\'',
        expectedCategory: 'permission_error',
        solution: 'Check file permissions or run with appropriate privileges'
      },
      {
        error: 'Error: connect ECONNREFUSED 127.0.0.1:3000',
        expectedCategory: 'network_error',
        solution: 'Check if server is running and accessible'
      },
      {
        error: 'Error: Cannot allocate memory - JavaScript heap out of memory',
        expectedCategory: 'memory_error',
        solution: 'Optimize memory usage or increase heap size'
      }
    ];

    for (const testCase of testCases) {
      // Record the error
      await this.callTool('record_error', {
        error_message: testCase.error,
        solution: testCase.solution
      });

      // Get insights
      const insights = await this.callTool('get_error_insights', {
        error_message: testCase.error
      });

      const success = insights.category === testCase.expectedCategory;
      console.log(`  ${success ? '✅' : '❌'} ${testCase.expectedCategory}: ${success ? 'PASS' : 'FAIL'}`);

      if (!success) {
        console.log(`     Expected: ${testCase.expectedCategory}, Got: ${insights.category}`);
      }
    }
  }

  async testLanguageDetection() {
    console.log('\n🌐 Testing Language Detection...');

    const languageTests = [
      {
        error: 'TypeError: Cannot read property \'length\' of undefined at main.js:15',
        expectedLanguage: 'javascript',
        context: 'JavaScript array access error'
      },
      {
        error: 'SyntaxError: invalid syntax in script.py line 42',
        expectedLanguage: 'python',
        context: 'Python syntax error'
      },
      {
        error: 'error: cannot find symbol class ArrayList in Main.java:10',
        expectedLanguage: 'java',
        context: 'Java compilation error'
      },
      {
        error: 'error[E0277]: the trait `Display` is not implemented for `Vec<i32>` in main.rs:25',
        expectedLanguage: 'rust',
        context: 'Rust trait implementation error'
      },
      {
        error: 'undefined: fmt.Println in main.go:8',
        expectedLanguage: 'go',
        context: 'Go undefined function error'
      }
    ];

    for (const test of languageTests) {
      const insights = await this.callTool('get_error_insights', {
        error_message: test.error
      });

      const success = insights.language === test.expectedLanguage;
      console.log(`  ${success ? '✅' : '❌'} ${test.expectedLanguage}: ${success ? 'PASS' : 'FAIL'}`);

      if (!success) {
        console.log(`     Expected: ${test.expectedLanguage}, Got: ${insights.language}`);
      }

      // Record for later pattern matching tests
      await this.callTool('record_error', {
        error_message: test.error,
        context: test.context,
        solution: `Language-specific solution for ${test.expectedLanguage}`
      });
    }
  }

  async testFrameworkDetection() {
    console.log('\n⚛️  Testing Framework Detection...');

    const frameworkTests = [
      {
        error: 'Warning: Each child in a list should have a unique "key" prop in ReactComponent.jsx',
        expectedFramework: 'react',
        context: 'React key prop warning'
      },
      {
        error: 'Error: Cannot resolve template: component not found in Vue.js application',
        expectedFramework: 'vue',
        context: 'Vue template resolution error'
      },
      {
        error: 'ERROR in ./src/app/app.component.ts: Cannot find module \'@angular/core\'',
        expectedFramework: 'angular',
        context: 'Angular import error'
      },
      {
        error: 'TypeError: app.listen is not a function in Express.js server',
        expectedFramework: 'express',
        context: 'Express server setup error'
      },
      {
        error: 'pydantic.ValidationError: 1 validation error for User in FastAPI endpoint',
        expectedFramework: 'fastapi',
        context: 'FastAPI validation error'
      }
    ];

    for (const test of frameworkTests) {
      const insights = await this.callTool('get_error_insights', {
        error_message: test.error
      });

      const success = insights.framework === test.expectedFramework;
      console.log(`  ${success ? '✅' : '❌'} ${test.expectedFramework}: ${success ? 'PASS' : 'FAIL'}`);

      if (!success) {
        console.log(`     Expected: ${test.expectedFramework}, Got: ${insights.framework}`);
      }

      // Record for pattern matching
      await this.callTool('record_error', {
        error_message: test.error,
        context: test.context,
        solution: `Framework-specific solution for ${test.expectedFramework}`
      });
    }
  }

  async testPatternMatching() {
    console.log('\n🔍 Testing Pattern Matching...');

    // Search for various patterns to test our recorded errors
    const searchTests = [
      { query: 'TypeError', expectedMin: 3 },
      { query: 'Cannot read property', expectedMin: 2 },
      { query: 'syntax', expectedMin: 2 },
      { query: 'undefined', expectedMin: 3 },
      { query: 'React', expectedMin: 1 }
    ];

    for (const test of searchTests) {
      const results = await this.callTool('search_similar_errors', {
        error_message: test.query
      });

      const success = results.similar_errors.length >= test.expectedMin;
      console.log(`  ${success ? '✅' : '❌'} "${test.query}": Found ${results.similar_errors.length} (expected >= ${test.expectedMin})`);
    }
  }

  async testAdvancedScenarios() {
    console.log('\n🚀 Testing Advanced Scenarios...');

    // Test 1: Record an error and immediately find it
    console.log('  Testing immediate error retrieval...');
    const uniqueError = `CustomError: Unique test error ${Date.now()}`;

    await this.callTool('record_error', {
      error_message: uniqueError,
      solution: 'This is a test solution'
    });

    const searchResult = await this.callTool('search_similar_errors', {
      error_message: uniqueError.substring(0, 20)
    });

    const found = searchResult.similar_errors.length > 0;
    console.log(`    ${found ? '✅' : '❌'} Immediate retrieval: ${found ? 'PASS' : 'FAIL'}`);

    // Test 2: Language filtering
    console.log('  Testing language-specific search...');
    const jsSearchResult = await this.callTool('search_similar_errors', {
      error_message: 'TypeError',
      language: 'javascript'
    });

    const jsOnlyResults = jsSearchResult.similar_errors.every(e =>
      e.language === 'javascript' || e.language === null
    );
    console.log(`    ${jsOnlyResults ? '✅' : '❌'} Language filtering: ${jsOnlyResults ? 'PASS' : 'FAIL'}`);
  }

  close() {
    if (this.server) {
      this.server.kill();
    }
  }
}

// Run comprehensive validation
async function runValidation() {
  const validator = new ErrorLearningValidator();

  try {
    await validator.start();

    await validator.testErrorCategories();
    await validator.testLanguageDetection();
    await validator.testFrameworkDetection();
    await validator.testPatternMatching();
    await validator.testAdvancedScenarios();

    console.log('\n🎉 Comprehensive validation completed!');

  } catch (error) {
    console.error('❌ Validation failed:', error);
  } finally {
    validator.close();
  }
}

runValidation();