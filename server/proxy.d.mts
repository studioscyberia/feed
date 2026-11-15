import type { IncomingMessage, ServerResponse } from 'node:http';
export function isLocalRequest(req: IncomingMessage): boolean;
export function fetchHandler(req: IncomingMessage, res: ServerResponse): Promise<void>;
