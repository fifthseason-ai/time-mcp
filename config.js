/**
 * Configuration for Time MCP Server
 */
const path = require('path');
const os = require('os');

// Ensure we have a home directory path even if process.env.HOME is undefined
const homeDir = process.env.HOME || process.env.USERPROFILE || os.homedir() || '/tmp';

module.exports = {
  // Server information
  SERVER_NAME: "time-assistant",
  SERVER_VERSION: "1.0.0",
  
  // Test mode setting
  USE_TEST_MODE: process.env.USE_TEST_MODE === 'true',
  
  // Server configuration
  PORT: process.env.PORT || 3335,
  HOST: process.env.HOST || '0.0.0.0',
  
  // Default timezone (can be overridden by user)
  DEFAULT_TIMEZONE: process.env.DEFAULT_TIMEZONE || "America/New_York",
  
  // User ID for segmentation (from LibreChat)
  USER_ID: process.env.LIBRECHAT_USER_ID || process.env.USER_ID || "default_user",
  
  // Natural language parsing configuration
  NATURAL_LANGUAGE_CONFIG: {
    // Enable fuzzy matching for better parsing
    fuzzy: true,
    // Maximum time range for relative dates (in days)
    maxRelativeDays: 365,
    // Default time for ambiguous dates (e.g., "tomorrow" without time)
    defaultTime: "09:00"
  }
};




