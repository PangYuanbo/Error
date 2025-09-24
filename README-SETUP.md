# Error Learning MCP Server Setup Guide

## 🚀 Quick Start

This MCP server provides intelligent error learning and solution recommendation for Claude Code and Cline.

### Installation

1. **Build the server:**
   ```bash
   npm install
   npm run build
   ```

2. **Test the server:**
   ```bash
   node test-server.js
   ```

### Claude Code Integration

To use this MCP server with Claude Code, add this configuration to your Claude Code settings:

#### Option 1: Via Claude Code Settings UI

1. Open Claude Code settings
2. Navigate to MCP Servers section
3. Add new server with these details:
   - **Name**: `error-learning`
   - **Command**: `node`
   - **Args**: `["/Users/aaronpang/MCP/Error/dist/server.js"]`
   - **Environment**: `{}`

#### Option 2: Via Configuration File

Create or update your Claude Code MCP configuration file:

```json
{
  "mcpServers": {
    "error-learning": {
      "command": "node",
      "args": ["/Users/aaronpang/MCP/Error/dist/server.js"],
      "env": {}
    }
  }
}
```

### Available Tools

Once configured, you'll have access to these tools in Claude Code:

#### 🔧 `record_error`
Record a new error for learning and future reference.

**Parameters:**
- `error_message` (required): The error message or stack trace
- `context` (optional): Additional context about the error
- `solution` (optional): The solution that fixed the error
- `code_example` (optional): Code example showing the fix

**Example usage:**
```
Record this error: "TypeError: Cannot read property 'length' of undefined"
with solution: "Add null check before accessing properties"
and code: "if (arr && arr.length > 0) { ... }"
```

#### 🔍 `search_similar_errors`
Search for similar errors and their solutions.

**Parameters:**
- `error_message` (required): The error message to search for
- `language` (optional): Programming language filter
- `framework` (optional): Framework filter

**Example usage:**
```
Search for similar errors to: "TypeError: Cannot read property"
in language: "javascript"
```

#### 🧠 `get_error_insights`
Get insights and analysis for an error message.

**Parameters:**
- `error_message` (required): The error message to analyze

**Example usage:**
```
Analyze this error: "SyntaxError: Unexpected token } in JSON"
```

### Typical Workflow

1. **Encounter an Error**: When you hit an error while coding
2. **Get Insights**: Use `get_error_insights` to understand the error type and get recommendations
3. **Search Similar**: Use `search_similar_errors` to find if you've seen similar issues before
4. **Solve & Record**: Once you fix it, use `record_error` to save the solution for future reference

### Example Interaction

```
User: I'm getting this error: "TypeError: Cannot read property 'map' of undefined"