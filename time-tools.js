/**
 * Time-related tools for the MCP server
 */
const chrono = require('chrono-node');
const moment = require('moment-timezone');
const config = require('./config');

/**
 * Get current time in user's timezone
 */
const getCurrentTime = {
  name: "get_current_time",
  description: "Get the current time in the user's timezone",
  inputSchema: {
    type: "object",
    properties: {
      timezone: {
        type: "string",
        description: "Timezone (e.g., 'America/New_York', 'Europe/London'). If not provided, uses default timezone.",
        default: config.DEFAULT_TIMEZONE
      },
      format: {
        type: "string",
        description: "Output format (e.g., 'YYYY-MM-DD HH:mm:ss', 'ISO', 'human'). Default is 'human'.",
        default: "human"
      }
    }
  },
  handler: async (args) => {
    try {
      const { timezone = config.DEFAULT_TIMEZONE, format = "human" } = args;
      
      const now = moment().tz(timezone);
      
      let result;
      switch (format) {
        case 'ISO':
          result = now.toISOString();
          break;
        case 'timestamp':
          result = now.valueOf();
          break;
        case 'YYYY-MM-DD HH:mm:ss':
          result = now.format('YYYY-MM-DD HH:mm:ss');
          break;
        case 'human':
        default:
          result = now.format('dddd, MMMM Do YYYY, h:mm:ss A z');
          break;
      }
      
      return {
        content: [
          {
            type: "text",
            text: `Current time in ${timezone}: ${result}`
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error getting current time: ${error.message}`
          }
        ],
        isError: true
      };
    }
  }
};

/**
 * Parse natural language time expressions
 */
const parseTimeExpression = {
  name: "parse_time_expression",
  description: "Parse natural language time expressions like 'next tuesday', '30 days from now', 'tomorrow at 3pm'",
  inputSchema: {
    type: "object",
    properties: {
      expression: {
        type: "string",
        description: "Natural language time expression to parse (e.g., 'next tuesday', '30 days from now', 'tomorrow at 3pm')"
      },
      timezone: {
        type: "string",
        description: "Timezone to interpret the expression in (e.g., 'America/New_York', 'Europe/London'). If not provided, uses default timezone.",
        default: config.DEFAULT_TIMEZONE
      },
      referenceTime: {
        type: "string",
        description: "Reference time for parsing (ISO string). If not provided, uses current time.",
        default: null
      }
    },
    required: ["expression"]
  },
  handler: async (args) => {
    try {
      const { expression, timezone = config.DEFAULT_TIMEZONE, referenceTime = null } = args;
      
      // Set up chrono with timezone
      const chronoOptions = {
        timezone: timezone
      };
      
      // Use reference time if provided, otherwise use current time
      const refTime = referenceTime ? moment(referenceTime).toDate() : moment().tz(timezone).toDate();
      
      // Parse the expression
      const results = chrono.parse(expression, refTime, chronoOptions);
      
      if (results.length === 0) {
        return {
          content: [
            {
              type: "text",
              text: `Could not parse time expression: "${expression}"`
            }
          ],
          isError: true
        };
      }
      
      const result = results[0];
      const parsedDate = moment(result.start.date()).tz(timezone);
      
      return {
        content: [
          {
            type: "text",
            text: `Parsed "${expression}" as: ${parsedDate.format('dddd, MMMM Do YYYY, h:mm:ss A z')} (${parsedDate.toISOString()})`
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error parsing time expression: ${error.message}`
          }
        ],
        isError: true
      };
    }
  }
};

/**
 * Calculate time differences
 */
const calculateTimeDifference = {
  name: "calculate_time_difference",
  description: "Calculate the difference between two times",
  inputSchema: {
    type: "object",
    properties: {
      startTime: {
        type: "string",
        description: "Start time (ISO string or natural language expression)"
      },
      endTime: {
        type: "string",
        description: "End time (ISO string or natural language expression)"
      },
      timezone: {
        type: "string",
        description: "Timezone for interpretation (e.g., 'America/New_York', 'Europe/London'). If not provided, uses default timezone.",
        default: config.DEFAULT_TIMEZONE
      },
      unit: {
        type: "string",
        description: "Unit for the difference (seconds, minutes, hours, days, weeks, months, years). Default is 'human' for human-readable format.",
        default: "human"
      }
    },
    required: ["startTime", "endTime"]
  },
  handler: async (args) => {
    try {
      const { startTime, endTime, timezone = config.DEFAULT_TIMEZONE, unit = "human" } = args;
      
      // Parse start time
      let startMoment;
      if (moment(startTime).isValid()) {
        startMoment = moment(startTime).tz(timezone);
      } else {
        const startResults = chrono.parse(startTime, moment().tz(timezone).toDate());
        if (startResults.length === 0) {
          throw new Error(`Could not parse start time: ${startTime}`);
        }
        startMoment = moment(startResults[0].start.date()).tz(timezone);
      }
      
      // Parse end time
      let endMoment;
      if (moment(endTime).isValid()) {
        endMoment = moment(endTime).tz(timezone);
      } else {
        const endResults = chrono.parse(endTime, moment().tz(timezone).toDate());
        if (endResults.length === 0) {
          throw new Error(`Could not parse end time: ${endTime}`);
        }
        endMoment = moment(endResults[0].start.date()).tz(timezone);
      }
      
      const duration = moment.duration(endMoment.diff(startMoment));
      
      let result;
      switch (unit) {
        case 'seconds':
          result = `${duration.asSeconds()} seconds`;
          break;
        case 'minutes':
          result = `${duration.asMinutes()} minutes`;
          break;
        case 'hours':
          result = `${duration.asHours()} hours`;
          break;
        case 'days':
          result = `${duration.asDays()} days`;
          break;
        case 'weeks':
          result = `${duration.asWeeks()} weeks`;
          break;
        case 'months':
          result = `${duration.asMonths()} months`;
          break;
        case 'years':
          result = `${duration.asYears()} years`;
          break;
        case 'human':
        default:
          const parts = [];
          if (duration.years() > 0) parts.push(`${duration.years()} year${duration.years() !== 1 ? 's' : ''}`);
          if (duration.months() > 0) parts.push(`${duration.months()} month${duration.months() !== 1 ? 's' : ''}`);
          if (duration.days() > 0) parts.push(`${duration.days()} day${duration.days() !== 1 ? 's' : ''}`);
          if (duration.hours() > 0) parts.push(`${duration.hours()} hour${duration.hours() !== 1 ? 's' : ''}`);
          if (duration.minutes() > 0) parts.push(`${duration.minutes()} minute${duration.minutes() !== 1 ? 's' : ''}`);
          if (duration.seconds() > 0) parts.push(`${duration.seconds()} second${duration.seconds() !== 1 ? 's' : ''}`);
          result = parts.join(', ') || '0 seconds';
          break;
      }
      
      return {
        content: [
          {
            type: "text",
            text: `Time difference between ${startMoment.format('YYYY-MM-DD HH:mm:ss')} and ${endMoment.format('YYYY-MM-DD HH:mm:ss')}: ${result}`
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error calculating time difference: ${error.message}`
          }
        ],
        isError: true
      };
    }
  }
};

/**
 * Convert time between timezones
 */
const convertTimezone = {
  name: "convert_timezone",
  description: "Convert a time from one timezone to another",
  inputSchema: {
    type: "object",
    properties: {
      time: {
        type: "string",
        description: "Time to convert (ISO string or natural language expression)"
      },
      fromTimezone: {
        type: "string",
        description: "Source timezone (e.g., 'America/New_York', 'Europe/London')"
      },
      toTimezone: {
        type: "string",
        description: "Target timezone (e.g., 'America/New_York', 'Europe/London')"
      },
      format: {
        type: "string",
        description: "Output format (e.g., 'YYYY-MM-DD HH:mm:ss', 'ISO', 'human'). Default is 'human'.",
        default: "human"
      }
    },
    required: ["time", "fromTimezone", "toTimezone"]
  },
  handler: async (args) => {
    try {
      const { time, fromTimezone, toTimezone, format = "human" } = args;
      
      // Parse the input time
      let timeMoment;
      if (moment(time).isValid()) {
        timeMoment = moment(time).tz(fromTimezone);
      } else {
        const results = chrono.parse(time, moment().tz(fromTimezone).toDate());
        if (results.length === 0) {
          throw new Error(`Could not parse time: ${time}`);
        }
        timeMoment = moment(results[0].start.date()).tz(fromTimezone);
      }
      
      // Convert to target timezone
      const convertedTime = timeMoment.clone().tz(toTimezone);
      
      let result;
      switch (format) {
        case 'ISO':
          result = convertedTime.toISOString();
          break;
        case 'timestamp':
          result = convertedTime.valueOf();
          break;
        case 'YYYY-MM-DD HH:mm:ss':
          result = convertedTime.format('YYYY-MM-DD HH:mm:ss');
          break;
        case 'human':
        default:
          result = convertedTime.format('dddd, MMMM Do YYYY, h:mm:ss A z');
          break;
      }
      
      return {
        content: [
          {
            type: "text",
            text: `${timeMoment.format('YYYY-MM-DD HH:mm:ss z')} in ${fromTimezone} = ${result} in ${toTimezone}`
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error converting timezone: ${error.message}`
          }
        ],
        isError: true
      };
    }
  }
};

/**
 * Get timezone information
 */
const getTimezoneInfo = {
  name: "get_timezone_info",
  description: "Get information about a specific timezone",
  inputSchema: {
    type: "object",
    properties: {
      timezone: {
        type: "string",
        description: "Timezone to get information about (e.g., 'America/New_York', 'Europe/London'). If not provided, uses default timezone.",
        default: config.DEFAULT_TIMEZONE
      }
    }
  },
  handler: async (args) => {
    try {
      const { timezone = config.DEFAULT_TIMEZONE } = args;
      
      const now = moment().tz(timezone);
      const offset = now.format('Z');
      const offsetHours = now.utcOffset() / 60;
      
      // Get timezone abbreviation
      const tzAbbr = now.format('z');
      
      // Check if it's daylight saving time
      const isDST = now.isDST();
      
      return {
        content: [
          {
            type: "text",
            text: `Timezone: ${timezone}
Current time: ${now.format('dddd, MMMM Do YYYY, h:mm:ss A z')}
UTC Offset: ${offset} (${offsetHours > 0 ? '+' : ''}${offsetHours} hours)
Timezone Abbreviation: ${tzAbbr}
Daylight Saving Time: ${isDST ? 'Yes' : 'No'}`
          }
        ]
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: `Error getting timezone info: ${error.message}`
          }
        ],
        isError: true
      };
    }
  }
};

module.exports = {
  timeTools: [
    getCurrentTime,
    parseTimeExpression,
    calculateTimeDifference,
    convertTimezone,
    getTimezoneInfo
  ]
};




