import { StreamableHTTPError } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { AppError } from '../../middleware/errorHandler.js';

export type SwiggyErrorCode =
  | 'SWIGGY_NOT_CONNECTED'
  | 'SWIGGY_TOKEN_EXPIRED'
  | 'SWIGGY_REFRESH_FAILED'
  | 'SWIGGY_OAUTH_STATE_INVALID'
  | 'SWIGGY_OAUTH_EXCHANGE_FAILED'
  | 'SWIGGY_MCP_CONNECTION_ERROR'
  | 'SWIGGY_TOOL_NOT_FOUND'
  | 'SWIGGY_INVALID_ARGUMENTS'
  | 'SWIGGY_RATE_LIMITED'
  | 'SWIGGY_RESTAURANT_UNAVAILABLE'
  | 'SWIGGY_MENU_CHANGED'
  | 'SWIGGY_CART_VALIDATION_ERROR'
  | 'SWIGGY_ORDER_PLACEMENT_FAILED'
  | 'SWIGGY_DUPLICATE_ORDER';

export class SwiggyIntegrationError extends AppError {
  public readonly retryable: boolean;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode: number,
    code: SwiggyErrorCode,
    options?: { retryable?: boolean; details?: unknown }
  ) {
    super(message, statusCode, code);
    this.retryable = options?.retryable ?? false;
    this.details = options?.details;
  }
}

/**
 * Maps raw MCP SDK, HTTP, or JSON-RPC errors into structured SwiggyIntegrationError instances.
 */
export function mapMcpError(err: unknown, context = 'Swiggy MCP request'): SwiggyIntegrationError {
  if (err instanceof SwiggyIntegrationError) {
    return err;
  }

  if (err instanceof AppError) {
    return new SwiggyIntegrationError(err.message, err.statusCode, 'SWIGGY_MCP_CONNECTION_ERROR');
  }

  if (err instanceof StreamableHTTPError) {
    if (err.code === 401) {
      return new SwiggyIntegrationError(
        'Swiggy access token expired or unauthorized. Please reconnect or refresh.',
        401,
        'SWIGGY_TOKEN_EXPIRED',
        { retryable: true }
      );
    }
    if (err.code === 429) {
      return new SwiggyIntegrationError(
        'Swiggy MCP rate limit exceeded. Please try again shortly.',
        429,
        'SWIGGY_RATE_LIMITED',
        { retryable: true }
      );
    }
    return new SwiggyIntegrationError(
      `${context} failed with HTTP ${err.code ?? 'unknown'}: ${err.message}`,
      err.code && err.code >= 400 && err.code < 500 ? err.code : 502,
      'SWIGGY_MCP_CONNECTION_ERROR',
      { retryable: err.code ? err.code >= 500 : true }
    );
  }

  const anyErr = err as { code?: number | string; message?: string; data?: unknown };
  const message = anyErr?.message || 'Unknown Swiggy MCP error';
  const lower = message.toLowerCase();

  if (anyErr?.code === -32001 || lower.includes('unauthorized') || lower.includes('token expired')) {
    return new SwiggyIntegrationError(
      'Swiggy authentication expired or was rejected.',
      401,
      'SWIGGY_TOKEN_EXPIRED',
      { retryable: true, details: anyErr?.data }
    );
  }

  if (anyErr?.code === -32602 || lower.includes('invalid argument') || lower.includes('invalid params')) {
    return new SwiggyIntegrationError(
      `${context}: invalid arguments (${message})`,
      400,
      'SWIGGY_INVALID_ARGUMENTS',
      { retryable: false, details: anyErr?.data }
    );
  }

  if (anyErr?.code === -32601 || lower.includes('tool not found') || lower.includes('method not found')) {
    return new SwiggyIntegrationError(
      `${context}: requested Swiggy MCP tool is unavailable`,
      501,
      'SWIGGY_TOOL_NOT_FOUND',
      { retryable: false, details: anyErr?.data }
    );
  }

  if (lower.includes('429') || lower.includes('rate limit') || lower.includes('too many requests')) {
    return new SwiggyIntegrationError(
      'Swiggy MCP rate limit reached. Please retry shortly.',
      429,
      'SWIGGY_RATE_LIMITED',
      { retryable: true }
    );
  }

  if (lower.includes('unavailable') || lower.includes('closed') || lower.includes('unserviceable')) {
    return new SwiggyIntegrationError(message, 409, 'SWIGGY_RESTAURANT_UNAVAILABLE');
  }

  if (lower.includes('price') || lower.includes('menu') || lower.includes('out of stock')) {
    return new SwiggyIntegrationError(message, 409, 'SWIGGY_MENU_CHANGED');
  }

  if (lower.includes('cart')) {
    return new SwiggyIntegrationError(message, 400, 'SWIGGY_CART_VALIDATION_ERROR');
  }

  return new SwiggyIntegrationError(
    `${context} failed: ${message}`,
    502,
    'SWIGGY_MCP_CONNECTION_ERROR',
    { retryable: true }
  );
}
