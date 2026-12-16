import fs from 'node:fs';
import path from 'node:path';
import winston from 'winston';
import { config } from './index.js';

const logsDir = path.resolve('logs');
fs.mkdirSync(logsDir, { recursive: true });

const customLevels = {
  levels: { fatal: 0, error: 1, warning: 2, info: 3, http: 4, debug: 5 },
  colors: { fatal: 'red', error: 'red', warning: 'yellow', info: 'green', http: 'cyan', debug: 'grey' }
};
winston.addColors(customLevels.colors);

const lineFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.printf(({ timestamp, level, message, stack }) =>
    `${timestamp} [${level}] ${stack || message}`)
);

const transports = [
  new winston.transports.File({
    filename: path.join(logsDir, 'combined.log'),
    level: config.logLevel,
    maxsize: 10 * 1024 * 1024,
    maxFiles: 5,
    tailable: true,
    format: lineFormat
  }),
  new winston.transports.File({
    filename: path.join(logsDir, 'error.log'),
    level: 'error',
    maxsize: 10 * 1024 * 1024,
    maxFiles: 5,
    tailable: true,
    format: lineFormat
  })
];

if (config.nodeEnv === 'development') {
  transports.push(new winston.transports.Console({
    level: config.logLevel,
    format: winston.format.combine(winston.format.colorize(), lineFormat)
  }));
}

const logger = winston.createLogger({
  levels: customLevels.levels,
  level: config.logLevel,
  transports,
  exitOnError: false
});

export default logger;
