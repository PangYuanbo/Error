#!/bin/bash

echo "🚀 Deploying Error Learning MCP Server to Claude Code"
echo "=================================================="

# Check if the server is built
if [ ! -f "dist/server.js" ]; then
    echo "📦 Building the server..."
    npm run build
fi

# Get the absolute path
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVER_PATH="$SCRIPT_DIR/dist/server.js"

echo "📍 Server location: $SERVER_PATH"

# Create Claude Code MCP configuration
CONFIG_DIR="$HOME/.config/claude-code"
mkdir -p "$CONFIG_DIR"

CONFIG_FILE="$CONFIG_DIR/mcp-servers.json"

# Create or update the configuration
if [ -f "$CONFIG_FILE" ]; then
    echo "⚠️  Existing MCP configuration found. Backing up..."
    cp "$CONFIG_FILE" "$CONFIG_FILE.backup"
fi

# Generate the configuration
cat > "$CONFIG_FILE" << EOF
{
  "mcpServers": {
    "error-learning": {
      "command": "node",
      "args": ["$SERVER_PATH"],
      "env": {}
    }
  }
}
EOF

echo "✅ Configuration written to: $CONFIG_FILE"

# Test the server
echo ""
echo "🧪 Testing the server..."
node test-server.js

echo ""
echo "✅ Deployment completed!"
echo ""
echo "📋 Next Steps:"
echo "1. Restart Claude Code if it's running"
echo "2. The following tools will be available:"
echo "   - record_error: Record errors and solutions"
echo "   - search_similar_errors: Find similar past errors"
echo "   - get_error_insights: Analyze error patterns"
echo ""
echo "💡 Example usage in Claude Code:"
echo '   "Analyze this error: TypeError: Cannot read property..."'
echo '   "Search for similar: connection refused errors"'
echo '   "Record this solution: Add null checks before property access"'
echo ""
echo "📚 See README-SETUP.md for detailed usage instructions"