const winston = require('winston');
const path = require('path');
const chalk = require('chalk');

function redactText(value) {
  return String(value)
    .replace(/\b(Bearer|Basic)\s+[^\s,;"]+/gi, '$1 [REDACTED]')
    .replace(/(\b(?:api[_-]?key|access[_-]?token|refresh[_-]?token|id[_-]?token|client[_-]?secret|webhook[_-]?secret|password|key|signature|x-goog-signature|x-amz-signature)\s*=\s*)[^&\s"']+/gi, '$1[REDACTED]')
    .replace(/("(?:api[_-]?key|access[_-]?token|refresh[_-]?token|id[_-]?token|client[_-]?secret|webhook[_-]?secret|password|token|authorization)"\s*:\s*")[^"]+"/gi, '$1[REDACTED]"')
    .replace(/\b(?:sk-[\w-]{12,}|AIza[\w-]{20,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|xox[bpars]-[A-Za-z0-9-]{16,})/g, '[REDACTED]');
}

function logValue(key, value) {
  if (/^(?:authorization|proxy-authorization|cookie|set-cookie|password|api[_-]?key|x-api-key|x-goog-api-key|(?:access|refresh|id)[_-]?token|token|client[_-]?secret|webhook[_-]?secret|private[_-]?key|session(?:id)?|secret)$/i.test(key)) return '[REDACTED]';
  if (typeof value === 'bigint') return value.toString();
  return typeof value === 'string' ? redactText(value) : value;
}

function safeLogComponentName(component) {
  const sanitized = String(component || 'system')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return sanitized || 'system';
}

class Logger {
  constructor(component = 'System') {
    this.component = component;
    this.winston = this.createWinstonLogger();
  }

  createWinstonLogger() {
    const logDir = path.join(__dirname, '..', 'logs');
    
    return winston.createLogger({
      level: process.env.LOG_LEVEL || 'info',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json({ replacer: logValue })
      ),
      defaultMeta: { component: this.component },
      transports: [
        // Write all logs to combined.log
        new winston.transports.File({ 
          filename: path.join(logDir, 'combined.log'),
          maxsize: 5242880, // 5MB
          maxFiles: 5,
        }),
        
        // Write error logs to error.log
        new winston.transports.File({ 
          filename: path.join(logDir, 'error.log'), 
          level: 'error',
          maxsize: 5242880, // 5MB
          maxFiles: 3,
        }),
        
        // Write agent-specific logs
        new winston.transports.File({
          filename: path.join(logDir, `${safeLogComponentName(this.component)}.log`),
          maxsize: 2097152, // 2MB
          maxFiles: 3,
        })
      ]
    });
  }

  info(message, ...args) {
    this.winston.info(message, ...args);
    console.log(this.formatConsoleMessage('INFO', message, chalk.blue));
  }

  success(message, ...args) {
    this.winston.info(message, ...args);
    console.log(this.formatConsoleMessage('SUCCESS', message, chalk.green));
  }

  warn(message, ...args) {
    this.winston.warn(message, ...args);
    console.log(this.formatConsoleMessage('WARN', this.withDetail(message, args[0]), chalk.yellow));
  }

  error(message, error = null, ...args) {
    if (error instanceof Error || typeof error?.message === 'string') {
      this.winston.error(message, { error: error.message, stack: error.stack, ...args });
    } else if (error !== null && error !== undefined) {
      this.winston.error(message, { error, ...args });
    } else {
      this.winston.error(message, ...args);
    }
    // The cause must reach the console even when NODE_ENV=production hides
    // the stack; otherwise "X failed:" is printed with no reason at all.
    console.log(this.formatConsoleMessage('ERROR', this.withDetail(message, error), chalk.red));
    if (error?.stack && process.env.NODE_ENV !== 'production') {
      console.error(chalk.red(redactText(error.stack)));
    }
  }

  // Appends an error's message (or a plain string/number detail) to a console
  // line unless the caller already interpolated it.
  withDetail(message, detail) {
    let text = null;
    if (typeof detail === 'string' || typeof detail === 'number') text = String(detail);
    else if (detail instanceof Error || typeof detail?.message === 'string') text = detail.message;
    text = text && text.trim();
    if (!text || String(message).includes(text)) return message;
    return /[:—-]\s*$/.test(message) ? `${message.trimEnd()} ${text}` : `${message}: ${text}`;
  }

  debug(message, ...args) {
    this.winston.debug(message, ...args);
    if (process.env.NODE_ENV !== 'production') {
      console.log(this.formatConsoleMessage('DEBUG', message, chalk.gray));
    }
  }

  formatConsoleMessage(level, message, colorFunc) {
    const timestamp = new Date().toLocaleTimeString();
    message = redactText(message);
    const componentTag = chalk.cyan(`[${this.component}]`);
    const levelTag = colorFunc(`[${level}]`);
    
    return `${chalk.gray(timestamp)} ${componentTag} ${levelTag} ${message}`;
  }

  // Method to create specialized loggers for different purposes
  static createAgentLogger(agentName) {
    return new Logger(agentName);
  }

  static createSystemLogger() {
    return new Logger('System');
  }

  static createAPILogger() {
    return new Logger('API');
  }

  // Performance logging
  startTimer(label) {
    const startTime = Date.now();
    return {
      end: () => {
        const duration = Date.now() - startTime;
        this.info(`${label} completed in ${duration}ms`);
        return duration;
      }
    };
  }

  // Structured logging for important events
  logEvent(eventType, data = {}) {
    this.winston.info('System Event', {
      eventType,
      timestamp: new Date().toISOString(),
      ...data
    });
  }

  // Log content generation pipeline
  logContentPipeline(stage, contentId, status, data = {}) {
    this.winston.info('Content Pipeline', {
      stage,
      contentId,
      status,
      timestamp: new Date().toISOString(),
      ...data
    });
  }

  // Log publishing events
  logPublishing(action, videoId, status, data = {}) {
    this.winston.info('Publishing Event', {
      action,
      videoId,
      status,
      timestamp: new Date().toISOString(),
      ...data
    });
  }

  // Log analytics events
  logAnalytics(videoId, metrics, insights = []) {
    this.winston.info('Analytics Update', {
      videoId,
      metrics,
      insights,
      timestamp: new Date().toISOString()
    });
  }

  // Log errors with context
  logErrorWithContext(error, context = {}) {
    this.winston.error('System Error', {
      error: {
        message: error.message,
        stack: error.stack,
        name: error.name
      },
      context,
      timestamp: new Date().toISOString()
    });
  }
}

module.exports = { Logger };