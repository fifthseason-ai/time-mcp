#!/usr/bin/env node
/**
 * Time MCP Server - Main entry point
 * 
 * A Model Context Protocol server that provides timezone-aware time operations
 * with natural language parsing capabilities.
 */
const { Server } = require("@modelcontextprotocol/sdk/server/index.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
const express = require('express');
const cors = require('cors');
const config = require('./config');

// Import time tools
const { timeTools } = require('./time-tools');

// Log startup information
console.error(`STARTING ${config.SERVER_NAME.toUpperCase()} MCP SERVER`);
console.error(`Test mode is ${config.USE_TEST_MODE ? 'enabled' : 'disabled'}`);
console.error(`Default timezone: ${config.DEFAULT_TIMEZONE}`);

// Combine all tools
const TOOLS = [
  ...timeTools
];

// Create server with tools capabilities
const server = new Server(
  { name: config.SERVER_NAME, version: config.SERVER_VERSION },
  { 
    capabilities: { 
      tools: TOOLS.reduce((acc, tool) => {
        acc[tool.name] = {};
        return acc;
      }, {})
    } 
  }
);

// Handle all requests
server.fallbackRequestHandler = async (request) => {
  try {
    const { method, params, id } = request;
    console.error(`REQUEST: ${method} [${id}]`);
    
    // Initialize handler
    if (method === "initialize") {
      console.error(`INITIALIZE REQUEST: ID [${id}]`);
      return {
        jsonrpc: "2.0",
        id: id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { 
            tools: TOOLS.reduce((acc, tool) => {
              acc[tool.name] = {};
              return acc;
            }, {})
          },
          serverInfo: { name: config.SERVER_NAME, version: config.SERVER_VERSION }
        }
      };
    }
    
    // Tools list handler
    if (method === "tools/list") {
      console.error(`TOOLS LIST REQUEST: ID [${id}]`);
      console.error(`TOOLS COUNT: ${TOOLS.length}`);
      console.error(`TOOLS NAMES: ${TOOLS.map(t => t.name).join(', ')}`);
      
      return {
        jsonrpc: "2.0",
        id: id,
        result: {
          tools: TOOLS.map(tool => ({
            name: tool.name,
            description: tool.description,
            inputSchema: tool.inputSchema
          }))
        }
      };
    }
    
    // Required empty responses for other capabilities
    if (method === "resources/list") return { jsonrpc: "2.0", id: id, result: { resources: [] } };
    if (method === "prompts/list") return { jsonrpc: "2.0", id: id, result: { prompts: [] } };
    
    // Tool call handler
    if (method === "tools/call") {
      try {
        const { name, arguments: args = {} } = params || {};
        
        console.error(`TOOL CALL: ${name}`);
        
        // Find the tool handler
        const tool = TOOLS.find(t => t.name === name);
        
        if (tool && tool.handler) {
          const result = await tool.handler(args);
          return {
            jsonrpc: "2.0",
            id: id,
            result: result
          };
        }
        
        // Tool not found
        return {
          jsonrpc: "2.0",
          id: id,
          error: {
            code: -32601,
            message: `Tool not found: ${name}`
          }
        };
      } catch (error) {
        console.error(`Error in tools/call:`, error);
        return {
          jsonrpc: "2.0",
          id: id,
          error: {
            code: -32603,
            message: `Error processing tool call: ${error.message}`
          }
        };
      }
    }
    
    // For any other method, return method not found
    return {
      jsonrpc: "2.0",
      id: id,
      error: {
        code: -32601,
        message: `Method not found: ${method}`
      }
    };
  } catch (error) {
    console.error(`Error in fallbackRequestHandler:`, error);
    return {
      jsonrpc: "2.0",
      id: id,
      error: {
        code: -32603,
        message: `Error processing request: ${error.message}`
      }
    };
  }
};

// Create Express app for HTTP server
const app = express();
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    server: config.SERVER_NAME,
    version: config.SERVER_VERSION,
    timezone: config.DEFAULT_TIMEZONE,
    timestamp: new Date().toISOString()
  });
});

// MCP endpoint for streamable-http
app.post('/mcp', async (req, res) => {
  try {
    const request = req.body;
    const response = await server.fallbackRequestHandler(request);
    res.json(response);
  } catch (error) {
    console.error('Error in MCP endpoint:', error);
    res.status(500).json({
      error: {
        code: -32603,
        message: `Internal server error: ${error.message}`
      }
    });
  }
});

// Start HTTP server if PORT is specified
if (process.env.PORT) {
  const httpServer = app.listen(config.PORT, config.HOST, () => {
    console.error(`HTTP server listening on ${config.HOST}:${config.PORT}`);
    console.error(`Health check: http://${config.HOST}:${config.PORT}/health`);
    console.error(`MCP endpoint: http://${config.HOST}:${config.PORT}/mcp`);
  });

  // Graceful shutdown
  process.on('SIGTERM', () => {
    console.error('SIGTERM received, shutting down HTTP server');
    httpServer.close(() => {
      console.error('HTTP server closed');
      process.exit(0);
    });
  });

  process.on('SIGINT', () => {
    console.error('SIGINT received, shutting down HTTP server');
    httpServer.close(() => {
      console.error('HTTP server closed');
      process.exit(0);
    });
  });
} else {
  // Start stdio server for direct MCP communication
  const transport = new StdioServerTransport();
  server.connect(transport)
    .then(() => console.error(`${config.SERVER_NAME} connected and listening`))
    .catch(error => {
      console.error(`Connection error: ${error.message}`);
      process.exit(1);
    });

  // Make the script executable
  process.on('SIGTERM', () => {
    console.error('SIGTERM received but staying alive');
  });
}
