import type { RuntimeCommand } from './messages.js';
import { Runtime } from './runtime.js';
const runtime = new Runtime((event) => self.postMessage(event));
self.onmessage = (event: MessageEvent<{ id: number; command: RuntimeCommand }>) => {
  const { id, command } = event.data;
  void runtime
    .handle(command)
    .finally(() => self.postMessage({ type: 'ack', id, revision: command.revision }));
};
