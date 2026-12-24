import { Platform } from 'react-native';

interface LogEntry {
  timestamp: string;
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
  data?: any;
  platform: string;
  sessionId: string;
}

class RemoteLoggingService {
  private sessionId: string;
  private logs: LogEntry[] = [];
  private maxLogs = 100;

  constructor() {
    this.sessionId = Date.now().toString();
    console.log('📊 RemoteLogging: Session started:', this.sessionId);
  }

  private createLogEntry(level: LogEntry['level'], message: string, data?: any): LogEntry {
    return {
      timestamp: new Date().toISOString(),
      level,
      message,
      data,
      platform: Platform.OS,
      sessionId: this.sessionId,
    };
  }

  info(message: string, data?: any) {
    const entry = this.createLogEntry('info', message, data);
    this.logs.push(entry);
    console.log(`ℹ️ ${message}`, data || '');
    this.trimLogs();
  }

  warn(message: string, data?: any) {
    const entry = this.createLogEntry('warn', message, data);
    this.logs.push(entry);
    console.warn(`⚠️ ${message}`, data || '');
    this.trimLogs();
  }

  error(message: string, data?: any) {
    const entry = this.createLogEntry('error', message, data);
    this.logs.push(entry);
    console.error(`❌ ${message}`, data || '');
    this.trimLogs();
  }

  debug(message: string, data?: any) {
    const entry = this.createLogEntry('debug', message, data);
    this.logs.push(entry);
    console.log(`🐛 ${message}`, data || '');
    this.trimLogs();
  }

  private trimLogs() {
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }
  }

  // Get logs for display in app
  getLogs(): LogEntry[] {
    return [...this.logs];
  }

  // Get logs as formatted string for sharing
  getLogsAsString(): string {
    return this.logs
      .map(log => `[${log.timestamp}] ${log.level.toUpperCase()}: ${log.message}${log.data ? ` | Data: ${JSON.stringify(log.data)}` : ''}`)
      .join('\n');
  }

  // Clear logs
  clearLogs() {
    this.logs = [];
    console.log('🧹 RemoteLogging: Logs cleared');
  }

  // Export logs for sharing via email/text
  async exportLogs(): Promise<string> {
    const logData = {
      sessionId: this.sessionId,
      platform: Platform.OS,
      timestamp: new Date().toISOString(),
      logs: this.logs,
    };

    return JSON.stringify(logData, null, 2);
  }
}

export const remoteLogger = new RemoteLoggingService();