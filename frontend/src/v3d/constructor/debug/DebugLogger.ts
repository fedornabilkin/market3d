import { ref, type Ref } from 'vue';

export interface DebugLogEntry {
  /** Время локально в формате `HH:mm:ss.sss`. */
  t: string;
  level: 'info' | 'warn' | 'error';
  msg: string;
}

/**
 * Перехватчик console.warn/error для debug-панели конструктора.
 *
 * После install() оборачивает методы консоли так, чтобы каждое сообщение
 * попадало в реактивный буфер (`logs`) с лимитом по размеру (FIFO). Лог
 * по-прежнему доходит до настоящей консоли через сохранённые оригиналы.
 *
 * Использование:
 *   const logger = new DebugLogger();
 *   logger.install();   // при открытии панели
 *   ...                 // logger.logs.value реактивен и можно показывать в UI
 *   logger.uninstall(); // при закрытии / unmount
 */
export class DebugLogger {
  readonly logs: Ref<DebugLogEntry[]> = ref([]);

  private origWarn: typeof console.warn | null = null;
  private origError: typeof console.error | null = null;

  constructor(public readonly limit = 200) {}

  install(): void {
    if (this.origWarn) return; // уже установлен
    this.origWarn = console.warn;
    this.origError = console.error;
    console.warn = (...args: unknown[]) => {
      this.push('warn', args);
      this.origWarn!.apply(console, args as never);
    };
    console.error = (...args: unknown[]) => {
      this.push('error', args);
      this.origError!.apply(console, args as never);
    };
  }

  uninstall(): void {
    if (this.origWarn) console.warn = this.origWarn;
    if (this.origError) console.error = this.origError;
    this.origWarn = null;
    this.origError = null;
  }

  /** Принудительно записать сообщение (для не-console событий, например `recompute failed`). */
  push(level: DebugLogEntry['level'], args: unknown[]): void {
    const msg = args.map((a) => {
      if (typeof a === 'string') return a;
      if (a instanceof Error) return a.stack || a.message;
      try { return JSON.stringify(a); } catch { return String(a); }
    }).join(' ');
    this.logs.value.push({
      t: new Date().toISOString().slice(11, 23),
      level,
      msg,
    });
    if (this.logs.value.length > this.limit) {
      this.logs.value.splice(0, this.logs.value.length - this.limit);
    }
  }

  clear(): void {
    this.logs.value = [];
  }
}
