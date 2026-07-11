/** WebSocket client with auto-reconnect and typed event fan-out (§9.4). */

type Listener = (event: any) => void;

class SalveSocket {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private retry = 0;
  private shouldRun = false;

  connect(): void {
    this.shouldRun = true;
    this.open();
  }

  disconnect(): void {
    this.shouldRun = false;
    this.ws?.close();
    this.ws = null;
  }

  private open(): void {
    if (!this.shouldRun || (this.ws && this.ws.readyState <= WebSocket.OPEN)) return;
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    const ws = new WebSocket(`${proto}://${location.host}/ws`);
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      this.emit({ type: '_connected' });
    };
    ws.onmessage = (e) => {
      try {
        this.emit(JSON.parse(e.data));
      } catch {
        /* ignore */
      }
    };
    ws.onclose = () => {
      this.ws = null;
      this.emit({ type: '_disconnected' });
      if (this.shouldRun) {
        const delay = Math.min(15000, 500 * 2 ** this.retry++);
        setTimeout(() => this.open(), delay);
      }
    };
  }

  send(payload: unknown): boolean {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }

  on(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(event: any): void {
    for (const l of this.listeners) l(event);
  }
}

export const socket = new SalveSocket();
